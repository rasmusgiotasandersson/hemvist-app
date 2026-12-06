// node --test: the registry, discovery and git summary, on throwaway folders.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { discover, Registry, summary } = require('./projects');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cp-test-'));

test('discover finds pinned and older projects, not their subfolders or skipped folders', () => {
  const root = tmp();
  const mk = (rel, file) => { fs.mkdirSync(path.join(root, rel), { recursive: true }); fs.writeFileSync(path.join(root, rel, file), ''); };
  mk('a', '.template-source');
  mk('b/.template', 'AGENTS.md');
  mk('a/nested', '.template-source');
  mk('node_modules/c', '.template-source');
  mk('deep/1/2/3/4/d', '.template-source');
  assert.deepStrictEqual(discover(root), [path.join(root, 'a'), path.join(root, 'b')]);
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
  const g = (...a) => execFileSync('git', ['-C', dir, ...a], { env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } });
  g('init', '-q');
  fs.writeFileSync(path.join(dir, 'PROJECT.md'), '# Seating plan\n');
  g('add', '.'); g('commit', '-qm', 'First');
  fs.writeFileSync(path.join(dir, 'x.md'), 'x');
  g('add', '.'); g('commit', '-qm', 'Second\n\nCo-Authored-By: Agent <noreply@example.com>');
  fs.writeFileSync(path.join(dir, 'y.md'), 'y');
  fs.writeFileSync(path.join(dir, '.template-source'), '[template]\n\turl = /up\n\tcommit = abc123\n');
  const s = await summary(dir);
  assert.strictEqual(s.title, 'Seating plan');
  assert.strictEqual(s.commits, 2);
  assert.strictEqual(s.agentCommits, 1);
  assert.strictEqual(s.recent, 2);
  assert.strictEqual(s.weeks[11], 2);
  assert.strictEqual(s.changed, 2);
  assert.deepStrictEqual(s.pin, { url: '/up', commit: 'abc123' });
  assert.strictEqual(s.last.subject, 'Second');
});
