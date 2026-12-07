"""Check the published C++ room server in a fresh, isolated local instance.

Run from the server repository root after make room-server:
  python3 /path/to/verify_room.py ./out/room-server

The runner starts its own process, never sends /reset, and emits a compact
trace without session identifiers. See the case study for the tested revision.
"""
import json
import socket
import subprocess
import sys
import time
from urllib.request import Request, urlopen


def check(ok, message):
    if not ok:
        raise RuntimeError(message)


def test(port, process):
    def call(route, body=None):
        check(process.poll() is None, "Server exited")
        data = None if body is None else json.dumps(body).encode()
        request = Request(f"http://127.0.0.1:{port}/{route}", data=data,
                          headers={"Content-Type": "application/json"})
        with urlopen(request, timeout=4) as response:
            return json.load(response)

    for _ in range(60):
        try:
            check(call("state")["roomState"] == "WAITING", "Expected a fresh room")
            break
        except OSError:
            time.sleep(0.1)
    else:
        raise RuntimeError("Server not ready")

    sessions = [call("join", {}) for _ in range(5)]
    check([s["playerId"] for s in sessions] == list(range(5)), "Unexpected seats")
    ids = [s["sessionId"] for s in sessions]
    check(len(set(ids)) == 5, "Session IDs must be distinct")

    def poll(i):
        return call("messages?sessionId=" + ids[i])

    def controller(response):
        return response["snapshot"]["controller"]

    current = controller(call("start", {"sessionId": ids[0]}))
    check(current["phase"] == "ENVISION", "Expected Envision")
    for i in range(5):
        check(controller(poll(i)) == current, "Start snapshot mismatch")

    first = current["next_player_id"]
    events = []
    for n in range(6):
        actor = (first + 1) % 5 if n == 0 else current["next_player_id"]
        response = call("action", {"sessionId": ids[actor], "type": "pass"})
        after = controller(response)
        if n == 0:
            check(after == current, "Out-of-turn action changed the controller")
        elif n < 5:
            check(after["phase"] == "ENVISION" and
                  after["next_player_id"] == (actor + 1) % 5, "Wrong next player")
        else:
            check(after["phase"] == "TRAVERSE", "Expected Traverse after five passes")
        peers = [poll(i) for i in range(5) if i != actor]
        check(all(controller(r) == after for r in peers), "Peer snapshot mismatch")
        notified = sum(any(m.get("controller") == after for m in r["messages"]
                           if isinstance(m, dict)) for r in peers)
        check(notified == (0 if n == 0 else 4), "Unexpected broadcast count")
        events.append(dict(actor=actor, before=current["next_player_id"],
                           after=after["next_player_id"], phase=after["phase"],
                           notified=notified, round=after["round"]))
        current = after
    print(json.dumps({"controller_fields": sorted(current), "events": events}, indent=2))


if __name__ == "__main__":
    port = int(sys.argv[2]) if len(sys.argv) > 2 else 8081
    with socket.socket() as sock:
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        sock.bind(("127.0.0.1", port))
        sock.listen(1)
    with subprocess.Popen([sys.argv[1]], stdout=subprocess.DEVNULL) as server:
        try:
            test(port, server)
        finally:
            server.terminate()
