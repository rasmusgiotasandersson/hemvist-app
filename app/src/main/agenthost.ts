// A conversation's agent in a process of its own, so that quitting or restarting Hemvist leaves it working (PROJECT.md,
// "Chat design"). The host (serve, started by host.ts) runs the agent from agents.ts, numbers everything it reports and
// appends it to a log, and listens on a local socket. Hosts is the app's side: it launches one, and after a restart
// reads what it missed from the log and connects again. Everything about a host is in the clone's own .git, never
// committed: <conversation>.json says where it is, <run>.jsonl is its log, <conversation>.read.json how far the app
// has read, and <run>.spec what it is to do, until it has started.
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { execFileSync } from 'node:child_process';
import { startAgent, type Agent, type AgentEvent, type AgentInfo, type Mode, type ModelOpts } from './agents';

export const SPEC_ENV = 'HEMVIST_AGENT_HOST';
// With no app connected, a host whose turn is over (or whose plan waits, since its go-ahead resumes a new agent) ends
// after IDLE_MS; one waiting on a permission, which only it can be given, after WAIT_MS. A working one runs on.
export const IDLE_MS = 5 * 60_000, WAIT_MS = 24 * 60 * 60_000;

export interface HostSpec { info: AgentInfo; cwd: string; resume?: string; mode: Mode; auto: boolean; opts: ModelOpts; mark?: string; socket: string; log: string; idleMs: number; waitMs: number; first: string }
export interface HostRecord { id: string; run: string; pid: number; owner: string; folder: string; socket: string }
// One line of a host's log: something the agent reported, or `sent`, a message that started a turn.
export type Entry = { seq: number; e?: AgentEvent; sent?: true };
export type Before = { main: string; copy?: string } | null;
export type Listener = (e: AgentEvent, seq?: number) => void;

const lines = (from: NodeJS.ReadableStream, on: (m: any) => void) =>
  readline.createInterface({ input: from }).on('line', line => { let m: any; try { m = JSON.parse(line); } catch { return; } on(m); })
    .on('error', () => {});   // the socket's own handlers say what happened

// The host's side. `end` is how its process finishes once the agent is closed.
export function serve(spec: HostSpec, make: typeof startAgent = startAgent, end: () => void = () => process.exit(0)) {
  const log: Entry[] = [];
  const plans = new Set<string>(), perms = new Set<string>();
  let client: net.Socket | null = null, timer: NodeJS.Timeout | null = null, busy = false, over = false;
  let agent: Agent;
  const close = () => {
    if (over) return;
    over = true;
    if (timer) clearTimeout(timer);
    agent.close(); client?.destroy(); server.close();
    end();
  };
  const arm = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    if (client || over) return;
    const ms = !busy || plans.size ? spec.idleMs : perms.size ? spec.waitMs : null;
    if (ms !== null) timer = setTimeout(close, ms);
  };
  const add = (x: Omit<Entry, 'seq'>) => {
    const entry = { seq: log.length + 1, ...x };
    log.push(entry);
    try { fs.appendFileSync(spec.log, JSON.stringify(entry) + '\n'); } catch { /* the project is gone: the app, if there, still hears it */ }
    if (entry.e && client) client.write(JSON.stringify(entry) + '\n');
    arm();
  };
  const server = net.createServer(socket => {
    socket.on('error', () => {});
    lines(socket, m => {
      if (m.t === 'hello') {
        client?.destroy();
        client = socket;
        for (const x of log) if (x.e && x.seq > m.after) socket.write(JSON.stringify(x) + '\n');
      } else if (m.t === 'send') send(m.text);
      else if (m.t === 'stop') agent.stop();
      else if (m.t === 'answer') { plans.delete(m.id); perms.delete(m.id); agent.answer(m.id, m.option, m.feedback); }
      arm();
    });
    socket.on('close', () => { if (client === socket) { client = null; arm(); } });
  });
  const send = (text: string) => { busy = true; add({ sent: true }); agent.send(text); };
  server.on('error', close);
  agent = make(spec.info, spec.cwd, e => {
    if (e.kind === 'plan') plans.add(e.id);
    if (e.kind === 'permission') perms.add(e.id);
    if (e.kind === 'done' || e.kind === 'error') { busy = false; plans.clear(); perms.clear(); }
    add({ e });
  }, spec.resume, spec.mode, spec.auto, spec.opts, spec.mark);
  server.listen(spec.socket);
  send(spec.first);
  arm();
  return { close };
}

// The app's handle on a host: the same as an agent's, plus leaving it running.
export class Hosted implements Agent {
  private record: HostRecord | null = null;
  private socket: net.Socket | null = null;
  private queued: string[] = [];
  private gone = false;          // closed or detached by the app: nothing more is heard
  // A new host is started by the first message, which goes with it, so it is not lost if the app quits at once.
  constructor(private emit: Listener, private seen: number, private log: string, private end: (r: HostRecord) => void,
              private begin: ((first: string) => HostRecord) | null, running?: HostRecord) {
    if (running) this.attachTo(running);
  }
  private attachTo(record: HostRecord) { this.record = record; this.connect(Date.now() + 10_000); }
  private connect(until: number) {
    if (this.gone) return;
    const record = this.record!, socket = net.connect(record.socket);
    let connected = false;
    socket.on('error', () => {});
    socket.once('connect', () => {
      connected = true;
      this.socket = socket;
      socket.write(JSON.stringify({ t: 'hello', after: this.seen }) + '\n');
      for (const m of this.queued.splice(0)) socket.write(m);
      lines(socket, m => this.hear(m));
    });
    socket.once('close', () => {
      if (this.gone) return;
      if (!connected && Date.now() < until && alive(record.pid)) return void setTimeout(() => this.connect(until), 50);
      // The host is gone: what it logged and could not send is heard from the log, then the person is told.
      for (const x of readLog(this.log)) this.hear(x);
      this.emit({ kind: 'error', message: "The agent's process stopped. Your next message resumes the conversation." });
    });
  }
  private hear(x: Entry) {
    if (this.gone || !x.e || x.seq <= this.seen) return;
    this.seen = x.seq;
    this.emit(x.e, x.seq);
  }
  private write(m: unknown) {
    const line = JSON.stringify(m) + '\n';
    if (this.socket?.writable) this.socket.write(line); else this.queued.push(line);
  }
  send(text: string) {
    if (this.record) return this.write({ t: 'send', text });
    try { this.attachTo(this.begin!(text)); }
    catch (e) { this.emit({ kind: 'error', message: `Could not start the agent: ${(e as Error).message}` }); }
  }
  stop() { this.write({ t: 'stop' }); }
  answer(id: string, option: string, feedback?: string) { this.write({ t: 'answer', id, option, feedback }); }
  detach() { this.gone = true; this.socket?.end(); this.socket = null; }
  close() { this.gone = true; this.socket?.destroy(); this.socket = null; if (this.record) this.end(this.record); }
}

export const alive = (pid: number) => { if (!pid) return false; try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === 'EPERM'; } };
function readLog(file: string): Entry[] {
  let text = '';
  try { text = fs.readFileSync(file, 'utf8'); } catch { return []; }
  return text.split('\n').flatMap(l => { try { return l ? [JSON.parse(l) as Entry] : []; } catch { return []; } });   // a line half written
}
const json = <T>(file: string): T | null => { try { return JSON.parse(fs.readFileSync(file, 'utf8')) as T; } catch { return null; } };
function writeWhole(file: string, value: unknown) {
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(value));
  fs.renameSync(`${file}.tmp`, file);
}

// Where a run's socket goes: a folder only this user can open (a socket's path has to be short, so not in the project).
function socketPath(run: string) {
  if (process.platform === 'win32') return `\\\\.\\pipe\\hemvist-${run}`;
  const dir = path.join(os.tmpdir(), `hemvist-${process.getuid!()}`);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const s = fs.lstatSync(dir);
  if (!s.isDirectory() || s.uid !== process.getuid!() || s.mode & 0o077) throw new Error(`${dir} is open to others, so no agent is started through it.`);
  return path.join(dir, `${run.slice(0, 12)}.sock`);
}

export interface Found extends HostRecord { alive: boolean; busy: boolean; waits: boolean; mine: boolean }

export class Hosts {
  private folders = new Map<string, string | null>();
  // owner is the copy of Hemvist (its data folder, the same across restarts): each reconnects only to its own agents.
  // launch starts a host process for the spec in this file, and returns its pid.
  constructor(private owner: string, private launch: (specFile: string) => number,
              private end: (pid: number) => void = pid => { try { process.kill(pid, 'SIGTERM'); } catch { /* already gone */ } },
              private idleMs = IDLE_MS, private waitMs = WAIT_MS) {}

  // null for a folder that is not a git repository: its agents run inside the app.
  folder(project: string) {
    let f = this.folders.get(project);
    if (f === undefined) {
      try { f = path.resolve(project, execFileSync('git', ['rev-parse', '--git-path', 'hemvist/agents'], { cwd: project, stdio: 'pipe' }).toString().trim()); }
      catch { f = null; }
      this.folders.set(project, f);
    }
    return f;
  }
  private file(project: string, id: string, ext: string) { return path.join(this.folder(project)!, id.replace(/[^\w-]/g, '_') + ext); }
  private logFile(project: string, run: string) { return path.join(this.folder(project)!, `${run}.jsonl`); }
  private record(project: string, id: string) { return json<HostRecord>(this.file(project, id, '.json')); }

  start(project: string, id: string, info: AgentInfo, cwd: string, emit: Listener, resume?: string, mode: Mode = 'default', auto = false, opts: ModelOpts = {}, mark?: string): Hosted {
    this.forget(project, id);
    const run = crypto.randomUUID(), log = this.logFile(project, run);
    return new Hosted(emit, 0, log, r => this.stop(project, r), first => {
      fs.mkdirSync(this.folder(project)!, { recursive: true });
      const socket = socketPath(run), file = path.join(this.folder(project)!, `${run}.spec`);
      const spec: HostSpec = { info, cwd, resume, mode, auto, opts, mark, socket, log, idleMs: this.idleMs, waitMs: this.waitMs, first };
      fs.writeFileSync(file, JSON.stringify(spec));
      const record: HostRecord = { id, run, pid: this.launch(file), owner: this.owner, folder: cwd, socket };
      writeWhole(this.file(project, id, '.json'), record);
      return record;
    });
  }

  // Every host the project has a record of, any copy's. busy: its turn is not over; waits: it asks for something.
  list(project: string): Found[] {
    const folder = this.folder(project);
    if (!folder || !fs.existsSync(folder)) return [];
    return fs.readdirSync(folder).filter(n => n.endsWith('.json') && !n.endsWith('.read.json')).flatMap(n => {
      const r = json<HostRecord>(path.join(folder, n));
      if (!r?.id || !r.run) return [];
      let busy = false, waits = false;
      const entries = readLog(this.logFile(project, r.run));
      if (!entries.length) busy = true;       // still starting, on its first message
      for (const x of entries) {
        if (x.sent) busy = true;
        else if (x.e?.kind === 'done' || x.e?.kind === 'error') { busy = false; waits = false; }
        else waits = x.e?.kind === 'plan' || x.e?.kind === 'permission';
      }
      return [{ ...r, alive: alive(r.pid), busy, waits, mine: r.owner === this.owner }];
    });
  }
  // Running under another copy of Hemvist.
  other(project: string, id: string) {
    if (!this.folder(project)) return false;
    const r = this.record(project, id);
    return !!r && r.owner !== this.owner && alive(r.pid);
  }

  // Takes a host up again: what it logged since the app last read, and, if it still runs, a handle on it.
  attach(project: string, found: Found, emit: Listener): { agent: Hosted | null; missed: Entry[]; seq: number; before: Before } {
    const read = json<{ run: string; seq: number; before: Before }>(this.file(project, found.id, '.read.json'));
    const have = read?.run === found.run ? read : null;
    const log = this.logFile(project, found.run);
    const all = readLog(log), seq = all.at(-1)?.seq ?? 0;
    const agent = found.alive ? new Hosted(emit, seq, log, r => this.stop(project, r), null, found) : null;
    return { agent, missed: all.filter(x => x.seq > (have?.seq ?? 0)), seq: have?.seq ?? 0, before: have?.before ?? null };
  }
  // How far the app has read, saved with the conversation, and the heads the turn under way began at.
  mark(project: string, id: string, seq: number, before: Before) {
    const r = this.folder(project) ? this.record(project, id) : null;
    if (r) writeWhole(this.file(project, id, '.read.json'), { run: r.run, seq, before });
  }
  private stop(project: string, r: HostRecord) {
    if (alive(r.pid)) this.end(r.pid);
    if (this.record(project, r.id)?.run === r.run) this.forget(project, r.id);
    else fs.rmSync(this.logFile(project, r.run), { force: true });
  }
  // Removes what is left of a conversation's host.
  forget(project: string, id: string) {
    if (!this.folder(project)) return;
    const r = this.record(project, id);
    if (r) {
      fs.rmSync(this.logFile(project, r.run), { force: true });
      fs.rmSync(path.join(this.folder(project)!, `${r.run}.spec`), { force: true });
      if (process.platform !== 'win32') fs.rmSync(r.socket, { force: true });
    }
    for (const ext of ['.json', '.read.json']) fs.rmSync(this.file(project, id, ext), { force: true });
  }
}
