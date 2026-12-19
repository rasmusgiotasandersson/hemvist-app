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
