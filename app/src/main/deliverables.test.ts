// deliverables.toml: main outputs and reports, read into one indexed list.
import { test } from 'vitest';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { deliverables } from './deliverables';

test('deliverables come first and reports after them, marked, with indexes across both', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cp-test-'));
  fs.writeFileSync(path.join(dir, 'deliverables.toml'), `
[[report]]
name = "Board"
open = "brand/board.html"

[[deliverable]]
name = "App"
run = "npm run dev -- --port {port}"
`);
  const { items } = deliverables(dir);
  assert.deepStrictEqual(items.map(d => [d.index, d.name, d.report]), [[0, 'App', false], [1, 'Board', true]]);
});
