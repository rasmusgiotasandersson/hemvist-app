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

You need [git](https://git-scm.com/downloads) and [uv](https://docs.astral.sh/uv/). Clone this repo once, anywhere you like, and run its script. It asks for a project name and where to create it (the folder you ran it from by default):

```bash
git clone https://github.com/OWNER/project-template
./project-template/new-project.sh
```

It creates the project folder there, wires it to the template and opens
its workspace in your browser. Start [Claude Code](https://claude.com/claude-code)
in the new folder: `PROJECT.md` holds its first task, an interview that
records what the project is.

## Staying up to date

```bash
.template/update.sh
```

## Improving the template

Fix or improve anything inside a project's `.template/`, commit it, then:

```bash
.template/contribute.sh
```

It forks this repo under your GitHub account if needed and opens a pull
request with your `.template/` commits. It needs the
[GitHub CLI](https://cli.github.com), signed in once with `gh auth login`.
Only generic improvements belong here; anything naming your project stays
in the project.
