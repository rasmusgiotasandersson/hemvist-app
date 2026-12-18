# PLAN.md

The work ahead, and who holds each piece. One line per item: what it is, who holds it, and a link to where its substance lives. The rules are in `.hemvist/AGENTS.md`.

## Now

- Flag pages that mention an item when it finishes, so a statement about its state is corrected at once instead of going stale (agent, for Rasmus). → [plan](plans/flag-pages-that-mention-an-item-when-it-finishes.md)

## Next

## Waiting on

## Later

- Bundling `uv` and `git`, signing, auto-update and release builds. → [PROJECT.md, "Open for the app"](PROJECT.md#direction-a-desktop-app) · [plan](plans/bundling-uv-and-git-signing-auto-update-and-releas.md)
- Hemvist on a phone: the laptop serves the app's views to the phone over a private connection between the person's own devices. Most of the cost is securing remote access to an agent that can act on the laptop. → [PROJECT.md, "On a phone"](PROJECT.md#direction-a-desktop-app) · [plan](plans/hemvist-on-a-phone-the-laptop-serves-the-app-s-vie.md)
- Review when several people work on a project: branches, pull requests and who approves what, following git's usual practice, instead of everything landing on main as it does while Rasmus works alone (Rasmus raised it on 2026-12-11). → [PROJECT.md, "What it is for"](PROJECT.md#what-it-is-for) · [plan](plans/review-when-several-people-work-on-a-project-branc.md)
- Module library and sources: where modules are published and how a project takes one from somewhere other than its core's upstream, how `contribute.py` tells a module from the rest of the core, and a check that nothing private travels. Comes when a project needs a shared library; projects connect by upstream and reads, as decided on 2026-12-16. → [plan](plans/classify-work-by-reach-project-specific-module-or.md)
