# Split core and the app into two repositories: a dry run on copies

Scope: project

## What it is about

Rasmus decided on 2026-12-19 ([DECISIONS.md](../DECISIONS.md)) that Hemvist core and the app are published as two repositories, `hemvist-core` and `hemvist-app`, with the contract of [#43](43-the-contract-between-core-and-the-app.md) between them. This item rehearses the split on copies, so Rasmus can inspect the result before anything in this repository changes. Replacing anything, and publishing, are separate steps that wait for his yes.

## What will change

Nothing in this repository except this page and its outcome. In the scratchpad, from a fresh clone each:

1. **Core repository.** `git filter-repo` keeping `.hemvist/`, the older core locations (`.soredia/`, `.template/` without its `workspace/` app code, and the early root `scripts/`, `commands/`, `githooks/`, `skeleton/`, shell scripts, `migrate_kit.py`, `migrate_core.py`), `new_project.py`, and the files `uv` needs (`pyproject.toml`, `uv.lock`, `.python-version`) and the licence. A commit that touched both sides is kept for each side with its own part; one left empty on a side is dropped there.
2. **App repository.** The same history with those paths removed, then one commit adding the pinned `.hemvist/` taken from the core copy, with its `upstream` file pointing at the core copy, so the app is an ordinary Hemvist project.
3. **Checks.** Commit counts and authors on both; the file lists at the tip; no old address or other projects' names; core's quick tests, `test_contract.py` and `test_flow.py` in the core copy; the app's typecheck and tests in the app copy.
4. **A report** for Rasmus: what lands where, which commits changed shape, and what still needs a decision (the README of each, `brand/`, and who holds the old working-copy folders).

## How it is checked

The checks in step 3, run on the copies, with results in the Outcome.

## Outcome

Done 2026-12-19. The copies are in `/private/tmp/claude-501/s/485447283511/scratchpad/split/core` and `.../split/app` (the scratchpad may be cleared by a reboot; the recipe below rebuilds them in about a minute). Nothing in this repository changed.

**Recipe** (from fresh `git clone --no-local` copies of this repository at `6d7573a`, with `uvx git-filter-repo`):

1. Core: keep `.hemvist .soredia .template scripts commands githooks skeleton new-project.sh update.sh contribute.sh bootstrap.sh migrate_kit.py migrate_core.py new_project.py pyproject.toml uv.lock .python-version LICENSE .gitattributes .gitignore`; then remove `.template/workspace` and `.template/workspace.py` (the early Python editor, which is app history).
2. App: remove every core path above (`.template` entry by entry, so its `workspace` stays); then add `.hemvist/` copied from the core's tip with a `.hemvist/upstream` naming the core copy and its commit, in one commit.

**Results**

| | Core | App |
|---|---|---|
| Commits (of 465) | 111 | 384 (+1 pinning commit) |
| Files at the tip | 60 | 206 |
| Authors | one, the noreply address | one, the noreply address |
| Old address / other projects' names in any commit | none | none |
| Tests | quick tests, `test_contract.py` pass; `test_flow.py` passes once the core has a `README.md` (it edits one) | `npm run typecheck` clean; `npm test` 104 of 104 against the pinned core |

27 commits touch both sides and appear in both histories, each with its own part (for example "Rename kit to Hemvist core", "License the repo under MIT"); none vanished. The core's root files at the tip: `migrate_core.py`, `new_project.py`, `pyproject.toml`, `uv.lock`, `.python-version`, `LICENSE`, `.gitignore`, `.gitattributes`. The app keeps `app/`, `brand/`, `plans/`, `PLAN.md`, `DONE.md`, `DECISIONS.md`, `PROJECT.md`, `AGENTS.md`, `people/`, `scratch/`, `README.md`.

**Found by the dry run**
- The core needs its own `README.md` (the flow test depends on a root file to edit) and, at some point, its own `PROJECT.md`/`AGENTS.md` for how to work on the core.
- This repository's `PROJECT.md` and `AGENTS.md` mix the two: the app's repo rules ("this repo is the upstream of every project"), the "How a project relates to its upstream" section and the `new_project.py` text belong to the core and need splitting when the real split is done.
- The two broken links in `plans/10-…` and `plans/12-…` point to a transcript that was never committed; they were already broken here.
- The app's `.hemvist/upstream` would hold the core repository's real address; the dry run used a local path.
- `DECISIONS.md` and `DONE.md` stay with the app. Seeding the core's `DECISIONS.md` from core-rule entries waits for Rasmus to see the list.

**Not done:** replacing anything here, creating the GitHub repositories, writing the two READMEs and the two `PROJECT.md`s, and repointing the eight local projects (they would pin the core repository's commits; the commit map from the filter gives the equivalents).
