# PLAN.md

The work ahead, and who holds each piece. One line per item: what it is, who holds it, and a link to where its substance lives. The rules are in `.hemvist/AGENTS.md`.

## Now

- Full chat mode: the ask box at the top of the overview, chat covering everything but the sidebar, the Conversations view, and item pages split into plan and conversation (agent; built, Rasmus to try and critique). → [PROJECT.md, "Chat design"](PROJECT.md#direction-a-desktop-app) · [plan](plans/full-chat-mode.md)

## Next

1. Save every conversation as markdown in `transcripts/conversations/`, git-ignored unless the person's settings commit it, with the kit rule on reading transcripts (agent). → [PROJECT.md, "Transcripts are plain text in the project"](PROJECT.md#direction-a-desktop-app)
2. Run `contribute.py`'s fork and pull-request path against real GitHub once, on a throwaway repository under rasmusgiotasandersson, forked by Rasmus's older account (agent, after Rasmus signs both in to the GitHub CLI). → [PROJECT.md, "Open"](PROJECT.md#open)

## Waiting on

- Install Codex and sign in, so its ACP adapter can be tried too (Rasmus).
- Decide where Hemvist's page lives: GitHub under Rasmus's account, or Rasmus's personal domain (Rasmus; the agent brings the options). → [brand/brand.md, "Open"](brand/brand.md#open)
- Decide whether projects open in the same window or new ones (Rasmus; the agent brings the options). → [PROJECT.md, "A project window is its workspace"](PROJECT.md#direction-a-desktop-app)

## Later

- Bundling `uv` and `git`, signing, auto-update and release builds. → [PROJECT.md, "Open for the app"](PROJECT.md#direction-a-desktop-app)
- Parallel agents in one project, each in its own working copy. → [PROJECT.md, "Chat design"](PROJECT.md#direction-a-desktop-app)
- Hemvist on a phone: the laptop serves the app's views to the phone over a private connection between the person's own devices. Most of the cost is securing remote access to an agent that can act on the laptop. → [PROJECT.md, "On a phone"](PROJECT.md#direction-a-desktop-app)
- The founder helper, the project that motivated Hemvist, built on it. → [PROJECT.md, "What it is for"](PROJECT.md#what-it-is-for)
