// Both kinds of agent, driven against stand-ins that speak their protocols: text, a tool call, a permission answered.
import { expect, test } from 'vitest';
import os from 'node:os';
import path from 'node:path';
import { AcpAgent, ClaudeAgent, startAgent, type Agent, type AgentEvent, type AgentInfo } from './agents';

const fixture = (n: string) => path.join(__dirname, 'fixtures', n);
function run(make: (emit: (e: AgentEvent) => void) => Agent, allow: string): Promise<AgentEvent[]> {
  return new Promise((resolve, reject) => {
    const seen: AgentEvent[] = [];
    const a = make(e => {
      seen.push(e);
      if (e.kind === 'permission') a.answer(e.id, allow);
      if (e.kind === 'done' || e.kind === 'error') { a.close(); resolve(seen); }
    });
    a.send('write a.txt');
    setTimeout(() => reject(new Error('timed out: ' + JSON.stringify(seen))), 8000);
  });
}

test('Claude Code in its streaming mode: text, a tool call, permission allowed, the turn ends', async () => {
  const ev = await run(emit => new ClaudeAgent(os.tmpdir(), emit, undefined, ['node', fixture('fake-claude.mjs')]), 'allow');
  expect(ev.filter(e => e.kind === 'text').map(e => (e as any).text).join('')).toBe('Writing.');
  expect(ev).toContainEqual({ kind: 'session', id: 'sess-1' });
  expect(ev).toContainEqual({ kind: 'tool', id: 't1', title: 'Write a.txt', status: 'running' });
  expect(ev.find(e => e.kind === 'permission')).toMatchObject({ title: 'Write a.txt', options: [{ id: 'allow' }, { id: 'deny' }] });
  expect(ev).toContainEqual({ kind: 'tool', id: 't1', title: '', status: 'done' });
  expect(ev.at(-1)).toEqual({ kind: 'done', stop: 'end_turn' });
});

test('Claude Code: a denied permission fails the tool call', async () => {
  const ev = await run(emit => new ClaudeAgent(os.tmpdir(), emit, undefined, ['node', fixture('fake-claude.mjs')]), 'deny');
  expect(ev).toContainEqual({ kind: 'tool', id: 't1', title: '', status: 'failed' });
});

test('an ACP agent: session, text, a tool call, the agent\'s own permission options, the turn ends', async () => {
  const ev = await run(emit => new AcpAgent(os.tmpdir(), emit, ['node', fixture('fake-acp.mjs')]), 'yes');
  expect(ev).toContainEqual({ kind: 'session', id: 'acp-1' });
  expect(ev).toContainEqual({ kind: 'text', text: 'On it.' });
  expect(ev.find(e => e.kind === 'permission')).toMatchObject({ title: 'Edit a.txt', options: [{ id: 'yes', label: 'Allow' }, { id: 'no', label: 'Reject' }] });
  expect(ev).toContainEqual({ kind: 'tool', id: 'c1', title: '', status: 'done' });
  expect(ev.at(-1)).toEqual({ kind: 'done', stop: 'end_turn' });
});

test('an ACP agent resumed: the history it sends back on loading is not shown again', async () => {
  const ev = await run(emit => new AcpAgent(os.tmpdir(), emit, ['node', fixture('fake-acp.mjs')], 'acp-1'), 'yes');
  expect(ev.filter(e => e.kind === 'text').map(e => (e as any).text)).toEqual(['On it.']);
});

test('an ACP agent gets its ask-first environment only when the person has the agent ask', async () => {
  const info: AgentInfo = { id: 'codex', name: 'Codex', protocol: 'acp', command: ['node', fixture('fake-acp.mjs')], askEnv: { FAKE_MODE: 'asks' } };
  const text = async (auto: boolean) => (await run(emit => startAgent(info, os.tmpdir(), emit, undefined, 'default', auto), 'yes'))
    .filter(e => e.kind === 'text').map(e => (e as any).text).join('');
  expect(await text(true)).toBe('On it.');
  expect(await text(false)).toBe('On it. (asks)');
});

test('an agent the app closed reports no error for its exit', async () => {
  const seen: AgentEvent[] = [];
  const a = new ClaudeAgent(os.tmpdir(), e => seen.push(e), undefined, ['node', fixture('fake-claude.mjs')]);
  await new Promise(r => setTimeout(r, 300));
  a.close();
  await new Promise(r => setTimeout(r, 300));
  expect(seen.filter(e => e.kind === 'error')).toEqual([]);
});

test('plan mode: the plan arrives as its own event, and Go ahead switches the agent to accepting edits', async () => {
  const seen: AgentEvent[] = [];
  await new Promise<void>((resolve, reject) => {
    const a = new ClaudeAgent(os.tmpdir(), e => {
      seen.push(e);
      if (e.kind === 'plan') a.answer(e.id, 'go');
      if (e.kind === 'done' || e.kind === 'error') { a.close(); resolve(); }
    }, undefined, ['node', fixture('fake-claude.mjs')], 'plan');
    a.send('make a plan');
    setTimeout(() => reject(new Error('timed out: ' + JSON.stringify(seen))), 8000);
  });
  expect(seen.find(e => e.kind === 'plan')).toMatchObject({ plan: '1. Do it.' });
  expect(seen.filter(e => e.kind === 'text').map(e => (e as any).text).join('')).toBe('allow acceptEdits');
});

// Starts the fake Claude Code, sends one message and collects what it reports until the turn ends.
function turn(text: string, mode: 'default' | 'ask' | 'plan', auto: boolean, onPlan = 'go'): Promise<AgentEvent[]> {
  return new Promise((resolve, reject) => {
    const seen: AgentEvent[] = [];
    const a = new ClaudeAgent(os.tmpdir(), e => {
      seen.push(e);
      if (e.kind === 'plan') a.answer(e.id, onPlan);
      if (e.kind === 'done' || e.kind === 'error') { a.close(); resolve(seen); }
    }, undefined, ['node', fixture('fake-claude.mjs')], mode, auto);
    a.send(text);
    setTimeout(() => reject(new Error('timed out: ' + JSON.stringify(seen))), 8000);
  });
}
const said = (ev: AgentEvent[]) => ev.filter(e => e.kind === 'text').map(e => (e as any).text).join('');

test('auto mode: the person\'s setting starts Claude Code in it; asking, or auto off, starts it in default', async () => {
  expect(said(await turn('which mode', 'default', true))).toBe('auto');
  expect(said(await turn('which mode', 'default', false))).toBe('default');
  expect(said(await turn('which mode', 'ask', true))).toBe('default');
  expect(said(await turn('which mode', 'plan', true))).toBe('plan');
});

test('auto mode: Go ahead on a plan switches to auto mode, and Go ahead, ask before edits to default', async () => {
  expect(said(await turn('make a plan', 'plan', true))).toBe('allow auto');
  expect(said(await turn('make a plan', 'plan', true, 'go-ask'))).toBe('allow default');
});

test('auto mode refused: Claude Code starts again asking, gets the message, and the person is told why', async () => {
  process.env.FAKE_NO_AUTO = '1';
  try {
    const ev = await turn('which mode', 'default', true);
    expect(said(ev)).toBe('default');
    expect(ev.filter(e => e.kind === 'error')).toEqual([]);
    expect((ev.find(e => e.kind === 'note') as any).text).toMatch(/auto mode isn't available here \(auto mode is not available for this account\)/);
  } finally { delete process.env.FAKE_NO_AUTO; }
});
