# SETUP.md

Instructions for an AI agent that a person has opened in this folder and asked to set Hemvist up ("set this up", "install this", "get this running"). The person may know nothing about terminals, git or programming. They do not need to: you do the work, they say yes.

## How to behave

- Speak plainly. Say what you are about to do and why in a sentence, with no jargon, and introduce any technical word the first time you use it.
- Installing software changes their computer. Before each install, say what it is and what it is for, and wait for a yes. One yes may cover a short list you have named. Never install anything you have not said you would.
- Run every command yourself. Never hand the person a command to type. The exceptions are the few things only they can do: typing their computer's password into a system prompt, approving a system dialog, restarting. Say plainly when you reach one.
- Never ask for, read, store or repeat a password, a token or a key.
- If something fails, read the error, try the obvious fix once, and then say in plain words what went wrong and what is needed. Do not guess your way through repeated installs.

## What Hemvist needs

Three tools: **git** (keeps the history of a project), **uv** (runs the Python scripts the projects carry, and brings its own Python), and **Node** 22.12 or newer (builds and runs the app). Check each with `git --version`, `uv --version` and `node --version`. `app/scripts/check-tools.mjs` does the same once Node is present, and names how to get what is missing.

## Steps

1. **Which system.** macOS and Linux run Hemvist directly. Windows runs it through WSL (the Windows Subsystem for Linux, a Linux that runs inside Windows). If this is Windows and not already inside WSL, tell the person that WSL is needed, that installing it asks for an administrator's approval and a restart, then run `wsl --install` from an administrator terminal if you can, otherwise tell them to open the Start menu, search "Terminal", right-click it, choose "Run as administrator" and say when it is open. After the restart, work inside the WSL terminal and continue from step 2.
2. **Tools that are missing.**
   - macOS. The easiest base is Homebrew (a tool that installs other tools). If `brew --version` fails, say so and, with a yes, run its official installer from https://brew.sh; it asks for the computer's password in the terminal, which only the person can type. Then `brew install git uv node`. If they would rather skip Homebrew: `git --version` offers Apple's command line tools in a dialog they approve, uv installs with `curl -LsSf https://astral.sh/uv/install.sh | sh`, and Node comes from https://nodejs.org.
   - Linux and WSL. git from the package manager (`sudo apt install git`, or `dnf`/`pacman`/`zypper`), which asks for the password; uv with `curl -LsSf https://astral.sh/uv/install.sh | sh`; Node 22.12 or newer from https://nodejs.org or `fnm` (https://github.com/Schniz/fnm), since distribution packages are often older. Open a new shell or load the profile afterwards so the new tools are found.
3. **Build and start the app.** From the `app/` folder: `npm install`, then `npm start`. It checks the tools, builds the app and opens a window. On macOS, `npm run release` instead builds a standalone `Hemvist.app` in `~/Applications`, which they can open like any app and keep in the Dock. If the window opens, setup worked.
4. **Make updating easy (optional, with a yes).** Skip this if the folder already is a git clone (`git rev-parse --is-inside-work-tree` says true), as when the core's own `SETUP.md` brought you here. A downloaded zip has no history, so it cannot update itself. With git installed, run in the repository's root: `git init -b main`, `git remote add origin https://github.com/rasmusgiotasandersson/hemvist-app`, `git fetch origin`, `git reset origin/main` (keeps the files they have). Afterwards `git pull` brings newer versions, and `npm install` and `npm start` again rebuild.
5. **Tell them what to do next.** In the app, **New project** starts one (a project just made by the core's `SETUP.md` is already listed under Projects); the agent they already use (Claude Code, Codex and others) is found by the app on its own. A project works with no account anywhere; later, the app offers to back it up to GitHub in a few plain steps.

## Notes

- This route has been followed on macOS only. On Linux and WSL the commands come from the tools' own guides; if one fails, say so, and fix what is in front of you rather than starting over.
- A built download that needs no setup at all is planned and is not here yet.
