// The workspace's backend, on throwaway projects: the answers the page relies on, the guards, and the core's Python.
import { afterAll, describe, expect, test } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { autoname, handle, image, slug } from './workspace';
import { deliverables } from './deliverables';
import { Core } from './core';
import { withCore } from '../testing/core';

const core = new Core(path.resolve(__dirname, '..', '..'));
afterAll(() => core.stop());
const project = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ws-test-')));
const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
const git = (dir: string, ...a: string[]) => execFileSync('git', ['-C', dir, ...a], { env, encoding: 'utf8' });
const call = async (root: string, method: string, url: string, body: unknown = null) => {
  const r = await handle(root, core, method, url, body === null ? null : typeof body === 'string' ? body : JSON.stringify(body));
  return { ...r, json: () => JSON.parse(r.body) };
};

describe('files', () => {
  test('the tree lists folders first and leaves heavy folders for later', async () => {
    const root = project();
    for (const p of ['b.md', 'A.md', 'notes/x.md', 'node_modules/m/i.js']) { fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true }); fs.writeFileSync(path.join(root, p), ''); }
    const t = (await call(root, 'GET', '/api/tree')).json();
    expect(t.children.map((n: any) => n.name)).toEqual(['node_modules', 'notes', 'A.md', 'b.md']);
    expect(t.children[0]).toMatchObject({ lazy: true, children: [] });
    expect((await call(root, 'GET', '/api/tree?path=node_modules')).json().children[0]).toMatchObject({ name: 'm', lazy: true });
  });

  test('reading text, refusing binary files, missing ones and paths outside the project', async () => {
    const root = project();
    fs.writeFileSync(path.join(root, 'a.md'), 'one\r\ntwo\n');
    fs.writeFileSync(path.join(root, 'b.bin'), Buffer.from([0xff, 0xfe, 0x00]));
    expect((await call(root, 'GET', '/api/file?path=a.md')).body).toBe('one\ntwo\n');
    expect((await call(root, 'GET', '/api/file?path=b.bin')).status).toBe(415);
    expect((await call(root, 'GET', '/api/file?path=nope.md')).status).toBe(404);
    expect((await call(root, 'GET', '/api/file?path=../x')).status).toBe(403);
    fs.symlinkSync('/etc', path.join(root, 'out'));
    expect((await call(root, 'GET', '/api/file?path=out/hosts')).status).toBe(403);
  });

  test('a save is refused when the file changed or went since the page read it', async () => {
    const root = project();
    fs.writeFileSync(path.join(root, 'a.md'), 'x');
    const { mtime } = (await call(root, 'GET', '/api/stat?path=a.md')).json();
    const saved = (await call(root, 'PUT', `/api/file?path=a.md&base=${mtime}`, 'y')).json();
    expect(fs.readFileSync(path.join(root, 'a.md'), 'utf8')).toBe('y');
    expect((await call(root, 'PUT', `/api/file?path=a.md&base=${mtime}`, 'z')).json()).toMatchObject({ error: 'changed', mtime: saved.mtime });
    fs.unlinkSync(path.join(root, 'a.md'));
    expect((await call(root, 'PUT', `/api/file?path=a.md&base=${saved.mtime}`, 'z')).json()).toEqual({ error: 'gone' });
  });

  test('new notes, folders and files, and deleting with its guards', async () => {
    const root = project();
    expect((await call(root, 'POST', '/api/new', {})).json().path).toBe('notes/untitled.md');
    expect((await call(root, 'POST', '/api/new', {})).json().path).toBe('notes/untitled-2.md');
    expect((await call(root, 'POST', '/api/new', { path: 'docs/a.md' })).json().path).toBe('docs/a.md');
    expect((await call(root, 'POST', '/api/new', { path: 'docs/a.md' })).status).toBe(409);
    expect((await call(root, 'POST', '/api/new', { path: 'empty', dir: true })).status).toBe(200);
    expect((await call(root, 'POST', '/api/delete', { path: 'docs' })).status).toBe(409);
    expect((await call(root, 'POST', '/api/delete', { path: 'empty' })).status).toBe(200);
    expect((await call(root, 'POST', '/api/delete', { path: 'docs/a.md' })).status).toBe(200);
    fs.mkdirSync(path.join(root, '.git'));
    expect((await call(root, 'POST', '/api/delete', { path: '.git' })).status).toBe(403);
  });
});

describe('notes', () => {
  test('slugs and the names untitled notes get', () => {
    expect(slug('## Pricing ideas for Q4!')).toBe('pricing-ideas-for-q4');
    const root = project();
    expect(autoname(root, 'notes/untitled.md', 'Pricing ideas\n', false)).toBeNull();          // one line: not yet
    expect(autoname(root, 'notes/untitled.md', 'Pricing ideas\nmore', false)).toBe('notes/pricing-ideas.md');
    expect(autoname(root, 'notes/untitled-3.md', 'Pricing ideas', true)).toBe('notes/pricing-ideas.md');
    expect(autoname(root, 'notes/named.md', 'Pricing ideas\nmore', true)).toBeNull();          // only untitled notes
    expect(autoname(root, 'docs/untitled.md', 'Pricing ideas\nmore', true)).toBeNull();        // only in notes/
  });

  test('saving an untitled note names it and rewrites links to it, through the core', async () => {
    const root = project();
    fs.mkdirSync(path.join(root, 'notes'));
    fs.writeFileSync(path.join(root, 'notes/untitled.md'), '');
    fs.writeFileSync(path.join(root, 'index.md'), '[n](notes/untitled.md)\n');
    const r = (await call(root, 'PUT', '/api/file?path=notes/untitled.md&final=1', '# Big plan\n')).json();
    expect(r.path).toBe('notes/big-plan.md');
    expect(fs.readFileSync(path.join(root, 'index.md'), 'utf8')).toBe('[n](notes/big-plan.md)\n');
  });

  test('notes are committed on their own, other changes are left alone', async () => {
    const root = project();
    git(root, 'init', '-q');
    fs.mkdirSync(path.join(root, 'notes'));
    fs.writeFileSync(path.join(root, 'notes/a.md'), '# Idea\n');
    fs.writeFileSync(path.join(root, 'other.md'), 'x');
    git(root, 'add', 'other.md');
    expect((await call(root, 'POST', '/api/commit', { paths: ['notes/a.md', 'other.md'] })).json()).toEqual({ committed: true, message: 'Add note: Idea' });
    expect(git(root, 'status', '--porcelain')).toBe('A  other.md\n');
    expect((await call(root, 'GET', '/api/head?path=notes/a.md')).body).toBe('# Idea\n');
    expect((await call(root, 'GET', '/api/head?path=other.md')).status).toBe(404);
  });
});

describe('the core', () => {
  test('formula tables are recalculated by the core\'s eval_tables', async () => {
    const r = (await call(project(), 'POST', '/api/eval', '| A | B |\n|---|---|\n| 2 | 0 |\n<!-- FORMULAS:\n`B` = `A` * 3\n-->\n')).json();
    expect(r.errors).toEqual([]);
    expect(r.text).toMatch(/\|\s*2\s*\|\s*6\s*\|/);
  });

  test('what deleting would affect: tracked, links to it, its role', async () => {
    const root = project();
    git(root, 'init', '-q');
    fs.writeFileSync(path.join(root, 'PROJECT.md'), 'x');
    fs.writeFileSync(path.join(root, 'a.md'), '[p](PROJECT.md)\n');
    git(root, 'add', '.'); git(root, 'commit', '-qm', 'x');
    const i = (await call(root, 'GET', '/api/info?path=PROJECT.md')).json();
    expect(i).toMatchObject({ dir: false, tracked: true, modified: false, linkers: ['a.md'] });
    expect(i.roles.length).toBeGreaterThan(0);
  });
});

describe('deliverables.toml', () => {
  test('entries and their kinds, and what is wrong with the bad ones', () => {
    const root = project();
    expect(deliverables(root)).toEqual({ items: [], manifest: false });
    fs.writeFileSync(path.join(root, 'deliverables.toml'),
      '[[deliverable]]\nname = "App"\nrun = "serve {port}"\ncwd = "web"\n\n[[deliverable]]\nname = "Doc"\nopen = "notes/a.md"\n\n' +
      '[[deliverable]]\nname = "Page"\nopen = "app/index.html"\n\n[[deliverable]]\nname = "Both"\nopen = "a.md"\nrun = "x"\n\n' +
      '[[deliverable]]\nname = "Fixed"\nrun = "serve"\nport = 8791\n\n[[deliverable]]\nname = "Bad port"\nrun = "serve"\nport = "x"\n');
    const items: any[] = deliverables(root).items;
    expect(items.map(i => i.kind ?? 'error')).toEqual(['run', 'doc', 'page', 'error', 'run', 'error']);
    expect(items[0]).toMatchObject({ cwd: 'web', path: '/' });
    expect(items[4].port).toBe(8791);
    fs.writeFileSync(path.join(root, 'deliverables.toml'), '[[deliverable');
    expect(deliverables(root).error).toMatch(/could not be read/);
  });
});

describe('images', () => {
  test('image files are served with their type; SVGs cannot run script', () => {
    const root = project();
    fs.mkdirSync(path.join(root, 'docs'));
    const types: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', avif: 'image/avif' };
    for (const ext in types) fs.writeFileSync(path.join(root, 'docs', `pic.${ext}`), ext === 'svg' ? '<svg/>' : `bytes-${ext}`);
    for (const [ext, type] of Object.entries(types)) {
      const r = image(root, `docs/pic.${ext}`);
      expect(r.status).toBe(200);
      expect(r.headers['Content-Type']).toBe(type);
      expect(Buffer.from(r.body).equals(fs.readFileSync(path.join(root, 'docs', `pic.${ext}`)))).toBe(true);
      expect(r.headers['Content-Security-Policy']).toBe(ext === 'svg' ? "default-src 'none'; style-src 'unsafe-inline'" : undefined);
    }
  });

  test('only images, only inside the project', () => {
    const root = project(), outside = project();
    fs.writeFileSync(path.join(root, 'notes.md'), 'hi');
    fs.writeFileSync(path.join(outside, 'secret.png'), 'secret');
    fs.symlinkSync(path.join(outside, 'secret.png'), path.join(root, 'link.png'));
    expect(image(root, 'notes.md').status).toBe(415);
    expect(image(root, `../${path.basename(outside)}/secret.png`).status).toBe(403);
    expect(image(root, 'link.png').status).toBe(403);
    expect(image(root, 'missing.png').status).toBe(404);
    expect(image(root, '').status).toBe(415);
  });
});

describe('the Work board', () => {
  const PLAN = '# PLAN.md\n\n## Now\n\n- Build it (agent). → [plan](plans/build-it.md)\n\n## Next\n\n1. First (agent).\n2. Second (agent).\n\n## Waiting on\n\n## Later\n\n- Old idea.\n';
  const repo = () => {
    const root = withCore(project());
    git(root, 'init', '-q'); git(root, 'config', 'user.name', 'Rasmus'); git(root, 'config', 'user.email', 'r@example.com');
    fs.writeFileSync(path.join(root, 'PLAN.md'), PLAN);
    fs.mkdirSync(path.join(root, 'plans')); fs.writeFileSync(path.join(root, 'plans/build-it.md'), '# Build it\n');
    git(root, 'add', '.'); git(root, 'commit', '-qm', 'start');
    return root;
  };
  test('a change commits only itself: another uncommitted edit to PLAN.md stays uncommitted', async () => {
    const root = repo();
    fs.writeFileSync(path.join(root, 'PLAN.md'), PLAN.replace('- Old idea.', '- Old idea, edited elsewhere.'));
    const r = (await call(root, 'POST', '/api/plan/move', { item: 'Second (agent).', to: 'Next', index: 0 })).json();
    expect(r).toMatchObject({ committed: true, message: 'PLAN.md: reorder Next' });
    expect(git(root, 'show', 'HEAD:PLAN.md')).toContain('1. Second (agent).\n2. First (agent).\n\n## Waiting on\n\n## Later\n\n- Old idea.\n');
    expect(fs.readFileSync(path.join(root, 'PLAN.md'), 'utf8')).toContain('1. Second (agent).\n2. First (agent).\n\n## Waiting on\n\n## Later\n\n- Old idea, edited elsewhere.\n');
    expect(git(root, 'status', '--porcelain')).toBe(' M PLAN.md\n');
  });
  test('adding a card, then dropping one and finishing another: they move to the top of DONE.md, plan files kept', async () => {
    const root = repo();
    expect((await call(root, 'POST', '/api/plan/add', { section: 'Waiting on', what: 'Sign in.', who: 'Rasmus' })).json()).toMatchObject({ committed: true });
    expect((await call(root, 'GET', '/api/plan')).json()).toMatchObject({ user: 'Rasmus', sections: [{ name: 'Now' }, { name: 'Next' }, { name: 'Waiting on', items: ['#1 Sign in (Rasmus).'] }, { name: 'Later' }] });
    await call(root, 'POST', '/api/plan/finish', { item: 'Old idea.', how: 'dropped' });
    await call(root, 'POST', '/api/plan/finish', { item: 'Build it (agent). → [plan](plans/build-it.md)', how: 'done' });
    expect(fs.existsSync(path.join(root, 'plans/build-it.md'))).toBe(true);     // its plan file stays, for the record
    expect(git(root, 'status', '--porcelain')).toBe('');
    const done = git(root, 'show', 'HEAD:DONE.md').split('\n').filter(l => l.startsWith('- '));
    expect(done).toEqual([expect.stringMatching(/^- \*\*\d{4}-\d\d-\d\d\*\* · Done · Build it \(agent\)\. → \[plan\]\(plans\/build-it\.md\)$/), expect.stringMatching(/ · Dropped · Old idea\.$/)]);
    const f = (await call(root, 'GET', '/api/plan/finished')).json();
    expect(f.map((x: any) => [x.text, x.how])).toEqual([['Build it (agent).', 'done'], ['Old idea.', 'dropped']]);
    expect((await call(root, 'GET', '/api/plan/finished?limit=1')).json()).toHaveLength(1);
    expect(git(root, 'log', '-1', '--format=%an')).toBe('Rasmus\n');
  });
  test('work finished before DONE.md, read from git, still shows beside what DONE.md holds', async () => {
    const root = repo();
    fs.writeFileSync(path.join(root, 'PLAN.md'), PLAN.replace('- Old idea.\n', ''));
    git(root, 'commit', '-qam', 'Drop the old idea', '-m', 'Plan-Dropped: Old idea.');
    await call(root, 'POST', '/api/plan/finish', { item: 'Second (agent).', how: 'done' });
    const f = (await call(root, 'GET', '/api/plan/finished')).json();
    expect(f.map((x: any) => [x.text, x.how]).sort()).toEqual([['Old idea.', 'dropped'], ['Second (agent).', 'done']]);
  });
});
