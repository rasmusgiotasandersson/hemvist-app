# Shorten the ten-minute rules

A first look, not a plan to carry out. Nothing is decided.

## What this is

Hemvist, the desktop app in this repository, runs an AI agent for each conversation and saves the conversation as files in the project. Two things happen after about ten minutes of quiet:

- **The agent is shut down.** The program running it is closed to free memory. The next message resumes it from its saved session.
- **The conversation is committed**, that is, recorded in git, the project's version history. Until then other clones of the project cannot get it, and the files show as uncommitted changes.

The proposal is to separate the two: commit about 60 seconds after the last activity, and shut the agent down after about 5 minutes.

## What we know

**Where the proposal comes from**
- On 2026-12-14 Rasmus wrote "ten minutes feels long to me. I might want it to be a bit more responsive than that, but haven't thought it through." ([that conversation](../transcripts/conversations/2026-12-14-hemvist-ux-feedback.md))
- The figures of 60 seconds and 5 minutes are Claude's picks from the reply, described there as not measured. The same reply proposed 60 seconds of quiet for conversations brought in from the Claude app. The PLAN.md line does not mention those.
- The item is under "Waiting on" Rasmus (commit 8c88a61).

**What was decided before**
- Shutting an idle agent down after ten minutes: Rasmus, on Claude's proposal, 2026-12-11 ([DECISIONS.md](../DECISIONS.md), commit ad59736).
- Committing a conversation when it goes quiet, rather than per message or when the person leaves it: 2026-12-14 ([DECISIONS.md](../DECISIONS.md), [transparency by default](3-transparency-by-default.md)).

**How it works now**
- One timer does both jobs. It starts when the agent finishes a turn or presents a plan, and when it runs out the app shuts the agent down and then commits (`app/src/main/chat.ts`, `idleSoon`, default `10 * 60_000` milliseconds).
- A conversation is also committed when its agent fails, when the window or app closes, and when the project is next opened if something was left over (`chat.ts`).
- Conversations from the Claude app have their own ten-minute figure, written separately in `chat.ts` (`importClaude`).
- While one copy of Hemvist runs a conversation's agent, other copies on the same computer show it as read-only ([app/WORKSPACE.md](../app/WORKSPACE.md), "Transcripts"). Shutting down sooner would release it sooner.
- Resuming a shut-down agent took about half a second, or about 5 seconds the first time, in a 10 December trial ([PROJECT.md](../PROJECT.md), "Open for the app"). That trial used a different connector from the one the app now uses for Claude.
- An idle agent uses no tokens, the units of model usage that count against a subscription ([PROJECT.md](../PROJECT.md), "Chat design").

**A third ten-minute rule**
- Automatic updates of the kit (the shared rules and scripts each project carries) wait until the project has had no commit for ten minutes (`app/src/main/kitupdate.ts`, commit 57f73a3). The proposal does not cover it.
- Conversation commits count as commits there. Committing sooner therefore moves when that wait starts.

## What we do not know yet

**For Rasmus to decide**
- Which delay bothers you: the commit, the shutdown, or both? Shortening the shutdown changes little that you can see.
- Whether 60 seconds and 5 minutes are the figures.
- Whether conversations from the Claude app follow the 60 seconds.
- Whether the kit update's ten minutes stays. My recommendation is to leave it: it guards against changing an agent's rules mid-work, which is a different concern.
- Whether more commits in the history are acceptable. Each pause longer than the delay would end one commit.

**To settle when planning**
- What "last activity" means: the end of the agent's turn, any message or event, or also your typing. The documents do not say.
- Whether a conversation waiting on a permission prompt gets committed. Today its timer does not run, so it is not.

**To find out**
- Whether the 5-minute figure has any basis in cost. The reply tied it to Anthropic's prompt cache (the provider briefly keeps already-read text, making a follow-up cheaper) lasting "a few minutes", unverified. The project's documents say nothing about it.
  - My guess: the figure should not rest on this. The cache is held by Anthropic rather than by the local program, and its lifetime can be longer than a few minutes. Whether a resumed session still benefits from it has not been measured.
- How much memory an idle agent holds. The documents give no number.
- My guess: more frequent commits make it slightly likelier that the app and an agent use git at the same moment, and one of them fails. I have not tested this.

## What could come first once it is picked up

1. Rasmus answers the questions above.
2. Give committing its own timer, separate from the shutdown timer, in `app/src/main/chat.ts`. This is the part most likely to be felt.
3. Then change the shutdown figure, and the Claude app figure if wanted.
4. In the same commit, update [PROJECT.md](../PROJECT.md) ("Chat design" and "Transcripts are plain text in the project"), [app/WORKSPACE.md](../app/WORKSPACE.md), the copy of PROJECT.md inside `AGENTS.md`, and [DECISIONS.md](../DECISIONS.md).
5. Check with `npm test` and `npm run typecheck` in `app/`, adding a test that a conversation is committed while its agent is still running, and one that it is not committed mid-turn.

## Outcome

Rasmus said "Yes please do" on 2026-12-15, to the proposal as written, so the figures are Claude's picks (not measured) and the questions above were settled by my recommendations: a conversation is committed 60 seconds after its agent finishes a turn or presents a plan, the agent is shut down after 5 idle minutes, conversations from the Claude app follow the 60 seconds, and the kit update's ten minutes stays. In `app/src/main/chat.ts` committing has its own timer (`COMMIT_QUIET_MS`), started with the shutdown timer (`AGENT_IDLE_MS`) and cancelled by any new message, answer or turn, so a conversation is never committed mid-turn; a conversation waiting on a permission prompt is still not committed until it is answered. A new test covers a commit while the agent still runs and none mid-turn. `PROJECT.md`, `app/WORKSPACE.md` and `AGENTS.md` carry the new figures. Not done: measuring memory or the prompt cache, so the 5 minutes rests on no measurement; say so if it should change.
