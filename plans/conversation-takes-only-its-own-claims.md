# A conversation takes only its own claims and commits

A conversation with a running agent took up a plan item that another session had claimed, and showed "From the plan" for unrelated work. The app looked at every commit in the project since the conversation's last message, whoever made it. Rasmus reported it on 2026-12-16.

## What changes

- The app can tell which commits a conversation's own agent made, and only those become its claim or its commit entries.
- The wrong link is removed from the conversation that reported it.

## How it is checked

A test with two conversations: one claims an item while the other sits idle, and only the claiming one takes it, with only its own commits listed.
