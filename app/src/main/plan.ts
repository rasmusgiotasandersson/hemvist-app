// A project's PLAN.md, read into the sections the overview shows as a board. The format is the kit's (in
// .hemvist/AGENTS.md): a section per `## ` heading, one list item per piece of work. Whatever else the file holds
// (its intro, sub-lists, a section the kit does not name) is left to the file itself, which the board links to.
import fs from 'node:fs';
import path from 'node:path';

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
