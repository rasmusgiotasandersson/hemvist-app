#!/usr/bin/env python3
"""The app's line to the kit's Python, so table formulas and link handling have one implementation, shared with
the agents that run the same scripts. Reads one JSON request per line on stdin and answers one JSON line on stdout:
    {"id": 1, "op": "eval", "args": {"text": "..."}}  ->  {"id": 1, "ok": true, "result": ...}
Standard library only. KIT names the kit folder (default: the .template/ next to the app)."""
import json
import os
import sys
import traceback
from pathlib import Path

KIT = Path(os.environ.get("KIT") or Path(__file__).resolve().parent.parent.parent / ".template")
sys.path[:0] = [str(KIT / "workspace"), str(KIT / "scripts")]

import eval_tables  # noqa: E402
import links  # noqa: E402


def handle(op, a):
    if op == "eval":                      # recompute and align the formula tables in a piece of markdown
        text, errors = eval_tables.process_text(a["text"])
        return {"text": text, "errors": errors}
    root = Path(a.get("root", ".")).resolve()
    if op == "info":                      # what deleting a path would affect
        rel = a["rel"]
        return {"linkers": links.referrers(root, rel), "roles": links.roles(rel), "mentions": links.mentions(root, rel)}
    if op == "rename":                    # move a file or folder and rewrite every link to it
        return {"changed": links.rename(root, a["from"], a["to"])}
    raise ValueError(f"unknown op {op}")


for line in sys.stdin:
    try:
        req = json.loads(line)
    except ValueError:
        continue
    try:
        out = {"id": req.get("id"), "ok": True, "result": handle(req.get("op"), req.get("args") or {})}
    except Exception as e:  # report it to the app rather than ending the line
        out = {"id": req.get("id"), "ok": False, "error": f"{type(e).__name__}: {e}", "trace": traceback.format_exc()[-2000:]}
    sys.stdout.write(json.dumps(out) + "\n")
    sys.stdout.flush()
