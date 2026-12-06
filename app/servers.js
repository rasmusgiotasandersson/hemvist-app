// Runs each project's workspace server under the app: started when a project is opened, stopped when its last window
// closes or the app quits. The server is the app's own copy of the workspace, run against the project's folder.
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

// Until the workspace moves into the app, the app serves the copy in this repository's .template/.
const SERVER = path.join(__dirname, '..', '.template', 'workspace', 'server.py');

class Servers {
  constructor(uv = 'uv') { this.uv = uv; this.running = new Map(); }

  // Starts the workspace for `dir` (or reuses the running one) and resolves to its URL.
  start(dir) {
    const have = this.running.get(dir);
    if (have) { have.users++; return have.ready; }
    const token = crypto.randomBytes(24).toString('base64url');
    const child = spawn(this.uv, ['run', '--no-project', '--python', '3.12', SERVER, '--root', dir, '--keep-alive'], {
      cwd: __dirname, env: { ...process.env, WORKSPACE_TOKEN: token, NO_OPEN: '1' }, stdio: ['ignore', 'pipe', 'pipe'],
    });
    const entry = { child, users: 1, log: '', token };
    entry.ready = new Promise((resolve, reject) => {
      const onData = buf => {
        entry.log += buf;
        const m = entry.log.match(/at (http:\/\/localhost:\d+)/);
        if (m) { entry.url = m[1]; resolve(m[1]); }
      };
      child.stdout.on('data', onData);
      child.stderr.on('data', onData);
      child.on('exit', code => {
        this.running.delete(dir);
        reject(new Error(`workspace server exited (${code}):\n${entry.log.slice(-2000)}`));
      });
      child.on('error', err => { this.running.delete(dir); reject(err); });
    });
    this.running.set(dir, entry);
    return entry.ready;
  }

  // Asks the running workspace of `dir` for something, with its token.
  async api(dir, path) {
    const e = this.running.get(dir);
    if (!e) throw new Error('the workspace is not running');
    await e.ready;
    const r = await fetch(e.url + path, { headers: { 'X-Workspace-Token': e.token } });
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
    return r.json();
  }

  // One user of `dir`'s server is done; the last one stops it.
  release(dir) {
    const e = this.running.get(dir);
    if (!e || --e.users > 0) return;
    this.running.delete(dir);
    e.child.kill('SIGTERM');
  }

  stopAll() { for (const [dir, e] of this.running) { e.child.kill('SIGTERM'); this.running.delete(dir); } }
}

module.exports = { Servers, SERVER };
