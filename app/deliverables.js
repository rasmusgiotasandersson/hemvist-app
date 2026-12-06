// Runs a project's deliverables (declared in its deliverables.toml) in windows of their own. A served deliverable's
// command starts when its window opens, on a free port, and stops (with everything it started) when the window closes.
const { BrowserWindow, dialog, shell } = require('electron');
const net = require('net');
const path = require('path');
const { spawn } = require('child_process');

// A free port: `want` if it is free, otherwise any.
const freePort = (want = 0) => new Promise((resolve, reject) => {
  const s = net.createServer();
  s.once('error', e => want ? freePort(0).then(resolve, reject) : reject(e));
  s.listen(want, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
});

const isFree = port => new Promise(resolve => {
  const s = net.createServer().once('error', () => resolve(false)).listen(port, '127.0.0.1', () => s.close(() => resolve(true)));
});

// Resolves once something answers on the port, or rejects if the process ends first or it takes too long.
function whenServing(port, child, ms = 180000) {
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

const page = (title, body) => 'data:text/html;charset=utf-8,' + encodeURIComponent(`<!doctype html><title>${title}</title>
  <body style="font:14px -apple-system,system-ui,sans-serif;display:grid;place-items:center;height:100vh;margin:0;color:#777;background:#0a0d14">
  <pre style="white-space:pre-wrap;max-width:80ch;font:inherit;text-align:center">${body.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])}</pre>`);

class Deliverables {
  constructor(registry) { this.registry = registry; this.open = new Map(); }   // "dir#index" -> { win, child }

  async open_(dir, d) {
    const key = `${dir}#${d.index}`;
    const have = this.open.get(key);
    if (have && !have.win.isDestroyed()) return have.win.focus();
    if (d.kind === 'page') {
      const file = path.resolve(dir, d.open);
      if (!file.startsWith(dir + path.sep)) throw new Error(`${d.open} is outside the project`);
      const win = this.window(d, dir);
      this.open.set(key, { win });
      win.on('closed', () => this.open.delete(key));
      return win.loadFile(file);
    }
    if (d.kind !== 'run') return;
    // A server with a fixed port that is already running (started by hand, say) is opened, not started twice.
    if (d.port && !(await isFree(d.port))) {
      const win = this.window(d, dir);
      this.open.set(key, { win });
      win.on('closed', () => this.open.delete(key));
      return win.loadURL(`http://127.0.0.1:${d.port}${d.path || '/'}`);
    }
    if (!(await this.approved(dir, d))) return;
    // The same port every time, so the page keeps its address, and with it anything it stored in the browser.
    const ports = this.registry.data.ports ??= {};
    const port = d.port || await freePort(ports[key] || 0);
    if (!d.port && ports[key] !== port) { ports[key] = port; this.registry.save(); }
    const cmd = d.run.replaceAll('{port}', String(port));
    const cwd = path.resolve(dir, d.cwd || '.');
    if (cwd !== dir && !cwd.startsWith(dir + path.sep)) throw new Error(`${d.cwd} is outside the project`);
    const child = spawn(cmd, { cwd, shell: true, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, PORT: String(port), BROWSER: 'none' } });
    let log = '';
    child.stdout.on('data', b => { log = (log + b).slice(-8000); });
    child.stderr.on('data', b => { log = (log + b).slice(-8000); });
    const win = this.window(d, dir);
    const entry = { win, child };
    this.open.set(key, entry);
    win.on('closed', () => { this.open.delete(key); this.stop(child); });
    win.loadURL(page(d.name, `Starting ${d.name}…\n\n${cmd}`));
    try {
      await whenServing(port, child);
      if (!win.isDestroyed()) win.loadURL(`http://127.0.0.1:${port}${d.path || '/'}`);
    } catch (e) {
      if (!win.isDestroyed()) win.loadURL(page(d.name, `${d.name} did not start: ${e.message}\n\n${cmd}\n\n${log.slice(-3000)}`));
    }
  }

  window(d, dir) {
    const win = new BrowserWindow({ width: 1280, height: 860, title: d.name, backgroundColor: '#0a0d14',
      webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true } });
    win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
    win.on('page-title-updated', e => e.preventDefault());
    win.setTitle(`${d.name} — ${path.basename(dir)}`);
    return win;
  }

  // A project's command runs only after the person allowed that exact command for that project, once.
  async approved(dir, d) {
    const ok = this.registry.data.approved ??= {};
    const list = ok[dir] ??= [];
    const id = `${d.cwd || '.'}\n${d.run}`;
    if (list.includes(id)) return true;
    const r = await dialog.showMessageBox({ type: 'question', buttons: ['Run', 'Cancel'], defaultId: 0, cancelId: 1,
      message: `Run ${d.name}?`, detail: `This runs a command from ${path.basename(dir)}/deliverables.toml on your computer:\n\n${d.run}\n\nin ${d.cwd || '.'}. Run it only if you trust this project. You won't be asked again for this command.` });
    if (r.response !== 0) return false;
    list.push(id);
    this.registry.save();
    return true;
  }

  stop(child) {
    if (!child || child.exitCode !== null) return;
    try { process.kill(-child.pid, 'SIGTERM'); } catch { try { child.kill('SIGTERM'); } catch {} }   // the whole group: npm, vite and the rest
  }

  closeProject(dir) { for (const [key, e] of this.open) if (key.startsWith(dir + '#') && !e.win.isDestroyed()) e.win.close(); }
  stopAll() { for (const e of this.open.values()) this.stop(e.child); }
}

module.exports = { Deliverables };
