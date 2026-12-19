# The contract between Hemvist core and the app, and module hook points

Scope: project (the page and its decision live here; the contract's own text and tests are written in `.hemvist/` in a separate commit, as `core` work, and are contributed like any core change)

## What it is about

Rasmus wants to publish core and the app as two repositories with separate audiences and releases (decided in conversation on 2026-12-19; the split itself is a later item). Two repositories need a written agreement between them, or a change on one side breaks the other unseen. The same agreement says where an optional module plugs in, since modules become their own repositories (Rasmus: brand, outreach, UI tests, code review, security checks and possibly formula tables are modules, "general reusable stuff that just doesn't apply to all projects").

## What will change

1. **Layout the app reads.** One document in `.hemvist/` listing the files the app depends on and their format: the item line in `PLAN.md`, `plans/<number>-<name>.md` with its `Scope:` line and Outcome section, `DONE.md`, `DECISIONS.md`, `deliverables.toml`, `.hemvist/upstream`, `transcripts/`.
2. **Commands the app calls.** For each script the app runs (`plan.py`, `task.py`, `brief.py`, `transcripts.py`, `update.py`, `links.py`): its arguments and the JSON it prints. Found by reading what `app/src/main/` calls, so the list is what is used.
3. **A contract number.** A single integer in core, raised when a change would break a reader of the above. The app declares the range it supports and says so on a project whose core is outside it, as it already does for older cores.
4. **Contract tests in core.** Tests that run the scripts on a throwaway project and check the output against the document, so a core change that breaks the contract fails before it is contributed.
5. **Module hook points.** What a module may carry and where it lands: rule fragments added to the agent's instructions, slash commands, briefs, scripts run by `uv`, and pre-commit checks the hook discovers from each module. A module says which contract number it needs. Formula tables are the test case: they would be the second module after `design`.

## How it is checked

- The app's tests and typecheck pass against the document (a test lists the commands it uses and each is in the contract).
- The contract tests pass on a throwaway project, and fail when a field is renamed.
- `test_flow.py` still passes.

## Decisions to log with it

- Core and app become two repositories, one per audience, with this contract between them (Rasmus, on Claude's proposal, 2026-12-19).
- Modules are a second, safeguarded source of instructions an agent follows, which departs from the 2026-12-16 decision that only the upstream carries instructions; the safeguards are pins, shown diffs, declared capabilities, a revocation list and a model-written summary before adding (to be logged when the module mechanism is built, not here).

## Not in this item

The split of the repositories, the module mechanism and registry, and publication: separate items, in that order.

## Outcome

Done 2026-12-19. Core got `.hemvist/contract.md` (the files a tool may read, each script's arguments and JSON answer, and the specified module hook points), `.hemvist/contract` (the number, 1) and `scripts/test_contract.py`, which runs the scripts on a throwaway project and fails when an answer drifts from the text; the pre-commit hook runs it (commit `14f7504`). The app got `SUPPORTED_CONTRACT` and `coreContract()` in `corescript.ts`, and `corescript.test.ts`, which fails when the app runs a core command the contract does not name (commit `43b9c49`).

Differed from the plan: the module hook points are specified in the document, not built (they belong to the module-mechanism item), and they are outside contract number 1. The app does not yet show a project whose core is outside the supported range; `coreContract()` is ready for the overview to use. The test finds calls written as `runCore(root, 'x.py', ['cmd'...` and `change(root, ['cmd'...`; `brief.py` and `transcripts.py import` build their arguments elsewhere and are checked only by the core's own test. The running app wrote a second plan page for this item in the background (`9d573bc`, proposing an uppercase `CONTRACT.md`); it was removed.

The two repositories stay one until a later item splits them.
