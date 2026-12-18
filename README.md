# Hemvist

**Your AI forgets. Your project shouldn't.** Hemvist keeps each long-running project as plain files you own, so you and any AI agent can pick up exactly where you left off. And the way you work together gets better with every project.

Working on anything big with AI today means re-explaining it in every chat. Decisions get lost, numbers get guessed, and each new session starts from scratch.

Hemvist turns each project into a living record: what it's for, what's been decided, what's still open, and the data it depends on. It's all plain markdown in git, on your own computer. The agent you already pay for (Claude Code, Codex, Gemini) reads it at the start of every session and keeps it current. Every decision is its own change you can undo, and every number comes from a formula, not the AI's mental arithmetic.

The way of working comes with the project, and it travels. A new project starts from an existing one. When one project learns a better way to work, every project built from it can take that improvement in one click, without losing its own changes.

It's open source and needs no account. Your files stay readable without the app.

## What you get

- **An agent that starts informed.** A short written process (`AGENTS.md`) and a record of what the project is (`PROJECT.md`) load at the start of every session. The first session is a conversation: the agent asks what you're doing and writes it down. Nothing important lives only in a chat.
- **Memory you can read and edit.** Everything the agent knows is plain markdown in the repo, tracked by git. Change a rule or a decision in a file and every later session follows it. The rules are plain `AGENTS.md`, the convention most coding agents read (Claude Code, Codex, OpenCode, Cursor, GitHub Copilot, Antigravity and others), so you aren't tied to one tool.
- **A desktop app for your projects.** It lists them (finding the ones already on your computer), shows each one's activity from git, and opens it in a workspace: a file tree, a markdown editor where typing `##` and a space makes a heading, one-click notes that name themselves from what you write, and links between documents that survive renames. The tree shows the project exactly as it is on disk, dotfiles included. What the project produces, such as an app or a report, opens from its overview, in a window of its own. The app is in [app/](app/README.md); everything else works without it.
- **Numbers that are calculated, not guessed.** Put a formula under a markdown table and a script computes the columns. The agent edits the inputs and never does arithmetic itself.
- **Documents that stay consistent.** `/consistency` reads across your documents and reports where they contradict each other. `/fix-consistency` walks through the findings with you, one at a time, and remembers what you decided.
- **Changes you can undo.** Every material change is its own small commit, so a single revert undoes it. A pre-commit check refuses to commit a stale table.
- **A way of working that spreads.** The rules, scripts and checks live in Hemvist core, the `.hemvist/` folder that each project carries a copy of: the process rules, helper scripts, commit hook, slash commands, optional modules and the starter files a new project begins with. It is the shared way of working, kept apart from what a project is about, and each copy is pinned to a version of the project it started from. Newer versions come in without overwriting your own edits, improvements you make go back upstream, and any project can be the starting point for others.

## Before you start

You need three things on your computer. Nothing here installs them for you; each has its own guide for every operating system, and these are the usual commands from them:

- **git**, to keep the history.
- [**uv**](https://docs.astral.sh/uv/), which runs the core's Python scripts the same way on every OS and brings the Python version they need, so you do not install Python separately.
- **An AI coding agent** that reads `AGENTS.md`, such as [Claude Code](https://claude.com/claude-code).

| | Windows | macOS | Linux |
|---|---|---|---|
| git ([guide](https://git-scm.com/downloads)) | the [Git for Windows](https://git-scm.com/download/win) installer | run `git --version` in Terminal and accept the offer to install Apple's tools, or `brew install git` | your package manager, for example `sudo apt install git` or `sudo dnf install git` |
| uv ([guide](https://docs.astral.sh/uv/getting-started/installation/)) | `winget install --id=astral-sh.uv -e` | `brew install uv` | `curl -LsSf https://astral.sh/uv/install.sh \| sh` |

Check with `git --version` and `uv --version` in a new terminal window (PowerShell on Windows).

## Run the desktop app

There is no download yet: the app is built from this repo's source, on your own computer, in a few minutes. Besides the tools above you need [**Node**](https://nodejs.org/) 22.12 or newer (`winget install OpenJS.NodeJS.LTS` on Windows, `brew install node` on macOS, or the installer from nodejs.org). Then:

```bash
git clone <address of this repo> hemvist
cd hemvist/app
npm install
npm start
```

`npm start` first checks that Node, git and uv are installed and says how to get any that are missing, then builds the app and opens it. On macOS, `npm run release` goes one step further: it builds a standalone `Hemvist.app` into `~/Applications`, which you can open like any other app. It is built on your computer, so macOS has no reason to block it. Windows and Linux have not been tried: `npm start` should work there, but `npm run release` is macOS only for now. [app/README.md](app/README.md) describes how the app is put together and how to run its tests.

## Start a project

In the desktop app, **New project** on the home view asks for a name and a folder (and, under Advanced, the upstream, which is this repo unless you name another), makes the project, and opens it on a first conversation with your agent.

Without the app, clone this repo under your project's name, then run the script inside it. The commands are the same on every OS. For a project called `my-project`:

```bash
git clone <address of this repo> my-project
cd my-project
uv run new_project.py
```

The script turns that clone into a project. It checks that git, uv and an AI coding agent are installed (and tells you where to get any that are missing), then asks you to confirm. Then open the project in the app, or start your agent in the folder and say hello.

Claude Code loads the rules automatically and has the `/consistency` commands; other agents are pointed to the rules from the project's own `AGENTS.md`.

What the script does to the clone: the reusable parts (the core) stay in `.hemvist/`, pinned at the version you cloned, and the project gets starter files of its own (`PROJECT.md`, `AGENTS.md` and a few more). The clone's git history is replaced by a new one that starts with your project, so your project's log shows only your work. The history of this repo, the project's upstream, is fetched into the same repo as a separate remote, so you can read it with `git log upstream/master` without it ever appearing in your log or being pushed to your project's own remote. The script refuses to run in a clone with uncommitted changes or unpushed commits, or in the upstream's own repository.

If you clone an existing project on another machine, run `uv run .hemvist/bootstrap.py` once in it to enable its pre-commit hook.

The core was developed and tested on macOS. Everything in it is standard-library Python run by uv, so Windows and Linux are expected to work, but they have not been tried. On Windows, `.claude/commands` is a copy instead of a link unless Developer Mode is on (the script says so).

## Keep it current, and improve it

The app keeps every project's core at its upstream's latest version on its own (see [PROJECT.md](PROJECT.md), "Core updates from the app, on their own"). Without the app, a project stays on the core version it was created from until you move it. Run these from the project folder:

```bash
uv run .hemvist/update.py            # take the upstream's latest version of the core
uv run .hemvist/update.py <version>  # or a specific tag, branch or commit of the upstream
uv run .hemvist/contribute.py        # send an improvement you made to .hemvist/ back
```

`update.py` applies the changes between your version and the new one to `.hemvist/` and commits them as one commit in your log. Edits you made in `.hemvist/` are kept; if one conflicts with the update, you resolve it like any merge conflict. The upstream's address and version are recorded in `.hemvist/upstream`.

Improve the core from inside a real project, when you notice something that should work better: change it in `.hemvist/` in a commit of its own (the pre-commit hook refuses a commit that mixes `.hemvist/` with project files), then run `contribute.py`. It applies your `.hemvist/` commits, with their messages, to a branch cut from the upstream's latest version and pushes it, so you need permission to push to the upstream's repo; the branch is then merged into the upstream's base branch (an agent asked to contribute does that itself and reports the commit). For an upstream on GitHub it is written to fork the repo and open a pull request instead, but that path has never been run. Only generic improvements belong in the core; anything about your project stays in the project.

## What's in this repo

This repo is laid out as a project itself, and is the upstream of every project made from it. Everything reusable lives in `.hemvist/`; the root holds this repo's own files, the app among them.

| Path | Role |
|---|---|
| `.hemvist/AGENTS.md` | The process rules the agent follows, tool-agnostic. |
| `.hemvist/scripts/` | `eval_tables.py` (deterministic table formulas), `links.py` (rename-safe link rewriting), `check_links.py` (finds broken links), `sync_agent_context.py` (keeps the rules copied into `AGENTS.md` current), `test_flow.py` (the whole workflow, end to end) and their tests. |
| `.hemvist/deliverables.md` | The format of `deliverables.toml`, where a project declares what it produces. |
| `.hemvist/githooks/` | Pre-commit: broken links, stale tables and failing tests block a commit, as does a commit that mixes `.hemvist/` with project files. |
| `.hemvist/commands/` | `/consistency` and `/fix-consistency` for Claude Code. |
| `.hemvist/modules/` | Optional working instructions a project adopts, such as `design`. |
| `.hemvist/skeleton/` | Files each project owns (`PROJECT.md`, `PLAN.md`, `DONE.md`, `DECISIONS.md`, its `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `pyproject.toml`, `scratch/` and the files other agents read), copied once. |
| `.hemvist/update.py`, `contribute.py` | Take core changes into a project; send improvements back. |
| `.hemvist/bootstrap.py`, `lib.py` | Wire a repo to the core (run by `new_project.py`), and the helpers the scripts share. |
| `app/` | The desktop app. |
| `new_project.py` | Turns a fresh clone into a project, after checking the tools you need. |
| `migrate_core.py` | Moves projects from the older `.soredia/` and `.template/` layouts to `.hemvist/`, or points them at this repo's new address after it moves. |

## The name

*Hemvist* is Swedish for one's home base, and in law one's domicile: the place you legally live. Here it's your project's home, and the place its data belongs, on your own computer. Say it *HEM-vist*.

## Licence

MIT, see [LICENSE](LICENSE).
