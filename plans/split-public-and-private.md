# Split the public repository from the private organisation project

## What it is about

Rasmus decided on 2026-12-15 that this repository is the public one (app, kit, modules and ordinary development records) and that a private project, working name `hemvist-hq`, holds the organisation: strategy, money, outreach and the overview of other projects. See [PROJECT.md, "Direction"](../PROJECT.md#direction-a-desktop-app) and [DECISIONS.md](../DECISIONS.md).

New conversations here are already kept out of git. The earlier ones are still in the history, so this repository must not be published before the steps below are done.

## What will change

1. Create `hemvist-hq` beside this repository, with this repository as its upstream.
2. Move every conversation so far (dev ones included, and the one in which the split was decided) and any private notes into it, and commit them there. Check that each arrived, and that they open in its Conversations view, before removing them here. Try whether one can still be continued from the new folder: Claude Code keeps its saved sessions per folder, so this may need the session files copied too.
3. Save a full backup of this repository as it is now, history included.
4. Read through the remaining documents, `brand/brand.md` especially, and move business material to `hemvist-hq`.
5. Remove `transcripts/` from the whole history with `git filter-repo` (a tool that rewrites past commits), along with anything step 4 found that must leave the history too.
6. Repoint the other local projects. Each records a commit of this repository in its `.hemvist/upstream`, and the rewrite gives commits new identifiers. Each has also fetched this repository's history, old conversations included, so drop those old copies there.

Publishing to GitHub is not part of this item.

## How it is checked

- No file or commit message anywhere in the history holds the material moved out: search all of it for the terms found beforehand, and read the list of commit messages.
- `hemvist-hq` holds as many conversations as this repository did.
- Every other project takes a kit update cleanly with `.hemvist/update.py`.
- The tests in [PROJECT.md, "Verifying a change"](../PROJECT.md#verifying-a-change) pass.

## After this

Specify how projects connect. The proposal on the table (2026-12-15, not yet decided) has two links, upstream (built) and reads, and no separate concept of an organisation: an organisation's overview is a project that reads the others.

## So far

The founder helper and the other project's name were taken out of the current documents on 2026-12-15; they are mild enough to stay in the history, unlike the conversations. Rasmus is content for the public documents to call this a hobby project.

Done on 2026-12-15: step 1, the first copy of step 2 (38 conversations, counts matching; to be copied again just before removal, since they keep growing), step 3 (`hemvist-backup-2026-12-15.bundle` in the home folder) and the word search part of step 4. Rasmus confirmed on 2026-12-15 that the conversations show in `hemvist-hq`. Not tried: whether one can be continued.

Found done on 2026-12-15, checked from Rasmus's phone with a session on the laptop: steps 5 and 6 had already run. `hemvist-backup-2026-12-15-before-rewrite.bundle` holds 66 commits that touch `transcripts/`; the current history holds none, on any branch. All eight local projects pin commits that exist in the rewritten history, and none reaches old conversations through its `upstream` refs. A search of the history for business words (revenue, invoice, investor, salary, outreach, funding, SEK) finds only the product's own wording about founders, which is mild enough to stay. The quick tests, the app's 82 tests and the type check pass. Not run: `.hemvist/update.py` in each project (several have uncommitted changes). Still open: the author addresses (two show; see Needs deciding).

## Outcome

Done on 2026-12-16. This repository no longer holds any conversation in its history, and the one author address left is `367345277+rasmusgiotasandersson@users.noreply.github.com`.

- Steps 1 to 4 ran on 2026-12-15. `transcripts/` was removed from the whole history that day too (`git filter-repo`); the bundle from before is `hemvist-backup-2026-12-15-before-rewrite.bundle` in the home folder.
- On 2026-12-16 Rasmus decided to use only the `.se` address, so the history was rewritten once more with a mailmap, after a second bundle, `hemvist-backup-2026-12-16-before-email-rewrite.bundle`. Commit ids changed again; the head is `bf54e1e`.
- Step 6: each of the eight local projects had its work in progress committed, its pin in `.hemvist/upstream` repointed with the rewrite's commit map, and the kit updated to `bf54e1e`. `another project` conflicted in two files because an earlier edit of its own (the decision-log rule) had since been adopted in fuller form upstream; the upstream text was taken. Two projects needed their `AGENTS.md` preload refreshed.
- Checked: no commit touches `transcripts/`; a search of the history for business words finds only the product's wording about founders; `hemvist-hq` holds the conversations, and Rasmus confirmed that one can be continued from there; the app's 82 tests and the type check pass.
- Differed from the plan: steps 5 and 6 had run before this session looked, so the plan file lagged; and the author addresses needed a second rewrite and a second repointing.
