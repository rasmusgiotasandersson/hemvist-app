# A gentle way into a new project

## Context

Rasmus's feedback (2026-12-15): a new project opens on text that tells the reader to interview the people starting it. It is written to the agent, but the person is the one reading it. On the first version of this plan, Rasmus asked for a get-started wizard (a short series of screens, shown before the whole interface) rather than a goal stated in a markdown file, followed by a tour of the interface for someone new to Hemvist.

The aim: a person who starts a new project is led to a first conversation about their project, and only then meets the full interface.

A project is something people and agents build together, one or several of each. It is about something and may have goals. The screens and the first conversation speak of it that way, as shared work, rather than as a tool that helps one person with a task.

## The wizard (mock-up)

**The home screen** stays the normal starting screen, also on a fresh installation. When it lists no projects, **New project** sits large in the middle of the empty list, one of only a few controls there and impossible to miss:

```
   Hemvist                                                   ⚙

                        No projects yet.
                   [    + New project    ]
             Find or add one that is already on this computer
```

The wizard begins when you press **New project**. It takes the whole window: no sidebar, files or cards.

**1. Start.** This replaces today's New project dialog.

```
            New project
  Projects that people and AI agents build together.
  They stay on your computer as plain text files that are yours,
  so you can use any agent, and change whenever you like.

  Name your project        [ Seating Planner                 ]
  Where should it live?    [ ~/                    ] [Choose…]
  ▸ Advanced (the upstream: the project it takes its way of working from)

             [ Get started ]     Cancel
```

If git, `uv` (which runs the kit's scripts) or an agent is missing, this screen says which and where to get it.

**2. The first conversation.** The agent speaks first, with a greeting and one question.

```
  Seating Planner                                    Skip for now
  ─────────────────────────────────────────────────────────────
   Hi! I'll be working on this with you. What is the project about?

   [ Write here…                                        ] [Send]
```

The conversation goes on from the answer: what the project is about, any goals it has, who else is on it and who decides what, what is settled and what is open.

When the agent has written up what you agreed on, a **Continue** button appears under the conversation. Nothing moves until you press it.

**3. Have you used Hemvist before?** Asked only when the app cannot tell: **Yes** or **Show me around**.

It can tell, and skips the question, when your settings file (`~/.config/hemvist/person.md`, outside every project) says you have answered or seen the tour, or when another listed project holds a conversation with your name on it.

**4. The tour.** Now the full interface appears, with four short bubbles pointing at it, one at a time (Next, Skip): the overview and its ask box; **Work**, the plan board; **Conversations** and **Decisions**; your files and ⌘K (jump to anything). **Show me around** stays in the ⌘K list to replay it.

A new project opened any other way, such as one made with `new_project.py`, starts at step 2. **Skip for now** shows the normal interface, with a **Finish setting up** button on the overview.

## What I will change

**The kit (`.hemvist/`, the files every project carries; its own commit)**
- The starter `PROJECT.md` becomes a title and an empty "What this repo is" heading. No instructions and no welcome text.
- The interview instructions move to a new `interview.md`, which only agents read. They are reworded to match: the agent joins as a co-worker, asks what the project is about and whether it has goals (without assuming it does), and who else, people or agents, takes part. One rule in the kit's `AGENTS.md` sends an agent there while that heading is empty (or the older "First task" section is still present). An agent started outside the app therefore still runs the interview.
- The starter `PLAN.md` loses its "Interview the people" card, and `update.py` loses the function that only filtered it (`drop_first_task`). The closing messages of `bootstrap.py` and `new_project.py` say to start your agent and say hello.

**The app**
- The home screen's empty state, with the large **New project** button (`renderer/home/main.tsx`).
- A new `Wizard.tsx` for the screens. Step 1 takes over from the New project dialog, reusing its creation code (`create.ts`), and step 2 the existing conversation view (`Thread` in `Chat.tsx`).
- `projects.ts` reports a project as new from the empty heading. `chat.ts` gets `startInterview()`, which starts the "Getting started" conversation or reopens it, so closing the app midway loses nothing. No plan pages are written in the background while a project is new.
- `person.ts` records that the tour was answered or seen.
- The tour, in a commit of its own, so it can be reverted alone.
- `app/WORKSPACE.md`, `app/README.md`, `README.md`, and `DECISIONS.md` (the wizard, as your call).

## How I will check it

- Tests: which projects count as new; the interview starts once and reopens; no background pages while new; when the "used before" question is skipped. Then `npm test`, `npm run typecheck`, `test_flow.py` and the kit's quick tests.
- Run the app with empty test data, so it behaves as a fresh installation, and go from the empty home screen through every step in light and dark. I show you screenshots of each screen for feedback.
- Outside the app: in another new project, say "hi" to `claude` and check that it begins the interview. This and the walk-through spend a few tokens on Sonnet.

## Decided in feedback

- The wizard begins when starting a new project; a fresh installation opens on the normal home screen.
- Pressing **Get started** is the go-ahead: the agent asks its first question with no further click, which spends a few tokens of your agent subscription.

## Outcome

Built as planned, on the branch `new-project-wizard`, then rebased onto `master`.

- The kit: the starter `PROJECT.md` is a title and an empty heading, the interview is in `.hemvist/interview.md`, the starter plan has no interview card (commits 3f1e6be, 8f800a7, 2a128ff).
- The app: the full-window **New project** screen, the empty home screen, the first conversation, **Skip for now** and **Finish setting up** (21f44a2); the "used Hemvist before?" question and the tour, revertible alone (b5d3768).

Checked by the app's tests and type check, and by walking through the running app on empty test data with Claude on Sonnet, then by greeting `claude` in a project made with `new_project.py`, which asked what the project was about.

What turned out differently: the first conversation hides the agent and model pickers. The interview instructions now give the line format for plan cards, because the agent's first cards did not show who holds them on the board.

Noticed along the way, and left as it was:

- The write-up in the first conversation shows file changes as diffs, as the kit's rules ask, which is a lot for someone new.
- Three kit update tests in `kitupdate.test.ts` fail on this computer on `master` too: their throwaway projects have no `.gitignore`, so Python's cache folder counts as an uncommitted change. They pass with `PYTHONDONTWRITEBYTECODE=1`.
- `test_flow.py` passes only when run from a branch named `master`.
