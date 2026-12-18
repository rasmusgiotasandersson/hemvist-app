# Room to write in the ask box

Rasmus asked on 2026-12-16 for the overview's ask box to expand once typing starts, so a message can be proofread before it is sent.

## Outcome

The single-line input became a text area that opens to four lines on typing and grows up to 40% of the window height; Enter sends, Shift-Enter adds a line. The agent made it as a small fix without claiming it on the plan, and this record was added afterwards. The type check passed and the box was checked in an offscreen rendering with the app's styles, not in the running app. Three tests in `app/src/main/kitupdate.test.ts` failed both with and without the change. Commit `2fae891`.
