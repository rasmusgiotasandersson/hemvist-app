# Choose the model and effort per conversation

## What this is about

Hemvist starts Claude Code with no `--model` or `--effort` (`app/src/main/agents.ts`, `launch`), so every conversation runs on whatever Claude Code defaults to. Rasmus needs to trade speed, accuracy and credit spend per conversation (a quick question versus planning an item).

## What will change

- A model dropdown and an effort dropdown beside the agent picker in the conversation box. Model: Claude Code's own aliases (default, opus, sonnet, haiku). Effort: low, medium, high, xhigh, max.
- Each conversation stores its choice with it, so it survives reopening. Changing it closes that conversation's agent; the next message starts it again with `--model` / `--effort` and `--resume`, so nothing is lost (the app already restarts idle agents this way).
- A default for new conversations in `~/.config/hemvist/person.md` (`Claude model:` and `Claude effort:` lines), read like the eager and auto settings.
- ACP agents (Codex, Gemini) are left alone for now: their model is a session option each agent advertises, untried here.

## How it is checked

`npm test` and `npm run typecheck` in `app/`; a test that the launch arguments carry the chosen model and effort and that a change restarts with `--resume`.

## Needs deciding

Nothing blocking; model aliases are passed to Claude Code as typed, so new models need no app change.
