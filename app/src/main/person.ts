// The person's own settings, kept in ~/.config/hemvist/person.md: plain markdown outside every repo, which agents read
// at the start of a session (the rule is in the kit's AGENTS.md). The app changes only the setting's own word in its
// line and leaves the rest of the file, the person's own words included, as it is.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const personFile = () => process.env.HEMVIST_PERSON ?? path.join(os.homedir(), '.config', 'hemvist', 'person.md');

const EAGER = /^(\s*[-*+]\s*Eager execution:\s*)(on|off)\b/im;
const NEW_FILE = `# person.md

This person's own preferences and settings, for every Hemvist project on this computer. Agents read it at the start of a session and follow it over the kit's defaults. It stays outside every repo; never commit or copy it into one.

## Settings

`;
const LINE = (on: boolean) => `- Eager execution: ${on ? 'on' : 'off'}. ${on
  ? 'When a piece of work is done, take up the next one yourself and say so.'
  : 'Propose the next piece of work and offer parallel sessions for independent pieces; start on my go.'}\n`;

// transcripts: whether conversations' markdown transcripts are committed, and the projects that do the opposite.
// auto: whether conversations run in Claude Code's auto mode, where Claude Code's own safety check lets routine actions
// go ahead and stops those it judges risky; off asks before each command and edit. On when the line is missing.
export interface Settings { eager: boolean; auto: boolean; transcripts: { commit: boolean; except: string[] }; file: string; exists: boolean }

export function readSettings(file = personFile()): Settings {
  const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  const t = text ? TRANSCRIPTS.exec(text) : null;
  const except = (t?.[3] ?? '').split(',').map(x => x.trim().replace(/\.$/, '')).filter(Boolean)
    .map(x => path.resolve(x.replace(/^~(?=$|\/)/, os.homedir())));
  return { eager: (text ? EAGER.exec(text)?.[2].toLowerCase() : 'off') === 'on',
    auto: (text ? AUTO.exec(text)?.[2].toLowerCase() : undefined) !== 'ask',
    transcripts: { commit: t?.[2].toLowerCase() === 'on', except }, file, exists: text !== null };
}

// "- Commit transcripts: off." keeps transcripts/ on this computer (git-ignored); "on" commits them for a team that
// shares them. ", except <project>, <project>" names projects that do the opposite.
const TRANSCRIPTS = /^(\s*[-*+]\s*Commit transcripts:\s*)(on|off)\b(?:,?\s*except\s+([^\n]*))?/im;
const TLINE = (on: boolean) => `- Commit transcripts: ${on ? 'on' : 'off'}. Whether the app commits each conversation's transcript in transcripts/conversations/; add ", except <project folder>, ..." for projects that do the opposite.\n`;
export const commitsTranscripts = (dir: string, s = readSettings()) => s.transcripts.commit !== s.transcripts.except.includes(path.resolve(dir));
export function setCommitTranscripts(on: boolean, file = personFile()): Settings {
  let text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : NEW_FILE;
  const word = /^(\s*[-*+]\s*Commit transcripts:\s*)(on|off)\b/im;   // only the word changes; any except list stays
  if (word.test(text)) text = text.replace(word, (_, lead) => lead + (on ? 'on' : 'off'));
  else if (/^##\s+Settings\s*$/im.test(text)) text = text.replace(/^(##\s+Settings\s*\n+(?:[-*+].*\n)*)/im, `$1${TLINE(on)}`);
  else text = text.replace(/\n*$/, '\n\n## Settings\n\n') + TLINE(on);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return readSettings(file);
}

export function setEager(on: boolean, file = personFile()): Settings {
  let text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : NEW_FILE;
  if (EAGER.test(text)) text = text.replace(EAGER, (_, lead) => lead + (on ? 'on' : 'off'));
  else if (/^##\s+Settings\s*$/im.test(text)) text = text.replace(/^(##\s+Settings\s*\n+)/im, `$1${LINE(on)}`);
  else text = text.replace(/\n*$/, '\n\n## Settings\n\n') + LINE(on);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return readSettings(file);
}

// "- Agent permissions: auto." lets the agent act without asking where Claude Code's safety check allows it; "ask" has it
// ask before each command and edit.
const AUTO = /^(\s*[-*+]\s*Agent permissions:\s*)(auto|ask)\b/im;
const ALINE = (on: boolean) => `- Agent permissions: ${on ? 'auto' : 'ask'}. ${on
  ? 'Conversations in Hemvist run in Claude Code\'s auto mode: its safety check lets routine actions go ahead and stops risky ones.'
  : 'Conversations in Hemvist ask me before each command and edit.'}\n`;
export function setAuto(on: boolean, file = personFile()): Settings {
  let text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : NEW_FILE;
  if (AUTO.test(text)) text = text.replace(AUTO, (_, lead) => lead + (on ? 'auto' : 'ask'));
  else if (/^##\s+Settings\s*$/im.test(text)) text = text.replace(/^(##\s+Settings\s*\n+(?:[-*+].*\n)*)/im, `$1${ALINE(on)}`);
  else text = text.replace(/\n*$/, '\n\n## Settings\n\n') + ALINE(on);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return readSettings(file);
}
