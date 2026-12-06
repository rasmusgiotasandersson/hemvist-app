"""The project's start page data: what PROJECT.md says it is, and its activity from git. Standard library only."""
import re
import subprocess
import time
from pathlib import Path

SEP = "\x1f"
DAY = 86400


def git(root: Path, *args: str) -> str | None:
    try:
        r = subprocess.run(["git", "-C", str(root), *args], capture_output=True, text=True, timeout=20)
    except (OSError, subprocess.TimeoutExpired):
        return None
    return r.stdout if r.returncode == 0 else None


def summary_line(root: Path) -> str | None:
    """The first paragraph of PROJECT.md that is prose (not a heading, list, table or comment)."""
    try:
        text = (root / "PROJECT.md").read_text(encoding="utf-8")
    except OSError:
        return None
    for para in re.split(r"\n\s*\n", text):
        p = para.strip()
        if p and not re.match(r"#|[-*+]\s|\||<|>|```|\d+\.\s", p):
            p = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", p)          # links keep their text
            return " ".join(re.sub(r"(\*\*|__|\*|`)", "", p).split())
    return None


def overview(root: Path, now: float | None = None) -> dict:
    now = now or time.time()
    out = {"name": root.name, "summary": summary_line(root), "git": False}
    log = git(root, "log", f"--format=%ct{SEP}%s{SEP}%(trailers:key=Co-Authored-By,valueonly,separator=;)")
    if log is None:
        return out
    commits = []
    for line in log.splitlines():
        t, subject, co = (line.split(SEP) + ["", "", ""])[:3]
        if t.isdigit():
            commits.append({"t": int(t), "subject": subject, "agent": bool(co.strip())})
    status = git(root, "status", "--porcelain") or ""
    origin = (git(root, "remote", "get-url", "origin") or "").strip() or None
    out.update(
        git=True,
        commits=len(commits),
        agent=sum(c["agent"] for c in commits),
        month=sum(now - c["t"] < 30 * DAY for c in commits),
        weeks=[sum(int((now - c["t"]) // (7 * DAY)) == 11 - i for c in commits) for i in range(12)],   # oldest first
        first=commits[-1]["t"] if commits else None,
        recent=commits[:8],
        changed=len([l for l in status.splitlines() if l.strip()]),
        origin=origin,
    )
    return out
