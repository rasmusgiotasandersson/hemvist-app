# Full chat mode

## What this item is about

The chat used to be a 400-pixel panel on the right of the project window, opened with ⌘J. Rasmus decided on 2026-12-11 (DECISIONS.md, "Chat moves out of the side panel") that conversations get room of their own: an ask box at the top of the overview, a full chat mode covering everything but the sidebar, a Conversations view, and item pages split into the plan and the conversation. PROJECT.md, "Chat design" and "Navigating a project window", describes the target.

## What changed

Rasmus asked for it to be built straight away and critiqued in use, so this records what was built rather than a proposal.

- **Ask box** at the top of the overview, like a search bar: Enter starts a new conversation with that message and opens full chat mode on it. With more than one agent installed it has an agent picker. While the agent is working it offers "Working… open it" instead.
- **Full chat mode** replaces `#main` and the old side panel: a 250-pixel column of conversations, newest first (agent, how long ago, "working"), with **New** at the top; beside it the open conversation, at most 780 pixels wide and centred, with its title, **Continue on phone** and **Close**. Close, Esc and ⌘J return to the view or file you came from; opening a file or view leaves it.
- **Conversations** in the sidebar (⌘4; Deliverables moves to ⌘5) opens full chat mode. The Chat button in the header and ⌘J do too.
- **Item pages** split in two: the item, its go-ahead and its plan on the left, scrolling on their own; the item's conversation on the right, with its box to write in. The plan card in the conversation points to the go-ahead on the left instead of repeating its buttons. Below 760 pixels wide the halves stack.
- Code: `app/src/renderer/workspace/Chat.tsx` (one `Thread` used in both places, `FullChat`, `AskBox`), `Overview.tsx` (ask box, split item page), `workspace.ts` and `markup.ts` (the mode, the sidebar row, shortcuts), `workspace.css`. `app/WORKSPACE.md` describes it.

## How it was checked

`npm run typecheck` and `npm test` (44 tests) pass. In the running dev window: the overview with the ask box, full chat mode with the list and an open conversation, Esc back to the overview, and an item page with both halves. Sending from the ask box was not tried, since it starts a real agent run, and the transcripts conversation was busy waiting for its go-ahead.

## To decide

- **Conversations view and full chat mode are one thing here.** PROJECT.md names both: a Conversations view listing every conversation, and full chat mode showing "the same list in a narrow column". Building them as one surface avoids two lists of the same conversations. If a separate list page is wanted (with more per conversation, such as its plan item or a search), it can come later.
- **No side panel remains.** Reading a file while talking to the agent now means switching between them (⌘J). If that turns out to hurt, a narrow chat beside a document could come back as an option.
