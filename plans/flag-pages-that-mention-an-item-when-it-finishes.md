# Flag pages that mention an item when it finishes

Scope: core

## What this is about

On 2026-12-18 a plan page said that "how projects connect" was an open Waiting on item, two days after it was decided and moved to `DONE.md`. The page was written while the item was open and nothing prompted anyone to revisit it. A statement about another item's state goes stale at the moment that item finishes, so that is the moment to check.

## What will change

- `plan.py finish` also reports `mentions`: the markdown files in the project (other than `PLAN.md`, `DONE.md`, `DECISIONS.md`, `transcripts/` and the item's own plan file) that name the item, by its plan file name or by its short title (the text before the first colon or full stop, at least two words, matched without regard to case).
- The core's rules say what to do with that list: read each hit and correct any statement about the item's state, in the same commit as the finish. Moving the item to `DONE.md` is not complete until its mentions are read.
- The plan-item brief repeats this at the point where the agent finishes an item.

A statement about another item's state should link to that item's plan file rather than copy the state, so the next finish finds it. The rule says so too.

## How it is checked

A test in `.hemvist/scripts/test_plan.py`: finish an item that a second plan page names, and see that page in `mentions`, while the item's own plan file and `DONE.md` are not.

## Not covered

A check that runs by itself cannot tell a stale statement from a true one, so this lists where to look and a person or agent reads. It will not catch a page that describes an item without naming it.
