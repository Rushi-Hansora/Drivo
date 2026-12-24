"""Generate Drivo specification PDFs from Markdown sources.

Generates:
  - docs/drivo-implementation-specification.pdf (from docs/implementation-specification.md)
  - docs/drivo-auth-specification.pdf (from docs/auth-architecture-spec.md, if present)
"""

from __future__ import annotations

import html
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
SPECS = [
    (
        ROOT_DIR / "docs" / "implementation-specification.md",
        ROOT_DIR / "docs" / "drivo-implementation-specification.pdf",
        "Drivo — Implementation Specification",
    ),
    (
        ROOT_DIR / "docs" / "auth-architecture-spec.md",
        ROOT_DIR / "docs" / "drivo-auth-specification.pdf",
        "Drivo — Authentication Architecture & Trade-Offs Specification",
    ),
    (
        ROOT_DIR / "docs" / "guide-evaluation-roadmap.md",
        ROOT_DIR / "docs" / "drivo-guide-evaluation-roadmap.pdf",
        "Drivo — Project Evaluation Roadmap & Feature Walkthrough Guide",
    ),
    (
        ROOT_DIR / "docs" / "tech-stack-study-guide.md",
        ROOT_DIR / "docs" / "drivo-tech-stack-study-guide.pdf",
        "Drivo — Technology Stack, Alternatives & Trade-Offs Study Guide",
    ),
    (
        ROOT_DIR / "docs" / "srs-specification.md",
        ROOT_DIR / "docs" / "drivo-srs-specification.pdf",
        "Drivo — Software Requirements Specification (SRS) with Prahari Add-On",
    ),
    (
        ROOT_DIR / "docs" / "database-schema-specification.md",
        ROOT_DIR / "docs" / "drivo-database-schema.pdf",
        "Drivo — PostgreSQL 16 & Prisma Database Schema Specification",
    ),
    (
        ROOT_DIR / "docs" / "system-architecture-specification.md",
        ROOT_DIR / "docs" / "drivo-system-architecture.pdf",
        "Drivo — System Architecture, Security & Prahari Integration Specification",
    ),
    (
        ROOT_DIR / "docs" / "drivo-full-database-diagram.md",
        ROOT_DIR / "docs" / "drivo-full-database-diagram.pdf",
        "Drivo — Complete Visual Database Schema & ER Diagrams",
    ),
]

BROWSER_CANDIDATES = [
    Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"),
    Path(r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"),
    Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe"),
]


def format_inline(text: str) -> str:
    escaped = html.escape(text, quote=False)
    escaped = escaped.replace(r"\$", "$")
    escaped = re.sub(r"`([^`]+)`", lambda m: f"<code>{m.group(1)}</code>", escaped)
    escaped = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", escaped)
    escaped = re.sub(r"(?<!\*)\*([^*]+)\*(?!\*)", r"<em>\1</em>", escaped)
    escaped = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2">\1</a>', escaped)
    return escaped


def parse_table(lines: list[str], start: int) -> tuple[str, int]:
    rows: list[list[str]] = []
    idx = start
    while idx < len(lines) and lines[idx].strip().startswith("|"):
        raw = lines[idx].strip().strip("|")
        cells = [cell.strip() for cell in raw.split("|")]
        rows.append(cells)
        idx += 1

    if len(rows) < 2:
        return f"<p>{format_inline(lines[start])}</p>", start + 1

    header = rows[0]
    body = (
        rows[2:]
        if all(re.fullmatch(r":?-{3,}:?", c.replace(" ", "")) for c in rows[1])
        else rows[1:]
    )

    parts = ["<table><thead><tr>"]
    for col in header:
        parts.append(f"<th>{format_inline(col)}</th>")
    parts.append("</tr></thead><tbody>")
    for row in body:
        parts.append("<tr>")
        for col in row:
            parts.append(f"<td>{format_inline(col)}</td>")
        parts.append("</tr>")
    parts.append("</tbody></table>")
    return "".join(parts), idx


def markdown_to_html(md_text: str) -> str:
    lines = md_text.splitlines()
    out: list[str] = []
    i = 0
    in_code = False
    code_lines: list[str] = []
    list_stack: list[str] = []

    def close_lists() -> None:
        while list_stack:
            out.append(f"</{list_stack.pop()}>")

    while i < len(lines):
        line = lines[i]
        stripped = line.strip()

        if stripped.startswith("```"):
            close_lists()
            if not in_code:
                in_code = True
                code_lines = []
            else:
                in_code = False
                out.append(f"<pre><code>{html.escape(chr(10).join(code_lines))}</code></pre>")
            i += 1
            continue

        if in_code:
            code_lines.append(line)
            i += 1
            continue

        if not stripped:
            close_lists()
            i += 1
            continue

        if stripped.startswith("<figure"):
            close_lists()
            fig_lines = [line]
            while "</figure>" not in line and i + 1 < len(lines):
                i += 1
                line = lines[i]
                fig_lines.append(line)
            out.append("\n".join(fig_lines))
            i += 1
            continue

        if stripped == "---":
            close_lists()
            out.append("<hr />")
            i += 1
            continue

        heading_match = re.match(r"^(#{1,4})\s+(.+)$", stripped)
        if heading_match:
            close_lists()
            level = len(heading_match.group(1))
            out.append(f"<h{level}>{format_inline(heading_match.group(2))}</h{level}>")
            i += 1
            continue

        if stripped.startswith("|") and i + 1 < len(lines) and lines[i + 1].strip().startswith("|"):
            close_lists()
            table_html, i = parse_table(lines, i)
            out.append(table_html)
            continue

        if stripped.startswith(">"):
            close_lists()
            out.append(f"<blockquote>{format_inline(stripped.lstrip('> '))}</blockquote>")
            i += 1
            continue

        ul_match = re.match(r"^(\s*)[-*]\s+(.+)$", line)
        ol_match = re.match(r"^(\s*)\d+\.\s+(.+)$", line)
        if ul_match or ol_match:
            tag = "ul" if ul_match else "ol"
            content = ul_match.group(2) if ul_match else ol_match.group(2)  # type: ignore[union-attr]
            if not list_stack or list_stack[-1] != tag:
                close_lists()
                list_stack.append(tag)
                out.append(f"<{tag}>")
            out.append(f"<li>{format_inline(content)}</li>")
            i += 1
            continue

        close_lists()
        para_lines = [stripped]
        i += 1
        while (
            i < len(lines)
            and lines[i].strip()
            and not lines[i].strip().startswith(("#", "-", "*", "|", ">", "```"))
            and not re.match(r"^\d+\.\s+", lines[i].strip())
        ):
            para_lines.append(lines[i].strip())
            i += 1
        out.append(f"<p>{format_inline(' '.join(para_lines))}</p>")

    close_lists()
    return "\n".join(out)


def build_document(title: str, body_html: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>{html.escape(title)}</title>
  <style>
    @page {{ size: A4; margin: 16mm 15mm 18mm 15mm; }}
    body {{ font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, Arial, sans-serif; color: #0f172a; font-size: 10pt; line-height: 1.5; margin: 0; }}
    h1 {{ font-size: 19pt; color: #0f172a; border-bottom: 2px solid #0f172a; padding-bottom: 6px; margin-top: 0; margin-bottom: 10px; }}
    h2 {{ font-size: 13pt; color: #1e293b; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; margin-top: 16px; margin-bottom: 8px; page-break-after: avoid; }}
    h3 {{ font-size: 10.8pt; color: #334155; margin-top: 12px; margin-bottom: 4px; page-break-after: avoid; }}
    p {{ margin: 5px 0 8px 0; }}
    ul, ol {{ margin: 4px 0 10px 0; padding-left: 20px; }}
    li {{ margin-bottom: 3px; }}
    code {{ font-family: Consolas, "Courier New", monospace; font-size: 8.6pt; background: #f1f5f9; padding: 1px 4px; border-radius: 3px; color: #0f172a; }}
    pre {{ background: #0f172a; color: #f8fafc; padding: 10px 12px; border-radius: 6px; font-size: 8.3pt; overflow-x: auto; page-break-inside: avoid; }}
    pre code {{ background: transparent; color: inherit; padding: 0; }}
    table {{ width: 100%; border-collapse: collapse; margin: 8px 0 14px 0; font-size: 8.8pt; page-break-inside: avoid; }}
    th, td {{ border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }}
    th {{ background: #f1f5f9; font-weight: 600; color: #0f172a; }}
    tr:nth-child(even) td {{ background: #f8fafc; }}
    hr {{ border: none; border-top: 1px solid #e2e8f0; margin: 12px 0; }}
    blockquote {{ border-left: 3px solid #64748b; margin: 8px 0; padding: 4px 12px; color: #334155; background: #f8fafc; }}
    a {{ color: #2563eb; text-decoration: none; }}
    figure.srs-diagram {{ margin: 12px 0 16px 0; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; background: #ffffff; text-align: center; page-break-inside: avoid; break-inside: avoid; }}
    figure.srs-diagram svg {{ width: 100%; height: auto; max-height: 520px; display: block; margin: 0 auto; }}
    figure.srs-diagram figcaption {{ margin-top: 8px; font-size: 8.8pt; font-weight: 600; color: #334155; }}
  </style>
</head>
<body>
{body_html}
</body>
</html>
"""


def find_browser() -> Path:
    for candidate in BROWSER_CANDIDATES:
        if candidate.exists():
            return candidate
    raise FileNotFoundError("Could not find Microsoft Edge or Google Chrome to render PDF.")


def render_pdf(browser: Path, md_path: Path, pdf_path: Path, title: str) -> None:
    html_path = md_path.parent / f".temp-{md_path.stem}.html"
    md_text = md_path.read_text(encoding="utf-8")
    html_path.write_text(build_document(title, markdown_to_html(md_text)), encoding="utf-8")
    cmd = [
        str(browser),
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        "--no-pdf-header-footer",
        f"--print-to-pdf={pdf_path}",
        html_path.resolve().as_uri(),
    ]
    try:
        result = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if result.returncode != 0 or not pdf_path.exists():
            raise RuntimeError(f"Browser PDF generation failed for {pdf_path}: {result.stderr}")
        print(f"Generated {pdf_path} ({pdf_path.stat().st_size} bytes)")
    finally:
        if html_path.exists():
            os.remove(html_path)


def main() -> int:
    browser = find_browser()
    targets = {arg.lower() for arg in sys.argv[1:]}
    for md_path, pdf_path, title in SPECS:
        if targets and md_path.stem.lower() not in targets and pdf_path.stem.lower() not in targets:
            continue
        if md_path.exists():
            render_pdf(browser, md_path, pdf_path, title)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
