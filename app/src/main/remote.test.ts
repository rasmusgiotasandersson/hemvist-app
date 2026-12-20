import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { setRemote } from './remote';

const g = (cwd: string, ...a: string[]) => execFileSync('git', a, { cwd, encoding: 'utf8' });

describe('setRemote', () => {
  it('backs a project up to any git address, a folder included, and says why when it cannot', async () => {
    const t = fs.mkdtempSync(path.join(os.tmpdir(), 'remote-'));
    const proj = path.join(t, 'proj'), hub = path.join(t, 'hub.git');
    fs.mkdirSync(proj); g(proj, 'init', '-q', '-b', 'main'); g(t, 'init', '-q', '--bare', hub);
    fs.writeFileSync(path.join(proj, 'a.md'), 'a'); g(proj, 'add', '-A'); g(proj, '-c', 'user.name=T', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'one');
    expect(await setRemote(proj, hub)).toEqual({ ok: true });
    expect(g(hub, 'branch', '--list').trim()).toBe('main');
    expect((await setRemote(proj, path.join(t, 'nowhere.git'))).ok).toBe(false);
    expect((await setRemote(proj, '--upload-pack=x')).ok).toBe(false);
    expect((await setRemote(proj, '  ')).ok).toBe(false);
  });
});
