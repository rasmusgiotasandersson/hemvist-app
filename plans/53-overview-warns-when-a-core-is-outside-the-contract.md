# The overview warns when a project's core is outside the contract

Scope: project

## What it is about

The app declares which contract numbers of Hemvist core it works with (`SUPPORTED_CONTRACT` in `app/src/main/corescript.ts`, the contract in [#43](43-the-contract-between-core-and-the-app.md): The contract between core and the app). `coreContract()` reads a project's number but nothing shows it. A project whose core is older than the contract, or newer than the app understands, should say so on its overview, in the Hemvist core card.

## What will change

`project:core` returns the contract state beside the update status; the Hemvist core card shows one line when the number is outside the supported range: an older core (no contract, or a lower number) is told to update, a newer one that this version of the app does not support yet. A test covers the three cases.

## How it is checked

`npm test` and `npm run typecheck` in `app/`; the card is described in `app/WORKSPACE.md`.

## Outcome

Done 2026-12-20. `project:core` now returns `coreContract()` beside the update status and the core card on the overview shows one line when the number is unsupported (older or newer); `app/WORKSPACE.md` describes it. `coreContract` itself was already tested for the three cases, so no new test; typecheck clean, 104 of 104 tests pass. Not seen on screen, since the app is not to be launched until Rasmus asks. Worked in the shared folder, not a working copy, as no other session was at work.
