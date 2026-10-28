"""Coding agents the workspace can talk to, behind one small interface. Standard library only.

An agent runs as a command in the project folder. Whatever it prints is turned into a few agent-neutral events:
    {"type": "session", "id": ...}                       a conversation id to continue it later
    {"type": "text", "text": ...}                        something the agent said
    {"type": "tool", "id", "name", "summary"}            something it is doing (editing a file, running a command)
    {"type": "tool_result", "id", "error", "text"}       how that went
    {"type": "done", "ok", "text", "session", "cost", "denied"}   the end of the turn
    {"type": "error", "message"}                         it could not run
The page only knows these, so another agent is a new class here, not a change to the page.
"""
import json
import os
import shutil
import signal
import subprocess
import threading
from pathlib import Path


class Agent:
    id = ""
    name = ""
    install_hint = ""

    def available(self) -> bool:
        raise NotImplementedError

    models: list = []     # [{"id", "label"}]: what the person can choose between, cheapest to dearest is theirs to judge

    def command(self, message: str, session: str | None, continue_last: bool, model: str | None = None) -> list[str]:
        raise NotImplementedError

    def events(self, line: str):
        """Yield neutral events for one line of the agent's output."""
        raise NotImplementedError

    def auth(self) -> dict:
        """Which account the agent will use, so the person is never surprised by what it costs: {"label", "billed"}."""
        return {"label": "unknown", "billed": None, "signedIn": True}


def _short(text, n=160):
    text = " ".join(str(text).split())
    return text if len(text) <= n else text[: n - 1] + "…"


class Claude(Agent):
    id = "claude"
    name = "Claude Code"
    install_hint = "Install Claude Code from https://claude.com/claude-code and sign in once by running `claude` in a terminal."
    # Edits are accepted without asking; of the shell commands only the template's own scripts and everyday git
    # (not push) are allowed, since there is nobody at a prompt. The project's .claude/settings.json adds to this.
    MAX_STEPS = 40        # a confused agent must not loop on the person's allowance
    models = [{"id": "", "label": "Default"}, {"id": "sonnet", "label": "Sonnet"}, {"id": "opus", "label": "Opus"}, {"id": "haiku", "label": "Haiku"}]
    ALLOWED = ["Bash(uv run:*)", "Bash(git status:*)", "Bash(git diff:*)", "Bash(git log:*)", "Bash(git show:*)",
               "Bash(git add:*)", "Bash(git commit:*)"]

    def binary(self) -> str | None:
        return os.environ.get("WORKSPACE_CLAUDE") or shutil.which("claude")   # the override is for tests

    def available(self) -> bool:
        return bool(self.binary())

    _auth = (0.0, None)

    def auth(self):
        """claude.ai login (subscription) or an API key (billed per token). Claude Code uses ANTHROPIC_API_KEY when it is set."""
        import time
        if time.time() - self._auth[0] < 60 and self._auth[1]:
            return self._auth[1]
        if os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN"):
            result = {"label": "an API key in the environment (billed per token)", "billed": True, "signedIn": True}
        else:
            try:
                r = subprocess.run([self.binary(), "auth", "status"], capture_output=True, text=True, timeout=8)
                info = json.loads(r.stdout)
            except (OSError, ValueError, subprocess.SubprocessError, TypeError):
                info = {}
            if not info.get("loggedIn"):
                result = {"label": "Not signed in. Run `claude auth login` in a terminal.", "billed": None, "signedIn": False}
            elif info.get("authMethod") == "claude.ai":
                plan = info.get("subscriptionType")
                result = {"label": "your Claude subscription" + (f" ({plan} plan)" if plan else ""), "billed": False, "signedIn": True}
            else:
                result = {"label": f"{info.get('authMethod', 'another login')} (may be billed per token)", "billed": True, "signedIn": True}
        Claude._auth = (time.time(), result)
        return result

    def command(self, message, session, continue_last, model=None):
        cmd = [self.binary(), "-p", message, "--output-format", "stream-json", "--verbose", "--max-turns", str(self.MAX_STEPS),
               "--permission-mode", "acceptEdits", "--allowedTools", *self.ALLOWED]
        if model in {m["id"] for m in self.models if m["id"]}:
            cmd += ["--model", model]
        if session:
            cmd += ["--resume", session]
        elif continue_last:
            cmd += ["--continue"]
        return cmd

    def events(self, line):
        try:
            e = json.loads(line)
        except ValueError:
            return
        kind = e.get("type")
        if kind == "system" and e.get("subtype") == "init":
            yield {"type": "session", "id": e.get("session_id"), "model": e.get("model")}
        elif kind == "assistant":
            for block in (e.get("message") or {}).get("content") or []:
                if block.get("type") == "text" and block.get("text", "").strip():
                    yield {"type": "text", "text": block["text"]}
                elif block.get("type") == "tool_use":
                    yield {"type": "tool", "id": block.get("id"), "name": block.get("name"), "summary": self.summary(block)}
        elif kind == "user":
            content = (e.get("message") or {}).get("content")
            for block in content if isinstance(content, list) else []:
                if block.get("type") == "tool_result":
                    body = block.get("content")
                    if isinstance(body, list):
                        body = " ".join(b.get("text", "") for b in body if isinstance(b, dict))
                    yield {"type": "tool_result", "id": block.get("tool_use_id"), "error": bool(block.get("is_error")), "text": _short(body or "", 300)}
        elif kind == "result":
            denied = sorted({d.get("tool_name", "?") for d in e.get("permission_denials") or []})
            sub = e.get("subtype") or ""
            text = e.get("result") or ""
            if sub == "error_max_turns":
                text = f"It stopped after {self.MAX_STEPS} steps. Say \"continue\" to carry on."
            elif sub.startswith("error") and not text:
                text = "It stopped: " + sub.replace("_", " ") + "."
            yield {"type": "done", "ok": not e.get("is_error") and not sub.startswith("error"), "text": text, "session": e.get("session_id"),
                   "cost": e.get("total_cost_usd"), "denied": denied}

    @staticmethod
    def summary(block):
        args = block.get("input") or {}
        name = block.get("name", "")
        for key in ("file_path", "path", "notebook_path"):
            if args.get(key):
                return _short(args[key])
        if name == "Bash":
            return _short(args.get("command", ""))
        for key in ("pattern", "query", "url", "description", "prompt"):
            if args.get(key):
                return _short(args[key])
        return ""


AGENTS = {a.id: a for a in (Claude(),)}


def listing():
    return [{"id": a.id, "name": a.name, "available": a.available(), "hint": a.install_hint, "auth": a.auth() if a.available() else None, "models": a.models}
            for a in AGENTS.values()]


def _kill(proc):
    try:
        if os.name == "nt":
            proc.terminate()
        else:
            os.killpg(proc.pid, signal.SIGTERM)
    except (ProcessLookupError, PermissionError, OSError):
        pass


class Run:
    """One turn of one agent, as a stream of events. stop() ends it early."""

    def __init__(self, agent: Agent, cwd: Path, message: str, session=None, continue_last=False, model=None):
        self.agent, self.cwd, self.message, self.session, self.continue_last, self.model = agent, Path(cwd), message, session, continue_last, model
        self.proc = None
        self.stopped = False
        self.finished = threading.Event()

    @property
    def alive(self):
        return not self.finished.is_set()

    def stop(self):
        self.stopped = True
        if self.proc and self.proc.poll() is None:
            _kill(self.proc)

    def events(self):
        try:
            if not self.agent.available():
                yield {"type": "error", "message": f"{self.agent.name} is not installed. {self.agent.install_hint}"}
                return
            try:
                self.proc = subprocess.Popen(self.agent.command(self.message, self.session, self.continue_last, self.model), cwd=self.cwd,
                                             stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
                                             encoding="utf-8", errors="replace", **({} if os.name == "nt" else {"start_new_session": True}))
            except OSError as e:
                yield {"type": "error", "message": f"Could not start {self.agent.name}: {e}"}
                return
            errors = []
            threading.Thread(target=lambda: errors.extend(self.proc.stderr), daemon=True).start()
            done = False
            for line in self.proc.stdout:
                for ev in self.agent.events(line):
                    done = done or ev["type"] == "done"
                    yield ev
            code = self.proc.wait()
            if self.stopped:
                yield {"type": "done", "ok": False, "text": "Stopped.", "session": self.session, "cost": None, "denied": []}
            elif not done:
                yield {"type": "error", "message": _short("".join(errors).strip() or f"{self.agent.name} stopped unexpectedly (exit code {code}).", 400)}
        finally:
            if self.proc and self.proc.poll() is None:
                _kill(self.proc)
            self.finished.set()
