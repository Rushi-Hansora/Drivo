"""Generate docs/drivo-implementation-specification.pdf from docs/implementation-specification.md.

Uses standard-library Python Markdown-to-HTML conversion and headless Microsoft Edge
or Google Chrome (--print-to-pdf) so no external Python/Node packages are required.
"""

from __future__ import annotations

import html
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
MD_PATH = ROOT_DIR / "docs" / "implementation-specification.md"
HTML_PATH = ROOT_DIR / "docs" / ".spec-render-temp.html"
PDF_PATH = ROOT_DIR / "docs" / "drivo-implementation-specification.pdf"

BROWSER_CANDIDATES = [
    Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"),
    Path(r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"),
    Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe"),
]


def format_inline(text: str) -> str:
    escaped = html.escape(text, quote=False)
    # Restore escaped \$ used for prose prices
    escaped = escaped.replace(r"\$", "$")
    # Inline code
    escaped = re.sub(
        r"`([^`]+)`",
        lambda m: f"<code>{m.group(1)}</code>",
        escaped,
    )
    # Bold
    escaped = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", escaped)
    # Italic
    escaped = re.sub(r"(?<!\*)\*([^*]+)\*(?!\*)", r"<em>\1</em>", escaped)
    # Links [label](url)
    escaped = re.sub(
        r"\[([^\]]+)\]\(([^)]+)\)",
        r'<a href="\2">\1</a>',
        escaped,
    )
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
    body = rows[2:] if all(re.fullmatch(r":?-{3,}:?", c.replace(" ", "")) for c in rows[1]) else rows[1:]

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
            tag = list_stack.pop()
            out.append(f"</{tag}>")

    while i < len(lines):
        line = lines[i]
        stripped = line.strip()

        # Fenced code block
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

        if stripped == "---":
            close_lists()
            out.append("<hr />")
            i += 1
            continue

        # Headings
        heading_match = re.match(r"^(#{1,4})\s+(.+)$", stripped)
        if heading_match:
            close_lists()
            level = len(heading_match.group(1))
            out.append(f"<h{level}>{format_inline(heading_match.group(2))}</h{level}>")
            i += 1
            continue

        # Tables
        if stripped.startswith("|") and i + 1 < len(lines) and lines[i + 1].strip().startswith("|"):
            close_lists()
            table_html, i = parse_table(lines, i)
            out.append(table_html)
            continue

        # Blockquote
        if stripped.startswith(">"):
            close_lists()
            out.append(f"<blockquote>{format_inline(stripped.lstrip('> '))}</blockquote>")
            i += 1
            continue

        # Lists (unordered or ordered)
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

        # Paragraph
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


def build_document(body_html: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Drivo — Implementation Specification</title>
  <style>
    @page {{
      size: A4;
      margin: 16mm 15mm 18mm 15mm;
    }}
    body {{
      font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, Arial, sans-serif;
      color: #0f172a;
      font-size: 10.2pt;
      line-height: 1.5;
      margin: 0;
    }}
    h1 {{
      font-size: 20pt;
      color: #0f172a;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 6px;
      margin-top: 0;
      margin-bottom: 10px;
    }}
    h2 {{
      font-size: 13.5pt;
      color: #1e293b;
      border-bottom: 1px solid #cbd5e1;
      padding-bottom: 3px;
      margin-top: 18px;
      margin-bottom: 8px;
      page-break-after: avoid;
    }}
    h3 {{
      font-size: 11pt;
      color: #334155;
      margin-top: 12px;
      margin-bottom: 4px;
      page-break-after: avoid;
    }}
    p {{
      margin: 5px 0 8px 0;
    }}
    ul, ol {{
      margin: 4px 0 10px 0;
      padding-left: 20px;
    }}
    li {{
      margin-bottom: 3px;
    }}
    code {{
      font-family: Consolas, "Courier New", monospace;
      font-size: 8.8pt;
      background: #f1f5f9;
      padding: 1px 4px;
      border-radius: 3px;
      color: #0f172a;
    }}
    pre {{
      background: #0f172a;
      color: #f8fafc;
      padding: 10px 12px;
      border-radius: 6px;
      font-size: 8.5pt;
      overflow-x: auto;
      page-break-inside: avoid;
    }}
    pre code {{
      background: transparent;
      color: inherit;
      padding: 0;
    }}
    table {{
      width: 100%;
      border-collapse: collapse;
      margin: 8px 0 14px 0;
      font-size: 9pt;
      page-break-inside: avoid;
    }}
    th, td {{
      border: 1px solid #cbd5e1;
      padding: 6px 8px;
      text-align: left;
      vertical-align: top;
    }}
    th {{
      background: #f1f5f9;
      font-weight: 600;
      color: #0f172a;
    }}
    tr:nth-child(even) td {{
      background: #f8fafc;
    }}
    hr {{
      border: none;
      border-top: 1px solid #e2e8f0;
      margin: 12px 0;
    }}
    blockquote {{
      border-left: 3px solid #64748b;
      margin: 8px 0;
      padding: 4px 12px;
      color: #334155;
      background: #f8fafc;
    }}
    a {{
      color: #2563eb;
      text-decoration: none;
    }}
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


def main() -> int:
    if not MD_PATH.exists():
        print(f"Missing markdown source: {MD_PATH}", file=sys.stderr)
        return 1

    md_text = MD_PATH.read_text(encoding="utf-8")
    html_content = build_document(markdown_to_html(md_text))
    HTML_PATH.write_text(html_content, encoding="utf-8")

    browser = find_browser()
    file_uri = HTML_PATH.resolve().as_uri()
    cmd = [
        str(browser),
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        "--no-pdf-header-footer",
        f"--print-to-pdf={PDF_PATH}",
        file_uri,
    ]
    try:
        result = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if result.returncode != 0 or not PDF_PATH.exists():
            print("Browser PDF generation failed:", result.stderr, file=sys.stderr)
            return 1
        print(f"Generated {PDF_PATH} ({PDF_PATH.stat().st_size} bytes)")
        return 0
    finally:
        if HTML_PATH.exists():
            os.remove(HTML_PATH)


if __name__ == "__main__":
    raise SystemExit(main())
