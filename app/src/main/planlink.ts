// How a plan item links its own plan, plans/<item>.md: "[plan](plans/<item>.md)" after the item's other links.
// Shared by the main process and the pages, so it imports nothing.
const PLAN_LINK = /\s*(?:·|→)\s*\[plan\]\((plans\/[^)\s]+\.md)\)/;
export const planLink = (item: string) => PLAN_LINK.exec(item)?.[1];
export const withoutPlanLink = (item: string) => item.replace(PLAN_LINK, '').trim();
// An item's identity: its text without its plan link, spacing evened out, so a card can be found again.
export const itemKey = (t: string) => withoutPlanLink(t.replace(/\s+/g, ' ').trim());
// The same item, reworded a little: the same text, or mostly the same words in what it is (Jaccard overlap of 0.6 or
// more). How a conversation or a finished commit finds its item again after someone edits the line.
const words = (t: string) => new Set(withoutPlanLink(t).split(/\s+→\s+/)[0].toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
export function alike(a: string, b: string) {
  if (itemKey(a) === itemKey(b)) return true;
  const x = words(a), y = words(b);
  if (!x.size || !y.size) return false;
  let both = 0; for (const w of x) if (y.has(w)) both++;
  return both / (x.size + y.size - both) >= 0.6;
}
// An item's line with what it is, and who holds it, replaced: a note after the holder ("Rasmus; the agent brings the
// options") and the links after "→" stay as they were. who undefined keeps the holder.
export function reword(line: string, what: string, who?: string) {
  const i = line.search(/\s+→\s+/), main = i < 0 ? line : line.slice(0, i), rest = i < 0 ? '' : line.slice(i);
  const m = /^(.*?)\s*\(([^()]*)\)\.?$/.exec(main);
  let paren = m ? m[2] : '';
  if (who !== undefined) { const s = /^[^;,]*([;,]\s*.*)$/.exec(paren); paren = s ? (who.trim() ? who.trim() + s[1] : s[1].replace(/^[;,]\s*/, '')) : who.trim(); }
  what = what.replace(/\s+/g, ' ').trim().replace(/[.:]$/, '');
  return (paren ? `${what} (${paren}).` : `${what}.`) + rest;
}
// The file name for an item's plan: what the item is, without who holds it, its links or markup.
export function planSlug(item: string) {
  const what = withoutPlanLink(item).split(/\s+→\s+/)[0].replace(/\s*\([^()]*\)\.?$/, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*~]/g, '');
  return what.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 50).replace(/-+$/, '') || 'item';
}
