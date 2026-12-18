# Try contributing back through real GitHub

## Context

Every Hemvist project carries a copy of the **kit** (`.hemvist/`: the shared rules and scripts), taken from an **upstream** repository. `.hemvist/contribute.py` sends a project's improvements to the kit back. When the upstream is on GitHub, it makes a **fork** (your own copy of the repository), pushes a branch to it and opens a **pull request** (a request to merge that branch), using the GitHub command-line tool `gh`. That path has never run ([PROJECT.md, "Open"](../PROJECT.md#open)). The goal is to run it once for real, fix what breaks, and stop calling it untested.

## Your steps

I will also walk you through each one in the conversation when we get to it, one at a time, saying what you should see, and wait for you before going on.

### A. Sign your older account in to `gh` (at the start)

1. In your normal browser, leave GitHub as it is. Open a **private window** (in Safari and Chrome: Cmd+Shift+N) and keep it ready.
2. Open the **Terminal** app (Cmd+Space, type `Terminal`, press Enter).
3. Paste this and press Enter:
   `gh auth login --hostname github.com --git-protocol https --web --clipboard`
4. If it asks `Authenticate Git with your GitHub credentials?`, type `n` and press Enter. This leaves your git settings unchanged.
5. It shows a one-time code, already copied for you. When it says to press Enter to open the browser, press Enter. If a tab opens in your normal window, **close it without doing anything**: that window is signed in as your new account.
6. In the private window, go to `https://github.com/login/device`.
7. Sign in with your **older** account. Paste the code, continue, and press **Authorize**.
8. Back in Terminal, wait for `Logged in as <your older account>`. Check that the name is the older one, then tell me "done".

I then switch `gh` back to `rasmusgiotasandersson` myself and check that both accounts are listed.

### B. Let `gh` delete the throwaway repository (at the end, after you have seen the pull request)

`gh` cannot delete repositories yet. You give it that right once, and I do the deleting.

1. In your **normal** browser, check that GitHub is signed in as `rasmusgiotasandersson` (click your picture, top right).
2. In **Terminal**, paste this and press Enter:
   `gh auth refresh --hostname github.com --scopes delete_repo --clipboard`
3. If it asks about authenticating Git with your GitHub credentials, type `n` and press Enter.
4. It shows a one-time code, already copied. Press Enter to open the browser. This time the normal window is the right one.
5. Paste the code, continue, and press **Authorize**. GitHub may ask for your password.
6. Wait for Terminal to say it is done, then tell me "done".

I then delete `hemvist-contribute-test`, check that both it and the fork are gone, and sign your older account out of `gh`. `gh` keeps the right to delete repositories on `rasmusgiotasandersson` afterwards; `gh auth refresh --hostname github.com --remove-scopes delete_repo` takes it back if you ever want to.

## Likely problems, from reading the script

- If opening the pull request fails, the script ignores it and still records the commits as sent, so the next run skips them. This is certain from the code.
- It pushes with git's own stored password, not `gh`'s sign-in. This Mac's git uses the macOS keychain, so the push may go out as the wrong account or ask for a password.
- A failed fork is silent, the fork's address is guessed from the repository name, and the push may come before GitHub has finished creating the fork.

## What I will do

1. **Make a private throwaway upstream**, `rasmusgiotasandersson/hemvist-contribute-test`, with branch `master`: one fresh commit holding only `.hemvist/`, `new_project.py` and `.gitignore`. None of this repo's history, transcripts or documents goes to GitHub.
2. **Invite the older account** as collaborator and accept the invitation as that account.
3. **Contribute as the older account:** in a temporary folder, turn a clone into a project with `new_project.py`, commit a harmless one-line kit change under a neutral test author, and run `contribute.py`. The older account is selected for these commands only, through environment variables; your git and `gh` settings stay as they are.
4. **Fix what breaks** in `.hemvist/contribute.py`, and the certain problem in any case: commits count as sent only once the pull request exists. Rerun until it works from a clean start.
5. **Add a test** to `.hemvist/scripts/test_flow.py` for the GitHub path, with a stand-in `gh` and a local repository, so a failed pull request stays covered without GitHub.
6. **Update the docs:** remove "untested" from `contribute.py` and `PROJECT.md` (both mentions), drop the item under "Open", and refresh the copy of `PROJECT.md` inside `AGENTS.md`.

The work is done in the item's own working copy, with kit changes and project changes in separate commits. It reaches `master` when you press Merge.

## How it will be checked

- A pull request on the throwaway repository, from the older account's fork, containing exactly the test commit and its message.
- A second run of `contribute.py` says there are no new commits.
- `uv run .hemvist/scripts/test_flow.py` and the two quick tests pass.

## Outcome

Done on 2026-12-16. `contribute.py` ran against real GitHub on a private throwaway repository: from Rasmus's older account through a fork, and from the upstream's own account without one. Both opened pull requests holding only the kit commits, and a second run found nothing new to send.

Fixed in the script:

- Commits count as sent only once the pull request exists.
- The push uses the GitHub CLI's sign-in. Git's stored password on the test Mac belonged to the other account, and git deletes a stored password when a push is refused.
- GitHub supplies the fork's address, a failed fork stops the script, and a push to a new fork is retried.
- A person's own upstream is not forked.
- The pull request's title and text come from the commits being sent. `gh pr create --fill` titled a request with several commits after the branch's timestamp.

The first and third of the likely problems were fixed from reading the code and the second was confirmed before the first real push. The title problem only showed in the real run. The flow test now covers the GitHub path with a stand-in `gh`, and runs inside a working copy, where it used to fail for lack of a `master` branch.

One limit stays: a commit that builds on a contribution not yet merged cannot be sent until that one is merged. The error message says so.

Rasmus deleted the throwaway repository by hand rather than giving `gh` the right to delete repositories.

Commits: `cfdcd47`, `09bb177`, `6f5e221`, `9749b71`, `b5fbd9f`.
