# The app's README describes the app

Scope: project

## What it is about

Rasmus asked (2026-12-21) whether both READMEs stand on their own and describe themselves rather than each other. The core's does: it describes the core and mentions the app only where the app does something for the person. The app's "What you get" is six of the core's points, nearly word for word, and one bullet for the app, which leaves out the app's main parts (the board, conversations with agents, review and merge, backup, core updates) and lets two copies of the core's points drift apart (they already have: the pre-commit check, the agents listed).

## What will change

`README.md` only: "What you get" becomes "What the app does" (its own parts, from `app/WORKSPACE.md` and `PROJECT.md`), followed by "What every project carries", a shorter summary of the core's part that says it works without the app and points to the core's README for the details.

## How it will be checked

Each claim against `app/WORKSPACE.md` and `PROJECT.md`; the commit hook.

## Needs deciding

Nothing.

## Outcome

Done 2026-12-21 in 335855a. "What you get" became "What the app does" (seven of the app's own parts: projects, the board, conversations with review and merge, the workspace, deliverables, backup, core updates), each checked against `app/WORKSPACE.md` and `PROJECT.md`, and "What every project carries", five short points from the core that say it works without the app and link to the core's README. The core's README was read for the same question and left as it is: it describes the core and mentions the app only where the app does something for the person.
