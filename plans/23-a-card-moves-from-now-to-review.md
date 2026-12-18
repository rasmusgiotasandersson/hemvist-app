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

## Outcome (2026-12-16)

Built as planned, in `app/src/renderer/workspace/Overview.tsx`: the board reads the working copies and the conversations together and shows each item's card in one column. A card in Review keeps its title and opens the item's page; a copy that no card stands for is listed there whatever its state. Dragging within a column that has a card in Review still writes the right place in `PLAN.md`.

The overview's Now list still shows the item until Merge, since it has no Review column. An agent working outside the app can only be judged by its copy, so between two of its commits its card shows in Review.

Checked with a test of the moving rule, `npm test`, `npm run typecheck`, and in the built app on a throwaway project with one finished copy.
