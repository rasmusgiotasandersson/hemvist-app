// The app's side of the plan: it asks the project's own copy of the core's plan.py (whose tests cover the format and each
// change in depth), so these check the line between them on a throwaway project.
import { describe, expect, test } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { addItem, editItem, finishItem, finished, moveItem, parsePlan, plan } from './plan';
import { claimItem } from './chat';
import { withCore } from '../testing/core';

const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
const git = (dir: string, ...a: string[]) => execFileSync('git', ['-C', dir, ...a], { env, encoding: 'utf8' });
const PLAN = '# PLAN.md\n\n## Now\n\n## Next\n\n1. First (agent).\n2. Second (Rasmus).\n\n## Waiting on\n\n## Later\n\n- Someday.\n';
function project(core = true) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'plan-test-')));
  git(dir, 'init', '-q', '-b', 'main');
  if (core) withCore(dir);
  fs.writeFileSync(path.join(dir, 'PLAN.md'), PLAN);
  git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', 'start');
  return dir;
}

describe('plan, through the core', () => {
  test('reads the four sections, from the file and from text', async () => {
    const dir = project();
    const p = await plan(dir);
    expect(p.exists).toBe(true);
    expect(p.sections.map(s => [s.name, s.items])).toEqual([['Now', []], ['Next', ['First (agent).', 'Second (Rasmus).']], ['Waiting on', []], ['Later', ['Someday.']]]);
    expect(parsePlan(dir, '## Now\n- x\n')[0].items).toEqual(['x']);
  });

  test('each change is one commit of the plan, made by the core', async () => {
    const dir = project();
    expect(await addItem(dir, 'Later', 'Another idea', 'agent')).toMatchObject({ committed: true });
    expect(git(dir, 'log', '-1', '--format=%s')).toBe('PLAN.md: add "#1 Another idea" to Later\n');
    expect(await moveItem(dir, 'First (agent).', 'Now', 0)).toMatchObject({ committed: true });
    expect(await editItem(dir, 'Second (Rasmus).', 'Second item', 'Rasmus')).toMatchObject({ committed: true });
    expect(await finishItem(dir, 'First (agent).', 'done')).toMatchObject({ committed: true });
    expect(fs.readFileSync(path.join(dir, 'DONE.md'), 'utf8')).toMatch(/· Done · First \(agent\)\./);
    expect((await finished(dir)).map(f => f.text)).toEqual(['First (agent).']);
    await expect(finishItem(dir, 'Not there.', 'done')).rejects.toThrow('no longer in PLAN.md');
  });

  test('the claim moves an item to Now and commits it with its plan file', async () => {
    const dir = project();
    fs.mkdirSync(path.join(dir, 'plans')); fs.writeFileSync(path.join(dir, 'plans', 'second.md'), 'The plan.\n');
    expect(await claimItem(dir, 'Second (Rasmus).', 'plans/second.md')).toBeNull();
    expect(git(dir, 'show', '--name-only', '--format=%s', 'HEAD').split('\n').filter(Boolean)).toEqual(['Claim: Second', 'PLAN.md', 'plans/second.md']);
  });

  test('a project whose core predates plan.py is told to update, not served by the app', async () => {
    const dir = project(false);
    await expect(plan(dir)).rejects.toThrow('has no plan.py yet');
    expect(await claimItem(dir, 'Second (Rasmus).', 'plans/second.md')).toContain('has no plan.py yet');
  });
});
