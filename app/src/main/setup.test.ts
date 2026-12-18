// A new project: how it is recognised, its first conversation, and when the tour is offered.
import { expect, test } from 'vitest';
import fs from 'node:fs';
import { withCore } from '../testing/core';
import os from 'node:os';
import path from 'node:path';
import { Chat, Store } from './chat';
import type { Agent, AgentEvent, AgentInfo, startAgent } from './agents';
import { isNew, usedBefore } from './projects';
import { readSettings, setToured, toured } from './person';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-setup-'));
const proj = () => withCore(tmp());
const write = (dir: string, file: string, text: string) => { fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true }); fs.writeFileSync(path.join(dir, file), text); };
const SKELETON = fs.readFileSync(path.resolve(__dirname, '..', '..', '..', '.hemvist', 'skeleton', 'PROJECT.md'), 'utf8');

test('a project is new while nothing says what it is, or the older first task is still there', () => {
  const is = (text: string) => { const d = tmp(); write(d, 'PROJECT.md', text); return isNew(d); };
  expect(is(SKELETON)).toBe(true);
  expect(is('# PROJECT.md\n\n## First task: interview the people starting it\n\nAsk.\n\n## What this repo is\n\n<!-- later -->\n')).toBe(true);
  expect(is('# X\n\n## What this repo is\n\n<!-- a note -->\n')).toBe(true);
  expect(is('# Seating\n\n## What this repo is\n\nA seating planner.\n')).toBe(false);
  expect(is('# Seating\n\n## What this repo is\n\n### Aim\n\nSeats.\n')).toBe(false);
  expect(is('# A project written its own way\n\nText.\n')).toBe(false);
  expect(isNew(tmp())).toBe(false);
  expect(isNew(path.resolve(__dirname, '..', '..', '..'))).toBe(false);
});

function chatIn(dir: string) {
  const started: { emit: (e: AgentEvent) => void; sent: string[] }[] = [];
  const fake = ((_i: AgentInfo, _c: string, emit: (e: AgentEvent) => void): Agent => {
    const a = { emit, sent: [] as string[] };
    started.push(a);
    return { send: t => { a.sent.push(t); }, stop: () => {}, answer: () => {}, close: () => {} };
  }) as typeof startAgent;
  const chat = new Chat(dir, new Store(tmp()), () => {}, 'Seating Planner', fake);
  (chat as unknown as { agents: AgentInfo[] }).agents = [{ id: 'claude', name: 'Claude Code', protocol: 'claude', command: ['claude'] }];
  return { chat, started };
}

test('the first conversation starts once, keeps its title, and reopens', () => {
  const dir = proj(); write(dir, 'PROJECT.md', SKELETON); write(dir, 'PLAN.md', '# PLAN.md\n\n## Next\n\n1. Something (agent).\n');
  const { chat, started } = chatIn(dir);
  chat.prepareNext();                                       // no plan pages while the project is new
  expect(started).toHaveLength(0);
  chat.startInterview(); chat.startInterview();
  expect(started).toHaveLength(1);
  expect(started[0].sent).toHaveLength(1);
  expect(started[0].sent[0]).toContain('interview.md');
  expect(chat.state().conversation!.items).toEqual([]);     // the brief is not shown
  started[0].emit({ kind: 'text', text: 'What is the project about?' });
  started[0].emit({ kind: 'done', stop: 'end_turn' });
  chat.send('A seating planner');
  expect(chat.state().conversation!.title).toBe('Getting started');
  chat.newConversation('claude');
  chat.startInterview();
  expect(chat.state().conversation!.title).toBe('Getting started');
  expect(started).toHaveLength(1);
  chat.close();
});

test('a written-up project has no first conversation to start', () => {
  const dir = tmp(); write(dir, 'PROJECT.md', '# X\n\n## What this repo is\n\nDone.\n');
  const { chat, started } = chatIn(dir);
  chat.startInterview();
  expect(started).toHaveLength(0);
  chat.close();
});

test('used before: another project holds a conversation naming the person; the tour is recorded once', () => {
  const other = tmp(); write(other, 'transcripts/conversations/a.md', '# A\n\n- Date: 2026-12-01\n- Taking part: Ada Lovelace, Claude Code\n');
  expect(usedBefore([other], 'Ada Lovelace')).toBe(true);
  expect(usedBefore([other], 'Ada')).toBe(false);
  expect(usedBefore([tmp()], 'Ada Lovelace')).toBe(false);
  expect(usedBefore([other], '')).toBe(false);

  const f = path.join(tmp(), 'person.md');
  expect(toured(f)).toBe(false);
  setToured(f); setToured(f);
  expect(toured(f)).toBe(true);
  expect(fs.readFileSync(f, 'utf8').match(/Tour: seen/g)).toHaveLength(1);
  fs.writeFileSync(f, '# person.md\n\n## Settings\n\n- Eager execution: off. Mine.\n- Claude model: sonnet.\n\n## Other\n\nWords.\n');
  setToured(f);
  expect(fs.readFileSync(f, 'utf8')).toMatch(/- Claude model: sonnet\.\n- Tour: seen[^\n]*\n\n## Other\n\nWords\.\n$/);
  expect(readSettings(f).model).toBe('sonnet');
});
