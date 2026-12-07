"""Room action idempotency lab. Run with Python 3.10+ (standard library only).

Each case uses a fresh SQLite database. A caller has already been authenticated
and authorized for the room. A committed action increments an aggregate version.
No HTTP, game engine, external service, or production database is required.
"""
import hashlib
import json
import sqlite3
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Barrier


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def setup(db):
    with closing(sqlite3.connect(db)) as c:
        c.executescript("""
        CREATE TABLE room (id TEXT PRIMARY KEY, version INTEGER NOT NULL);
        INSERT INTO room VALUES ('r7', 41);
        CREATE TABLE receipt (
            room TEXT, actor TEXT, key TEXT, digest TEXT NOT NULL, result TEXT,
            PRIMARY KEY(room, actor, key)
        ) WITHOUT ROWID;
        CREATE TABLE outbox (
            room TEXT NOT NULL, version INTEGER NOT NULL, event TEXT NOT NULL,
            PRIMARY KEY(room, version)
        );
        """)


class InterruptedWrite(Exception):
    pass


def submit(db, key, expected=41, action="pass", fault=None):
    room, actor = "r7", "p1"
    body = json.dumps({"action": action, "expectedVersion": expected},
                      sort_keys=True, separators=(",", ":"))
    digest = hashlib.sha256(body.encode()).hexdigest()
    scope = (room, actor, key)
    with closing(sqlite3.connect(db, timeout=10, isolation_level=None)) as c:
        c.execute("BEGIN IMMEDIATE")
        try:
            claimed = c.execute(
                "INSERT INTO receipt VALUES(?,?,?,?,NULL) "
                "ON CONFLICT(room,actor,key) DO NOTHING", (*scope, digest))
            if not claimed.rowcount:
                saved, result = c.execute(
                    "SELECT digest,result FROM receipt WHERE room=? AND actor=? AND key=?",
                    scope).fetchone()
                c.rollback()
                if digest != saved:
                    return "key_conflict", None
                return "replayed", json.loads(result)
            updated = c.execute(
                "UPDATE room SET version=version+1 WHERE id=? AND version=?",
                (room, expected))
            if not updated.rowcount:
                c.rollback()
                return "stale", None
            if fault == "before_commit":
                raise InterruptedWrite()
            result = {"version": expected + 1, "action": action}
            payload = json.dumps(result, sort_keys=True)
            c.execute("INSERT INTO outbox VALUES(?,?,?)", (room, expected+1, payload))
            c.execute("UPDATE receipt SET result=? WHERE room=? AND actor=? AND key=?",
                      (payload, *scope))
            c.commit()
        except BaseException:
            c.rollback()
            raise
    if fault == "lost_reply":
        raise TimeoutError("Committed, response lost")
    return "applied", result


def state(db):
    with closing(sqlite3.connect(db)) as c:
        return c.execute("""SELECT version, (SELECT COUNT(*) FROM receipt),
            (SELECT COUNT(*) FROM outbox) FROM room WHERE id='r7'""").fetchone()


def run(case):
    with TemporaryDirectory() as directory:
        db = Path(directory) / "actions.db"
        setup(db)
        if case in ("same_key", "different_keys"):
            gate = Barrier(16, timeout=10)

            def contend(i):
                gate.wait()
                return submit(db, "K" if case == "same_key" else "K"+str(i))

            with ThreadPoolExecutor(max_workers=16) as pool:
                results = list(pool.map(contend, range(16)))
            expected = {"applied": 1, "replayed" if case == "same_key" else "stale": 15}
        elif case == "changed_body":
            results = [submit(db, "K"), submit(db, "K", action="prepare")]
            expected = {"applied": 1, "key_conflict": 1}
        elif case in ("before_commit", "lost_reply"):
            try:
                submit(db, "K", fault=case)
            except (InterruptedWrite, TimeoutError) as exc:
                require(isinstance(exc, InterruptedWrite if case == "before_commit"
                                   else TimeoutError), "Wrong failure type")
            else:
                raise AssertionError("Expected injected failure")
            before = case == "before_commit"
            require(state(db) == ((41, 0, 0) if before else (42, 1, 1)), "Fault state")
            results = [(case, None), submit(db, "K")]
            expected = {case: 1, "applied" if before else "replayed": 1}
        elif case == "late_retry":
            results = [submit(db, "K"), submit(db, "B", expected=42, action="prepare"),
                       submit(db, "K")]
            expected = {"applied": 2, "replayed": 1}
            require(results[0][1] == results[-1][1], "Old receipt was overwritten")
        else:
            raise ValueError(case)
        counts = Counter(code for code, _ in results)
        require(counts == expected, str(counts))
        writes = 2 if case == "late_retry" else 1
        version, receipts, events = state(db)
        require((version, receipts, events) == (41+writes, writes, writes), "State mismatch")
        for code, result in results:
            if code == "replayed":
                require(result == {"version": 42, "action": "pass"}, "Incorrect replay")
        return dict(case=case, outcomes=dict(sorted(counts.items())), version=version,
                    receipts=receipts, outbox=events)


if __name__ == "__main__":
    cases = ["same_key", "different_keys", "lost_reply", "before_commit",
             "changed_body", "late_retry"]
    print(json.dumps([run(case) for case in cases], indent=2))
