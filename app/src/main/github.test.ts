import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createRepo, ghState, makePublic, visibility } from './github';

const PATH0 = process.env.PATH;
afterEach(() => { process.env.PATH = PATH0; });

function stub(script: string) {
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'gh-'));
  fs.writeFileSync(path.join(bin, 'gh'), `#!/bin/sh\n${script}\n`, { mode: 0o755 });
  process.env.PATH = `${bin}:${PATH0}`;
}

describe.skipIf(process.platform === 'win32')('ghState', () => {
  it('says where the person is: signed out, then ready with the account name', async () => {
    stub('[ "$1" = "--version" ] && exit 0; exit 1');
    expect(await ghState()).toEqual({ gh: 'signed-out' });
    stub('[ "$1" = "--version" ] && exit 0; echo someone');
    expect(await ghState()).toEqual({ gh: 'ready', login: 'someone' });
  });
});

describe.skipIf(process.platform === 'win32')('createRepo', () => {
  it('names the repository after the project, tries another name when it is taken, and reports a refusal', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'proj-'));
    execFileSync('git', ['init', '-q'], { cwd: dir });
    stub('echo "$3" >> "$(dirname "$0")/names"; if [ "$3" = "my-project" ]; then echo "name already exists on this account" >&2; exit 1; fi; echo https://github.com/someone/$3');
    const r = await createRepo(dir, 'My Project!');
    expect(r).toEqual({ ok: true, url: 'https://github.com/someone/my-project-2' });
    stub('echo "HTTP 403: nope" >&2; exit 1');
    expect((await createRepo(dir, 'x')).message).toContain('403');
  });
  it('asks for a public repository only when the person chose it', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'proj-'));
    execFileSync('git', ['init', '-q'], { cwd: dir });
    stub('echo "$@" > "$(dirname "$0")/args"; echo https://github.com/someone/x');
    await createRepo(dir, 'x', 'public');
    expect(fs.readFileSync(path.join(path.dirname(execFileSync('which', ['gh'], { encoding: 'utf8' }).trim()), 'args'), 'utf8')).toContain('--public');
  });
});

describe.skipIf(process.platform === 'win32')('visibility', () => {
  it('reads it, and makes it public with the consequences accepted', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'proj-'));
    stub('[ "$2" = "view" ] && echo PRIVATE && exit 0; echo "$@" > "$(dirname "$0")/args"');
    expect(await visibility(dir)).toBe('private');
    expect(await makePublic(dir)).toEqual({ ok: true });
    expect(fs.readFileSync(path.join(path.dirname(execFileSync('which', ['gh'], { encoding: 'utf8' }).trim()), 'args'), 'utf8')).toContain('--visibility public');
  });
});
