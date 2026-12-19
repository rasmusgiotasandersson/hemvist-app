# Do the split: core and the app become two repositories

Scope: project

## What it is about

The real split decided on 2026-12-19 ([DECISIONS.md](../DECISIONS.md)), rehearsed in [#47](47-split-core-and-the-app-into-two-repositories-dry-run.md) (Split core and the app into two repositories: a dry run on copies). Rasmus's go-ahead: "Just do the split. Fix it remove what's broken. Whatever I don't like I'll ask you to tweak or revert after the fact."

## What will change

1. A backup bundle of the whole history, kept outside the repository and never pushed.
2. `~/hemvist-core`: the core's history (the dry run's filter), with its own `README.md`, `PROJECT.md`, `AGENTS.md`, plan, and a `DECISIONS.md` seeded with the calls about the core's rules.
3. This folder, `~/hemvist`, keeps the app: its history filtered the same way, plus `.hemvist/` pinned to the core's address. `PROJECT.md`, `AGENTS.md` and `README.md` are divided between the two; the app's default upstream for **New project** becomes the core's, not its own folder.
4. The eight local projects are repointed to the core repository at the commit equivalent to the one they pin now.
5. Two private GitHub repositories, `hemvist-core` and `hemvist-app`, under Rasmus's account, with the histories pushed. Making them public is Rasmus's to switch.
6. What is broken is fixed or removed: the two dead transcript links in plans 10 and 12.

## How it is checked

Commit counts and authors on both sides, no old address or other projects' names in any commit, the core's quick tests, `test_contract.py` and `test_flow.py`, the app's typecheck and tests against the pinned core, and `update.py --status` in each repointed project.

## Outcome

Done 2026-12-19, in the order of the dry run ([#47](47-split-core-and-the-app-into-two-repositories-dry-run.md)), by Claude on Rasmus's "Just do the split".

- **Core:** `~/hemvist-core`, pushed to the private repository `rasmusgiotasandersson/hemvist-core` (111 commits of history plus one that adds its own `README.md`, `PROJECT.md`, `AGENTS.md`, plan, and a `DECISIONS.md` seeded with the 16 calls about the core's rules, plan-page links removed). Quick tests pass through the commit hook, and `test_flow.py` passes.
- **App:** `~/hemvist` keeps its folder and its registry entry; its history was filtered the same way (the filter refused to run in place, so it ran in a fresh clone and that clone's `.git` replaced this folder's). Its tip is the app plus a commit that pins the core at `cb0ba37` through `.hemvist/upstream` (the core's GitHub address). Pushed to the private repository `rasmusgiotasandersson/hemvist-app`. Typecheck clean and 104 of 104 tests pass.
- **Documents:** README, PROJECT and AGENTS divided between the two; the app's **New project** offers the address in its own `.hemvist/upstream` as the first upstream instead of its own folder; the two dead transcript links in plans 10 and 12 were removed.
- **Projects:** the eight local projects' `.hemvist/upstream` now name the core's GitHub address at `eddac8f`, the core's commit whose `.hemvist/` is identical to what they carried (filter-repo maps a commit that touches no core path to nothing, so the old pin `fef97f6` could not be mapped directly). Each reports `behind` by `update.py --status`; the app takes the update on its own.
- **Not done:** the repositories are private; making them public, and the module mechanism, are separate steps. `gh auth setup-git` was run so git can fetch the private core over https. Backups: `~/hemvist-before-split.bundle` and the old `.git` in `~/hemvist-old.git`, both private and never pushed.
