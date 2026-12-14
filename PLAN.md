# PLAN.md

The work ahead, and who holds each piece. One line per item: what it is, who holds it, and a link to where its substance lives. The rules are in `.hemvist/AGENTS.md`.

## Now


## Next

1. Conversations live in the project: the conversation list and each conversation's state move from the app's data folder to `transcripts/conversations/`, so every copy of Hemvist, and every clone that commits them, sees the same conversations (agent). → [PROJECT.md, "Transcripts are plain text in the project"](PROJECT.md#direction-a-desktop-app) · [plan](plans/conversations-in-the-project.md)
2. Run `contribute.py`'s fork and pull-request path against real GitHub once, on a throwaway repository under rasmusgiotasandersson, forked by Rasmus's older account (agent, after Rasmus signs both in to the GitHub CLI). → [PROJECT.md, "Open"](PROJECT.md#open)

## Waiting on

- Install Codex and sign in, so its ACP adapter can be tried too (Rasmus).
- Decide where Hemvist's page lives: GitHub under Rasmus's account, or Rasmus's personal domain (Rasmus; the agent brings the options). → [brand/brand.md, "Open"](brand/brand.md#open)
- Decide whether projects open in the same window or new ones (Rasmus; the agent brings the options). → [PROJECT.md, "A project window is its workspace"](PROJECT.md#direction-a-desktop-app)

## Later

- Bundling `uv` and `git`, signing, auto-update and release builds. → [PROJECT.md, "Open for the app"](PROJECT.md#direction-a-desktop-app)
- Parallel agents in one project, each in its own working copy. → [PROJECT.md, "Chat design"](PROJECT.md#direction-a-desktop-app)
- Hemvist on a phone: the laptop serves the app's views to the phone over a private connection between the person's own devices. Most of the cost is securing remote access to an agent that can act on the laptop. → [PROJECT.md, "On a phone"](PROJECT.md#direction-a-desktop-app)
- Review when several people work on a project: branches, pull requests and who approves what, following git's usual practice, instead of everything landing on main as it does while Rasmus works alone (Rasmus raised it on 2026-12-11). → [PROJECT.md, "What it is for"](PROJECT.md#what-it-is-for)
- The founder helper, the project that motivated Hemvist, built on it. → [PROJECT.md, "What it is for"](PROJECT.md#what-it-is-for)
