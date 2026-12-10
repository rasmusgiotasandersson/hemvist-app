# PLAN.md

The work ahead, and who holds each piece. One line per item: what it is, who holds it, and a link to where its substance lives. The rules are in `.hemvist/AGENTS.md`.

## Now

- The project window's navigation: one sidebar with the views on top (Overview, Plan, Decisions, Deliverables) and the files below, ⌘K to jump to any view, file or plan item, and ⌘1 onwards for the views (agent). → [PROJECT.md, "A project window is its workspace"](PROJECT.md#direction-a-desktop-app)

## Next

1. The eager-execution toggle in the app's settings, written to the person's own `~/.config/hemvist/person.md` (agent). → [PROJECT.md, "A plan in every project"](PROJECT.md#direction-a-desktop-app)
2. The agent chat panel, built on the protocol the prototype settles, starting conversations from plan items (agent, after Rasmus decides the protocol). → [PROJECT.md, "Chat design"](PROJECT.md#direction-a-desktop-app)
3. Run `contribute.py`'s fork and pull-request path against real GitHub once, on a throwaway repository under Rasmus's account (agent, with Rasmus's go). → [PROJECT.md, "Open"](PROJECT.md#open)

## Waiting on

- Decide whether each contributor's personal file is tracked in the repo or kept outside it (Rasmus; the agent brings the options and a recommendation). → [.hemvist/AGENTS.md, "How state and memory work"](.hemvist/AGENTS.md)
- Install Codex and sign in, so its ACP adapter can be tried too (Rasmus).
- Remove the `~/soredia` link once nothing uses it (Rasmus).
- Decide the agent protocol: ACP for agents generally, and Claude through the person's own `claude` program in its streaming mode, since Anthropic's terms leave that route open and not the adapter (Rasmus; the agent brings it). → [PROJECT.md, "Open for the app"](PROJECT.md#direction-a-desktop-app)
- Decide where Hemvist's page lives: GitHub under Rasmus's account, or Rasmus's personal domain (Rasmus; the agent brings the options). → [brand/brand.md, "Open"](brand/brand.md#open)
- Decide whether projects open in the same window or new ones (Rasmus; the agent brings the options). → [PROJECT.md, "A project window is its workspace"](PROJECT.md#direction-a-desktop-app)

## Later

- Bundling `uv` and `git`, signing, auto-update and release builds. → [PROJECT.md, "Open for the app"](PROJECT.md#direction-a-desktop-app)
- Parallel agents in one project, each in its own working copy. → [PROJECT.md, "Chat design"](PROJECT.md#direction-a-desktop-app)
- The founder helper, the project that motivated Hemvist, built on it. → [PROJECT.md, "What it is for"](PROJECT.md#what-it-is-for)
