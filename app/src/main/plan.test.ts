// PLAN.md read into the board's sections, from the core's format and from the looser ways a person may write it.
import { describe, expect, test } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DONE_HEAD, addDone, addItem, editItem, finishedFromDone, finishedFromLog, moveItem, parsePlan, plan, removeItem } from './plan';

const items = (text: string) => Object.fromEntries(parsePlan(text).map(s => [s.name, s.items]));

describe('plan', () => {
  test('the core format: four sections, bullets and a numbered Next, the intro left out', () => {
    expect(items(`# PLAN.md\n\nThe work ahead.\n\n## Now\n\n- Build the board (agent). → [PROJECT.md](PROJECT.md#x)\n\n## Next\n\n1. First\n2. Second\n\n## Waiting on\n\n## Later\n\n- Someday\n`)).toEqual({
      Now: ['Build the board (agent). → [PROJECT.md](PROJECT.md#x)'], Next: ['First', 'Second'], 'Waiting on': [], Later: ['Someday'],
    });
  });

  test('headings in any case and order, a missing one empty, an unknown one ignored, continuation lines joined', () => {
    expect(items(`## later\n* a\n## Ideas\n- not shown\n## NOW\n- b\n  more of b\n  - a sub-item, left to the file\n`)).toEqual({
      Now: ['b more of b'], Next: [], 'Waiting on': [], Later: ['a'],
    });
  });

  test('a project without PLAN.md', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'plan-test-'));
    expect(plan(root)).toMatchObject({ exists: false });
    fs.writeFileSync(path.join(root, 'PLAN.md'), '## Now\r\n- x\r\n');
    expect(plan(root)).toEqual({ exists: true, sections: [{ name: 'Now', items: ['x'] }, { name: 'Next', items: [] }, { name: 'Waiting on', items: [] }, { name: 'Later', items: [] }] });
  });
});

const PLAN = `# PLAN.md

Intro.

## Now

- Build the board (agent). → [PROJECT.md](PROJECT.md#x) · [plan](plans/build.md)
  a note under it

## Next

1. First (agent).
2. Second (Rasmus).

## Waiting on

## Later

- Someday.
`;

describe('changing the board', () => {
  test('a card added to an empty section, and to the end of Next with its number', () => {
    const a = addItem(PLAN, 'Waiting on', 'Sign in (Rasmus).');
    expect(a).toContain('## Waiting on\n\n- Sign in (Rasmus).\n\n## Later');
    expect(addItem(PLAN, 'Next', 'Third (agent).')).toContain('2. Second (Rasmus).\n3. Third (agent).\n');
  });
  test('moving a card takes the lines under it along, and Next stays numbered in order', () => {
    const m = moveItem(PLAN, parsePlan(PLAN)[0].items[0], 'Next', 1);   // the card's text as the board has it
    expect(m).toContain('## Now\n\n## Next\n\n1. First (agent).\n2. Build the board (agent). → [PROJECT.md](PROJECT.md#x) · [plan](plans/build.md)\n  a note under it\n3. Second (Rasmus).');
    expect(moveItem(PLAN, 'Second (Rasmus).', 'Next', 0)).toContain('1. Second (Rasmus).\n2. First (agent).');
    expect(moveItem(PLAN, 'First (agent).', 'Later', 0)).toContain('## Next\n\n1. Second (Rasmus).\n\n## Waiting on\n\n## Later\n\n- First (agent).\n- Someday.');
  });
  test('a card taken off leaves the rest of the file as it was', () => {
    expect(removeItem(PLAN, 'First (agent).')).toBe(PLAN.replace('1. First (agent).\n2. Second', '1. Second'));
    expect(() => removeItem(PLAN, 'Not there.')).toThrow();
  });
});

describe('what left the board', () => {
  const commit = (sha: string, subject: string, dropped: string, diff: string) => `\x1e${sha}\x1f1700000000\x1f${subject}\x1f${dropped}\n\n${diff}`;
  test('done unless the commit says dropped; a reworded or moved item is not finished', () => {
    const log = commit('aaaaaaa1', 'Ship it', '', '-- Ship the app (agent). → [plan](plans/ship.md)\n')
      + commit('bbbbbbb2', 'PLAN.md: drop Old idea', 'Old idea.', '-- Old idea.\n')
      + commit('ccccccc3', 'Rename', '', '-- Full chat mode: the ask box and the view (agent).\n+- Conversations: the ask box and the view (agent).\n')
      + commit('ddddddd4', 'Move', '', '-1. Still here (agent).\n');
    expect(finishedFromLog(log, ['- Still here (agent).'.slice(2)])).toEqual([
      { text: 'Ship the app (agent).', how: 'done', sha: 'aaaaaaa', when: 1700000000000, subject: 'Ship it' },
      { text: 'Old idea.', how: 'dropped', sha: 'bbbbbbb', when: 1700000000000, subject: 'PLAN.md: drop Old idea' },
    ]);
  });
});

describe('editing a card', () => {
  test('what it is and who holds it change; a note, the links and the lines under it stay', () => {
    const e = editItem(PLAN, parsePlan(PLAN)[0].items[0], 'Build the kanban board', 'Rasmus');
    expect(e).toContain('- Build the kanban board (Rasmus). → [PROJECT.md](PROJECT.md#x) · [plan](plans/build.md)\n  a note under it\n');
    expect(editItem(PLAN, 'Someday.', 'Some day, maybe')).toContain('- Some day, maybe.\n');
    const n = '1. Decide it (Rasmus; the agent brings the options). → [a](a.md)';
    expect(editItem('## Next\n\n' + n + '\n', 'Decide it (Rasmus; the agent brings the options). → [a](a.md)', 'Decide it soon', 'agent'))
      .toBe('## Next\n\n1. Decide it soon (agent; the agent brings the options). → [a](a.md)\n');
  });
});

test('DONE.md: a finished item goes to the top of its entries, and reading takes the newest first, capped', () => {
  const at = new Date(2026, 11, 14, 9).getTime();
  const one = addDone('', 'First (agent). → [plan](plans/first.md)', 'done', at);
  expect(one).toBe(DONE_HEAD + '\n- **2026-12-14** · Done · First (agent). → [plan](plans/first.md)\n');
  const two = addDone(one, 'Second (Rasmus).', 'dropped', at);
  expect(two.split('\n').filter(l => l.startsWith('- '))).toEqual(['- **2026-12-14** · Dropped · Second (Rasmus).', '- **2026-12-14** · Done · First (agent). → [plan](plans/first.md)']);
  expect(finishedFromDone(two).map(f => [f.text, f.how])).toEqual([['Second (Rasmus).', 'dropped'], ['First (agent).', 'done']]);
  expect(finishedFromDone(two, 1)).toHaveLength(1);
});
