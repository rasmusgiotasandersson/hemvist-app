#!/usr/bin/env python3
"""Run with: uv run .template/workspace/test_agents.py"""
import json
import os
import stat
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import agents

STUB = """#!{python}
import json, sys, time
args = sys.argv[1:]
msg = args[args.index("-p") + 1]
resumed = args[args.index("--resume") + 1] if "--resume" in args else None
out = lambda o: (print(json.dumps(o), flush=True))
out({{"type": "system", "subtype": "init", "session_id": resumed or "sess-1", "model": "stub"}})
if msg == "slow":
    time.sleep(30)
if msg == "crash":
    sys.stderr.write("boom: not logged in\\n"); sys.exit(3)
out({{"type": "assistant", "message": {{"content": [{{"type": "text", "text": "hello " + msg}}, {{"type": "tool_use", "id": "t1", "name": "Edit", "input": {{"file_path": "notes/a.md"}}}}]}}}})
out({{"type": "user", "message": {{"content": [{{"type": "tool_result", "tool_use_id": "t1", "content": "ok"}}]}}}})
out({{"type": "result", "subtype": "success", "is_error": False, "result": "done", "session_id": resumed or "sess-1", "total_cost_usd": 0.01,
     "permission_denials": [{{"tool_name": "Bash"}}]}})
"""


class TestAgents(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        stub = Path(self.tmp.name) / "claude-stub"
        stub.write_text(STUB.format(python=sys.executable))
        stub.chmod(stub.stat().st_mode | stat.S_IEXEC)
        os.environ["WORKSPACE_CLAUDE"] = str(stub)
        self.agent = agents.Claude()          # a fresh one per test: some tests change it

    def tearDown(self):
        os.environ.pop("WORKSPACE_CLAUDE", None)
        self.tmp.cleanup()

    def run_events(self, message, **kw):
        return list(agents.Run(self.agent, self.tmp.name, message, **kw).events())

    def test_a_turn_becomes_neutral_events(self):
        kinds = [e["type"] for e in self.run_events("hi")]
        self.assertEqual(kinds, ["session", "text", "tool", "tool_result", "done"])
        events = self.run_events("hi")
        self.assertEqual(events[1]["text"], "hello hi")
        self.assertEqual(events[2]["summary"], "notes/a.md")
        self.assertEqual(events[4]["denied"], ["Bash"])
        self.assertEqual(events[4]["cost"], 0.01)

    def test_a_conversation_is_resumed_by_id(self):
        self.assertEqual(self.run_events("again", session="sess-9")[0]["id"], "sess-9")

    def test_a_crash_is_reported_with_its_reason(self):
        last = self.run_events("crash")[-1]
        self.assertEqual(last["type"], "error"); self.assertIn("not logged in", last["message"])

    def test_stopping_ends_a_running_turn(self):
        run = agents.Run(self.agent, self.tmp.name, "slow")
        gen = run.events(); next(gen)              # the init event; the stub is now sleeping
        run.stop()
        rest = list(gen)
        self.assertEqual(rest[-1]["text"], "Stopped.")
        self.assertFalse(run.alive)

    def test_missing_agent_says_how_to_install_it(self):
        os.environ["WORKSPACE_CLAUDE"] = ""
        self.agent.binary = lambda: None
        ev = self.run_events("hi")
        self.assertEqual(ev[0]["type"], "error"); self.assertIn("claude.com", ev[0]["message"])

    def test_an_api_key_in_the_environment_is_called_out_as_billed(self):
        os.environ["ANTHROPIC_API_KEY"] = "sk-test"
        try:
            self.assertTrue(self.agent.auth()["billed"])
        finally:
            os.environ.pop("ANTHROPIC_API_KEY", None)
            agents.Claude._auth = (0.0, None)

    def test_model_choice_and_step_cap(self):
        cmd = self.agent.command("hi", None, False, model="sonnet")
        self.assertEqual(cmd[cmd.index("--model") + 1], "sonnet")
        self.assertEqual(cmd[cmd.index("--max-turns") + 1], "40")
        self.assertNotIn("--model", self.agent.command("hi", None, False, model="not-a-model"))   # only known choices pass through
        self.assertNotIn("--model", self.agent.command("hi", None, False))

    def test_hitting_the_step_cap_is_explained(self):
        done = list(self.agent.events(json.dumps({"type": "result", "subtype": "error_max_turns", "is_error": False, "session_id": "s"})))[0]
        self.assertFalse(done["ok"]); self.assertIn("continue", done["text"])

    def test_the_command_allows_edits_but_not_push(self):
        cmd = self.agent.command("hello", None, False)
        self.assertIn("acceptEdits", cmd)
        self.assertNotIn("Bash(git push:*)", cmd)
        self.assertIn("--continue", self.agent.command("hello", None, True))


if __name__ == "__main__":
    unittest.main()
