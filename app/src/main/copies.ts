// A project's working copies: the second folders (git worktrees) the core's `task.py` makes for work that runs beside
// other work, each on a branch `task/NAME`. NAME is the item's plan file without `.md`, so a copy and its card find each
// other. The board shows a copy that is ahead of the main branch as ready for review, with its diff and a Merge button;
// merging runs the core's own `task.py finish --merge`, so the app and agents share one implementation. A copy merged here
// is removed with `task.py drop`.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';

export interface Copy {
  name: string; branch: string; folder: string;
  ahead: number;            // commits on the branch that the main branch lacks
  behind: number;           // commits on the main branch that the branch lacks (a rebase is due)
  dirty: boolean;           // uncommitted changes in the copy: its agent has not finished
  plan: string;             // the plan file the name stands for, which the item's card links to
  subject: string;          // the branch's latest commit
}
export interface MergeResult { ok: boolean; output: string; stage?: 'rebase' | 'tests' | 'merge' }

const run = (cmd: string, args: string[], cwd: string) => new Promise<{ code: number; stdout: string; stderr: string }>(res =>
  execFile(cmd, args, { cwd, maxBuffer: 64 << 20 }, (e, stdout, stderr) => res({ code: e ? (typeof (e as any).code === 'number' ? (e as any).code : 1) : 0, stdout: String(stdout), stderr: String(stderr) })));
const git = (root: string, ...a: string[]) => run('git', ['-C', root, ...a], root);

// The working copy a plan item's work runs in, named after its plan file, when there is one.
export function copyFolder(root: string, plan: string | undefined): string | null {
  if (!plan) return null;
  const folder = path.join(root, '.worktrees', path.basename(plan, '.md'));
  return fs.existsSync(path.join(folder, '.git')) ? folder : null;
}
export const hasTaskScript = (root: string) => fs.existsSync(path.join(root, '.hemvist', 'scripts', 'task.py'));
// `task.py start`: resolves to the script's own words when it fails.
export async function startCopy(root: string, plan: string): Promise<string | null> {
  const r = await run('uv', ['run', path.join(root, '.hemvist', 'scripts', 'task.py'), 'start', path.basename(plan, '.md')], root);
  return r.code ? (r.stderr + r.stdout).trim().split('\n').at(-1) || 'task.py start failed' : null;
}

export async function mainBranch(root: string): Promise<string> {
  for (const b of ['main', 'master']) if (!(await git(root, 'rev-parse', '-q', '--verify', `refs/heads/${b}`)).code) return b;
  return (await git(root, 'symbolic-ref', '--short', 'HEAD')).stdout.trim();
}

export async function copies(root: string): Promise<Copy[]> {
  const listed = await git(root, 'worktree', 'list', '--porcelain');
  if (listed.code) return [];
  const base = await mainBranch(root), out: Copy[] = [];
  for (const block of listed.stdout.split('\n\n')) {
    const f = Object.fromEntries(block.split('\n').filter(l => l.includes(' ')).map(l => [l.slice(0, l.indexOf(' ')), l.slice(l.indexOf(' ') + 1)]));
    const branch = String(f.branch ?? '').replace(/^refs\/heads\//, '');
    if (!branch.startsWith('task/') || !f.worktree) continue;
    const name = branch.slice(5);
    const [lr, status, subject] = await Promise.all([
      git(root, 'rev-list', '--left-right', '--count', `${base}...${branch}`),
      git(f.worktree, 'status', '--porcelain', '--untracked-files=no'),
      git(root, 'log', '-1', '--format=%s', branch),
    ]);
    const [behind, ahead] = lr.stdout.trim().split(/\s+/).map(Number);
    out.push({ name, branch, folder: f.worktree, ahead: ahead || 0, behind: behind || 0, dirty: !!status.stdout.trim(), plan: `plans/${name}.md`, subject: subject.stdout.trim() });
  }
  return out;
}

// What the branch changes against where it left the main branch (three dots: the main branch's own newer work is not
// shown as the branch undoing it).
export async function copyDiff(root: string, name: string): Promise<string | null> {
  const c = (await copies(root)).find(x => x.name === name);
  if (!c) return null;
  const r = await git(root, 'diff', '--stat', '--patch', `${await mainBranch(root)}...${c.branch}`);
  return r.code ? null : r.stdout;
}

// Rebase, test and move the main branch forward, as `task.py finish --merge` does. A conflict or a failing test stops it
// with the script's own words, for the agent to resolve in that copy.
// `release` is asked first to shut down the agents working in the copy; it says no while one is mid-turn.
export async function mergeCopy(root: string, name: string, release: (name: string) => boolean | Promise<boolean> = () => true): Promise<MergeResult> {
  const c = (await copies(root)).find(x => x.name === name);
  if (!c) return { ok: false, output: 'No such working copy.' };
  if (c.dirty) return { ok: false, output: 'The copy has uncommitted changes: its agent has not finished.' };
  if (!c.ahead) return { ok: false, output: 'Nothing to merge: the branch has no commits the main branch lacks.' };
  const script = path.join(c.folder, '.hemvist', 'scripts', 'task.py');
  if (!fs.existsSync(script)) return { ok: false, output: 'The copy has no .hemvist/scripts/task.py: the project\'s core is older than working copies.' };
  if (!(await release(name))) return { ok: false, output: 'Its agent is still working: merge when the turn has ended.' };
  const r = await run('uv', ['run', script, 'finish', '--merge'], c.folder);
  let output = (r.stdout + r.stderr).trim();
  if (r.code === 0) {
    // Run from the main folder, since the copy goes away. It refuses files git does not track or ignore, which stay safe.
    const d = await run('uv', ['run', path.join(root, '.hemvist', 'scripts', 'task.py'), 'drop', name], root);
    if (d.code) output += `\nThe copy was kept: ${(d.stderr + d.stdout).trim()}`;
  }
  return r.code === 0 ? { ok: true, output } : { ok: false, output, stage: r.code === 2 ? 'rebase' : r.code === 3 ? 'tests' : 'merge' };
}
