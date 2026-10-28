# project-template

**A starting point for any long-running piece of work you do together with an AI agent, where the repo itself is the shared memory.**

Working with an agent usually means re-explaining yourself every session, documents drifting out of step with each other, and numbers an AI worked out in its head. This template sets up a repo that avoids all three, whether the work is a company you're starting, research, a plan, or something with no end date.

## What you get

- **An agent that starts informed.** A short written process (`AGENTS.md`) and a record of what the project is (`PROJECT.md`) load at the start of every session. The first session is an interview: the agent asks what you're doing and writes it down. Nothing important lives only in a chat.
- **Memory you can read and edit.** Everything the agent knows is plain markdown in the repo, tracked by git. Change a rule or a decision in a file and every later session follows it. The rules are plain `AGENTS.md`, the convention most coding agents read (Claude Code, Codex, OpenCode, Cursor, GitHub Copilot, Antigravity and others), so you aren't tied to one tool.
- **A local workspace in your browser.** A file tree, a markdown editor where `## ` becomes a heading as you type, one-click notes that name themselves from what you write, and links between documents that survive renames. The tree shows the project exactly as it is on disk, dotfiles included.
- **Numbers that are calculated, not guessed.** Put a formula under a markdown table and a script computes the columns. The agent edits the inputs and never does arithmetic itself.
- **Documents that stay consistent.** `/consistency` reads across your documents and reports where they contradict each other. `/fix-consistency` walks through the findings with you, one at a time, and remembers what you decided.
- **Changes you can undo.** Every material change is its own small commit, so a single revert undoes it. A pre-commit check refuses to commit a stale table.

## Start a project

Clone this repo under the name of your project, then run the script inside it. For a project called `my-project` in your home folder:

```bash
git clone <address of this repo> ~/my-project
cd ~/my-project
./new-project.sh
```

The script turns that clone into a project. It checks that [git](https://git-scm.com/downloads), [uv](https://docs.astral.sh/uv/) and an AI coding agent such as [Claude Code](https://claude.com/claude-code) are installed, offering to install what it can, then asks you to confirm. It opens the project's workspace in your browser. Then start your agent in the folder and answer its questions:

```bash
claude
```

Claude Code loads the rules automatically and has the `/consistency` commands; other agents are pointed to the rules from the project's own `AGENTS.md`.

What the script does to the clone: the template moves into `.template/`, pinned at the version you cloned, and the folder gets a new git history of its own that starts with your project. The template's history is not copied into the project; it stays at the address you cloned from, which is where updates come from (`git config template.url`). It refuses to run in a clone with uncommitted changes, with unpushed commits, or in the template's own repository.

To open the workspace again later, from the project folder:

```bash
uv run .template/workspace/server.py --open
```

## Keep it current, and improve it

Each project stays on the template version it was created from until you choose to move it. Run these from the project folder:

```bash
.template/update.sh            # take the template's latest version
.template/update.sh <version>  # or a specific tag, branch or commit
.template/contribute.sh        # send an improvement you made to .template/ back
```

Improve the template from inside a real project, when you notice something that should work better: change it in `.template/`, commit it, then run `contribute.sh`. It pushes your `.template/` commits to the template repo as a branch (`contrib/<timestamp>`) for someone to review and merge, so you need permission to push to that repo. Only generic improvements belong in the template; anything about your project stays in the project.

## What's in this repo

This repo holds only the reusable parts. Projects keep their own content.

| Path | Role |
|---|---|
| `AGENTS.md` | The process rules the agent follows, tool-agnostic. |
| `workspace/` | The local web workspace: file tree, markdown editor, notes, links, rename-safe link rewriting. |
| `scripts/` | `eval_tables.py` (deterministic table formulas) and its tests. |
| `githooks/` | Pre-commit: stale tables and failing tests block a commit. |
| `commands/` | `/consistency` and `/fix-consistency` for Claude Code. |
| `skeleton/` | Files each project owns (`PROJECT.md`, its `AGENTS.md`, `CLAUDE.md`), copied once. |
| `new-project.sh` | Turns a fresh clone into a project, after checking the tools you need. |
| `update.sh`, `contribute.sh` | Pull template changes into a project; send improvements back. |
| `bootstrap.sh` | Wires a repo to the template (run by `new-project.sh`). |
