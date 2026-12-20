# PLAN.md

The work ahead, and who holds each piece. One line per item: what it is, who holds it, and a link to where its substance lives. The rules are in `.hemvist/AGENTS.md`.

## Now

- #60 A guided way to put a project on GitHub, for people who know nothing about git: create an account, sign in, create a private repository and push, in three plain steps (Claude). → [plan](plans/61-guided-github-backup.md)
- #61 A guided way to put a project on GitHub, for people who know nothing about git: create an account, sign in, create a private repository and push, in three plain steps (Claude). → [plan](plans/61-guided-github-backup.md)

## Next

## Waiting on

## Later

- #37 Downloadable builds for people who will not build from source: bundling `uv` and `git`, signing, auto-update and release builds. Set aside on 2026-12-18 because Apple's signing costs money Rasmus will not spend, so the app is built from source; it waits on a reason to pay for signing or to ship unsigned. → [PROJECT.md, "Open for the app"](PROJECT.md#direction-a-desktop-app) · [plan](plans/37-bundling-uv-and-git-signing-auto-update-and-releas.md)
- #38 Hemvist on a phone: the laptop serves the app's views to the phone over a private connection between the person's own devices. Most of the cost is securing remote access to an agent that can act on the laptop. → [PROJECT.md, "On a phone"](PROJECT.md#direction-a-desktop-app) · [plan](plans/38-hemvist-on-a-phone-the-laptop-serves-the-app-s-vie.md)
- #39 Review when several people work on a project: branches, pull requests and who approves what, following git's usual practice, instead of everything landing on main as it does while Rasmus works alone (Rasmus raised it on 2026-12-11). → [PROJECT.md, "What it is for"](PROJECT.md#what-it-is-for) · [plan](plans/39-review-when-several-people-work-on-a-project-branc.md)
- #40 Module library: what is left after modules became repositories of their own (2026-12-20): a registry (an index of known modules), a cooling-off period before a new version is offered, an advisory summary of an update, a check that nothing private travels, the hook points a module contributes through, and the app offering modules at project creation. Comes when a project needs one (Claude). → [plan](plans/34-classify-work-by-reach-project-specific-module-or.md)
