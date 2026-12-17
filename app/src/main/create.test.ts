// Creating projects from an upstream made from this repo's own core, and what is refused.
import { describe, expect, test } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { checkName, createProject, expandHome } from './create';
import { coreStatus } from './coreupdate';

const CORE_SRC = path.resolve(__dirname, '..', '..', '..', '.hemvist');
const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
Object.assign(process.env, env);       // createProject commits as whoever git says the person is
const git = (dir: string, ...a: string[]) => execFileSync('git', ['-C', dir, ...a], { env, encoding: 'utf8' }).trim();
const tmp = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'create-test-')));

function upstream(withPin = false) {
  const up = tmp();
  git(up, 'init', '-q', '-b', 'master');
  fs.cpSync(CORE_SRC, path.join(up, '.hemvist'), { recursive: true, filter: s => !/__pycache__|\.DS_Store/.test(s) });
  if (withPin) fs.writeFileSync(path.join(up, '.hemvist', 'upstream'), '[upstream]\n\turl = /somewhere/else\n\tcommit = abc\n');
  fs.writeFileSync(path.join(up, 'README.md'), 'the upstream\'s own content\n');
  git(up, 'add', '-A'); git(up, 'commit', '-qm', 'core');
  return up;
}

describe('creating a project', () => {
  test('a path starting with ~ means the home folder, for the upstream and the parent alike', { timeout: 120000 }, async () => {
    expect(expandHome('~')).toBe(os.homedir());
    expect(expandHome('~/a/b')).toBe(path.join(os.homedir(), 'a/b'));
    expect(expandHome('~x/a')).toBe('~x/a');
    const home = tmp(), realHome = process.env.HOME;
    process.env.HOME = home;
    try {
      fs.mkdirSync(path.join(home, 'cores'));
      fs.renameSync(upstream(), path.join(home, 'cores', 'up'));
      const r = await createProject('~', 'Tilde', '~/cores/up');
      expect(r).toEqual({ dir: path.join(home, 'Tilde') });
    } finally { process.env.HOME = realHome; }
  });

  test('a new project has the core pinned to the upstream, the starter files and one commit', { timeout: 120000 }, async () => {
    const up = upstream(true), parent = tmp();
    const r = await createProject(parent, 'My plan', up);
    expect(r).toEqual({ dir: path.join(parent, 'My plan') });
    const dir = path.join(parent, 'My plan');
    for (const f of ['PROJECT.md', 'AGENTS.md', 'CLAUDE.md', 'pyproject.toml', '.hemvist/AGENTS.md']) expect(fs.existsSync(path.join(dir, f))).toBe(true);
    expect(fs.existsSync(path.join(dir, 'README.md'))).toBe(false);                 // only the core travels
    expect(git(dir, 'config', '-f', '.hemvist/upstream', 'upstream.url')).toBe(up);  // the upstream's own pin is not copied
    expect(git(dir, 'config', '-f', '.hemvist/upstream', 'upstream.commit')).toBe(git(up, 'rev-parse', 'HEAD'));
    expect(git(dir, 'log', '--format=%s')).toMatch(/^Start project from create-test-\w+ [0-9a-f]{7}$/);
    expect(git(dir, 'status', '--porcelain')).toBe('');
    expect(git(dir, 'config', 'core.hooksPath')).toBe('.hemvist/githooks');
    expect(git(dir, 'config', 'remote.upstream.pushurl')).toBe('DISABLED');
    expect(fs.readFileSync(path.join(dir, 'pyproject.toml'), 'utf8')).toContain('My-plan');
    expect(fs.readdirSync(parent)).toEqual(['My plan']);                             // nothing left over
    expect(await coreStatus(dir)).toMatchObject({ state: 'current' });
  });

  test('refused: a bad name, a folder in the way, an upstream with no core; nothing is left behind', { timeout: 60000 }, async () => {
    expect(checkName('')).toBeTruthy(); expect(checkName('a/b')).toBeTruthy(); expect(checkName('.hidden')).toBeTruthy(); expect(checkName('ok name')).toBeNull();
    const parent = tmp();
    fs.mkdirSync(path.join(parent, 'taken')); fs.writeFileSync(path.join(parent, 'taken', 'x'), '');
    expect(await createProject(parent, 'taken', upstream())).toMatchObject({ error: expect.stringContaining('not empty') });
    const plain = tmp(); git(plain, 'init', '-q'); fs.writeFileSync(path.join(plain, 'a'), ''); git(plain, 'add', '-A'); git(plain, 'commit', '-qm', 'a');
    expect(await createProject(parent, 'new', plain)).toMatchObject({ error: expect.stringContaining('no .hemvist/ core') });
    expect(await createProject(parent, 'new', '/no/such/repo')).toMatchObject({ error: expect.stringContaining('Could not fetch') });
    expect(fs.readdirSync(parent)).toEqual(['taken']);
  });
});
