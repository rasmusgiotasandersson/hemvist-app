# A conversation's agent works inside its item's working copy

## Context

A **working copy** (git calls it a worktree) is a second folder of the project with its own branch, so agents working at the same time don't touch each other's files. The kit's script `task.py` makes and merges them, and the app already shows them in the board's Review column ([the first half](21-the-app-shows-working-copies.md) of this work). But the app still starts every agent in the main folder and leaves it to the agent to move. This item closes that gap, so that pressing go on a plan is enough: the work happens in its own copy, shows up in the conversation, and the copy is gone after Merge.

## What I will change

1. **The app makes the copy at your go-ahead** (`app/src/main/chat.ts`). When you press go on an item's plan, the app claims the item on the main branch (moves it to Now, commits that with the plan file, reusing `plan.ts`), runs `task.py start NAME`, and resumes the agent inside `.worktrees/NAME` with "go ahead". The agent spends no tokens on those steps. Planning still happens in the main folder. If the copy cannot be made (an older kit, a file in the way), the agent carries on in the main folder and the conversation says why.
2. **A conversation with a copy always starts there.** The folder is found from the plan file's name, so a copy an agent made itself (work asked for in chat, or an agent without a plan mode) is used from its next start, and by "Continue on phone".
3. **Commit lists** include the commits made in the copy, each listed once, and none from earlier turns.
4. **Transcripts, plan pages and conversation state stay in the main folder.** The app already writes them there; tests will hold that. One fix is needed in the kit: `finish --merge` refuses to run while the main folder has a changed tracked file, so a transcript not yet committed would block Merge. It will ignore `transcripts/`.
5. **Claude app import** also reads sessions held in a project's working copies (`.worktrees/…` and the Claude app's own `.claude/worktrees/…`), including after the copy is removed (`claudeapp.ts`).
6. **After Merge the copy is removed** with `task.py drop` (`copies.ts`). The conversation's idle agent is shut down first, and its next message runs in the main folder. Merge is refused while that agent is mid-turn. A copy merged outside the app is left for whoever merged it to drop, as now.

Docs in the same commits: [app/WORKSPACE.md](../app/WORKSPACE.md), [PROJECT.md](../PROJECT.md) "Chat design", and [DECISIONS.md](../DECISIONS.md) for the calls below. The kit change is a commit of its own.

## What I will check first

A short trial with the installed Claude Code (2.1.345) in a throwaway project, using a few small calls on your subscription, because the design rests on it:

- A session planned in the main folder resumes inside a working copy with its memory.
- It still resumes from the main folder after the copy is removed. If it does not, the app will start a new session there, pointed at the transcript.
- Whether a copy inside the project makes Claude Code load `CLAUDE.md` twice (the copy's and the main folder's), which would roughly double the start-up tokens. If it does, I will exclude the outer one for the agent.

If the first fails in a way that changes the design, I will stop and come back with it.

## How I will check the result

- Tests on throwaway projects with a fake agent and the real `task.py`: go-ahead claims and makes the copy, the agent starts there, commit lists across two turns, transcripts in the main folder, merge with an uncommitted transcript, the copy removed, import from a copy's folder. Then `npm test`, `npm run typecheck`, `test_task.py` and the flow test.
- One real run in the app on a throwaway project, from card to Merge, looking at the Review column, which has only been typechecked and tested so far.

## For you to decide (my recommendation first; "go" accepts them)

- **Who makes the copy.** The app, at the go-ahead (recommended): the same every time, costs no tokens, and the agent is in the copy from its first action. The alternative is today's kit rule, where the agent does it and moves there itself: less code, but it works from the main folder for that whole first turn.
- **Which plans get a copy.** Every item you press go on (recommended), matching your earlier call that building work gets a copy by default. The cost is that even a small item needs a Merge press.

## Left out

Setting up what a fresh copy lacks, such as `app/node_modules/`: the agent installs it when its tests need it.

## Outcome (2026-12-16)

Built as planned, with the two recommendations accepted:

- At the go-ahead the app commits the claim, runs `task.py start` and resumes the agent in the copy (`app/src/main/chat.ts`); a conversation with a copy always starts there, "Continue on phone" included. Commit lists take in the copy's commits.
- A merged copy is removed (`copies.ts`), after its idle agent is shut down. The Claude app import reads sessions held in working copies.
- Kit: `finish --merge` ignores uncommitted `transcripts/`.

The trial with Claude Code 2.1.345 showed that a session started in the main folder resumes inside a copy and again after the copy is removed, and that a copy loads only its own `CLAUDE.md`, so nothing was needed for either.

Turned up along the way:

- A rebase recorded the commit it moved onto under the agent's stamp, so someone else's commit could be listed as the agent's. Fixed.
- Four tests failed on the main branch too, because their throwaway projects did not ignore Python's cache files. Fixed in the tests.

Checked with a run of the chat on the real Claude Code (Haiku) from plan to Merge on a throwaway project, and in the built app by pressing Merge in the Review column on a second one, whose copy was made by hand.

Commits: the claim, aec61e5 (kit), and the commit that adds this section.
