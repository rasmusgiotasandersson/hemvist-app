# Hemvist

**Your AI forgets. Your project shouldn't.** Hemvist keeps each long-running project as plain files you own, so you and any AI agent can pick up exactly where you left off. And the way you work together gets better with every project.

Working on anything big with AI today means re-explaining it in every chat. Decisions get lost, numbers get guessed, and each new session starts from scratch.

Hemvist turns each project into a living record: what it's for, what's been decided, what's still open, and the data it depends on. It's all plain markdown in git, on your own computer. The agent you already pay for (Claude Code, Codex, Gemini) reads it at the start of every session and keeps it current. Every decision is its own change you can undo, and every number comes from a formula, not the AI's mental arithmetic.

The way of working comes with the project, and it travels. A new project starts from an existing one. When one project learns a better way to work, every project built from it can take that improvement in one click, without losing its own changes.

It's open source and needs no account. Your files stay readable without the app.

## What the app does

- **Every project in one place.** The home view lists your projects, finds the ones already on your computer and shows each one's activity from git. **New project** makes one and opens it on a first conversation, in which the agent asks what the project is about and writes it down.
- **A board for the work.** The project's plan shows as a kanban board: Now, Next, Waiting on and Later. Drag cards, add them, and open any to a page where the agent has already written a plan for it, or a first look at what is known.
- **Conversations with the agent you already use.** Claude Code or Codex runs inside the app on your own sign-in, which the app never sees, in as many conversations at once as you like. You give the go-ahead on a plan; the agent works in a copy of the project of its own, and the finished work waits in a **Review** column with its changes and a **Merge** button.
- **A workspace for the files.** The tree shows the project exactly as it is on disk. Markdown opens as rich text and saves back exactly as written, notes start in one click and name themselves, links between documents survive renames, and formula tables recalculate as you edit them.
- **What the project makes, one click away.** Apps, sites and reports a project declares open from its overview, each in a window of its own that keeps running when Hemvist restarts.
- **A backup when you want one, never required.** A project works with no account anywhere. When you want a safe copy or colleagues, the overview walks you through GitHub in three plain steps, private unless you choose otherwise; any other git address works too.
- **Always the latest way of working.** The app keeps every project's core current on its own and shows what each update changed.

## What every project carries

The app is the interface; the way of working lives in each project, in Hemvist core, the `.hemvist/` folder every project carries a copy of. So a project works the same without the app, with any agent that reads `AGENTS.md` (Claude Code, Codex, OpenCode, Cursor, GitHub Copilot and others):

- **An agent that starts informed.** The process rules and a record of what the project is load at the start of every session, so nothing important lives only in a chat.
- **A plan, decisions and memory you can read and edit,** as plain markdown tracked by git.
- **Numbers that are calculated, not guessed,** by a formula under a markdown table, and **documents that stay consistent,** checked by `/consistency`.
- **Changes you can undo:** every material change is its own small commit.
- **A way of working that spreads:** each project's core is pinned to a version of the project it started from, takes newer versions without losing its own edits, and sends improvements back.

The details are in [Hemvist core's README](https://github.com/rasmusgiotasandersson/hemvist-core).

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

`npm start` first checks that Node, git and uv are installed and says how to get any that are missing, then builds the app and opens it. On macOS, `npm run release` goes one step further: it builds a standalone `Hemvist.app` into `~/Applications`, which you can open like any other app. It is built on your computer, so macOS has no reason to block it. Linux and WSL have not been tried: `npm start` should work there, but `npm run release` is macOS only for now. [app/README.md](app/README.md) describes how the app is put together and how to run its tests.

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
