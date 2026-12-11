// Conversations written as markdown in the project, kept out of git or committed, as the person's settings say.
import { expect, test } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import type { Conversation } from './chat';
import { commitTranscript, excludeTranscripts, transcriptMarkdown, transcriptName } from './transcript';

const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
const git = (dir: string, ...a: string[]) => execFileSync('git', ['-C', dir, ...a], { env, encoding: 'utf8' });
const repo = () => { const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'transcript-'))); git(d, 'init', '-q'); git(d, 'commit', '-q', '--allow-empty', '-m', 'start'); return d; };
const at = new Date(2026, 11, 11, 10).getTime();

test('a conversation reads as it did in the panel, with the item in the header and no hidden brief', () => {
  const c: Conversation = { id: 'x', agent: 'claude', title: 'Save transcripts', created: at, updated: at, plan: 'plans/save.md', items: [
    { t: 'item', text: 'Save transcripts (agent). → [P](P.md) · [plan](plans/save.md)' },
    { t: 'text', text: 'I read the code.' },
    { t: 'tool', id: '1', title: 'Read chat.ts', status: 'done' },
    { t: 'tool', id: '2', title: 'Run tests', status: 'failed' },
    { t: 'plan', id: 'p', text: '# Plan\n\nDo it.', options: [], answer: 'Go ahead' },
    { t: 'user', text: 'Thanks' },
    { t: 'perm', id: 'q', title: 'Bash', detail: 'npm test', options: [], answer: 'Allow once' },
    { t: 'commit', sha: 'abc1234', subject: 'Do it' },
    { t: 'note', text: 'Stopped.' },
  ] };
  expect(transcriptMarkdown(c, 'Rasmus', 'Claude Code')).toBe(`# Save transcripts

- Date: 2026-12-11
- Taking part: Rasmus, Claude Code
- Plan item: Save transcripts (agent). ([plan](../../plans/save.md))

**Claude Code**

I read the code.

- Read chat.ts
- Run tests (failed)

Plan presented:

> # Plan
>
> Do it.

Answer: Go ahead.

**Rasmus**

Thanks

**Claude Code**

Asked to run Bash: npm test. Answer: Allow once.

Commit \`abc1234\` Do it

_Stopped._
`);
});

test('named by date and title, with a number on a clash', () => {
  const d = repo(), c = { id: 'x', agent: 'a', title: 'Hello, world!', created: at, updated: at, items: [] } as Conversation;
  expect(transcriptName(d, c)).toBe('transcripts/conversations/2026-12-11-hello-world.md');
  fs.mkdirSync(path.join(d, 'transcripts/conversations'), { recursive: true });
  fs.writeFileSync(path.join(d, 'transcripts/conversations/2026-12-11-hello-world.md'), '');
  expect(transcriptName(d, c)).toBe('transcripts/conversations/2026-12-11-hello-world-2.md');
});

test('kept out of git through the clone\'s own ignore list, or committed alone when the settings say so', async () => {
  const d = repo(), f = 'transcripts/conversations/2026-12-11-a.md';
  fs.mkdirSync(path.join(d, 'transcripts/conversations'), { recursive: true });
  fs.writeFileSync(path.join(d, f), '# A\n');
  fs.writeFileSync(path.join(d, 'other.md'), 'x'); git(d, 'add', 'other.md');
  excludeTranscripts(d, true); excludeTranscripts(d, true);
  expect(git(d, 'status', '--porcelain')).toBe('A  other.md\n');
  expect(fs.readFileSync(path.join(d, '.git/info/exclude'), 'utf8').match(/\/transcripts\//g)).toHaveLength(1);
  excludeTranscripts(d, false);
  expect(git(d, 'status', '--porcelain')).toBe('A  other.md\n?? transcripts/\n');
  expect(await commitTranscript(d, f, 'A')).toBeNull();
  expect(git(d, 'log', '-1', '--format=%s', '--name-only')).toBe('Add conversation: A\n\n' + f + '\n');
  expect(git(d, 'status', '--porcelain')).toBe('A  other.md\n');   // what else was staged stays staged
  expect(await commitTranscript(d, f, 'A')).toBeNull();            // nothing new: no commit
  fs.appendFileSync(path.join(d, f), 'more\n');
  await commitTranscript(d, f, 'A');
  expect(git(d, 'log', '-1', '--format=%s')).toBe('Update conversation: A\n');
});
