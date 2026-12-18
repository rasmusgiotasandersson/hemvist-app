# The app uses working copies

## What this is

The second half of [parallel agents, each in its own working copy](20-parallel-agents-in-one-project-each-in-its-own-wor.md): the kit's `task.py` makes and merges working copies (git worktrees, second folders of a project on their own branch); this makes the app show them and merge them. Decided 2026-12-16 ([DECISIONS.md](../DECISIONS.md)): work that builds or changes something gets a copy by default; finished copies wait in a Review column for Rasmus's Merge; kept separate from review among several people.

## Outcome (2026-12-16)

Built the visible half:

- [app/src/main/copies.ts](../app/src/main/copies.ts) lists the copies (branches `task/NAME`, with commits ahead and behind, uncommitted changes, latest commit), shows a copy's diff against where it left the main branch, and merges one by running the kit's own `task.py finish --merge` in it. Served as `/api/copies`, `/api/copies/diff` and `/api/copies/merge` by the workspace backend; tested on throwaway projects with the real script (`copies.test.ts`: listing, diff, merge, a conflict stopping with its files named).
- A **Review** column on the board (`ReviewLane` in `Overview.tsx`), polled every five seconds, shown only while copies exist: a card per copy, whether its agent is still working, **Show diff**, and **Merge** (disabled while uncommitted changes remain), with the script's own words when a conflict or failing test stops it.
- The kit rule now makes a copy the default for building work and names it after the plan file, so a copy and its card match; PROJECT.md "Chat design" and app/WORKSPACE.md describe it.

Not done, and now the next item: nothing yet starts a conversation's agent inside its copy (an agent follows the kit rule and runs `task.py start` itself), so the app's commit lists, the Claude app import (which reads sessions by folder path) and transcripts are untried with an agent working in a copy; the copy is not removed after its merge. The lane was not looked at in the running app, only typechecked and tested.
