# Rewrite the history before publishing

Scope: project

## What it is about

Rasmus decided on 2026-12-19 to rewrite this repository's history once more before it is published, because a public history cannot be cleaned afterwards. His author address `367345277+rasmusgiotasandersson@users.noreply.github.com` is on every commit; he chose GitHub's noreply address instead, so the commits still show Rasmus Andersson as author and still link to his GitHub account. Names of other projects and accounts (found by a scan of the whole history on 2026-12-18) leave too. The scan found no keys, tokens, passwords, money figures or customer data.

## What will change

1. A backup bundle of the repository as it is, in the home folder.
2. `git filter-repo` on a mirror clone, with a mailmap for the address and a text replacement list: the address in plan text, the names of three other projects and an Expo account found by the scan (in files and in commit messages), and the Expo build link in a test (the test's own strings change in the same commit, in the current files).
3. Check on the copy: authors, the removed terms found in no commit, current files differing only in the places named, the quick tests and the app's tests.
4. Replace this repository's history with the copy and drop the old objects here.
5. Repoint every local project that pins a commit of this repository in `.hemvist/upstream`, with the rewrite's commit map, and update its core.

Publishing is not part of this item.

## How it is checked

- Every commit has the noreply address, no other.
- A search of all history finds none of the removed terms.
- The tests in [PROJECT.md, "Verifying a change"](../PROJECT.md#verifying-a-change) pass.
- Each repointed project takes `.hemvist/update.py --status` without error.

## Outcome

Done on 2026-12-19. Every one of the repository's commits (the count after the rewrite is in the commit log) now has `367345277+rasmusgiotasandersson@users.noreply.github.com` as author and committer, and `Rasmus Andersson` as the name; the `Co-Authored-By` lines on agent-made commits are untouched. A search of every commit's changes and messages finds none of the removed terms: his old address, the names of three other projects, an Expo account name and a build link. Commit ids all changed again, and one commit, the test-fixture change, disappeared because its edit was already made by the replacement.

- Backup before: `hemvist-backup-2026-12-19-before-noreply-rewrite.bundle` in the home folder. The older bundles from 2026-12-15 and 2026-12-16 hold the old address and conversations and stay there for Rasmus to keep or delete.
- The rewrite ran with `git filter-repo` on a mirror clone (a mailmap for the address, a replacement list for text and messages), was checked there (authors, terms, the core tests, the app's type check and 100 tests), and then this repository was reset to it, with the old objects dropped. The commit map from the run was used for the repointing.
- All eight local projects had `.hemvist/upstream` repointed to the new commit (`fef97f6`, the old `e8e7e65`), each in a commit of its own touching that file only; their other uncommitted work (in two projects) was left as it was. Their old copies of this repository's history were removed and `update.py --status` reports each `current`.
- This repository's own git settings now use the noreply address. Rasmus's global git setting still has the old address, which every other project's commits (and any new clone's) use until he changes it.
- Differed from the plan: commit messages needed the same replacements as file text, which the first tries missed; a third project name and one Expo account turned up on a last scan.
