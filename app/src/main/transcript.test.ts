// Conversations written as markdown in the project, kept out of git or committed, as the person's settings say.
import { expect, test } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import type { Conversation } from './chat';
import { commitTranscript, keepEarlierLocal, transcriptName, transcriptsSettled, writeTranscript } from './transcript';
import { withCore } from '../testing/core';

const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
const git = (dir: string, ...a: string[]) => execFileSync('git', ['-C', dir, ...a], { env, encoding: 'utf8' });
const repo = () => { const d = withCore(fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'transcript-')))); git(d, 'init', '-q'); git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'start'); return d; };
const at = new Date(2026, 11, 11, 10).getTime();

test('named by date and title, with a number on a clash', () => {
  const d = repo(), c = { id: 'x', agent: 'a', title: 'Hello, world!', created: at, updated: at, items: [] } as Conversation;
  expect(transcriptName(d, c)).toBe('transcripts/conversations/2026-12-11-hello-world.md');
  fs.mkdirSync(path.join(d, 'transcripts/conversations'), { recursive: true });
  fs.writeFileSync(path.join(d, 'transcripts/conversations/2026-12-11-hello-world.md'), '');
  expect(transcriptName(d, c)).toBe('transcripts/conversations/2026-12-11-hello-world-2.md');
});

test('the markdown is written by the core, from the latest state', async () => {
  const d = repo(), c = { id: 'x', agent: 'a', title: 'Hi', created: at, updated: at, transcript: transcriptName(d, { created: at, title: 'Hi', id: 'x' } as Conversation), items: [{ t: 'user', text: 'one' }] } as Conversation;
  writeTranscript(d, c, 'Rasmus', 'Claude'); c.items.push({ t: 'text', text: 'two' } as any); writeTranscript(d, c, 'Rasmus', 'Claude');
  await transcriptsSettled();
  expect(fs.readFileSync(path.join(d, c.transcript!), 'utf8')).toBe('# Hi\n\n- Date: 2026-12-11\n- Taking part: Rasmus, Claude\n\n**Rasmus**\n\none\n\n**Claude**\n\ntwo\n');
});

test("never committed to the project; committed alone to its private side repository when it has one", async () => {
  const d = repo(), f = 'transcripts/conversations/2026-12-11-a.md';
  fs.mkdirSync(path.join(d, 'transcripts/conversations'), { recursive: true });
  fs.writeFileSync(path.join(d, f), '# A\n');
  fs.writeFileSync(path.join(d, f.replace(/\.md$/, '.json')), '{}');
  const head = git(d, 'rev-parse', 'HEAD');
  expect(await commitTranscript(d, f, 'A')).toBeNull();
  expect(git(d, 'rev-parse', 'HEAD')).toBe(head);                  // no side repository: it stays on this computer
  const side = path.join(d, 'transcripts');
  git(side, 'init', '-q', '-b', 'main'); git(side, 'config', 'user.name', 'T'); git(side, 'config', 'user.email', 't@t'); git(side, 'config', 'commit.gpgsign', 'false');
  expect(await commitTranscript(d, f, 'A')).toBeNull();
  expect(git(side, 'log', '-1', '--format=%s', '--name-only')).toBe('Add conversation: A\n\nconversations/2026-12-11-a.json\nconversations/2026-12-11-a.md\n');
  expect(git(d, 'rev-parse', 'HEAD')).toBe(head);
  const before = git(side, 'rev-parse', 'HEAD');
  expect(await commitTranscript(d, f, 'A')).toBeNull();            // nothing new: no commit
  expect(git(side, 'rev-parse', 'HEAD')).toBe(before);
  fs.appendFileSync(path.join(d, f), 'more\n');
  await commitTranscript(d, f, 'A');
  expect(git(side, 'log', '-1', '--format=%s')).toBe('Update conversation: A\n');
});

test('transcripts written while the app kept them on this computer stay there, each by name; new ones do not', () => {
  const d = repo();
  fs.mkdirSync(path.join(d, 'transcripts/conversations'), { recursive: true });
  fs.writeFileSync(path.join(d, 'transcripts/conversations/old one.md'), '# Old\n');
  fs.writeFileSync(path.join(d, '.git/info/exclude'), '# git ls-files --others --exclude-from=.git/info/exclude\n# Hemvist: transcripts stay on this computer (person.md, "Commit transcripts")\n/transcripts/\n');
  expect(keepEarlierLocal(d)).toEqual(['transcripts/conversations/old one.md']);
  expect(keepEarlierLocal(d)).toEqual([]);                          // once per clone
  fs.writeFileSync(path.join(d, 'transcripts/conversations/new.md'), '# New\n');
  expect(git(d, 'status', '--porcelain', '-uall')).toBe('?? transcripts/conversations/new.md\n');
});
