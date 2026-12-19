"""Render the two living VisionLab documents from the published Agent checkout."""

import argparse
from html import escape
from pathlib import Path
import re
from urllib.parse import urljoin

from markdown import markdown


SITE = Path(__file__).resolve().parents[1] / "projects/visionlab"
REPO_DOCS = "https://github.com/NormanNeumann/VisionLabAgent/blob/product/local-workbench/docs/"
READERS = {
    "design-v0.2.md": "design-v0.2.html",
    "development.md": "development.html",
    "product-plan.md": "product-plan.html",
}


def journal_order(body):
    """Keep the newest versioned entries first, then dated notes, then Dec 9."""
    # A leading ID belongs to the next heading, even across a blank line.
    anchor = r'(?:<a id="[^"]+"></a>[ \t]*\n(?:[ \t]*\n)*)?'
    dates = list(re.finditer(r"^" + anchor + r"## \d{4}-\d{2}-\d{2} · ", body, re.M))
    if not dates:
        return body
    prefix = body[:dates[0].start()]
    start = re.search(r"^## 01[ 　]", prefix, re.M)
    if start is None and not re.search(r"^## v\d+\.\d+", prefix, re.M):
        start = re.search(r"^## ", prefix, re.M)
    intro = prefix[:start.start()] if start else prefix
    offsets = [m.start() for m in dates] + [len(body)]
    dated = [body[i:j].strip() for i, j in zip(offsets, offsets[1:])]
    parts = [intro.strip(), *reversed(dated)]
    if start:
        archive = re.sub(r"^## ", "### ", prefix[start.start():], flags=re.M)
        parts.extend(["## 2026-12-09 · 设计与首轮实现", archive.strip()])
    return "\n\n".join(parts) + "\n"


def render(source):
    title, body = source.read_text(encoding="utf-8").split("\n", 1)
    title = escape(title.removeprefix("# ").strip())
    if source.name == "development.md":
        body = journal_order(body)
    body = re.sub(r'(<a id="[^"]+"></a>)\n(?=## )', r'\1\n\n', body)
    content = markdown(body, extensions=["tables", "fenced_code"])
    headings = []

    def heading(match):
        label = match[1]
        anchor = f"section-{len(headings) + 1}"
        headings.append(f'<a href="#{anchor}">{label}</a>')
        return f'<h2 id="{anchor}">{label}</h2>'

    def link(match):
        url = match[1]
        path, marker, fragment = url.partition("#")
        if path.startswith("https://normanneumann.github.io/projects/visionlab/"):
            target = "./" + path.split("/projects/visionlab/", 1)[1]
        elif path in READERS:
            target = READERS[path]
        elif path in READERS.values() or not path:
            target = path
        else:
            target = urljoin(REPO_DOCS, path)
        return 'href="' + target + marker + fragment + '"'

    content = re.sub(r"<h2>(.*?)</h2>", heading, content)
    content = re.sub(r'href="([^"]+)"', link, content)
    content = content.replace("<table>", '<div class="table-scroll"><table>').replace("</table>", "</table></div>")
    sibling = "design-v0.2" if source.stem == "product-plan" else "product-plan"
    sibling_title = "早期设计与开发日志" if sibling == "design-v0.2" else "产品设计流大纲"
    html = f"""<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 36 36'%3E%3Cpath fill='%23234ce8' d='M0 9 18 0 36 9 18 18Z M0 15 6 12 18 18 30 12 36 15 18 24Z M0 22 6 19 18 25 30 19 36 22 18 31Z'/%3E%3C/svg%3E">
<title>{title} · VisionLab Agent</title><link rel="stylesheet" href="report.css?v=049"></head>
<body id="top"><header><a href="./">← 返回 VisionLab 详情页</a><span>VisionLab Agent</span></header>
<div class="layout"><aside><div class="kicker">目录</div><nav aria-label="文档目录">{''.join(headings)}</nav></aside>
<main class="doc-body"><h1>{title}</h1>{content}
<footer><a href="./">← VisionLab 工作台</a><a href="{sibling}.html">{sibling_title}</a><a class="link-ref" href="{REPO_DOCS}{source.name}">仓库原文</a></footer></main></div></body></html>
"""
    (SITE / READERS[source.name]).write_text(html, encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("agent_repo", type=Path, help="VisionLabAgent repository root")
    repo = parser.parse_args().agent_repo
    for name in ("product-plan.md", "development.md"):
        render(repo / "docs" / name)
