// Electron main process: the home window listing projects, one window per open project, and the servers behind them.
const { app, BrowserWindow, ipcMain, dialog, shell, nativeTheme } = require('electron');
const path = require('path');
const { discover, isProject, Registry, summary } = require('./projects');
const { Servers } = require('./servers');

// Apps started from Finder get a minimal PATH; add the usual places uv and git live.
process.env.PATH = [process.env.PATH, '/opt/homebrew/bin', '/usr/local/bin', path.join(require('os').homedir(), '.local/bin')].join(path.delimiter);

let registry, home;
const servers = new Servers();
const projectWindows = new Map();   // project folder -> its window

const prefs = { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 14, y: 14 }, get backgroundColor() { return nativeTheme.shouldUseDarkColors ? '#0a0d14' : '#ebe9e4'; } };
const webPreferences = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true };

function openHome() {
  if (home && !home.isDestroyed()) return home.focus();
  home = new BrowserWindow({ width: 1100, height: 760, minWidth: 640, minHeight: 420, title: 'Commonplace', ...prefs, webPreferences });
  home.loadFile(path.join(__dirname, 'renderer', 'home.html'));
}

function openProject(dir) {
  const have = projectWindows.get(dir);
  if (have && !have.isDestroyed()) return have.focus();
  const win = new BrowserWindow({ width: 1280, height: 860, minWidth: 720, minHeight: 480, title: path.basename(dir), ...prefs, webPreferences });
  projectWindows.set(dir, win);
  win.loadFile(path.join(__dirname, 'renderer', 'project.html'), { query: { dir } });
  win.on('closed', () => { projectWindows.delete(dir); servers.release(dir); });
  // Links that leave the project (docs, GitHub) open in the person's browser, not inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
}

// Only folders in the registry can be opened, read or served, whatever a page asks for.
const known = dir => registry.list().includes(dir);
const byWindow = e => [...projectWindows].find(([, w]) => w.webContents === e.sender)?.[0];

ipcMain.handle('projects:list', () => Promise.all(registry.list().map(d => summary(d))));
ipcMain.handle('projects:scan', () => registry.adopt(discover()));
ipcMain.handle('projects:add', async () => {
  const r = await dialog.showOpenDialog(home, { properties: ['openDirectory'], message: 'Choose a project folder' });
  if (r.canceled || !r.filePaths[0]) return null;
  const dir = r.filePaths[0];
  if (!isProject(dir)) return { error: `${path.basename(dir)} is not a project: it has no .template-source or .template/AGENTS.md.` };
  registry.add(dir);
  return { dir };
});
ipcMain.handle('projects:remove', (_, dir) => registry.remove(dir));
ipcMain.handle('projects:open', (_, dir) => known(dir) && openProject(dir));
ipcMain.handle('projects:reveal', (_, dir) => known(dir) && shell.showItemInFolder(dir));
ipcMain.handle('project:summary', e => { const d = byWindow(e); return d && summary(d); });
ipcMain.handle('project:workspace', e => { const d = byWindow(e); return d && servers.start(d); });
ipcMain.handle('app:home', () => openHome());

app.whenReady().then(() => {
  registry = new Registry(path.join(app.getPath('userData'), 'projects.json'));
  if (!registry.data.scanned) {       // the first run finds the projects already on this computer
    registry.adopt(discover());
    registry.data.scanned = true;
    registry.save();
  }
  openHome();
  app.on('activate', () => BrowserWindow.getAllWindows().length || openHome());
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('before-quit', () => servers.stopAll());
