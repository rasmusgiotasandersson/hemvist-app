# Background plan pages skip a card that already has a page

Scope: core (the guard in `plan.py page`, with `plan.py add --file`) and project (the app's rechecks); the core part is committed on its own, as `.hemvist/` commits are

## What it is about

The app writes a plan page ahead for every card on the board that has none. An agent that adds a card and claims it as two steps leaves a gap in which the card has no page, and the app writes its own page there: on 2026-12-19 it did so for [#42](42-rewrite-the-history-before-publishing.md) and [#43](43-the-contract-between-core-and-the-app.md), spent tokens, and committed a duplicate page. Rasmus asked for it to be fixed.

## What will change

1. **Core guard.** `plan.py page --item X --file F`: when X's line already links an existing plan file other than F, commit nothing and answer `{"committed": false, "reason": "the item already has a page: <path>"}`. Contract text and test follow.
2. **Core: `plan.py add --file F`.** Adds the item already claimed and linked in Now, in one commit, so an agent has no gap. An addition to the contract; number stays 1.
3. **App rechecks.** Before starting the background agent for a card, and before committing what it wrote, re-read the plan line; if it now links a page, skip, and delete the uncommitted file the agent wrote.

## How it is checked

Core tests for 1 and 2; an app test where a card is claimed with a page while its background page is being written and only the claimed page is committed; `test_contract.py`, the quick tests and `npm test`.
