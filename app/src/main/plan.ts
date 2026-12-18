// A project's PLAN.md as the app shows it. The format and every change to it belong to the core's `plan.py`
// (.hemvist/scripts/plan.py), which agents run too; this file only asks it and types what it answers.
import { alike, itemKey } from './planlink';
import { runCore, runCoreSync } from './corescript';
export { alike, itemKey };

export const SECTIONS = ['Now', 'Next', 'Waiting on', 'Later'] as const;
export type SectionName = typeof SECTIONS[number];
export interface Section { name: string; items: string[] }   // each item as written, inline markdown included
export interface Plan { exists: boolean; sections: Section[]; user?: string }
export interface Finished { text: string; how: 'done' | 'dropped'; sha: string; when: number; subject: string }

// The plan as the core reads it: asynchronously for the board, and from text for the places that react to a change.
export const plan = (root: string) => runCore<Plan>(root, 'plan.py', ['show']);
const parsed = new Map<string, Section[]>();   // PLAN.md text -> its sections, since the same text is asked about repeatedly
export function parsePlan(root: string, text: string): Section[] {
  let s = parsed.get(text);
  if (!s) {
    try { s = runCoreSync<Section[]>(root, 'plan.py', ['parse'], text); }
    catch { return []; }   // a project whose core predates plan.py: nothing to react to (the board itself says to update)
    if (parsed.size > 20) parsed.clear();
    parsed.set(text, s);
  }
  return s;
}
export const finished = (root: string, limit = 40) => runCore<Finished[]>(root, 'plan.py', ['finished', `--limit=${limit}`]);
export const finishedSync = (root: string, limit = 40) => runCoreSync<Finished[]>(root, 'plan.py', ['finished', `--limit=${limit}`]);

// Changes to the board, each committed by the core on its own. They run one after another, so two never compete
// for git's lock on the branch (a plan page committed as the person presses go, a card dragged meanwhile).
export interface Change { committed: boolean; reason?: string; error?: string; message?: string }
let queue: Promise<unknown> = Promise.resolve();
const change = (root: string, args: string[]) => { const job = queue.then(() => runCore<Change>(root, 'plan.py', args)); queue = job.catch(() => {}); return job; };
export const addItem = (root: string, section: SectionName, what: string, who: string) =>
  change(root, ['add', `--section=${section}`, `--what=${what}`, ...(who ? [`--who=${who}`] : [])]);
export const moveItem = (root: string, item: string, to: SectionName, index: number) =>
  change(root, ['move', `--item=${item}`, `--to=${to}`, `--index=${index}`]);
export const editItem = (root: string, item: string, what: string, who?: string) =>
  change(root, ['edit', `--item=${item}`, `--what=${what}`, ...(who === undefined ? [] : [`--who=${who}`])]);
export const finishItem = (root: string, item: string, how: 'done' | 'dropped') =>
  change(root, ['finish', `--item=${item}`, `--how=${how}`]);
export const claimPlanItem = (root: string, item: string, file: string) =>
  change(root, ['claim', `--item=${item}`, `--file=${file}`]);
// An item's plan page, committed on its own with the item's plan link (the core's `plan.py page`). `edited` says the
// person wrote it. Resolves to why it was not committed, or null; a core without `page` leaves the file as written.
export async function commitPage(root: string, file: string, item?: string, edited = false): Promise<string | null> {
  try {
    const r = await change(root, ['page', `--file=${file}`, ...(item ? [`--item=${item}`] : []), ...(edited ? ['--edited'] : [])]);
    return r.committed ? null : r.error ?? r.reason ?? 'the page was not committed';
  } catch (e) { return (e as Error).message; }
}
