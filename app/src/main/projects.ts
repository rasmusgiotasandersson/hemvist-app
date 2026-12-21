// Projects: the app's registry of them, finding existing ones on disk, and reading their state from git and PROJECT.md.
// Plain Node, no Electron, so it can be tested on its own.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';

// Folders never worth descending into when looking for projects.
const SKIP = new Set(['Library', 'node_modules', '.git', '.venv', '__pycache__', '.Trash', 'Applications', '.cache', '.npm', '.cargo', '.rustup']);

// A folder is a project if it carries the core (.hemvist/), or one of the core's older layouts: .soredia/, or .template/ and .template-source.
export const CORE = '.hemvist';
export function isProject(dir: string): boolean {
  return fs.existsSync(path.join(dir, CORE, 'AGENTS.md')) || oldCore(dir);
}
export function oldCore(dir: string): boolean {
  if (fs.existsSync(path.join(dir, CORE, 'AGENTS.md'))) return false;
  return fs.existsSync(path.join(dir, '.soredia', 'AGENTS.md')) || fs.existsSync(path.join(dir, '.template-source')) || fs.existsSync(path.join(dir, '.template', 'AGENTS.md'));
}

// Every project under `root`, at most `depth` folders down. A project's own subfolders are not searched.
export function discover(root = os.homedir(), depth = 4): string[] {
  const found: string[] = [];
  const walk = (dir: string, d: number) => {
    if (isProject(dir)) return void found.push(dir);
    if (d === 0) return;
    let entries: fs.Dirent[];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (!e.isDirectory() || e.isSymbolicLink() || SKIP.has(e.name)) continue;
      if (e.name.startsWith('.') && dir !== root) continue;
      walk(path.join(dir, e.name), d - 1);
    }
  };
  walk(root, depth);
  return found.sort();
}

export interface RegistryData {
  projects: string[];
  hidden: string[];
  scanned?: boolean;
  approved?: Record<string, string[]>;   // project -> commands the person allowed to run
  ports?: Record<string, number>;        // "project#index" -> the port a deliverable keeps
  lastUpstream?: string;                 // the upstream the last new project was made from
}

// The registry: which projects the person has, and which found ones they removed from the home view.
export class Registry {
  data: RegistryData;
  constructor(readonly file: string) {
    let data: Partial<RegistryData> = {};
    try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
    this.data = { ...data, projects: data.projects ?? [], hidden: data.hidden ?? [] };
  }
  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2));
  }
  list() { return this.data.projects.filter(p => fs.existsSync(p)); }
  add(dir: string) {
    dir = path.resolve(dir);
    this.data.hidden = this.data.hidden.filter(p => p !== dir);
    if (!this.data.projects.includes(dir)) this.data.projects.push(dir);
    this.save();
  }
  remove(dir: string) {
    this.data.projects = this.data.projects.filter(p => p !== dir);
    if (!this.data.hidden.includes(dir)) this.data.hidden.push(dir);
    this.save();
  }
  // Adds found projects the person has not removed. Returns the ones that are new.
  adopt(found: string[]) {
    const fresh = found.filter(p => !this.data.projects.includes(p) && !this.data.hidden.includes(p));
    this.data.projects.push(...fresh);
    if (fresh.length) this.save();
    return fresh;
  }
}

export function git(dir: string, args: string[]): Promise<string | null> {
  return new Promise(resolve => execFile('git', ['-C', dir, ...args], { maxBuffer: 64 << 20 }, (err, out) => resolve(err ? null : out)));
}

// The upstream version a project's core is pinned to, from its git-config-format .hemvist/upstream. None means the
// project is an upstream itself, its core the source.
export function readPin(dir: string): { url: string | null; commit: string | null } | null {
  try {
    const txt = fs.readFileSync(path.join(dir, CORE, 'upstream'), 'utf8');
    return { url: txt.match(/^\s*url\s*=\s*(.+)$/m)?.[1].trim() ?? null, commit: txt.match(/^\s*commit\s*=\s*(\w+)/m)?.[1] ?? null };
  } catch { return null; }
}

// The first paragraph of PROJECT.md that is prose (not a heading, list, table, quote, code or comment), without markup.
// What a project is called on screen: the heading of its PROJECT.md when it has one of its own, else its folder name
// written as a title ("my-app" becomes "My App"). Folder names are for the file system.
const SMALL = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'vs', 'with']);
export function titleCase(folder: string): string {
  const words = folder.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[\s_.-]+/).filter(Boolean);
  return words.map((w, i) => w !== w.toLowerCase() ? w
    : i > 0 && i < words.length - 1 && SMALL.has(w) ? w : w[0].toUpperCase() + w.slice(1)).join(' ');
}
export function displayName(dir: string): string {
  try {
    const h = fs.readFileSync(path.join(dir, 'PROJECT.md'), 'utf8').match(/^#\s+(.+)$/m)?.[1].trim();
    if (h && h !== 'PROJECT.md') return h;
  } catch {}
  return titleCase(path.basename(dir));
}

// What a project is, in a line or two. The README says it for people outside the project and is what they read first,
// so it comes first: its tagline (a bold-only line under the title) and its first prose paragraph. A project without
// a README, or one with no prose in it, falls back to the first paragraph of PROJECT.md.
function firstProse(file: string, withTagline: boolean): string | null {
  let text: string;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return null; }
  const clean = (p: string) => p.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*\*|__|\*|`/g, '').split(/\s+/).join(' ');
  const out: string[] = [];
  for (const para of text.split(/\n\s*\n/)) {
    const p = para.trim();
    if (!p || /^(#|[-*+]\s|\||<|>|```|!\[|\[!\[|\d+\.\s)/.test(p)) continue;
    if (withTagline && out.length === 0 && /^\*\*[^*]+\*\*$/.test(p) && !p.includes('\n')) { out.push(clean(p)); continue; }
    out.push(clean(p));
    break;
  }
  return out.length ? out.join(' ') : null;
}

export function summaryLine(dir: string): string | null {
  return firstProse(path.join(dir, 'README.md'), true) ?? firstProse(path.join(dir, 'PROJECT.md'), false);
}

// A new project: nothing written yet under "What this repo is" in PROJECT.md, or the starter's older "First task" section
// still there. The core's AGENTS.md sends an agent to the first conversation by the same test.
export function isNew(dir: string): boolean {
  let text: string;
  try { text = fs.readFileSync(path.join(dir, 'PROJECT.md'), 'utf8'); } catch { return false; }
  if (/^##\s+First task\b/m.test(text)) return true;
  const after = text.split(/^##\s+What this repo is[^\n]*$/m)[1];
  return after !== undefined && !after.split(/^##?\s/m)[0].replace(/<!--[\s\S]*?-->/g, '').trim();
}

// Whether the person has worked in Hemvist before, as far as can be told without asking: one of their other projects
// holds a conversation that names them.
export function usedBefore(others: string[], person: string): boolean {
  if (!person) return false;
  return others.some(dir => {
    const folder = path.join(dir, 'transcripts', 'conversations');
    try {
      return fs.readdirSync(folder).some(n => n.endsWith('.md') &&
        fs.readFileSync(path.join(folder, n), 'utf8').split('\n', 8).some(l => l.startsWith(`- Taking part: ${person}, `)));
    } catch { return false; }
  });
}

export interface Commit { t: number; subject: string; agent: boolean }   // t in milliseconds
export interface Summary {
  dir: string; name: string; title: string; summary: string | null; pin: ReturnType<typeof readPin>; oldCore: boolean; isGit: boolean; fresh: boolean;
  commits?: number; agentCommits?: number; recent?: number; weeks?: number[]; first?: number | null;
  last?: { t: number; subject: string } | null; latest?: Commit[]; changed?: number | null; origin?: string | null;
}

const SEP = '\x1f';
const DAY = 864e5;
// What the home view and a project's overview show about it, all read from git and the folder.
export async function summary(dir: string, now = Date.now()): Promise<Summary> {
  const name = path.basename(dir);
  const s: Summary = { dir, name, title: displayName(dir), summary: summaryLine(dir), pin: readPin(dir), oldCore: oldCore(dir), isGit: false, fresh: isNew(dir) };
  const log = await git(dir, ['log', `--format=%ct${SEP}%s${SEP}%(trailers:key=Co-Authored-By,valueonly,separator=;)`]);
  if (log === null) return s;
  s.isGit = true;
  const commits: Commit[] = log.split('\n').filter(Boolean).map(l => {
    const [t, subject, co] = l.split(SEP);
    return { t: +t * 1000, subject, agent: !!co?.trim() };
  });
  s.commits = commits.length;
  s.agentCommits = commits.filter(c => c.agent).length;
  s.last = commits[0] ? { t: commits[0].t, subject: commits[0].subject } : null;
  s.first = commits.at(-1)?.t ?? null;
  s.recent = commits.filter(c => now - c.t < 30 * DAY).length;
  // Commits per week over the last 12 weeks, oldest first.
  s.weeks = Array.from({ length: 12 }, (_, i) => commits.filter(c => Math.floor((now - c.t) / (7 * DAY)) === 11 - i).length);
  s.latest = commits.slice(0, 8);
  const status = await git(dir, ['status', '--porcelain']);
  s.changed = status === null ? null : status.split('\n').filter(Boolean).length;
  s.origin = (await git(dir, ['remote', 'get-url', 'origin']))?.trim() || null;
  return s;
}
