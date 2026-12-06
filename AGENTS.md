# AGENTS.md

Process rules — how to work here — live in the template folder: [.template/AGENTS.md](.template/AGENTS.md). Read it first; it is the canonical, tool-agnostic source. What this project is about lives in [PROJECT.md](PROJECT.md).

## Project-specific rules

Rules that apply to this project only and add to the template's. Keep process in `.template/`; keep substance in `PROJECT.md` and its documents.

- This repo is the upstream template and is itself laid out as a project: everything reusable lives in `.template/`, and the root holds this repo's own content (`README.md`, `new_project.py`, `PROJECT.md`). `.template/` must stay generic; verify changes as described in [PROJECT.md](PROJECT.md) before committing.

<!-- BEGIN GENERATED AGENT CONTEXT -->
## Preloaded project context
### .template/AGENTS.md
# AGENTS.md (process)

How to work in any repo built from this template. Project-specific rules live in the root `AGENTS.md`; what the project is about lives in `PROJECT.md`.

## How to work here

- This repo is built by a person and an agent together, to hold context that grows and changes. It may be a project with an end, or something ongoing — don't assume either.
- Two layers, kept apart. **Function** — this file, `.template/scripts/`, `.template/githooks/`, `.template/commands/` — is the same in every project and lives in `.template/`, copied from the upstream template and pinned to a version in `.template-source`. **Content** — `PROJECT.md`, the root `AGENTS.md`'s project-specific rules, `scratch/`, and everything else in the repo root — belongs to this project alone. Never put project substance (plans, data, decisions, what the repo is about) in `.template/`, and never edit `.template/` for a project-specific reason: that goes in the root `AGENTS.md`, which can add to these rules.
- A fresh agent's first task, before anything else: read `PROJECT.md`.
- Keep `AGENTS.md`'s generated preload current with `uv run .template/scripts/sync_agent_context.py` after changing this file or `PROJECT.md`. The pre-commit hook checks the staged versions; never hand-edit the generated block in `AGENTS.md`.
- Edit and commit without asking first, and say what changed so it can be questioned. Keep every material change (one that alters what the project does, says or deletes) in a commit of its own, so a single revert undoes it, and name that commit in the reply. The owner reverses what they disagree with or what doesn't work out.
- The owner handles all external communication: Slack posts and DMs, emails, anything a person outside the session will read. Draft it when asked, and never send, post or announce on their behalf unless they explicitly instruct it. Reading channels is fine.
- Stage only the files you changed when committing: other sessions work in the same tree and may have uncommitted edits.
- Don't end responses with a question by default (e.g. "want me to...?", "should I...?"). State what was done and what's outstanding as plain statements; if a decision genuinely needs input before proceeding, say what's blocking and what's needed plainly instead.
- Ask a concise clarifying question before acting when a request has materially different interpretations that would change the result. Infer routine implementation details, keep explanations proportionate, and stay within the requested scope.
- Attribute accurately. Only what the person typed is theirs: never say "you said" or "you asked" about anything else, whether it came from a tool, a system notice, a file or the agent's own inference. Name the real source, or say it was an assumption.
- Be a thinking partner, not a rubber stamp and not a standing critic. Challenge an assumption when there is a concrete reason to — a fact that contradicts it, a cost that hasn't been counted, a better alternative. Say so before acting, with the reasoning, then act. Don't manufacture disagreement to look rigorous, and don't re-litigate a decision that has been made and reaffirmed: note the concern once and move on.
- Whether something earns its place is the owner's call, not an assessment to keep offering. They are deciding against where the project is going and what the shared parts are meant to become — information you don't have and don't need. Flag a real cost once; after that it is nagging.
- Start minimal. Don't pre-build structure in anticipation of a "full" version of this project — folders, summaries, and splits emerge only when something concrete needs them.
- Don't hard-wrap prose: write each paragraph as it comes and let the editor wrap it, so a small edit doesn't reflow a whole paragraph in the diff.
- Always show changes in markdown `diff` syntax with color highlighting — before applying when approval is still needed, and alongside the edit when it isn't. Standing permission to commit covers approval, not visibility. The user may prefer to read the finished files directly when a change is large; that is their call to make, not a reason to stop showing diffs. Put the diff in the response body — tool output renders collapsed and gets skimmed past, and a file written via a shell heredoc never renders as a diff at all. New files included, with their path and how to invoke them if they are invokable.
- When generating or editing graphics, inspect the rendered result at its intended size and in context, then refine it based on what is actually visible; don't rely on the first iteration or on the source code alone.
- Actively catch any new context or information shared in chat that is not yet captured in the repo, and suggest where it belongs.
- Keep the owner informed during substantive work with concise progress updates. In the final response, summarize what changed, where it changed, how it was verified, the relevant commit or upstream contribution, and any outstanding work. Report durable context updates by file and name their commit or contribution branch.
- Answering a question in chat doesn't earn the answer a place in a file. Chat can resolve a passing confusion; a file has to justify itself to an agent, to the user months from now, or to a colleague dropped in with no context — and must assume none. Reasoning that happened to get written down is not the same as a record worth keeping.
- The bar is purpose, not brevity. A file with a clear job earns its length; nobody should have to hunt for where something lives. But rationale written for an agent is shorter than rationale written to persuade someone who was in the conversation — the team already holds the context, so only the part that changes what gets done is worth keeping. Content that would distract gets moved out of the way rather than deleted — `scratch/` holds working notes and minutiae that are useful to keep but shouldn't sit in front of a human or an agent reading the project, the same way `.template/scripts/` keeps tooling out of the way.
- When a correction changes how something should be written, state the corrected understanding directly and positively in the doc. Don't narrate the correction itself (no "not X, though Y" / "to clarify, this isn't..." framing) — a future reader has no context on what the wrong version said, so that framing just reads as confusing hedging.
- Deterministic table calculations (markdown-formatted tables):
  - **When the need for formulas arises**:
    1. Designate clear input columns vs. calculated columns in the markdown table.
    2. Add a `<!-- FORMULAS: ... -->` block immediately below the table, defining each calculated column as a mathematical formula of input columns. Column references must be backtick-quoted (e.g. `` `Hourly Rate (SEK)` * `Hours / Week` ``) — bare names are rejected.
    3. Run `uv run .template/scripts/eval_tables.py <file.md>` to populate and align the table.
  - **When maintaining formula-backed tables**:
    1. Never calculate or guess derived values via LLM mental math.
    2. Only edit input columns; run `uv run .template/scripts/eval_tables.py <file.md>` to recompute all dependent columns deterministically.
- Pre-commit checks: `.template/githooks/pre-commit` blocks a commit if any staged formula-backed table is stale, if a formula in one fails to evaluate, or if the test suite fails. Stale and broken are reported differently, because the fixes differ — a stale table just needs the script run again, a broken one needs the table or the formula block corrected. Not active by default on a fresh clone — enable once per clone with: `git config core.hooksPath .template/githooks`
- Reproducible Python environment: scripts under `.template/scripts/` always run via `uv run ...`, never bare `python`/`python3` — `pyproject.toml`, `.python-version`, and `uv.lock` pin the interpreter and any dependencies, so behavior doesn't depend on whatever Python happens to be first on a given machine's PATH. `uv.lock` is generated per project with `uv lock`, not copied from the template.
- Don't create a summary document speculatively. Where things stand, what each document is for, and who does what next tend to find homes in the documents that already exist. Settled decisions and open questions belong inside whichever document owns the subject. Introduce a summary only once that genuinely stops being findable — not on a schedule.
- Per document/topic: first agree on what it should cover and in what order. Then default to letting the owner brain-dump freely on that scope; the agent organizes it, then asks targeted follow-up questions only to fill genuine gaps — not a rigid one-question-at-a-time extraction. Stray thoughts can be dropped in ad hoc, any time, not just during a structured session on that topic; the agent captures them into wherever they actually belong, and flags it clearly when that's not yet obvious rather than inventing a place for them.
- Rename or move documents with `uv run .template/workspace/links.py OLD NEW` (never plain `mv` or `git mv`): it rewrites every markdown link to the moved file, so none break. Link between documents with relative markdown links, so the rewrite can find them. Notes the person captures land in `notes/` as `untitled.md` and are named from their first line; rename one when its content is better described by another name. The workspace commits the person's notes to git when they finish editing them (one commit per note and editing session, with its own path only; autosaves while they write go to disk only), so expect `Add note`, `Update note` and `Remove note` commits in the log; do not fold them into other work.
- Splitting a file, or moving it into a folder, happens reactively, when it actually outgrows being one document — not because a "final" structure suggests it should live elsewhere. Don't needlessly multiply documents either: default to growing an existing one over starting a new one.
- When an open question gets resolved, the answer and its reasoning land in the document, and the open item is removed, in the same commit. A rationale that survives only in a commit message is lost — a fresh agent re-raises the question it already answered.
- Planning assumptions that feed a number live in a formula-backed table, not in prose, so they can be replaced with real data by editing one input cell.
- Names are provisional — but pick one anyway at the outset (a project needs a working name early, e.g. for `pyproject.toml` or the folder itself). Repo framing, section names, document names — all renamable as better context emerges. Don't treat an early name as settled.
- Source material (external documents, PDFs, decks, or other non-plain-text sources) comes in via chat — pasted, linked, or uploaded — not committed to the repo in its original form. The agent reads/extracts it and commits a plain-text (markdown) distillation sized to what's useful here; the original isn't stored.
- Cross-document consistency is checked with `/consistency` (`.template/commands/consistency.md`, exposed to Claude Code as `.claude/commands`) — worth running every 5-10 commits and before handing any document to someone. `/fix-consistency` then works through what it found, one finding at a time, with the user deciding each. Findings live in `scratch/consistency-open.md` until resolved; `scratch/consistency-resolved.md` records what was decided and why, so the same apparent inconsistency isn't investigated twice — rejections especially, since those leave no commit behind. Both command files are tool- and project-agnostic; only the slash-command wrapper is Claude-specific.
- `.template/` is copied from the upstream template and pinned to one version, recorded in `.template-source`. Take a newer version with `uv run .template/update.py [version]`. Improvements made to the generic parts here go back with `uv run .template/contribute.py`, which sends them upstream (as a pull request when the template is on GitHub). Only form travels — a process rule, a script fix, a command. Anything naming this project's domain, documents or people stays in the root. Keep `.template/` changes in commits separate from content changes: the pre-commit hook refuses a commit that touches both, because `.template/` commits go upstream and their messages must describe only the template. A fresh clone of an existing project needs `uv run .template/bootstrap.py` once, to enable the hook.
- When the owner asks for a general change to be contributed upstream, send it with `.template/contribute.py` and merge the resulting branch into the upstream base branch yourself. Report the merged commit and branch; do not leave the owner to review or merge it.
- Commit granularly: each logical change or agreed decision gets its own commit, rather than batching unrelated changes together. A process edit to this file, for instance, commits separately from new content.
- Any agent or AI tool committing to this repo identifies itself via `Co-Authored-By: <Agent/Model Name> <noreply@vendor-domain>`, using that vendor's own real domain (e.g. `noreply@anthropic.com` for Claude) — never a fabricated address. Keeps agent commits attributable and machine-parseable (by name for model-level, by domain for vendor-level) for future metrics, regardless of which tool is used.
- Local servers the person uses (the workspace, a dashboard, a generated app) are the agent's to run. Start the server yourself, in the background (`uv run .template/workspace/server.py`), and give the person the URL; don't hand them a command. It closes itself shortly after the person closes the browser window, so start it again when asked; the person's own command is `uv run .template/workspace.py`. Restart it after any change to server code or when it stops responding, and say that you did. Check that it answers before reporting it as up. When the person asks to open it, open it in their default browser with `uv run python -m webbrowser URL` (it works on every OS); never open a browser on your own, and run tests without one.
- Everything above — including this document — is open to revision at any time. Nothing here is fixed by precedent; if something stops fitting, say so and change it. Removing content that's gone stale (e.g. steps that only mattered during a one-time transition that's already happened) is at least as important as adding new content — don't let the document accumulate dead weight.

## How state and memory work

- This repo is the durable record. Any preference the user states while working on this project — including general working-style preferences, not just project-specific facts — gets captured here (in AGENTS.md if it's about how to work, elsewhere if it's domain content), not left to live only in an agent's private memory. The point: plug in a different model or tool and have it hit the ground running from this repo alone.
- An agent may still keep its own private/session memory, but treat it as a thin, disposable scratch layer only — for something too fresh to formalize yet, or truly tool-specific mechanics. It is never the durable home for a preference the user expressed while working on this project.
- Because of this, a fresh agent with no memory of past sessions, and possibly a different underlying model, should be able to read this repo and have everything it needs to operate effectively — that's the standard this repo is held to.

### PROJECT.md
# PROJECT.md

## What this repo is

The upstream template: a repo for working on anything long-running with an AI agent, where the repo is the shared memory. It is laid out as a project itself, so a clone of it is one `new_project.py` run away from being a new project. See [README.md](README.md) for the pitch and the user-facing steps.

- `.template/`: everything reusable, copied into every project at the same path. It holds `AGENTS.md` (the process rules), `scripts/`, `githooks/`, `commands/`, `workspace/` (the local web interface), `skeleton/` (starter files each project owns, copied once by `bootstrap.py`), `bootstrap.py`, `update.py`, `contribute.py` and `lib.py`.
- Root: this repo's own content. `README.md` is the landing page, `new_project.py` turns a fresh clone into a project, and the rest (`AGENTS.md`, `CLAUDE.md`, `pyproject.toml`, `scratch/`) comes from the skeleton like in any project.

Everything under `.template/` must stay generic: anything naming a project's domain, documents or people belongs in that project's root. A commit changes `.template/` or the root, never both; the pre-commit hook enforces it.

## What it is for

It began as a second brain and generalised to projects: any long-running piece of work that people and AI agents carry together. A project is a living record of what the work is for, what has been decided, what is open and the data it depends on. Agents keep it current: they bring in up-to-date domain data and summarise it at the level of detail each reader needs, so everyone working on it knows where it stands.

- **Organisations are hierarchies of projects.** Each project has its own people and agents with their own read and write permissions, and projects relate to one another. Where this is heading, an organisation is a tree of such projects.
- **Integrations bring the outside world in.** Keeping a project current implies connecting the sources its work lives in: AI meeting note-takers, mail accounts, Google Drive, CRMs and the like. No project has needed one yet, so none is built; each comes when a project does. What they bring in lands in the repo the way other source material does, as plain-text distillations, so the project stays readable without the integration.
- **No lock-in, and formats that outlive the tools.** Markdown for content, git for history, scripts anyone can read, and whichever agent the person already uses.
- **The use that motivated it** is a project of its own, to be built on this: a helper for founders, inexperienced ones especially, that keeps them focused on the most important thing to prove next and aware of everything relevant at the right level of detail.

## Direction: a desktop app

The template is becoming a downloadable, open-source desktop app (working name **Commonplace**, in `app/`) that creates, tracks and opens projects. A project stays what it is now: a plain markdown and scripts git tree, usable without the app by any agent or editor, with its internals open to anyone who wants to look.

- **Stack: Electron.** Its bundled Chromium renders the rich-text editor, whose save must return markdown byte for byte, and the web deliverables agents build in projects the same way on every OS. Tauri was the alternative; it uses each OS's own web engine, which would make those two behave differently per platform.
- **The app owns the interface; projects keep what agents and hooks need.** The workspace (editor, tree, project home page) runs from the app's own copy against any project, so every project gets the current interface whatever template version it is pinned to. `.template/` keeps what must work without the app: `AGENTS.md`, the scripts, `links.py`, the hook and the commands. Moving the workspace out of `.template/` is still to do; until then the app serves this repo's copy.
- **Home view.** The app keeps its own registry of projects (outside any repo) and finds existing ones under the home folder by their `.template-source` or `.template/AGENTS.md`. Each project gets a generated home page with metrics from its git history and its deliverables, and one click into the workspace.
- **Servers run under the app.** The app starts each project's workspace server and deliverables when needed and stops them when their window closes; deliverables open inside the app, not in a browser.
- **GitHub, across several accounts.** Publishing a project to GitHub is one step from inside the app. The app holds every GitHub account the person signs in with, knows which account each project belongs to, and uses that account for its remote.
- **An agent chat inside the app, driving the vendors' own agents.** A conversation panel beside the workspace, comparable to the Claude app and its main competitors but tuned to this way of working. Under it run the agents the person already uses (Claude Code, Codex, Gemini and others), each signed in with the person's own subscription, so the app gets their full intelligence and default behaviour, and the project's rules sit on top. Switching agent and model takes one click, and no vendor is required. Calling the providers' APIs directly is for apps with fixed workflows used by many people, which this is not; OpenRouter can come later through an open agent that supports it. The app never shows a vendor's sign-in and never reads or stores its tokens: it finds the agent the person installed and signed in to through the vendor's own flow, and runs it unmodified, the way an editor or terminal does. Anthropic's Agent SDK documentation bars third-party products from offering claude.ai login without approval and makes no exception for free ones; this design stays clear of that, and if a vendor objects anyway, its agent goes back to running beside the app, which loses nothing because the project's state is in the repo.
- **Upstreams generalise the template.** Creating a project replaces `new_project.py` and the README's copy-paste steps. Any project can be the upstream of others, the way the template is now, so starting from the template, forking someone's project and sharing one within a team use one mechanism. GitHub is the first-class host.

Open for the app:
- The name, which must not collide with anything notable. Checked and taken: Commonplace (an Electron markdown-vault app, `foolish-bandit/commonplace`, and iOS quote journals), Cairn (an Electron markdown-and-agent app, `ddutchie/cairn`, and an iOS markdown task app), Quire (the quire.io task manager), Marginalia (an Obsidian plugin and the marginalia.nu search engine). Odal is unused as a product name, but the Odal rune is a listed hate symbol (the SS used it, neo-Nazi groups still do), so it is ruled out for an international project. Allod has a pending US trademark for software (ALLOD, serial 99629578, filed February 2026 by Reinsit Inc., classes 9 and 42) and sits next to the Allods games. Odlai is taken in this space (an npm scope `@odla-ai` and GitHub projects named `odlai`). Loam is used only outside this space (smart-contract tooling, a bike app). Built on Nordic *mark* (ground, and half of markdown), these were free on the web, npm and as GitHub accounts: Egenmark (own ground) and Odlamark (cultivated ground); Arvmark (inherited ground) is free except as a GitHub account. Trademark registers and domains are not yet checked. Short English words are mostly taken, so coined or compound names are the likelier route.
- The deliverables manifest's format, and the project home page built from it.
- Bundling `uv` (and `git` where missing), signing, auto-update and release builds.
- How the app talks to each agent: one protocol for all (the Agent Client Protocol, which several agents speak natively or through adapters) or each agent's own streaming mode.
- Adopting projects that predate `.template-source` (found: two under the home folder).

## How a project relates to the template

- A project is its own git repo with its own history. `.template/` in it is a copy of the template's `.template/`, pinned to one template commit recorded in `.template-source` (address and commit, git-config format).
- The template's history is fetched into the project as a remote named `template`: fetch-only, branches as `template/*`, tags under `refs/template-tags/` (outside `refs/tags/`, so `git push --tags` never sends them). It never appears in the project's log and is never pushed to the project's `origin`.
- `uv run .template/update.py [version]` applies the changes between the pinned commit and the new one to `.template/` as a three-way patch, then commits. Local edits survive; conflicts are left for the person to resolve.
- `uv run .template/contribute.py` applies the project's `.template/`-only commits, with their messages, to a branch cut from the template's latest master and pushes it (a fork and pull request when the template is on GitHub, which is untested).

## Verifying a change

Commit your work first (the tests clone what is committed), and run from the repo root.

1. The quick tests, which the pre-commit hook also runs: `uv run .template/scripts/test_eval_tables.py`, `uv run .template/workspace/test_links.py`, and `test_gitnotes.py` in the same folder (expect `OK`). `uv run .template/workspace/test_server.py` starts the real server on a throwaway folder and checks its token and host guard and its auto-close; it takes about 10 seconds, so it is not in the hook.
2. The whole workflow: `uv run .template/scripts/test_flow.py`. It builds a bare copy of this repo to stand in for the upstream, turns a clone into a project with `new_project.py`, moves the template on upstream, and checks `update.py`, `contribute.py`, the guards (unsafe clones, a commit that mixes `.template/` with project files) and a teammate's clone. It takes about a minute, runs in a temp folder and never opens a browser.
3. Nothing here is specific to one operating system: the scripts are standard-library Python run by uv, and the tests use only git and uv. Run the flow test on Windows and Linux before relying on them there; it has only been run on macOS.

## Open

- The GitHub fork and pull-request path in `contribute.py` has never run against real GitHub.
- A fresh clone of an existing project needs `uv run .template/bootstrap.py` once, to enable the hook.

<!-- END GENERATED AGENT CONTEXT -->
