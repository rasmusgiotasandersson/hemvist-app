# PROJECT.md

## What this repo is

The upstream template: a repo for working on anything long-running with an AI agent, where the repo is the shared memory. It is laid out as a project itself, so a clone of it is one `new-project.sh` run away from being a new project. See [README.md](README.md) for the pitch and the user-facing steps.

- `.template/`: everything reusable, copied into every project at the same path. It holds `AGENTS.md` (the process rules), `scripts/`, `githooks/`, `commands/`, `workspace/` (the local web interface), `skeleton/` (starter files each project owns, copied once by `bootstrap.sh`), `bootstrap.sh`, `update.sh`, `contribute.sh` and `lib.sh`.
- Root: this repo's own content. `README.md` is the landing page, `new-project.sh` turns a fresh clone into a project, and the rest (`AGENTS.md`, `CLAUDE.md`, `pyproject.toml`, `scratch/`) comes from the skeleton like in any project.

Everything under `.template/` must stay generic: anything naming a project's domain, documents or people belongs in that project's root. A commit changes `.template/` or the root, never both; the pre-commit hook enforces it.

## How a project relates to the template

- A project is its own git repo with its own history. `.template/` in it is a copy of the template's `.template/`, pinned to one template commit recorded in `.template-source` (address and commit, git-config format).
- The template's history is fetched into the project as a remote named `template`: fetch-only, branches as `template/*`, tags under `refs/template-tags/` (outside `refs/tags/`, so `git push --tags` never sends them). It never appears in the project's log and is never pushed to the project's `origin`.
- `.template/update.sh [version]` applies the changes between the pinned commit and the new one to `.template/` as a three-way patch, then commits. Local edits survive; conflicts are left for the person to resolve.
- `.template/contribute.sh` applies the project's `.template/`-only commits, with their messages, to a branch cut from the template's latest master and pushes it (a fork and pull request when the template is on GitHub, which is untested).

## Verifying a change

Run from the repo root, in a throwaway temp dir, never an existing project.

1. Tests: `uv run .template/scripts/test_eval_tables.py` and `uv run .template/workspace/test_links.py` (expect `OK`). The pre-commit hook runs both.

2. The whole flow, against a bare copy of this repo standing in for the upstream:

   ```bash
   T=$(mktemp -d) && git clone -q --bare . $T/hub.git && git clone -q $T/hub.git $T/my-project
   cd $T/my-project && NO_OPEN=1 ./new-project.sh   # answer y; Ctrl-C once the workspace starts
   ```

   Expect `.template/`, `.template-source`, the skeleton files and a one-commit log. Then change something under `.template/` in another clone of the hub and push it: `.template/update.sh` takes it in. Commit a change under `.template/` in the project: `.template/contribute.sh` pushes a `contrib/<timestamp>` branch to the hub.

3. Hook: staging a change to `.template/` together with a root file is refused.

New-project runs must never open a browser tab in tests: use `NO_OPEN=1` or a non-terminal.

## Open

- The GitHub fork and pull-request path in `contribute.sh` has never run against real GitHub.
- A fresh clone of an existing project needs `.template/bootstrap.sh` once, to enable the hook.
