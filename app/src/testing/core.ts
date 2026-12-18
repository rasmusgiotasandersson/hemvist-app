// For tests: gives a throwaway project the core scripts the app asks of a project's own copy of core.
import fs from 'node:fs';
import path from 'node:path';

const CORE = path.resolve(__dirname, '..', '..', '..', '.hemvist');
export function withCore(dir: string, scripts = ['plan.py', 'brief.py', 'transcripts.py']) {
  fs.mkdirSync(path.join(dir, '.hemvist', 'scripts'), { recursive: true });
  for (const s of scripts) fs.copyFileSync(path.join(CORE, 'scripts', s), path.join(dir, '.hemvist', 'scripts', s));
  fs.cpSync(path.join(CORE, 'briefs'), path.join(dir, '.hemvist', 'briefs'), { recursive: true });
  return dir;
}
