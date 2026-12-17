// DECISIONS.md read into entries, from the core's format and from lines in other shapes.
import { expect, test } from 'vitest';
import { parseDecisions } from './decisions';

test('the core format splits into date, who, what, why and where; other lines are kept as written', () => {
  const e = parseDecisions(`# DECISIONS.md\n\nIntro.\n\n- **2026-12-10** · Rasmus, on Claude's proposal · The sidebar holds the views. Why: files stay in sight. → PROJECT.md, e2560f2\n- A note in another shape\n`);
  expect(e).toHaveLength(2);
  expect(e[0]).toMatchObject({ date: '2026-12-10', who: "Rasmus, on Claude's proposal", what: 'The sidebar holds the views.', why: 'files stay in sight.', where: 'PROJECT.md, e2560f2' });
  expect(e[1]).toMatchObject({ date: '', what: 'A note in another shape' });
});
