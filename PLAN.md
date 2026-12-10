# PLAN.md

The work ahead, and who holds each piece. One line per item: what it is, who holds it, and a link to where its substance lives. The rules are in `.hemvist/AGENTS.md`.

## Now

## Next

1. The eager-execution toggle in the app's settings, written to the person's own `~/.config/hemvist/person.md` (agent). → [PROJECT.md, "A plan in every project"](PROJECT.md#direction-a-desktop-app)
2. The agent chat panel, built on the protocol the prototype settles, starting conversations from plan items (agent, after the owner decides the protocol). → [PROJECT.md, "Chat design"](PROJECT.md#direction-a-desktop-app)
3. Run `contribute.py`'s fork and pull-request path against real GitHub once, on a throwaway repository under the owner's account (agent, with the owner's go). → [PROJECT.md, "Open"](PROJECT.md#open)

## Waiting on

- Install Codex and sign in, so its ACP adapter can be tried too (owner).
- Decide how a project window hangs together: how to move between the overview, the plan, the decision log, deliverables, files and the chat (owner; the agent leads it, with options and a recommendation). → [PROJECT.md, "A project window is its workspace"](PROJECT.md#direction-a-desktop-app)
- Restart the agent-protocol prototype session: it stopped with a failure on 10 December, before doing any work (owner).
- Remove the `~/soredia` link once nothing uses it (owner).
- Decide the agent protocol: the prototype worked with Claude Code, and the recommendation is ACP, with Claude Code's own streaming mode as the fallback if Anthropic's terms rule out its adapter (owner). → [PROJECT.md, "Open for the app"](PROJECT.md#direction-a-desktop-app)
- Decide where Hemvist's page lives: GitHub under the owner's account, or the owner's personal domain (owner; the agent brings the options). → [brand/brand.md, "Open"](brand/brand.md#open)
- Decide whether projects open in the same window or new ones (owner; the agent brings the options). → [PROJECT.md, "A project window is its workspace"](PROJECT.md#direction-a-desktop-app)

## Later

- Bundling `uv` and `git`, signing, auto-update and release builds. → [PROJECT.md, "Open for the app"](PROJECT.md#direction-a-desktop-app)
- Parallel agents in one project, each in its own working copy. → [PROJECT.md, "Chat design"](PROJECT.md#direction-a-desktop-app)
- The founder helper, the project that motivated Hemvist, built on it. → [PROJECT.md, "What it is for"](PROJECT.md#what-it-is-for)
