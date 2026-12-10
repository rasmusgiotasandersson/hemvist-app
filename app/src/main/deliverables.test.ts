// deliverables.toml: main outputs and reports, read into one indexed list.
import { test } from 'vitest';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { deliverables, Runner, type Spec } from './deliverables';
import { Registry } from './projects';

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

// The runner: each deliverable launched as a process of its own, found again by its record after Hemvist restarts.
function setup() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cp-home-'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cp-proj-'));
  fs.writeFileSync(path.join(dir, 'deliverables.toml'), `
[[deliverable]]
name = "App"
run = "serve --port {port}"

[[report]]
name = "Board"
open = "board.html"
`);
  const launched: Spec[] = [], asked: string[] = [];
  const ui = { launch: (s: Spec) => { launched.push(s); }, confirm: async (m: string) => { asked.push(m); return true; } };
  const runner = new Runner(new Registry(path.join(home, 'projects.json')), ui, home);
  const [app, board] = deliverables(dir).items;
  return { home, dir, launched, asked, runner, app, board };
}
// What a deliverable's process writes while it runs, as standalone.ts does.
const pretend = (s: Spec, pid: number) => { fs.mkdirSync(path.dirname(s.record), { recursive: true }); fs.writeFileSync(s.record, JSON.stringify({ pid, dir: s.dir, index: s.index })); };

test('a served deliverable is launched with its command, port and own data folder, after the person allows it', async () => {
  const { home, dir, launched, asked, runner, app } = setup();
  await runner.openOne(dir, app);
  assert.strictEqual(asked.length, 1);
  const s = launched[0];
  assert.ok('run' in s.show && s.show.run === `serve --port ${s.show.port}` && s.show.cwd === dir);
  assert.ok(s.data.startsWith(path.join(home, 'deliverables')) && s.record.startsWith(path.join(home, 'running')));
  await runner.openOne(dir, app);              // not running (no record): launched again, without asking again
  assert.strictEqual(asked.length, 1);
  assert.ok('run' in launched[1].show && launched[1].show.port === (s.show as any).port);
});

test('one still running is brought forward, not started twice, and found again by a fresh runner', async () => {
  const { home, dir, launched, runner, board } = setup();
  await runner.openOne(dir, board);
  assert.ok('file' in launched[0].show && launched[0].show.file === path.join(dir, 'board.html'));
  pretend(launched[0], process.pid);           // a live process
  const again = new Runner(new Registry(path.join(home, 'projects.json')), { launch: (s: Spec) => { launched.push(s); }, confirm: async () => true }, home);
  assert.deepStrictEqual(again.running(dir).map(r => r.index), [board.index]);
  await again.openOne(dir, board);
  assert.deepStrictEqual(launched[1].show, { focus: true });
  assert.deepStrictEqual(again.running(path.join(dir, 'other')), []);
});

test('a record left by a process that has ended is dropped', async () => {
  const { dir, launched, runner, board } = setup();
  await runner.openOne(dir, board);
  const dead = spawnSync(process.execPath, ['-e', '0']).pid!;
  pretend(launched[0], dead);
  assert.deepStrictEqual(runner.running(dir), []);
  assert.ok(!fs.existsSync(launched[0].record));
});
