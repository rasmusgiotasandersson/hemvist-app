# Conversation UX on par with chat apps

Rasmus's feedback, 2026-12-14: the conversations are well below the Claude app and comparable apps. Standard chat conventions are the bar, not a new design.

- Your messages and the agent's look different at a glance (side, bubble, label); the agent's text is rendered as markdown (headings, lists, code blocks, links, tables).
- A composer that grows with the text, sends on Enter and breaks on Shift+Enter, stays pinned to the bottom, and scrolls the thread to the newest message unless you have scrolled up.
- Working indicator while the agent runs, copy on code blocks and messages.
- Checked by running the app against a real conversation.

## Outcome

Markdown now goes through `react-markdown` with `remark-gfm` (`Md` in `Overview.tsx`, used by chat and plan pages): tables, task lists, headings, quotes, links through the workspace, code blocks with a language label and Copy. Your messages are neutral right-aligned bubbles, the agent's replies plain text on the page, each with a hover Copy. The input grows to 220px; the thread follows new output only while you are at the bottom, with a ↓ Latest button otherwise. Typecheck, 75 tests and the build pass; not yet checked by eye in the running app. Not done: syntax colouring inside code blocks, message timestamps.
