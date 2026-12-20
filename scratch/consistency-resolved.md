# Resolved consistency findings

So the same apparent inconsistency isn't spotted, investigated and re-raised on every run. Most valuable for things judged **not** to be defects: those leave no commit behind, so without a record here they get re-discovered forever.

Treat entries as priors, not verdicts. If the situation behind one has changed, flag it again and update the entry.

Format: date, what looked wrong, what was decided, why — plus what makes it lapse, if the decision holds only for now.

---

__

## 2026-12-20

A check of this repository and `hemvist-core` together, fixed by [#65](../plans/65-consistency-fixes.md) here and #11 in the core. Fixed here:

- `PROJECT.md` said this repository holds the core and its modules, which have had repositories of their own since the split; it also named another project of Rasmus's, against the rule that other projects stay out of this public repository, and a link's text still carried the plan page's old name.
- `people/rasmus.md` said `master`, and asked agents to propose the next piece rather than start it, which contradicted Rasmus's own setting (eager execution on, in his `person.md`); how eagerly agents work is a per-person setting, so the line left the profile.
- `DECISIONS.md` held the 2026-12-18 call on agents surviving a restart twice (the earlier copy said "not built yet"); some pointers named files by their old, unnumbered or `kit` names.
- `DONE.md` listed #55 as done beside #56 for the same work; #55 is now Dropped as a duplicate line.
- #9's plan page was the only one without a number in its name, though #36's page said it had no item; renamed.
- The first-look pages of #37 and #39 stated facts that had changed (`master`, no remote, the GitHub contribution path never run, native Windows).
- `README.md` and `app/README.md`: native Windows named where only WSL is supported; `github.ts` described as making only private repositories.

Kept as it is, deliberately: `DECISIONS.md` entries keep `master` and `kit` where they record what was true when the call was made; the private project's working name `hemvist-hq` stays, as logged on 2026-12-15; the cost of hemvist.ai stays in `PROJECT.md` and `brand/brand.md`, as Rasmus's logged reason for not buying it.

## 2026-12-14

All 15 findings of that day's check were fixed in a series of commits, none rejected: kit update policy in `README.md`; four calls logged in `DECISIONS.md`; the agent interface and page location in `PROJECT.md`; `app/WORKSPACE.md` and `app/README.md` brought up to date; the generated rules' broken link; the file tables in `README.md`; `GEMINI.md` added; `DECISIONS.md`'s claim about profile links dropped; a plan file for the page-location decision; "template" changed to "upstream" in scripts and messages; `brand/brand.md` dated and recounted; the three conversation-only topics put on `PLAN.md`. Deliberate and not to be raised again: `README.md` and `.hemvist/AGENTS.md` describe contributing at two levels (the script pushes a branch; an agent asked to contribute merges it), and `PROJECT.md` already listed `deliverables.md` (finding 8 was wrong on that point).

Kept from recurring: relative links are checked by the pre-commit hook (`check_links.py`); the app README's file list is checked by `app/src/main/docs.test.ts`; a rule in the root `AGENTS.md` ties a change to the app to its description and decision.
