#!/usr/bin/env python3
"""Tests for the start page's data: the project summary, git activity and the deliverables manifest.
Run: uv run .template/workspace/test_overview.py"""
import os
import subprocess
import tempfile
import unittest
from pathlib import Path

from overview import deliverables, overview, summary_line


class Overview(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp())

    def git(self, *a):
        env = {**os.environ, "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"}
        subprocess.run(["git", "-C", str(self.root), *a], check=True, capture_output=True, env=env)

    def test_summary_is_the_first_prose_paragraph_without_markup(self):
        (self.root / "PROJECT.md").write_text("# PROJECT.md\n\n## What\n\n- a list\n\n**Seating** helps with [plans](x.md) and `code`.\nSecond line.\n\nLater.\n")
        self.assertEqual(summary_line(self.root), "Seating helps with plans and code. Second line.")

    def test_activity_counts_commits_agent_commits_and_changes(self):
        self.git("init", "-q")
        (self.root / "a.md").write_text("a")
        self.git("add", "."); self.git("commit", "-qm", "First")
        (self.root / "b.md").write_text("b")
        self.git("add", "."); self.git("commit", "-qm", "Second\n\nCo-Authored-By: Agent <noreply@example.com>")
        (self.root / "c.md").write_text("c")
        o = overview(self.root)
        self.assertEqual((o["commits"], o["agent"], o["month"], o["changed"], o["weeks"][11]), (2, 1, 2, 1, 2))
        self.assertEqual([c["subject"] for c in o["recent"]], ["Second", "First"])

    def test_not_a_git_repository(self):
        self.assertFalse(overview(self.root)["git"])

    def test_manifest_entries_and_their_kinds(self):
        (self.root / "deliverables.toml").write_text(
            '[[deliverable]]\nname = "App"\nrun = "serve {port}"\ncwd = "web"\n\n'
            '[[deliverable]]\nname = "Doc"\nopen = "notes/a.md"\n\n'
            '[[deliverable]]\nname = "Page"\nopen = "app/index.html"\n\n'
            '[[deliverable]]\nname = "Both"\nopen = "a.md"\nrun = "x"\n\n'
            '[[deliverable]]\nname = "Fixed"\nrun = "serve"\nport = 8791\n\n'
            '[[deliverable]]\nname = "Bad port"\nrun = "serve"\nport = "x"\n')
        items = deliverables(self.root)["items"]
        self.assertEqual([i.get("kind") for i in items], ["run", "doc", "page", None, "run", None])
        self.assertEqual(items[4]["port"], 8791)
        self.assertIn("port must be", items[5]["error"])
        self.assertEqual((items[0]["cwd"], items[0]["path"]), ("web", "/"))
        self.assertIn("exactly one of run or open", items[3]["error"])

    def test_missing_and_broken_manifest(self):
        self.assertEqual(deliverables(self.root), {"items": [], "manifest": False})
        (self.root / "deliverables.toml").write_text("[[deliverable")
        self.assertIn("could not be read", deliverables(self.root)["error"])


if __name__ == "__main__":
    unittest.main()
