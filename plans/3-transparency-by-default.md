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

## Decided

- Option 1 (Rasmus, 2026-12-14): a narrower group gets a linked project of its own, and transparency holds within every project.
- Meeting recordings and transcripts are postponed until something brings them in; nothing for them is built yet.

- Commit a conversation when it goes quiet (Rasmus, 2026-12-14): when its agent is shut down after ten idle minutes, and when the project window or the app closes, whichever conversation is on screen.

## What will change now

Conversations only; linked projects and meetings come later.

- **Kit rules** (`.hemvist/AGENTS.md`): `transcripts/` is committed, not git-ignored; what a narrower group should see goes in a linked project of its own, and personal data of people outside the project stays out of the wider one.
- **App**: conversations are committed by default, each when it goes quiet; the `- Commit transcripts:` line in `person.md` and its toggle in Hemvist's settings go away, and a project that wants its transcripts out of git says so in its own `.gitignore`, which every copy and every teammate then follows. Transcripts already on disk when a clone first meets the new rule stay out of git, each listed in that clone's own `.git/info/exclude`, since they were written on the understanding that they stay on this computer.
- **Docs**: `PROJECT.md` "Transcripts are plain text in the project", `app/WORKSPACE.md` "Transcripts", `DECISIONS.md`.

## Needs deciding

- Where a linked project lives, a sibling folder with its own repository or an ignored folder inside the main one; this can wait until linked projects are built.

## Outcome

Done for conversations on 2026-12-14. The kit's rule is in `1e4e21f`; the app and docs in the commit that moved this item to `DONE.md`. As planned:

- Conversations are committed by default, each alone when its agent is shut down after ten idle minutes or when the window or the app closes, for every conversation changed since, whichever is on screen. When the app is closing, the commit is handed to a git process that outlives it, and a conversation still uncommitted when a project opens (after a crash, say) is committed then, unless another copy of Hemvist is running it.
- The per-person **Commit transcripts** setting is gone from `person.md`'s handling and from Hemvist's settings; files git ignores, through the project's `.gitignore`, are never committed.
- A clone whose `.git/info/exclude` held the old `/transcripts/` line gets each transcript already there listed by name instead, so they stay on this computer and only new ones are committed. This repo's own clone was one of them.

Checked with `npm test` (74 tests; new: committed when quiet and not before, ignored files stay out, earlier transcripts kept local once per clone) and `npm run typecheck`. Not built yet: linked projects for a narrower group, and meeting transcripts, which wait until something brings them in; where a linked project lives stays open until then.
