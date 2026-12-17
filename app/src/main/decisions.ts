// A project's DECISIONS.md, read into entries for the Decisions view. The core's line format (in .hemvist/AGENTS.md):
//   - **2026-12-10** · Rasmus, on Claude's proposal · What was decided. Why: the reason. → where it lives
// A line in any other shape is kept as written, so nothing in the file is hidden.
import fs from 'node:fs';
import path from 'node:path';

export interface Decision { date: string; who: string; what: string; why: string; where: string; raw: string }
export interface Decisions { exists: boolean; entries: Decision[] }

export function parseDecisions(text: string): Decision[] {
  const out: Decision[] = [];
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    const item = /^[-*+]\s+(.*)$/.exec(line);
    if (!item) { if (/^\s+\S/.test(line) && out.length) out[out.length - 1].raw += ' ' + line.trim(); continue; }
    const raw = item[1].trim();
    const m = /^\*\*([^*]+)\*\*\s*·\s*([^·]+?)\s*·\s*(.*)$/.exec(raw);
    if (!m) { out.push({ date: '', who: '', what: raw, why: '', where: '', raw }); continue; }
    const [body, where = ''] = m[3].split(/\s+→\s+/, 2);
    const w = /^(.*?)\s*Why:\s*(.*)$/.exec(body);
    out.push({ date: m[1].trim(), who: m[2].trim(), what: (w ? w[1] : body).trim(), why: w ? w[2].trim() : '', where: where.trim(), raw });
  }
  return out;
}

export function decisions(root: string): Decisions {
  const p = path.join(root, 'DECISIONS.md');
  if (!fs.existsSync(p)) return { exists: false, entries: [] };
  return { exists: true, entries: parseDecisions(fs.readFileSync(p, 'utf8')) };
}
