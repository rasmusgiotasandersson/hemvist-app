# Move all workflow logic into Hemvist core

## Context

Hemvist core (`.hemvist/`, "core") is the shared way of working every project carries: process rules, scripts and commands. The desktop app is written in TypeScript, and today it also holds workflow rules: how a plan item is claimed, finished or dropped, how conversations are saved as transcripts, when a core update is safe, how a project is created. An agent run from a terminal, or from Claude's remote on a phone, gets none of that, and each rule exists twice (once in the app, once as prose in core).

The line this item draws: anything that changes a project's files or git history according to a rule lives in core, as Python run by `uv`, with instructions to agents in markdown. The app is the interface: display, buttons, and running agent processes (start and stop, permission prompts, phone handoff, deliverable windows). With only a terminal, the same workflows work through the same code. This follows Rasmus's conversation with Claude on 2026-12-18.

## What will change

Five pieces, each in its own commit (and its own working copy): the Python goes into core, the app calls it, and the TypeScript version is deleted. Order, each step leaving the app working:

1. **Reword `PROJECT.md`, "The app owns the interface"**, to state the line above. First, since it is the principle the rest follows (it is a material change, so it is committed alone and logged in `DECISIONS.md`).
2. **Plan items.** A script in `.hemvist/scripts/` (working name `plan.py`) with commands to add, move, reword, claim, finish and drop an item, writing the `DONE.md` entry and committing only that change. It also prints the parsed plan as JSON, so only Python knows the file's format. Replaces `app/src/main/plan.ts`, `changePlan` in `workspace.ts` and `claimItem` in `chat.ts`.
3. **Agent instructions for an item.** The briefs for planning an item and for the first look at one (`itemBrief` and `lookBrief` in `chat.ts`) become markdown files in core; the app sends the file's text.
4. **Transcripts.** Saving a conversation as `transcripts/conversations/<date>-<title>.md` and importing Claude Code sessions (terminal ones included; `claudeapp.ts` today takes only Claude desktop app sessions) move to a core script. Replaces `transcript.ts` and `claudeapp.ts`.
5. **Core updates and project creation.** The safety checks that decide whether an update may be applied (no conversation working, no recent commit, no uncommitted core changes, and so on) move into `update.py`, and an agent without the app runs it at the start of a session, so updates are automatic there too. Creating a project gets one implementation shared by `create.ts` and `new_project.py`.

The app calls each project's own copy of core, so it behaves as that project's agents do; a project on an older core lacks newer actions until it updates, and the app says so rather than falling back to its own rules.

Files touched: new scripts and markdown under `.hemvist/`, with tests beside them; `app/src/main/{plan,workspace,chat,transcript,claudeapp,create}.ts`; `app/README.md` and `app/WORKSPACE.md` (a test requires the file list); `PROJECT.md`; `DECISIONS.md`. A commit changes `.hemvist/` or the root, never both, so each piece lands as a core commit followed by an app commit.

## How it is checked

- Core's tests cover each new command (`uv run .hemvist/scripts/test_*.py`), and `test_flow.py` covers update and creation end to end.
- `npm test` and `npm run typecheck` in `app/` pass against the new scripts.
- Each app action is tried from a terminal alone, with the app closed, and gives the same result as the button.

## Needs deciding

- **Decided by Rasmus:** the work is done in five pieces, one after another, and each is merged into the main branch without asking him first (`task.py finish --merge` once its tests pass). Each stays revertible on its own.
- **Older projects (my call unless Rasmus says otherwise):** the app refuses an action when a project's core predates it, with a message to update, rather than keeping the old TypeScript path.

## Outside this item

Scheduled jobs (fetching mail, a weekly todo list, news summaries), which would build on this.
