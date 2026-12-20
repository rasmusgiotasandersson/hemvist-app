import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { privateBackup, privateStatus, setRemote } from './remote';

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

describe('privateBackup', () => {
  it("backs a project's conversations up to a private side repository, never to the project's own", async () => {
    const t = fs.mkdtempSync(path.join(os.tmpdir(), 'private-'));
    const proj = path.join(t, 'proj'), side = path.join(t, 'proj-private.git');
    fs.mkdirSync(proj); g(proj, 'init', '-q', '-b', 'main'); g(t, 'init', '-q', '--bare', side);
    fs.cpSync(path.join(__dirname, '../../../.hemvist'), path.join(proj, '.hemvist'), { recursive: true });
    fs.mkdirSync(path.join(proj, 'transcripts/conversations'), { recursive: true });
    fs.writeFileSync(path.join(proj, 'transcripts/conversations/2026-12-21-a.md'), '# A\n');
    g(proj, 'add', '.hemvist'); g(proj, '-c', 'user.name=T', '-c', 'user.email=t@t', 'commit', '-q', '--no-verify', '-m', 'one');
    g(proj, 'remote', 'add', 'origin', path.join(t, 'proj.git'));
    expect(await privateStatus(proj)).toMatchObject({ repo: false, suggested: path.join(t, 'proj-private.git'), github: false });
    expect((await privateBackup(proj, '  ')).ok).toBe(false);
    expect(await privateBackup(proj, side)).toEqual({ ok: true, url: side });
    expect(g(side, 'ls-tree', '-r', '--name-only', 'main').trim()).toBe('conversations/2026-12-21-a.md');
    expect(g(proj, 'ls-files', 'transcripts').trim()).toBe('');
    expect(await privateStatus(proj)).toMatchObject({ repo: true, url: side });
  }, 60000);
});
