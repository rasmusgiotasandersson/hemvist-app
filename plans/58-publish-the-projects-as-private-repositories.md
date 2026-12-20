# Publish the projects as private repositories

Scope: project

## What it is about

Rasmus, 2026-12-20: put all his projects up as private repositories with an up-to-date upstream, removing anything private-looking first.

## What will change

For each of the eight local projects: a bundle backup, then a rewrite of its history (in a fresh clone whose `.git` replaced the project's) so every author and committer address is his GitHub noreply address, his private addresses (personal, previous domain, former employer's) are replaced by it in content and messages, and the former employer's name is replaced by `[employer]`; then a private GitHub repository under his account and a push; then the core update to the latest version.

## How it is checked

A search of each rewritten history for the old addresses, domains and the employer's name finds nothing; the working tree is as it was; `update.py --auto` has every project on the latest core.

## Outcome

Done 2026-12-20, except one push. Seven projects are private repositories under Rasmus's account with the latest core: `[project]`, `hemvist-hq`, `[project]`, `[project]`, `[project]`, `[project]`, `[project]`. `[project]` has its private repository, but its push is refused: its history holds `.github/workflows/pages.yml`, and GitHub needs the `workflow` scope on the sign-in, which only Rasmus can grant (`gh auth refresh -h github.com -s workflow`); everything is ready to push once he has.

What was scrubbed: author and committer addresses (the personal and former-domain ones, 129 and 42 commits in the largest) became the noreply address; those addresses and the former employer's work address were replaced in file content and messages (they appeared mostly in committed conversations); the former employer's name became `[employer]`. A search of every history for the old addresses, domains and the name finds nothing. A search for keys, tokens, private keys and phone or identity numbers found nothing real (the hits were colour constants, UUIDs and placeholders). Business material in `hemvist-hq` was left: it is the private organisation project, now in a private repository. Backups: a bundle per project in `~/hemvist-backup-2026-12-20-before-publish-<project>.bundle` and the old `.git` folders in `~/hemvist-old-git-backups/`, all local, none pushed. Commit hashes changed, so a conversation's saved links to a commit no longer resolve.
