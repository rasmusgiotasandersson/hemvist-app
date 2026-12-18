# Linked projects for a narrower group: a first look

## What this is

Sometimes material should be shared with only some of the people on a project. The idea is to put it in a second project with its own git repository (git is the version history a project is kept in) that only those people have. It is "linked" to the wider project: its agent can read the wider project, but the wider project's agent cannot read it.

This sits under **Later** in [PLAN.md](../PLAN.md). Nothing for it is built, and this page is not a plan to carry out.

## What we know

**Why it is needed**

- A project's context is shared by default: everyone involved gets all of it, conversation transcripts included. (Rasmus, 2026-12-14, [DECISIONS.md](../DECISIONS.md))
- Git gives access per repository, all or nothing. What has been committed and cloned cannot reliably be taken back. ([transparency-by-default.md](3-transparency-by-default.md))

**What has been decided**

- A narrower group gets a linked project of its own, rather than encrypted files or storage outside git. (Rasmus, 2026-12-14, [transparency-by-default.md](3-transparency-by-default.md), "Decided")
- Personal data of people outside the project, such as a customer on a recorded call, stays out of the wider project's repository, which gets a summary without it. (same date, [DECISIONS.md](../DECISIONS.md))
- The kit (the shared process rules every project carries) already tells agents to use a linked project for this. ([.hemvist/AGENTS.md](../.hemvist/AGENTS.md), commit `1e4e21f`) So the rule exists, but nothing helps anyone follow it.
- Where the linked project lives, beside the main one or inside it as a folder git ignores, is open and can wait until this is built. ([transparency-by-default.md](3-transparency-by-default.md), "Needs deciding")

**What the code does today**

- The app looks for projects under the home folder but does not search inside a project's own folders. A linked project nested inside another would not be found that way. (`discover` in [projects.ts](../app/src/main/projects.ts))
- An agent is started in its project's folder. I saw nothing in that start-up that limits which other folders it may read. ([agents.ts](../app/src/main/agents.ts); I only searched it, not read all of it)

**The wider picture**

- The stated direction is that organisations are trees of projects, each with its own people, agents and read and write permissions. ([PROJECT.md, "What it is for"](../PROJECT.md#what-it-is-for))
- In a conversation on 2026-12-14, Rasmus said the way projects connect still feels vague, and that a tree may not fit: there may be several kinds of link. ([transcript](../transcripts/conversations/2026-12-14-hemvist-ux-feedback.md))
- In the same conversation an agent proposed four kinds of link, one of them "reads" (one-way access to context, which covers this item), and putting linked projects beside each other. No decision on it is recorded, and the `plans/project-graph.md` page it offered does not exist.

## What we do not know yet

The project's documents are silent on all of the questions below, apart from where the linked project lives, which they name as open.

**For Rasmus to decide**

- **Beside or inside.** Beside is two ordinary folders. Inside gives one place to open, but the app would have to learn to find it.
- **On its own or part of a project graph.** Should this be designed alone, or wait for a model of how projects connect in general?
- **How strict "cannot read" has to be.** Keeping the narrower material from *people* without access is done by git hosting. Keeping it from the wider project's *agent*, on the computer of someone who has both, is a separate and harder promise.
- **Whether the wider project may know the link exists.** A line naming the narrower project, in the wider repository, is visible to everyone there.

**To find out**

- What each agent can actually read outside its folder, in each permission mode, and whether it can be blocked. This has not been tried.
- If nested: whether Claude Code loads instruction files (`CLAUDE.md`) across the two folders. My understanding is that it loads them from parent folders, and from subfolders when it reads files there, but I have not checked it here.

**Not addressed anywhere**

- How a link is recorded, and how it is created: by the app, or by hand.
- Who grants and removes access to the second repository.
- Whether the narrower project has its own plan, decisions and conversations. I would expect so, as any project does.
- How something moves from the narrower project to the wider one, and who approves it.
- What happens when a wider document wants to link to something only some readers have.

**My guesses**

- Guess: beside is the better choice. It needs no special folder handling and makes an accidental read or commit less likely.
- Guess: the link is best declared in the narrower project only, so the wider one reveals nothing.
- Guess: the app cannot fully promise that a wider agent never reads a narrower folder on the same computer. It may only be able to make it unlikely, and should say so.

## What could come first once it is picked up

1. Wait for a real case: who the narrower group is and what they need to keep from whom. The documents name none.
2. Test what an agent in one project can read of another, both beside and nested, since the answer may settle the choice.
3. Rasmus decides beside or inside, and alone or as part of a project graph, with options and costs brought by the agent.
4. Build the smallest version: create a second project, record the link, and let its agent read the wider one.
