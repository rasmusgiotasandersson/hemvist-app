# First look: Hemvist on a phone

This is a first look, not a plan to carry out. The item is under **Later** in [PLAN.md](../PLAN.md), and nobody is working on it.

## What this is

Hemvist is a desktop app for projects that a person and AI agents work on together, kept as plain files in git. This item is about using Hemvist's own views from a phone. The laptop would stay the machine that holds the project and runs the agents, and would serve those views to the phone over a private connection between the person's own devices.

The hard part is security: the chat view drives an agent that can change files and run commands on the laptop, so whoever can reach it can do that too.

## What we know

- **Hemvist is laptop-first, and this waits.** Why: a phone version exposes an agent that can act on the laptop and needs real security work, while existing tools already cover working away from it. (Rasmus, on Claude's proposal, 2026-12-10: [DECISIONS.md](../DECISIONS.md), commit 5a32d2c.)
- **It needs sign-in, device pairing** (registering which phone may connect), **care over what is exposed, and a phone layout.** ([PROJECT.md, "On a phone"](../PROJECT.md#direction-a-desktop-app))
- **Away from the laptop today**, the person uses their agent's own phone app (for Claude Code, the Claude app's remote), and GitHub's app to read and edit the markdown once the project is on GitHub. (PROJECT.md, "On a phone")
- **This repo has no git remote**, so the GitHub app route does not cover it yet. (`git remote -v` on 2026-12-14 lists none.)
- **A chat conversation can already be handed to the phone.** **Continue on phone** reopens it in Claude Code with remote control on, and **Bring it back** reads what was said on the phone into the panel. ([app/src/main/phone.ts](../app/src/main/phone.ts), commit 93b0010; tried with a phone, commit 3d7a693)
- **That hand-off is limited.** It is offered for Claude conversations only, when they are idle and already have a saved session. The laptop has to stay awake with the window open, and the phone shows only what is said after the hand-off. It gives the conversation, not Hemvist's views. ([app/src/main/chat.ts](../app/src/main/chat.ts), PROJECT.md "On a phone")
- **The app has no server today.** Its pages talk to the app's main process from inside the app (Electron's inter-process messaging), and nothing outside can use it. ([app/WORKSPACE.md](../app/WORKSPACE.md), [app/src/preload/index.ts](../app/src/preload/index.ts)) So serving views to a phone means building a new way in.
- **The existing guards assume a local window.** The main process acts only on listed projects, only on the asking window's project, and refuses paths that lead outside it. Nothing there identifies who is asking. (app/WORKSPACE.md)

## What we do not know yet

The documents say nothing beyond the facts above about how a phone version would work. Rasmus decides where Hemvist is going ([people/rasmus.md](../people/rasmus.md)), so the choices below are his, on an agent's options and recommendation.

**To decide (Rasmus)**

- What is still missing on a phone with today's routes? No document names a task that they fail at.
- What the phone may do: only read (overview, plan, decisions, files), also edit the board and notes, or also talk to agents and approve their actions.
- Whether the other views matter there: deliverables, several projects, the home view.
- Whether it should work away from home or only on the same network.
- Whether relying on a third-party network service for the private connection is acceptable.
- Whether it is for his own use only, or for everyone who downloads Hemvist.

**To find out (an agent, once picked up)**

- Which kind of private connection fits, and what it asks the person to install and set up.
- How pairing, sign-in and removing a lost phone would work.
- Whether the current views can run in a phone browser, or what must be rebuilt.
- What happens when the laptop sleeps or is offline. The documents are silent beyond the hand-off needing it awake.
- Whether showing a Claude conversation in Hemvist's own phone page is within Anthropic's terms. PROJECT.md records a check for the desktop app (2026-12-10), not for this case.

**My guesses, not from the documents**

- A device-to-device private network (Tailscale is one example) would be a better start than opening the laptop to the internet.
- A read-only first version would remove much of the risk, though the project's files and transcripts would still need protecting.
- Much of the value may be in approving permission prompts and go-aheads from the phone, which is also the riskiest part.

## What could come first once it is picked up

1. Rasmus says what he cannot do from his phone today. If existing routes cover it, the item can be dropped.
2. An agent writes up the security options: who could get in, what they could then do, and what each protection costs, with a recommendation.
3. Rasmus chooses the scope of a first version and the kind of connection.
4. Only then a throwaway trial: one read-only view served to one phone, with no way to reach an agent.
