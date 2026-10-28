#!/usr/bin/env python3
"""Workspace server: serves a project's file tree and edits its files.

Usage: uv run .template/workspace/server.py [--root DIR] [--port N] [--open]
Standard library only. Binds to localhost.
"""
import argparse
import json
import os
import re
import sys
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from links import rename

HERE = Path(__file__).parent
SKIP = {".git", ".venv", "node_modules", "__pycache__", ".DS_Store"}
NOTES = "notes"
UNTITLED = "untitled"
# Files that exist for tools, not for the person's own work. They stay visible, grouped under "system".
# A name is not system just because it starts with a dot.
SYSTEM_FILES = {".template", ".claude", ".cursor", ".github", ".gitignore", ".python-version",
                "AGENTS.md", "CLAUDE.md", "pyproject.toml", "uv.lock", "bootstrap.sh"}


def should_open() -> bool:
    """Open the browser only when a person started the server from a terminal, never from an agent, script or test."""
    return sys.stdout.isatty() and not os.environ.get("NO_OPEN")


def is_system(p: Path) -> bool:
    return p.name in SYSTEM_FILES


def slug(line: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", re.sub(r"[#*_`>\[\]()!-]+", " ", line).lower()).strip("-")
    return "-".join(s.split("-")[:8])[:60].strip("-")


def autoname(root: Path, rel: str, text: str, final: bool) -> str | None:
    """New path for a still-untitled note, named from its first line, or None.
    Named once there is a second line of content, or when the user leaves the note."""
    p = Path(rel)
    if p.parent.as_posix() != NOTES or not re.fullmatch(UNTITLED + r"(-\d+)?\.md", p.name):
        return None
    lines = [l for l in text.splitlines() if l.strip()]
    if not lines or not (final or len(lines) > 1):
        return None
    base = slug(lines[0])
    if not base:
        return None
    new, n = f"{NOTES}/{base}.md", 2
    while (root / new).exists():
        new, n = f"{NOTES}/{base}-{n}.md", n + 1
    return new


def tree(d: Path, root: Path):
    out, system = [], []
    for p in sorted(d.iterdir(), key=lambda p: (p.is_file(), p.name.lower())):
        if p.name in SKIP:
            continue
        rel = p.relative_to(root).as_posix()
        node = ({"name": p.name, "path": rel, "dir": True, "children": tree(p, root)} if p.is_dir()
                else {"name": p.name, "path": rel, "dir": False})
        (system if d == root and is_system(p) else out).append(node)
    if system:
        out.append({"name": "system", "path": "", "dir": True, "group": True, "children": system})
    return out


def make_handler(root: Path):
    def safe(rel: str) -> Path:
        p = (root / rel).resolve()
        if p != root and root not in p.parents:
            raise PermissionError(rel)
        return p

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def reply(self, code, body, ctype="application/json"):
            data = body if isinstance(body, bytes) else (
                body.encode() if isinstance(body, str) else json.dumps(body).encode())
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def route(self, method):
            u = urlparse(self.path)
            q = {k: v[0] for k, v in parse_qs(u.query).items()}
            length = int(self.headers.get("Content-Length") or 0)
            body = self.rfile.read(length).decode() if length else ""
            try:
                if method == "GET" and u.path == "/":
                    return self.reply(200, (HERE / "index.html").read_bytes(), "text/html; charset=utf-8")
                if method == "GET" and u.path == "/api/tree":
                    return self.reply(200, {"name": root.name, "children": tree(root, root)})
                if method == "GET" and u.path == "/api/file":
                    return self.reply(200, safe(q["path"]).read_text(), "text/plain; charset=utf-8")
                if method == "GET" and u.path == "/api/stat":
                    return self.reply(200, {"mtime": safe(q["path"]).stat().st_mtime_ns})
                if method == "PUT" and u.path == "/api/file":
                    p = safe(q["path"])
                    p.parent.mkdir(parents=True, exist_ok=True)
                    p.write_text(body)
                    rel = p.relative_to(root).as_posix()
                    new = autoname(root, rel, body, q.get("final") == "1")
                    if new:
                        rename(root, rel, new)
                        rel, p = new, root / new
                    return self.reply(200, {"path": rel, "mtime": p.stat().st_mtime_ns})
                if method == "POST" and u.path == "/api/rename":
                    req = json.loads(body)
                    changed = rename(root, req["from"], req["to"])
                    return self.reply(200, {"path": req["to"], "changed": changed})
                if method == "POST" and u.path == "/api/new":
                    req = json.loads(body or "{}")
                    if req.get("dir"):
                        safe(req["path"]).mkdir(parents=True, exist_ok=True)
                        return self.reply(200, {"path": req["path"]})
                    rel = req.get("path")
                    if not rel:
                        rel, n = f"{NOTES}/{UNTITLED}.md", 2
                        while (root / rel).exists():
                            rel, n = f"{NOTES}/{UNTITLED}-{n}.md", n + 1
                    p = safe(rel)
                    if p.exists():
                        return self.reply(409, {"error": "exists"})
                    p.parent.mkdir(parents=True, exist_ok=True)
                    p.write_text("")
                    return self.reply(200, {"path": p.relative_to(root).as_posix()})
                return self.reply(404, {"error": "not found"})
            except PermissionError:
                return self.reply(403, {"error": "outside project"})
            except UnicodeDecodeError:
                return self.reply(415, {"error": "not a text file"})
            except FileExistsError:
                return self.reply(409, {"error": "exists"})
            except (FileNotFoundError, KeyError, IsADirectoryError):
                return self.reply(404, {"error": "not found"})

        def do_GET(self):
            self.route("GET")

        def do_PUT(self):
            self.route("PUT")

        def do_POST(self):
            self.route("POST")

    return Handler


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=".")
    ap.add_argument("--port", type=int, default=0, help="0 picks a free port")
    ap.add_argument("--open", action="store_true", help="open the page in the browser")
    a = ap.parse_args()
    root = Path(a.root).resolve()
    srv = ThreadingHTTPServer(("127.0.0.1", a.port), make_handler(root))
    url = f"http://localhost:{srv.server_address[1]}"
    print(f"workspace for {root} at {url}", flush=True)
    if a.open and should_open():
        webbrowser.open(url)
    srv.serve_forever()


if __name__ == "__main__":
    main()
