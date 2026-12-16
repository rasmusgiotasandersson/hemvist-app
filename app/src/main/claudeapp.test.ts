import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { claudeFolder, importSessions } from './claudeapp';
import { Store } from './chat';

const line = (o: object) => JSON.stringify(o);
describe('Claude app sessions', () => {
  it('become conversations in the project; Hemvist\'s own sessions are left alone', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ca-')), dir = path.join(root, 'proj'), home = path.join(root, 'claude');
    fs.mkdirSync(dir);
    const f = claudeFolder(dir, home); fs.mkdirSync(f, { recursive: true });
    const ts = (n: number) => new Date(1700000000000 + n * 1000).toISOString();
    fs.writeFileSync(path.join(f, 'aaa.jsonl'), [
      line({ type: 'custom-title', customTitle: 'My session' }),
      line({ type: 'user', entrypoint: 'claude-desktop', timestamp: ts(0), message: { content: 'Hello <system-reminder>x</system-reminder>' } }),
      line({ type: 'assistant', entrypoint: 'claude-desktop', timestamp: ts(1), message: { content: [{ type: 'thinking' }, { type: 'text', text: 'Hi **there**' }, { type: 'tool_use', id: 't1', name: 'Bash', input: { command: 'ls' } }] } }),
      line({ type: 'user', timestamp: ts(2), message: { content: [{ type: 'tool_result', tool_use_id: 't1', is_error: true, content: 'no' }] } }),
      '{"partial',
    ].join('\n'));
    fs.writeFileSync(path.join(f, 'bbb.jsonl'), line({ type: 'user', entrypoint: 'sdk-cli', timestamp: ts(0), message: { content: 'own' } }));
    const got = importSessions(dir, [], new Map(), home);
    expect(got).toHaveLength(1);
    const c = got[0];
    expect(c).toMatchObject({ id: 'claudeapp-aaa', title: 'My session', source: 'claude-app', session: 'aaa' });
    expect(c.items.map(i => i.t)).toEqual(['user', 'text', 'tool']);
    expect((c.items[0] as any).text).toBe('Hello');
    expect((c.items[2] as any)).toMatchObject({ title: 'Bash ls', status: 'failed' });
    // unchanged files are not read again; a session Hemvist itself holds is skipped
    const seen = new Map();
    expect(importSessions(dir, [], seen, home)).toHaveLength(1);
    expect(importSessions(dir, [], seen, home)).toHaveLength(0);
    expect(importSessions(dir, [{ id: 'x', session: 'aaa', agent: 'claude', title: '', created: 0, updated: 0, items: [] }], new Map(), home)).toHaveLength(0);
    expect(new Store().list(dir)).toEqual([]);
    // sessions held in a working copy count too; a sibling folder whose name only starts alike does not
    for (const [where, id] of [[path.join(dir, '.worktrees', 'x'), 'ccc'], [path.join(dir, '.claude', 'worktrees', 'y'), 'ddd'], [dir + '-other', 'eee']]) {
      const d = claudeFolder(where, home); fs.mkdirSync(d, { recursive: true });
      fs.writeFileSync(path.join(d, id + '.jsonl'), line({ type: 'user', entrypoint: 'claude-desktop', timestamp: ts(0), message: { content: id } }));
    }
    expect(importSessions(dir, [], new Map(), home).map(x => x.session).sort()).toEqual(['aaa', 'ccc', 'ddd']);
  });
});
