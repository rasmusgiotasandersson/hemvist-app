// A project's deliverables: what its deliverables.toml declares, and running each as an app of its own. Hemvist
// launches a separate process per deliverable (standalone.ts), which opens its window, starts its command on a port it
// keeps between runs, and stops the command (with everything it started) when its window closes. Quitting or restarting
// Hemvist leaves it running; Hemvist finds it again by the record it leaves in Hemvist's data folder.
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import type { ChildProcess } from 'node:child_process';
import { parse } from 'smol-toml';
import { displayName, type Registry } from './projects';

export const MANIFEST = 'deliverables.toml';

// A deliverable is one of the project's main outputs, the thing it exists to make, such as an app or a site. A report
// (an analysis, a proposal, a board made along the way) is declared the same way under [[report]], and the overview
// lists it lower down and smaller. Indexes run across both lists, deliverables first.
type Base = { index: number; name: string; report: boolean };
export type Deliverable =
  | Base & { error: string }
  | Base & { description: string; kind: 'run'; run: string; cwd: string; path: string; port?: number }
  | Base & { description: string; kind: 'doc'; open: string }
  | Base & { description: string; kind: 'page'; open: string };

/* The format, in the project's root:
     [[deliverable]]
     name = "Planner"
     description = "The web app"            # optional
     run = "npm run dev -- --port {port}"   # a command that serves it; {port} is a free port chosen for it
     cwd = "web"                            # optional, where the command runs
     path = "/"                             # optional, the page to open on the served address
     port = 8791                            # instead of {port}, for a server that always uses one port
   or, instead of run:
     open = "app/index.html"                # a file to open as it is: a page, or a markdown document */
export function deliverables(root: string): { items: Deliverable[]; manifest: boolean; error?: string } {
  const f = path.join(root, MANIFEST);
  if (!fs.existsSync(f)) return { items: [], manifest: false };
  let data: any;
  try { data = parse(fs.readFileSync(f, 'utf8')); }
  catch (e: any) { return { items: [], manifest: true, error: `${MANIFEST} could not be read: ${String(e.message).split('\n')[0]}` }; }
  const arr = (x: unknown) => Array.isArray(x) ? x : [];
  const list = [...arr(data.deliverable).map(d => [d, false] as const), ...arr(data.report).map(d => [d, true] as const)];
  const items: Deliverable[] = list.map(([d, report]: readonly [any, boolean], index: number): Deliverable => {
    const name = d && typeof d === 'object' && d.name ? String(d.name) : `entry ${index + 1}`;
    if (!d || typeof d !== 'object' || !d.name || Boolean(d.run) === Boolean(d.open)) return { index, name, report, error: 'needs a name and exactly one of run or open' };
    const description = String(d.description ?? '');
    if (d.open) return /\.(md|markdown)$/i.test(String(d.open)) ? { index, name, report, description, kind: 'doc', open: String(d.open) } : { index, name, report, description, kind: 'page', open: String(d.open) };
    if ('port' in d && !(Number.isInteger(d.port) && d.port > 0 && d.port < 65536)) return { index, name, report, error: 'port must be a number from 1 to 65535' };
    return { index, name, report, description, kind: 'run', run: String(d.run), cwd: String(d.cwd ?? '.'), path: String(d.path ?? '/'), ...('port' in d ? { port: d.port } : {}) };
  });
  return { items, manifest: true };
}

// A free port: `want` if it is free, otherwise any.
const freePort = (want = 0): Promise<number> => new Promise((resolve, reject) => {
  const s = net.createServer();
  s.once('error', e => want ? freePort(0).then(resolve, reject) : reject(e));
  s.listen(want, '127.0.0.1', () => { const { port } = s.address() as net.AddressInfo; s.close(() => resolve(port)); });
});
const isFree = (port: number): Promise<boolean> => new Promise(resolve => {
  const s = net.createServer().once('error', () => resolve(false)).listen(port, '127.0.0.1', () => s.close(() => resolve(true)));
});

// Resolves once something answers on the port; rejects if the process ends first or it takes too long.
export function whenServing(port: number, child: ChildProcess, ms = 180000): Promise<void> {
  return new Promise((resolve, reject) => {
    const until = Date.now() + ms;
    child.once('exit', code => reject(new Error(`it stopped before serving (exit code ${code})`)));
    const tryIt = () => {
      const sock = net.connect(port, '127.0.0.1');
      sock.once('connect', () => { sock.destroy(); resolve(); });
      sock.once('error', () => { sock.destroy(); Date.now() > until ? reject(new Error('it did not start serving in time')) : setTimeout(tryIt, 400); });
    };
    tryIt();
  });
}

// What a deliverable's own process is told when Hemvist launches it, passed on its command line after FLAG.
export const FLAG = '--hemvist-deliverable=';
export type Spec = {
  name: string; title: string; dir: string; index: number;
  data: string;          // its own data folder, which is also what keeps it to one copy
  record: string;        // the file it writes while it runs, so Hemvist can find it after a restart
  legacy?: string;       // where deliverables kept their browser storage when they ran inside Hemvist, copied in once
  icon?: string;
  show: { focus: true } | { file: string } | { url: string } | { run: string; cwd: string; port: number; path: string };
};
// What a running deliverable's process writes to its record.
export type Running = { pid: number; dir: string; index: number; port?: number };

// What the runner needs from Electron, passed in so this file stays testable without it.
export interface Ui {
  launch(spec: Spec): void;
  confirm(message: string, detail: string): Promise<boolean>;
}

const alive = (pid: number) => { try { process.kill(pid, 0); return true; } catch (e: any) { return e.code === 'EPERM'; } };

export class Runner {
  // home is Hemvist's own data folder: deliverables/<id> holds each one's data, running/<id>.json each running one's record.
  constructor(private registry: Registry, private ui: Ui, private home: string, private icon?: string) {}

  private id = (dir: string, index: number) => crypto.createHash('sha256').update(`${dir}#${index}`).digest('hex').slice(0, 16);
  private recordFile = (id: string) => path.join(this.home, 'running', `${id}.json`);

  // The deliverables of a project whose process is still running. Records left by one that ended without cleaning up go.
  running(dir?: string): Running[] {
    const folder = path.join(this.home, 'running');
    if (!fs.existsSync(folder)) return [];
    const out: Running[] = [];
    for (const f of fs.readdirSync(folder).filter(f => f.endsWith('.json'))) {
      let r: Running;
      try { r = JSON.parse(fs.readFileSync(path.join(folder, f), 'utf8')); } catch { continue; }   // being written right now
      if (!Number.isInteger(r.pid) || !alive(r.pid)) { fs.rmSync(path.join(folder, f), { force: true }); continue; }
      if (dir === undefined || r.dir === dir) out.push(r);
    }
    return out;
  }

  async openOne(dir: string, d: Deliverable) {
    if ('error' in d || d.kind === 'doc') return;
    const id = this.id(dir, d.index);
    const spec = (show: Spec['show']): Spec => ({ name: d.name, title: `${d.name} — ${displayName(dir)}`, dir, index: d.index, show, icon: this.icon,
      data: path.join(this.home, 'deliverables', id), record: this.recordFile(id), legacy: path.join(this.home, 'Partitions', 'deliverables') });
    // One that is already running comes to the front: launching it again only wakes the copy that runs.
    if (this.running(dir).some(r => r.index === d.index)) return this.ui.launch(spec({ focus: true }));
    const inside = (p: string) => p === dir || p.startsWith(dir + path.sep);
    if (d.kind === 'page') {
      const file = path.resolve(dir, d.open);
      if (!inside(file)) throw new Error(`${d.open} is outside the project`);
      return this.ui.launch(spec({ file }));
    }
    // A server with a fixed port that is already running (started by hand, say) is opened, not started twice.
    if (d.port && !(await isFree(d.port))) return this.ui.launch(spec({ url: `http://127.0.0.1:${d.port}${d.path}` }));
    if (!(await this.approved(dir, d))) return;
    // The same port every time, so the page keeps its address, and with it anything it stored in the browser.
    const key = `${dir}#${d.index}`;
    const ports = this.registry.data.ports ??= {};
    const port = d.port || await freePort(ports[key] || 0);
    if (!d.port && ports[key] !== port) { ports[key] = port; this.registry.save(); }
    const cwd = path.resolve(dir, d.cwd);
    if (!inside(cwd)) throw new Error(`${d.cwd} is outside the project`);
    this.ui.launch(spec({ run: d.run.replaceAll('{port}', String(port)), cwd, port, path: d.path }));
  }

  // Stopping one closes its window, and its process stops its command on the way out.
  stop(dir: string, index: number) {
    for (const r of this.running(dir)) if (r.index === index) try { process.kill(r.pid, 'SIGTERM'); } catch {}
  }

  // A project's command runs only after the person allowed that exact command for that project, once.
  private async approved(dir: string, d: Extract<Deliverable, { kind: 'run' }>) {
    const list = (this.registry.data.approved ??= {})[dir] ??= [];
    const id = `${d.cwd}\n${d.run}`;
    if (list.includes(id)) return true;
    const ok = await this.ui.confirm(`Run ${d.name}?`, `This runs a command from ${path.basename(dir)}/${MANIFEST} on your computer:\n\n${d.run}\n\nin ${d.cwd}. Run it only if you trust this project. You won't be asked again for this command.`);
    if (!ok) return false;
    list.push(id);
    this.registry.save();
    return true;
  }
}

// Stops a command and everything it started: it runs as its own process group, npm, vite and the rest.
export function stopGroup(child?: ChildProcess) {
  if (!child || child.exitCode !== null || !child.pid) return;
  try { process.kill(-child.pid, 'SIGTERM'); } catch { try { child.kill('SIGTERM'); } catch {} }
}
