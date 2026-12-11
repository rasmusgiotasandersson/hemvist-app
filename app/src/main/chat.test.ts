// Conversations started from plan items.
import { expect, test } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { Chat, Store, linkPlan, planLink, planSlug, withoutPlanLink, type Conversation } from './chat';
import type { Agent, AgentEvent, AgentInfo, startAgent } from './agents';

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

test('conversations run side by side; an idle agent is shut down by itself and the next message resumes its session', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-chat-'));
  const store = new Store(root), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-proj-'));
  const started: { resume?: string; emit: (e: AgentEvent) => void; closed: boolean; sent: string[] }[] = [];
  const fake = ((_info: AgentInfo, _cwd: string, emit: (e: AgentEvent) => void, resume?: string): Agent => {
    const a = { resume, emit, closed: false, sent: [] as string[] };
    started.push(a);
    return { send: t => { a.sent.push(t); }, stop: () => {}, answer: () => {}, close: () => { a.closed = true; } };
  }) as typeof startAgent;
  const chat = new Chat(dir, store, () => {}, 'p', fake, 30);
  (chat as unknown as { agents: AgentInfo[] }).agents = [{ id: 'claude', name: 'Claude Code', protocol: 'claude', command: ['claude'] }];
  chat.newConversation('claude'); chat.send('first');
  const one = chat.state().conversation!.id;
  started[0].emit({ kind: 'session', id: 's1' });
  chat.newConversation('claude'); chat.send('second');          // leaving the first one stops nothing
  expect(started).toHaveLength(2);
  expect(started[0].closed).toBe(false);
  const states = () => Object.fromEntries(chat.state().list.map(x => [x.id, x.state]));
  expect(states()[one]).toBe('working');
  started[0].emit({ kind: 'text', text: 'done with it' });
  started[0].emit({ kind: 'done', stop: 'end_turn' });
  expect(states()[one]).toBe('idle');
  expect(store.list(dir).find(c => c.id === one)!.items.at(-1)).toMatchObject({ t: 'text', text: 'done with it' });
  await new Promise(r => setTimeout(r, 60));
  expect(started[0].closed).toBe(true);                          // shut down once idle
  expect(started[1].closed).toBe(false);                         // the other is still mid-turn
  chat.open(one); chat.send('again');
  expect(started).toHaveLength(3);
  expect(started[2].resume).toBe('s1');
  chat.close();
});

test("a permission left from an agent that is gone is not waiting for you; a plan awaiting its go-ahead is", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-chat-'));
  const store = new Store(root), dir = '/a/project';
  store.save(dir, { id: 'old-perm', agent: 'claude', title: 'a', created: 1, updated: 1, items: [{ t: 'perm', id: 'p', title: 'Bash', detail: '', options: [] }] });
  store.save(dir, { id: 'plan', agent: 'claude', title: 'b', created: 2, updated: 2, items: [{ t: 'plan', id: 'q', text: 'Do it.', options: [] }] });
  const states = Object.fromEntries(new Chat(dir, store, () => {}).state().list.map(x => [x.id, x.state]));
  expect(states).toEqual({ 'old-perm': 'idle', plan: 'waiting' });
});

test('work done outside the app: a reworded item keeps its conversation; one that left the board stops waiting', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-chat-'));
  const store = new Store(root), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-proj-'));
  const waiting = (id: string, item: string, plan?: string): Conversation => ({ id, agent: 'claude', title: id, created: 1, updated: 1, plan,
    items: [{ t: 'item', text: item }, { t: 'plan', id: 'p1', text: 'The plan.', options: [{ id: 'go', label: 'Go ahead' }] }] });
  store.save(dir, waiting('reworded', 'Make the board editable in place (agent).'));
  store.save(dir, waiting('linked', 'Old wording entirely (agent).', 'plans/linked.md'));
  store.save(dir, waiting('gone', 'Ship the release (agent).'));
  fs.writeFileSync(path.join(dir, 'PLAN.md'), '# PLAN.md\n\n## Now\n\n- Make the board editable in place, cards too (agent).\n- Something new (Rasmus). → [plan](plans/linked.md)\n');
  const chat = new Chat(dir, store, () => {});
  const get = (id: string) => store.list(dir).find(c => c.id === id)!;
  expect(get('reworded').items[0]).toEqual({ t: 'item', text: 'Make the board editable in place, cards too (agent).' });
  expect(get('linked').items[0]).toEqual({ t: 'item', text: 'Something new (Rasmus).' });
  expect(chat.state().list.find(x => x.id === 'reworded')?.state).toBe('waiting');
  const gone = get('gone');
  expect(gone.items[1]).toMatchObject({ t: 'plan', answer: 'No longer on the board' });
  expect(gone.items[2]).toMatchObject({ t: 'note', text: 'This item is no longer in PLAN.md, so its plan no longer waits for your go-ahead.' });
  expect(chat.state().list.find(x => x.id === 'gone')?.state).toBe('idle');
  expect(chat.reconcile()).toBe(false);          // a second look changes nothing
  chat.close();
});

test('an item claimed outside the app is left to whoever claimed it, until the person takes it over', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-chat-'));
  const store = new Store(root), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-proj-'));
  const item = 'Build the thing (agent). → [plan](plans/build-the-thing.md)';
  fs.writeFileSync(path.join(dir, 'PLAN.md'), `# PLAN.md\n\n## Now\n\n- ${item}\n\n## Next\n\n1. Later thing (agent). → [plan](plans/later.md)\n`);
  fs.mkdirSync(path.join(dir, 'plans'));
  fs.writeFileSync(path.join(dir, 'plans/build-the-thing.md'), '# Build the thing\n');
  fs.writeFileSync(path.join(dir, 'plans/later.md'), '# Later\n');
  const sent: string[] = [];
  const fake = ((_i: AgentInfo, _c: string, _e: (e: AgentEvent) => void): Agent => ({ send: t => { sent.push(t); }, stop: () => {}, answer: () => {}, close: () => {} })) as typeof startAgent;
  const chat = new Chat(dir, store, () => {}, 'p', fake);
  (chat as any).agents = [{ id: 'claude', name: 'Claude Code', protocol: 'claude' }];
  expect(chat.startItem(item)).toBe('elsewhere');
  expect(store.list(dir)).toHaveLength(0);
  expect(chat.startItem('Later thing (agent). → [plan](plans/later.md)')).toBe('started');   // in Next: not claimed
  expect(chat.startItem(item, true)).toBe('started');
  expect(sent).toHaveLength(2);
  expect(chat.startItem(item)).toBe('opened');
  expect(chat.state().list.map(x => x.plan).sort()).toEqual(['plans/build-the-thing.md', 'plans/later.md']);
  chat.close();
});

test('a conversation whose agent claims an item becomes that item\'s conversation; one claimed by someone else stays theirs', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-chat-'));
  const store = new Store(root), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-proj-'));
  const git = (...a: string[]) => execFileSync('git', a, { cwd: dir, stdio: 'pipe' });
  git('init', '-q'); git('config', 'user.email', 't@example.com'); git('config', 'user.name', 'T');
  const write = (f: string, t: string) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), t); };
  write('PLAN.md', '# PLAN.md\n\n## Now\n\n- Someone else\'s (Rasmus). → [plan](plans/theirs.md)\n\n## Next\n');
  write('plans/theirs.md', 'theirs\n');
  git('add', '-A'); git('commit', '-q', '-m', 'start');
  let emit: (e: AgentEvent) => void = () => {};
  const fake = ((_i: AgentInfo, _d: string, e: (e: AgentEvent) => void): Agent => { emit = e; return { send: () => {}, stop: () => {}, answer: () => {}, close: () => {} }; }) as typeof startAgent;
  const chat = new Chat(dir, store, () => {}, 'p', fake);
  (chat as unknown as { agents: AgentInfo[] }).agents = [{ id: 'claude', name: 'Claude Code', protocol: 'claude', command: ['claude'] }];
  chat.newConversation('claude'); chat.send('Make me a build to share with my family');
  // the agent claims the work, as the kit's rule says, then does it
  write('PLAN.md', '# PLAN.md\n\n## Now\n\n- Someone else\'s (Rasmus). → [plan](plans/theirs.md)\n- A build for the family (agent). → [plan](plans/family-build.md)\n\n## Next\n');
  write('plans/family-build.md', 'The plan.\n');
  git('add', '-A'); git('commit', '-q', '-m', 'claim');
  emit({ kind: 'done', stop: 'end_turn' });
  const c = chat.state().conversation!;
  expect(c.plan).toBe('plans/family-build.md');
  expect(c.items).toContainEqual({ t: 'item', text: 'A build for the family (agent).' });
  expect(chat.state().list.find(x => x.id === c.id)?.plan).toBe('plans/family-build.md');
  chat.close();
});
