# #69 Offer a private side repository for a project's conversations

Scope: project

## What this is about

Rasmus decided on 2026-12-21 that conversations stay out of a project's repository and are kept on the computer, and that he wants them backed up all the same. The core does both since [#53 in hemvist-core](https://github.com/rasmusgiotasandersson/hemvist-core/blob/main/plans/53-conversations-stay-local.md): `transcripts.py commit` commits a conversation only to the project's side repository (`transcripts/` as a git repository of its own, private, named after the project with `-private` on the same host), and `backup` makes it. The app already commits every conversation through the core, so the app's part is to offer the side repository and say where conversations live.

## What will change

- `app/src/main/remote.ts`: `privateStatus(dir)` and `privateBackup(dir, url?)`, asking the project's core (`transcripts.py backup-status`, and `backup`, with `--create` on GitHub). A core without them answers that the project's core needs updating.
- The overview, beside where it says where the project is backed up: "Conversations are kept on this computer" with a button that makes and fills the private side repository, and once there is one, where conversations are backed up to. Off GitHub, a field takes the address of a repository made on the host.
- `app/WORKSPACE.md` and `PROJECT.md`, "Transcripts are plain text in the project": conversations are kept on the computer, never in the project's repository, and backed up to the side repository when there is one.
- `DECISIONS.md`: Rasmus's call.

## How it is checked

A test in `remote.test.ts` against a project with the core and a bare repository in a folder: the side repository is made and pushed, and the status reports it. `npm test` and `npm run typecheck`. The overview is looked at in the running app.

## What needs deciding

Nothing: Rasmus asked for it.

## Outcome

Built as planned, in c96e457. `remote.ts` gained `privateStatus` and `privateBackup`, which ask the project's core (`transcripts.py backup-status` and `backup`, with `--create` when the project is on GitHub); the overview shows, under "Backed up at", either where conversations are backed up privately or a button that makes `<project>-private` on GitHub (a field for an address elsewhere). Since the app already committed every conversation through the core, the conversation code itself did not change: the core now sends each one to the side repository, or keeps it uncommitted without one. Four app tests that expected commits in the project now expect them in the side repository; the core update test allows the one-time commit that keeps `transcripts/` out. Checked with `npm test` (112 passing) and `npm run typecheck`. Not looked at in the running app.
