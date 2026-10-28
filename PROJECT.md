# PROJECT.md

## What this repo is

The upstream template: a repo for working on anything long-running with an AI agent, where the repo is the shared memory. It is laid out as a project itself, so a clone of it is one `new_project.py` run away from being a new project. See [README.md](README.md) for the pitch and the user-facing steps.

- `.template/`: everything reusable, copied into every project at the same path. It holds `AGENTS.md` (the process rules), `scripts/`, `githooks/`, `commands/`, `workspace/` (the local web interface), `skeleton/` (starter files each project owns, copied once by `bootstrap.py`), `bootstrap.py`, `update.py`, `contribute.py` and `lib.py`.
- Root: this repo's own content. `README.md` is the landing page, `new_project.py` turns a fresh clone into a project, and the rest (`AGENTS.md`, `CLAUDE.md`, `pyproject.toml`, `scratch/`) comes from the skeleton like in any project.

Everything under `.template/` must stay generic: anything naming a project's domain, documents or people belongs in that project's root. A commit changes `.template/` or the root, never both; the pre-commit hook enforces it.

## How a project relates to the template

- A project is its own git repo with its own history. `.template/` in it is a copy of the template's `.template/`, pinned to one template commit recorded in `.template-source` (address and commit, git-config format).
- The template's history is fetched into the project as a remote named `template`: fetch-only, branches as `template/*`, tags under `refs/template-tags/` (outside `refs/tags/`, so `git push --tags` never sends them). It never appears in the project's log and is never pushed to the project's `origin`.
- `uv run .template/update.py [version]` applies the changes between the pinned commit and the new one to `.template/` as a three-way patch, then commits. Local edits survive; conflicts are left for the person to resolve.
- `uv run .template/contribute.py` applies the project's `.template/`-only commits, with their messages, to a branch cut from the template's latest master and pushes it (a fork and pull request when the template is on GitHub, which is untested).

## Verifying a change

Commit your work first (the tests clone what is committed), and run from the repo root.

1. The quick tests, which the pre-commit hook also runs: `uv run .template/scripts/test_eval_tables.py`, `uv run .template/workspace/test_links.py`, `test_gitnotes.py` and `test_agents.py` in the same folder (expect `OK`). `uv run .template/workspace/test_server.py` starts the real server on a throwaway folder and checks its token and host guard, its auto-close and an agent turn with a stand-in agent; it takes about 15 seconds, so it is not in the hook.
2. The whole workflow: `uv run .template/scripts/test_flow.py`. It builds a bare copy of this repo to stand in for the upstream, turns a clone into a project with `new_project.py`, moves the template on upstream, and checks `update.py`, `contribute.py`, the guards (unsafe clones, a commit that mixes `.template/` with project files) and a teammate's clone. It takes about a minute, runs in a temp folder and never opens a browser.
3. Nothing here is specific to one operating system: the scripts are standard-library Python run by uv, and the tests use only git and uv. Run the flow test on Windows and Linux before relying on them there; it has only been run on macOS.

## Open

- The GitHub fork and pull-request path in `contribute.py` has never run against real GitHub.
- A fresh clone of an existing project needs `uv run .template/bootstrap.py` once, to enable the hook.
