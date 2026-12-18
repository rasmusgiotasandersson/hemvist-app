# The board always shows the Review column

Rasmus prefers the Review column to be there even when nothing is in it (2026-12-16). Today `ReviewLane` in `app/src/renderer/workspace/Overview.tsx` renders nothing when empty.

It will always render, with a one-line hint when empty, as the Done and Dropped areas have. `app/WORKSPACE.md` and `DECISIONS.md` say so.

Checked with a test that renders the empty column, `npm test` and `npm run typecheck`.

## Outcome

Done as planned: the column always renders, with the line "Finished work waits here for you to merge it." when empty. Committed on `task/review-column-always-shown`.
