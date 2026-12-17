// Agents in processes of their own: left and taken up again, and the chat that does so across a restart of the app.
import { expect, test, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { alive, Hosts, serve, SPEC_ENV } from './agenthost';
import { Chat, Store } from './chat';
import type { Agent, AgentEvent, AgentInfo, startAgent } from './agents';

Object.assign(process.env, { GIT_AUTHOR_NAME: 'T', GIT_COMMITTER_NAME: 'T', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_EMAIL: 't@t' });
const git = (cwd: string, ...a: string[]) => execFileSync('git', a, { cwd, encoding: 'utf8' });
function project() {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-host-')));
  git(dir, 'init', '-q');
  fs.writeFileSync(path.join(dir, 'PLAN.md'), '# PLAN.md\n\n## Now\n\n## Next\n');
  git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', 'start');
  return dir;
}
const claude: AgentInfo = { id: 'claude', name: 'Claude Code', protocol: 'claude', command: ['node', path.join(__dirname, 'fixtures', 'fake-claude.mjs')] };
const wait = { timeout: 15000, interval: 50 };

// The real thing: host.ts as a process of its own, running a stand-in for Claude Code.
const viteNode = path.resolve(__dirname, '../../node_modules/vite-node/vite-node.mjs');
function processes(owner: string, idleMs = 60_000) {
  const pids: number[] = [];
  const hosts = new Hosts(owner, file => {
    const child = spawn(process.execPath, [viteNode, path.join(__dirname, 'host.ts')], { detached: true, stdio: 'ignore', env: { ...process.env, [SPEC_ENV]: file } });
    child.unref(); pids.push(child.pid!);
    return child.pid!;
  }, undefined, idleMs);
  return { hosts, pids };
}

test('a host is left mid-turn and taken up again: each thing is heard once, and a permission is answered', async () => {
  const dir = project(), { hosts, pids } = processes('me');
  const starting = hosts.start(dir, 'c1', claude, dir, () => {});
  starting.send('write a.txt');
  starting.detach();     // left at once, before the host is even listening: the message went with it
  const take = () => {
    const heard: AgentEvent[] = [], numbers: number[] = [];
    const [found] = hosts.list(dir);
    const back = hosts.attach(dir, found, (e, seq) => { heard.push(e); numbers.push(seq!); });
    const all = () => [...back.missed.flatMap(x => x.e ? [x.e] : []), ...heard];
    const last = () => Math.max(back.seq, back.missed.at(-1)?.seq ?? 0, ...numbers);
    return { agent: back.agent!, all, last, seqs: () => [...back.missed.flatMap(x => x.e ? [x.seq] : []), ...numbers] };
  };
  const one = take();
  await vi.waitFor(() => expect(one.all().map(e => e.kind)).toContain('permission'), wait);
  one.agent.detach();
  hosts.mark(dir, 'c1', one.last(), null);
  expect(hosts.list(dir)[0]).toMatchObject({ alive: true, busy: true, waits: true, mine: true });

  const two = take();
  expect(two.all()).toEqual([]);                                  // nothing is heard twice
  two.agent.answer((one.all().find(e => e.kind === 'permission') as { id: string }).id, 'allow');
  await vi.waitFor(() => expect(two.all().at(-1)).toEqual({ kind: 'done', stop: 'end_turn' }), wait);
  const numbers = [...one.seqs(), ...two.seqs()];
  expect(numbers).toEqual([...new Set(numbers)]);

  two.agent.close();
  await vi.waitFor(() => expect(alive(pids[0])).toBe(false), wait);
  expect(fs.readdirSync(hosts.folder(dir)!)).toEqual([]);
}, 30000);

test('a host nobody comes back to ends once stale, and leaves what it heard', async () => {
  const dir = project(), { hosts, pids } = processes('me', 300);
  const seen: AgentEvent[] = [];
  const a = hosts.start(dir, 'c1', claude, dir, e => seen.push(e));
  a.send('which mode');
  a.detach();
  await vi.waitFor(() => expect(alive(pids[0])).toBe(false), wait);
  const [found] = hosts.list(dir);
  expect(found).toMatchObject({ alive: false, busy: false });
  const back = hosts.attach(dir, found, () => {});
  expect(back.agent).toBeNull();
  expect(back.missed.map(x => x.e?.kind)).toContain('done');
}, 30000);

test('a host that dies while the app is there is reported', async () => {
  const dir = project(), { hosts, pids } = processes('me');
  const seen: AgentEvent[] = [];
  const a = hosts.start(dir, 'c1', claude, dir, e => seen.push(e));
  a.send('write a.txt');
  await vi.waitFor(() => expect(seen.map(e => e.kind)).toContain('permission'), wait);
  process.kill(-pids[0], 'SIGKILL');
  await vi.waitFor(() => expect(seen.at(-1)).toMatchObject({ kind: 'error' }), wait);
  a.close();
}, 30000);

// For the chat, a host served from this process around an agent the test drives.
function served(owner: string) {
  const agents: { emit: (e: AgentEvent) => void; sent: string[]; closed: boolean; mark?: string }[] = [];
  const running: { close(): void }[] = [];
  const make = ((_i: AgentInfo, _d: string, emit: (e: AgentEvent) => void, _r?: string, _m?: string, _a?: boolean, _o?: object, mark?: string): Agent => {
    const a = { emit, mark, sent: [] as string[], closed: false };
    agents.push(a);
    return { send: t => { a.sent.push(t); }, stop: () => {}, answer: () => {}, close: () => { a.closed = true; } };
  }) as typeof startAgent;
  const launch = (file: string) => { running.push(serve(JSON.parse(fs.readFileSync(file, 'utf8')), make, () => {})); return process.pid; };
  const of = (who: string) => new Hosts(who, launch, () => running.at(-1)!.close());
  return { agents, of, hosts: of(owner) };
}
function open(dir: string, hosts: Hosts) {
  const chat = new Chat(dir, new Store(), () => {}, 'p', (() => { throw new Error('not in the app'); }) as typeof startAgent, 60_000, 60_000, hosts);
  (chat as unknown as { agents: AgentInfo[] }).agents = [claude];
  return chat;
}

test('closing the app mid-turn leaves the agent working; the next start has its reply and commits, and another copy stays out', async () => {
  const dir = project(), { agents, hosts, of } = served('me');
  const chat = open(dir, hosts);
  chat.newConversation('claude');
  chat.send('Do it');
  await vi.waitFor(() => expect(agents[0]?.sent).toEqual(['Do it']), wait);
  agents[0].emit({ kind: 'text', text: 'On ' });
  await vi.waitFor(() => expect(chat.state().conversation!.items.at(-1)).toMatchObject({ t: 'text', text: 'On ' }), wait);
  chat.close();
  expect(agents[0].closed).toBe(false);

  // while the app is closed
  agents[0].emit({ kind: 'text', text: 'it.' });
  fs.writeFileSync(path.join(dir, 'done.txt'), 'x');
  process.env.GIT_REFLOG_ACTION = agents[0].mark;
  await vi.waitFor(() => { git(dir, 'add', 'done.txt'); git(dir, 'commit', '-q', '-m', 'the work'); }, wait);
  delete process.env.GIT_REFLOG_ACTION;

  expect(open(dir, of('the other copy')).state().list[0].state).toBe('elsewhere');

  const again = open(dir, of('me'));
  expect(again.working()).toBe(true);
  expect(again.state().conversation!.items.filter(i => i.t === 'text')).toMatchObject([{ text: 'On it.' }]);
  agents[0].emit({ kind: 'done', stop: 'end_turn' });
  await vi.waitFor(() => expect(again.working()).toBe(false), wait);
  expect(again.state().conversation!.items.filter(i => i.t === 'commit')).toMatchObject([{ subject: 'the work' }]);

  // closing again, now idle, shuts it down and leaves nothing behind
  again.close();
  expect(agents[0].closed).toBe(true);
  expect(hosts.list(dir)).toEqual([]);
}, 30000);

test('a message queued while the agent works is sent when it is found finished after a restart', async () => {
  const dir = project(), { agents, hosts, of } = served('me');
  const chat = open(dir, hosts);
  chat.newConversation('claude');
  chat.send('First');
  await vi.waitFor(() => expect(agents[0]?.sent).toEqual(['First']), wait);
  chat.send('Second');
  expect(chat.state().conversation!.queued).toEqual(['Second']);
  chat.close();
  agents[0].emit({ kind: 'done', stop: 'end_turn' });
  const again = open(dir, of('me'));
  await vi.waitFor(() => expect(agents[0].sent).toEqual(['First', 'Second']), wait);
  expect(again.state().conversation!.queued).toEqual([]);
  again.close();
}, 30000);
