# #43 The contract between Hemvist core and the app, and module hook points

Scope: core

## Context

Hemvist core (`.hemvist/`, "core") is the shared way of working every project carries; the desktop app (`app/`) displays projects and runs agents. After [#32](32-move-workflow-logic-into-core.md) (workflow logic moved into core's Python scripts) the app already talks to a project only through core's scripts, which answer with one line of JSON, plus a few files it reads itself. That interface exists but is written down nowhere: it is spread over script docstrings, `app/src/main/*.ts` and prose in `.hemvist/AGENTS.md`. Rasmus's stated direction is to split core and app into two repositories; the first step is a written, versioned, tested **contract** (the agreed interface between the two), so either side can change without breaking the other. The same pass names the places where an optional **module** (`.hemvist/modules/<name>/`, such as `design`) plugs in, since today those are hard-coded (the commit hook lists the design module's test by name).

## What will change

1. **`.hemvist/CONTRACT.md`** (new, in core so every project carries it). Sections:
   - *Layout*: the file formats the app reads or writes: `PLAN.md` (four sections, line format `#N text (who) → link · [plan](plans/N-name.md)`), `plans/N-name.md` (with its `Scope:` line and Outcome), `DONE.md` entries, `DECISIONS.md` entries, `deliverables.toml`, `.hemvist/upstream`, `transcripts/conversations/`.
   - *Scripts*: for each of `plan.py`, `task.py`, `brief.py`, `transcripts.py`, `update.py` (`--status`, `--auto`), `start.py`: arguments, the JSON it prints (keys and types) and its error form (`{"error": "..."}`, exit 1). Taken from the code as it is now, not redesigned.
   - *Version*: a contract number, an integer kept in a new file `.hemvist/contract` (starting at 1). Raised only for a change that breaks an existing caller; adding a key or a command does not raise it.
   - *Module hook points*: what a module may provide and where it is picked up (below).
2. **Contract tests**, `.hemvist/scripts/test_contract.py`: builds a throwaway project, runs each documented command, and checks the JSON keys and types against a table in the test that mirrors `CONTRACT.md`; also checks that `.hemvist/contract` is a number and that every script named in the document exists. Added to the commit hook's test list. A change that alters an output fails here first, which is the prompt to raise the number.
3. **Module hook points.** Written down as they are today: rules (a line in the project's root `AGENTS.md` pointing to the module's main file), scripts (anything in the module folder, run by `uv`). Two are made generic so a module needs no edit to core files: the commit hook runs every `.hemvist/modules/*/test_*.py` (replacing the hard-coded `design` line), and `brief.py` also finds briefs in `.hemvist/modules/*/briefs/`. Commands are listed as a hook point only if a module's `commands/` is already exposed the way core's are (to be checked while writing; if not, it is documented as not yet supported rather than built).
4. **App side**, a small separate commit: `app/src/main/corescript.ts` reads `.hemvist/contract`, declares the numbers it supports, and the overview says to update core when a project's number is higher than the app supports, or the file is missing (older core: treated as "before the contract", still working as now). `app/README.md` and `app/WORKSPACE.md` updated as the repo's rules require.
5. **Record**: `PROJECT.md` ("The app is the interface" paragraph) points to `CONTRACT.md`; `DECISIONS.md` entry for the contract number and the split's first step, and `PLAN.md`/`DONE.md` as the core's rules say. `plan.py finish` mentions are read and corrected.

Commits, in order (a commit touches `.hemvist/` or the root, never both): core (`CONTRACT.md`, `contract`, `test_contract.py`, hook, `brief.py`), then root (app change, docs, decision), then the finishing commit.

## How it is checked

- `uv run .hemvist/scripts/test_contract.py` passes, and fails when I change a script's output key on purpose (tried once, then reverted).
- The existing quick tests, `uv run .hemvist/scripts/test_flow.py`, and in `app/` `npm test` and `npm run typecheck`.
- A throwaway module with a `test_*.py` is picked up by the hook, and a failing one blocks a commit; the `design` module's test still runs.
- Every script and key `CONTRACT.md` names is checked against the code by the test, so the document cannot drift unnoticed.

## Needs deciding

- **Scope `core`** (my proposal; the app and root changes are the thin consumer side of it). Rasmus confirms at the go-ahead.
- **Where the number lives:** a one-line file `.hemvist/contract`, my recommendation, because the app and any tool can read it without running Python. Alternative: a field in `.hemvist/upstream`, which the upstream rewrites, so it would be wrong in an upstream's own copy.
- **How far the hook points go:** I recommend only the two generic ones in item 3 and documenting the rest; building a module library is [#40](34-classify-work-by-reach-project-specific-module-or.md).

## Outside this item

Actually splitting the repositories, publishing core separately, and the module library and sources ([#40](34-classify-work-by-reach-project-specific-module-or.md)).
