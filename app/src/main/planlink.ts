// How a plan item links its own plan, plans/<item>.md: "[plan](plans/<item>.md)" after the item's other links.
// Shared by the main process and the pages, so it imports nothing.
const PLAN_LINK = /\s*(?:·|→)\s*\[plan\]\((plans\/[^)\s]+\.md)\)/;
export const planLink = (item: string) => PLAN_LINK.exec(item)?.[1];
export const withoutPlanLink = (item: string) => item.replace(PLAN_LINK, '').trim();
// The file name for an item's plan: what the item is, without who holds it, its links or markup.
export function planSlug(item: string) {
  const what = withoutPlanLink(item).split(/\s+→\s+/)[0].replace(/\s*\([^()]*\)\.?$/, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*~]/g, '');
  return what.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 50).replace(/-+$/, '') || 'item';
}
