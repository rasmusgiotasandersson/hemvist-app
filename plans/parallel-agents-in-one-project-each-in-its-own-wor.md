# Parallel agents, each in its own working copy (first look)

## What this is

Hemvist can already run several agent conversations at once in one project, but their agents all work in the same folder, so they can get in each other's way. This item is about giving an agent its own **working copy** when its work might collide with another's: a second folder of the same project with its own **branch** (its own line of commits), which git calls a *worktree*. The finished work is then **merged** (combined) back into the main line.

## What we know

**The intent**
- "Agents in parallel share the project's folder; for work that might collide, one can be given its own working copy on a branch." This sentence is the whole design so far. ([PROJECT.md, "Chat design"](../PROJECT.md#direction-a-desktop-app), added in commit ad59736, 2026-12-11)
- Any number of conversations run at once, and the person, not the app, decides how much runs in parallel. ([DECISIONS.md](../DECISIONS.md), 2026-12-11, Rasmus on Claude's proposal) That entry does not mention working copies.
- Rasmus wants one coordinating conversation per project: parallel work starts from it, each piece on its own branch, is merged back through it, and reaches `master` only after Rasmus has looked at it. ([people/rasmus.md](../people/rasmus.md))
- The item is under Later, so it has no order or holder. ([PLAN.md](../PLAN.md))

**What exists today**
- Sessions sharing a folder are told to commit only the files they changed, since others may have uncommitted edits there. ([.hemvist/AGENTS.md](../.hemvist/AGENTS.md)) This is a rule agents follow; it does not separate their files.
- I found nothing in the app's code (`app/src/`) that creates a working copy for a conversation, and [app/WORKSPACE.md](../app/WORKSPACE.md) does not describe one.
- When a turn ends, the app lists in the conversation every commit made in the folder since the turn began. (`commitsSince` in `app/src/main/chat.ts`) From reading the code, another agent's commits made meanwhile would be listed too.
- The app spots a **claim** (the commit that marks a plan item as taken) in the same way, by looking at what appeared in the folder. (`claimIn`, same file) From reading the code, a conversation without an item could pick up another agent's claim. Neither effect has been tried.
- The app's import of Claude app sessions reads the saved sessions for the project's own folder path. (`app/src/main/claudeapp.ts`) A session run in a working copy has a different path, so it would likely not be imported.
- Working copies are already in use around the project: one made under `.claude/worktrees/` is on this computer now (kept out of git by `.git/info/exclude`), and `.hemvist/contribute.py` and `migrate_kit.py` make temporary ones for their own jobs.

## What we do not know yet

The documents are silent on all of these.

**For Rasmus to decide**
- Who decides that work "might collide": the person, the coordinating conversation, or the app.
- Whether working copies are the exception, as PROJECT.md says, or the normal way for parallel work. The profile says each parallel piece gets its own branch, which may go further than PROJECT.md.
- What review before merging looks like in the app: a diff and a button, or a request in the coordinating conversation.
- Whether this stays separate from the Later item on review when several people work on a project (branches and pull requests, which are requests to have a branch reviewed and merged).

**To be found out (by an agent, once picked up)**
- How the board and conversation list behave when a branch has its own copy of `PLAN.md`, `DONE.md`, plan files and transcripts. My guess: a claim made on a branch would not show on the board until merged, which defeats the point of claiming.
- How often merges would conflict, especially in shared files such as `PLAN.md`, `DECISIONS.md` and `PROJECT.md`. My guess: often enough to matter.
- What a fresh working copy lacks. Files git ignores, such as `app/node_modules/` (the app's installed libraries), are not carried over, so tests may need setup first.
- Whether Claude Code and agents connected through ACP (Agent Client Protocol, the app's common interface to agents) work in such a folder without new trust or permission prompts.
- Where working copies live, and when they are removed, including ones with unmerged work.

## What could come first

These are suggestions, not agreed steps.

1. Try two agents in the shared folder and see what goes wrong, including the two effects above. This shows whether working copies are needed, or whether fixing how commits and claims are attributed is enough for now.
2. Try one piece of work in a working copy by hand, from claim to merge, and note what breaks on the board, in transcripts and in setup.
3. Bring Rasmus the choices above with their costs and a recommendation, then write the full plan.

## Since this first look (2026-12-16)

Rasmus: agents should work in parallel on different things, without being in each other's way, and merge to `master` when done. Rasmus is unsure how much complicated logic or model judgement that takes. The item is now first in Next.

Claude's proposal, not yet agreed: every task session gets its own worktree; a script does the routine steps (commit the claim on `master`, create the worktree; at the end rebase onto `master`, test, move `master` forward), and the agent steps in only for conflicts and failing tests.

Tried by hand once, merging the get-started wizard: `DECISIONS.md` and `DONE.md` conflicted only because both sides added entries at the top, which git's `merge=union` setting could settle. A merge commit that mixes `.hemvist/` with project files is refused by the pre-commit hook, so the branch has to be rebased rather than merged.


## Outcome (2026-12-16)

Built the routine part as a kit script, [.hemvist/scripts/task.py](../.hemvist/scripts/task.py), tested by `test_task.py` (run by the commit hook):

- `start NAME` makes `.worktrees/NAME` on branch `task/NAME`, cut from the main branch (the folder is kept out of git through `.git/info/exclude`). The plan item is claimed on the main branch first, as the kit already says.
- `finish` rebases onto the main branch and runs the kit's quick tests, stopping only on a rebase conflict (exit 2, files named) or a failing test (exit 3); `finish --merge` then fast-forwards the main branch, so it stays a straight line and no merge commit can trip the hook. Merging is a separate flag because Rasmus decides what reaches `master`.
- `drop NAME` removes the copy and refuses unmerged work unless forced; `list` shows the copies.
- `.gitattributes` (in the skeleton and here) sets `merge=union` on `DECISIONS.md` and `DONE.md`, the two files that conflicted when the wizard was merged by hand. `PLAN.md` is not covered, since its lines move between sections and a union could duplicate them.
- The kit's rules in `.hemvist/AGENTS.md` describe when and how to use it. Commits: 9ef11ae (kit), then the root commit that records this.

Not done, and now the first item in Next: the app does not create or follow working copies, so the board will not show a claim made on a branch until merged (claims are made on the main branch first, which avoids this), the commit lists and Claude app import (a different folder path) are untried there, and the choices under "For Rasmus to decide" above stay open. Tried once for real in this repo (start, list, drop); a full conflict-and-merge run is covered by the tests only.
