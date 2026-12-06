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
- The name, which must not collide with anything notable. Checked and taken: Commonplace (an Electron markdown-vault app, `foolish-bandit/commonplace`, and iOS quote journals), Cairn (an Electron markdown-and-agent app, `ddutchie/cairn`, and an iOS markdown task app), Quire (the quire.io task manager), Marginalia (an Obsidian plugin and the marginalia.nu search engine). Odal is unused as a product name, but the Odal rune is a listed hate symbol (the SS used it, neo-Nazi groups still do), so it is ruled out for an international project. Allod has a pending US trademark for software (ALLOD, serial 99629578, filed February 2026 by Reinsit Inc., classes 9 and 42) and sits next to the Allods games. Odlai is taken in this space (an npm scope `@odla-ai` and GitHub projects named `odlai`). Loam is used only outside this space (smart-contract tooling, a bike app). Built on Nordic *mark* (ground, and half of markdown), these were free on the web, npm and as GitHub accounts: Egenmark (own ground) and Odlamark (cultivated ground); Arvmark (inherited ground) is free except as a GitHub account. Trademark registers and domains are not yet checked. The leading theme is symbiosis between person and agent, pictured as lichen (Swedish *lav*): two organisms living as one, without the cold or threatening ring of "cyborg", alongside the freeholder's ownership of *hemmansägare*. Kartlav (map lichen) and Hemlav (home lichen) were free on the web, npm and as GitHub accounts; Lavmark, Hemmark and Lavhem are free except as GitHub accounts. Lichen itself (the Latin word too, which is the same) is taken in this space: Lichen AI (a Cambridge company that maps teams' tacit knowledge) and The Lichen Protocol (a self-described AI operating system for startup founders). Latin lichen terms free on npm and the web, with their GitHub accounts taken: Soredia (the packets that carry both partners to start a new lichen), Usnea, Cladonia, Cetraria, Lobaria, Xanthoria, Photobiont; Thallus, Graphis and Holobiont are taken on npm. Building on *ympa* (grafting) is ruled out: it describes GitHub culture in general rather than this. Short English words are mostly taken, so coined or compound names are the likelier route.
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
