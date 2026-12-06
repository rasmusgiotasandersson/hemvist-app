// Projects: the app's registry of them, finding existing ones on disk, and reading their state from git.
// Plain Node, no Electron, so it can be tested on its own.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

// Folders never worth descending into when looking for projects.
const SKIP = new Set(['Library', 'node_modules', '.git', '.venv', '__pycache__', '.Trash', 'Applications', '.cache', '.npm', '.cargo', '.rustup']);

// A folder is a project if it is pinned to a template version, or has the template's process rules (older projects).
function isProject(dir) {
  return fs.existsSync(path.join(dir, '.template-source')) || fs.existsSync(path.join(dir, '.template', 'AGENTS.md'));
}

// Every project under `root`, at most `depth` folders down. A project's own subfolders are not searched.
function discover(root = os.homedir(), depth = 4) {
  const found = [];
  const walk = (dir, d) => {
    if (isProject(dir)) return found.push(dir);
    if (d === 0) return;
    let entries;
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

// The registry: which projects the person has, and which found ones they removed from the home view.
class Registry {
  constructor(file) {
    this.file = file;
    try { this.data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { this.data = {}; }
    this.data.projects ??= [];
    this.data.hidden ??= [];
  }
  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2));
  }
  list() { return this.data.projects.filter(p => fs.existsSync(p)); }
  add(dir) {
    dir = path.resolve(dir);
    this.data.hidden = this.data.hidden.filter(p => p !== dir);
    if (!this.data.projects.includes(dir)) this.data.projects.push(dir);
    this.save();
  }
  remove(dir) {
    this.data.projects = this.data.projects.filter(p => p !== dir);
    if (!this.data.hidden.includes(dir)) this.data.hidden.push(dir);
    this.save();
  }
  // Adds found projects the person has not removed. Returns the ones that are new.
  adopt(found) {
    const fresh = found.filter(p => !this.data.projects.includes(p) && !this.data.hidden.includes(p));
    this.data.projects.push(...fresh);
    if (fresh.length) this.save();
    return fresh;
  }
}

function git(dir, args) {
  return new Promise(resolve => execFile('git', ['-C', dir, ...args], { maxBuffer: 64 << 20 }, (err, out) => resolve(err ? null : out)));
}

// The template version a project is pinned to, from its git-config-format .template-source.
function readPin(dir) {
  try {
    const txt = fs.readFileSync(path.join(dir, '.template-source'), 'utf8');
    return { url: txt.match(/^\s*url\s*=\s*(.+)$/m)?.[1].trim() ?? null, commit: txt.match(/^\s*commit\s*=\s*(\w+)/m)?.[1] ?? null };
  } catch { return null; }
}

const SEP = '\x1f';
// What the home view shows about a project, all of it read from git and the folder.
async function summary(dir, now = Date.now()) {
  const name = path.basename(dir);
  const s = { dir, name, title: name, pin: readPin(dir), isGit: false };
  try {
    const h = fs.readFileSync(path.join(dir, 'PROJECT.md'), 'utf8').match(/^#\s+(.+)$/m)?.[1].trim();
    if (h && h !== 'PROJECT.md') s.title = h;
  } catch {}
  const log = await git(dir, ['log', `--format=%ct${SEP}%s${SEP}%(trailers:key=Co-Authored-By,valueonly,separator=;)`]);
  if (log === null) return s;
  s.isGit = true;
  const commits = log.split('\n').filter(Boolean).map(l => {
    const [t, subject, co] = l.split(SEP);
    return { t: +t * 1000, subject, agent: !!co?.trim() };
  });
  const DAY = 864e5;
  s.commits = commits.length;
  s.agentCommits = commits.filter(c => c.agent).length;
  s.last = commits[0] ? { t: commits[0].t, subject: commits[0].subject } : null;
  s.first = commits.at(-1)?.t ?? null;
  s.recent = commits.filter(c => now - c.t < 30 * DAY).length;
  // Commits per week over the last 12 weeks, oldest first.
  s.weeks = Array.from({ length: 12 }, (_, i) => commits.filter(c => Math.floor((now - c.t) / (7 * DAY)) === 11 - i).length);
  const status = await git(dir, ['status', '--porcelain']);
  s.changed = status === null ? null : status.split('\n').filter(Boolean).length;
  const remote = await git(dir, ['remote', 'get-url', 'origin']);
  s.origin = remote?.trim() || null;
  return s;
}

module.exports = { discover, isProject, Registry, summary, readPin };
