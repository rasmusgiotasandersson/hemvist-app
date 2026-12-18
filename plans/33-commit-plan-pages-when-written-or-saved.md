# Commit a plan page when the app writes it or the person saves it

A card's page (its plan, or the first look for a card in Waiting on or Later) is written ahead by the app's background agent and edited by the person with **Save**. Both only reach the disk, so the page stays an uncommitted change that other clones, other sessions and agents in a working copy never see, and it shows up as a stray modification in the main folder. Board changes and transcripts already commit by themselves.

## What will change

- **Core:** `plan.py page --item ITEM --file plans/NAME.md [--edited]` links the file from the item's line and commits the file and that link together, on their own, like the core's other plan changes (`change()` already does exactly this). Without `--item` it commits just the file. The message is `Plan page: <what>`, or `Plan page edited: <what>` with `--edited`. Tests in `test_plan.py`. A separate commit, since the hook keeps `.hemvist/` apart from project files.
- **App:** `writePlan` calls it instead of writing the link into `PLAN.md` uncommitted, and `planEdited` (the page's Save) calls it with `--edited` whether or not a conversation owns the page. A project whose core predates `page` keeps today's behaviour: the file is written and not committed. Described in `app/WORKSPACE.md`, tested in `plan.test.ts`.

## Checking

`test_plan.py`, the app's typecheck and tests; a page written or saved leaves the tree clean apart from the person's other edits, and the later claim still commits cleanly on top of it.

## Decided

Rasmus asked for it (2026-12-18) after finding the phone item's page uncommitted in the main folder. Author is the repo's configured user either way; the message says whether the person or the agent wrote it.

## Outcome

Done as planned. `plan.py page` (commit `23dab39`) commits a page and, given the item, its plan link, in one commit of their own; `writePlan` and the page's **Save** call it through the app's `commitPage`, and Save does so whether or not a conversation owns the page (before, the page's Save only told a conversation that owned it). A core without `page` keeps the old behaviour: the file is written and the link added, uncommitted.

Differences from the plan: all the app's plan-changing commits (board moves, the claim, pages) now run one after another in `plan.ts`, since a page commit now runs while the person may press go or drag a card, and two commits at once could compete for git's lock on the branch. A page committed before the claim means the claim commit no longer carries the plan file when the page was already committed; the go-ahead test checks both commits. The author is the repo's configured user either way, as for board changes; the message says "Plan page edited" for the person's Save.
