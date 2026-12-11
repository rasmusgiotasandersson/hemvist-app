// The workspace's backend: the requests its page makes to /api/..., answered in the main process for one project.
// It does what the browser workspace's server.py did, with the same answers, so the page behaves as it did. File work
// and git are done here; table formulas and link handling go to the kit's Python (kit.ts), which agents use too.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import type { Kit } from './kit';
import { summary } from './projects';
import { deliverables } from './deliverables';
import os from 'node:os';
import { FINISHED_LOG, addItem, editItem, finishedFromLog, moveItem, parsePlan, plan, removeItem, SECTIONS, type SectionName } from './plan';
import { planLink } from './planlink';
import { decisions } from './decisions';

export interface Reply { status: number; body: string; type: string }

const HEAVY = new Set(['.git', '.venv', 'node_modules', '__pycache__']);   // listed, but their contents load when opened
const NOTES = 'notes';
const UNTITLED = 'untitled';

class HttpError extends Error { constructor(readonly status: number, msg: string) { super(msg); } }
const json = (status: number, body: unknown): Reply => ({ status, body: JSON.stringify(body), type: 'application/json' });
const text = (body: string): Reply => ({ status: 200, body, type: 'text/plain; charset=utf-8' });

function run(cmd: string, args: string[], cwd?: string, env?: Record<string, string>): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise(resolve => execFile(cmd, args, { cwd, maxBuffer: 64 << 20, encoding: 'utf8', env: env && { ...process.env, ...env } },
    (err: any, stdout, stderr) => resolve({ code: err ? (typeof err.code === 'number' ? err.code : 1) : 0, stdout, stderr })));
}
const git = (root: string, ...args: string[]) => run('git', ['-C', root, ...args]);

// A path inside the project, or an error: nothing outside it, symbolic links followed, can be read or written.
function safe(root: string, rel: string | undefined): string {
  if (typeof rel !== 'string') throw new HttpError(404, 'not found');
  const realRoot = fs.realpathSync(root);
  let p = path.resolve(realRoot, rel);
  let probe = p, tail = '';
  while (!fs.existsSync(probe) && probe !== path.dirname(probe)) { tail = path.join(path.basename(probe), tail); probe = path.dirname(probe); }
  p = path.join(fs.realpathSync(probe), tail);
  if (p !== realRoot && !p.startsWith(realRoot + path.sep)) throw new HttpError(403, 'outside project');
  return p.replace(/[\\/]$/, '');
}
// Image files a document may show inline (pictures and charts), served for <img> tags through the app's own scheme.
const IMAGE_TYPES: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.avif': 'image/avif' };
export interface ImageReply { status: number; body: Buffer | string; headers: Record<string, string> }
// The bytes of one image inside the project, or why not. Images only, confined to the project like every other read.
export function image(root: string, rel: string): ImageReply {
  const no = (status: number, msg: string): ImageReply => ({ status, body: msg, headers: { 'Content-Type': 'text/plain' } });
  try {
    const p = safe(root, rel);
    const type = IMAGE_TYPES[path.extname(p).toLowerCase()];
    if (!type) return no(415, 'not an image');
    if (!fs.statSync(p, { throwIfNoEntry: false })?.isFile()) return no(404, 'not found');
    const headers: Record<string, string> = { 'Content-Type': type, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' };
    if (type === 'image/svg+xml') headers['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'";   // an SVG must not run script
    return { status: 200, body: fs.readFileSync(p), headers };
  } catch (e: any) {
    return e instanceof HttpError ? no(e.status, e.message) : no(500, 'could not read');
  }
}
const relOf = (root: string, p: string) => path.relative(fs.realpathSync(root), p).split(path.sep).join('/');

// Read as text the way the browser workspace did: UTF-8, line endings made \n. Anything else is not a text file.
function readText(p: string): string {
  const st = fs.statSync(p, { throwIfNoEntry: false });
  if (!st || st.isDirectory()) throw new HttpError(404, 'not found');
  try { return new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(p)).replace(/\r\n?/g, '\n'); }
  catch { throw new HttpError(415, 'not a text file'); }
}
const mtime = (p: string) => Number(fs.statSync(p, { bigint: true }).mtimeNs);

export interface Node { name: string; path: string; dir: boolean; lazy?: boolean; children?: Node[] }
// The folder as it is on disk, folders first. Heavy folders, and everything below a shallow listing, are listed empty
// and marked lazy; the page asks for their contents when they are opened.
export function tree(d: string, root: string, shallow = false): Node[] {
  const entries = fs.readdirSync(d, { withFileTypes: true });
  const isDir = (e: fs.Dirent) => e.isDirectory() || (e.isSymbolicLink() && fs.statSync(path.join(d, e.name), { throwIfNoEntry: false })?.isDirectory() === true);
  entries.sort((a, b) => (Number(!isDir(a)) - Number(!isDir(b))) || (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : a.name.toLowerCase() > b.name.toLowerCase() ? 1 : 0));
  return entries.map(e => {
    const full = path.join(d, e.name), rel = path.relative(root, full).split(path.sep).join('/');
    if (!isDir(e)) return { name: e.name, path: rel, dir: false };
    if (shallow || HEAVY.has(e.name)) return { name: e.name, path: rel, dir: true, lazy: true, children: [] };
    return { name: e.name, path: rel, dir: true, children: tree(full, root) };
  });
}

export function slug(line: string): string {
  const s = line.replace(/[#*_`>\[\]()!-]+/g, ' ').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return s.split('-').slice(0, 8).join('-').slice(0, 60).replace(/^-+|-+$/g, '');
}

// The new path for a still-untitled note, named from its first line, or null. Named once there is a second line of
// content, or when the person leaves the note (final).
export function autoname(root: string, rel: string, body: string, final: boolean): string | null {
  const dir = path.posix.dirname(rel), name = path.posix.basename(rel);
  if (dir !== NOTES || !new RegExp(`^${UNTITLED}(-\\d+)?\\.md$`).test(name)) return null;
  const lines = body.split(/\r\n|\r|\n/).filter(l => l.trim());
  if (!lines.length || !(final || lines.length > 1)) return null;
  const base = slug(lines[0]);
  if (!base) return null;
  let next = `${NOTES}/${base}.md`, n = 2;
  while (fs.existsSync(path.join(root, next))) next = `${NOTES}/${base}-${n++}.md`;
  return next;
}

// Commits notes as they are edited: only paths under notes/, and only those paths, so anything else the person has
// staged is left alone; the repository's own pre-commit hook still runs. One at a time per app.
let commitQueue: Promise<unknown> = Promise.resolve();
export function commitNotes(root: string, paths: string[]) {
  const job = commitQueue.then(() => commitNow(root, paths));
  commitQueue = job.catch(() => {});
  return job;
}
async function commitNow(root: string, given: string[]) {
  const paths = [...new Set(given.filter(p => p.startsWith(NOTES + '/')))].sort();
  if (!paths.length) return { committed: false, reason: 'not a note' };
  if ((await git(root, 'rev-parse', '--git-dir')).code) return { committed: false, reason: 'not a git repository' };
  const tracked: Record<string, boolean> = {};
  for (const p of paths) tracked[p] = (await git(root, 'ls-files', '--error-unmatch', '--', p)).code === 0;
  const keep = paths.filter(p => {
    const f = path.join(root, p);
    return !(fs.existsSync(f) && !fs.readFileSync(f, 'utf8').trim() && !tracked[p]);   // an empty new note is not worth a commit
  });
  if (!keep.length) return { committed: false, reason: 'nothing to commit' };
  await git(root, 'add', '--', ...keep);                                                 // also stages a deletion
  if ((await git(root, 'diff', '--cached', '--quiet', '--', ...keep)).code === 0) return { committed: false, reason: 'nothing to commit' };
  const title = (f: string) => {
    for (const l of fs.readFileSync(f, 'utf8').split('\n')) { const t = l.trim().replace(/^#+/, '').trim(); if (t) return t.slice(0, 70); }
    return path.basename(f, path.extname(f));
  };
  let message: string;
  if (keep.length === 1) {
    const p = keep[0], f = path.join(root, p);
    const verb = !fs.existsSync(f) ? 'Remove note' : tracked[p] ? 'Update note' : 'Add note';
    message = `${verb}: ${fs.existsSync(f) ? title(f) : path.basename(p)}`;
  } else message = 'Update notes: ' + keep.map(p => path.basename(p)).join(', ');
  const r = await git(root, 'commit', '-q', '-m', message, '--', ...keep);
  if (r.code) {
    const lines = (r.stdout + r.stderr).trim().split('\n').filter(l => l.trim());
    return { committed: false, error: (lines.at(-1) ?? 'git commit failed').slice(0, 200) };
  }
  return { committed: true, message };
}

// A change to the board made on the Work view: PLAN.md is rewritten and the change committed at once, with the
// person as its author. Only this change goes in: it is applied to the committed PLAN.md too and committed through an
// index of its own, so another session's uncommitted edits to PLAN.md, and anything staged, stay as they were. The
// pre-commit hook still runs. When the item is done or dropped, its plan file goes in the same commit (the kit's rule).
async function changePlan(root: string, change: (text: string) => string, message: string, alsoRemove?: string) {
  const job = commitQueue.then(async () => {
    const file = path.join(root, 'PLAN.md');
    const now = fs.readFileSync(file, 'utf8');
    const next = change(now);                                  // throws when the item is gone: nothing is written
    if (next === now) return { committed: false, reason: '' };   // dropped back where it was
    const head = await git(root, 'show', 'HEAD:PLAN.md');
    let committedNext: string | null = null;
    if (!head.code) { try { committedNext = change(head.stdout); } catch { committedNext = null; } }
    fs.writeFileSync(file, next);
    const gone = alsoRemove && fs.existsSync(path.join(root, alsoRemove)) ? alsoRemove : undefined;
    if (gone) fs.unlinkSync(path.join(root, gone));
    if ((await git(root, 'rev-parse', '--git-dir')).code) return { committed: false, reason: 'not a git repository' };
    if (head.code || committedNext === null) return { committed: false, reason: 'PLAN.md has changes that are not committed yet, so this one was saved but not committed' };
    const index = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-plan-')), 'index');
    const env = { GIT_INDEX_FILE: index };
    try {
      const blobFile = index + '.md';
      fs.writeFileSync(blobFile, committedNext);
      const blob = (await run('git', ['-C', root, 'hash-object', '-w', blobFile])).stdout.trim();
      const was = (await git(root, 'rev-parse', 'HEAD:PLAN.md')).stdout.trim();
      await run('git', ['-C', root, 'read-tree', 'HEAD'], undefined, env);
      await run('git', ['-C', root, 'update-index', '--cacheinfo', `100644,${blob},PLAN.md`], undefined, env);
      const tracked = gone && !(await git(root, 'cat-file', '-e', `HEAD:${gone}`)).code;
      if (tracked) await run('git', ['-C', root, 'update-index', '--force-remove', '--', gone!], undefined, env);
      const r = await run('git', ['-C', root, 'commit', '-q', '-m', message], undefined, env);
      if (r.code) {
        const lines = (r.stdout + r.stderr).trim().split('\n').filter(l => l.trim());
        return { committed: false, error: (lines.at(-1) ?? 'git commit failed').slice(0, 200) };
      }
      // The real index follows where it held the committed version, so git status shows only what is still uncommitted.
      const staged = (await git(root, 'ls-files', '-s', '--', 'PLAN.md')).stdout.split(/\s+/)[1];
      if (staged === was) await git(root, 'update-index', '--cacheinfo', `100644,${blob},PLAN.md`);
      if (tracked) await git(root, 'update-index', '--force-remove', '--', gone!);
      return { committed: true, message: message.split('\n')[0] };
    } finally { fs.rmSync(path.dirname(index), { recursive: true, force: true }); }
  });
  commitQueue = job.catch(() => {});
  return job;
}
const whatOf = (item: string) => item.split(/\s+→\s+/)[0].replace(/\s*\([^()]*\)\.?$/, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '').slice(0, 60);
const sectionOf = (s: unknown): SectionName => { const n = SECTIONS.find(x => x === s); if (!n) throw new HttpError(400, 'no such section'); return n; };

export async function handle(root: string, kit: Kit, method: string, url: string, body: string | null): Promise<Reply> {
  const u = new URL(url, 'http://workspace');
  const q = Object.fromEntries(u.searchParams);
  const route = `${method} ${u.pathname}`;
  try {
    switch (route) {
      case 'POST /api/ping': case 'POST /api/bye': return json(200, { ok: true });   // the browser's keep-alive; nothing to keep alive here
      case 'GET /api/alive': return json(200, { root });
      case 'GET /api/tree':
        if ('path' in q) return json(200, { children: tree(safe(root, q.path), fs.realpathSync(root), true) });
        return json(200, { name: path.basename(root), children: tree(fs.realpathSync(root), fs.realpathSync(root)) });
      case 'GET /api/overview': return json(200, await summary(root));
      case 'GET /api/deliverables': return json(200, deliverables(root));
      // user: the person's first name, as plan items name their holders ("Rasmus"), from git's user.name.
      case 'GET /api/plan': return json(200, { ...plan(root), user: (await git(root, 'config', 'user.name')).stdout.trim().split(/\s+/)[0] });
      case 'GET /api/plan/finished': {               // what left the board, from git: done or dropped
        const r = await git(root, ...FINISHED_LOG);
        const current = plan(root).sections.flatMap(x => x.items);
        return json(200, r.code ? [] : finishedFromLog(r.stdout, current));
      }
      case 'POST /api/plan/add': {
        const b = JSON.parse(body!), to = sectionOf(b.section);
        const what = String(b.what ?? '').replace(/\s+/g, ' ').trim().replace(/[.:]$/, ''), who = String(b.who ?? '').trim();
        if (!what) return json(400, { error: 'empty' });
        const line = who ? `${what} (${who}).` : `${what}.`;
        return json(200, await changePlan(root, t => addItem(t, to, line), `PLAN.md: add "${whatOf(line)}" to ${to}`));
      }
      case 'POST /api/plan/move': {
        const b = JSON.parse(body!), to = sectionOf(b.to), item = String(b.item);
        const from = parsePlan(fs.readFileSync(path.join(root, 'PLAN.md'), 'utf8')).find(x => x.items.includes(item))?.name;
        const msg = from === to ? `PLAN.md: reorder ${to}` : `PLAN.md: move "${whatOf(item)}" to ${to}`;
        return json(200, await changePlan(root, t => moveItem(t, item, to, Number(b.index) || 0), msg));
      }
      case 'POST /api/plan/edit': {                  // a card reworded, or handed to someone else, in place
        const b = JSON.parse(body!), item = String(b.item), what = String(b.what ?? '').trim();
        if (!what) return json(400, { error: 'empty' });
        const who = b.who === undefined ? undefined : String(b.who);
        return json(200, await changePlan(root, t => editItem(t, item, what, who), `PLAN.md: reword "${whatOf(item)}"`));
      }
      case 'POST /api/plan/finish': {                // done or dropped: the item leaves PLAN.md, with its plan file
        const b = JSON.parse(body!), item = String(b.item), dropped = b.how === 'dropped';
        const msg = dropped ? `PLAN.md: drop "${whatOf(item)}"\n\nPlan-Dropped: ${item.replace(/\s+/g, ' ')}` : `PLAN.md: "${whatOf(item)}" is done`;
        const own = planLink(item);
        return json(200, await changePlan(root, t => removeItem(t, item), msg, own));
      }
      case 'GET /api/decisions': return json(200, decisions(root));
      case 'GET /api/file': return text(readText(safe(root, q.path)));
      case 'GET /api/stat': return json(200, { mtime: mtime(safe(root, q.path)) });
      case 'POST /api/eval': return json(200, await kit.call('eval', { text: body ?? '' }));
      case 'GET /api/info': {                         // what deleting this path would cost
        const p = safe(root, q.path), rel = relOf(root, p);
        const [tracked, status, more] = await Promise.all([git(root, 'ls-files', '--error-unmatch', '--', rel), git(root, 'status', '--porcelain', '--', rel), kit.call('info', { root, rel })]);
        return json(200, { dir: fs.statSync(p).isDirectory(), tracked: tracked.code === 0, modified: !!status.stdout.trim(), ...more });
      }
      case 'POST /api/delete': {
        const p = safe(root, JSON.parse(body!).path), rel = relOf(root, p);
        if (p === fs.realpathSync(root) || rel === '.git' || rel.startsWith('.git/')) return json(403, { error: 'not allowed' });
        try { fs.statSync(p).isDirectory() ? fs.rmdirSync(p) : fs.unlinkSync(p); }   // a folder only when it is empty
        catch (e: any) { if (e.code === 'ENOENT') throw e; return json(409, { error: 'folder is not empty' }); }
        return json(200, { path: rel });
      }
      case 'POST /api/commit': {                       // commit notes (only paths under notes/ are ever committed)
        const rels = (JSON.parse(body!).paths as string[]).map(p => relOf(root, safe(root, p)));
        return json(200, await commitNotes(root, rels));
      }
      case 'GET /api/head': {                          // the last committed version of a file
        const rel = relOf(root, safe(root, q.path));
        const r = await git(root, 'show', `HEAD:${rel}`);
        return r.code ? json(404, { error: 'not committed' }) : text(r.stdout);
      }
      case 'PUT /api/file': {
        let p = safe(root, q.path);
        // base: the mtime the page last saw. If the file changed or went since, refuse rather than overwrite it.
        if ('base' in q && !fs.existsSync(p)) return json(409, { error: 'gone' });
        if ('base' in q && mtime(p) !== Number(q.base)) return json(409, { error: 'changed', mtime: mtime(p) });
        fs.mkdirSync(path.dirname(p), { recursive: true });
        fs.writeFileSync(p, body ?? '');
        let rel = relOf(root, p);
        const renamed = autoname(root, rel, body ?? '', q.final === '1');
        if (renamed) { await kit.call('rename', { root, from: rel, to: renamed }); rel = renamed; p = path.join(root, renamed); }
        return json(200, { path: rel, mtime: mtime(p) });
      }
      case 'POST /api/rename': {
        const req = JSON.parse(body!);
        safe(root, req.from); safe(root, req.to);
        const { changed } = await kit.call('rename', { root, from: req.from, to: req.to });
        return json(200, { path: req.to, changed });
      }
      case 'POST /api/new': {
        const req = JSON.parse(body || '{}');
        if (req.dir) { fs.mkdirSync(safe(root, req.path), { recursive: true }); return json(200, { path: req.path }); }
        let rel: string = req.path;
        if (!rel) { rel = `${NOTES}/${UNTITLED}.md`; let n = 2; while (fs.existsSync(path.join(root, rel))) rel = `${NOTES}/${UNTITLED}-${n++}.md`; }
        const p = safe(root, rel);
        if (fs.existsSync(p)) return json(409, { error: 'exists' });
        fs.mkdirSync(path.dirname(p), { recursive: true });
        fs.writeFileSync(p, '');
        return json(200, { path: relOf(root, p) });
      }
    }
    return json(404, { error: 'not found' });
  } catch (e: any) {
    if (e instanceof HttpError) return json(e.status, { error: e.message });
    if (['ENOENT', 'EISDIR', 'ENOTDIR'].includes(e?.code)) return json(404, { error: 'not found' });
    if (e?.code === 'EEXIST') return json(409, { error: 'exists' });
    return json(500, { error: String(e?.message ?? e) });
  }
}
