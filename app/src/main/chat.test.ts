// Conversations started from plan items.
import { expect, test } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Chat, Store, type Conversation } from './chat';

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
