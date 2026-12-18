// The app's side of bringing in Claude Code sessions: it asks the project's own transcripts.py (whose tests cover reading
// them) and remembers which files it has had read.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { importSessions } from './claudeapp';
import { withCore } from '../testing/core';

describe('Claude app sessions', () => {
  it('become conversations in the project, once each until they change', async () => {
    const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ca-'))), dir = withCore(path.join(root, 'proj')), home = path.join(root, 'claude');
    execFileSync('git', ['init', '-q'], { cwd: dir });
    const f = path.join(home, dir.replace(/[^A-Za-z0-9]/g, '-')); fs.mkdirSync(f, { recursive: true });
    fs.writeFileSync(path.join(f, 'aaa.jsonl'), JSON.stringify({ type: 'user', entrypoint: 'claude-desktop', timestamp: new Date(1700000000000).toISOString(), message: { content: 'Hello' } }));
    const seen = new Map<string, number>();
    expect(await importSessions(dir, seen, 60000, home)).toEqual(['claudeapp-aaa']);
    expect(fs.readdirSync(path.join(dir, 'transcripts/conversations')).sort()).toEqual(['2023-11-14-hello.json', '2023-11-14-hello.md']);
    expect(await importSessions(dir, seen, 60000, home)).toEqual([]);
  });
});
