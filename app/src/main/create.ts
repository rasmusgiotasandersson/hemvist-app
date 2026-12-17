// Creating a project from an upstream: any repository with a core (.hemvist/AGENTS.md), such as the app's own repository
// or another project. The new project gets the upstream's core at its latest commit, pinned in .hemvist/upstream, the core's
// starter files, and one commit, the way new_project.py makes one from a clone. It is built in a hidden folder beside the
// destination and moved into place only once everything has worked, so a failure leaves nothing behind.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CORE } from './projects';

function run(cmd: string, args: string[], cwd: string, ms = 180000): Promise<{ ok: boolean; out: string; err: string }> {
  const env = { ...process.env }; delete env.VIRTUAL_ENV;     // the new project gets an environment of its own
  return new Promise(resolve => execFile(cmd, args, { cwd, env, timeout: ms, maxBuffer: 64 << 20 },
    (e, out, err) => resolve({ ok: !e, out: String(out), err: String(err) })));
}
class Failed extends Error {}
async function must(what: string, cmd: string, args: string[], cwd: string) {
  const r = await run(cmd, args, cwd);
  if (!r.ok) throw new Failed(`${what}: ${(r.err || r.out).trim().split('\n').slice(-3).join(' ')}`);
  return r.out.trim();
}

// A folder name the person typed: one path component, nothing hidden or special.
export function checkName(name: string): string | null {
  if (!name.trim()) return 'Give the project a name.';
  if (name !== name.trim()) return 'The name cannot start or end with a space.';
  if (/[\/\\:]/.test(name) || name === '.' || name === '..') return 'The name is a folder name, so it cannot contain / \\ or :.';
  if (name.startsWith('.')) return 'A name starting with a dot would hide the folder.';
  return null;
}

// A typed path may start with ~, which only a shell expands; the dialog's fields are not a shell.
export const expandHome = (p: string) => (p === '~' || p.startsWith('~/')) ? path.join(os.homedir(), p.slice(1)) : p;

export async function createProject(parent: string, name: string, upstream: string): Promise<{ dir: string } | { error: string }> {
  parent = expandHome(parent.trim());
  const bad = checkName(name);
  if (bad) return { error: bad };
  if (!fs.statSync(parent, { throwIfNoEntry: false })?.isDirectory()) return { error: `${parent} is not a folder.` };
  const dir = path.join(parent, name);
  if (fs.existsSync(dir) && fs.readdirSync(dir).length) return { error: `${dir} already exists and is not empty.` };
  upstream = expandHome(upstream.trim());
  if (!upstream) return { error: 'Say which upstream to start from.' };
  if (!/^[a-z][a-z0-9+.-]*:\/\/|^[\w.-]+@[\w.-]+:/i.test(upstream)) upstream = path.resolve(upstream);   // a local folder, made absolute

  const work = fs.mkdtempSync(path.join(parent, '.hemvist-new-'));
  const P = path.join(work, name);                      // the folder's own name, since the starter files take it from there
  try {
    await must('Could not start a git repository', 'git', ['init', '-q', P], parent);
    await must(`Could not fetch ${upstream}`, 'git', ['fetch', '-q', '--no-tags', '--no-write-fetch-head', upstream, `+HEAD:refs/${CORE.slice(1)}/new`], P);
    const sha = await must('Could not read the upstream', 'git', ['rev-parse', `refs/${CORE.slice(1)}/new`], P);
    if (!(await run('git', ['cat-file', '-e', `${sha}:${CORE}/AGENTS.md`], P)).ok)
      throw new Failed(`${upstream} has no ${CORE}/ core, so it cannot be an upstream.`);
    await must('Could not copy the core', 'git', ['checkout', sha, '--', CORE], P);
    // An upstream that is itself a project keeps its own record of where its core came from.
    await must('Could not copy the core', 'git', ['rm', '-q', '--cached', '--ignore-unmatch', `${CORE}/upstream`], P);
    fs.rmSync(path.join(P, CORE, 'upstream'), { force: true });
    await must('Could not record the upstream', 'git', ['config', '-f', `${CORE}/upstream`, 'upstream.url', upstream], P);
    await must('Could not record the upstream', 'git', ['config', '-f', `${CORE}/upstream`, 'upstream.commit', sha], P);
    await must('Could not add the starter files', 'uv', ['run', '--no-project', `${CORE}/bootstrap.py`], P);
    // The upstream's history as a fetch-only remote, set up by the core's own code so the scripts and the app agree.
    await must('Could not add the upstream remote', 'uv', ['run', '--no-project', 'python', '-c',
      `import sys; sys.path.insert(0, ${JSON.stringify(CORE)}); from pathlib import Path; from lib import ensure_remote; ensure_remote(Path.cwd())`], P);
    await must('Could not commit', 'git', ['update-ref', '-d', `refs/${CORE.slice(1)}/new`], P);
    await must('Could not commit', 'git', ['add', '-A'], P);
    await must('Could not commit (is your git name and email set?)', 'git', ['commit', '-q', '--no-verify', '-m', `Start project from ${path.basename(upstream.replace(/\.git$/, ''))} ${sha.slice(0, 7)}`], P);
    if (fs.existsSync(dir)) fs.rmdirSync(dir);            // an empty folder of that name was there already
    fs.renameSync(P, dir);
    return { dir };
  } catch (e: any) {
    return { error: e instanceof Failed ? e.message : `Could not create the project: ${e.message}` };
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}
