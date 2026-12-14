# Conversations live in the project

## What it is about

The app's conversation list is read from its own data folder (`~/Library/Application Support/Hemvist/conversations/` on a Mac), one folder per app copy, while only a markdown transcript is written to the project. So the copy of Hemvist being developed (`npm run dev`, which keeps its own data folder) and the everyday copy (`npm run release`) each see only their own conversations, and a teammate or a second computer sees none of them as conversations. This breaks the project's principle that nothing lives anywhere but the files (PROJECT.md, "Navigating a project window" and "Transcripts are plain text in the project"). Rasmus decided on 2026-12-14 that the conversation list comes from the project.

## What will change

- **Where a conversation lives.** Everything the app needs to show and resume a conversation moves into the project, beside its transcript in `transcripts/conversations/`: the transcript stays `<date>-<title>.md`, and its working state (the id, the agent, the agent's session id, the mode, the plan file, each item with its status) goes in `<date>-<title>.json` next to it. The app's data folder keeps nothing about conversations. Both files follow the same rule as transcripts today: kept out of git through `.git/info/exclude` unless the person's settings commit them.
- **Listing.** The Conversations view lists the `.json` files in the project's `transcripts/conversations/`, newest first, so every copy of Hemvist on the computer, and every clone where they are committed, shows the same conversations.
- **Two copies on one conversation.** With one shared record, the everyday copy and the dev copy could both drive the same conversation at once. A copy running a conversation's agent marks it in the record (the app's process id and start time); another copy shows that conversation as running elsewhere and read-only, the way a claim outside the app is shown on the Work board, until the mark is stale (its process is gone).
- **Resuming.** Claude Code keeps its sessions per project folder on the computer (`~/.claude/projects/`), so any copy of Hemvist on the same computer resumes them. On another computer the session is missing: the conversation is shown in full, and a new message starts a fresh session briefed with its transcript.
- **Moving what exists.** On first opening a project, each copy moves its conversations for that project from its data folder into the project, keeping the newer where both copies hold the same id, and leaves the old folder empty. The dev copy's data folder stays separate for what really is one copy's own (running deliverables, its window state).
- **Docs.** `app/WORKSPACE.md` "Conversations" and "Transcripts", the comments in `app/src/main/chat.ts` and `transcript.ts`.

## How it will be checked

- `npm test` in `app/`: a conversation saved by one `Store` is listed by another pointed at the same project; the move from a data folder merges by id; a conversation marked as running by a live process is read-only elsewhere, and one marked by a dead process is not.
- `npm run typecheck`.
- By hand: a conversation started in the everyday app shows in the dev copy, and the other way round.

## Decided

- Two files per conversation (Rasmus, 2026-12-14): the markdown transcript for people and agents, and a JSON file beside it with the app's state, since the markdown cannot be read back into everything the app shows (permission options, tool ids, statuses).

## Outcome

Done on 2026-12-14 in `ca84d0c`, as planned, with two differences:

- **Empty conversations are not saved.** A conversation gets its files once something is in it, so starting one and leaving it leaves nothing behind in the project.
- **The running mark is a file per conversation in the clone's `.git/hemvist/running/`**, naming the copy of Hemvist's process and a random id for that project window, so it is shared by every copy on the computer and never committed.

Checked with `npm test` (three new tests: a shared list across two stores, the move from a data folder, and read-only while another copy runs it) and by hand: the dev copy, restarted, moved this repo's conversation from its data folder into `transcripts/conversations/` and listed it. Not yet seen by hand: one conversation showing in both copies at once, and the **in another Hemvist** label. The everyday app was rebuilt from `ca84d0c` and restarted.
