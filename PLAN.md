# PLAN.md

The work ahead, and who holds each piece. One line per item: what it is, who holds it, and a link to where its substance lives. The rules are in `.hemvist/AGENTS.md`.

## Now

- Split the public repository from the private `hemvist-hq` project and clear the conversations from this history, before anything is published (agent, on Rasmus's go). → [plan](plans/split-public-and-private.md)
- How projects connect: typed links (upstream, part of, reads, uses) declared by the dependent project, and a separate project that manages Hemvist and Rasmus's other software projects. Rasmus decides; this replaces the "Linked projects" item under Later once settled (Rasmus; discussed 2026-12-14). → [plan](plans/how-projects-connect.md)

## Next

1. Run `contribute.py`'s fork and pull-request path against real GitHub once, on a throwaway repository under rasmusgiotasandersson, forked by Rasmus's older account (agent, after Rasmus signs both in to the GitHub CLI). → [PROJECT.md, "Open"](PROJECT.md#open) · [plan](plans/run-contribute-py-s-fork-and-pull-request-path-aga.md)
2. A gentle way into a new project: no page of instructions written to the agent where the person reads, but a short welcome and a conversation that starts the interview (agent). → [plan](plans/new-project-entry-point.md)

## Waiting on

- Install Codex and sign in, so its ACP adapter can be tried too (Rasmus).
- Classify work by reach: project-specific, module or kit, with a promotion chain by audience (private, organisation, public) and an open module library. Rasmus decides the names and the chain; the agent brings the options (Rasmus; discussed 2026-12-14, nothing written yet).
- Shorten the ten-minute rules: commit a conversation about 60 seconds after its last activity and shut its agent down after about 5 minutes, instead of ten for both (Rasmus; proposal of 2026-12-14, not decided).

## Later

- Linked projects for a narrower group: material only some of the people on a project should see lives in a project of its own, linked to the wider one, whose agent can read the wider project but not the other way round; decide first whether it lives beside the main project or inside it as an ignored folder. → [plans/transparency-by-default.md](plans/transparency-by-default.md) · [plan](plans/linked-projects-for-a-narrower-group-material-only.md)
- Bundling `uv` and `git`, signing, auto-update and release builds. → [PROJECT.md, "Open for the app"](PROJECT.md#direction-a-desktop-app) · [plan](plans/bundling-uv-and-git-signing-auto-update-and-releas.md)
- Parallel agents in one project, each in its own working copy. → [PROJECT.md, "Chat design"](PROJECT.md#direction-a-desktop-app) · [plan](plans/parallel-agents-in-one-project-each-in-its-own-wor.md)
- Hemvist on a phone: the laptop serves the app's views to the phone over a private connection between the person's own devices. Most of the cost is securing remote access to an agent that can act on the laptop. → [PROJECT.md, "On a phone"](PROJECT.md#direction-a-desktop-app) · [plan](plans/hemvist-on-a-phone-the-laptop-serves-the-app-s-vie.md)
- Review when several people work on a project: branches, pull requests and who approves what, following git's usual practice, instead of everything landing on main as it does while Rasmus works alone (Rasmus raised it on 2026-12-11). → [PROJECT.md, "What it is for"](PROJECT.md#what-it-is-for) · [plan](plans/review-when-several-people-work-on-a-project-branc.md)
