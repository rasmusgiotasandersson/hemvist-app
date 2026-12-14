# Decide whether projects open in the same window or new ones

## What this is about

PROJECT.md ("A project window is its workspace") says one project at a time is the usual case and leaves open whether opening a project reuses the current window or makes a new one. This item settles that with Rasmus, then records the answer in PROJECT.md and `DECISIONS.md`. It is a decision, not a build: the agent brings the options and a recommendation, Rasmus judges.

## What the app does today

Read in `app/src/main/hemvist.ts` (`openProject`, `openHome`): the home view is a window of its own, and opening a project makes a new window for it, one window per project. Opening a project that is already open brings its existing window forward. Closing a window ends that project's conversation agents (`chats.get(dir)?.close()`). Deliverables are separate processes with their own windows, unaffected by this choice.

## Options

1. **One window per project (today's behaviour).** Each project gets its own window; reopening focuses it.
   - Gives: matches the VS Code habit of a window per folder; ⌘-tab and the OS window switcher move between projects; two projects can sit side by side on screen; closing a window closes only that project; per-window state (open file, sidebar, conversation on screen) needs no switching logic.
   - Costs: window clutter when working across several projects; the home window has to be found again to open another project; each window holds its own renderer memory.
2. **One window that switches project.** Opening a project replaces what the window shows (home → project → another project), with a way back to home.
   - Gives: one place, little clutter, no hunting for windows.
   - Costs: switching away hides a project that may have agents running (conversations run in the background, so the person needs a visible cue); per-project state must be saved and restored; no side-by-side; the window-keyed security (image scheme and the main process acting only on the window's own project) becomes switchable state, which is more to get right.
3. **Per-project windows by default, with an opt-in to open in the current window** (for example a modifier key or a menu item "Open in this window"). Gives both, costs the second code path of option 2 anyway.

## Recommendation

Keep option 1. It is already built and working, it fits how Hemvist describes itself (a project window is its workspace, like an editor window per folder), and the stated usual case is one project at a time, so clutter is the rare case while hidden background agents in option 2 are a real cost. Revisit option 3 only if Rasmus finds himself juggling several projects and the window count annoys him. Concern worth one line: the home window and project windows are separate, so after opening a project the home window stays behind; that is acceptable and can be adjusted without changing the decision.

## What will change once decided

- `PROJECT.md`, "A project window is its workspace": replace "whether projects open in the same window or new ones is still open" with the decision and its reason, positively stated. Run `uv run .hemvist/scripts/sync_agent_context.py` so the preload in `AGENTS.md` follows.
- `DECISIONS.md`: one entry (date, who decided, what, why, where it lives).
- `PLAN.md` / `DONE.md`: the item moves to the top of `DONE.md`; this plan file gets an **Outcome** section.
- No app code changes if option 1 is chosen. If option 2 or 3 is chosen, a build item goes onto the plan's Next list rather than being done here.

## How it is checked

Read the edited PROJECT.md paragraph against `hemvist.ts` so the stated behaviour matches the code; confirm the pre-commit hook passes and that `AGENTS.md`'s generated block is in sync.

## Decision

Rasmus's feedback on the first version of this plan was "1". I read it as choosing option 1, one window per project, and the plan below assumes that. If it meant something else, say so and the plan changes. With option 1 chosen, no app code changes, and the go-ahead on this plan carries out the recording steps below.

## Order of commits

1. Claim: item to Now in `PLAN.md` with this plan file, on its own.
2. The decision: `PROJECT.md` + synced `AGENTS.md` + `DECISIONS.md` + `DONE.md` move + Outcome in this file, in one commit.

## Outcome

Rasmus chose option 1, one window per project; no app code changed. `PROJECT.md` now states the behaviour and its reason in place of the open question, `AGENTS.md`'s preload was re-synced, the call is in `DECISIONS.md`, and the item moved to `DONE.md`. It turned out as planned. Option 3 (an opt-in to open in the current window) is left out; it can come back as its own item if the window count becomes a nuisance. Commits: claim 2d61f1d; the decision is the commit that adds this section.
