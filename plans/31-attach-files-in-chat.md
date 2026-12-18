# Attach files in the chat

## What this is about

A conversation takes only text. Rasmus asked for attaching files the way the Claude and ChatGPT apps do.

## What will change

A paperclip button, drag-and-drop onto the conversation and pasting a screenshot add files, shown as removable chips above the message box and kept on the message once sent. The app saves a copy of each in the project's `attachments/` folder, which git ignores, and tells the agent where to read it, so it works the same way for every agent. The transcript names the files. The originals stay out of git, as the kit's rule on source material says.

## How it is checked

Tests in `app/`, `npm run typecheck`, and a look at the rendered chips; Rasmus tries it after restarting Hemvist.

## Needs deciding

Nothing. Attaching from the overview's ask box is left out.

## Outcome

Done in commit `b94fa05`: a paperclip, drag-and-drop and paste add files to a message; copies go in the project's `attachments/` (kept out of git) and the agent is told where they are. Rebased over the queued-messages work: text typed while the agent works is queued, but files are not, and wait for the turn to end.
