// Continue on phone: reading the hidden terminal's screen, the hand-off against a stand-in, and reading back the phone exchange.
import { expect, test } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PhoneSession, readScreen, saidSince, sessionFile, type PhoneEvent } from './phone';

test('the screen gives the remote address once it connects, and says what only the person can fix', () => {
  expect(readScreen('\x1b[2mconnecting…\x1b[0m')).toBeNull();
  expect(readScreen('/remote-control is active · Continue here, on your phone, or at \x1b[4mhttps://claude.ai/code/session_01MgCT\x1b[0m'))
    .toEqual({ kind: 'live', url: 'https://claude.ai/code/session_01MgCT' });
  expect(readScreen(' Quick safety check: Is this a project you created or one you trust?')).toMatchObject({ kind: 'failed' });
  expect(readScreen('External imports: /Users/x/.config/hemvist/person.md ❯ No, disable external imports  enter to confirm')).toMatchObject({ kind: 'failed', message: expect.stringContaining('outside it') });
});

test('a hand-off goes live with the address, and ends when closed', async () => {
  const seen: PhoneEvent[] = [];
  await new Promise<void>((resolve, reject) => {
    const ps = new PhoneSession(os.tmpdir(), 'sess', 'Test', e => {
      seen.push(e);
      if (e.kind === 'live') ps.close();
      if (e.kind !== 'live') resolve();
    }, path.join(__dirname, 'fixtures', 'fake-claude-remote.mjs'));
    setTimeout(() => reject(new Error('timed out: ' + JSON.stringify(seen))), 8000);
  });
  expect(seen).toEqual([{ kind: 'live', url: 'https://claude.ai/code/session_01Test123' }, { kind: 'ended' }]);
});

test('what was said on the phone is read back from the saved session, after the hand-off only', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'home-'));
  const dir = path.join(home, '.claude', 'projects', '-Users-x-proj');
  fs.mkdirSync(dir, { recursive: true });
  const at = (s: number) => new Date(Date.UTC(2026, 11, 10, 12, 0, s)).toISOString();
  const lines = [
    { type: 'user', timestamp: at(1), message: { content: 'before' } },
    { type: 'user', timestamp: at(20), isMeta: true, message: { content: 'meta' } },
    { type: 'user', timestamp: at(21), message: { content: '<command-name>/remote-control</command-name>' } },
    { type: 'user', timestamp: at(22), message: { content: 'What did I ask?' } },
    { type: 'assistant', timestamp: at(23), message: { content: [{ type: 'thinking', thinking: 'x' }, { type: 'text', text: 'To reply OK.' }] } },
    { type: 'user', timestamp: at(24), message: { content: [{ type: 'tool_result', content: 'r' }] } },
  ];
  fs.writeFileSync(path.join(dir, 'abc.jsonl'), lines.map(l => JSON.stringify(l)).join('\n'));
  const f = sessionFile('abc', home)!;
  expect(f).toBe(path.join(dir, 'abc.jsonl'));
  expect(saidSince(f, Date.parse(at(10)))).toEqual([{ who: 'user', text: 'What did I ask?' }, { who: 'agent', text: 'To reply OK.' }]);
});

import { scriptCommand } from './phone';
test('script is called the way each system takes it', () => {
  expect(scriptCommand(['claude', '--name', "it's"], 'darwin')).toEqual(['sleep 2147483647 | exec script -q /dev/null "$@"', 'sh', 'claude', '--name', "it's"]);
  const [cmd, , arg] = scriptCommand(['claude', '--name', "it's"], 'linux');
  expect(cmd).toContain('script -qefc "$1" /dev/null');
  expect(arg).toBe(`exec 'claude' '--name' 'it'\\''s'`);
});
