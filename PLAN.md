# PLAN.md

The work ahead, and who holds each piece. One line per item: what it is, who holds it, and a link to where its substance lives. The rules are in `.hemvist/AGENTS.md`.

## Now

- Queue a message while the agent is working (agent, for Rasmus). → [plan](plans/queue-messages-while-the-agent-works.md)
- Merge finished work from its conversation too, not only from the board (agent, for Rasmus). → [plan](plans/merge-from-the-conversation.md)
- Install Codex and sign in, so its ACP adapter can be tried too (Rasmus). → [plan](plans/install-codex-and-sign-in-so-its-acp-adapter-can-b.md)
- Attach files in the chat, by button, drag-and-drop or paste (agent, for Rasmus). → [plan](plans/attach-files-in-chat.md)
- Rename "kit" to "Hemvist core" everywhere (agent, for Rasmus). → [plan](plans/rename-kit-to-hemvist-core.md)
- Restarting Hemvist leaves agents running: each active conversation's agent runs as a process of its own that exits when idle, and the app reconnects to the running ones (agent, for Rasmus). → [PROJECT.md, "Chat design"](PROJECT.md#direction-a-desktop-app) · [plan](plans/restarting-hemvist-leaves-agents-running-each-acti.md)

## Next

1. Move all workflow logic into Hemvist core, in Python and markdown, leaving the app as the interface (agent, for Rasmus). → [plan](plans/move-workflow-logic-into-core.md)

## Waiting on

- Classify work by reach: project-specific, module or kit, with a promotion chain by audience (private, organisation, public) and an open module library. Rasmus decides the names and the chain; the agent brings the options (Rasmus; discussed 2026-12-14, nothing written yet). → [plan](plans/classify-work-by-reach-project-specific-module-or.md)

## Later

- Bundling `uv` and `git`, signing, auto-update and release builds. → [PROJECT.md, "Open for the app"](PROJECT.md#direction-a-desktop-app) · [plan](plans/bundling-uv-and-git-signing-auto-update-and-releas.md)
- Hemvist on a phone: the laptop serves the app's views to the phone over a private connection between the person's own devices. Most of the cost is securing remote access to an agent that can act on the laptop. → [PROJECT.md, "On a phone"](PROJECT.md#direction-a-desktop-app) · [plan](plans/hemvist-on-a-phone-the-laptop-serves-the-app-s-vie.md)
- Review when several people work on a project: branches, pull requests and who approves what, following git's usual practice, instead of everything landing on main as it does while Rasmus works alone (Rasmus raised it on 2026-12-11). → [PROJECT.md, "What it is for"](PROJECT.md#what-it-is-for) · [plan](plans/review-when-several-people-work-on-a-project-branc.md)
