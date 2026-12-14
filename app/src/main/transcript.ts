// Each conversation lives in the project, at transcripts/conversations/<date>-<title>: the .md is its transcript, plain
// markdown the person and any agent on this computer can read and search, and the .json beside it is the state the app
// shows and resumes it from, so every copy of Hemvist, and every clone the files are committed to, finds the same
// conversations (PROJECT.md, "Transcripts are plain text in the project"). The markdown is written from the state on
// every save and never read back. transcripts/ is kept out of git through the clone's own .git/info/exclude unless the
// person's settings commit transcripts, which then happens when they leave a conversation.
import fs from 'node:fs';
import path from 'node:path';
import { execFile, execFileSync } from 'node:child_process';
import type { Conversation } from './chat';
import { planSlug, withoutPlanLink, planLink } from './planlink';

export const FOLDER = 'transcripts/conversations';
// The state file beside a transcript.
export const stateFile = (transcript: string) => transcript.replace(/\.md$/, '') + '.json';
const day = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// Worth a transcript once it has something said in it: a message, or the plan item it was started from.
export const hasContent = (c: Conversation) => c.items.some(i => i.t === 'user' || i.t === 'item' || i.t === 'text');

// The file for a conversation: the date it started and its title, with a number added when another one has the name
// (its transcript or its state).
export function transcriptName(dir: string, c: Conversation, taken: Set<string> = new Set()) {
  const base = `${FOLDER}/${day(c.created)}-${planSlug(c.title)}`;
  for (let n = 1; ; n++) {
    const f = `${base}${n > 1 ? '-' + n : ''}.md`;
    if (!taken.has(f) && !fs.existsSync(path.join(dir, f)) && !fs.existsSync(path.join(dir, stateFile(f)))) return f;
  }
}

const quote = (t: string) => t.trim().split('\n').map(l => l ? '> ' + l : '>').join('\n');
// The conversation as it reads in the panel: who said what, tool calls one line each, permissions and plans with the
// answer given, commits and notes. The brief that opens an item's conversation is never in it; the header names the item.
export function transcriptMarkdown(c: Conversation, person: string, agent: string) {
  const item = c.items.find(i => i.t === 'item');
  const head = [`# ${c.title}`, '', `- Date: ${day(c.created)}`, `- Taking part: ${person || 'the person'}, ${agent}`];
  if (item?.t === 'item') {
    const plan = c.plan ?? planLink(item.text);
    head.push(`- Plan item: ${withoutPlanLink(item.text).split(/\s+→\s+/)[0]}${plan ? ` ([plan](../../${plan}))` : ''}`);
  }
  const out = [head.join('\n')];
  let who = '';
  const say = (w: string, text: string) => { if (who !== w) { out.push(`**${w}**`); who = w; } out.push(text); };
  for (const i of c.items) {
    switch (i.t) {
      case 'user': say(person || 'You', i.text.trim()); break;
      case 'text': if (i.text.trim()) say(agent, i.text.trim()); break;
      case 'tool': say(agent, `- ${i.title}${i.status === 'failed' ? ' (failed)' : ''}`); break;
      case 'perm': say(agent, `Asked to run ${i.title}${i.detail ? `: ${i.detail}` : ''}. ${i.answer ? `Answer: ${i.answer}.` : 'Not answered.'}`); break;
      case 'plan': say(agent, `Plan presented:\n\n${quote(i.text)}\n\n${i.answer ? `Answer: ${i.answer}.` : 'Waiting for the go-ahead.'}`); break;
      case 'commit': say(agent, `Commit \`${i.sha}\` ${i.subject}`); break;
      case 'note': out.push(`_${i.text.trim()}_`); who = ''; break;
    }
  }
  // Consecutive tool lines read as one list.
  return out.join('\n\n').replace(/(^- .*)\n\n(?=- )/gm, '$1\n') + '\n';
}

export function writeTranscript(dir: string, c: Conversation, person: string, agent: string) {
  if (!c.transcript) return;
  const f = path.join(dir, c.transcript);
  const text = transcriptMarkdown(c, person, agent);
  try { if (fs.readFileSync(f, 'utf8') === text) return; } catch { /* not written yet */ }
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text);
}

// Keeps transcripts/ out of git, or lets git see it, through this clone's own ignore list (.git/info/exclude), which
// is outside the repo's files: the choice stays the person's and needs no commit.
const NOTE = '# Hemvist: transcripts stay on this computer (person.md, "Commit transcripts")', LINE = '/transcripts/';
export function excludeTranscripts(dir: string, exclude: boolean) {
  let f: string;
  try { f = path.resolve(dir, execFileSync('git', ['rev-parse', '--git-path', 'info/exclude'], { cwd: dir, stdio: 'pipe' }).toString().trim()); }
  catch { return; }                       // not a git repository: nothing to ignore
  const text = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
  const lines = text.split('\n'), at = lines.indexOf(NOTE);
  const has = at >= 0 && lines[at + 1] === LINE;
  if (exclude === has) return;
  fs.mkdirSync(path.dirname(f), { recursive: true });
  if (exclude) fs.writeFileSync(f, text.replace(/\n*$/, text ? '\n' : '') + NOTE + '\n' + LINE + '\n');
  else { lines.splice(at, 2); fs.writeFileSync(f, lines.join('\n')); }
}

// Commits one conversation, its transcript and its state, alone: other staged or changed files are left as they are,
// and the pre-commit hook still runs. Resolves to an error message when the commit fails.
export function commitTranscript(dir: string, file: string, title: string): Promise<string | null> {
  const git = (...a: string[]) => new Promise<{ code: number; out: string }>(res =>
    execFile('git', a, { cwd: dir, encoding: 'utf8', maxBuffer: 16 << 20 }, (e, so, se) => res({ code: e ? (typeof e.code === 'number' ? e.code : 1) : 0, out: (so ?? '') + (se ?? '') })));
  return (async () => {
    const files = [file, stateFile(file)].filter(f => fs.existsSync(path.join(dir, f)));
    if (!files.length) return null;
    if (!(await git('status', '--porcelain', '--', ...files)).out.trim()) return null;   // nothing new since the last commit
    const tracked = !(await git('cat-file', '-e', `HEAD:${files[0]}`)).code;
    await git('add', '--', ...files);
    const r = await git('commit', '-q', '-m', `${tracked ? 'Update' : 'Add'} conversation: ${title}`, '--', ...files);
    return r.code ? (r.out.trim().split('\n').filter(Boolean).at(-1) ?? 'git commit failed').slice(0, 200) : null;
  })();
}
