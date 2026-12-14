# Transparency by default

## What it is about

Rasmus decided on 2026-12-14 that a project's context is shared by default: anyone involved in a project gets its full context. Conversation transcripts, meeting transcripts and similar records go into the git repo by default, and only what is explicitly marked sensitive is treated differently. Until now the default was the opposite: `transcripts/` stays on the person's computer, kept out of git through the clone's `.git/info/exclude`, unless the `- Commit transcripts:` line in the person's own `~/.config/hemvist/person.md` says otherwise.

## What sensitive means

Rasmus, 2026-12-14: something sensitive is as often as not still meant to be shared, only with fewer people than everyone who has the rest of the project. And rewriting git history across several collaborators, which erasing something from a shared repo needs, feels dangerous. Two facts shape the design:

- **Git gives access per repository, all or nothing.** Everyone who can clone a repo gets every file in it and its whole history. A narrower group needs either a repository of its own or files they alone can decrypt.
- **What is committed and cloned cannot be reliably taken back.** Removing it means rewriting history and every collaborator fetching again, and a clone made before that keeps it. So the design has to keep data that might need erasing out of shared history in the first place, not rely on rewriting it.

## Options

1. **A narrower group is a project of its own (recommended).** Sensitive material lives in a linked project, a separate repository whose people are the smaller group, beside the main one or inside it as a folder the main repo ignores. Transparency stays a simple rule: everyone in a project sees all of it, and to share with fewer people you put it in a project with fewer people. It is where PROJECT.md already points ("an organisation is a tree of such projects, each with its own people and permissions"), and an agent in the narrower project can read the wider one, never the other way round. Cost: a second repository to create and grant access to, and the app has to know the two are linked. Erasing something still means rewriting that project's history, but among fewer clones.
2. **Encrypted files in the same repository** (git-crypt, SOPS or age): sensitive files are committed encrypted for a list of people, and everyone else sees unreadable bytes. One repository, and git still versions them. Cost: keys to manage per person; taking someone off the list does not take back what they could already decrypt; the files cannot be diffed, searched or read by an agent without the key; and erasure still means rewriting history, now among every clone of the main repository.
3. **Not in git at all**: sensitive records live in a store with its own access control (a shared drive, for instance), and the repository holds a pointer and a distillation with no personal data in it. Erasure is deleting a file. Cost: no history for those records, a second place to look, and agents need an integration to read them.

## Recommendation

Option 1 for what a smaller group should share, with one rule from option 3 for personal data of people outside the project: a raw recording or transcript of a customer call (say) stays outside git, or in the narrowest project, and what goes into the wider project is a distillation without their personal data. Then the main repository never needs its history rewritten for erasure, which is the danger Rasmus named; rewriting history becomes a rare emergency for a mistake, done with `git filter-repo` and an announcement to everyone with a clone, not part of the normal flow.

Unchanged from the first proposal, whichever option: committed when the person leaves a conversation, not per message; transcripts written under the old default stay uncommitted; the policy is the project's rather than each person's setting.

## Needs deciding

1. Which option: a linked project per narrower group (recommended), encryption in the repository, or outside git.
2. Where a linked project lives: a sibling folder with its own repository (simplest, and works with any tool), or a folder inside the main one that its `.gitignore` excludes (one place to open, and the app shows both).
