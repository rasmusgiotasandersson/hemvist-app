# Give every plan item a consecutive number

Scope: core

## What this is about

An item's identity today is its plan file or, before the claim, its wording, so a reworded item cannot be found reliably and statements about "that other item" go stale unseen. Rasmus asked on 2026-12-18 for consecutive numbers, referred to by number and link everywhere rather than by title or description.

## What will change

- **The number.** An item's line starts with `#N`, assigned by `plan.py add` as the highest number in `PLAN.md`, `DONE.md` and `plans/` plus one. Numbers are never reused, dropped items included. It travels in the line to `DONE.md`.
- **The plan file** is named `plans/N-slug.md`, so the file, the board card and the done record carry the same number. The app names new plan files this way too.
- **The rule** is a bullet of its own near the top of `.hemvist/AGENTS.md`: refer to an item by `[#N](plans/N-slug.md)`, never by title or description alone, in documents, decisions, commit messages and chat.
- **Matching** ignores the number when deciding whether two lines are the same item reworded (so old conversations still find their item), and `mentions` matches on `#N` as well as the file name.
- **`plan.py number`** numbers every item that has no number, oldest finished first, and renames the plan file each one links, with `links.py`, so every link follows. It runs once for this project, and a project that takes this core runs it to start numbering.
- **The app** shows the number on the card (it is the start of the line) and names plan files with it.

## How it is checked

Tests in `test_plan.py`: add assigns the next number, a numbered line is left alone, number backfills in order and renames the linked file with its links, `alike` ignores the number, `mentions` finds `#N`. `npm test` and typecheck in the app. Then the backfill is run on this project and `task.py finish` runs the quick tests.

## Not covered

An id is unique within one project. A reference across projects needs the project's name in front, which waits until a project reads another.

## Outcome

Done 2026-12-18, as planned. `plan.py add` numbers new items; `plan.py number` numbered this project's 40 existing ones (finished ones oldest first, then the plan's) and renamed their plan files to `N-name.md` with `links.py`, so every link followed; `reword` keeps the number; `alike` treats two numbered lines as one item exactly when the number matches; `finish`'s `mentions` finds `#N`; the app's matching and file naming follow (`planlink.ts`), and its cards show the number because it starts the line. The rule to refer to an item by number and link is a bullet of its own near the top of `.hemvist/AGENTS.md`. Core commit `654ae68`.

Not done: the one plan page with no number in its name (#9's) stayed unnumbered until 2026-12-20, when [#65](65-consistency-fixes.md) renamed it; references to other projects need a project name in front, which waits until a project reads another; the app does not yet show a number on its own as a badge, only as the start of the line's text.

