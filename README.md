# project-template

**A starting point for any long-running piece of work you do together with an AI agent, where the repo itself is the shared memory.**

Working with an agent usually means re-explaining yourself every session, documents drifting out of step with each other, and numbers an AI worked out in its head. This template sets up a repo that avoids all three, whether the work is a company you're starting, research, a plan, or something with no end date.

## What you get

- **An agent that starts informed.** A short written process (`AGENTS.md`) and a record of what the project is (`PROJECT.md`) load at the start of every session. The first session is an interview: the agent asks what you're doing and writes it down. Nothing important lives only in a chat.
- **Memory you can read and edit.** Everything the agent knows is plain markdown in the repo, tracked by git. Change a rule or a decision in a file and every later session follows it. The rules are plain `AGENTS.md`, the convention most coding agents read (Claude Code, Codex, OpenCode, Cursor, GitHub Copilot, Antigravity and others), so you aren't tied to one tool.
- **A local workspace in your browser.** A file tree, a markdown editor where typing `##` and a space makes a heading, one-click notes that name themselves from what you write, and links between documents that survive renames. The tree shows the project exactly as it is on disk, dotfiles included.
- **Numbers that are calculated, not guessed.** Put a formula under a markdown table and a script computes the columns. The agent edits the inputs and never does arithmetic itself.
- **Documents that stay consistent.** `/consistency` reads across your documents and reports where they contradict each other. `/fix-consistency` walks through the findings with you, one at a time, and remembers what you decided.
- **Changes you can undo.** Every material change is its own small commit, so a single revert undoes it. A pre-commit check refuses to commit a stale table.

## Before you start

You need three things on your computer. The template installs none of them for you; each has its own guide for every operating system, and these are the usual commands from them:

- **git**, to keep the history.
- [**uv**](https://docs.astral.sh/uv/), which runs the template's Python scripts the same way on every OS and brings the Python version they need, so you do not install Python separately.
- **An AI coding agent** that reads `AGENTS.md`, such as [Claude Code](https://claude.com/claude-code).

| | Windows | macOS | Linux |
|---|---|---|---|
| git ([guide](https://git-scm.com/downloads)) | the [Git for Windows](https://git-scm.com/download/win) installer | run `git --version` in Terminal and accept the offer to install Apple's tools, or `brew install git` | your package manager, for example `sudo apt install git` or `sudo dnf install git` |
| uv ([guide](https://docs.astral.sh/uv/getting-started/installation/)) | `winget install --id=astral-sh.uv -e` | `brew install uv` | `curl -LsSf https://astral.sh/uv/install.sh \| sh` |

Check with `git --version` and `uv --version` in a new terminal window (PowerShell on Windows).

## Start a project

Clone this repo under your project's name, then run the script inside it. The commands are the same on every OS. For a project called `my-project`:

```bash
git clone <address of this repo> my-project
cd my-project
uv run new_project.py
```

The script turns that clone into a project. It checks that git, uv and an AI coding agent are installed (and tells you where to get any that are missing), then asks you to confirm. It opens the project's workspace in your browser. Open the `Agent` panel there, or start your agent in the folder yourself, and answer its questions.

Claude Code loads the rules automatically and has the `/consistency` commands; other agents are pointed to the rules from the project's own `AGENTS.md`.

What the script does to the clone: the reusable parts stay in `.template/`, pinned at the version you cloned, and the project gets starter files of its own (`PROJECT.md`, `AGENTS.md` and a few more). The clone's git history is replaced by a new one that starts with your project, so your project's log shows only your work. The template's history is fetched into the same repo as a separate remote, so you can read it with `git log template/master` without it ever appearing in your log or being pushed to your project's own remote. The script refuses to run in a clone with uncommitted changes or unpushed commits, or in the template's own repository.

To open the workspace again later, run this in the project folder (there is no port to remember):

```bash
uv run .template/workspace.py
```

It opens a browser window on the project's files, and its `Agent` button opens a chat with Claude working in that folder, through your own `claude` login. The workspace closes itself a few seconds after you close the window.

If you clone an existing project on another machine, run `uv run .template/bootstrap.py` once in it to enable its pre-commit hook.

The template was developed and tested on macOS. Everything in it is standard-library Python run by uv, so Windows and Linux are expected to work, but they have not been tried. On Windows, `.claude/commands` is a copy instead of a link unless Developer Mode is on (the script says so).

## Keep it current, and improve it

Each project stays on the template version it was created from until you choose to move it. Run these from the project folder:

```bash
uv run .template/update.py            # take the template's latest version
uv run .template/update.py <version>  # or a specific tag, branch or commit of the template
uv run .template/contribute.py        # send an improvement you made to .template/ back
```

`update.py` applies the changes between your version and the new one to `.template/` and commits them as one commit in your log. Edits you made in `.template/` are kept; if one conflicts with the update, you resolve it like any merge conflict. The address and version are recorded in `.template-source`.

Improve the template from inside a real project, when you notice something that should work better: change it in `.template/` in a commit of its own (the pre-commit hook refuses a commit that mixes `.template/` with project files), then run `contribute.py`. It applies your `.template/` commits, with their messages, to a branch cut from the template's latest version and pushes it for someone to review and merge, so you need permission to push to the template's repo. For a template on GitHub it is written to fork the repo and open a pull request instead, but that path has never been run. Only generic improvements belong in the template; anything about your project stays in the project.

## What's in this repo

This repo is laid out as a project itself. Everything reusable lives in `.template/`; the root holds this repo's own files.

| Path | Role |
|---|---|
| `.template/AGENTS.md` | The process rules the agent follows, tool-agnostic. |
| `.template/workspace/` | The local web workspace: file tree, markdown editor, notes, links, rename-safe link rewriting. |
| `.template/scripts/` | `eval_tables.py` (deterministic table formulas) and its tests. |
| `.template/githooks/` | Pre-commit: stale tables and failing tests block a commit, as does a commit that mixes `.template/` with project files. |
| `.template/commands/` | `/consistency` and `/fix-consistency` for Claude Code. |
| `.template/skeleton/` | Files each project owns (`PROJECT.md`, its `AGENTS.md`, `CLAUDE.md`), copied once. |
| `.template/update.py`, `contribute.py` | Take template changes into a project; send improvements back. |
| `.template/bootstrap.py`, `lib.py` | Wire a repo to the template (run by `new_project.py`), and the helpers the scripts share. |
| `new_project.py` | Turns a fresh clone into a project, after checking the tools you need. |
