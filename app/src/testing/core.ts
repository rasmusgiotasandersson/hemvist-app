// For tests: gives a throwaway project the core scripts the app asks of a project's own copy of core.
import fs from 'node:fs';
import path from 'node:path';

const SCRIPTS = path.resolve(__dirname, '..', '..', '..', '.hemvist', 'scripts');
export function withCore(dir: string, scripts = ['plan.py']) {
  fs.mkdirSync(path.join(dir, '.hemvist', 'scripts'), { recursive: true });
  for (const s of scripts) fs.copyFileSync(path.join(SCRIPTS, s), path.join(dir, '.hemvist', 'scripts', s));
  return dir;
}
