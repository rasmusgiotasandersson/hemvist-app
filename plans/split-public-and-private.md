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

## Needs deciding

- Whether the rewrite also replaces the two email addresses that show as commit author. Keeping them is normal for a public repository.
- No other session or app should be writing to this repository during step 5, so Rasmus says when.

## After this

Specify how projects connect. The proposal on the table (2026-12-15, not yet decided) has two links, upstream (built) and reads, and no separate concept of an organisation: an organisation's overview is a project that reads the others.

## So far

The founder helper and the other project's name were taken out of the current documents on 2026-12-15; they are mild enough to stay in the history, unlike the conversations. Rasmus is content for the public documents to call this a hobby project.

Done on 2026-12-15: step 1, the first copy of step 2 (38 conversations, counts matching; to be copied again just before removal, since they keep growing), step 3 (`hemvist-backup-2026-12-15.bundle` in the home folder) and the word search part of step 4. Rasmus confirmed on 2026-12-15 that the conversations show in `hemvist-hq`. Not tried: whether one can be continued. Steps 5 and 6 wait for Rasmus's go.
