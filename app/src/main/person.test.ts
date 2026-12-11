// The person's settings file: read, switched, and created when missing, with the person's own words kept.
import { expect, test } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { commitsTranscripts, readSettings, setAuto, setCommitTranscripts, setEager } from './person';

const tmp = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'person-test-')), 'hemvist', 'person.md');

test('no file means off; switching on creates it with a Settings section', () => {
  const f = tmp();
  expect(readSettings(f)).toMatchObject({ eager: false, exists: false });
  expect(setEager(true, f).eager).toBe(true);
  expect(fs.readFileSync(f, 'utf8')).toMatch(/## Settings\n\n- Eager execution: on\./);
});

test('only the on/off word changes; the rest of the line and file stay', () => {
  const f = tmp();
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const before = '# Me\n\n## Settings\n\n- Eager execution: off. Running spends my token budget.\n- Something else.\n';
  fs.writeFileSync(f, before);
  setEager(true, f);
  expect(fs.readFileSync(f, 'utf8')).toBe(before.replace('execution: off', 'execution: on'));
  expect(setEager(false, f).eager).toBe(false);
  expect(fs.readFileSync(f, 'utf8')).toBe(before);
});

test('a file without the setting gets it under its Settings heading, or a new one', () => {
  const f = tmp();
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, '# Me\n\nNotes.\n');
  setEager(false, f);
  expect(fs.readFileSync(f, 'utf8')).toMatch(/^# Me\n\nNotes\.\n\n## Settings\n\n- Eager execution: off\./);
});

test('transcripts: off unless the file says on, an except list does the opposite, and switching keeps the list', () => {
  const f = tmp();
  expect(readSettings(f).transcripts).toEqual({ commit: false, except: [] });
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, '# Me\n\n## Settings\n\n- Eager execution: off. Mine.\n- Commit transcripts: off, except ~/work/shared, /tmp/team.\n');
  const s = readSettings(f);
  expect(s.transcripts).toEqual({ commit: false, except: [path.join(os.homedir(), 'work/shared'), '/tmp/team'] });
  expect(commitsTranscripts('/tmp/team', s)).toBe(true);
  expect(commitsTranscripts('/tmp/other', s)).toBe(false);
  setCommitTranscripts(true, f);
  expect(fs.readFileSync(f, 'utf8')).toBe('# Me\n\n## Settings\n\n- Eager execution: off. Mine.\n- Commit transcripts: on, except ~/work/shared, /tmp/team.\n');
  const g = tmp();
  setEager(false, g); setCommitTranscripts(false, g);
  expect(fs.readFileSync(g, 'utf8')).toMatch(/## Settings\n\n- Eager execution: off\.[^\n]*\n- Commit transcripts: off\./);
});

test('agent permissions: auto unless the file says ask, and switching changes only that word', () => {
  const f = tmp();
  expect(readSettings(f).auto).toBe(true);
  expect(setAuto(false, f).auto).toBe(false);
  expect(fs.readFileSync(f, 'utf8')).toMatch(/## Settings\n\n- Agent permissions: ask\./);
  const before = fs.readFileSync(f, 'utf8');
  expect(setAuto(true, f).auto).toBe(true);
  expect(fs.readFileSync(f, 'utf8')).toBe(before.replace('permissions: ask', 'permissions: auto'));
});
