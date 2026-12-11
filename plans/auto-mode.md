# Conversations run in Claude Code's auto mode

**What it is about.** The chat panel starts Claude Code with `--permission-mode default`, so it asks before every Bash command not on an allow-list, read-only ones included (another project's main chat, 2026-12-11). Rasmus's own Claude Code runs in auto mode, where a safety check approves routine actions and stops only for risky ones. Rasmus chose to make auto the panel's default.

**What will change.**
- `app/src/main/agents.ts`: conversations start in `auto`; plan-item conversations still start in `plan`, and the plan's go-ahead switches to `auto` (where it switched to `acceptEdits`). "Ask for each" stays `default`.
- A per-person setting in `~/.config/hemvist/person.md`, `- Agent permissions: auto` or `ask`, read by the app; `auto` when the line is missing.
- When Claude Code refuses auto mode (not every account or model has it), the conversation restarts in `default` and says so once.
- `PROJECT.md` "Chat design", `app/WORKSPACE.md`, `DECISIONS.md`.

**How it will be checked.** `npm test` and `npm run typecheck` in `app/`; a real `claude -p --permission-mode auto` run to see that a read-only Bash command goes through without a permission request, and what Claude Code says when auto mode isn't available.
