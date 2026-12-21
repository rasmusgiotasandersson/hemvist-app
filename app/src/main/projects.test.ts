// The registry, discovery and git summary, on throwaway folders.
import { test } from 'vitest';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { discover, oldCore, Registry, summary, summaryLine, titleCase } from './projects';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cp-test-'));

test('discover finds projects with the core and with its older layout, not their subfolders or skipped folders', () => {
  const root = tmp();
  const mk = (rel: string, file: string) => { fs.mkdirSync(path.join(root, rel), { recursive: true }); fs.writeFileSync(path.join(root, rel, file), ''); };
  mk('a/.hemvist', 'AGENTS.md');
  mk('b/.template', 'AGENTS.md');
  mk('c', '.template-source');
  mk('e/.soredia', 'AGENTS.md');
  mk('a/nested/.hemvist', 'AGENTS.md');
  mk('node_modules/c', '.template-source');
  mk('deep/1/2/3/4/d', '.template-source');
  assert.deepStrictEqual(discover(root), [path.join(root, 'a'), path.join(root, 'b'), path.join(root, 'c'), path.join(root, 'e')]);
  assert.deepStrictEqual(['a', 'b', 'c', 'e'].map(d => oldCore(path.join(root, d))), [false, true, true, true]);
});

test('registry keeps removed projects out of later scans until added again', () => {
  const dir = tmp(), file = path.join(dir, 'reg.json');
  const r = new Registry(file);
  assert.deepStrictEqual(r.adopt([dir]), [dir]);
  r.remove(dir);
  assert.deepStrictEqual(new Registry(file).adopt([dir]), []);
  r.add(dir);
  assert.deepStrictEqual(new Registry(file).list(), [dir]);
});

test('summary counts commits, agent commits and uncommitted files', async () => {
  const dir = tmp();
  const g = (...a: string[]) => execFileSync('git', ['-C', dir, ...a], { env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } });
  g('init', '-q');
  fs.writeFileSync(path.join(dir, 'PROJECT.md'), '# Seating plan\n');
  g('add', '.'); g('commit', '-qm', 'First');
  fs.writeFileSync(path.join(dir, 'x.md'), 'x');
  g('add', '.'); g('commit', '-qm', 'Second\n\nCo-Authored-By: Agent <noreply@example.com>');
  fs.writeFileSync(path.join(dir, 'y.md'), 'y');
  fs.mkdirSync(path.join(dir, '.hemvist'));
  fs.writeFileSync(path.join(dir, '.hemvist', 'upstream'), '[upstream]\n\turl = /up\n\tcommit = abc123\n');
  const s = await summary(dir);
  assert.strictEqual(s.title, 'Seating plan');
  assert.strictEqual(s.commits, 2);
  assert.strictEqual(s.agentCommits, 1);
  assert.strictEqual(s.recent, 2);
  assert.strictEqual(s.weeks![11], 2);
  assert.strictEqual(s.changed, 2);   // y.md and the core folder
  assert.strictEqual(s.oldCore, false);
  assert.deepStrictEqual(s.pin, { url: '/up', commit: 'abc123' });
  assert.strictEqual(s.last!.subject, 'Second');
});

test('summary line is the first prose paragraph of PROJECT.md, without markup', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'PROJECT.md'), '# PROJECT.md\n\n## What\n\n- a list\n\n**Seating** helps with [plans](x.md) and `code`.\nSecond line.\n\nLater.\n');
  assert.strictEqual(summaryLine(dir), 'Seating helps with plans and code. Second line.');
});

test('summary line comes from the README: its tagline and first paragraph, badges skipped', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'PROJECT.md'), '# PROJECT.md\n\n## What\n\nOld text.\n');
  fs.writeFileSync(path.join(dir, 'README.md'), '# Lagom\n\n[![CI](a.svg)](b)\n\n**Calories, close enough.**\n\nA *counter* for people who quit.\n\n## More\n\nNo.\n');
  assert.strictEqual(summaryLine(dir), 'Calories, close enough. A counter for people who quit.');
  fs.writeFileSync(path.join(dir, 'README.md'), '# Only a title\n\n- a list\n');
  assert.strictEqual(summaryLine(dir), 'Old text.');
});

test('a folder name is shown as a title', () => {
  assert.strictEqual(titleCase('my-app'), 'My App');
  assert.strictEqual(titleCase('my_project'), 'My Project');
  assert.strictEqual(titleCase('state-of-the-art'), 'State of the Art');
  assert.strictEqual(titleCase('myGPTNotes'), 'My GPTNotes');
  assert.strictEqual(titleCase('hemvist'), 'Hemvist');
});
