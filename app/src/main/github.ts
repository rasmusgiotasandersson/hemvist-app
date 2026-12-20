// The guided way to put a project on GitHub, for a person who knows nothing about git. GitHub's own command-line program
// (`gh`) holds the sign-in; the app never sees a token or a password. Each step reports where the person is: no `gh`,
// signed out, or signed in and ready to create the repository.
import { ChildProcess, execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export type Installer = 'brew' | 'winget' | null;

export type GhState = { gh: 'missing' | 'signed-out' | 'ready'; login?: string; installer?: Installer };

// Read when used, so a changed PATH is seen. An app started from the desktop can have a short PATH on macOS and Linux, so the
// usual folders of Homebrew and the system's packages are added there; Windows keeps its own.
const env = () => {
  const extra = process.platform === 'win32' ? [] : ['/opt/homebrew/bin', '/usr/local/bin', '/home/linuxbrew/.linuxbrew/bin'];
  return { ...process.env, GH_PROMPT_DISABLED: '1', GIT_TERMINAL_PROMPT: '0', PATH: [process.env.PATH ?? '', ...extra].join(path.delimiter) };
};

function run(cmd: string, args: string[], cwd?: string, ms = 120000): Promise<{ ok: boolean; out: string; err: string }> {
  return new Promise(resolve => execFile(cmd, args, { cwd, timeout: ms, maxBuffer: 16 << 20, env: env() }, (e, out, err) => resolve({ ok: !e, out: String(out), err: String(err) })));
}

export async function ghState(): Promise<GhState> {
  const v = await run('gh', ['--version'], undefined, 10000);
  if (!v.ok) return { gh: 'missing', installer: await installer() };
  const u = await run('gh', ['api', 'user', '-q', '.login'], undefined, 20000);
  return u.ok && u.out.trim() ? { gh: 'ready', login: u.out.trim() } : { gh: 'signed-out' };
}

// What can install GitHub's program here without the person typing a command: winget on Windows, Homebrew where it exists
// (macOS, and Linux with Homebrew). Otherwise null, and the guide points to its download page.
export async function installer(): Promise<Installer> {
  if (process.platform === 'win32') return (await run('winget', ['--version'], undefined, 10000)).ok ? 'winget' : null;
  return (await run('brew', ['--version'], undefined, 10000)).ok ? 'brew' : null;
}

export async function installGh(): Promise<{ ok: boolean; message?: string }> {
  const how = await installer();
  if (!how) return { ok: false, message: 'There is nothing here to install it with. Download it from cli.github.com.' };
  const r = how === 'winget'
    ? await run('winget', ['install', '--id', 'GitHub.cli', '-e', '--accept-package-agreements', '--accept-source-agreements'], undefined, 600000)
    : await run('brew', ['install', 'gh'], undefined, 600000);
  return r.ok ? { ok: true } : { ok: false, message: (r.err.trim() || r.out.trim()).split('\n').slice(-3).join('\n') || 'The install did not finish.' };
}

let login: ChildProcess | null = null;

// Signing in on the web: gh prints a one-time code and waits while the person enters it at GitHub's device page. `onCode` gets
// the code and the page to open; the promise settles when GitHub confirms or the person gives up. The `workflow` permission
// is asked for too, so a project that carries automation files can be pushed.
export function ghLogin(onCode: (code: string, url: string) => void): Promise<{ ok: boolean; message?: string }> {
  login?.kill();
  return new Promise(resolve => {
    const child = login = spawn('gh', ['auth', 'login', '--hostname', 'github.com', '--web', '--git-protocol', 'https', '--scopes', 'repo,workflow', '--skip-ssh-key'],
      { env: { ...env(), BROWSER: 'true', GH_PROMPT_DISABLED: '' }, stdio: ['pipe', 'pipe', 'pipe'] });
    let text = '', told = false;
    const read = (b: Buffer) => {
      text += b.toString();
      const m = text.match(/one-time code: ([A-Z0-9]{4}-[A-Z0-9]{4})/i);
      if (m && !told) { told = true; onCode(m[1], 'https://github.com/login/device'); child.stdin?.write('\n'); }
    };
    child.stdout?.on('data', read); child.stderr?.on('data', read);
    child.on('error', e => resolve({ ok: false, message: e.message }));
    child.on('exit', async code => {
      login = null;
      if (code === 0) { await run('gh', ['auth', 'setup-git'], undefined, 20000); resolve({ ok: true }); }
      else resolve({ ok: false, message: 'The sign-in did not finish. Try again.' });
    });
  });
}
export function cancelLogin() { login?.kill(); login = null; }

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'project';

// A repository, private unless the person chose public, named after the project (a taken name gets a number), set as the project's remote, with the first push.
export async function createRepo(dir: string, title: string, visibility: 'private' | 'public' = 'private'): Promise<{ ok: boolean; url?: string; message?: string }> {
  if (!fs.existsSync(path.join(dir, '.git'))) return { ok: false, message: 'This folder is not a git project yet.' };
  const base = slug(title);
  let last = '';
  for (let n = 1; n <= 5; n++) {
    const name = n === 1 ? base : `${base}-${n}`;
    const r = await run('gh', ['repo', 'create', name, visibility === 'public' ? '--public' : '--private', '--source', dir, '--remote', 'origin', '--push'], dir);
    if (r.ok) return { ok: true, url: (r.out + r.err).match(/https:\/\/github\.com\/\S+/)?.[0] };
    last = r.err.trim();
    if (!/already exists|name already/i.test(last)) break;
  }
  return { ok: false, message: last.split('\n').slice(-3).join('\n') || 'The repository could not be created.' };
}

// What a project's GitHub repository is now, and making it public when the person decides it is ready. Public cannot be
// quietly undone: everyone can read the whole history, and copies can be made, so the app asks first and says so.
export async function visibility(dir: string): Promise<'private' | 'public' | null> {
  const r = await run('gh', ['repo', 'view', '--json', 'visibility', '-q', '.visibility'], dir, 20000);
  const v = r.out.trim().toLowerCase();
  return r.ok && (v === 'private' || v === 'public') ? v : null;
}
export async function makePublic(dir: string): Promise<{ ok: boolean; message?: string }> {
  const r = await run('gh', ['repo', 'edit', '--visibility', 'public', '--accept-visibility-change-consequences'], dir, 60000);
  return r.ok ? { ok: true } : { ok: false, message: r.err.trim().split('\n').slice(-3).join('\n') || 'GitHub did not change it.' };
}
