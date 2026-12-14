# Claude app sessions in the project

Rasmus's feedback, 2026-12-14: conversations held in the Claude app (Claude Code, from a Hemvist folder) should also be found in the project's Conversations and its markdown repo.

- Claude Code stores each session as a JSONL file under `~/.claude/projects/<folder-path>/`. Hemvist reads those for a project's folder and writes each as a transcript in `transcripts/conversations/`, like its own conversations, marked as from the Claude app.
- Open: whether they can also be resumed from Hemvist, and how often the import runs (on opening the Conversations view, then when a session changes).

## Outcome

`app/src/main/claudeapp.ts` reads the project's folder under `~/.claude/projects/` and turns each session into a conversation (`claudeapp-<session id>`, user and agent text and one line per tool call; thinking and tool output left out), saved to `transcripts/conversations/` with its markdown, headed "From: the Claude app". The Store runs it from `list()`, at most every 15 seconds, reading only files that changed. Sessions already held by a Hemvist conversation (same session id) are skipped, as are Hemvist's item briefs. A session is committed once it has been quiet ten minutes. On this project the first run brings in 15 sessions, some of which are other projects' work started from this folder. Not done: resuming an imported session from Hemvist's chat, and importing sessions from the other Claude apps' folders (a worktree has its own folder under `~/.claude/projects/`). The item for this plan's own session will appear once it has been quiet.
