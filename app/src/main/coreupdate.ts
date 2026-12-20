// Whether a project's core is behind its upstream, what an update would change, and applying it. The check fetches the
// upstream by its address, so it needs no remote in the project; the update runs the project's own .hemvist/update.py,
// pinned to the exact commit that was checked, so the app and the command line apply updates the same way. The app
// takes updates on its own when that is safe (autoUpdate); otherwise the overview says why, and the person reviews.
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { CORE, oldCore, readPin } from './projects';

const EXCLUDE = `:(exclude)${CORE}/upstream`;   // an upstream that is itself a project keeps its own record out of what it hands on
const MAX_DIFF = 400_000;

function run(cmd: string, args: string[], cwd: string, ms = 60000): Promise<{ ok: boolean; out: string; err: string }> {
  return new Promise(resolve => execFile(cmd, args, { cwd, timeout: ms, maxBuffer: 64 << 20 }, (e, out, err) => resolve({ ok: !e, out: String(out), err: String(err) })));
}
const git = (dir: string, ...a: string[]) => run('git', ['-C', dir, ...a], dir);

export interface CoreCommit { sha: string; subject: string; t: number }
export type CoreStatus =
  | { state: 'source' }                                                  // no upstream: this project's core is the source
  | { state: 'old' }                                                     // an older layout: .soredia/, or .template/
  | { state: 'unknown'; reason: string; url?: string; commit?: string }  // the upstream could not be checked
  | { state: 'current'; url: string; commit: string; last?: CoreUpdated }
  | { state: 'behind'; url: string; commit: string; next: string; commits: CoreCommit[]; diff: string; truncated: boolean; held?: string };
// The latest update the project took, read from its own history: when, between which versions, and what it brought.
export interface CoreUpdated { t: number; from: string; to: string; commits: CoreCommit[] }

// What a project's own update.py can do. One from before --status and --auto cannot say whether it is behind, or take the
// update safely on its own, so the app does both itself for it (below): the one place the app still decides, since a core
// has to be able to update its way out of being too old to ask.
const updateScript = (dir: string) => path.join(dir, CORE, 'update.py');
const asksItself = (dir: string) => { try { return fs.readFileSync(updateScript(dir), 'utf8').includes('--status'); } catch { return false; } };
async function ask(dir: string, ...args: string[]): Promise<any | null> {
  const r = await run('uv', ['run', updateScript(dir), ...args], dir, 180000);
  try { return JSON.parse(r.out.trim().split('\n').at(-1) ?? ''); } catch { return null; }
}

export async function coreStatus(dir: string, ref?: string): Promise<CoreStatus> {   // ref: a branch of the upstream; none means the one it serves by default
  if (oldCore(dir)) return { state: 'old' };
  const pin = readPin(dir);
  if (!pin) return { state: 'source' };
  if (!pin.url || !pin.commit) return { state: 'unknown', reason: `${CORE}/upstream is missing its url or commit` };
  if (asksItself(dir) && !ref) {                       // the project's own update.py decides, as it does for agents
    const s = await ask(dir, '--status');
    if (s?.state === 'current') return { ...s, last: await lastUpdate(dir) };
    if (s?.state) return s;
  }
  const { url, commit } = pin;
  const f = await git(dir, 'fetch', '-q', '--no-tags', '--no-write-fetch-head', url, `+${ref ? `refs/heads/${ref}` : 'HEAD'}:refs/${CORE.slice(1)}/check`);
  if (!f.ok) return { state: 'unknown', reason: `the upstream could not be reached: ${f.err.trim().split('\n')[0]}`, url, commit };
  const next = (await git(dir, 'rev-parse', `refs/${CORE.slice(1)}/check`)).out.trim();
  if (!(await git(dir, 'cat-file', '-e', `${commit}^{commit}`)).ok)
    return { state: 'unknown', reason: `the pinned version ${commit.slice(0, 7)} is not in the upstream's history`, url, commit };
  const log = await git(dir, 'log', '--format=%H%x1f%s%x1f%ct', `${commit}..${next}`, '--', CORE, EXCLUDE);
  const commits = log.out.split('\n').filter(Boolean).map(l => { const [sha, subject, t] = l.split('\x1f'); return { sha, subject, t: +t * 1000 }; });
  const diff = (await git(dir, 'diff', commit, next, '--', CORE, EXCLUDE)).out;
  if (!diff.trim()) return { state: 'current', url, commit, last: await lastUpdate(dir) };
  return { state: 'behind', url, commit, next, commits, diff: diff.slice(0, MAX_DIFF), truncated: diff.length > MAX_DIFF, held: await holdBack(dir, diff) };
}

const CORE_LOG = (log: string) => log.split('\n').filter(Boolean).map(l => { const [sha, subject, t] = l.split('\x1f'); return { sha, subject, t: +t * 1000 }; });

// The project's latest core update, from the commit update.py makes ("Update .hemvist to <new> (from <old>)").
async function lastUpdate(dir: string): Promise<CoreUpdated | undefined> {
  const r = await git(dir, 'log', '-1', '--format=%ct%x1f%s', '--fixed-strings', `--grep=Update ${CORE} to `);
  const [t, subject] = r.out.trim().split('\x1f');
  const m = subject && new RegExp(`^Update \\${CORE} to ([0-9a-f]+) \\(from ([0-9a-f]+)\\)`).exec(subject);
  if (!m) return;
  const log = await git(dir, 'log', '--format=%H%x1f%s%x1f%ct', `${m[2]}..${m[1]}`, '--', CORE, EXCLUDE);
  return { t: +t * 1000, from: m[2], to: m[1], commits: log.ok ? CORE_LOG(log.out) : [] };
}

// Why an update can't be taken without the person: local changes to the core not yet committed, something staged, no
// branch checked out or a merge or rebase under way, or the upstream's changes not applying cleanly over the core's
// local edits. undefined when it can.
export async function holdBack(dir: string, diff: string): Promise<string | undefined> {
  if ((await git(dir, 'status', '--porcelain', '--', CORE)).out.trim()) return `${CORE}/ has changes not yet committed`;
  if ((await git(dir, 'diff', '--cached', '--name-only')).out.trim()) return 'something is staged for a commit';
  if (!(await git(dir, 'symbolic-ref', '-q', 'HEAD')).ok) return 'no branch is checked out';
  for (const f of ['MERGE_HEAD', 'rebase-merge', 'rebase-apply', 'CHERRY_PICK_HEAD']) {
    const p = (await git(dir, 'rev-parse', '--git-path', f)).out.trim();
    if (p && fs.existsSync(path.resolve(dir, p))) return 'a merge or rebase is under way';
  }
  const check = await new Promise<boolean>(resolve => {
    const c = spawn('git', ['apply', '--check'], { cwd: dir, stdio: ['pipe', 'ignore', 'ignore'] });
    c.on('error', () => resolve(false)); c.on('close', code => resolve(code === 0));
    c.stdin.end(diff);
  });
  return check ? undefined : `the upstream's changes overlap edits made to ${CORE}/ here`;
}

// Takes the upstream's core on its own when nothing holds it back and nobody is at work in the project, so the rules an
// agent follows never change under it mid-turn: none of this app's conversations is working (busy), and the project
// has had no commit for ten minutes, which also covers agents run elsewhere (another copy of Hemvist, a terminal),
// since they commit as they go. Returns the version taken, or null.
export const QUIET_MS = 10 * 60_000;
export async function autoUpdate(dir: string, busy: () => boolean, quietMs = QUIET_MS): Promise<string | null> {
  if (busy()) return null;
  if (asksItself(dir)) {                                           // the project's own update.py checks, takes it and finishes it
    const r = await ask(dir, '--auto', `--quiet=${Math.round(quietMs / 1000)}`);
    return r?.state === 'updated' ? r.to : null;
  }
  const last = +(await git(dir, 'log', '-1', '--format=%ct')).out.trim() * 1000;
  if (last && Date.now() - last < quietMs) return null;
  const s = await coreStatus(dir);
  if (s.state !== 'behind' || s.held || busy()) return null;
  const r = await coreUpdate(dir, s.next);
  return r.ok ? s.next : null;
}

// Applies the upstream's core at `next`, the commit the person saw in coreStatus, as one commit in the project.
// The update is made by the project's own update.py, which is still the old version; the new one then finishes it
// (the new version's starter files, AGENTS.md's preload), which an older update.py didn't.
export async function coreUpdate(dir: string, next: string): Promise<{ ok: boolean; message: string }> {
  if (!/^[0-9a-f]{40}$/.test(next)) return { ok: false, message: 'not a commit id' };
  const old = readPin(dir)?.commit;
  const r = await run('uv', ['run', `${CORE}/update.py`, next], dir, 180000);
  if (r.ok && old) {
    const s = await run('uv', ['run', `${CORE}/update.py`, '--finish', old, next], dir, 60000);
    if (s.ok) r.out += s.out;
  }
  const message = (r.out + r.err).trim();
  return { ok: r.ok, message: message || (r.ok ? 'Updated.' : 'The update failed.') };
}
