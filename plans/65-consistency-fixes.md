# Consistency fixes of 2026-12-20

Scope: project

## What it is about

Rasmus asked (2026-12-20) for both Hemvist repositories to be checked for internal consistency and for suitable fixes to be made or suggested. The findings are in [scratch/consistency-open.md](../scratch/consistency-open.md); this item fixes the ones in this repository. The core's are fixed by an item of its own in `hemvist-core`.

## What will change

Documents only: `PROJECT.md`, `README.md`, `app/README.md`, `people/rasmus.md`, `DECISIONS.md`, `DONE.md`, the first-look pages of #37 and #39, and the unnumbered plan page of #9, renamed with `links.py`. No code.

## How it will be checked

The pre-commit hook (links, tables, quick tests) and a re-read of each changed line.

## Needs deciding

Nothing: every fix brings a document in line with a call already made.

## Outcome

Done 2026-12-20 as planned, in fdb8d82: each finding and what was kept deliberately is recorded in [scratch/consistency-resolved.md](../scratch/consistency-resolved.md). One change of substance: `people/rasmus.md` no longer asks agents to propose rather than start, since that is Rasmus's per-person setting and his says the opposite. Checked by the commit hook (links, tables, generated context, quick tests).
