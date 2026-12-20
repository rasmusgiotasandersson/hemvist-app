// Backing a project up to a git address: any host (GitHub, GitLab, Codeberg, a server of one's own) or a folder on this
// computer. The app asks for no account and holds no sign-in; git pushes with whatever sign-in the person already has for
// that address, and a refusal is shown as git words it.
import { execFile } from 'node:child_process';
import { runCore } from './corescript';

function git(dir: string, ...a: string[]): Promise<{ ok: boolean; out: string; err: string }> {
  return new Promise(resolve => execFile('git', ['-C', dir, ...a], { timeout: 120000, maxBuffer: 16 << 20, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } },
    (e, out, err) => resolve({ ok: !e, out: String(out), err: String(err) })));
}

export async function setRemote(dir: string, address: string): Promise<{ ok: boolean; message?: string }> {
  const url = address.trim();
  if (!url || /\s/.test(url) || url.startsWith('-')) return { ok: false, message: 'Give a git address, such as https://github.com/you/project, git@gitlab.com:you/project.git, or a folder.' };
  const branch = (await git(dir, 'symbolic-ref', '--short', 'HEAD')).out.trim();
  if (!branch) return { ok: false, message: 'No branch is checked out in this project.' };
  const had = (await git(dir, 'remote', 'get-url', 'origin')).ok;
  const set = await git(dir, 'remote', had ? 'set-url' : 'add', 'origin', url);
  if (!set.ok) return { ok: false, message: set.err.trim() };
  const push = await git(dir, 'push', '-u', 'origin', branch);
  if (!push.ok) return { ok: false, message: `The address is saved as this project's remote, but git could not push to it yet:\n${push.err.trim()}` };
  return { ok: true };
}

// A project's conversations stay out of its repository, on this computer; the core can back them up to a private side
// repository of their own (transcripts/ as a git repository, named after the project with -private, on the same host).
// The app only asks the project's own core: whether there is one, and to make it.
export type PrivateStatus = { repo: boolean; url: string | null; pending: number | null; suggested: string | null; github: boolean };

export async function privateStatus(dir: string): Promise<PrivateStatus | null> {
  try { const s = await runCore<PrivateStatus & { error?: string }>(dir, 'transcripts.py', ['backup-status']); return s.error ? null : s; }
  catch { return null; }                                // a core without the side repository: the overview offers nothing
}

export async function privateBackup(dir: string, address?: string): Promise<{ ok: boolean; url?: string; message?: string }> {
  const url = address?.trim();
  if (url !== undefined && (!url || /\s/.test(url) || url.startsWith('-'))) return { ok: false, message: 'Give the git address of the private repository made for it on its host.' };
  const s = await privateStatus(dir);
  if (!s) return { ok: false, message: "This project's core cannot back conversations up yet: update it first." };
  const create = !url && s.github && !s.repo;
  try {
    const r = await runCore<{ url?: string; error?: string }>(dir, 'transcripts.py', ['backup', ...(url ? [`--url=${url}`] : []), ...(create ? ['--create'] : [])]);
    return r.error ? { ok: false, message: r.error } : { ok: true, url: r.url };
  } catch (e) { return { ok: false, message: String((e as Error).message ?? e) }; }
}
