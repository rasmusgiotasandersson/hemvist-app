// Conversations started from plan items.
import { expect, test } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Chat, Store, linkPlan, planLink, planSlug, withoutPlanLink, type Conversation } from './chat';

test('a plan item that already has a conversation reopens it instead of starting another', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-chat-'));
  const store = new Store(root), dir = '/a/project', item = 'Remove the old link (Rasmus).';
  const convo = (id: string, updated: number, items: Conversation['items']): Conversation =>
    ({ id, agent: 'claude', title: id, created: updated, updated, items });
  store.save(dir, convo('about-item', 1, [{ t: 'item', text: item }, { t: 'text', text: 'My plan.' }]));
  store.save(dir, convo('other', 2, [{ t: 'user', text: 'hi' }]));
  const chat = new Chat(dir, store, () => {});
  expect(chat.state().conversation?.id).toBe('other');
  chat.startItem(`  ${item}\n`);
  expect(chat.state().conversation?.id).toBe('about-item');
  expect(store.list(dir)).toHaveLength(2);
});

test('an item reached through its plan link reopens the conversation that wrote the plan', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-chat-'));
  const store = new Store(root), dir = '/a/project';
  store.save(dir, { id: 'planned', agent: 'claude', title: 'x', created: 1, updated: 1, plan: 'plans/ship-it.md', items: [{ t: 'item', text: 'Ship it, the first time (Rasmus).' }] });
  store.save(dir, { id: 'other', agent: 'claude', title: 'y', created: 2, updated: 2, items: [] });
  const chat = new Chat(dir, store, () => {});
  chat.startItem('Ship it (Rasmus). → [plan](plans/ship-it.md)');
  expect(chat.state().conversation?.id).toBe('planned');
});

test('a plan file is named from what the item is, without who holds it, its links or markup', () => {
  expect(planSlug('Remove the `~/soredia` link once nothing uses it (Rasmus).')).toBe('remove-the-soredia-link-once-nothing-uses-it');
  expect(planSlug('Decide [where](x.md) it lives (Rasmus; the agent brings the options). → [PROJECT.md](PROJECT.md) · [plan](plans/old.md)')).toBe('decide-where-it-lives');
  expect(planSlug('Översätt **allt**')).toBe('oversatt-allt');
});

test("the plan's link goes on the item's line, after its other links, once", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-plan-'));
  const plan = '# PLAN.md\n\n## Next\n\n1. First (agent). → [PROJECT.md](PROJECT.md#x)\n2. Second (Rasmus).\n';
  fs.writeFileSync(path.join(dir, 'PLAN.md'), plan);
  linkPlan(dir, 'First (agent). → [PROJECT.md](PROJECT.md#x)', 'plans/first.md');
  linkPlan(dir, 'Second (Rasmus).', 'plans/second.md');
  linkPlan(dir, 'Second (Rasmus). → [plan](plans/second.md)', 'plans/second.md');
  expect(fs.readFileSync(path.join(dir, 'PLAN.md'), 'utf8')).toBe('# PLAN.md\n\n## Next\n\n1. First (agent). → [PROJECT.md](PROJECT.md#x) · [plan](plans/first.md)\n2. Second (Rasmus). → [plan](plans/second.md)\n');
  expect(planLink('Second (Rasmus). → [plan](plans/second.md)')).toBe('plans/second.md');
  expect(withoutPlanLink('First (agent). → [PROJECT.md](PROJECT.md#x) · [plan](plans/first.md)')).toBe('First (agent). → [PROJECT.md](PROJECT.md#x)');
});
