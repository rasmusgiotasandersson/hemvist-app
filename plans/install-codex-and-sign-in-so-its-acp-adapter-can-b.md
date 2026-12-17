# Plan: install Codex, sign in, and try its ACP adapter

## Context

Codex is OpenAI's coding agent. Hemvist talks to agents other than Claude Code through ACP (Agent Client Protocol), using a small "adapter" program per agent. The Codex adapter has never been run (`PROJECT.md`, "Open for the app"). The goal is to find out whether a Codex conversation works in the app, and to record what does not.

## What needs you

1. **The go-ahead.** It covers installing Codex on this computer and using a little of your OpenAI plan's quota.
2. **Signing in.** I start `codex login`, which opens your browser; you sign in there with your own account. I never see or type your password, and I don't open the credential files. If you are already signed in from before (a `~/.codex` folder exists), this step drops out.
3. **A few clicks in the app.** You start one Codex conversation and follow the four checks in step 5.

Everything else I do.

## Steps

1. **Claim.** Move the item to Now in `PLAN.md` with this plan, commit on the main branch, then make the working copy with `uv run .hemvist/scripts/task.py start install-codex-and-sign-in-so-its-acp-adapter-can-b`.
2. **Install.** `npm install -g @openai/codex`, then `codex login status`.
3. **Sign in** (you), only if step 2 says it is needed.
4. **Try the adapter outside the app,** in a temporary folder, with `scratch/acp-prototype/run.mjs` and `npx -y @agentclientprotocol/codex-acp`:
   - Set `CODEX_PATH` to the installed `codex`. The adapter otherwise runs its own bundled copy (its readme).
   - Set `INITIAL_AGENT_MODE=read-only` so that a file write has to ask permission.
   - Extend the script to resume the session in a second process, and see whether earlier replies come back twice (my guess from reading `AcpAgent`, unverified).
5. **Try it in the app** (you, with me reading the results): ask a question; request an edit and answer the permission prompt; stop a reply; reopen the window and continue the conversation.
6. **Fix what is small** in `app/src/main/agents.ts`, with a test in `agents.test.ts` against `fixtures/fake-acp.mjs`:
   - Start the adapter with `CODEX_PATH` pointing at your installed Codex, since `PROJECT.md` says the app runs the agent you installed, unmodified.
   - Fix the adapter's version in the start command, so the app does not fetch whatever is newest each time.
   - Any fault steps 4 and 5 turn up. Anything large goes on the plan as its own item.
7. **Record.** Update `PROJECT.md`, "Open for the app" (and `app/WORKSPACE.md` if behaviour changes), run `sync_agent_context.py`, move the item to `DONE.md` with an Outcome here.

## One thing to know first

OpenAI's [documented route for open-source apps](https://developers.openai.com/siwc/token-sharing-open-source) is "Sign in with ChatGPT": the app registers, runs its own sign-in and keeps its own token. Hemvist's design is different: it runs the program you signed in to and never touches a token. The pages read on 2026-12-16 neither permit nor forbid that. This trial is you using your own Codex on your own computer. Whether Hemvist should offer Codex to others this way is a separate decision for you, which I would put on the plan under Waiting on, with the finding in `PROJECT.md`.

## Verification

- The script shows streamed text, a tool call, a permission request, a cancelled turn and a resumed session.
- The four checks in step 5 pass in the app, or each failure is written down.
- `npm test` and `npm run typecheck` in `app/`.
- The finished branch waits in Review; it reaches the main branch only when you press Merge.

## Outcome

Done on 2026-12-18. Codex 0.178.0 was installed with npm (0.179.0 was listed but not yet downloadable) and was already signed in with ChatGPT, so no sign-in was needed. The trial script and then the app's own `AcpAgent` were run against it: replies, a tool call, a permission prompt, a stop and a resume all worked. Fixed: the app now drives the installed Codex with a fixed adapter version, ignores the history replayed on resume, and runs Codex in workspace access mode when the person has agents ask (read-only at first, changed on Rasmus's call). Different from the plan: the clicks in the app were not done; running the app's agent code against the real Codex covered the protocol, not the screens. What Codex found blocked without asking is recorded in `PROJECT.md`, "Open for the app". Commits: the three "Codex:" commits on this branch.
