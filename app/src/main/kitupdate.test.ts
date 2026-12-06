// Checking and taking kit updates, against a throwaway upstream made from this repo's own kit.
import { describe, expect, test } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { kitStatus, kitUpdate } from './kitupdate';

const KIT_SRC = path.resolve(__dirname, '..', '..', '..', '.soredia');
const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
const git = (dir: string, ...a: string[]) => execFileSync('git', ['-C', dir, ...a], { env, encoding: 'utf8' }).trim();
const tmp = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'kit-test-')));

function setup() {
  const up = tmp(), proj = tmp();
  git(up, 'init', '-q', '-b', 'master');
  fs.cpSync(KIT_SRC, path.join(up, '.soredia'), { recursive: true, filter: s => !/__pycache__|\.DS_Store/.test(s) });
  git(up, 'add', '-A'); git(up, 'commit', '-qm', 'kit');
  const base = git(up, 'rev-parse', 'HEAD');
  git(proj, 'init', '-q');
  fs.cpSync(path.join(up, '.soredia'), path.join(proj, '.soredia'), { recursive: true });
  fs.writeFileSync(path.join(proj, '.soredia', 'upstream'), `[upstream]\n\turl = ${up}\n\tcommit = ${base}\n`);
  git(proj, 'add', '-A'); git(proj, 'commit', '-qm', 'start');
  return { up, proj, base };
}

describe('kit updates', () => {
  test('a project without an upstream is the source; an unreachable upstream says so', async () => {
    const dir = tmp();
    fs.mkdirSync(path.join(dir, '.soredia'));
    fs.writeFileSync(path.join(dir, '.soredia', 'AGENTS.md'), '');
    expect(await kitStatus(dir)).toEqual({ state: 'source' });
    git(dir, 'init', '-q');
    fs.writeFileSync(path.join(dir, '.soredia', 'upstream'), '[upstream]\n\turl = /nowhere\n\tcommit = abc\n');
    expect(await kitStatus(dir)).toMatchObject({ state: 'unknown' });
  });

  test('current, then behind with the commits and diff, then updated to the reviewed version', { timeout: 60000 }, async () => {
    const { up, proj } = setup();
    expect(await kitStatus(proj)).toMatchObject({ state: 'current' });

    fs.appendFileSync(path.join(up, '.soredia', 'AGENTS.md'), '- A new rule.\n');
    git(up, 'commit', '-qam', 'Add a rule');
    fs.writeFileSync(path.join(up, 'README.md'), 'not part of the kit\n');
    git(up, 'add', '-A'); git(up, 'commit', '-qm', 'Root change');
    const s = await kitStatus(proj);
    expect(s.state).toBe('behind');
    if (s.state !== 'behind') return;
    expect(s.commits.map(c => c.subject)).toEqual(['Add a rule']);    // only what changed the kit
    expect(s.diff).toContain('+- A new rule.');
    expect(s.diff).not.toContain('README');

    const r = await kitUpdate(proj, s.next);
    expect(r).toMatchObject({ ok: true });
    expect(fs.readFileSync(path.join(proj, '.soredia', 'AGENTS.md'), 'utf8')).toContain('- A new rule.');
    expect(git(proj, 'log', '-1', '--format=%s')).toMatch(/^Update \.soredia to /);
    expect(git(proj, 'status', '--porcelain')).toBe('');
    expect(await kitStatus(proj)).toMatchObject({ state: 'current' });
    expect((await kitUpdate(proj, 'not a sha')).ok).toBe(false);
  });
});
