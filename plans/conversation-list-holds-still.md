# Conversation list holds still while agents work

With several agents working, the Conversations list re-sorts on every agent event (newest activity first), so the rows swap places and the highlight jumps with them. Asked for by Rasmus on 2026-12-16.

## What changes

- The list is ordered by when the person last wrote in each conversation (its start, if they haven't), so only their own actions move a row. Selection changes only when they pick.
- A conversation whose agent is working shows a small spinner; one waiting for the person shows a still dot.

## How it is checked

A test with two agents working at once: the order and the selection stay put. The list is rendered and looked at.

## Outcome

Done as planned. The selection itself was already kept by conversation; what moved was the list, re-sorted on every agent event, so the highlighted row jumped with it. The order is now set in the chat's state (`app/src/main/chat.ts`), with a test of two agents at once; the spinner and dot are in the workspace stylesheet, looked at in a rendering of the list but not in the running app with live agents. Three kit-update tests in `app/src/main/kitupdate.test.ts` fail, on the commit before this work too.
