// Files attached to a chat message. A copy of each is saved in the project's attachments/ folder, which git ignores
// (originals are not committed; the core's rule on source material), and the agent is told where to read it, so every
// agent takes files the same way. The ignore line goes in the clone's own list, leaving the project's .gitignore alone.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export interface Upload { name: string; data: Uint8Array }
export interface Attached { name: string; path: string }      // path: in the project, with forward slashes
export const FOLDER = 'attachments';
export const MAX_BYTES = 30 * 1024 * 1024;

function ignore(dir: string) {
  let f: string;
  try { f = path.resolve(dir, execFileSync('git', ['rev-parse', '--git-path', 'info/exclude'], { cwd: dir, stdio: 'pipe' }).toString().trim()); }
  catch { return; }                                            // not a git repository: nothing to keep them out of
  const text = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
  if (text.split('\n').includes(`/${FOLDER}/`)) return;
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text + (!text || text.endsWith('\n') ? '' : '\n') + `/${FOLDER}/\n`);
}

// Saves the files under their own names, numbered where the name is taken: nothing is overwritten.
export function saveAttachments(dir: string, files: Upload[]): Attached[] {
  if (!files.length) return [];
  for (const f of files) if (f.data.byteLength > MAX_BYTES) throw new Error(`${f.name} is over ${MAX_BYTES >> 20} MB.`);
  ignore(dir);
  fs.mkdirSync(path.join(dir, FOLDER), { recursive: true });
  return files.map(({ name, data }) => {
    const clean = path.basename(name.replace(/\\/g, '/')).replace(/[\x00-\x1f]/g, '').replace(/^\.+/, '') || 'file';
    const ext = path.extname(clean), stem = clean.slice(0, clean.length - ext.length).slice(0, 80);
    for (let n = 1; ; n++) {
      const file = `${stem}${n > 1 ? '-' + n : ''}${ext}`;
      try { fs.writeFileSync(path.join(dir, FOLDER, file), data, { flag: 'wx' }); return { name: file, path: `${FOLDER}/${file}` }; }
      catch (e) { if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e; }
    }
  });
}

// What the agent is sent: the message, and where each file is. Full paths, since it may work in a working copy.
export const withAttachments = (dir: string, text: string, files: Attached[]) => !files.length ? text
  : `${text}${text ? '\n\n' : ''}(The person attached ${files.length === 1 ? 'this file' : 'these files'}. Read ${files.length === 1 ? 'it' : 'them'} before replying:\n${files.map(f => `- ${path.join(dir, f.path)}`).join('\n')})`;
