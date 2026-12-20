# Setting Hemvist up by an agent, for people who are not developers

Scope: project

## What it is about

Installing Hemvist from source asks for git, uv and Node in a terminal, which stops anyone who is not a developer. Rasmus's point (2026-12-20): a person who will use Hemvist already has Claude Code or another agent, and an agent can do the installing if the folder tells it how. So the way in becomes: download the repository as a zip from GitHub, unzip it, open an agent in the folder, say "set this up". No git, no terminal, no spending.

## What will change

- `SETUP.md` in the repository root: instructions written for the agent. What to check, how to install each missing tool on macOS, Linux and Windows through WSL (the one place a person must act: WSL needs an administrator and a restart), asking a plain-language yes before each install, running every command itself, building and starting the app, and optionally turning the unzipped folder into a git clone so updates are later one step.
- The root `AGENTS.md` points a fresh agent there when the person asks to set Hemvist up; the README leads with the zip-and-agent route and keeps the by-hand steps below it.

## How it will be checked

The commands are run on this Mac where they can be (tool detection, building, starting). A clean machine, a clean Linux and WSL are not available here, so those parts are written from the tools' own documentation and marked untested.

## Needs deciding

Nothing: the route costs nothing and needs no new code. A later step, when a release exists, is a built download that needs no setup at all ([#37](37-bundling-uv-and-git-signing-auto-update-and-releas.md), Downloadable builds).
