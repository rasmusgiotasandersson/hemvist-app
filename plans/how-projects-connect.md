# How projects connect

## What it is about

Which links between projects Hemvist knows about, and what each one does. Rasmus decides. Everything under **Proposal** is Claude's and not yet agreed.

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

## What would be built

1. **Declare the link.** A `links.toml` file in the reading project's root: for each project read, its name, its git address once it has one, and why. No folder paths, which differ between computers. A rule in the kit: read a linked project when a question needs it, never load it at the start, never write to it.
2. **Show it in the app.** The overview lists the linked projects and opens them. The app finds each on this computer among the projects it already knows.
3. **Summarise across them.** For a managing project: what is in Now and what waits on a person in each project it reads.

The private organisation project behind Hemvist is the first user. It states the link in a line of prose for now, which shows what step 1 has to replace.

## How it is checked

An agent in the reading project answers a question that only the linked project's documents can answer, and writes nothing there.

## Needs deciding

- Two links and no organisation concept, or more.
- Whether step 1 is worth building now, or the line of prose is enough until the app should show the link.

## Not yet tested

Whether Claude Code asks for permission to read a folder beside the project's own, and whether it can be blocked from doing so. The proposal does not promise that it can.
