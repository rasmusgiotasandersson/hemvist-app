// Whether a project's kit is behind its upstream, what an update would change, and applying it. The check fetches the
// upstream by its address, so it needs no remote in the project; the update runs the project's own .hemvist/update.py,
// pinned to the exact commit the person reviewed, so the app and the command line apply updates the same way.
import { execFile } from 'node:child_process';
import { KIT, oldKit, readPin } from './projects';

const EXCLUDE = `:(exclude)${KIT}/upstream`;   // an upstream that is itself a project keeps its own record out of what it hands on
const MAX_DIFF = 400_000;

function run(cmd: string, args: string[], cwd: string, ms = 60000): Promise<{ ok: boolean; out: string; err: string }> {
  return new Promise(resolve => execFile(cmd, args, { cwd, timeout: ms, maxBuffer: 64 << 20 }, (e, out, err) => resolve({ ok: !e, out: String(out), err: String(err) })));
}
const git = (dir: string, ...a: string[]) => run('git', ['-C', dir, ...a], dir);

export interface KitCommit { sha: string; subject: string; t: number }
export type KitStatus =
  | { state: 'source' }                                                  // no upstream: this project's kit is the source
  | { state: 'old' }                                                     // an older layout: .soredia/, or .template/
  | { state: 'unknown'; reason: string; url?: string; commit?: string }  // the upstream could not be checked
  | { state: 'current'; url: string; commit: string }
  | { state: 'behind'; url: string; commit: string; next: string; commits: KitCommit[]; diff: string; truncated: boolean };

export async function kitStatus(dir: string, ref = 'master'): Promise<KitStatus> {
  if (oldKit(dir)) return { state: 'old' };
  const pin = readPin(dir);
  if (!pin) return { state: 'source' };
  if (!pin.url || !pin.commit) return { state: 'unknown', reason: `${KIT}/upstream is missing its url or commit` };
  const { url, commit } = pin;
  const f = await git(dir, 'fetch', '-q', '--no-tags', '--no-write-fetch-head', url, `+refs/heads/${ref}:refs/${KIT.slice(1)}/check`);
  if (!f.ok) return { state: 'unknown', reason: `the upstream could not be reached: ${f.err.trim().split('\n')[0]}`, url, commit };
  const next = (await git(dir, 'rev-parse', `refs/${KIT.slice(1)}/check`)).out.trim();
  if (!(await git(dir, 'cat-file', '-e', `${commit}^{commit}`)).ok)
    return { state: 'unknown', reason: `the pinned version ${commit.slice(0, 7)} is not in the upstream's history`, url, commit };
  const log = await git(dir, 'log', '--format=%H%x1f%s%x1f%ct', `${commit}..${next}`, '--', KIT, EXCLUDE);
  const commits = log.out.split('\n').filter(Boolean).map(l => { const [sha, subject, t] = l.split('\x1f'); return { sha, subject, t: +t * 1000 }; });
  const diff = (await git(dir, 'diff', commit, next, '--', KIT, EXCLUDE)).out;
  if (!diff.trim()) return { state: 'current', url, commit };
  return { state: 'behind', url, commit, next, commits, diff: diff.slice(0, MAX_DIFF), truncated: diff.length > MAX_DIFF };
}

// Applies the upstream's kit at `next`, the commit the person saw in kitStatus, as one commit in the project.
export async function kitUpdate(dir: string, next: string): Promise<{ ok: boolean; message: string }> {
  if (!/^[0-9a-f]{40}$/.test(next)) return { ok: false, message: 'not a commit id' };
  const r = await run('uv', ['run', `${KIT}/update.py`, next], dir, 180000);
  const message = (r.out + r.err).trim();
  return { ok: r.ok, message: message || (r.ok ? 'Updated.' : 'The update failed.') };
}
