// Each conversation lives in the project, at transcripts/conversations/<date>-<title>: the .md is its transcript, plain
// markdown the person and any agent on this computer can read and search, and the .json beside it is the state the app
// shows and resumes it from, so every copy of Hemvist, and every clone the files are committed to, finds the same
// conversations (PROJECT.md, "Transcripts are plain text in the project"). The state is the app's; naming, rendering the
// markdown, committing and importing sessions are the core's (.hemvist/scripts/transcripts.py), asked of the project's own
// copy. The markdown is written from the state on every save, off the main thread and coalesced, and never read back.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import type { Conversation } from './chat';
import { runCore, runCoreSync, scriptPath } from './corescript';

export const FOLDER = 'transcripts/conversations';
// The state file beside a transcript.
export const stateFile = (transcript: string) => transcript.replace(/\.md$/, '') + '.json';
const day = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// Worth a transcript once it has something said in it: a message, or the plan item it was started from.
export const hasContent = (c: Conversation) => c.items.some(i => i.t === 'user' || i.t === 'item' || i.t === 'text');

// The file for a conversation, named by the core: the date it started and its title, with a number added when another one
// has the name. A project whose core has no transcripts.py yet still keeps the conversation, under a plain name.
export function transcriptName(dir: string, c: Conversation, taken: Set<string> = new Set()) {
  try { return runCoreSync<{ transcript: string }>(dir, 'transcripts.py', ['name', `--title=${c.title}`, `--created=${c.created}`, ...[...taken].map(t => `--taken=${t}`)]).transcript; }
  catch { return `${FOLDER}/${day(c.created)}-${c.id.replace(/[^A-Za-z0-9-]/g, '')}.md`; }
}

// Writes the conversation's transcript. One write per transcript runs at a time and a newer state replaces one still
// waiting, so a streaming reply costs one write behind it, not one per word.
const waiting = new Map<string, { dir: string; transcript: string; person: string; agent: string; input: string }>();
const running = new Map<string, Promise<void>>();
export function writeTranscript(dir: string, c: Conversation, person: string, agent: string) {
  if (!c.transcript || !fs.existsSync(scriptPath(dir, 'transcripts.py'))) return;
  const key = dir + '\0' + c.transcript;
  waiting.set(key, { dir, transcript: c.transcript, person, agent, input: JSON.stringify(c) });
  if (running.has(key)) return;
  running.set(key, (async () => {
    for (let j = waiting.get(key); j; j = waiting.get(key)) {
      waiting.delete(key);
      try { await runCore(j.dir, 'transcripts.py', ['write', `--transcript=${j.transcript}`, `--person=${j.person}`, `--agent=${j.agent}`], j.input); } catch { /* a transcript that cannot be written never stops the conversation */ }
    }
    running.delete(key);
  })());
}
// Resolves when every transcript write started so far has finished.
export async function transcriptsSettled() { while (running.size) await Promise.all([...running.values()]); }

// Transcripts are committed: the core's rule, since anyone involved in a project gets its full context. A project that
// keeps them out of git says so in its own .gitignore. The clones of earlier versions that kept them out through the
// clone's own ignore list keep the transcripts already there out, each by name (the core does it). Returns the paths kept out.
export function keepEarlierLocal(dir: string): string[] {
  try { return runCoreSync<{ kept: string[] }>(dir, 'transcripts.py', ['keep-earlier-local']).kept; } catch { return []; }
}

// Commits one conversation, its transcript and its state, alone (the core's). Resolves to an error message when the commit
// fails. `detached` hands the commit to a process that outlives the app, for when the app is closing; its result is not reported.
export async function commitTranscript(dir: string, file: string, title: string, detached = false): Promise<string | null> {
  if (!fs.existsSync(scriptPath(dir, 'transcripts.py'))) return null;
  await transcriptsSettled();
  if (detached) {
    spawn('uv', ['run', scriptPath(dir, 'transcripts.py'), 'commit', `--file=${file}`, `--title=${title}`, '--detached'], { cwd: dir, detached: true, stdio: 'ignore' }).unref();
    return null;
  }
  try { return (await runCore<{ failed: string | null }>(dir, 'transcripts.py', ['commit', `--file=${file}`, `--title=${title}`])).failed; }
  catch (e) { return (e as Error).message; }
}
