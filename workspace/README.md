# workspace

The "mother" interface: one local web page through which a person works in a project, so they don't have to move between an agent session, deliverables and a file browser. Generic function, shipped in `.template/workspace/`; each project supplies only content. Status: working slice (tree, editor, inbox note, create at a path, hot reload); start page, manifest and triage are not built.

## What it does

- **File tree.** The whole project is browsable in a tree beside the editor.
- **WYSIWYG markdown editor.** Opens and saves the project's real files. Renders markdown as you type: `## ` makes a heading, `*text*` italic, `**text**` bold, lists, quotes and code likewise. A lone `*` stays a `*`. Line breaks are saved as plain newlines and files keep their trailing newline, so a round trip leaves a file as written. Only `.md` files use this editor; every other file (scripts, hooks, config) opens as plain text, byte for byte, and binary files are listed but not opened.
- **Zero-friction capture.** A new note starts in one click with no filename and no location. It is saved to the project's inbox under a generated name (timestamp, later the first line). The agent files inbox notes into the tree, or leaves them in unstructured notes, at its own pace. Capture never asks "where does this go".
- **Creating at a chosen place is equally available.** The user decides: new file or folder anywhere in the tree, named as they like. The inbox is the default, never a requirement.
- **System files are visible.** The tree shows everything except `.git` and caches, including `.template/`, `.claude/` and the process files, so the person can read or edit how the project works.
- **State and freshness.** The open file is kept in the URL hash, so a refresh returns to it; folder expansion is remembered in the browser. The page polls the server every two seconds and picks up changes made on disk (by the agent, git or another tool), unless there are unsaved edits.
- **Start page.** Links every deliverable of the project (boards, generated documents, apps). Dashboards appear on the start page itself, or as a summary that links to a detail page.

## Design decisions

- **Local server.** A small server run with `uv run`, in line with the rest of the tooling. A page opened from disk can't write to the repo, and the server also serves the live tree.
- **Deliverables are declared in a manifest** that the project owns, not discovered by scanning. The agent adds an entry whenever it produces a deliverable.
- **The inbox is a plain folder of markdown files.** Nothing about it is special to the editor, so any tool or agent can triage it.
- **Triage is the agent's job**, defined in the process rules and runnable as a slash command, like `/consistency`.

## Running it

`uv run .template/workspace/server.py [--root DIR] [--port N]` (root defaults to the current directory, port to 8765). Standard library only; the editor (Tiptap 2 with tiptap-markdown) loads from esm.sh through an import map, so the page needs internet. Tiptap's packages must share one version, or the page fails with a missing-export error. The agent runs and restarts the server, per the process rules.

## Open questions

- **Dashboards.** Whether a dashboard is a page the project builds itself, which the shell only embeds or links, or something the shell renders from data such as formula-backed tables. Embedding is the cheaper start.
- **Agent chat inside the page.** Out of the first version; revisit once the shell exists.
