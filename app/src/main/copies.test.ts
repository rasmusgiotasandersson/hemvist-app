// Working copies, on a throwaway project carrying the core's own task.py.
import { describe, expect, test } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { copies, copyDiff, mergeCopy } from './copies';
import { handle } from './workspace';
import type { Core } from './core';

const CORE = path.resolve(__dirname, '..', '..', '..', '.hemvist');
const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
for (const k of Object.keys(env)) if (k === 'GIT_DIR' || k === 'GIT_INDEX_FILE') delete (env as any)[k];
const sh = (cwd: string, ...a: string[]) => execFileSync('git', a, { cwd, env, encoding: 'utf8' });
const commit = (dir: string, msg: string) => { sh(dir, 'add', '-A'); sh(dir, 'commit', '-q', '-m', msg); };

function project() {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'copies-test-')));
  sh(root, 'init', '-q', '-b', 'main');
  sh(root, 'config', 'commit.gpgsign', 'false');
  fs.mkdirSync(path.join(root, '.hemvist', 'scripts'), { recursive: true });
  fs.copyFileSync(path.join(CORE, 'lib.py'), path.join(root, '.hemvist', 'lib.py'));
  fs.copyFileSync(path.join(CORE, 'scripts', 'task.py'), path.join(root, '.hemvist', 'scripts', 'task.py'));
  fs.writeFileSync(path.join(root, 'a.txt'), 'one\n');
  fs.writeFileSync(path.join(root, '.gitignore'), '__pycache__/\n');
  commit(root, 'start');
  return root;
}
const start = (root: string, name: string) => execFileSync('uv', ['run', path.join(root, '.hemvist/scripts/task.py'), 'start', name], { cwd: root, env, encoding: 'utf8' });

describe('working copies', () => {
  test('a copy ahead of the main branch is listed with its diff, and merging moves the main branch forward', async () => {
    const root = project();
    expect(await copies(root)).toEqual([]);
    start(root, 'wizard');
    const wc = path.join(root, '.worktrees', 'wizard');
    expect((await copies(root))[0]).toMatchObject({ name: 'wizard', branch: 'task/wizard', ahead: 0, plan: 'plans/wizard.md' });
    expect((await mergeCopy(root, 'wizard')).output).toMatch(/Nothing to merge/);
    fs.writeFileSync(path.join(wc, 'b.txt'), 'b\n');
    expect((await copies(root))[0].dirty).toBe(false);          // untracked files do not count as unfinished
    commit(wc, 'add b');
    expect((await copies(root))[0]).toMatchObject({ ahead: 1, behind: 0, subject: 'add b' });
    expect(await copyDiff(root, 'wizard')).toMatch(/\+b/);
    fs.writeFileSync(path.join(wc, 'b.txt'), 'bb\n');
    expect((await mergeCopy(root, 'wizard')).output).toMatch(/uncommitted/);
    commit(wc, 'edit b');
    expect((await mergeCopy(root, 'wizard', () => false)).output).toMatch(/still working/);
    const r = await mergeCopy(root, 'wizard');
    expect(r.ok, r.output).toBe(true);
    expect(fs.existsSync(path.join(root, 'b.txt'))).toBe(true);
    expect(await copies(root), r.output).toEqual([]);            // the copy and its branch are removed
    expect(fs.existsSync(wc)).toBe(false);
  });

  test('a conflict stops the merge and says where', async () => {
    const root = project();
    start(root, 'x');
    const wc = path.join(root, '.worktrees', 'x');
    fs.writeFileSync(path.join(wc, 'a.txt'), 'mine\n'); commit(wc, 'mine');
    fs.writeFileSync(path.join(root, 'a.txt'), 'theirs\n'); commit(root, 'theirs');
    const r = await mergeCopy(root, 'x');
    expect(r).toMatchObject({ ok: false, stage: 'rebase' });
    expect(r.output).toMatch(/a\.txt/);
    sh(wc, 'rebase', '--abort');
  });

  test('the workspace serves them', async () => {
    const root = project();
    start(root, 'y');
    const r = await handle(root, {} as Core, 'GET', '/api/copies', null);
    expect(JSON.parse(r.body)[0].name).toBe('y');
    expect((await handle(root, {} as Core, 'GET', '/api/copies/diff?name=nope', null)).status).toBe(404);
  });
});
