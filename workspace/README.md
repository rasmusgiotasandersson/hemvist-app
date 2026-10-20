# workspace

The "mother" interface: one local web page through which a person works in a project, so they don't have to move between an agent session, deliverables and a file browser. Generic function, shipped in `.template/workspace/`; each project supplies only content. Status: first slice built (tree, editor, inbox note, create at a path); start page, manifest and triage are not.

## What it does

- **File tree.** The whole project is browsable in a tree beside the editor.
- **WYSIWYG markdown editor.** Opens and saves the project's real files. Renders markdown as you type and accepts markdown shortcuts.
- **Zero-friction capture.** A new note starts in one click with no filename and no location. It is saved to the project's inbox under a generated name (timestamp, later the first line). The agent files inbox notes into the tree, or leaves them in unstructured notes, at its own pace. Capture never asks "where does this go".
- **Creating at a chosen place is equally available.** The user decides: new file or folder anywhere in the tree, named as they like. The inbox is the default, never a requirement.
- **Start page.** Links every deliverable of the project (boards, generated documents, apps). Dashboards appear on the start page itself, or as a summary that links to a detail page.

## Design decisions

- **Local server.** A small server run with `uv run`, in line with the rest of the tooling. A page opened from disk can't write to the repo, and the server also serves the live tree.
- **Deliverables are declared in a manifest** that the project owns, not discovered by scanning. The agent adds an entry whenever it produces a deliverable.
- **The inbox is a plain folder of markdown files.** Nothing about it is special to the editor, so any tool or agent can triage it.
- **Triage is the agent's job**, defined in the process rules and runnable as a slash command, like `/consistency`.

## Running it

`uv run .template/workspace/server.py [--root DIR] [--port N]` (root defaults to the current directory, port to 8765). Standard library only; the editor (Toast UI Editor 3.2.2) loads from jsDelivr, so the page needs internet. The agent runs and restarts the server, per the process rules.

## Open questions

- **Markdown shortcuts.** Toast UI's WYSIWYG mode does not convert typed markdown such as `## ` into a heading; the Markdown tab does render live. Whether to keep it or move to an editor with input rules (Milkdown, Tiptap) is undecided.

- **Dashboards.** Whether a dashboard is a page the project builds itself, which the shell only embeds or links, or something the shell renders from data such as formula-backed tables. Embedding is the cheaper start.
- **Agent chat inside the page.** Out of the first version; revisit once the shell exists.
