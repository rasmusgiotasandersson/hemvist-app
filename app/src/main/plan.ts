// A project's PLAN.md, read into the sections the overview shows as a board. The format is the core's (in
// .hemvist/AGENTS.md): a section per `## ` heading, one list item per piece of work. Whatever else the file holds
// (its intro, sub-lists, a section the core does not name) is left to the file itself, which the board links to.
import fs from 'node:fs';
import path from 'node:path';
import { alike, itemKey, reword } from './planlink';
export { alike, itemKey };

export const SECTIONS = ['Now', 'Next', 'Waiting on', 'Later'] as const;
export interface Section { name: string; items: string[] }   // each item as written, inline markdown included
export interface Plan { exists: boolean; sections: Section[] }

export function parsePlan(text: string): Section[] {
  const found = new Map<string, string[]>();
  let current: string[] | null = null;
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    const h = /^##\s+(.+?)\s*#*\s*$/.exec(line);
    if (h) {
      const name = SECTIONS.find(s => s.toLowerCase() === h[1].toLowerCase());
      current = name ? (found.get(name) ?? found.set(name, []).get(name)!) : null;
      continue;
    }
    if (/^#\s/.test(line)) { current = null; continue; }
    if (!current) continue;
    const item = /^(?:[-*+]|\d+[.)])\s+(.*)$/.exec(line);   // only top-level items; indented lines belong to the one above
    if (item) current.push(item[1].trim());
    else if (/^\s+\S/.test(line) && current.length && !/^\s+(?:[-*+]|\d+[.)])\s/.test(line)) current[current.length - 1] += ' ' + line.trim();
  }
  return SECTIONS.map(name => ({ name, items: found.get(name) ?? [] }));
}

export function plan(root: string): Plan {
  const p = path.join(root, 'PLAN.md');
  if (!fs.existsSync(p)) return { exists: false, sections: SECTIONS.map(name => ({ name, items: [] })) };
  return { exists: true, sections: parsePlan(fs.readFileSync(p, 'utf8')) };
}

// ── Changing the board: adding a card, moving one, and taking one off as done or dropped ──────────────────────────
// Each change rewrites PLAN.md as text, touching only the lines it moves: the item's own line, the lines indented
// under it, and Next's numbers, which follow the order. Everything else in the file stays as written.
export type SectionName = typeof SECTIONS[number];
const ITEM = /^(?:[-*+]|\d+[.)])\s+(.*)$/;
const HEADING = /^#{1,2}\s/;

interface Block { section: SectionName; start: number; end: number; text: string }
function layout(lines: string[]) {
  const headings = new Map<SectionName, number>(), items: Block[] = [];
  let section: SectionName | null = null;
  for (let i = 0; i < lines.length; i++) {
    const h = /^##\s+(.+?)\s*#*\s*$/.exec(lines[i]);
    if (h) { section = SECTIONS.find(s => s.toLowerCase() === h[1].toLowerCase()) ?? null; if (section && !headings.has(section)) headings.set(section, i); continue; }
    if (HEADING.test(lines[i])) { section = null; continue; }
    const m = section && ITEM.exec(lines[i]);
    if (!section || !m) continue;
    let end = i + 1, text = m[1].trim();
    for (; end < lines.length && /^\s+\S/.test(lines[end]); end++) if (!/^\s+(?:[-*+]|\d+[.)])\s/.test(lines[end])) text += ' ' + lines[end].trim();
    items.push({ section, start: i, end, text });
    i = end - 1;
  }
  return { headings, items };
}
const sectionEnd = (lines: string[], heading: number) => { let i = heading + 1; while (i < lines.length && !HEADING.test(lines[i])) i++; return i; };
function renumber(lines: string[]) {   // Next is numbered in order; the other sections are bullets
  let n = 0;
  for (const b of layout(lines).items) {
    const want = b.section === 'Next' ? `${++n}. ` : '- ';
    lines[b.start] = lines[b.start].replace(/^(?:[-*+]|\d+[.)])\s+/, want);
  }
  return lines;
}
// Puts a block of lines into a section, before its index-th item (at its end when there is no such item).
function place(lines: string[], section: SectionName, index: number, block: string[]) {
  const { headings, items } = layout(lines);
  let h = headings.get(section);
  if (h === undefined) {                   // a section the file lacks is added at its end
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    lines.push('', `## ${section}`, '');
    h = lines.length - 2;
    lines.push('');
  }
  const mine = items.filter(b => b.section === section);
  let at: number;
  if (index < mine.length) at = mine[Math.max(0, index)].start;
  else if (mine.length) at = mine[mine.length - 1].end;
  else {
    at = h + 1;
    if (lines[at] !== undefined && !lines[at].trim()) at++; else lines.splice(at++, 0, '');
    if (at >= sectionEnd(lines, h) && lines[at] !== undefined) lines.splice(at, 0, '');   // keep a blank line before the next heading
  }
  lines.splice(at, 0, ...block);
}
const find = (lines: string[], item: string) => { const k = itemKey(item); return layout(lines).items.find(b => itemKey(b.text) === k); };
const split = (text: string) => text.replace(/\r\n?/g, '\n').split('\n');
// Takes an item's lines out, and the blank line it leaves doubled when its section is now empty.
function cut(lines: string[], b: Block) {
  const block = lines.splice(b.start, b.end - b.start);
  if (b.start > 0 && !lines[b.start - 1]?.trim() && !lines[b.start]?.trim() && b.start < lines.length) lines.splice(b.start, 1);
  return block;
}

export function addItem(text: string, section: SectionName, line: string) {
  const lines = split(text);
  place(lines, section, Infinity, ['- ' + line.replace(/\s+/g, ' ').trim()]);
  return renumber(lines).join('\n');
}
export function moveItem(text: string, item: string, to: SectionName, index: number) {
  const lines = split(text), b = find(lines, item);
  if (!b) throw new Error('That item is no longer in PLAN.md.');
  const before = layout(lines).items.filter(x => x.section === to && x.start < b.start).length;
  const block = cut(lines, b);
  place(lines, to, b.section === to && index > before ? index - 1 : index, block);
  return renumber(lines).join('\n');
}
// Rewords a card: the item's first line gets what it is and who holds it; lines under it stay.
export function editItem(text: string, item: string, what: string, who?: string) {
  const lines = split(text), b = find(lines, item);
  if (!b) throw new Error('That item is no longer in PLAN.md.');
  const m = /^(\s*(?:[-*+]|\d+[.)])\s+)(.*)$/.exec(lines[b.start])!;
  lines[b.start] = m[1] + reword(m[2], what, who);
  return lines.join('\n');
}
export function removeItem(text: string, item: string) {
  const lines = split(text), b = find(lines, item);
  if (!b) throw new Error('That item is no longer in PLAN.md.');
  cut(lines, b);
  return renumber(lines).join('\n');
}

// ── What left the board: DONE.md, and git for what left before it ───────────────────────────────────────────────────
// The core's rule: a done or dropped item's line moves to the top of DONE.md, newest first, as
// "- **<date>** · Done · <the item's line>" (or Dropped, then a sentence on why).
export interface Finished { text: string; how: 'done' | 'dropped'; sha: string; when: number; subject: string }
const ENTRY = /^[-*+]\s+\*\*(\d{4})-(\d{2})-(\d{2})\*\*\s+·\s+(Done|Dropped)\s+·\s+(.*)$/i;
export const DONE_HEAD = `# DONE.md

The work that has been finished or given up, newest first: each item's line as it stood in \`PLAN.md\`, with the date it left the plan, and its plan file, which keeps how and why. The rules are in \`.hemvist/AGENTS.md\`.
`;
// The newest entries of DONE.md, at most `limit`, in the order the file has them (newest first).
export function finishedFromDone(text: string, limit = 40): Finished[] {
  const out: Finished[] = [];
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    const m = ENTRY.exec(line);
    if (!m) continue;
    out.push({ text: itemKey(m[5].trim()), how: m[4].toLowerCase() === 'dropped' ? 'dropped' : 'done', sha: '', when: new Date(+m[1], +m[2] - 1, +m[3], 12).getTime(), subject: '' });
    if (out.length >= limit) break;
  }
  return out;
}
const day = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// Puts an item's line at the top of DONE.md's entries, under its heading and introduction; a missing file starts
// from the core's.
export function addDone(text: string, item: string, how: 'done' | 'dropped', when = Date.now()) {
  const lines = split(text.trim() ? text : DONE_HEAD);
  const entry = `- **${day(when)}** · ${how === 'done' ? 'Done' : 'Dropped'} · ${item.replace(/\s+/g, ' ').trim()}`;
  let at = lines.findIndex(l => /^[-*+]\s/.test(l));
  if (at < 0) {
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    lines.push('', entry, '');
  } else lines.splice(at, 0, entry);
  return lines.join('\n');
}
// What left the board: DONE.md's entries first, then what git shows leaving PLAN.md before DONE.md held it.
export function finished(fromDone: Finished[], fromLog: Finished[], limit = 40) {
  const older = fromLog.filter(g => !fromDone.some(d => alike(d.text, g.text)));
  return [...fromDone, ...older].sort((a, b) => b.when - a.when).slice(0, limit);
}

// An item that leaves PLAN.md in a commit, and does not come back reworded in that commit or stand on the board
// today, was done, or dropped when the commit says so in a "Plan-Dropped: <item>" trailer (the core's earlier rule).
export function finishedFromLog(log: string, current: string[], limit = 40): Finished[] {
  const out: Finished[] = [];
  for (const chunk of log.split('\x1e').slice(1)) {
    const [head, ...rest] = chunk.split('\n');
    const [sha, when, subject, dropped = ''] = head.split('\x1f');
    const diff = rest.join('\n');
    const gone: string[] = [], came: string[] = [];
    for (const l of diff.split('\n')) {
      if (l.startsWith('---') || l.startsWith('+++')) continue;
      const m = /^([-+])((?:[-*+]|\d+[.)])\s+.*)$/.exec(l);
      if (m) (m[1] === '-' ? gone : came).push(ITEM.exec(m[2])![1].trim());
    }
    const drops = dropped.split('\x1d').map(s => s.trim()).filter(Boolean);
    for (const t of gone) {
      if (came.some(c => alike(c, t)) || current.some(c => alike(c, t)) || out.some(o => alike(o.text, t))) continue;
      out.push({ text: itemKey(t), how: drops.some(d => alike(d, t)) ? 'dropped' : 'done', sha: sha.slice(0, 7), when: Number(when) * 1000, subject });
      if (out.length >= limit) return out;
    }
  }
  return out;
}
export const FINISHED_LOG = ['log', '--since=120.days', '-p', '--no-color', '--unified=0', '--format=%x1e%H%x1f%ct%x1f%s%x1f%(trailers:key=Plan-Dropped,valueonly,separator=%x1d)', '--', 'PLAN.md'];
