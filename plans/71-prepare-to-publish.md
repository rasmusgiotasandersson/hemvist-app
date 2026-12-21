# #71 Prepare this repository to be made public

Scope: project

## What this is about

Rasmus asked on 2026-12-21 for this repository and hemvist-core to be made ready to publish, the core first, without publishing either: making them public stays his switch (`DECISIONS.md`, 2026-12-19). The core needed nothing; this repository needed three things.

## What will change

- A `## Working together` section in the root `AGENTS.md` (the core's [#47 in hemvist-core](https://github.com/rasmusgiotasandersson/hemvist-core/blob/main/plans/47-working-together-rules.md)): Rasmus as maintainer, so outside contributions reach the main branch only on his yes, while the agent still merges its own finished work, as the project-specific rule says.
- [plans/58](58-publish-the-projects-as-private-repositories.md) names seven of Rasmus's private projects, which [#42](42-rewrite-the-history-before-publishing.md) took out of the history: its text says "his other projects" instead.
- The history is rewritten once more, so no commit names those projects (a sentence of an earlier `PROJECT.md` named one, and the earlier versions of plans/58 name all seven). `hemvist-hq` stays, as logged on 2026-12-15. A backup bundle first; then the private GitHub repository is force-pushed.

## How it is checked

A search of every commit for the seven names finds nothing; `npm test` passes on the rewritten history; the working tree is unchanged by the rewrite apart from those names.

## What needs deciding

Nothing: Rasmus asked for it.

## Outcome

Done as planned. The `Working together` section is 588fcae; plans/58 stopped naming the projects in 67f71a4. The history was then rewritten with git-filter-repo, replacing the seven names with `[project]` in every file and commit message (and "a private meta-project" in the sentence of the earlier `PROJECT.md`), and force-pushed to the private repository; a search of every commit finds none of them, and `npm test` passes (112). Commit hashes changed again, so saved links to older commits no longer resolve. Backup: `~/hemvist-backup-2026-12-21-before-names-hemvist-app.bundle`. Different from the plan: filter-repo stopped at a prompt because the 19 December rewrite had left its marker in `.git/filter-repo`; that folder was moved aside (to this session's scratch space) and the rewrite run again. Since conversations stay out of every repository now ([#69](69-back-up-conversations-privately.md)), this repository had none to remove. Left for Rasmus: making hemvist-core public, then this one.
