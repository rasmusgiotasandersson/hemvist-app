# PLAN.md

The work ahead, and who holds each piece. One line per item: what it is, who holds it, and a link to where its substance lives. The rules are in `.hemvist/AGENTS.md`.

## Now

- Navigation: the tree opens the path to the file you are on, and back/forward buttons walk the places you have been (agent; Rasmus's feedback of 2026-12-14). → [plan](plans/navigation-tree-and-history.md)
- Conversation UX on par with chat apps: clear user and agent turns, rich-text rendering, standard input behaviour (agent; Rasmus's feedback of 2026-12-14). → [plan](plans/conversation-ux-on-par.md)
- Bring the Claude app's sessions from this folder into the project's Conversations and transcripts (agent; Rasmus's feedback of 2026-12-14). → [plan](plans/import-claude-app-sessions.md)

## Next

1. Run `contribute.py`'s fork and pull-request path against real GitHub once, on a throwaway repository under rasmusgiotasandersson, forked by Rasmus's older account (agent, after Rasmus signs both in to the GitHub CLI). → [PROJECT.md, "Open"](PROJECT.md#open)

## Waiting on

- Install Codex and sign in, so its ACP adapter can be tried too (Rasmus).
- Decide where Hemvist's page lives: GitHub under Rasmus's account, or Rasmus's personal domain (Rasmus; the agent brings the options). → [brand/brand.md, "Open"](brand/brand.md#open)

## Later

- Linked projects for a narrower group: material only some of the people on a project should see lives in a project of its own, linked to the wider one, whose agent can read the wider project but not the other way round; decide first whether it lives beside the main project or inside it as an ignored folder. → [plans/transparency-by-default.md](plans/transparency-by-default.md)
- Bundling `uv` and `git`, signing, auto-update and release builds. → [PROJECT.md, "Open for the app"](PROJECT.md#direction-a-desktop-app)
- Parallel agents in one project, each in its own working copy. → [PROJECT.md, "Chat design"](PROJECT.md#direction-a-desktop-app)
- Hemvist on a phone: the laptop serves the app's views to the phone over a private connection between the person's own devices. Most of the cost is securing remote access to an agent that can act on the laptop. → [PROJECT.md, "On a phone"](PROJECT.md#direction-a-desktop-app)
- Review when several people work on a project: branches, pull requests and who approves what, following git's usual practice, instead of everything landing on main as it does while Rasmus works alone (Rasmus raised it on 2026-12-11). → [PROJECT.md, "What it is for"](PROJECT.md#what-it-is-for)
- The founder helper, the project that motivated Hemvist, built on it. → [PROJECT.md, "What it is for"](PROJECT.md#what-it-is-for)
