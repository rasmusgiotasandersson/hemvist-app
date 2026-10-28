#!/usr/bin/env python3
"""Rename or move a file or folder and keep every markdown link pointing at it intact.

Usage: uv run .template/workspace/links.py OLD NEW [--root DIR]
Paths are relative to the root (default: current directory). Standard library only.
"""
import argparse
import os
import re
import sys
from pathlib import Path
from urllib.parse import quote, unquote

SKIP = {".git", ".venv", "node_modules", "__pycache__"}
# Inline links and images: [text](target) / [text](<target with spaces> "title").
INLINE = re.compile(r'(\]\()(<[^>\n]+>|[^)\s]+)')
# Reference definitions: [label]: target
REFDEF = re.compile(r'^(\s{0,3}\[[^\]\n]+\]:\s+)(<[^>\n]+>|\S+)', re.M)
FENCE = re.compile(r'^\s*(```|~~~)')
EXTERNAL = re.compile(r'^([a-zA-Z][a-zA-Z0-9+.-]*:|//|/|#)')


def markdown_files(root: Path):
    for dp, dns, fns in os.walk(root):
        dns[:] = [d for d in dns if d not in SKIP]
        for fn in fns:
            if fn.lower().endswith((".md", ".markdown")):
                yield Path(dp, fn)


def remap(old: Path, new: Path):
    def f(p: Path) -> Path:
        if p == old:
            return new
        if old in p.parents:
            return new / p.relative_to(old)
        return p
    return f


def encode(rel: str) -> str:
    out = quote(rel, safe="/.-_~@:,+()")
    return out if "(" not in out and ")" not in out else "<" + rel + ">"


def rewrite_target(raw: str, src_old: Path, src_new: Path, f) -> str:
    wrapped = raw.startswith("<")
    target = raw[1:-1] if wrapped else raw
    if EXTERNAL.match(target):
        return raw
    path, sep, frag = target.partition("#")
    if not path:
        return raw
    abs_old = Path(os.path.normpath(src_old.parent / unquote(path)))
    abs_new = f(abs_old)
    rel = os.path.relpath(abs_new, src_new.parent).replace(os.sep, "/")
    if rel == unquote(path):
        return raw
    return encode(rel) + sep + frag


def rewrite_text(text: str, src_old: Path, src_new: Path, f) -> str:
    out, fenced = [], False
    for line in text.splitlines(keepends=True):
        if FENCE.match(line):
            fenced = not fenced
            out.append(line)
            continue
        if not fenced:
            line = INLINE.sub(lambda m: m.group(1) + rewrite_target(m.group(2), src_old, src_new, f), line)
            line = REFDEF.sub(lambda m: m.group(1) + rewrite_target(m.group(2), src_old, src_new, f), line)
        out.append(line)
    return "".join(out)


def referrers(root: Path, rel: str) -> list[str]:
    """Markdown files (other than the target itself) that link to rel, or into it when it is a folder."""
    root = root.resolve(); target = (root / rel).resolve(); found = []
    for src in markdown_files(root):
        if src == target:
            continue
        fenced, hit = False, False
        for line in src.read_text(errors="ignore").splitlines():
            if FENCE.match(line):
                fenced = not fenced
                continue
            if fenced:
                continue
            for m in list(INLINE.finditer(line)) + list(REFDEF.finditer(line)):
                raw = m.group(2); t = raw[1:-1] if raw.startswith("<") else raw
                if EXTERNAL.match(t):
                    continue
                path = t.partition("#")[0]
                if path:
                    dest = Path(os.path.normpath(src.parent / unquote(path)))
                    hit = hit or dest == target or target in dest.parents
        if hit:
            found.append(src.relative_to(root).as_posix())
    return sorted(found)


def rename(root: Path, old_rel: str, new_rel: str) -> list[str]:
    """Move old_rel to new_rel under root and fix links. Returns the markdown files rewritten."""
    root = root.resolve()
    old, new = (root / old_rel).resolve(), (root / new_rel).resolve()
    for p in (old, new):
        if p != root and root not in p.parents:
            raise PermissionError(str(p))
    if not old.exists():
        raise FileNotFoundError(old_rel)
    if new.exists():
        raise FileExistsError(new_rel)
    f = remap(old, new)
    # Read everything before moving so each file's links resolve against where it used to be.
    docs = {p: p.read_text() for p in markdown_files(root)}
    new.parent.mkdir(parents=True, exist_ok=True)
    old.rename(new)
    changed = []
    for src_old, text in docs.items():
        src_new = f(src_old)
        updated = rewrite_text(text, src_old, src_new, f)
        if updated != text:
            src_new.write_text(updated)
            changed.append(src_new.relative_to(root).as_posix())
    return changed


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("old")
    ap.add_argument("new")
    ap.add_argument("--root", default=".")
    a = ap.parse_args()
    try:
        changed = rename(Path(a.root), a.old, a.new)
    except (FileNotFoundError, FileExistsError, PermissionError) as e:
        sys.exit(f"{type(e).__name__}: {e}")
    print(f"moved {a.old} -> {a.new}")
    for c in changed:
        print(f"updated links in {c}")


if __name__ == "__main__":
    main()
