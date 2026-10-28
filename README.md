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

You need [git](https://git-scm.com/downloads) and [uv](https://docs.astral.sh/uv/). This repo lives on your machine; run its script from the folder where the project should go (or give it a path). It asks for a project name and where to create it:

```bash
/path/to/project-template/new-project.sh
```

It creates the project folder, copies the template into it as `.template/`
and opens its workspace in your browser. Start
[Claude Code](https://claude.com/claude-code) in the new folder: `PROJECT.md`
holds its first task, an interview that records what the project is.
The project remembers where the template came from (`git config template.url`).

## Staying up to date

```bash
.template/update.sh
```

Pulls the template's latest `master` into the project. For a project made
before `template.url` existed, set it once:
`git config template.url /path/to/project-template`.

## Improving the template

Fix or improve anything inside a project's `.template/`, commit it, then:

```bash
.template/contribute.sh
```

It pushes your `.template/` commits to this repo as a new branch
(`contrib/<timestamp>`); review it here and merge it into `master`. Only
generic improvements belong; anything naming your project stays in the
project. The template is not hosted anywhere yet. If it moves to GitHub,
`contribute.sh` is written to open a pull request instead, but that path
has not been run.
