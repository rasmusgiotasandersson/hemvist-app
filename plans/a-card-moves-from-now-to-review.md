# A card moves from Now to Review

## What this is

The board's Review column lists finished working copies (second folders of the project, each on its own branch) but leaves the item's card in Now too, so one piece of work shows in two places and looks unfinished. In kanban a card moves. Rasmus raised it on 2026-12-16.

## What will change

- While the agent works, or its copy has uncommitted changes or no commits yet, the card is in **Now** only.
- Once the agent's turn has ended with everything committed, the card is in **Review** only, with **Show diff** and **Merge**.
- Feedback that sets the agent working again moves it back to Now. After Merge it is in Done.

The board works the column out from the copy and the conversation; `PLAN.md` keeps its four sections, and the item stays under Now there until Merge.

## How it will be checked

Tests on the page with a copy in each state, `npm test`, `npm run typecheck`, and a look at the built app.
