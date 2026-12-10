// A project's deliverables: what its deliverables.toml declares, and running them in windows of their own. A served
// deliverable's command starts when its window opens, on a port it keeps between runs, and stops (with everything it
// started) when the window closes.
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawn, type ChildProcess } from 'node:child_process';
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
function whenServing(port: number, child: ChildProcess, ms = 180000): Promise<void> {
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

const page = (title: string, body: string) => 'data:text/html;charset=utf-8,' + encodeURIComponent(`<!doctype html><title>${title}</title>
  <body style="font:14px -apple-system,system-ui,sans-serif;display:grid;place-items:center;height:100vh;margin:0;color:#b0a893;background:#111a1f">
  <pre style="white-space:pre-wrap;max-width:80ch;font:inherit;text-align:center">${body.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)}</pre>`);

// What the runner needs from Electron, passed in so this file stays testable without it.
export interface Ui {
  window(title: string): { win: any; loadURL(u: string): void; loadFile(f: string): void; onClosed(f: () => void): void; focus(): void; destroyed(): boolean; close(): void };
  confirm(message: string, detail: string): Promise<boolean>;
}

export class Runner {
  private open = new Map<string, { w: ReturnType<Ui['window']>; child?: ChildProcess }>();   // "dir#index" -> its window
  constructor(private registry: Registry, private ui: Ui) {}

  async openOne(dir: string, d: Deliverable) {
    if ('error' in d || d.kind === 'doc') return;
    const key = `${dir}#${d.index}`;
    const have = this.open.get(key);
    if (have && !have.w.destroyed()) return have.w.focus();
    const inside = (p: string) => p === dir || p.startsWith(dir + path.sep);
    const title = `${d.name} — ${displayName(dir)}`;
    if (d.kind === 'page') {
      const file = path.resolve(dir, d.open);
      if (!inside(file)) throw new Error(`${d.open} is outside the project`);
      return this.track(key, this.ui.window(title)).loadFile(file);
    }
    // A server with a fixed port that is already running (started by hand, say) is opened, not started twice.
    if (d.port && !(await isFree(d.port))) return this.track(key, this.ui.window(title)).loadURL(`http://127.0.0.1:${d.port}${d.path}`);
    if (!(await this.approved(dir, d))) return;
    // The same port every time, so the page keeps its address, and with it anything it stored in the browser.
    const ports = this.registry.data.ports ??= {};
    const port = d.port || await freePort(ports[key] || 0);
    if (!d.port && ports[key] !== port) { ports[key] = port; this.registry.save(); }
    const cmd = d.run.replaceAll('{port}', String(port));
    const cwd = path.resolve(dir, d.cwd);
    if (!inside(cwd)) throw new Error(`${d.cwd} is outside the project`);
    const child = spawn(cmd, { cwd, shell: true, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, PORT: String(port), BROWSER: 'none' } });
    let log = '';
    child.stdout!.on('data', b => { log = (log + b).slice(-8000); });
    child.stderr!.on('data', b => { log = (log + b).slice(-8000); });
    const w = this.track(key, this.ui.window(title), child);
    w.loadURL(page(d.name, `Starting ${d.name}…\n\n${cmd}`));
    try {
      await whenServing(port, child);
      if (!w.destroyed()) w.loadURL(`http://127.0.0.1:${port}${d.path}`);
    } catch (e: any) {
      if (!w.destroyed()) w.loadURL(page(d.name, `${d.name} did not start: ${e.message}\n\n${cmd}\n\n${log.slice(-3000)}`));
    }
  }

  private track(key: string, w: ReturnType<Ui['window']>, child?: ChildProcess) {
    this.open.set(key, { w, child });
    w.onClosed(() => { this.open.delete(key); stop(child); });
    return w;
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

  closeProject(dir: string) { for (const [key, e] of this.open) if (key.startsWith(dir + '#') && !e.w.destroyed()) e.w.close(); }
  stopAll() { for (const e of this.open.values()) stop(e.child); }
}

function stop(child?: ChildProcess) {
  if (!child || child.exitCode !== null || !child.pid) return;
  try { process.kill(-child.pid, 'SIGTERM'); } catch { try { child.kill('SIGTERM'); } catch {} }   // the whole group: npm, vite and the rest
}
