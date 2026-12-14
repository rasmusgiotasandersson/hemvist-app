# Claude app sessions in the project

Rasmus's feedback, 2026-12-14: conversations held in the Claude app (Claude Code, from a Hemvist folder) should also be found in the project's Conversations and its markdown repo.

- Claude Code stores each session as a JSONL file under `~/.claude/projects/<folder-path>/`. Hemvist reads those for a project's folder and writes each as a transcript in `transcripts/conversations/`, like its own conversations, marked as from the Claude app.
- Open: whether they can also be resumed from Hemvist, and how often the import runs (on opening the Conversations view, then when a session changes).
