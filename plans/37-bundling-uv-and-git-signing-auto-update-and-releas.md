# Bundling `uv` and `git`, signing, auto-update and release builds (first look)

A first look, not a plan to carry out. The item is under Later in `PLAN.md` and nothing is working on it.

## What this is

Hemvist is the desktop app in `app/`. Today Rasmus builds it on their own Mac. This item is what it would take for someone else to download it, open it and keep it up to date:

- **Bundling `uv` and `git`:** shipping these two tools with the app, or installing them for the person. `git` keeps the project's history. `uv` runs the project's Python scripts and fetches Python itself.
- **Signing:** stamping the app with a developer's identity so the operating system trusts it. On a Mac this goes with notarisation, Apple's automated check of the app.
- **Auto-update:** the installed app fetching its own newer versions.
- **Release builds:** making the downloadable files for each version and operating system.

## What we know

**The aim**
- The app is meant to be downloadable and open source (`PROJECT.md`, "Direction: a desktop app"). It has an MIT licence (`LICENSE`, `app/package.json`).
- All four parts are listed as open (`PROJECT.md`, "Open for the app"), with `git` to be bundled "where missing".
- Hemvist's page lives on GitHub under Rasmus's account to begin with (`DECISIONS.md`, 2026-12-14). This clone has no git remote, meaning no online copy is connected to it (`git remote -v`, 2026-12-14).

**What exists**
- `npm run release` builds `Hemvist.app` and installs it in `~/Applications`. It is macOS only, unsigned and for that computer (`app/scripts/release.mjs`, `app/README.md`, commit `10c41b6`).
- It packages with `@electron/packager` for the machine's own processor type, as version 0.1.0, with app identifier `io.github.hemvist`. It bundles neither `uv` nor `git`.
- I found no auto-update code in `app/src`, and no automated build setup (`.github/` holds only `copilot-instructions.md`).

**What a person needs installed today**
- `git`, `uv` and an AI coding agent (`README.md`, install table; `new_project.py`). Running the app from source also needs Node (`app/README.md`).
- The app calls `git` and `uv` by name (`workspace.ts`, `coreupdate.ts`, `create.ts`, `core.ts`). Because an app opened from Finder sees few installed tools, it reads the search path from the person's terminal setup (`app/src/main/hemvist.ts`).
- The app asks `uv` for Python 3.12 (`app/src/main/core.ts`), so bundling `uv` alone does not bundle Python.

**Constraints a solution has to respect**
- A project must stay usable without the app (`PROJECT.md`, "Direction: a desktop app"). Its commit hook and agents run `uv` and `git` themselves.
- The app runs the person's own installed agent, unmodified, and never handles its sign-in (`PROJECT.md`, "An agent chat inside the app"). The item does not include bundling an agent.
- App updates are separate from core updates, the updates to each project's shared rules and scripts, which already happen automatically (`PROJECT.md`, "Core updates from the app").
- Linux has not been tried, and Windows is used only through WSL, never natively (`README.md`; `PROJECT.md`, "Verifying a change"), so a Windows build is not needed.

## What we do not know yet

The documents are silent on who the first outside users are, which systems they use and when this should happen.

**For Rasmus to decide**
1. Who is the first download for: developers who already have the tools, or people who have never used a terminal? This settles how much bundling matters.
2. Which systems come first? My guess is macOS alone.
3. Is paying for signing worth it? From my own knowledge, not checked: Apple's developer programme costs about US$99 a year. Rasmus turned down hemvist.ai on cost (`DECISIONS.md`, 2026-12-10), so this is a real question.

**To find out (agent)**
- Whether unsigned downloads are tolerable for a first release. From my knowledge, macOS blocks them until the person overrides it, and its built-in Electron auto-update requires a signed app.
- Whether bundled tools would be visible to agents, commit hooks and terminals outside the app. My guess is that they would not, so installing the tools for the person may serve better than bundling them.
- Whether `git` can be shipped with the app on each system, its size and its licence terms (`git` is GPL-licensed, unlike this app's MIT).
- What the app shows today when `git`, `uv` or an agent is missing. I saw no check for `git` or `uv`, but only searched and did not try it.
- What an app update does to deliverables still running, since they run from the same program (`PROJECT.md`, "Deliverables run as apps of their own").
- Whether the identifier `io.github.hemvist` should change to match Rasmus's account. It is cheapest to change before anyone else installs.

## What could come first once it is picked up

These are suggestions, in order:

1. Rasmus answers who the first download is for and on which systems.
2. Try the current build on a clean Mac or a new user account without `uv` or developer tools, and note what breaks.
3. Compare bundling with a first-run check that offers to install what is missing.
4. Make one downloadable macOS build from GitHub, then decide on signing and auto-update together.
