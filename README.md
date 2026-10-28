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
| `bootstrap.sh` | Wires a new repo to this template. |

## Starting a project

```bash
git init my-project && cd my-project
git subtree add --prefix=.template ~/project-template master --squash
.template/bootstrap.sh
```

Then ask an agent to start: `PROJECT.md` holds its first task, an
interview that records what the project is.

## Staying in sync

Pull upstream changes with
`git subtree pull --prefix=.template ~/project-template master --squash`.
Send improvements made inside a project back with
`git subtree push --prefix=.template ~/project-template <branch>`.
Project-specific rules go in the project's root `AGENTS.md`, never in
`.template/`.
