# Make building Hemvist from source easy

Scope: project

## What this is about

Rasmus decided on 2026-12-18 not to pay for Apple's developer programme (about US$99 a year, from memory, not checked) for an app he is not paid for. Hemvist is therefore distributed as source: anyone who wants the app builds it. Today that route exists but is not written down where a newcomer looks, and nothing checks the tools it needs. This item makes it one short, correct path.

## What will change

- **The top-level README** gets a section "Run the desktop app" (next to "Start a project"): the tools needed (Node as well as git, uv and an agent), then `git clone`, `cd app`, `npm install`, `npm start`, and `npm run release` for a standalone `Hemvist.app` on macOS (unsigned, so it opens without the first-run override because it is built on the person's own computer). The detail stays in [app/README.md](../app/README.md), which the README links to.
- **A tool check that runs by itself.** `npm start` and `npm run dev` first run `app/scripts/check-tools.mjs`, which tests the Node version (set in `engines` in `package.json`), `git` and `uv`, and prints the missing ones with the install command for the person's system, the same commands the README's table gives. It never installs anything.
- **Verified on a clean clone.** In a throwaway clone with an empty `node_modules`: `npm ci`, `npm run build`, `npm test` and the tool check, with what broke fixed.
- **The release script** says plainly, for a system other than macOS, that `npm run release` is macOS only and `npm start` is the route there.
- **The open item** about bundling, signing, auto-update and release builds (#37) is reworded to what remains once paid signing is set aside, and the call is logged in `DECISIONS.md`.

## How it is checked

The clean clone above; the tool check run with a tool made to look missing (an empty `PATH`); `npm test` and `npm run typecheck`.

## Not covered

Windows and Linux have not been tried. The README says so. Bundling `uv` and `git`, auto-update and downloadable builds wait on a reason to pay for signing, or on a decision to ship unsigned.

## Outcome

Done 2026-12-18. The top-level README has a "Run the desktop app" section (Node 22.12 or newer plus the tools above, then clone, `npm install`, `npm start`, and `npm run release` on macOS). `app/scripts/check-tools.mjs` runs before `npm start` and `npm run dev`, checks Node against `engines`, git and uv, and prints the install command for the person's system without installing anything; tried with only Node on the path, it listed git and uv and exited 1. In a throwaway clone with an empty `node_modules`, `npm ci`, the tool check, `npm run build` and `npm run typecheck` pass and `npm test` passed 99 of 100: the one failure was a timing test that waited one second for a commit made through `uv`, and now waits up to twenty. The release script's message for other systems points to `npm start`. [#37](37-bundling-uv-and-git-signing-auto-update-and-releas.md) is reworded to what waits on signing, and the decision is in `DECISIONS.md`.

What was not done: `npm start` was not opened in a window from the clean clone, since the session cannot see one, so that step rests on the app running here from the same source. Windows and Linux are untried. The README's build time ("a few minutes") is an estimate.

