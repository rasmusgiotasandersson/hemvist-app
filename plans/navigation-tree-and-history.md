# Navigation: tree path and back/forward

Rasmus's feedback, 2026-12-14: following a link to a file leaves the file tree where it was, so you cannot tell where you are; and there is no way back after an accidental click.

- Opening any file, by link, jump or tree, expands its parent folders in the tree, selects its row and scrolls it into view.
- Back and forward buttons in the head, with ⌘[ and ⌘], walk one history of places: files and views (a plan item's page included).
- Checked with the app's tests and by running the app.

## Outcome

Opening a file (link, jump, tree or rename) now expands its parent folders and scrolls its row into view. ← and → buttons in the head, ⌘[ / ⌘] and the mouse's back and forward buttons walk one history of files, views and item pages (`app/src/renderer/workspace/workspace.ts`: `visit`, `step`, `revealInTree`). Typecheck and the 75 app tests pass; not yet looked at in the running app.
