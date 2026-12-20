# Hemvist

The desktop app for projects that carry Hemvist core (the `.hemvist/` folder). It lists your projects, finds the ones already on your computer, and opens each in a window whose file tree, editor and overview (from its git history, its deliverables and its README) run inside the app. The direction and what is still open are in [PROJECT.md](../PROJECT.md).

## Run it from source

Needs Node 22.12 or newer, git and uv; `npm start` and `npm run dev` check for them first (`scripts/check-tools.mjs`) and say how to install what is missing. From this folder:

```bash
npm install
npm start
```

`npm start` builds the app and runs the build; `npm run dev` runs it with the pages reloading as you edit them. `npm test` runs the unit tests and `npm run typecheck` checks the types.

`npm run release` builds Hemvist as an app of its own, `Hemvist.app`, and installs it in `~/Applications`, replacing an earlier one (macOS only for now, unsigned, for this computer). That is the copy to use every day: it changes only when you run `release` again, so work on Hemvist never restarts the Hemvist you work in. The copy run from source (`npm run dev`, `npm start`) keeps its data in a folder of its own, `Hemvist Dev` beside the everyday `Hemvist` in the app data folder, starting from a copy of the everyday project list, so restarting it leaves the everyday app's own state alone. Deliverables are the exception: they keep their browser storage and running records in the everyday folder, so one opened from the dev copy has the same data as from the everyday app.

## How it is put together

It is TypeScript, built with electron-vite; the pages use React, and everything they need is bundled, so the app works offline.

- `src/main/`: the Electron main process, the only part that touches the disk or runs commands, and only for folders in the registry.
  - `index.ts`: the entry. It starts a deliverable's own process (`standalone.ts`) when launched with `--hemvist-deliverable=`, and the app (`hemvist.ts`) otherwise.
  - `hemvist.ts`: the home window, one window per project, and the calls the pages may make (the chat's among them).
  - `projects.ts`: the registry (`projects.json` in the app's data folder, or in `HEMVIST_DATA` when set), finding projects under the home folder by their `.hemvist/AGENTS.md` (or an older layout, `.soredia/` or `.template/`), and reading a project's state from git.
  - `chat.ts`: the conversations: each one's items, saved session and state, the agent started for it and shut down when idle, the plan pages written ahead, and committing transcripts. `agents.ts` finds the agents the person has installed and talks to them (Claude Code's streaming mode, and ACP for the others); `claudeapp.ts` and `transcript.ts` ask the project's `.hemvist/scripts/transcripts.py` to bring in Claude Code sessions, name, write as markdown and commit a conversation; `attachments.ts` saves the files attached to a message.
  - `agenthost.ts` and `host.ts`: each conversation's agent in a process of its own (this same program run as plain Node), so quitting or restarting Hemvist leaves it working. The host logs what the agent reports and listens on a local socket only the person's user can open; the app starts it, and on its next start reads what it missed and connects again. Its records are in the clone's `.git/hemvist/agents/`.
  - `copies.ts`: the project's working copies (git worktrees made by the core's `task.py`): listing them with how far ahead each is, their diff, and merging one through the core's own script, for the board's Review column.
  - `plan.ts` and `planlink.ts`: the board's plan and the changes made on it, each asked of the project's own `.hemvist/scripts/plan.py` (the format and every change to `PLAN.md` and `DONE.md` are the core's), and the matching of an item to its plan link; `corescript.ts` runs a core script of the project and reads its answer, and states which contract numbers of core the app supports (`corescript.test.ts` checks each command it runs is in `.hemvist/contract.md`); `decisions.ts` reads `DECISIONS.md`.
  - `person.ts`: the person's own settings in `~/.config/hemvist/person.md`. `phone.ts`: handing a conversation to the Claude phone app.
  - `workspace.ts`: the workspace's backend: the tree, reading and saving files (refusing a save when the file changed since it was read), new files and notes, deleting, renaming, and committing notes. The page calls it as `/api/...` through the preload bridge; there is no server.
  - `core.ts` and `python/core_bridge.py`: one long-running Python process that runs the core's own scripts (`eval_tables.py` for formula tables, `links.py` for renames and what links to a file), so the app and agents share one implementation.
  - `create.ts`: making a new project from an upstream: it copies the upstream's core into a folder built beside the destination and runs that core's `start.py` (the pin, the starter files and one commit, as `new_project.py` does), moving the folder into place only when it has worked.
  - `github.ts`: the guided way to put a project on GitHub for a person who knows nothing about git: where they are (no `gh`, signed out, signed in), installing GitHub's own program (through Homebrew where it exists), signing in on the web through it (the app never sees a token), creating a repository (private, private for now and public later, or public) with the first push, and making one public later.
  - `remote.ts`: backing a project up to a git address of any host or a folder (the overview's optional step), by plain `git remote` and `git push`.
  - `coreupdate.ts`: whether a project's core is behind its upstream, what the update would change, and applying it, all by the project's own `.hemvist/update.py` (`--status`, `--auto`, the same checks agents run); the app keeps its own check only for a project whose `update.py` predates those, so that an old core can still update itself.
  - `deliverables.ts`: reads `deliverables.toml` and launches each deliverable as an app of its own (after the person allows its command once), on a port it keeps between runs; it finds running ones again after Hemvist restarts and can stop them.
  - `standalone.ts`: a deliverable's own process, launched by Hemvist from the same program. It opens the window, runs the command and stops it with everything it started when the window closes.
- `src/preload/index.ts`: the only bridge between the pages and the main process.
- `src/renderer/`: the pages. `home/` is the project list, `project/` the project window, and `workspace/` the editor and overview that fill it.

The tests (`*.test.ts`, run by Vitest) build throwaway projects and call the backend the way the page does, the core's Python included.
