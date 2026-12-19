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

## Outcome

Done 2026-12-19. Core (commit `99088f0`): `plan.py page` commits nothing when the item's line already links another existing page and answers `{committed: false, reason, page}`; `plan.py add --file` adds an item already claimed and linked in one commit; the rules (`.hemvist/AGENTS.md`) and the contract say so, with tests. App: a card first seen after the app's first look waits a minute before its background page is started (`cardSeen`, `Chat.CLAIM_GRACE_MS`), and `writePlan` skips a page when the item's line already links another existing one (`otherPage`); `chat.test.ts` covers both.

Differed from the plan: the app's recheck is a grace period plus a check before writing, not a check before committing, since the core's guard now refuses the commit. A conversation already started for a card claimed meanwhile still runs its turn, and its tokens are spent; the grace period and `add --file` make that rare, and stopping it is left until it is seen to happen. The fix reaches a running app only when it is rebuilt from this commit and restarted; until then the old build still writes stray pages (Rasmus closed it at 15:25 on 2026-12-19). The stray pages of #43 and #45 were removed by hand.
