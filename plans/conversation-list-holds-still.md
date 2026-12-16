# Conversation list holds still while agents work

With several agents working, the Conversations list re-sorts on every agent event (newest activity first), so the rows swap places and the highlight jumps with them. Asked for by Rasmus on 2026-12-16.

## What changes

- The list is ordered by when the person last wrote in each conversation (its start, if they haven't), so only their own actions move a row. Selection changes only when they pick.
- A conversation whose agent is working shows a small spinner; one waiting for the person shows a still dot.

## How it is checked

A test with two agents working at once: the order and the selection stay put. The list is rendered and looked at.
