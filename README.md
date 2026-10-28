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

Once, get this repo onto your machine anywhere you like (here, `~/project-template`):

```bash
git clone <address of this repo> ~/project-template
```

Then create a project by giving the script the path where the project should live. For a project called `my-project` in your home folder:

```bash
~/project-template/new-project.sh ~/my-project
```

That works from any folder. It creates `~/my-project`, copies the template into it as `.template/` and opens its workspace in your browser. Then start your AI agent in the project folder and answer its questions:

```bash
cd ~/my-project
claude
```

If you run the script with no path, it asks for a name and where to put it. It needs [git](https://git-scm.com/downloads), and checks for [uv](https://docs.astral.sh/uv/) and an AI coding agent such as [Claude Code](https://claude.com/claude-code), offering to install what it can. Claude Code loads the rules automatically and has the `/consistency` commands; other agents are pointed to the rules from the project's own `AGENTS.md`.

To open the workspace again later, from the project folder:

```bash
uv run .template/workspace/server.py --open
```

The project is self-contained: cloning it later gives you everything. It remembers the address you cloned the template from (`git config template.url`), which is where later updates come from. That is the address, not your local clone, so the clone can be deleted afterwards. Set a different one with `git config template.url <address>`.

## Keep it current, and improve it

Run these from the project folder:

```bash
.template/update.sh        # take the template's latest version into your project
.template/contribute.sh    # send an improvement you made to .template/ back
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
| `new-project.sh` | Checks the tools you need, creates a project and opens its workspace. |
| `update.sh`, `contribute.sh` | Pull template changes into a project; send improvements back. |
| `bootstrap.sh` | Wires an existing repo to the template (run by `new-project.sh`). |
