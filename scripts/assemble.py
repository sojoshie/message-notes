#!/usr/bin/env python3
"""Joins the page's styles, scripts and one training into a single HTML file.

    assemble.py OUT.html [TRAINING.json]

Without a training the page is empty, which is what the Mac app needs.
"""
import json
import pathlib
import subprocess
import sys
import tempfile

PAGE = pathlib.Path(__file__).resolve().parent.parent / "src" / "page"

# The scripts share one scope, so this order matters. app.js starts everything and stays last.
SCRIPTS = [
    "phone-link", "bible", "links", "finds", "library", "outline-pdf", "quotes", "extras", "typed-notes",
    "references", "review", "plan", "group", "answers", "pray", "speak", "mentions", "typing", "menu", "sync", "phone-layout", "app",
]


def check_syntax(js: str) -> None:
    """Stops the build on a syntax error, using the JavaScript engine that comes with macOS."""
    if sys.platform != "darwin":
        return
    with tempfile.NamedTemporaryFile("w", suffix=".js", encoding="utf-8") as f:
        f.write("function check(){" + js + "\n}")
        f.flush()
        subprocess.run(["osascript", "-l", "JavaScript", f.name], check=True, stdout=subprocess.DEVNULL)


def assemble(training: str = "[]") -> str:
    js = "\n".join((PAGE / f"{name}.js").read_text("utf-8") for name in SCRIPTS)
    if "</script" in js:
        sys.exit("A script contains </script, which would end the page early.")
    check_syntax(js)
    json.loads(training)
    page = (PAGE / "index.template.html").read_text("utf-8")
    for mark, text in (
        ("/*CSS*/", (PAGE / "app.css").read_text("utf-8")),
        ("/*JS*/", js),
        ("/*DATA*/", training.replace("</", "<\\/")),
    ):
        page = page.replace(mark, text, 1)
    return page


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    data = pathlib.Path(sys.argv[2]).read_text("utf-8") if len(sys.argv) > 2 else "[]"
    pathlib.Path(sys.argv[1]).write_text(assemble(data), "utf-8")
