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

export interface Settings { eager: boolean; file: string; exists: boolean }

export function readSettings(file = personFile()): Settings {
  const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  return { eager: (text ? EAGER.exec(text)?.[2].toLowerCase() : 'off') === 'on', file, exists: text !== null };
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
