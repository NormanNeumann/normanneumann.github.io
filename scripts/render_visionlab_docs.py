"""Render the two living VisionLab documents from the published Agent checkout."""

import argparse
from html import escape
from pathlib import Path
import re
from urllib.parse import urljoin

from markdown import markdown


SITE = Path(__file__).resolve().parents[1] / "projects/visionlab"
REPO_DOCS = "https://github.com/NormanNeumann/VisionLabAgent/blob/main/docs/"
READERS = {
    "design-v0.2.md": "design-v0.2.html",
    "development.md": "development.html",
    "product-plan.md": "product-plan.html",
}


def journal_order(body):
    # The source appends dated updates after the original December 9 design notes.
    parts = re.split(r"(?=^## \d{4}-\d{2}-\d{2} · )", body, flags=re.M)
    intro, first_heading, notes = parts[0].partition("## ")
    archive = "## 2026-12-09 · 设计与首轮实现\n\n" + re.sub(
        r"^## ", "### ", first_heading + notes, flags=re.M
    )
    return intro + "\n\n".join(part.strip() for part in reversed(parts[1:])) + "\n\n" + archive


def render(source):
    title, body = source.read_text(encoding="utf-8").split("\n", 1)
    title = escape(title.removeprefix("# ").strip())
    if source.name == "development.md":
        body = journal_order(body)
    content = markdown(body, extensions=["tables", "fenced_code"])
    headings = []

    def heading(match):
        label = match[1]
        anchor = f"section-{len(headings) + 1}"
        headings.append(f'<a href="#{anchor}">{label}</a>')
        return f'<h2 id="{anchor}">{label}</h2>'

    def link(match):
        url = match[1]
        return 'href="' + READERS.get(url, urljoin(REPO_DOCS, url)) + '"'

    content = re.sub(r"<h2>(.*?)</h2>", heading, content)
    content = re.sub(r'href="([^"#]+)"', link, content)
    content = content.replace("<table>", '<div class="table-scroll"><table>').replace("</table>", "</table></div>")
    sibling = "development" if source.stem == "product-plan" else "product-plan"
    sibling_title = "设计与开发日志" if sibling == "development" else "产品设计流大纲"
    html = f"""<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} · VisionLab Agent</title><link rel="stylesheet" href="report.css?v=product-docs-1"></head>
<body id="top"><header><a href="../../#work">← 作品集</a><span>VisionLab Agent</span><a href="./">产品立项</a></header>
<div class="layout"><aside><div class="kicker">目录</div><nav aria-label="文档目录">{''.join(headings)}</nav></aside>
<main class="doc-body"><h1>{title}</h1>{content}
<footer><a href="./">← 产品立项</a><a href="{sibling}.html">{sibling_title}</a><a href="{REPO_DOCS}{source.name}">仓库原文 ↗</a></footer></main></div></body></html>
"""
    (SITE / READERS[source.name]).write_text(html, encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("agent_repo", type=Path, help="VisionLabAgent repository root")
    repo = parser.parse_args().agent_repo
    for name in ("product-plan.md", "development.md"):
        render(repo / "docs" / name)
