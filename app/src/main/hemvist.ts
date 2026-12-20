// The main process: the home window listing projects, one window per open project, and what runs behind them.
// Deliverables and agents run as processes of their own (standalone.ts, agenthost.ts), so they outlive this one.
import { privateBackup, privateStatus, setRemote } from './remote';
import { cancelLogin, createRepo, ghLogin, ghState, installGh, makePublic, visibility } from './github';
import { app, BrowserWindow, ipcMain, dialog, shell, nativeTheme, protocol } from 'electron';
import { execFileSync, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { discover, displayName, isNew, isProject, Registry, summary, usedBefore } from './projects';
import { handle, image } from './workspace';
import { deliverables, FLAG, Runner, type Spec } from './deliverables';
import { Core } from './core';
import { autoUpdate, coreStatus, coreUpdate } from './coreupdate';
import { coreContract } from './corescript';
import { createProject } from './create';
import { readSettings, setAuto, setEager, setToured, toured } from './person';
import { installedAgents } from './agents';
import { AGENT_IDLE_MS, Chat, COMMIT_QUIET_MS, Store } from './chat';
import { Hosts, SPEC_ENV } from './agenthost';
import { startAgent } from './agents';
import fs from 'node:fs';

// Apps started from the desktop (Finder, a launcher) get a minimal PATH, so the tools a deliverable or agent needs (uv, git, cargo, nvm's node...)
// go missing. Take PATH from the person's own login shell, as a terminal sees it, and add the usual places as a fallback.
process.env.PATH = [loginShellPath(), process.env.PATH, '/opt/homebrew/bin', '/usr/local/bin',
  path.join(os.homedir(), '.local/bin'), path.join(os.homedir(), '.cargo/bin')]
  .join(path.delimiter).split(path.delimiter)
  // Only absolute folders, each once: shell configs can leave empty or relative entries ('.') that would run whatever
  // sits in the current folder.
  .filter((dir, i, all) => path.isAbsolute(dir) && all.indexOf(dir) === i)
  .join(path.delimiter);

function loginShellPath(): string {
  const mark = '__HEMVIST_PATH__';
  try {
    const out = execFileSync(process.env.SHELL || '/bin/sh', ['-ilc', `printf '${mark}%s${mark}' "$PATH"`],
      { encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, TERM: 'dumb' } });
    return out.split(mark)[1] ?? '';
  } catch { return ''; }
}
// The data folder deliverables keep their own storage and running records in. The copy being developed shares the everyday
// copy's, so a deliverable opened from it has the same data and a running one is found and stopped from either.
let deliverablesHome: string | undefined;
// HEMVIST_DATA points the app at another data folder (for tests), so they never touch the person's own list.
if (process.env.HEMVIST_DATA) app.setPath('userData', process.env.HEMVIST_DATA);
// The copy being developed (npm run dev) keeps its own data folder, so restarting it never touches the conversations
// and running deliverables of the everyday copy (npm run release). It starts with a copy of the everyday project list.
else if (!app.isPackaged) {
  const everyday = app.getPath('userData'), dev = path.join(app.getPath('appData'), 'Hemvist Dev');
  if (!fs.existsSync(path.join(dev, 'projects.json')) && fs.existsSync(path.join(everyday, 'projects.json'))) {
    fs.mkdirSync(dev, { recursive: true });
    fs.copyFileSync(path.join(everyday, 'projects.json'), path.join(dev, 'projects.json'));
  }
  deliverablesHome = everyday;
  app.setPath('userData', dev);
}
// The app was called Soredia: its data folder, the project list included, moves to the new name once. Electron may
// already have made an empty folder under the new name by now, so the test is whether that one holds the app's own data.
else {
  const now = app.getPath('userData'), before = path.join(app.getPath('appData'), 'Soredia');
  if (fs.existsSync(before) && !fs.existsSync(path.join(now, 'projects.json'))) {
    fs.rmSync(now, { recursive: true, force: true });
    fs.renameSync(before, now);
  }
}

const APP_ROOT = path.join(__dirname, '..', '..');            // out/main -> the app folder
const core = new Core(APP_ROOT);
let registry: Registry, runner: Runner, home: BrowserWindow | null = null;
let chatStore: Store, hosts: Hosts;
const chats = new Map<string, Chat>();                        // project folder -> its chat, while its window is open or an agent works
const projectWindows = new Map<string, BrowserWindow>();      // project folder -> its window
// Images in documents load from hemvist-img://<key>/<path>. Each open project gets a random key, so a page can reach
// only the images of its own project, and only while its window is open.
const IMG = 'hemvist-img';
const imageKeys = new Map<string, string>();                  // key -> project folder
protocol.registerSchemesAsPrivileged([{ scheme: IMG, privileges: { standard: true, secure: true } }]);

// The app's icon is mark C (resources/icon.svg, rendered to icon.png); macOS takes it for the Dock, other systems per window.
const ICON = path.join(APP_ROOT, 'resources', 'icon.png');
// The window's colour before its page paints: Grove's frame, birch by day and the lake at night.
const frame = () => ({ titleBarStyle: 'hiddenInset' as const, trafficLightPosition: { x: 14, y: 14 }, icon: ICON, backgroundColor: nativeTheme.shouldUseDarkColors ? '#111a1f' : '#f2f2ec' });
const webPreferences = { preload: path.join(__dirname, '../preload/index.js'), contextIsolation: true, nodeIntegration: false, sandbox: true };
function load(win: BrowserWindow, page: string, query: Record<string, string> = {}) {
  const dev = process.env.ELECTRON_RENDERER_URL;
  if (dev) win.loadURL(`${dev}/${page}?${new URLSearchParams(query)}`);
  else win.loadFile(path.join(__dirname, '../renderer', page), { query });
}

function openHome() {
  if (home && !home.isDestroyed()) return home.focus();
  home = new BrowserWindow({ width: 1100, height: 760, minWidth: 640, minHeight: 420, title: 'Hemvist', ...frame(), webPreferences });
  load(home, 'home.html');
}

function openProject(dir: string) {
  const have = projectWindows.get(dir);
  if (have && !have.isDestroyed()) return have.focus();
  const win = new BrowserWindow({ width: 1280, height: 860, minWidth: 720, minHeight: 480, title: displayName(dir), ...frame(), webPreferences });
  projectWindows.set(dir, win);
  const key = crypto.randomBytes(16).toString('hex');
  imageKeys.set(key, dir);
  load(win, 'project.html', { dir });
  win.on('closed', () => {
    projectWindows.delete(dir); imageKeys.delete(key);
    // Its agents at work carry on, with the chat still hearing them.
    const c = chats.get(dir);
    if (!c) return;
    c.stopPreparing(); c.fromPhone();
    if (!c.working()) { c.close(); chats.delete(dir); }
  });
  // Links that leave the project (docs, GitHub) open in the person's browser, not inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
}

// Each deliverable runs as a process of its own, started from this same program and detached from this one, so quitting
// or restarting Hemvist leaves it open. Its window and browser storage share nothing with the app's.
const ui = {
  launch(spec: Spec) {
    const args = [...(app.isPackaged ? [] : [app.getAppPath()]), FLAG + Buffer.from(JSON.stringify(spec)).toString('base64url')];
    spawn(process.execPath, args, { detached: true, stdio: 'ignore' }).unref();
  },
  async confirm(message: string, detail: string) {
    const r = await dialog.showMessageBox({ type: 'question', buttons: ['Run', 'Cancel'], defaultId: 0, cancelId: 1, message, detail });
    return r.response === 0;
  },
};

// Only folders in the registry can be opened, read or served, whatever a page asks for.
const known = (dir: string) => registry.list().includes(dir);
// Every project's core follows its upstream without asking: taken when Hemvist starts, every hour, and when a project's
// overview opens, unless something holds it back (coreupdate.ts), which the overview then shows. One project at a time.
let updating: Promise<unknown> = Promise.resolve();
const atWork = (dir: string) => !!chats.get(dir)?.working() || hosts.list(dir).some(h => h.alive && h.busy);
const updateCore = (dir: string) => (updating = updating.then(() => autoUpdate(dir, () => atWork(dir)).catch(() => null)));
// Merging a working copy shuts down its conversations' agents: not while one is mid-turn, in this copy of Hemvist or
// another on this computer.
const releaseCopy = (dir: string, name: string) =>
  !hosts.list(dir).some(h => !h.mine && h.alive && h.busy && path.basename(h.folder) === name) && (chats.get(dir)?.releaseCopy(name) ?? true);
// An agent's host: this same program run as plain Node, detached, so quitting or restarting Hemvist leaves it working.
function launchHost(specFile: string) {
  const child = spawn(process.execPath, [path.join(__dirname, 'host.js')],
    { detached: true, stdio: 'ignore', cwd: os.homedir(), env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', [SPEC_ENV]: specFile } });
  child.on('error', () => {});       // the chat says so when nothing answers
  child.unref();
  return child.pid ?? 0;
}
const updateCores = () => { for (const d of registry.list()) updateCore(d); };
const byWindow = (e: Electron.IpcMainInvokeEvent) => [...projectWindows].find(([, w]) => !w.isDestroyed() && w.webContents === e.sender)?.[0];

ipcMain.handle('projects:list', () => Promise.all(registry.list().map(d => summary(d))));
ipcMain.handle('projects:scan', () => registry.adopt(discover()));
ipcMain.handle('projects:add', async () => {
  const r = await dialog.showOpenDialog(home!, { properties: ['openDirectory'], message: 'Choose a project folder' });
  if (r.canceled || !r.filePaths[0]) return null;
  const dir = r.filePaths[0];
  if (!isProject(dir)) return { error: `${displayName(dir)} is not a project: it has no .hemvist/ core.` };
  registry.add(dir);
  return { dir };
});
// New projects: where they go and what they start from, a folder picker, and making one.
const ownRepo = path.resolve(APP_ROOT, '..');   // the repository the app comes from, itself a project whose upstream is the core
// The first upstream on offer is the core the app's own repository takes its core from (its pin names the address), or the
// repository itself when it carries a core of its own (an older layout, or a checkout of the core).
function ownUpstream(): string {
  try {
    const m = fs.readFileSync(path.join(ownRepo, '.hemvist', 'upstream'), 'utf8').match(/^\s*url\s*=\s*(.+?)\s*$/m);
    if (m) return m[1];
  } catch { /* no pin: the repository may be the core itself */ }
  return fs.existsSync(path.join(ownRepo, '.hemvist', 'AGENTS.md')) ? ownRepo : '';
}
ipcMain.handle('create:defaults', () => ({ parent: os.homedir(), upstream: registry.data.lastUpstream ?? ownUpstream() }));
ipcMain.handle('create:pick', async (_, current: string) => {
  const r = await dialog.showOpenDialog(home!, { properties: ['openDirectory', 'createDirectory'], defaultPath: current, message: 'Choose where the project folder goes' });
  return r.canceled ? null : r.filePaths[0] ?? null;
});
ipcMain.handle('create:project', async (_, parent: string, name: string, upstream: string) => {
  const r = await createProject(parent, name, upstream);
  if ('dir' in r) { registry.data.lastUpstream = upstream.trim(); registry.add(r.dir); openProject(r.dir); }
  return r;
});
// What a new project needs on this computer, for the wizard to say what is missing.
ipcMain.handle('create:check', () => {
  const has = (cmd: string) => { try { execFileSync(cmd, ['--version'], { stdio: 'ignore', timeout: 10000 }); return true; } catch { return false; } };
  return { git: has('git'), uv: has('uv'), agent: installedAgents().length > 0 };
});
ipcMain.handle('projects:remove', (_, dir: string) => registry.remove(dir));
ipcMain.handle('projects:open', (_, dir: string) => { if (known(dir)) openProject(dir); });
ipcMain.handle('projects:reveal', (_, dir: string) => { if (known(dir)) shell.showItemInFolder(dir); });
ipcMain.handle('app:home', () => openHome());
// The person's own settings, in their file outside every repo; only the home window's settings panel changes them.
ipcMain.handle('person:settings', () => readSettings());
ipcMain.handle('person:eager', (_, on: boolean) => setEager(on === true));
ipcMain.handle('person:auto', (_, on: boolean) => setAuto(on === true));
ipcMain.handle('person:reveal', () => { const s = readSettings(); if (s.exists) shell.showItemInFolder(s.file); });
ipcMain.handle('project:images', e => { const d = byWindow(e); const k = [...imageKeys].find(([, v]) => v === d)?.[0]; return k ? `${IMG}://${k}/` : null; });
ipcMain.handle('project:summary', e => { const d = byWindow(e); return d ? summary(d) : null; });
// The workspace's requests, answered for the project of the window that asks.
ipcMain.handle('project:api', (e, method: string, url: string, body: string | null) => {
  const d = byWindow(e);
  return d ? handle(d, core, method, url, body, name => releaseCopy(d, name)) : { status: 403, body: '{"error":"no project"}', type: 'application/json' };
});
// The project's core against its upstream, and taking the upstream's version the person reviewed.
ipcMain.handle('project:core', async e => { const d = byWindow(e); if (!d) return null; await updateCore(d); return { ...(await coreStatus(d)), contract: coreContract(d) }; });
ipcMain.handle('project:remote', (e, address: string) => { const d = byWindow(e); return d ? setRemote(d, address) : null; });
ipcMain.handle('project:private-status', e => { const d = byWindow(e); return d ? privateStatus(d) : null; });
ipcMain.handle('project:private-backup', (e, address?: string) => { const d = byWindow(e); return d ? privateBackup(d, typeof address === 'string' ? address : undefined) : null; });
// The guided GitHub backup: where the person is, installing GitHub's program, signing in on the web (the code to type is sent
// to the window and the device page opened in their browser), and creating the private repository.
ipcMain.handle('github:state', () => ghState());
ipcMain.handle('github:install', () => installGh());
ipcMain.handle('github:login', e => ghLogin((code, url) => { e.sender.send('github:code', code, url); shell.openExternal(url); }));
ipcMain.handle('github:cancel', () => cancelLogin());
ipcMain.handle('github:signup', () => shell.openExternal('https://github.com/signup'));
ipcMain.handle('github:create', (e, vis: 'private' | 'public') => { const d = byWindow(e); return d ? createRepo(d, displayName(d), vis === 'public' ? 'public' : 'private') : null; });
ipcMain.handle('github:visibility', e => { const d = byWindow(e); return d ? visibility(d) : null; });
ipcMain.handle('github:public', e => { const d = byWindow(e); return d ? makePublic(d) : null; });
ipcMain.handle('project:core-update', (e, next: string) => { const d = byWindow(e); return d ? coreUpdate(d, next) : null; });
// The wizard in a new project's window: whether the project is still new, and whether to offer the tour.
ipcMain.handle('setup:state', e => { const d = byWindow(e); return d ? { dir: d, title: displayName(d), fresh: isNew(d) } : null; });
ipcMain.handle('setup:tour-needed', e => {
  const d = byWindow(e);
  if (!d || toured()) return false;
  let me = '';
  try { me = execFileSync('git', ['config', 'user.name'], { cwd: d, encoding: 'utf8' }).trim(); } catch { /* no name set: ask */ }
  return !usedBefore(registry.list().filter(x => x !== d), me);
});
ipcMain.handle('setup:toured', () => setToured());
// The chat panel: a project window talks only to its own project's chat, and the chat pushes its state back.
function chatOf(dir: string) {
  let c = chats.get(dir);
  if (!c) {
    const push = (s: unknown) => { const w = projectWindows.get(dir); if (w && !w.isDestroyed()) w.webContents.send('chat:state', s); };
    c = new Chat(dir, chatStore, push, displayName(dir), startAgent, AGENT_IDLE_MS, COMMIT_QUIET_MS, hosts);
    chats.set(dir, c);
  }
  return c;
}
function chatFor(e: Electron.IpcMainInvokeEvent) {
  const dir = byWindow(e);
  if (!dir) return null;
  const c = chatOf(dir);
  c.startPreparing();     // the plans of the cards in Now and Next are written ahead, one at a time
  return c;
}
ipcMain.handle('chat:state', e => chatFor(e)?.state() ?? null);
ipcMain.handle('chat:new', (e, agent: string) => chatFor(e)?.newConversation(String(agent)));
ipcMain.handle('chat:model', (e, model: string, effort: string) => chatFor(e)?.setModel(String(model ?? ''), String(effort ?? '')));
ipcMain.handle('chat:open', (e, id: string) => chatFor(e)?.open(String(id)));
ipcMain.handle('chat:send', (e, text: string, files?: { name: string; data: Uint8Array }[]) =>
  chatFor(e)?.send(String(text), false, (files ?? []).map(f => ({ name: String(f.name), data: new Uint8Array(f.data) }))));
ipcMain.handle('chat:stop', e => chatFor(e)?.stop());
ipcMain.handle('chat:unqueue', (e, index: number) => chatFor(e)?.unqueue(Number(index)));
ipcMain.handle('chat:take-queued', e => chatFor(e)?.takeQueued() ?? []);
// A conversation held in the Claude app carries on there: its own deep link opens (and, if need be, imports) the session.
ipcMain.handle('chat:continue-in-claude', (_e, session: string) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(session))) return false;
  void shell.openExternal(`claude://resume?session=${session}`);
  return true;
});
ipcMain.handle('chat:plan-edited', (e, file: string) => chatFor(e)?.planEdited(String(file)));
ipcMain.handle('chat:start-interview', e => chatFor(e)?.startInterview());
ipcMain.handle('chat:open-item', (e, item: string) => chatFor(e)?.openItem(String(item)));
ipcMain.handle('chat:start-item', (e, item: string, takeOver?: boolean) => chatFor(e)?.startItem(String(item), !!takeOver));
ipcMain.handle('chat:to-phone', e => chatFor(e)?.toPhone());
ipcMain.handle('chat:from-phone', e => chatFor(e)?.fromPhone());
ipcMain.handle('chat:answer', (e, id: string, option: string) => chatFor(e)?.answer(String(id), String(option)));
ipcMain.handle('project:deliverable', async (e, index: number) => {     // an index into the project's own manifest, never a command
  const dir = byWindow(e);
  if (!dir) return;
  const d = deliverables(dir).items.find(x => x.index === index);
  if (!d || 'error' in d) return;
  try { await runner.openOne(dir, d); } catch (err: any) { dialog.showErrorBox(`Could not open ${d.name}`, err.message); }
});
ipcMain.handle('project:running', e => { const d = byWindow(e); return d ? runner.running(d).map(r => r.index) : []; });
ipcMain.handle('project:deliverable-stop', (e, index: number) => { const d = byWindow(e); if (d) runner.stop(d, Number(index)); });

app.whenReady().then(() => {
  if (process.platform === 'darwin') app.dock?.setIcon(ICON);
  registry = new Registry(path.join(app.getPath('userData'), 'projects.json'));
  runner = new Runner(registry, ui, deliverablesHome ?? app.getPath('userData'), ICON);
  chatStore = new Store(path.join(app.getPath('userData'), 'conversations'));
  chatStore.claudeSessions = true;
  hosts = new Hosts(app.getPath('userData'), launchHost);
  if (!registry.data.scanned) {       // the first run finds the projects already on this computer
    registry.adopt(discover());
    registry.data.scanned = true;
    registry.save();
  }
  protocol.handle(IMG, req => {
    const u = new URL(req.url), dir = imageKeys.get(u.host);
    if (!dir) return new Response('not found', { status: 404 });
    let rel: string;
    try { rel = decodeURIComponent(u.pathname.slice(1)); } catch { return new Response('bad path', { status: 400 }); }
    const r = image(dir, rel);
    return new Response(typeof r.body === 'string' ? r.body : new Uint8Array(r.body), { status: r.status, headers: r.headers });
  });
  // Agents left running when the app last closed are taken up again, their windows open or not.
  for (const d of registry.list()) if (hosts.list(d).some(h => h.mine)) chatOf(d);
  openHome();
  updateCores();
  setInterval(updateCores, 60 * 60_000).unref();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) openHome(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('before-quit', () => { core.stop(); for (const c of chats.values()) c.close(); });
