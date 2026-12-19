# PLAN.md

The work ahead, and who holds each piece. One line per item: what it is, who holds it, and a link to where its substance lives. The rules are in `.hemvist/AGENTS.md`.

## Now

- #43 The contract between Hemvist core and the app, and module hook points: write down the layout (PLAN.md line format, plans/, DONE.md, DECISIONS.md, deliverables.toml, .hemvist/upstream), the scripts' arguments and JSON output, a contract number the app declares support for, contract tests in core, and the places a module plugs in (rules, commands, briefs, scripts, pre-commit checks). First step toward splitting core and app into two repositories (Claude). → [plan](plans/43-the-contract-between-core-and-the-app.md)

## Next

## Waiting on

## Later

- #37 Downloadable builds for people who will not build from source: bundling `uv` and `git`, signing, auto-update and release builds. Set aside on 2026-12-18 because Apple's signing costs money Rasmus will not spend, so the app is built from source; it waits on a reason to pay for signing or to ship unsigned. → [PROJECT.md, "Open for the app"](PROJECT.md#direction-a-desktop-app) · [plan](plans/37-bundling-uv-and-git-signing-auto-update-and-releas.md)
- #38 Hemvist on a phone: the laptop serves the app's views to the phone over a private connection between the person's own devices. Most of the cost is securing remote access to an agent that can act on the laptop. → [PROJECT.md, "On a phone"](PROJECT.md#direction-a-desktop-app) · [plan](plans/38-hemvist-on-a-phone-the-laptop-serves-the-app-s-vie.md)
- #39 Review when several people work on a project: branches, pull requests and who approves what, following git's usual practice, instead of everything landing on main as it does while Rasmus works alone (Rasmus raised it on 2026-12-11). → [PROJECT.md, "What it is for"](PROJECT.md#what-it-is-for) · [plan](plans/39-review-when-several-people-work-on-a-project-branc.md)
- #40 Module library and sources: where modules are published and how a project takes one from somewhere other than its core's upstream, how `contribute.py` tells a module from the rest of the core, and a check that nothing private travels. Comes when a project needs a shared library; projects connect by upstream and reads, as decided on 2026-12-16. → [plan](plans/34-classify-work-by-reach-project-specific-module-or.md)
