// Each conversation lives in the project, at transcripts/conversations/<date>-<title>: the .md is its transcript, plain
// markdown the person and any agent on this computer can read and search, and the .json beside it is the state the app
// shows and resumes it from, so every copy of Hemvist, and every clone the files are committed to, finds the same
// conversations (PROJECT.md, "Transcripts are plain text in the project"). The markdown is written from the state on
// every save and never read back. Both are committed, each conversation when it goes quiet (chat.ts), unless the
// project's own .gitignore keeps them out.
import fs from 'node:fs';
import path from 'node:path';
import { execFile, execFileSync, spawn } from 'node:child_process';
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
  if (c.source === 'claude-app') head.push('- From: the Claude app (Claude Code), brought in from its saved session');
  if (item?.t === 'item') {
    const plan = c.plan ?? planLink(item.text);
    head.push(`- Plan item: ${withoutPlanLink(item.text).split(/\s+→\s+/)[0]}${plan ? ` ([plan](../../${plan}))` : ''}`);
  }
  const out = [head.join('\n')];
  let who = '';
  const say = (w: string, text: string) => { if (who !== w) { out.push(`**${w}**`); who = w; } out.push(text); };
  for (const i of c.items) {
    switch (i.t) {
      case 'user': say(person || 'You', [i.text.trim(), i.files && `Attached: ${i.files.map(f => `\`${f.path}\``).join(', ')}`].filter(Boolean).join('\n\n')); break;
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

// Transcripts are committed: the core's rule, since anyone involved in a project gets its full context. A project that
// keeps them out of git says so in its own .gitignore. Earlier versions of the app kept transcripts/ out of git through
// the clone's own ignore list (.git/info/exclude), on the understanding that they stay on this computer; the first time
// the app meets such a clone, the transcripts already there stay out, each listed there by name, and only new ones are
// committed. Returns the paths kept out.
const NOTE = '# Hemvist: transcripts stay on this computer (person.md, "Commit transcripts")', LINE = '/transcripts/';
const KEPT = '# Hemvist: transcripts written before they were committed by default stay on this computer';
export function keepEarlierLocal(dir: string): string[] {
  let f: string;
  try { f = path.resolve(dir, execFileSync('git', ['rev-parse', '--git-path', 'info/exclude'], { cwd: dir, stdio: 'pipe' }).toString().trim()); }
  catch { return []; }                    // not a git repository
  if (!fs.existsSync(f)) return [];
  const lines = fs.readFileSync(f, 'utf8').split('\n'), at = lines.indexOf(NOTE);
  if (at < 0 || lines[at + 1] !== LINE) return [];
  lines.splice(at, 2);
  const tracked = new Set(execFileSync('git', ['ls-files', '-z', '--', 'transcripts'], { cwd: dir, stdio: 'pipe' }).toString().split('\0').filter(Boolean));
  const walk = (rel: string): string[] => {
    const p = path.join(dir, rel);
    if (!fs.existsSync(p)) return [];
    return fs.statSync(p).isDirectory() ? fs.readdirSync(p).flatMap(n => walk(`${rel}/${n}`)) : tracked.has(rel) ? [] : [rel];
  };
  const kept = walk('transcripts');
  if (kept.length) lines.push(KEPT, ...kept.map(r => '/' + r.replace(/([*?[\]!#\\ ])/g, '\\$1')));
  fs.writeFileSync(f, lines.join('\n').replace(/\n*$/, '\n'));
  return kept;
}

// Commits one conversation, its transcript and its state, alone: other staged or changed files are left as they are,
// and the pre-commit hook still runs. What git ignores (the project's own .gitignore, or a transcript kept on this
// computer) stays uncommitted. Resolves to an error message when the commit fails. `detached` hands the commit to a git
// that outlives the app, for when the app is closing; its result is not reported.
export function commitTranscript(dir: string, file: string, title: string, detached = false): Promise<string | null> {
  const now = (...a: string[]) => {
    try { return { code: 0, out: execFileSync('git', a, { cwd: dir, stdio: 'pipe' }).toString() }; }
    catch (e) { const x = e as { status?: number; stdout?: Buffer; stderr?: Buffer }; return { code: x.status ?? 1, out: String(x.stdout ?? '') + String(x.stderr ?? '') }; }
  };
  const files = [file, stateFile(file)].filter(f => fs.existsSync(path.join(dir, f)) && now('check-ignore', '-q', '--', f).code !== 0);
  if (!files.length || !now('status', '--porcelain', '--', ...files).out.trim()) return Promise.resolve(null);   // nothing new since the last commit
  const message = `${now('cat-file', '-e', `HEAD:${files[0]}`).code ? 'Add' : 'Update'} conversation: ${title}`;
  if (detached) {
    spawn('sh', ['-c', 'git add -- "$@" && git commit -q -m "$HEMVIST_MESSAGE" -- "$@"', 'sh', ...files],
      { cwd: dir, detached: true, stdio: 'ignore', env: { ...process.env, HEMVIST_MESSAGE: message } }).unref();
    return Promise.resolve(null);
  }
  const git = (...a: string[]) => new Promise<{ code: number; out: string }>(res =>
    execFile('git', a, { cwd: dir, encoding: 'utf8', maxBuffer: 16 << 20 }, (e, so, se) => res({ code: e ? (typeof e.code === 'number' ? e.code : 1) : 0, out: (so ?? '') + (se ?? '') })));
  return (async () => {
    await git('add', '--', ...files);
    const r = await git('commit', '-q', '-m', message, '--', ...files);
    return r.code ? (r.out.trim().split('\n').filter(Boolean).at(-1) ?? 'git commit failed').slice(0, 200) : null;
  })();
}
