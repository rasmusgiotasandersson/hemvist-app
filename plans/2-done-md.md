# Finished work lives in DONE.md

## What it is about

Finished work used to leave the repo: an item was removed from `PLAN.md` when done, its plan file deleted, and the board's Done column read back from git. Rasmus decided on 2026-12-14 that what has been done, and how and why, stays readable in the repo: going back to see it is often useful, and git history is not transparent enough. It is plain text, so keeping it costs little.

## What will change

- **Kit rules** (`.hemvist/AGENTS.md`): a done item's line moves from `PLAN.md` to the top of `DONE.md`, newest first, as `- **<date>** · Done · <the item's line>`; a dropped one the same way as `Dropped`, with a sentence on why. Plan files are kept, and get an **Outcome** section when the item is done or dropped: what was actually done, how and why, what differed from the plan, and the commits. The `Plan-Dropped:` commit trailer is no longer needed.
- **Starter files**: `.hemvist/skeleton/DONE.md`, which `update.py` already adds to projects that lack it.
- **App**: the Work board's Done and Dropped column reads the newest entries from `DONE.md` (capped), and still reads older finished work from git, from before `DONE.md`. Dragging a card to Done or Dropped writes its line to the top of `DONE.md` in the same commit that takes it off `PLAN.md`, and no longer deletes its plan file. The brief that opens an item's conversation says the same.
- **This repo**: a `DONE.md` of its own, starting with "Conversations live in the project", whose plan file comes back with an Outcome section. `PROJECT.md` "A plan in every project", `app/WORKSPACE.md` "Start page", and a `DECISIONS.md` entry reversing the 2026-12-11 call to read finished work from git.

## How it will be checked

- `npm test` and `npm run typecheck` in `app/`: entries are read newest first and capped, older finished work still comes from git, and finishing a card writes `DONE.md` and keeps its plan file, in one commit.
- `uv run .hemvist/scripts/test_flow.py`, since the skeleton changes.

## Outcome

Done on 2026-12-14. The kit's rule and starter `DONE.md` are in `de6af32`; the app, this repo's `DONE.md` and the docs in the commit that moved this item there. As planned, with one addition: the commit the board makes when a card is finished now writes several files through its own index (`PLAN.md` and `DONE.md`), and a `DONE.md` that git does not have yet is created from the kit's starter text. Older finished work, from before `DONE.md`, is still read from git and shown after it. `GET /api/plan/finished` takes a `limit` (default 40, at most 500), so the board caps what it fetches. Checked with `npm test` (two new tests and one changed) and `npm run typecheck`; the plan file of "Conversations live in the project", deleted under the old rule, came back with an Outcome section.
