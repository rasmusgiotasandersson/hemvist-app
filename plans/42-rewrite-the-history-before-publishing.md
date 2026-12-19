# Rewrite the history before publishing

Scope: project

## What it is about

Rasmus decided on 2026-12-19 to rewrite this repository's history once more before it is published, because a public history cannot be cleaned afterwards. His author address `367345277+rasmusgiotasandersson@users.noreply.github.com` is on every commit; he chose GitHub's noreply address instead, so the commits still show Rasmus Andersson as author and still link to his GitHub account. Names of other projects and accounts (found by a scan of the whole history on 2026-12-18) leave too. The scan found no keys, tokens, passwords, money figures or customer data.

## What will change

1. A backup bundle of the repository as it is, in the home folder.
2. `git filter-repo` on a mirror clone, with a mailmap for the address and a text replacement list: the address in plan text, the names `another project` and `another project`, and the Expo build link and account in `Overview.test.tsx` (the test's own strings change in the same commit, in the current files).
3. Check on the copy: authors, the removed terms found in no commit, current files differing only in the places named, the quick tests and the app's tests.
4. Replace this repository's history with the copy and drop the old objects here.
5. Repoint every local project that pins a commit of this repository in `.hemvist/upstream`, with the rewrite's commit map, and update its core.

Publishing is not part of this item.

## How it is checked

- Every commit has the noreply address, no other.
- A search of all history finds none of the removed terms.
- The tests in [PROJECT.md, "Verifying a change"](../PROJECT.md#verifying-a-change) pass.
- Each repointed project takes `.hemvist/update.py --status` without error.
