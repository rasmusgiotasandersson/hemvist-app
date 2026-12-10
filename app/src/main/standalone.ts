// A deliverable running as an app of its own: Hemvist launches this process (see Runner.openOne), and it outlives
// Hemvist. It opens the deliverable's window, starts its command if it has one, and stops the command when the window
// closes. Its own data folder keeps it to one copy: launching it again brings the running copy's window to the front.
import { app, BrowserWindow, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, type ChildProcess } from 'node:child_process';
import { FLAG, stopGroup, whenServing, type Running, type Spec } from './deliverables';

const page = (title: string, body: string) => 'data:text/html;charset=utf-8,' + encodeURIComponent(`<!doctype html><title>${title}</title>
  <body style="font:14px -apple-system,system-ui,sans-serif;display:grid;place-items:center;height:100vh;margin:0;color:#b0a893;background:#111a1f">
  <pre style="white-space:pre-wrap;max-width:80ch;font:inherit;text-align:center">${body.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)}</pre>`);

export function run(arg: string) {
  const s: Spec = JSON.parse(Buffer.from(arg.slice(FLAG.length), 'base64url').toString('utf8'));
  app.setPath('userData', s.data);
  if (!app.requestSingleInstanceLock() || 'focus' in s.show) return app.exit(0);   // the running copy takes it from here
  app.setName(s.name);
  // Deliverables kept their browser storage in Hemvist's own data folder while they ran inside it; each starts from a copy.
  const store = path.join(s.data, 'Partitions', 'deliverables');
  if (s.legacy && fs.existsSync(s.legacy) && !fs.existsSync(store)) try { fs.cpSync(s.legacy, store, { recursive: true }); } catch {}

  let child: ChildProcess | undefined;
  const cleanUp = () => { stopGroup(child); try { fs.rmSync(s.record, { force: true }); } catch {} };
  app.on('will-quit', cleanUp);
  process.on('SIGTERM', () => app.quit());       // Hemvist's Stop
  process.on('exit', cleanUp);

  app.whenReady().then(async () => {
    if (process.platform === 'darwin' && s.icon) app.dock?.setIcon(s.icon);
    const win = new BrowserWindow({ width: 1280, height: 860, title: s.title, icon: s.icon, backgroundColor: '#111a1f',
      webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, partition: 'persist:deliverables' } });
    win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
    win.on('page-title-updated', e => e.preventDefault());
    win.on('closed', () => app.quit());
    app.on('second-instance', () => { if (win.isDestroyed()) return; if (win.isMinimized()) win.restore(); win.show(); app.focus({ steal: true }); });

    const record: Running = { pid: process.pid, dir: s.dir, index: s.index, ...('port' in s.show ? { port: s.show.port } : {}) };
    fs.mkdirSync(path.dirname(s.record), { recursive: true });
    fs.writeFileSync(s.record + '.tmp', JSON.stringify(record));
    fs.renameSync(s.record + '.tmp', s.record);

    const show = s.show;
    if ('file' in show) return void win.loadFile(show.file);
    if ('url' in show) return void win.loadURL(show.url);
    if (!('run' in show)) return;
    child = spawn(show.run, { cwd: show.cwd, shell: true, detached: true, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, PORT: String(show.port), BROWSER: 'none' } });
    let log = '';
    child.stdout!.on('data', b => { log = (log + b).slice(-8000); });
    child.stderr!.on('data', b => { log = (log + b).slice(-8000); });
    win.loadURL(page(s.name, `Starting ${s.name}…\n\n${show.run}`));
    try {
      await whenServing(show.port, child);
      if (!win.isDestroyed()) win.loadURL(`http://127.0.0.1:${show.port}${show.path}`);
    } catch (e: any) {
      if (!win.isDestroyed()) win.loadURL(page(s.name, `${s.name} did not start: ${e.message}\n\n${show.run}\n\n${log.slice(-3000)}`));
    }
  });
}
