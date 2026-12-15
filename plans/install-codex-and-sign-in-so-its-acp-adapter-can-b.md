# First look: install Codex and sign in, so its ACP adapter can be tried

## What this is

Codex is OpenAI's coding agent. Hemvist's chat panel is meant to run the agents a person already uses. ACP (Agent Client Protocol) is how it talks to every agent except Claude Code, and an "adapter" is the small program that makes an agent speak ACP. Codex has never been tried this way. Installing it and signing in is Rasmus's part (listed under Waiting on).

## What we know

- ACP for agents, with Claude Code run as its own `claude` program instead. (`DECISIONS.md`, 2026-12-10, Rasmus on Claude's proposal; `PROJECT.md`, "Open for the app")
- Codex was not installed on this machine at the 10 December trial, so `@agentclientprotocol/codex-acp` is untested. (`PROJECT.md`; commit 1af5248)
- As of 2026-12-15 `codex` is still not found on this shell's path, and there is no `/Applications/Codex.app`. A `~/.codex` folder exists; I did not open it, so I don't know what left it. (checked on this machine)
- The app already offers Codex when a `codex` command is found, and starts the adapter with `npx -y @agentclientprotocol/codex-acp`, with no version pinned. (`app/src/main/agents.ts`, `installedAgents`)
- The app never shows a vendor's sign-in or reads its tokens; the person signs in with the agent's own program. (`PROJECT.md`; `agents.ts` header)
- The app's ACP client handles streamed text, tool calls, permission requests, cancelling and resuming. It is tested against a stand-in agent. (`agents.ts`, `AcpAgent`; `agents.test.ts`)
- Plan mode, the model and effort dropdowns and "Continue on phone" are Claude Code only. A Codex item conversation gets the brief without plan mode. (`chat.ts`; `Chat.tsx`; `plans/choose-model-and-effort-per-conversation.md`)
- A trial script exists that takes any adapter command. (`scratch/acp-prototype/run.mjs`)

## What we do not know yet

The documents say nothing about how to install Codex, which sign-in or plan to use, what it would cost, or OpenAI's terms for another app running it.

- **Rasmus:** which OpenAI account or subscription to sign in with, if any already.
- **To find out:** whether the adapter uses the sign-in made in Codex's own program, as the app's design requires.
- **To find out:** whether OpenAI's terms allow this use. Anthropic's were checked; OpenAI's are not recorded.
- **To find out:** which permission modes Codex offers, and whether it asks before edits by default. The app sets no mode for ACP agents.
- **To find out:** whether Codex follows the project's rules (`AGENTS.md`), including claiming an item before changing anything.
- **My guess, unverified:** resuming a conversation may show its earlier replies twice, since ACP's session loading can replay the history and `AcpAgent` does not filter it.
- **My guess, unverified:** the trial script may need changes for Codex, because it only switches mode when one is called `default`.

## What could come first once it is picked up

1. Rasmus installs Codex's command-line program and signs in through its own flow.
2. The agent runs `scratch/acp-prototype/run.mjs npx -y @agentclientprotocol/codex-acp`, which uses a temporary folder and a little of the Codex quota.
3. One conversation in the app with Codex: a question, an edit needing permission, a stop, and a resume after reopening.
4. Record the result in `PROJECT.md`, "Open for the app", and put any fixes on the plan.
