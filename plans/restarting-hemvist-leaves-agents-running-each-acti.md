# Restarting Hemvist leaves agents running

## Context

Each conversation in Hemvist has an agent (Claude Code, Codex or another) doing the work. Today that agent is a child process of the app, so quitting or restarting Hemvist kills it mid-task. Rasmus restarts to get updates, often while agents are working, and decided they should survive (`DECISIONS.md`, 2026-12-18). Deliverables (the apps a project builds) already outlive Hemvist in a similar way (`app/src/main/deliverables.ts`).

## What I will change

**A small host process per active conversation.** A new `app/src/main/agenthost.ts` runs apart from the app (detached, using Hemvist's own program as plain Node, so no window or Dock icon). It runs the existing `ClaudeAgent` or `AcpAgent` from `agents.ts` unchanged, and:

- listens on a local socket (a private channel between two programs on the same computer, open only to your user account);
- writes everything the agent reports to a numbered log file, so nothing is lost while the app is away;
- keeps a record of itself (process, owning copy of Hemvist, working folder, state of the current turn);
- exits when stale: five minutes idle, as today, or 24 hours waiting on a permission with no app connected.

The record and log live in the project's `.git/hemvist/`, so they are never committed.

**The app talks to the host.** A `hostedAgent` in `agenthost.ts` has the same shape as `startAgent`, which `chat.ts` already takes as a replaceable part. On start, Hemvist reconnects to every running agent in its projects, without needing their windows open. It reads what it missed and carries on: replies, permission buttons, commit list, plan claims and queued messages. Each conversation remembers the last log number it has read, so nothing shows twice.

**Changes around that** (`chat.ts`, `hemvist.ts`):

- Quitting or closing a window disconnects from working agents. Idle ones are shut down as today.
- A kit update and a **Merge** check for running agents on disk, not only those the app has open, so neither pulls files from under one.
- The everyday and development copies of Hemvist each reconnect only to their own agents; the other copy shows them as **in another Hemvist**.
- A background plan page still being written counts after a restart, so only one is written at a time.
- If a host has died, the conversation shows what it logged and says the agent stopped. The next message resumes it.

**Documents, in the same commit:** "Chat design" in `PROJECT.md`, `app/WORKSPACE.md`, the file list in `app/README.md`, and the decision's "Not built yet".

**Left as it is:** **Continue on phone** still comes back to the laptop when the app closes. A restart during the few seconds a working copy is being made still needs a new message.

## How I will check it

- New `agenthost.test.ts`, with a stand-in agent: disconnect mid-turn, reconnect, and get every event exactly once; answer a permission after reconnecting; the host exits when stale; a dead host is reported.
- Tests in `chat.test.ts`: close and reopen the chat mid-turn; the commits and a queued message still come through.
- `npm test` and `npm run typecheck` in `app/`.
- A real run in the development copy: start a long Claude task, quit, reopen, and see it still going. I will also run `npm run release` while an agent works, since that replaces the installed app under it. This installs the new version in `~/Applications`.

## To decide (Rasmus)

The go-ahead accepts these recommendations unless you say otherwise.

1. **Quit and closing a window leave working agents running too.** The app cannot tell a quit from a restart. The cost is that an agent keeps spending your tokens after you quit, until its turn ends. **Stop** in the conversation is how you end it.
2. **A permission request waits up to 24 hours** with Hemvist closed, then the agent shuts down. Your next message resumes the conversation. The figure is my pick.

## Before starting

"Queue a message" and "Merge from the conversation" are finished on their own branches and not yet merged. Both touch the chat, so merging them first avoids conflicts.

## Outcome

Built as planned (2026-12-18), with both recommendations under "To decide" accepted. A working agent now runs in a host process (`app/src/main/agenthost.ts`, `host.ts`) that outlives the app, and Hemvist reconnects to it on the next start.

**What turned out differently**

- The host is started by the first message, which goes with it. A test showed that a message sent just before quitting was lost if the host was not listening yet.
- A folder that is not a git repository has nowhere to keep the host's records, so its agents still run inside the app.
- A closed window's chat stays in memory while one of its agents works, so queued work, commits and transcripts keep being handled.
- "Queue a message" was not on the main branch while this was built; once it landed, a test showed that a message queued before a restart is sent when the agent is found finished.
- The release check installed into a temporary home folder instead of `~/Applications`, because the session doing the work was running from the installed app.

**Checked**

- `npm test` (eight runs in a row, and again after rebasing onto the Codex changes) and `npm run typecheck`.
- With real Claude Code on a throwaway project: quit mid-turn and reopened without opening the project's window; the agent finished and the conversation had its reply. The same with a packaged app replaced by `npm run release` while its agent worked.

**Commit:** "Restarting Hemvist leaves agents running".

