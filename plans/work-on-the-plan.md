# Work asked for in a conversation goes on the plan, and kits stay current

**What it is about.** Rasmus asked another project's main conversation for a build to share with his family, and the agent did the work without anything showing on the plan (2026-12-11). Three gaps: another project's kit predates plans; a kit update never adds new starter files such as `PLAN.md`; and the kit's claim rule covers only items already on the plan. Rasmus also wants Hemvist to keep every project's kit current without asking.

**What will change.**
- `.hemvist/AGENTS.md`: work asked for in a conversation, beyond an answer or a small fix in the same reply, is added to Now with its plan file and claimed before it starts.
- `.hemvist/update.py`: after an update, copies the starter files from `.hemvist/skeleton/` that the project lacks, never overwriting one.
- The app: a conversation whose agent claims an item during its turn becomes that item's conversation, so the card opens it and isn't marked as in progress outside the app.
- The app: updates each project's kit to its upstream's latest version on its own, when the update applies cleanly, nothing in `.hemvist/` is uncommitted and none of the project's conversations is working; otherwise it leaves the review button with the reason. The overview says what was updated.
- `PROJECT.md`, `app/WORKSPACE.md`, `DECISIONS.md`.

**How it will be checked.** `test_flow.py` for `update.py`; `npm test` with new cases for claims from a conversation and automatic updates; the dev app against another project's copy only if Rasmus says so.
