// Continue on phone: a conversation from the chat panel, reopened as an interactive Claude Code session with its
// remote on, so it carries on in the Claude phone app with its memory. Claude Code's streaming mode, which the panel
// uses, ignores the remote option, and the interactive session needs a terminal: `script` gives it one (macOS's and Linux's differ, see `scriptCommand`) that
// nobody sees. What is said on the phone lands in the same saved session, so the panel reads it back afterwards
// and carries on from there (PROJECT.md, "On a phone").
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export type PhoneEvent =
  | { kind: 'live'; url: string }
  | { kind: 'failed'; message: string }
  | { kind: 'ended' };

const plain = (s: string) => s.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(\x07|\x1b\\)|\x1b[()][A-Za-z0-9]|\x1b[=>]/g, '');

// Watches the hidden terminal's screen for the session's address, or for a question only the person can answer.
export function readScreen(text: string): PhoneEvent | null {
  const t = plain(text);
  const url = t.match(/https:\/\/claude\.ai\/code\/session_[A-Za-z0-9]+/);
  if (url) return { kind: 'live', url: url[0] };
  if (/Quick\s*safety\s*check|trust\s*this\s*folder|one\s*you\s*trust/i.test(t))
    return { kind: 'failed', message: "Claude Code hasn't been told to trust this project's folder yet. Run `claude` in the folder once, choose to trust it, then try again." };
  if (/external\s*imports/i.test(t))
    return { kind: 'failed', message: "Claude Code asks once per project whether it may load files from outside it, such as your own `~/.config/hemvist/person.md`. Run `claude` in the project's folder once and answer there, then try again." };
  if (/enter\s*to\s*confirm/i.test(t))
    return { kind: 'failed', message: "Claude Code is asking a question only you can answer. Run `claude` in the project's folder once and answer it there, then try again." };
  if (/please\s*run\s*\/login|not\s*logged\s*in|log\s*in\s*to\s*continue/i.test(t))
    return { kind: 'failed', message: 'Claude Code is not signed in. Run `claude` in a terminal and sign in there, then try again.' };
  return null;
}

// How `script` is called differs: macOS and BSD take the command after the file (`script -q /dev/null cmd args`), Linux's
// util-linux takes it as one quoted string after -c. Returns the arguments for `/bin/sh -c`.
export function scriptCommand(args: string[], platform = process.platform): string[] {
  if (platform === 'linux') {
    const quoted = args.map(a => `'${a.replace(/'/g, `'\\''`)}'`).join(' ');
    return [`sleep 2147483647 | exec script -qefc "$1" /dev/null`, 'sh', `exec ${quoted}`];
  }
  return ['sleep 2147483647 | exec script -q /dev/null "$@"', 'sh', ...args];
}

export class PhoneSession {
  private child: ChildProcess;
  private screen = '';
  private done = false;
  private timer: NodeJS.Timeout;
  constructor(cwd: string, session: string, name: string, on: (e: PhoneEvent) => void, command = 'claude') {
    // `script` refuses Node's own pipes for its input (they are sockets on macOS) but takes a shell pipe, kept open
    // by a long sleep; the sleep, `script` and Claude Code share one process group, so closing ends all three.
    if (process.platform === 'win32') { queueMicrotask(() => on({ kind: 'failed', message: 'Continuing on the phone needs a terminal that Windows does not have. Run Hemvist in WSL (Windows Subsystem for Linux) to use it.' })); this.child = spawn(process.execPath, ['-e', '0']); this.timer = setTimeout(() => {}, 0); return; }
    const args = [command, '--resume', session, '--remote-control', name, '--no-chrome', '--permission-mode', 'default'];
    this.child = spawn('/bin/sh', ['-c', ...scriptCommand(args)],
      { cwd, stdio: ['ignore', 'pipe', 'pipe'], detached: true, env: { ...process.env, TERM: 'xterm-256color' } });
    const finish = (e: PhoneEvent) => { if (this.done) return; this.done = true; clearTimeout(this.timer); on(e); };
    const read = (d: Buffer) => {
      this.screen = (this.screen + d.toString()).slice(-20000);
      const e = readScreen(this.screen);
      if (e?.kind === 'live' && !this.done) { this.done = true; clearTimeout(this.timer); on(e); }
      else if (e?.kind === 'failed') { finish(e); this.close(); }
    };
    this.child.stdout!.on('data', read);
    this.child.stderr!.on('data', read);
    this.child.on('error', err => finish({ kind: 'failed', message: `Could not start Claude Code: ${err.message}` }));
    this.child.on('exit', () => { if (this.done) on({ kind: 'ended' }); else finish({ kind: 'failed', message: 'Claude Code stopped before its remote connected.' }); });
    this.timer = setTimeout(() => {
      const tail = plain(this.screen).replace(/\s+/g, ' ').slice(-300);
      finish({ kind: 'failed', message: `Claude Code's remote did not connect within 45 seconds.${tail ? ' Its screen ended with: ' + tail : ''}` });
      this.close();
    }, 45000);
  }
  close() { try { process.kill(-this.child.pid!, 'SIGTERM'); } catch { this.child.kill(); } }
}

// The saved Claude Code session, wherever Claude Code keeps it for this folder.
export function sessionFile(session: string, home = os.homedir()): string | null {
  const root = path.join(home, '.claude', 'projects');
  if (!fs.existsSync(root)) return null;
  for (const d of fs.readdirSync(root)) {
    const f = path.join(root, d, session + '.jsonl');
    if (fs.existsSync(f)) return f;
  }
  return null;
}

// What was said in the session after a moment: the person's messages and the agent's text, in order.
export function saidSince(file: string, since: number): { who: 'user' | 'agent'; text: string }[] {
  const out: { who: 'user' | 'agent'; text: string }[] = [];
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    let m: any; try { m = JSON.parse(line); } catch { continue; }
    if ((m.type !== 'user' && m.type !== 'assistant') || m.isMeta || !m.timestamp || Date.parse(m.timestamp) <= since) continue;
    const content = m.message?.content;
    const text = typeof content === 'string' ? content
      : Array.isArray(content) ? content.filter((b: any) => b.type === 'text').map((b: any) => b.text).join('\n') : '';
    if (!text.trim() || /^<(command|local-command|system-reminder)/.test(text.trim())) continue;
    const who = m.type === 'user' ? 'user' : 'agent';
    const last = out[out.length - 1];
    if (last && last.who === who && who === 'agent') last.text += '\n\n' + text; else out.push({ who, text });
  }
  return out;
}
