# A gentle way into a new project

## What it is about

Feedback from Rasmus, 2026-12-15: a new project opens on text that tells the reader to interview the people starting it. It is written to the agent, but the person is the one reading it, and it should be a far better experience than that.

The text is the starter `PROJECT.md` in `.hemvist/skeleton/`, and the overview shows a project's first paragraph from that file.

## What will change (a first sketch)

- The starter `PROJECT.md` says to a person what this page will become. The agent's interview instructions move to where only agents read them.
- The overview of a new project welcomes the person and offers one action that starts the conversation, with the agent asking the first question.
- It still works without the app: an agent started in the folder knows to run the interview.

## How it is checked

Create a project and open it: nothing on screen is addressed to the agent, and one click starts the interview. Then start an agent in another new project outside the app and see that it begins the interview.

## Needs deciding

- What the welcome says and offers, shown as a mock-up before it is built.
