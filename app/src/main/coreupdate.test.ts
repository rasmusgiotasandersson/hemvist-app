// Checking and taking core updates, against a throwaway upstream made from this repo's own core.
import { describe, expect, test } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { autoUpdate, coreStatus, coreUpdate } from './coreupdate';

const CORE_SRC = path.resolve(__dirname, '..', '..', '..', '.hemvist');
const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
const git = (dir: string, ...a: string[]) => execFileSync('git', ['-C', dir, ...a], { env, encoding: 'utf8' }).trim();
const tmp = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'core-test-')));

function setup() {
  const up = tmp(), proj = tmp();
  git(up, 'init', '-q', '-b', 'master');
  fs.cpSync(CORE_SRC, path.join(up, '.hemvist'), { recursive: true, filter: s => !/__pycache__|\.DS_Store/.test(s) });
  git(up, 'add', '-A'); git(up, 'commit', '-qm', 'core');
  const base = git(up, 'rev-parse', 'HEAD');
  git(proj, 'init', '-q');
  fs.cpSync(path.join(up, '.hemvist'), path.join(proj, '.hemvist'), { recursive: true });
  fs.writeFileSync(path.join(proj, '.hemvist', 'upstream'), `[upstream]\n\turl = ${up}\n\tcommit = ${base}\n`);
  fs.writeFileSync(path.join(proj, '.gitignore'), '__pycache__/\n');       // as a project's starter files have it
  git(proj, 'add', '-A'); git(proj, 'commit', '-qm', 'start');
  return { up, proj, base };
}

describe('core updates', () => {
  test('a project without an upstream is the source; an unreachable upstream says so', async () => {
    const dir = tmp();
    fs.mkdirSync(path.join(dir, '.hemvist'));
    fs.writeFileSync(path.join(dir, '.hemvist', 'AGENTS.md'), '');
    expect(await coreStatus(dir)).toEqual({ state: 'source' });
    git(dir, 'init', '-q');
    fs.writeFileSync(path.join(dir, '.hemvist', 'upstream'), '[upstream]\n\turl = /nowhere\n\tcommit = abc\n');
    expect(await coreStatus(dir)).toMatchObject({ state: 'unknown' });
  });

  test('current, then behind with the commits and diff, then updated to the reviewed version', { timeout: 60000 }, async () => {
    const { up, proj } = setup();
    expect(await coreStatus(proj)).toMatchObject({ state: 'current' });

    fs.appendFileSync(path.join(up, '.hemvist', 'AGENTS.md'), '- A new rule.\n');
    git(up, 'commit', '-qam', 'Add a rule');
    fs.writeFileSync(path.join(up, 'README.md'), 'not part of the core\n');
    git(up, 'add', '-A'); git(up, 'commit', '-qm', 'Root change');
    const s = await coreStatus(proj);
    expect(s.state).toBe('behind');
    if (s.state !== 'behind') return;
    expect(s.commits.map(c => c.subject)).toEqual(['Add a rule']);    // only what changed the core
    expect(s.diff).toContain('+- A new rule.');
    expect(s.diff).not.toContain('README');

    const r = await coreUpdate(proj, s.next);
    expect(r).toMatchObject({ ok: true });
    expect(fs.readFileSync(path.join(proj, '.hemvist', 'AGENTS.md'), 'utf8')).toContain('- A new rule.');
    expect(git(proj, 'log', '-2', '--format=%s')).toMatch(/^Update \.hemvist to /m);   // then, the first time, keeping transcripts/ out
    expect(git(proj, 'status', '--porcelain')).toBe('');
    expect(await coreStatus(proj)).toMatchObject({ state: 'current' });
    expect((await coreUpdate(proj, 'not a sha')).ok).toBe(false);
  });

  test('taken on its own when nothing holds it back; held back by uncommitted core edits, overlapping edits or a working conversation', { timeout: 60000 }, async () => {
    const { up, proj } = setup();
    fs.appendFileSync(path.join(up, '.hemvist', 'AGENTS.md'), '- Rule one.\n');
    git(up, 'commit', '-qam', 'Rule one');

    expect(await autoUpdate(proj, () => true, 0)).toBeNull();                    // a conversation is working
    expect(await autoUpdate(proj, () => false)).toBeNull();                      // a commit in the last ten minutes: someone is at work
    fs.appendFileSync(path.join(proj, '.hemvist', 'AGENTS.md'), '- A local rule.\n');
    expect(await coreStatus(proj)).toMatchObject({ state: 'behind', held: '.hemvist/ has changes not yet committed' });
    expect(await autoUpdate(proj, () => false, 0)).toBeNull();
    git(proj, 'commit', '-qam', 'A local rule at the same place');               // committed, but where the upstream also wrote
    expect(await coreStatus(proj)).toMatchObject({ state: 'behind', held: "the upstream's changes overlap edits made to .hemvist/ here" });
    git(proj, 'reset', '-q', '--hard', 'HEAD~1');

    const next = git(up, 'rev-parse', 'HEAD');
    expect(await autoUpdate(proj, () => false, 0)).toBe(next);
    expect(fs.readFileSync(path.join(proj, '.hemvist', 'AGENTS.md'), 'utf8')).toContain('- Rule one.');
    const s = await coreStatus(proj);
    expect(s).toMatchObject({ state: 'current', last: { to: next.slice(0, 7) } });
    if (s.state === 'current') expect(s.last?.commits.map(c => c.subject)).toEqual(['Rule one']);
    expect(await autoUpdate(proj, () => false, 0)).toBeNull();                      // nothing more to take
  });

  test("an update adds the starter files the new version brings, even when the project's update.py is too old to", { timeout: 60000 }, async () => {
    const { up, proj } = setup();
    const script = path.join(proj, '.hemvist', 'update.py');            // as an update.py from before starter files
    fs.writeFileSync(script, fs.readFileSync(script, 'utf8').replaceAll('--status', '--stat-us').replace('    print(f"Updated .hemvist/ to {short(new)}.", file=TALK)\n    finish(old, new, root)\n', '    print(f"Updated .hemvist/ to {short(new)}.")\n'));
    expect(fs.readFileSync(script, 'utf8')).not.toMatch(/\n    finish\(old, new, root\)\n/);
    git(proj, 'commit', '-qam', 'old update.py');
    fs.writeFileSync(path.join(up, '.hemvist', 'skeleton', 'NEW.md'), 'new\n');
    git(up, 'add', '-A'); git(up, 'commit', '-qm', 'A new starter file');
    expect(await autoUpdate(proj, () => false, 0)).toBeTruthy();
    expect(fs.readFileSync(path.join(proj, 'NEW.md'), 'utf8')).toBe('new\n');
    expect(git(proj, 'log', '-1', '--format=%s')).toMatch(/^Add the core's new starter files \(NEW\.md\)/);
  });
});
