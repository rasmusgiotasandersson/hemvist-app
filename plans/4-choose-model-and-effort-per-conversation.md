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

## Outcome

Done as planned. `ClaudeAgent` takes `--model` and `--effort` from a per-conversation choice (`model`, `effort` on the conversation), falling back to `Claude model:` / `Claude effort:` lines in `person.md`; `Chat.setModel` stores the choice and shuts an idle agent down so the next message restarts it with `--resume`. A change mid-turn is ignored (the dropdowns are disabled then). Values are validated before they reach the command line. The dropdowns offer the aliases opus, sonnet and haiku plus any other model already set, and five effort levels; a model typed in `person.md` as a full name works too. Not done: ACP agents, and a way to type any model in the dropdown. Test: `chat.test.ts`, "starts its agent with the model and effort chosen". Commits: the code commit "Choose Claude's model and effort per conversation", then this one.
