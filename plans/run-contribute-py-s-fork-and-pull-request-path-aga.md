# Try contributing back through real GitHub

## Context

Every Hemvist project carries a copy of the **kit** (`.hemvist/`: the shared rules and scripts), taken from an **upstream** repository. `.hemvist/contribute.py` sends a project's improvements to the kit back. When the upstream is on GitHub, it makes a **fork** (your own copy of the repository), pushes a branch to it and opens a **pull request** (a request to merge that branch), using the GitHub CLI `gh`. That path has never run ([PROJECT.md, "Open"](../PROJECT.md#open)). The goal is to run it once for real, fix what breaks, and stop calling it untested.

**Needed from you first:** only `rasmusgiotasandersson` is signed in to `gh`. Run `gh auth login` for your older account, in a private browser window so the browser doesn't reuse the new one. Then run `gh auth switch -u rasmusgiotasandersson`, since signing in changes the active account.

## Likely problems, from reading the script

- If opening the pull request fails, the script ignores it and still records the commits as sent, so the next run skips them. This one is certain from the code.
- It pushes with git's own stored password, not `gh`'s sign-in. On this Mac git uses the macOS keychain, so the push may go out as the wrong account or ask for a password.
- A failed fork is silent, the fork's address is guessed from the repository name, and the push may come before GitHub has finished creating the fork.

## What I will do

1. **Make a private throwaway upstream**, `rasmusgiotasandersson/hemvist-contribute-test`, with branch `master`. It holds one fresh commit with only `.hemvist/` and `new_project.py`. None of this repo's history, transcripts or documents goes to GitHub.
2. **Invite the older account** as collaborator and accept the invitation as that account.
3. **Contribute as the older account:** in the scratchpad, turn a clone into a project with `new_project.py`, commit a harmless one-line kit change under a neutral test author, and run `contribute.py`. The older account is selected for these commands only, through environment variables; your git and `gh` settings stay as they are.
4. **Fix what breaks** in `.hemvist/contribute.py`, and the certain problem above in any case: commits count as sent only once the pull request exists. Rerun until it works from a clean start.
5. **Add a test** to `.hemvist/scripts/test_flow.py` for the GitHub path, with a stand-in `gh` and a local repository, so a failed pull request stays covered without GitHub.
6. **Update the docs:** remove "untested" from `contribute.py` and `PROJECT.md`, drop the item under "Open", and refresh the preload in `AGENTS.md`.

Kit changes and project changes go in separate commits, on `master`.

## How it will be checked

- A pull request on the throwaway repository, from the older account's fork, containing exactly the test commit and its message.
- A second run of `contribute.py` says there are no new commits.
- `uv run .hemvist/scripts/test_flow.py` and the two quick tests pass.

## To decide

- **Private or public throwaway.** I recommend private: the kit isn't published yet, and the fork and pull request work the same way. A public one would test exactly what an outside contributor meets, but would publish the kit.
- **Cleanup.** I recommend you delete the throwaway repository in the browser (its Settings page) once you have seen the pull request; GitHub removes private forks with it. The alternative is giving `gh` the extra right to delete repositories, which it would then keep.
