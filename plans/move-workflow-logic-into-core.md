# Move all workflow logic into Hemvist core

## What it is about

Core (`.hemvist/`) and the app are separated by concern. An action that changes a project's files or git history according to a rule lives in core, written in Python (run by `uv`), with instructions to agents in markdown. The app, in TypeScript, is the interface: display, buttons, and running agent processes (start and stop, permission prompts, phone handoff, deliverable windows). With only a terminal, or Claude's remote on a phone, the same workflows work through the same code. This is the direction from Rasmus's conversation with Claude on 2026-12-18.

## What will change

Each part is rewritten in Python in core, the app calls it, and the TypeScript version is deleted.

1. Plan items: add, move, reword, claim, finish or drop, with the `DONE.md` entry and a commit of only that change (`plan.ts`, `changePlan` in `workspace.ts`, `claimItem` in `chat.ts`). The app also gets the parsed plan from core, so only Python knows the format.
2. The instructions for planning an item and for the first look at one (`itemBrief` and `lookBrief` in `chat.ts`), as markdown.
3. Saving conversations as transcripts, and importing Claude sessions, terminal ones included (`transcript.ts`, `claudeapp.ts`, which takes only Claude desktop app sessions).
4. Core updates: the safety checks move into `update.py`, and an agent without the app runs it at the start of a session, so updates are automatic there too.
5. Creating a project: one implementation for `create.ts` and `new_project.py`.

The app calls each project's own copy of core, so it behaves as that project's agents do; a project on an older core lacks newer actions until it updates.

`PROJECT.md`, "The app owns the interface", is reworded to state this line, in the first piece of work.

## How it is checked

Core's tests cover each command, the app's tests pass against them, and each app action is tried from a terminal alone.

## Outside this item

Scheduled jobs (fetching mail, a weekly todo list, news summaries), which would build on this.
