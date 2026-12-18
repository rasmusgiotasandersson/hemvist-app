# First look: classify work by reach

This is a first look at an item that is waiting on Rasmus. It is not a plan to carry out.

## What this is

Work done in one project is sometimes useful to others. The idea is to decide, for each piece of work, how far it should travel:

- **Reach** (what the work is): only this project's, a **module**, or part of the **core**. The core is the `.hemvist/` folder of shared rules and scripts that every project carries a copy of. A module is an optional set of working instructions that a project chooses to use.
- **Audience** (who gets it): private, an organisation, or the public. A **promotion chain** is the order of places a piece of work can be passed on to, for example from a project to its organisation and then to the public.
- **Module library**: an open collection where modules can be published and picked up. It does not exist yet.

Rasmus decides the names and the chain. The agent brings the options.

## What we know

**The request**

- Rasmus raised it: classify work as project-specific, module or general, with the names open to change. A project inside a proprietary organisation may publish to the organisation's library or its own copy of Hemvist without reaching outside users. (conversation of 2026-12-14 (`transcripts/conversations/2026-12-14-hemvist-ux-feedback.md`, not committed in this repo))
- It is on the plan under Waiting on. ([PLAN.md](../PLAN.md), commit `8c88a61`)

**Proposed by an agent in that conversation, not decided**

- Call the labels `project`, `module` and `core`.
- Add a `Scope:` line to each plan file, proposed by the agent and confirmed by the person when the work is claimed. When the work is done, anything that is not `project` is sent on.
- Make audience a property of the destination, not a label on the work. Each project sends to its nearest **upstream** (the project it takes its core from), which decides whether to pass it further.
- Treat the module library as more upstreams, so it follows the model for how projects connect.

**What exists today**

- Modules live in `.hemvist/modules/<name>/`, and a project adopts one with a line in its root `AGENTS.md`. This repo has one, `design`. ([.hemvist/AGENTS.md](../.hemvist/AGENTS.md), [design.md](../.hemvist/modules/design/design.md))
- The intention is that modules are picked at project creation or later, and update and contribute like the rest of the core. ([PROJECT.md](../PROJECT.md), "Optional modules on top of the baseline") I found no module picker in the app's code.
- A project records one upstream for its whole core, modules included. ([PROJECT.md](../PROJECT.md), "How a project relates to its upstream")
- `contribute.py` sends every new commit that changed `.hemvist/` to that upstream. It does not tell a module from the rest of the core, and has no way to hold one back. ([contribute.py](../.hemvist/contribute.py))
- The commit hook keeps `.hemvist/` changes and project files in separate commits. It does not separate modules from the rest of the core. ([.hemvist/AGENTS.md](../.hemvist/AGENTS.md))
- The privacy rule today is that only form travels: nothing naming a project's domain, documents or people goes into the core. ([.hemvist/AGENTS.md](../.hemvist/AGENTS.md))
- When a person asks for a general change to be contributed, the agent also merges it into the upstream. No review step by the upstream is described. ([.hemvist/AGENTS.md](../.hemvist/AGENTS.md))
- One module exists outside this repo: `outreach.md`, in the `.hemvist/modules/` folder of Rasmus's `another project` project. (seen on this computer, 2026-12-14) It is a ready test case.

**Related items**

- How projects connect was decided on 2026-12-16: two links, upstream and reads, with an organisation as a project that reads the others. ([how-projects-connect.md](13-how-projects-connect.md), [DECISIONS.md](../DECISIONS.md))
- Review when several people work on a project is under Later. ([PLAN.md](../PLAN.md))

The project's documents are silent on reach, audience, a promotion chain and a module library. [DECISIONS.md](../DECISIONS.md) records no call on any of them.

## What we do not know yet

**For Rasmus to decide**

- The names: `project` / `module` / `core`, or others. Rasmus later asked what "kit" meant, which is why the core was renamed; the labels here predate that. (same conversation (`transcripts/conversations/2026-12-14-hemvist-ux-feedback.md`, not committed in this repo))
- The chain: whether it is private, organisation, public, and whether work may skip a step.
- Who says yes at each step, and whether anything is ever sent on without a person saying so.
- When the classification is made: when work is claimed, when it is done, or both.

**To be found out (the agent can bring options)**

- Whether a module library is a folder in an upstream, a repository of its own, or a list pointing at many repositories.
- How a project takes a module from somewhere other than its core's upstream.
- How a module or change is kept private when it sits in `.hemvist/`, given what `contribute.py` sends today.
- How it is checked that nothing private travels. The agent's earlier idea was a scan for names.
- What licence and quality bar a public library would need. Nothing I read covers this.

**My guesses, not checked**

- Reach and the `Scope:` line could be settled now. The library and multiple sources depend on a project needing one, not on how projects connect, which is decided.
- "Organisation" can wait until a real one uses Hemvist. A private and a public destination may be enough at first.

## What could come first

1. Rasmus picks the names. The agent brings two or three sets, each with a one-line meaning.
2. The agent brings options for the chain, worked through on real cases: `design`, `outreach`, and one organisation-only case.
4. Only then write the rule: likely a short addition to the core's rules and a line in each plan file.

## Outcome

Decided 2026-12-18 by Rasmus, on the agent's options and recommendation (see [DECISIONS.md](../DECISIONS.md)):

- **Names:** `project`, `module`, `core`.
- **Chain:** audience is a property of the destination, not a label. A project sends `module` and `core` work to its nearest upstream, which decides whether to pass it on. Private and public come first; an organisation is an upstream in the middle once a real one uses Hemvist.
- **Who says yes:** a person approves every send-on to a wider audience.
- **When:** the agent proposes `Scope:` when it writes the plan, the person confirms it at the go-ahead, and the agent checks the diff against it when the item is done, raising a mismatch before finishing.

Written as a rule in [.hemvist/AGENTS.md](../.hemvist/AGENTS.md) and in the plan brief (`.hemvist/briefs/plan-item.md`), so the agent writes the line into new plans. Commit `58981e8`. Nothing enforces the line yet: it is a rule for agents, and plans written before it have none.

What is left open moved to Later in [PLAN.md](../PLAN.md): the module library, taking a module from another source, telling modules from core in `contribute.py`, and a check that nothing private travels.
