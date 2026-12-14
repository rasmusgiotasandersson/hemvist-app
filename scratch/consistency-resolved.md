# Resolved consistency findings

So the same apparent inconsistency isn't spotted, investigated and re-raised on every run. Most valuable for things judged **not** to be defects: those leave no commit behind, so without a record here they get re-discovered forever.

Treat entries as priors, not verdicts. If the situation behind one has changed, flag it again and update the entry.

Format: date, what looked wrong, what was decided, why — plus what makes it lapse, if the decision holds only for now.

---

__

## 2026-12-14

All 15 findings of that day's check were fixed in a series of commits, none rejected: kit update policy in `README.md`; four calls logged in `DECISIONS.md`; the agent interface and page location in `PROJECT.md`; `app/WORKSPACE.md` and `app/README.md` brought up to date; the generated rules' broken link; the file tables in `README.md`; `GEMINI.md` added; `DECISIONS.md`'s claim about profile links dropped; a plan file for the page-location decision; "template" changed to "upstream" in scripts and messages; `brand/brand.md` dated and recounted; the three conversation-only topics put on `PLAN.md`. Deliberate and not to be raised again: `README.md` and `.hemvist/AGENTS.md` describe contributing at two levels (the script pushes a branch; an agent asked to contribute merges it), and `PROJECT.md` already listed `deliverables.md` (finding 8 was wrong on that point).

Kept from recurring: relative links are checked by the pre-commit hook (`check_links.py`); the app README's file list is checked by `app/src/main/docs.test.ts`; a rule in the root `AGENTS.md` ties a change to the app to its description and decision.
