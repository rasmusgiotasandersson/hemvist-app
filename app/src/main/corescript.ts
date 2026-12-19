// How the app asks a project's own copy of Hemvist core to do something: it runs the script in the project's
// `.hemvist/scripts/`, so the app behaves as that project's agents do, and a project on an older core lacks an
// action until it updates. Scripts answer with one line of JSON; a failure carries {"error": "..."}.
import fs from 'node:fs';
import path from 'node:path';
import { execFile, execFileSync } from 'node:child_process';

export const scriptPath = (root: string, script: string) => path.join(root, '.hemvist', 'scripts', script);
const missing = (script: string) => new Error(`This project's core has no ${script} yet. Update its core (the overview offers it), then try again.`);
const answer = (out: string) => {
  let j: any;
  try { j = JSON.parse(out); } catch { throw new Error(out.trim().split('\n').at(-1) || 'the core script gave no answer'); }
  if (j && typeof j === 'object' && !Array.isArray(j) && typeof j.error === 'string') throw new Error(j.error);
  return j;
};

export function runCore<T = any>(root: string, script: string, args: string[], input?: string): Promise<T> {
  if (!fs.existsSync(scriptPath(root, script))) return Promise.reject(missing(script));
  return new Promise((resolve, reject) => {
    const child = execFile('uv', ['run', scriptPath(root, script), ...args], { cwd: root, maxBuffer: 64 << 20 }, (e, stdout, stderr) => {
      try { resolve(answer(String(stdout))); } catch (x) { reject(e && !String(stdout).trim() ? new Error(String(stderr).trim().split('\n').at(-1) || (e as Error).message) : x); }
    });
    if (input !== undefined) child.stdin!.end(input);
  });
}

export function runCoreSync<T = any>(root: string, script: string, args: string[], input?: string): T {
  if (!fs.existsSync(scriptPath(root, script))) throw missing(script);
  try {
    return answer(execFileSync('uv', ['run', scriptPath(root, script), ...args], { cwd: root, input, stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 64 << 20 }).toString());
  } catch (e: any) {
    if (e.stdout && String(e.stdout).trim()) return answer(String(e.stdout));
    throw e;
  }
}

// The contract numbers of Hemvist core this app works with (.hemvist/contract.md in the core). A project's core states its own in
// `.hemvist/contract`; one from before the contract has no such file and counts as 0.
export const SUPPORTED_CONTRACT = { min: 1, max: 1 };
export type ContractState = { number: number; supported: boolean };
export function coreContract(root: string): ContractState {
  let number = 0;
  try { number = parseInt(fs.readFileSync(path.join(root, '.hemvist', 'contract'), 'utf8').trim(), 10) || 0; } catch { /* an older core */ }
  return { number, supported: number >= SUPPORTED_CONTRACT.min && number <= SUPPORTED_CONTRACT.max };
}
