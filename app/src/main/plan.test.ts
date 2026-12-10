// PLAN.md read into the board's sections, from the kit's format and from the looser ways a person may write it.
import { describe, expect, test } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parsePlan, plan } from './plan';

const items = (text: string) => Object.fromEntries(parsePlan(text).map(s => [s.name, s.items]));

describe('plan', () => {
  test('the kit format: four sections, bullets and a numbered Next, the intro left out', () => {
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
