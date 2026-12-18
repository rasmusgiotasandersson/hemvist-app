# First look: Hemvist on a phone

This is a first look, not a plan to carry out. The item is under **Later** in [PLAN.md](../PLAN.md), and nobody is working on it.

## What this is

Hemvist is a desktop app for projects that a person and AI agents work on together, kept as plain files in git. This item is about using Hemvist's own views (overview, board, decisions, conversations, files) from a phone. The laptop would still hold the project and run the agents, and would serve those views to the phone over a private connection between the person's own devices.

The hard part is security. A conversation drives an agent that can change files and run commands on the laptop, so whoever gets in through the phone route could do that too.

## What we know

**The decision**

- **Hemvist is laptop-first, and a phone version waits.** It would expose an agent that can act on the laptop and needs real security work, while existing tools already cover working away from it. (Rasmus, on Claude's proposal, 2026-12-10: [DECISIONS.md](../DECISIONS.md), commit ce5190e)
- **A phone version needs** proper sign-in, device pairing (registering which phone may connect), care over what is exposed, and a phone layout. ([PROJECT.md, "On a phone"](../PROJECT.md#direction-a-desktop-app))

**What works from a phone today**

- **The agent's own phone app** (for Claude Code, the Claude app's remote), and GitHub's app to read and edit the markdown once a project is on GitHub. (PROJECT.md, "On a phone")
- **This repository has no git remote on this laptop**, so the GitHub app route does not cover this copy. (`git remote -v`, 2026-12-18)
- **Continue on phone** hands a conversation from the app to the Claude phone app, and **Bring it back** reads what was said there into the app. It was tried with a phone. (commits 6b6745a and 9756618; [phone.ts](../app/src/main/phone.ts))
- **The hand-off is limited.** It works for an idle Claude conversation that has a saved session. The laptop must stay awake with the window open, the phone shows only what follows, and it gives the conversation, not Hemvist's views. ([chat.ts](../app/src/main/chat.ts), PROJECT.md)
- **Rasmus has worked this way**: a check was made from his phone with a session on the laptop on 2026-12-15. ([plans/split-public-and-private.md](11-split-public-and-private.md))

**What the app would have to change**

- **The app has no server for its views.** Its pages talk to the app's main process inside the app, and nothing outside can use it. ([app/WORKSPACE.md](../app/WORKSPACE.md))
- **Today's guards are about which folder, not who is asking.** The main process acts only on listed projects and the asking window's project, and refuses paths that lead outside it. (app/WORKSPACE.md) That nothing checks identity is my reading of this.

## What we do not know yet

The documents say nothing about how a phone version would work beyond the facts above.

**For Rasmus to decide** (Rasmus [decides where Hemvist is going](../people/rasmus.md), on an agent's options and recommendation)

- What can't be done from a phone today that should be? No document names such a task.
- What may the phone do: only read; also edit the board and notes; or also talk to agents, approve their actions, and merge finished work into the main branch?
- Which views matter there, including deliverables and several projects?
- Must it work away from home, or only on the same network?
- Is it acceptable to rely on a third-party network service for the connection?
- Is it for his own use, or for everyone who downloads Hemvist?

**For an agent to find out, once it is picked up**

- Which private connection fits, and what the person has to install and set up.
- How pairing, sign-in and shutting out a lost phone would work.
- Whether the current views can run in a phone browser, or what must be rebuilt.
- What happens when the laptop sleeps or is offline.
- Whether showing Claude conversations in Hemvist's own phone page is within Anthropic's terms. The check recorded in PROJECT.md (2026-12-10) was for the desktop app.

**My guesses, not from the documents**

- A device-to-device private network (Tailscale is one example) would be a better start than opening the laptop to the internet.
- A read-only first version would remove much of the risk, though files and transcripts would still need protecting.
- Much of the value may be in seeing the board and answering permission prompts and go-aheads, and the latter is also the riskiest part.

## What could come first once it is picked up

1. Rasmus says what he misses on his phone today. If the existing routes cover it, the item can be dropped.
2. An agent writes up the security options: who could get in, what they could then do, and what each protection costs, with a recommendation.
3. Rasmus chooses the scope of a first version and the kind of connection.
4. Only then a throwaway trial: one read-only view served to one phone, with no way to reach an agent.
