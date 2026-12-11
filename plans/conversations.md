# Conversations

## What this item is about

The chat used to be a 400-pixel panel on the right of the project window, opened with ⌘J. Rasmus decided on 2026-12-11 (DECISIONS.md, "Chat moves out of the side panel") that conversations get room of their own. PROJECT.md, "Chat design" and "Navigating a project window", describes the target: an ask box at the top of the overview, a Conversations view covering everything but the sidebar, and item pages split into the plan and the conversation.

## Where it stands

It is built (commits `18a1323` and `4f01e5d`) and described in `app/WORKSPACE.md`, "Conversations" and "Start page":

- **Ask box** at the top of the overview: Enter starts a new conversation with that message and opens it in the Conversations view; an agent picker appears when more than one agent is installed; while an agent is mid-turn it offers "Working… open it" instead.
- **The Conversations view** replaces the main area: a 250-pixel column of conversations, newest first (agent, how long ago, "working" or "waiting for you"), **New** at the top, and the open conversation beside it at most 780 pixels wide, with **Continue on phone** and **Close**. Close, Esc and ⌘J return to where you came from.
- **Conversations** in the sidebar (⌘4; Deliverables moved to ⌘5) and ⌘J open it. Rasmus made it one concept with one name on 2026-12-11 (DECISIONS.md); the Chat button in the header went with it.
- **Item pages** in two halves: the item, its go-ahead and its plan on the left; its conversation on the right. Below 760 pixels wide they stack.
- Conversations run in parallel (Rasmus, 2026-12-11): each has its own agent, started when you write, kept while it works or waits on a permission, and shut down by the app after ten idle minutes; moving between conversations stops nothing and asks nothing. The list marks each as working or waiting for you.
- Known limit: a turn lists every commit made while it ran, so with agents in parallel it can show another conversation's commits.

Code: `app/src/main/chat.ts` (a run per conversation), `app/src/renderer/workspace/Chat.tsx` (`Thread`, `ConversationsView`, `AskBox`), `Overview.tsx`, `workspace.ts`, `markup.ts`, `workspace.css`.

## What I will do

1. **Wait for Rasmus's critique** from using it. Nothing changes before that.
2. **Fold each point in** as it comes: a fix in the code above, `app/WORKSPACE.md` updated in the same commit, one commit per point so each can be reverted alone.
3. **Close the item** once Rasmus is satisfied, in one commit:
   - Settle the open point below in PROJECT.md, "Chat design" (and log them in DECISIONS.md as Rasmus's calls, on the agent's proposal).
   - Remove the item from PLAN.md's Now and delete `plans/full-chat-mode.md`.

## How it will be checked

- `npm run typecheck` and `npm test` in `app/` after each change.
- In the running dev window: the overview's ask box, the Conversations view with the list and a conversation, Esc back, and an item page with both halves.
- Not yet tried: **sending from the ask box**, since it starts a real agent run. I'll do it once, with a harmless question, on Rasmus's go (it spends tokens).

## To decide (Rasmus)

- **No side panel remains.** Reading a file while talking to the agent means switching with ⌘J. Recommendation: keep it this way and bring back a narrow chat beside a document only if using it shows the switching hurts.
