# PROJECT.md

## What this repo is

The upstream template: the generic function layer that downstream projects carry as a git subtree at `.template/`. It is not itself a project built from the template, and it holds no project content. See [README.md](README.md) for the layout.

- `AGENTS.md`: the process rules, written for downstream projects. They are copied into each project as `.template/AGENTS.md`.
- `scripts/`, `githooks/`, `commands/`: tooling, the pre-commit hook and the slash commands.
- `skeleton/`: files each project owns, copied once by `bootstrap.sh`.
- `bootstrap.sh`: wires a fresh repo to the template.

Everything here must stay generic. Anything naming a project's domain, documents or people belongs in that project's root `AGENTS.md` or `PROJECT.md`, never here.

## Reading AGENTS.md here

`AGENTS.md` addresses a downstream project, so some rules read differently inside the template:

- Paths such as `.template/scripts/` and `.template/githooks/` are `scripts/` and `githooks/` here. The hook and `bootstrap.sh` only work from a downstream project, because they use the `.template/` paths.
- "Edit and commit without asking first" holds, but every change here reaches every consumer on its next pull. Rules, hooks and scripts get more care than a project's own files: run the verification below before committing a change to them.
- "Never edit `.template/` for a project-specific reason" is the rule for downstream projects; here the equivalent is the generic-only rule above.
- The "first task" and "How state and memory work" sections apply as written, with this file as `PROJECT.md`.

## Consumers

Downstream projects pull with `git subtree pull` and push improvements back with `git subtree push`.

## Verifying a change

Run from the repo root. Work in a throwaway temp dir, never an existing project.

1. Script tests: `uv run scripts/test_eval_tables.py` (expect `OK`).
2. Fresh project, which exercises `bootstrap.sh` and the hook against the committed `master` (commit first):

   ```bash
   T=$(mktemp -d) && cd "$T" && git init -q p && cd p
   git commit -q --allow-empty -m init
   git subtree add -q --prefix=.template ~/project-template master --squash
   .template/bootstrap.sh
   ```

   Expect the skeleton files, `.claude/commands -> ../.template/commands`, `uv.lock`, and `git config core.hooksPath` printing `.template/githooks`.
3. Hook: in that project, commit a markdown table with a stale formula block (the block needs the `<!-- FORMULAS:` line, the formulas on their own lines, then `-->`) and expect "Stale table(s) detected" and a refused commit. After running `uv run .template/scripts/eval_tables.py <file>`, the commit goes through. A formula naming an unknown column is refused with "Formula error(s)".

## Syncing with downstream projects

Divergence happens when a fix lands in a project's `.template/` and is not pushed here, and someone fixes the same thing here meanwhile.

- A fix made in a project's `.template/` is pushed promptly, in its own commit, with `.template/contribute.sh`, which runs `git subtree push --prefix=.template <template.url> contrib/<timestamp>`. Then merge that branch into `master` here. Projects made by `new-project.sh` record the template's location as `git config template.url`; older ones set it once by hand. The push keeps the original commit messages.
- Before changing something here, check whether a consumer holds an unpushed fix for it. In each project, push its `.template/` to a scratch branch, then `git diff master <branch>` here shows what the project has that `master` lacks. Delete the branch afterwards.
- When the same change exists on both sides, the next `git subtree pull` merges cleanly if the content is identical (verified). Different edits to the same lines conflict and are resolved in the project's tree.
- A project sees only committed `master`. Work in progress here is invisible to consumers until it is committed.
