# How projects connect

## What it is about

Which links between projects Hemvist knows about, and what each one does. Rasmus decided on 2026-12-16 to adopt the proposal below: two links and no organisation concept, with a line of prose for the reads link until the app should show it.

## Proposal

Two links, because only these two need the software to do something:

| Link | Meaning | State |
|---|---|---|
| **upstream** | "I take my way of working from you" | Built |
| **reads** | "My agent may use what you know" | By hand only |

- An organisation is not a separate concept. Shared rules travel by upstream, oversight is a project that reads the others, and membership and permissions stay with the git host.
- "Uses" (one project uses another's tool) is a sentence in the project's documents.
- A project may read another only if everyone who sees the reader may see what it reads.
- Moving anything to a wider audience takes a person's yes.

This departs from [PROJECT.md, "What it is for"](../PROJECT.md#what-it-is-for), which describes an organisation as a tree of projects. It gives up a built-in org chart and authority passed down it.

## Direction from above

Rasmus asked on 2026-12-15 whether information also has to travel against the reading direction, as instructions from an organisation to its projects would. Claude's proposed answer, using no third link:

- **Standing rules** travel by upstream.
- **Goals and priorities** are read by the project that needs them: it declares that it reads the organisation's project. The audience rule above still holds.
- **A specific request** arrives as a card on the receiving project's plan, put there by a person, or by an agent on that person's say-so, with write access to it. The card is the inbox; no messaging is built.

Only the upstream carries instructions agents follow. What is read from a linked project is information, so one project cannot steer another's agent without a person accepting it.

## What would be built

1. **Declare the link.** A `links.toml` file in the reading project's root: for each project read, its name, its git address once it has one, and why. No folder paths, which differ between computers. A rule in the kit: read a linked project when a question needs it, never load it at the start, never write to it.
2. **Show it in the app.** The overview lists the linked projects and opens them. The app finds each on this computer among the projects it already knows.
3. **Summarise across them.** For a managing project: what is in Now and what waits on a person in each project it reads.

The private organisation project behind Hemvist is the first user. It states the link in a line of prose for now, which shows what step 1 has to replace.

## How it is checked

An agent in the reading project answers a question that only the linked project's documents can answer, and writes nothing there.

## Not yet tested

Whether Claude Code asks for permission to read a folder beside the project's own, and whether it can be blocked from doing so. The proposal does not promise that it can.

## Outcome

Done on 2026-12-16. Rasmus agreed to two links (upstream, reads), no separate organisation concept, and no `links.toml` yet: the reading project states the link in prose until the app should show it. `PROJECT.md` now says this in place of the tree-of-projects description, which this departs from; the call is in `DECISIONS.md`. The "Linked projects" item under Later is dropped, since a second project that reads the wider one is the reads link. Step 1 to 3 under "What would be built" stay unbuilt and wait for a project that needs them.
