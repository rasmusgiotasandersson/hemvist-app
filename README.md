# project-template

The function half of a repo built by a person and an agent together: a
written process an agent follows, plus a little tooling that keeps
numbers and cross-document claims honest. It carries no project content.

## Layout

| Path | Role |
|---|---|
| `AGENTS.md` | The process rules, tool-agnostic. |
| `scripts/` | `eval_tables.py` (deterministic table formulas) and its tests. |
| `githooks/` | Pre-commit: stale tables and failing tests block a commit. |
| `commands/` | `/consistency`, `/fix-consistency` for Claude Code. |
| `skeleton/` | Files each project owns, copied once by `bootstrap.sh`. |
| `workspace/` | Local web interface: file tree, WYSIWYG markdown editor, notes, links. |
| `new-project.sh` | Creates a project and opens its workspace, in one step. |
| `bootstrap.sh` | Wires an existing repo to this template (run by `new-project.sh`). |

## Starting a project

```bash
~/project-template/new-project.sh my-project
```

That creates the folder, wires it to the template and opens its workspace
in the browser. Then start an agent session in the folder: `PROJECT.md`
holds its first task, an interview that records what the project is.

## Staying in sync

Pull upstream changes with
`git subtree pull --prefix=.template ~/project-template master --squash`.
Send improvements made inside a project back with
`git subtree push --prefix=.template ~/project-template <branch>`.
Project-specific rules go in the project's root `AGENTS.md`, never in
`.template/`.
