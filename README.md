# Hemvist

**Your AI forgets. Your project shouldn't.** Hemvist keeps each long-running project as plain files you own, so you and any AI agent can pick up exactly where you left off. And the way you work together gets better with every project.

Working on anything big with AI today means re-explaining it in every chat. Decisions get lost, numbers get guessed, and each new session starts from scratch.

Hemvist turns each project into a living record: what it's for, what's been decided, what's still open, and the data it depends on. It's all plain markdown in git, on your own computer. The agent you already pay for (Claude Code, Codex, Gemini) reads it at the start of every session and keeps it current. Every decision is its own change you can undo, and every number comes from a formula, not the AI's mental arithmetic.

The way of working comes with the project, and it travels. A new project starts from an existing one. When one project learns a better way to work, every project built from it can take that improvement in one click, without losing its own changes.

It's open source and needs no account. Your files stay readable without the app.

## What you get

- **An agent that starts informed.** A short written process (`AGENTS.md`) and a record of what the project is (`PROJECT.md`) load at the start of every session. The first session is a conversation: the agent asks what you're doing and writes it down. Nothing important lives only in a chat.
- **Memory you can read and edit.** Everything the agent knows is plain markdown in the repo, tracked by git. Change a rule or a decision in a file and every later session follows it. The rules are plain `AGENTS.md`, the convention most coding agents read (Claude Code, Codex, OpenCode, Cursor, GitHub Copilot, Antigravity and others), so you aren't tied to one tool.
- **A desktop app for your projects.** It lists them (finding the ones already on your computer), shows each one's activity from git, and opens it in a workspace: a file tree, a markdown editor where typing `##` and a space makes a heading, one-click notes that name themselves from what you write, and links between documents that survive renames. The tree shows the project exactly as it is on disk, dotfiles included. What the project produces, such as an app or a report, opens from its overview, in a window of its own. The app is in [app/](app/README.md); the projects work without it.
- **Numbers that are calculated, not guessed.** Put a formula under a markdown table and a script computes the columns. The agent edits the inputs and never does arithmetic itself.
- **Documents that stay consistent.** `/consistency` reads across your documents and reports where they contradict each other. `/fix-consistency` walks through the findings with you, one at a time, and remembers what you decided.
- **Changes you can undo.** Every material change is its own small commit, so a single revert undoes it. A pre-commit check refuses to commit a stale table.
- **A way of working that spreads.** The rules, scripts and checks live in Hemvist core, the `.hemvist/` folder that each project carries a copy of: the process rules, helper scripts, commit hook, slash commands, optional modules and the starter files a new project begins with. It is the shared way of working, kept apart from what a project is about, and each copy is pinned to a version of the project it started from. Newer versions come in without overwriting your own edits, improvements you make go back upstream, and any project can be the starting point for others.

## The easy way: let your agent set it up

You do not need to know git or use a terminal. If you already have an AI coding agent (Claude Code in the Claude app, Codex, Gemini and others):

1. On this page, choose **Code**, then **Download ZIP**, and unzip it.
2. Open your agent in the unzipped folder.
3. Say: **"Set this up."**

The agent reads [SETUP.md](SETUP.md), tells you what it needs to install and why, asks for your yes, installs it, builds the app and opens it. Windows is used through WSL (a Linux that runs inside Windows), and the agent walks you through that too. The rest of this page is the same thing done by hand.

## Or by hand: before you start

You need three things on your computer. Nothing here installs them for you; each has its own guide for every operating system, and these are the usual commands from them:

- **git**, to keep the history.
- [**uv**](https://docs.astral.sh/uv/), which runs the core's Python scripts the same way on every OS and brings the Python version they need, so you do not install Python separately.
- **An AI coding agent** that reads `AGENTS.md`, such as [Claude Code](https://claude.com/claude-code).

| | Windows (through WSL) | macOS | Linux |
|---|---|---|---|
| git ([guide](https://git-scm.com/downloads)) | inside WSL, as on Linux (usually already there) | run `git --version` in Terminal and accept the offer to install Apple's tools, or `brew install git` | your package manager, for example `sudo apt install git` or `sudo dnf install git` |
| uv ([guide](https://docs.astral.sh/uv/getting-started/installation/)) | inside WSL, as on Linux | `brew install uv` | `curl -LsSf https://astral.sh/uv/install.sh \| sh` |

Check with `git --version` and `uv --version` in a new terminal window. **Windows is used through [WSL](https://learn.microsoft.com/windows/wsl/install)**, a Linux that runs inside Windows: run `wsl --install` once, open its terminal, and follow the Linux column there. That keeps one way of working across macOS, Linux and Windows. Hemvist does not run natively on Windows.

## Run the desktop app

There is no download yet: the app is built from this repo's source, on your own computer, in a few minutes. Besides the tools above you need [**Node**](https://nodejs.org/) 22.12 or newer (`brew install node` on macOS, your package manager or the installer from nodejs.org on Linux and WSL). Then:

```bash
git clone https://github.com/rasmusgiotasandersson/hemvist-app hemvist-app
cd hemvist-app/app
npm install
npm start
```

`npm start` first checks that Node, git and uv are installed and says how to get any that are missing, then builds the app and opens it. On macOS, `npm run release` goes one step further: it builds a standalone `Hemvist.app` into `~/Applications`, which you can open like any other app. It is built on your computer, so macOS has no reason to block it. Windows and Linux have not been tried: `npm start` should work there, but `npm run release` is macOS only for now. [app/README.md](app/README.md) describes how the app is put together and how to run its tests.

## Start a project

In the desktop app, **New project** on the home view asks for a name and a folder (and, under Advanced, the upstream, which is [Hemvist core](https://github.com/rasmusgiotasandersson/hemvist-core) unless you name another), makes the project, and opens it on a first conversation with your agent.

Without the app, use the core directly: clone [hemvist-core](https://github.com/rasmusgiotasandersson/hemvist-core) under your project's name and run `uv run new_project.py` inside it; the core's README has the steps. A project then keeps its way of working in `.hemvist/`, a copy of the core pinned to one version. The app keeps every project's core at its upstream's latest version on its own (see [PROJECT.md](PROJECT.md), "Core updates from the app, on their own"); without the app, `uv run .hemvist/update.py` does it, and `uv run .hemvist/contribute.py` sends an improvement back.

## What's in this repo

This repo is the desktop app, and a project itself: it carries a pinned copy of the core in `.hemvist/`, taken from [hemvist-core](https://github.com/rasmusgiotasandersson/hemvist-core), which is where the rules, scripts, hook and starter files live and are changed.

| Path | Role |
|---|---|
| `app/` | The desktop app: [app/README.md](app/README.md) describes how it is put together and how to run its tests, [app/WORKSPACE.md](app/WORKSPACE.md) what it does. |
| `brand/` | Hemvist's name and identity, and the reasoning behind them. |
| `plans/`, `PLAN.md`, `DONE.md`, `DECISIONS.md` | The work ahead, what is done and the calls that shaped the app. |
| `.hemvist/` | The pinned core (see above). Never edited here. |

## The name

*Hemvist* is Swedish for one's home base, and in law one's domicile: the place you legally live. Here it's your project's home, and the place its data belongs, on your own computer. Say it *HEM-vist*.

## Licence

MIT, see [LICENSE](LICENSE).
