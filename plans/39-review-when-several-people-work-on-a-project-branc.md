# Review when several people work on a project (first look)

## What this is

Today changes go straight into the project's main line of history. That works while one person works alone. This item is about what happens when several people share a project: work is done on a **branch** (a separate line of commits, a commit being one saved change), proposed in a **pull request** (a request on a host such as GitHub to merge a branch), and approved by someone before it is **merged** (combined) into the main line.

This is not a plan to carry out. The item is under Later, with no holder.

## What we know

**The intent**
- Rasmus raised it on 2026-12-11: branches, pull requests and who approves what, following git's usual practice. ([PLAN.md](../PLAN.md), commit `7a3eaef`) [DECISIONS.md](../DECISIONS.md) has no decision about it.
- Projects are assumed to have several contributors. Each project is meant to have its own people and agents, with their own read and write permissions. ([.hemvist/AGENTS.md](../.hemvist/AGENTS.md); [PROJECT.md, "What it is for"](../PROJECT.md#what-it-is-for))
- GitHub is the first-class host, and publishing to it from the app, with several accounts, is planned. ([PROJECT.md, "Direction"](../PROJECT.md#direction-a-desktop-app))

**How things work today**
- Agents commit without asking, and the person reverses what they disagree with. Review happens after the commit. ([.hemvist/AGENTS.md](../.hemvist/AGENTS.md))
- The app also commits on its own: notes, board changes, conversation transcripts and core updates. ([PROJECT.md](../PROJECT.md#direction-a-desktop-app), [.hemvist/AGENTS.md](../.hemvist/AGENTS.md))
- Before working on an item, an agent commits a **claim** that moves it to Now, so others can see it is taken. ([.hemvist/AGENTS.md](../.hemvist/AGENTS.md)) A claim reaches another person's copy only once it is shared.
- For this repository there is a narrower rule, the opposite way: work done in parallel sessions goes on branches, and the agent merges it to `main` itself once its tests pass; Rasmus reverses what he disagrees with afterwards. ([people/rasmus.md](../people/rasmus.md), `DECISIONS.md` 2026-12-18)
- Improvements to the core (the shared rules and scripts) are already sent as a branch for review, or a pull request on GitHub. The GitHub path ran once against a throwaway repository ([#24](24-run-contribute-py-s-fork-and-pull-request-path-aga.md)); GitLab and Forgejo upstreams get a merge or pull request through `glab` or `tea`. But when the person asks for a contribution, the agent is told to merge it itself. ([.hemvist/AGENTS.md](../.hemvist/AGENTS.md))
- The checks before a commit run on each person's computer, and only once enabled in that clone (copy). ([.hemvist/AGENTS.md](../.hemvist/AGENTS.md)) I found no checks that run on a server.
- This repo is a private repository on GitHub, all commits so far are Rasmus's, and its main branch is `main`.

## What we do not know yet

The documents do not say how review should work. These are the open questions.

**For Rasmus to decide**
- What needs approval: everything, only material changes, or only certain files such as the core and `DECISIONS.md`.
- Who approves: any other person, a named holder of the subject, or a maintainer. [people/rasmus.md](../people/rasmus.md) records what Rasmus decides; no other profile exists. Whether an agent's review can ever count is also open.
- What may still go straight to the main branch, such as claims, notes and transcripts.
- Whether this is a rule every project carries, an optional module (an add-on a project adopts), or each project's own choice. Solo projects should presumably stay as they are (my guess).
- Whether review requires GitHub, or must also work with plain git, given the project's "no lock-in" aim.
- Whether this is designed together with the Later item on [parallel agents](20-parallel-agents-in-one-project-each-in-its-own-wor.md), which also needs branches and a review step.

**To find out (by an agent)**
- What GitHub can enforce (protected branches, required approvals, a `CODEOWNERS` file naming who reviews which files), and on which account plans for private repositories. I have not checked this.
- What the app does when the main branch refuses its automatic commits. I saw no code that pushes or pulls a project's own history, but I only searched for it.
- How often shared files such as `PLAN.md`, `DECISIONS.md` and `DONE.md` would conflict between branches.

**Not addressed anywhere**
- How people's copies are kept in step, and who does the pushing and pulling. The rules leave external communication to people, and do not say whether pushing or opening a pull request counts.
- How the app would show a proposed change, its comments and its approval.

**My guesses**
- Claims will be the hardest part: one left on a branch is invisible to others until merged.
- Following git's usual practice for material changes, while small shared records go straight in, is a likely shape. Nobody has proposed or decided this.

## What could come first once it is picked up

1. Name a real case: which project, who the second person is, and what they should not be able to change unreviewed. The documents name none.
2. Try it by hand with two copies of a throwaway project: claim, branch, pull request, merge. Note what breaks on the board, in the app's commits and in transcripts. The [GitHub test under Next](24-run-contribute-py-s-fork-and-pull-request-path-aga.md) sets up two accounts that could be reused.
3. Rasmus decides what needs approval and by whom, from options and costs brought by the agent. Then write the full plan.
