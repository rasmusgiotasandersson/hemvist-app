// Conversations started from plan items.
import { expect, test, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { withCore } from '../testing/core';
import { transcriptsSettled } from './transcript';
import { Chat, Holds, Store, linkPlan, planLink, planSlug, withoutPlanLink, type Conversation } from './chat';
import { alike, itemId } from './planlink';
import { mergeCopy } from './copies';
import type { Agent, AgentEvent, AgentInfo, startAgent } from './agents';

test('a plan item that already has a conversation reopens it instead of starting another', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-chat-'));
  const store = new Store(root), dir = withCore(fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-proj-'))), item = 'Remove the old link (Rasmus).';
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
  const store = new Store(root), dir = withCore(fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-proj-')));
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

test("an item's number starts its plan file's name and decides whether two lines are one item", () => {
  expect(itemId('#42 Build it (agent).')).toBe(42);
  expect(itemId('Build it (agent).')).toBeUndefined();
  expect(planSlug('#42 Build the board (agent).')).toBe('42-build-the-board');
  expect(alike('#4 Build it (agent).', '#4 Something else entirely (Rasmus).')).toBe(true);
  expect(alike('#4 Build the board (agent).', '#5 Build the board (agent).')).toBe(false);
  expect(alike('#4 Build the board (agent).', 'Build the board (agent).')).toBe(true);
});

test("the plan's link goes on the item's line, after its other links, once", () => {
  const dir = withCore(fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-plan-')));
  const plan = '# PLAN.md\n\n## Next\n\n1. First (agent). → [PROJECT.md](PROJECT.md#x)\n2. Second (Rasmus).\n';
  fs.writeFileSync(path.join(dir, 'PLAN.md'), plan);
  linkPlan(dir, 'First (agent). → [PROJECT.md](PROJECT.md#x)', 'plans/first.md');
  linkPlan(dir, 'Second (Rasmus).', 'plans/second.md');
  linkPlan(dir, 'Second (Rasmus). → [plan](plans/second.md)', 'plans/second.md');
  expect(fs.readFileSync(path.join(dir, 'PLAN.md'), 'utf8')).toBe('# PLAN.md\n\n## Next\n\n1. First (agent). → [PROJECT.md](PROJECT.md#x) · [plan](plans/first.md)\n2. Second (Rasmus). → [plan](plans/second.md)\n');
  expect(planLink('Second (Rasmus). → [plan](plans/second.md)')).toBe('plans/second.md');
  expect(withoutPlanLink('First (agent). → [PROJECT.md](PROJECT.md#x) · [plan](plans/first.md)')).toBe('First (agent). → [PROJECT.md](PROJECT.md#x)');
});

test("the go-ahead claims the item and makes its working copy, where the agent resumes; its commits are listed once, transcripts stay in the project", async () => {
  const dir = fs.realpathSync(project()), core = path.resolve(__dirname, '..', '..', '..', '.hemvist');
  Object.assign(process.env, { GIT_AUTHOR_NAME: 'T', GIT_COMMITTER_NAME: 'T', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_EMAIL: 't@t' });
  const git = (cwd: string, ...a: string[]) => execFileSync('git', a, { cwd, encoding: 'utf8' });
  git(dir, 'symbolic-ref', 'HEAD', 'refs/heads/main');
  fs.mkdirSync(path.join(dir, '.hemvist/scripts'), { recursive: true });
  fs.copyFileSync(path.join(core, 'lib.py'), path.join(dir, '.hemvist/lib.py'));
  fs.copyFileSync(path.join(core, 'scripts/task.py'), path.join(dir, '.hemvist/scripts/task.py'));
  const item = 'Build it (agent).';
  fs.writeFileSync(path.join(dir, 'PLAN.md'), `# PLAN.md\n\n## Now\n\n## Next\n\n1. ${item}\n`);
  fs.writeFileSync(path.join(dir, '.gitignore'), '__pycache__/\n');
  git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', 'start');
  const started: { cwd: string; resume?: string; sent: string[]; closed: boolean; mark?: string; emit: (e: AgentEvent) => void }[] = [];
  const fake = ((_i: AgentInfo, cwd: string, emit: (e: AgentEvent) => void, resume?: string, _m?: string, _a?: boolean, _o?: unknown, mark?: string): Agent => {
    const a = { cwd, resume, emit, mark, sent: [] as string[], closed: false }; started.push(a);
    return { send: t => { a.sent.push(t); }, stop: () => {}, answer: () => {}, close: () => { a.closed = true; } };
  }) as typeof startAgent;
  const chat = new Chat(dir, new Store(), () => {}, 'p', fake);
  (chat as unknown as { agents: AgentInfo[] }).agents = [{ id: 'claude', name: 'Claude Code', protocol: 'claude', command: ['claude'] }];
  chat.startItem(item);
  expect(started[0].cwd).toBe(dir);                               // planning happens in the project's folder
  started[0].emit({ kind: 'session', id: 's1' });
  started[0].emit({ kind: 'tool', id: 't', title: 'ExitPlanMode', status: 'running' });
  started[0].emit({ kind: 'plan', id: 'p1', plan: '# Build it' });
  chat.answer('p1', 'go');
  expect(chat.state().busy).toBe(true);                           // while the copy is made
  await vi.waitFor(() => expect(started).toHaveLength(2), { timeout: 20000 });
  const wc = path.join(dir, '.worktrees', 'build-it');
  expect(started[0].closed).toBe(true);
  expect(chat.state().conversation!.items.find(i => i.t === 'tool')).toMatchObject({ status: 'done' });
  expect(started[1]).toMatchObject({ cwd: wc, resume: 's1' });
  expect(started[1].sent[0]).toMatch(/working copy/);
  expect(git(dir, 'log', '-1', '--format=%s')).toBe('Claim: Build it\n');
  expect(git(dir, 'show', '--name-only', '--format=', 'HEAD').split('\n').filter(Boolean)).toEqual(['PLAN.md']);
  // The plan page was committed on its own when the agent presented it, with the item's link, before the claim.
  expect(git(dir, 'log', '-2', '--format=%s')).toBe('Claim: Build it\nPlan page: Build it\n');
  expect(git(dir, 'show', '--name-only', '--format=', 'HEAD~1').split('\n').filter(Boolean).sort()).toEqual(['PLAN.md', 'plans/build-it.md']);
  expect(fs.readFileSync(path.join(wc, 'PLAN.md'), 'utf8')).toMatch(/## Now\n\n- Build it \(agent\)\. → \[plan\]\(plans\/build-it\.md\)/);

  const work = (file: string, message: string) => {
    fs.writeFileSync(path.join(wc, file), message);
    git(wc, 'add', file);
    execFileSync('git', ['commit', '-q', '-m', message], { cwd: wc, env: { ...process.env, GIT_REFLOG_ACTION: started.at(-1)!.mark } });
  };
  const listed = () => chat.state().conversation!.items.flatMap(i => i.t === 'commit' ? [i.subject] : []);
  work('one', 'first');
  started[1].emit({ kind: 'done', stop: 'end_turn' });
  expect(listed()).toEqual(['first']);
  chat.send('more');
  work('two', 'second');
  started[1].emit({ kind: 'done', stop: 'end_turn' });
  expect(listed()).toEqual(['first', 'second']);
  git(dir, 'commit', '-q', '--allow-empty', '-m', 'main moves on');
  chat.send('rebase');
  execFileSync('git', ['rebase', '-q', 'main'], { cwd: wc, env: { ...process.env, GIT_REFLOG_ACTION: started.at(-1)!.mark } });
  started[1].emit({ kind: 'done', stop: 'end_turn' });
  expect(listed()).toEqual(['first', 'second']);                   // new names, same commits

  expect(chat.state().conversation!.transcript).toBeTruthy();
  expect(fs.existsSync(path.join(dir, chat.state().conversation!.transcript!))).toBe(true);
  expect(fs.existsSync(path.join(wc, 'transcripts'))).toBe(false);
  expect(await chat.releaseCopy('build-it')).toBe(true);
  expect(started[1].closed).toBe(true);
  const r = await mergeCopy(dir, 'build-it');
  expect(r.ok, r.output).toBe(true);
  expect(fs.existsSync(wc)).toBe(false);
  chat.send('after the merge');
  expect(started.at(-1)).toMatchObject({ cwd: dir, resume: 's1' });
  chat.close();
}, 60000);

test('conversations run side by side; an idle agent is shut down by itself and the next message resumes its session', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-chat-'));
  const store = new Store(root), dir = withCore(fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-proj-')));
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
  const store = new Store(root), dir = withCore(fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-proj-')));
  store.save(dir, { id: 'old-perm', agent: 'claude', title: 'a', created: 1, updated: 1, items: [{ t: 'perm', id: 'p', title: 'Bash', detail: '', options: [] }] });
  store.save(dir, { id: 'plan', agent: 'claude', title: 'b', created: 2, updated: 2, items: [{ t: 'plan', id: 'q', text: 'Do it.', options: [] }] });
  const states = Object.fromEntries(new Chat(dir, store, () => {}).state().list.map(x => [x.id, x.state]));
  expect(states).toEqual({ 'old-perm': 'idle', plan: 'waiting' });
});

test('work done outside the app: a reworded item keeps its conversation; one that left the board stops waiting', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-chat-'));
  const store = new Store(root), dir = withCore(fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-proj-')));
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
  const store = new Store(root), dir = withCore(fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-proj-')));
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
  const store = new Store(root), dir = withCore(fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-proj-')));
  const git = (...a: string[]) => execFileSync('git', a, { cwd: dir, stdio: 'pipe' });
  git('init', '-q'); git('config', 'user.email', 't@example.com'); git('config', 'user.name', 'T');
  const write = (f: string, t: string) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), t); };
  write('PLAN.md', '# PLAN.md\n\n## Now\n\n- Someone else\'s (Rasmus). → [plan](plans/theirs.md)\n\n## Next\n');
  write('plans/theirs.md', 'theirs\n');
  git('add', '-A'); git('commit', '-q', '-m', 'start');
  let emit: (e: AgentEvent) => void = () => {}, mark = '';
  const fake = ((_i: AgentInfo, _d: string, e: (e: AgentEvent) => void, _r?: string, _m?: string, _a?: boolean, _o?: object, m?: string): Agent => { emit = e; mark = m!; return { send: () => {}, stop: () => {}, answer: () => {}, close: () => {} }; }) as typeof startAgent;
  const chat = new Chat(dir, store, () => {}, 'p', fake);
  (chat as unknown as { agents: AgentInfo[] }).agents = [{ id: 'claude', name: 'Claude Code', protocol: 'claude', command: ['claude'] }];
  chat.newConversation('claude'); chat.send('Make me a build to share with my family');
  // the agent claims the work, as the core's rule says, then does it
  write('PLAN.md', '# PLAN.md\n\n## Now\n\n- Someone else\'s (Rasmus). → [plan](plans/theirs.md)\n- A build for the family (agent). → [plan](plans/family-build.md)\n\n## Next\n');
  write('plans/family-build.md', 'The plan.\n');
  process.env.GIT_REFLOG_ACTION = mark;                          // as the agent's own environment has it
  git('add', '-A'); git('commit', '-q', '-m', 'claim');
  delete process.env.GIT_REFLOG_ACTION;
  emit({ kind: 'done', stop: 'end_turn' });
  const c = chat.state().conversation!;
  expect(c.plan).toBe('plans/family-build.md');
  expect(c.items).toContainEqual({ t: 'item', text: 'A build for the family (agent).' });
  expect(chat.state().list.find(x => x.id === c.id)?.plan).toBe('plans/family-build.md');
  chat.close();
});

const project = () => {
  const dir = fs.realpathSync(withCore(fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-proj-'))));
  execFileSync('git', ['init', '-q'], { cwd: dir });
  return dir;
};
const said = (id: string, updated: number, text = 'hi'): Conversation => ({ id, agent: 'claude', title: id, created: updated, updated, items: [{ t: 'user', text }] });

test('conversations live in the project: every copy of the app lists the same ones, and empty ones are never saved', () => {
  const dir = project();
  const everyday = new Store(fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-a-'))), dev = new Store(fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-b-')));
  const c = said('one', 1);
  everyday.save(dir, c);
  everyday.save(dir, { id: 'empty', agent: 'claude', title: 'New conversation', created: 2, updated: 2, items: [] });
  expect(c.transcript).toMatch(/^transcripts\/conversations\/\d{4}-\d\d-\d\d-one\.md$/);
  expect(fs.existsSync(path.join(dir, c.transcript!.replace(/\.md$/, '.json')))).toBe(true);
  expect(dev.list(dir).map(x => x.id)).toEqual(['one']);
});

test("a project's conversations move in from the app's data folder: the newer copy wins, empty ones are dropped, the old files go", () => {
  const dir = project(), legacy = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-data-'));
  const old = new Store(legacy) as unknown as { legacyFolder(d: string): string };
  const f = old.legacyFolder(dir);
  fs.mkdirSync(f, { recursive: true });
  const put = (c: Conversation) => fs.writeFileSync(path.join(f, c.id + '.json'), JSON.stringify(c));
  const shared = new Store();
  shared.save(dir, said('both', 5, 'in the project'));
  shared.save(dir, said('newer-here', 9, 'kept'));
  put(said('both', 7, 'from the data folder'));
  put(said('newer-here', 3, 'stale'));
  put(said('only-there', 4));
  put({ id: 'empty', agent: 'claude', title: 'New conversation', created: 1, updated: 1, items: [] });
  const list = new Store(legacy).list(dir);
  expect(list.map(x => x.id)).toEqual(['newer-here', 'both', 'only-there']);
  expect(list.find(x => x.id === 'both')!.items[0]).toEqual({ t: 'user', text: 'from the data folder' });
  expect(list.find(x => x.id === 'newer-here')!.items[0]).toEqual({ t: 'user', text: 'kept' });
  expect(fs.readdirSync(path.join(dir, 'transcripts/conversations')).filter(n => n.endsWith('.json'))).toHaveLength(3);
  expect(fs.existsSync(f)).toBe(false);
});

test('a conversation one copy of the app runs is read-only in another until it lets go; a mark left by a dead process counts for nothing', () => {
  const dir = project();
  const fake = ((): Agent => ({ send: () => {}, stop: () => {}, answer: () => {}, close: () => {} })) as unknown as typeof startAgent;
  const agents = [{ id: 'claude', name: 'Claude Code', protocol: 'claude', command: ['claude'] }];
  const one = new Chat(dir, new Store(), () => {}, 'p', fake), two = new Chat(dir, new Store(), () => {}, 'p', fake);
  (one as unknown as { agents: AgentInfo[] }).agents = agents as AgentInfo[];
  (two as unknown as { agents: AgentInfo[] }).agents = agents as AgentInfo[];
  one.newConversation('claude'); one.send('first');
  const id = one.state().conversation!.id;
  two.open(id);
  expect(two.state().elsewhere).toBe(true);
  expect(two.state().list.find(x => x.id === id)?.state).toBe('elsewhere');
  two.send('from the other copy');
  expect(one.state().conversation!.items.filter(i => i.t === 'user')).toHaveLength(1);
  one.close();
  expect(two.state().elsewhere).toBe(false);
  two.send('now it is mine');
  expect(new Store().list(dir)[0].items.filter(i => i.t === 'user')).toHaveLength(2);
  two.close();
  const gone = new Holds(dir, 'other-app');
  gone.hold('x');
  const marks = execFileSync('git', ['rev-parse', '--git-path', 'hemvist/running'], { cwd: dir }).toString().trim();
  fs.writeFileSync(path.join(dir, marks, 'x'), JSON.stringify({ pid: 2 ** 22 + 12345, app: 'other-app' }));
  expect(new Holds(dir).elsewhere('x')).toBe(false);
});

test('a conversation is backed up when it goes quiet, whether or not it is on screen, and not before', async () => {
  const dir = project();
  const g = (...a: string[]) => execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@t', ...a], { cwd: dir }).toString();
  g('commit', '-q', '--allow-empty', '-m', 'start');
  const side = path.join(dir, 'transcripts'); fs.mkdirSync(side, { recursive: true });   // its private side repository
  const sg = (...a: string[]) => execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@t', ...a], { cwd: side }).toString();
  sg('init', '-q', '-b', 'main'); sg('commit', '-q', '--allow-empty', '-m', 'start');
  let emit: (e: AgentEvent) => void = () => {};
  const fake = ((_i: AgentInfo, _d: string, e: (e: AgentEvent) => void): Agent => { emit = e; return { send: () => {}, stop: () => {}, answer: () => {}, close: () => {} }; }) as typeof startAgent;
  process.env.GIT_AUTHOR_NAME = process.env.GIT_COMMITTER_NAME = 'T'; process.env.GIT_AUTHOR_EMAIL = process.env.GIT_COMMITTER_EMAIL = 't@t';
  const chat = new Chat(dir, new Store(), () => {}, 'p', fake, 30);
  (chat as unknown as { agents: AgentInfo[] }).agents = [{ id: 'claude', name: 'Claude Code', protocol: 'claude', command: ['claude'] }];
  chat.newConversation('claude'); chat.send('Hello');
  emit({ kind: 'text', text: 'Hi.' });
  chat.newConversation('claude');                                  // moving away commits nothing
  emit({ kind: 'done', stop: 'end_turn' });
  expect(sg('log', '--format=%s')).toBe('start\n');
  await new Promise(r => setTimeout(r, 400));                       // idle, shut down, committed
  expect(sg('log', '-1', '--format=%s')).toBe('Add conversation: Hello\n');
  expect(g('log', '--format=%s')).toBe('start\n');                // never in the project's own repository
  expect(sg('show', '--name-only', '--format=', 'HEAD').trim().split('\n').map(f => path.extname(f)).sort()).toEqual(['.json', '.md']);
  chat.close();
});

test('a conversation is backed up soon after its turn ends, while its agent is still running, and never mid-turn', async () => {
  const dir = project();
  const g = (...a: string[]) => execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@t', ...a], { cwd: dir }).toString();
  g('commit', '-q', '--allow-empty', '-m', 'start');
  const side = path.join(dir, 'transcripts'); fs.mkdirSync(side, { recursive: true });   // its private side repository
  const sg = (...a: string[]) => execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@t', ...a], { cwd: side }).toString();
  sg('init', '-q', '-b', 'main'); sg('commit', '-q', '--allow-empty', '-m', 'start');
  let emit: (e: AgentEvent) => void = () => {}, closed = false;
  const fake = ((_i: AgentInfo, _d: string, e: (e: AgentEvent) => void): Agent => { emit = e; return { send: () => {}, stop: () => {}, answer: () => {}, close: () => { closed = true; } }; }) as typeof startAgent;
  process.env.GIT_AUTHOR_NAME = process.env.GIT_COMMITTER_NAME = 'T'; process.env.GIT_AUTHOR_EMAIL = process.env.GIT_COMMITTER_EMAIL = 't@t';
  const chat = new Chat(dir, new Store(), () => {}, 'p', fake, 60_000, 30);
  (chat as unknown as { agents: AgentInfo[] }).agents = [{ id: 'claude', name: 'Claude Code', protocol: 'claude', command: ['claude'] }];
  chat.newConversation('claude'); chat.send('Hello');
  emit({ kind: 'text', text: 'Hi.' });
  await new Promise(r => setTimeout(r, 200));                       // mid-turn: nothing committed
  expect(sg('log', '--format=%s')).toBe('start\n');
  emit({ kind: 'done', stop: 'end_turn' });
  await new Promise(r => setTimeout(r, 400));                       // quiet for the commit delay, agent not yet shut down
  expect(sg('log', '-1', '--format=%s')).toBe('Add conversation: Hello\n');
  expect(g('log', '--format=%s')).toBe('start\n');                // never in the project's own repository
  expect(closed).toBe(false);
  chat.close();
});

test('a conversation starts its agent with the model and effort chosen, and changing them restarts it with the session', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-chat-')), dir = withCore(fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-proj-')));
  const started: { resume?: string; opts?: { model?: string; effort?: string }; emit: (e: AgentEvent) => void; closed: boolean }[] = [];
  const fake = ((_i: AgentInfo, _c: string, emit: (e: AgentEvent) => void, resume?: string, _m?: string, _a?: boolean, opts?: { model?: string; effort?: string }): Agent => {
    const a = { resume, opts, emit, closed: false }; started.push(a);
    return { send: () => {}, stop: () => {}, answer: () => {}, close: () => { a.closed = true; } };
  }) as typeof startAgent;
  const chat = new Chat(dir, new Store(root), () => {}, 'p', fake, 60_000);
  (chat as unknown as { agents: AgentInfo[] }).agents = [{ id: 'claude', name: 'Claude Code', protocol: 'claude', command: ['claude'] }];
  chat.newConversation('claude'); chat.setModel('haiku', 'low'); chat.send('quick one');
  expect(started[0].opts).toEqual({ model: 'haiku', effort: 'low' });
  started[0].emit({ kind: 'session', id: 's1' });
  chat.setModel('haiku', 'low; rm -rf');                            // anything but a real effort is dropped
  chat.setModel('opus', 'high');                                    // mid-turn: left alone
  expect(started[0].closed).toBe(false);
  started[0].emit({ kind: 'done', stop: 'end_turn' });
  chat.setModel('opus', 'high');
  expect(started[0].closed).toBe(true);
  chat.send('now think hard');
  expect(started[1]).toMatchObject({ resume: 's1', opts: { model: 'opus', effort: 'high' } });
  chat.close();
});

test('every card on the board gets its page started in the background, one at a time, leaving the screen where it was; waiting and later ones get a first look', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-chat-'));
  const store = new Store(root), dir = withCore(fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-proj-')));
  fs.writeFileSync(path.join(dir, 'PLAN.md'), '# PLAN.md\n\n## Now\n\n- First thing (agent).\n\n## Next\n\n1. Second thing (Rasmus).\n\n## Waiting on\n\n- Third thing (Rasmus).\n\n## Later\n\n- Fourth thing.\n');
  store.save(dir, { id: 'on-screen', agent: 'claude', title: 'x', created: 1, updated: 1, items: [{ t: 'user', text: 'hi' }] });
  const sent: string[] = [];
  const fake = ((_i: AgentInfo, _c: string, _e: (e: AgentEvent) => void): Agent => ({ send: t => { sent.push(t); }, stop: () => {}, answer: () => {}, close: () => {} })) as typeof startAgent;
  const chat = new Chat(dir, store, () => {}, 'p', fake);
  (chat as any).agents = [{ id: 'claude', name: 'Claude Code', protocol: 'claude' }];
  chat.prepareNext();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toContain('First thing');
  expect(chat.state().conversation?.id).toBe('on-screen');
  // the first one's agent is still busy: the next waits its turn
  chat.prepareNext();
  expect(sent).toHaveLength(1);
  // as each finishes the next card follows, down to Later; waiting and later ones are asked for a first look, not a plan
  for (let n = 2; n <= 4; n++) {
    for (const r of (chat as any).runs.values()) r.busy = false;
    chat.prepareNext();
    expect(sent).toHaveLength(n);
  }
  expect(sent[1]).toContain('Second thing'); expect(sent[1]).not.toContain('What we do not know yet');
  expect(sent[2]).toContain('Third thing'); expect(sent[2]).toContain('What we do not know yet');
  expect(sent[3]).toContain('Fourth thing'); expect(sent[3]).toContain('What we do not know yet');
  for (const r of (chat as any).runs.values()) r.busy = false;
  chat.prepareNext();
  expect(sent).toHaveLength(4);          // every card has its page: nothing more is started
  chat.close();
});

test('a card added after the first look is given time to be claimed with its page, and a page written beside a claimed one is not kept', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-chat-'));
  const store = new Store(root), dir = withCore(fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-proj-')));
  fs.writeFileSync(path.join(dir, 'PLAN.md'), '# PLAN.md\n\n## Now\n\n## Next\n\n## Waiting on\n\n## Later\n');
  const sent: string[] = [];
  const fake = ((_i: AgentInfo, _c: string, _e: (e: AgentEvent) => void): Agent => ({ send: t => { sent.push(t); }, stop: () => {}, answer: () => {}, close: () => {} })) as typeof startAgent;
  const chat = new Chat(dir, store, () => {}, 'p', fake);
  (chat as any).agents = [{ id: 'claude', name: 'Claude Code', protocol: 'claude' }];
  chat.prepareNext();                                            // the first look: nothing on the board
  fs.writeFileSync(path.join(dir, 'PLAN.md'), '# PLAN.md\n\n## Now\n\n## Next\n\n1. #7 New thing (agent).\n\n## Waiting on\n\n## Later\n');
  chat.prepareNext();
  expect(sent).toHaveLength(0);                                  // just added: it may be claimed with its page any moment
  fs.mkdirSync(path.join(dir, 'plans'));
  fs.writeFileSync(path.join(dir, 'plans', '7-new-thing.md'), 'The agent\'s own page.\n');
  fs.writeFileSync(path.join(dir, 'PLAN.md'), '# PLAN.md\n\n## Now\n\n- #7 New thing (agent). → [plan](plans/7-new-thing.md)\n\n## Next\n\n## Waiting on\n\n## Later\n');
  (chat as any).cardSeen.set('#7 New thing (agent).', 0);
  chat.prepareNext();
  expect(sent).toHaveLength(0);                                  // it has a page: nothing is started, however long it waited
  expect((chat as any).otherPage('#7 New thing (agent).', 'plans/7-new-thing-a.md')).toBe('plans/7-new-thing.md');
  expect((chat as any).otherPage('#7 New thing (agent).', 'plans/7-new-thing.md')).toBeNull();
  chat.close();
});

test('a plan page the person saves is committed on its own, even when no conversation owns it', async () => {
  const dir = withCore(fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-proj-')));
  const g = (...a: string[]) => execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@t', ...a], { cwd: dir }).toString();
  g('init', '-q'); fs.mkdirSync(path.join(dir, 'plans'));
  fs.writeFileSync(path.join(dir, 'PLAN.md'), '# PLAN.md\n\n## Later\n\n- Someday (Rasmus). \u2192 [plan](plans/someday.md)\n');
  fs.writeFileSync(path.join(dir, 'plans/someday.md'), '# Someday\n\nFirst look.\n');
  g('add', '-A'); g('commit', '-q', '-m', 'start');
  fs.writeFileSync(path.join(dir, 'plans/someday.md'), '# Someday\n\nEdited by hand.\n');
  fs.writeFileSync(path.join(dir, 'scratch.txt'), 'someone else\'s file\n');
  Object.assign(process.env, { GIT_AUTHOR_NAME: 'T', GIT_COMMITTER_NAME: 'T', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_EMAIL: 't@t' });
  const chat = new Chat(dir, new Store(fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-chat-'))), () => {}, 'p', (() => ({})) as unknown as typeof startAgent);
  chat.planEdited('plans/someday.md');
  await vi.waitFor(() => {
    expect(g('log', '-1', '--format=%s')).toBe('Plan page edited: Someday\n');
    expect(g('status', '--short').trim()).toBe('?? scratch.txt');   // git moves the branch before it refreshes its index: wait for both
  }, { timeout: 20000 });
  expect(g('show', '--name-only', '--format=', 'HEAD').trim()).toBe('plans/someday.md');
  expect(g('status', '--short').trim()).toBe('?? scratch.txt');   // anyone else's work is left alone
  chat.close();
});

test('a plan page edited by hand is mentioned to the agent with the next message, once', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-chat-'));
  const store = new Store(root), dir = withCore(fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-proj-')));
  store.save(dir, { id: 'c1', agent: 'claude', title: 'x', created: 1, updated: 1, plan: 'plans/x.md', items: [{ t: 'item', text: 'Do x (agent).' }] });
  const sent: string[] = [];
  const fake = ((_i: AgentInfo, _c: string, _e: (e: AgentEvent) => void): Agent => ({ send: t => { sent.push(t); }, stop: () => {}, answer: () => {}, close: () => {} })) as typeof startAgent;
  const chat = new Chat(dir, store, () => {}, 'p', fake);
  (chat as any).agents = [{ id: 'claude', name: 'Claude Code', protocol: 'claude' }];
  chat.planEdited('plans/x.md');
  expect(chat.state().conversation?.items.at(-1)).toMatchObject({ t: 'note' });
  chat.send('Looks good, continue.');
  expect(sent[0]).toContain('edited plans/x.md by hand');
  expect(sent[0]).toContain('Looks good, continue.');
  (chat as any).runs.get('c1').busy = false;
  chat.send('And now?');
  expect(sent[1]).toBe('And now?');
  chat.close();
});

test('agents at work move no row and leave the selection alone; only the person writing does', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-chat-'));
  const store = new Store(root), dir = withCore(fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-proj-')));
  const emits: ((e: AgentEvent) => void)[] = [];
  const fake = ((_info: AgentInfo, _cwd: string, emit: (e: AgentEvent) => void): Agent => {
    emits.push(emit);
    return { send: () => {}, stop: () => {}, answer: () => {}, close: () => {} };
  }) as typeof startAgent;
  let now = 1000;
  const clock = vi.spyOn(Date, 'now').mockImplementation(() => ++now);
  const chat = new Chat(dir, store, () => {}, 'p', fake);
  (chat as unknown as { agents: AgentInfo[] }).agents = [{ id: 'claude', name: 'Claude Code', protocol: 'claude', command: ['claude'] }];
  chat.newConversation('claude'); chat.send('first');
  const one = chat.state().conversation!.id;
  chat.newConversation('claude'); chat.send('second');
  const two = chat.state().conversation!.id;
  const order = () => chat.state().list.map(x => x.id);
  emits[0]({ kind: 'text', text: 'still at it' });
  expect(order()).toEqual([two, one]);
  expect(chat.state().conversation!.id).toBe(two);
  emits[0]({ kind: 'done', stop: 'end_turn' });
  chat.open(one);
  expect(order()).toEqual([two, one]);                           // looking moves nothing either
  chat.send('more');
  expect(order()).toEqual([one, two]);
  chat.close();
  clock.mockRestore();
});

test("a conversation takes only the claims and commits its own agent made", () => {
  const dir = project();
  const g = (mark: string | undefined, ...a: string[]) => execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@t', ...a],
    { cwd: dir, env: { ...process.env, GIT_REFLOG_ACTION: mark ?? 'commit' } }).toString();
  g(undefined, 'commit', '-q', '--allow-empty', '-m', 'start');
  const agents: { mark: string; emit: (e: AgentEvent) => void }[] = [];
  const fake = ((_i: AgentInfo, _d: string, emit: (e: AgentEvent) => void, _r?: string, _m?: string, _a?: boolean, _o?: object, mark?: string): Agent => {
    agents.push({ mark: mark!, emit });
    return { send: () => {}, stop: () => {}, answer: () => {}, close: () => {} };
  }) as typeof startAgent;
  const store = new Store(), chat = new Chat(dir, store, () => {}, 'p', fake, 60_000);
  (chat as unknown as { agents: AgentInfo[] }).agents = [{ id: 'claude', name: 'Claude Code', protocol: 'claude', command: ['claude'] }];
  chat.newConversation('claude'); chat.send('A question');
  const asking = chat.state().conversation!.id;
  agents[0].emit({ kind: 'done', stop: 'end_turn' });                 // idle, its agent still running
  chat.newConversation('claude'); chat.send('Build the thing');
  const building = chat.state().conversation!.id;
  fs.mkdirSync(path.join(dir, 'plans'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'plans/thing.md'), '# Thing\n');
  fs.writeFileSync(path.join(dir, 'PLAN.md'), '# PLAN.md\n\n## Now\n\n- The thing (agent). → [plan](plans/thing.md)\n');
  g(agents[1].mark, 'add', 'PLAN.md', 'plans/thing.md');
  g(agents[1].mark, 'commit', '-q', '-m', 'Claim: the thing');
  g(undefined, 'commit', '-q', '--allow-empty', '-m', 'Someone else');
  (chat as unknown as { onPlan: () => void }).onPlan();               // the idle one sees PLAN.md change
  agents[1].emit({ kind: 'done', stop: 'end_turn' });
  const get = (id: string) => store.list(dir).find(c => c.id === id)!;
  expect(get(asking).plan).toBeUndefined();
  expect(get(building).plan).toBe('plans/thing.md');
  expect(get(building).items.filter(i => i.t === 'commit').map(i => (i as { subject: string }).subject)).toEqual(['Claim: the thing']);
  chat.close();
});

test('messages written while the agent works are queued, sent together when the turn ends, and left unsent after a stop', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-chat-')), dir = withCore(fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-proj-')));
  const sent: string[] = [];
  let emit!: (e: AgentEvent) => void;
  const fake = ((_i: AgentInfo, _c: string, e: (e: AgentEvent) => void): Agent => { emit = e; return { send: t => { sent.push(t); }, stop: () => {}, answer: () => {}, close: () => {} }; }) as typeof startAgent;
  const chat = new Chat(dir, new Store(root), () => {}, 'p', fake, 60_000);
  (chat as unknown as { agents: AgentInfo[] }).agents = [{ id: 'claude', name: 'Claude Code', protocol: 'claude', command: ['claude'] }];
  chat.newConversation('claude');
  chat.send('first');
  chat.send('second'); chat.send('oops'); chat.send('third');
  chat.unqueue(1);
  expect(sent).toEqual(['first']);
  expect(chat.takeQueued()).toEqual([]);                            // nothing is handed back while it works
  emit({ kind: 'done', stop: 'end_turn' });
  expect(sent).toEqual(['first', 'second\n\nthird']);
  expect(chat.state().conversation?.queued).toEqual([]);
  chat.send('after that');
  emit({ kind: 'done', stop: 'cancelled' });
  expect(sent).toHaveLength(2);
  expect(chat.takeQueued()).toEqual(['after that']);
  expect(chat.takeQueued()).toEqual([]);
  chat.close();
});

test('attached files are saved in the project, kept out of git, and the agent is told where they are', async () => {
  const dir = withCore(fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-att-')));
  execFileSync('git', ['init', '-q'], { cwd: dir });
  const sent: string[] = [];
  const fake = (() => ({ send: (t: string) => { sent.push(t); }, stop: () => {}, answer: () => {}, close: () => {} })) as unknown as typeof startAgent;
  const chat = new Chat(dir, new Store(), () => {}, 'p', fake);
  (chat as unknown as { agents: AgentInfo[] }).agents = [{ id: 'claude', name: 'Claude Code', protocol: 'claude', command: ['claude'] }];
  const data = new TextEncoder().encode('hello');
  expect(chat.send('', false, [{ name: '../notes.txt', data }, { name: 'notes.txt', data }])).toBe(true);
  expect(fs.readFileSync(path.join(dir, 'attachments/notes.txt'), 'utf8')).toBe('hello');
  expect(sent[0]).toContain(path.join(dir, 'attachments/notes-2.txt'));
  const c = chat.state().conversation!;
  expect(c.title).toBe('notes.txt, notes-2.txt');
  await transcriptsSettled();
  expect(fs.readFileSync(path.join(dir, c.transcript!), 'utf8')).toContain('Attached: `attachments/notes.txt`');
  expect(execFileSync('git', ['status', '--porcelain', '--', 'attachments'], { cwd: dir, encoding: 'utf8' })).toBe('');
  expect(chat.send('more', false, [{ name: 'again.txt', data }])).toBe(false);                                          // files are not queued while the agent works
  chat.close();
});
