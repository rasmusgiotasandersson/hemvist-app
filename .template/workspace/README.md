# workspace

The "mother" interface: one local web page through which a person works in a project, so they don't have to move between an agent session, deliverables and a file browser. Generic function, shipped in `.template/workspace/`; each project supplies only content. Status: working slice (tree, editor, notes, links, rename, create at a path, hot reload); start page and manifest are not built.

## What it does

- **File tree.** The whole project is browsable in a tree beside the editor.
- **Markdown files open as rich text; a `Rich | Text` switch in the header shows the markdown itself.** The choice is remembered. The rich view renders headings, lists, quotes, code, links and checklists as you type, and what it saves is always the markdown, byte for byte as written: files keep their delimiters (`-` or `*` bullets, `*x*` or `_x_`), trailing newline, front matter and line breaks, so a round trip leaves a file untouched. Every markdown file in this repo is checked this way.
- **Typing markdown shorthands formats, and the way back is as easy.** `#`, `##`, `###` and a space make a heading (Backspace at its start makes it a paragraph again); `**x**`, `*x*`, `~~x~~` and backticks give bold, italic, strikethrough and code; `-`, `1.`, `[ ]` and `>` start a bullet list, numbered list, checklist and quote; three backticks start a code block. A toolbar offers the same toggles, with the keyboard shortcut in each button's tooltip (for example `Cmd+B`, `Cmd+Alt+1`). Pasted markdown becomes rich text, and copied rich text becomes markdown.
- **What the rich view does not edit.** Tables and HTML comments (such as a table's formula block) are kept as raw markdown and shown rendered but not editable; double-click one to edit the file as text. A file the rich view would still not return exactly as written is shown read-only with an "Edit as text" button, so opening a file never changes it. Every other file (scripts, hooks, config) opens as plain text, byte for byte, and binary files are listed but not opened.
- **Zero-friction capture.** A new note starts in one click with no filename and no location. It is created as `notes/untitled.md` and renamed from its first line once there is a second line of content, or when the person leaves it, so `Pricing ideas for Q4` becomes `notes/pricing-ideas-for-q4.md`. Only notes still called `untitled` are renamed this way; after that the name is stable. The agent may rename a note to something that fits it better, with `links.py` below. Nothing is left for the person to file.
- **Creating at a chosen place is equally available.** The user decides: new file or folder anywhere in the tree, named as they like. `notes/` is the default, never a requirement.
- **Links between documents.** `Cmd+K` or typing `[[` opens a picker of the project's markdown files and inserts a link; clicking a link opens its target in the workspace. Links are stored as plain relative markdown links (`[text](../notes/pricing.md)`), so they work in git, other editors and for agents. Renaming or moving a file or folder (the Rename button, or `uv run .template/workspace/links.py OLD NEW`) rewrites every link to it in every markdown file, and the links inside a moved file, so none break. Renaming with plain `mv` or `git mv` does not.
- **Tree priorities, in order:** the tree shows the real structure; the project root is kept uncluttered by moving things into real folders; names starting with `.` are shown greyed out; names that don't start with `.` are never greyed. The paragraph below is the first of these.
- **The tree is the folder as it is on disk.** Every file and folder is listed where it really is, dotfiles included, with folders first and names sorted. Nothing is regrouped or renamed. Heavy folders (`.git`, `.venv`, `node_modules`, `__pycache__`) are listed too but their contents load only when the person opens them. Decluttering is done by moving things into real folders, never by showing a different structure than the one on disk.
- **Light and dark themes.** A button in the header switches between them. Until it is used, the page follows the system setting; after that, the choice is remembered in the browser. The light theme is a soft warm off-white rather than pure white and black; the dark theme is a deep slate with a bright accent. Text and selection colours are chosen for contrast (body text stays above 13:1, muted text above 5:1).
- **The page lies on a background of a slightly different shade, in both themes.** An `Aa` button in the header opens page width (narrow, medium, wide, full) and text alignment (left, center, right, justify). These are view settings kept in the browser, never written into the markdown. Lists stay left-aligned when text is centered or right-aligned, and code blocks and tables always do.
- **State and freshness.** The open file is kept in the URL hash, so a refresh returns to it; folder expansion is remembered in the browser. The page polls the server every two seconds and picks up changes made on disk (by the agent, git or another tool), unless there are unsaved edits.
- **Start page.** Links every deliverable of the project (boards, generated documents, apps). Dashboards appear on the start page itself, or as a summary that links to a detail page.

## Design decisions

- **Local server.** A small server run with `uv run`, in line with the rest of the tooling. A page opened from disk can't write to the repo, and the server also serves the live tree.
- **Deliverables are declared in a manifest** that the project owns, not discovered by scanning. The agent adds an entry whenever it produces a deliverable.
- **Notes are a plain folder of markdown files.** Nothing about it is special to the editor, so any tool or agent can read, rename or reorganise them.

## Running it

`uv run .template/workspace/server.py [--root DIR] [--port N] [--open]` (root defaults to the current directory; the port defaults to a free one, so projects never collide; `--open` opens the browser, and only when started from a terminal, so agents and tests never pop up tabs; `NO_OPEN=1` forces it off). Standard library only; the editor (Tiptap 2 with tiptap-markdown) loads from esm.sh through an import map, so the page needs internet. Tiptap's packages must share one version, or the page fails with a missing-export error. The agent runs and restarts the server, per the process rules.

## Open questions

- **Dashboards.** Whether a dashboard is a page the project builds itself, which the shell only embeds or links, or something the shell renders from data such as formula-backed tables. Embedding is the cheaper start.
- **Agent chat inside the page.** Out of the first version; revisit once the shell exists.
