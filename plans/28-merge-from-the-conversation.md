# Merge from the conversation

## What this is about

Finished work could only be merged from the Work board's Review column. Rasmus asked for a **Merge** button in the conversation view too.

## What will change

A bar above the message box when the conversation's item has work waiting: the number of commits, **Show diff** and **Merge**, on the same terms as the card's button (not with uncommitted changes or mid-turn). The diff and Merge actions of `ReviewLane` become one component used by both.

## How it is checked

`npm test` and `npm run typecheck` in `app/`; Rasmus tries it after restarting Hemvist.

## Needs deciding

Nothing.

## Outcome

Done as planned: `CopyActions` (`Overview.tsx`) serves the Review card and a `ReadyToMerge` bar in `Chat.tsx`. Typecheck and tests pass; the screens have not been looked at or clicked through.
