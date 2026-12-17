// Sessions held in the Claude app (Claude Code) from a project's folder, brought into the project as conversations.
// Claude Code keeps each session as a JSONL file under ~/.claude/projects/<folder>/, the folder's path with every
// character outside letters and digits replaced by "-". The project's working copies have folders of their own, read
// too. Each one becomes a conversation in transcripts/conversations/
// like any other (id "claudeapp-<session>", so a later import updates it in place); the sessions Hemvist's own chat
// started are already conversations, found by their session id, and are left alone. Tool results and the agent's
// thinking are left out: a transcript says who said what and what was done, as the panel's own conversations do.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Conversation, Item } from './chat';

export const claudeFolder = (dir: string, home = path.join(os.homedir(), '.claude', 'projects')) => path.join(home, dir.replace(/[^A-Za-z0-9]/g, '-'));

const cleanUser = (t: string) => t.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').replace(/<pasted_content[^>]*>|<\/pasted_content[^>]*>/g, '').trim();
const hint = (name: string, input: any) => {
  const v = input?.command ?? input?.file_path ?? input?.path ?? input?.pattern ?? input?.query ?? input?.description ?? input?.url ?? '';
  return `${name}${v ? ' ' + String(v).replace(/\s+/g, ' ').slice(0, 100) : ''}`;
};

// One session file as a conversation, or null when nothing was said in it or it did not come from the Claude app (Hemvist's own chat runs Claude Code as another entry point).
export function sessionToConversation(file: string): Conversation | null {
  const id = path.basename(file, '.jsonl');
  const items: Item[] = [], failed = new Set<string>();
  let title = '', first = 0, last = 0, entry = '';
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  const parsed: any[] = [];
  for (const l of lines) { try { parsed.push(JSON.parse(l)); } catch { /* a partial last line while the session is running */ } }
  for (const d of parsed) if (d.type === 'user' && Array.isArray(d.message?.content)) for (const b of d.message.content) if (b.type === 'tool_result' && b.is_error) failed.add(b.tool_use_id);
  for (const d of parsed) {
    if (d.type === 'custom-title' && d.customTitle) title = d.customTitle;
    if (!['user', 'assistant'].includes(d.type) || d.isSidechain || d.isMeta) continue;
    entry ||= d.entrypoint ?? '';
    const t = Date.parse(d.timestamp); if (t) { first ||= t; last = t; }
    const c = d.message?.content;
    const blocks: any[] = typeof c === 'string' ? [{ type: 'text', text: c }] : Array.isArray(c) ? c : [];
    for (const b of blocks) {
      if (d.type === 'user' && b.type === 'text') { const x = cleanUser(b.text); if (x) items.push({ t: 'user', text: x, at: Date.parse(d.timestamp) || undefined }); }
      else if (d.type === 'assistant' && b.type === 'text' && b.text.trim()) items.push({ t: 'text', text: b.text.trim(), at: Date.parse(d.timestamp) || undefined });
      else if (d.type === 'assistant' && b.type === 'tool_use') items.push({ t: 'tool', id: b.id, title: hint(b.name, b.input), status: failed.has(b.id) ? 'failed' : 'done' });
    }
  }
  if (entry !== 'claude-desktop' || !items.some(i => i.t === 'user')) return null;     // Hemvist's own chat, or nothing said
  const firstUser = items.find(i => i.t === 'user') as Extract<Item, { t: 'user' }>;
  if (firstUser.text.startsWith('This conversation is about one item in PLAN.md')) return null;   // the brief Hemvist gives an item's agent
  return { id: 'claudeapp-' + id, agent: 'claude', source: 'claude-app', title: title || firstUser.text.split('\n')[0].slice(0, 70), created: first || Date.now(), updated: last || first || Date.now(), session: id, items };
}

// Brings in every session of the project's folder that is new or has changed since it was last read. `have` is what the
// project already holds, by conversation id; the sessions Hemvist's own chat started are skipped by their session id.
// Returns the conversations to save.
export function importSessions(dir: string, have: Conversation[], seen: Map<string, number>, home?: string): Conversation[] {
  // Sessions held in the project's working copies count too, the core's (.worktrees/) and the Claude app's own
  // (.claude/worktrees/). Claude Code keeps them after the copy is removed.
  const main = claudeFolder(dir, home), all = path.dirname(main), slug = path.basename(main);
  if (!fs.existsSync(all)) return [];
  const folders = fs.readdirSync(all).filter(n => n === slug || n.startsWith(slug + '--worktrees-') || n.startsWith(slug + '--claude-worktrees-'));
  const own = new Set(have.filter(c => !c.source && c.session).map(c => c.session));
  const out: Conversation[] = [];
  for (const f of folders.flatMap(d => fs.readdirSync(path.join(all, d)).filter(n => n.endsWith('.jsonl')).map(n => path.join(all, d, n)))) {
    const id = path.basename(f, '.jsonl'), m = fs.statSync(f).mtimeMs;
    if (own.has(id) || seen.get(f) === m) continue;
    seen.set(f, m);
    try { const c = sessionToConversation(f); if (c) out.push(c); } catch { /* unreadable: skipped */ }
  }
  return out;
}
