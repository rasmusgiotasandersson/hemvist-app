// The app and Hemvist core agree on a contract (.hemvist/contract.md). This test reads what the app asks of core scripts and
// checks each command is written there, so a new call cannot go in without the contract naming it.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { coreContract, SUPPORTED_CONTRACT } from './corescript';

const repo = path.resolve(__dirname, '../../..');
const contract = fs.readFileSync(path.join(repo, '.hemvist', 'contract.md'), 'utf8');
const main = path.join(repo, 'app', 'src', 'main');

describe('the contract with core', () => {
  it('names every script command the app runs', () => {
    const missing: string[] = [];
    for (const f of fs.readdirSync(main).filter(n => n.endsWith('.ts') && !n.endsWith('.test.ts'))) {
      const text = fs.readFileSync(path.join(main, f), 'utf8');
      for (const m of text.matchAll(/(?:runCore|runCoreSync)(?:<[^>]*>)?\([^,]+,\s*'(\w+\.py)',\s*\[\s*'([\w-]+)'/g)) {
        const [, script, cmd] = m;
        if (!contract.includes(`**\`${script}\`**`) && !contract.includes(`\`${script}\``)) missing.push(`${script} (${f})`);
        else if (!contract.includes(`\`${cmd}`)) missing.push(`${script} ${cmd} (${f})`);
      }
      for (const m of text.matchAll(/change\(root,\s*\[\s*'([\w-]+)'/g)) if (!contract.includes(`| \`${m[1]}\` |`)) missing.push(`plan.py ${m[1]} (${f})`);
    }
    expect(missing).toEqual([]);
  });

  it('supports the number the core in this repository states', () => {
    const n = parseInt(fs.readFileSync(path.join(repo, '.hemvist', 'contract'), 'utf8'), 10);
    expect(n).toBeGreaterThanOrEqual(SUPPORTED_CONTRACT.min);
    expect(n).toBeLessThanOrEqual(SUPPORTED_CONTRACT.max);
  });

  it('counts a core without a contract file as outside the supported range', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'contract-'));
    expect(coreContract(d)).toEqual({ number: 0, supported: false });
    fs.mkdirSync(path.join(d, '.hemvist'));
    fs.writeFileSync(path.join(d, '.hemvist', 'contract'), '1\n');
    expect(coreContract(d)).toEqual({ number: 1, supported: true });
    fs.writeFileSync(path.join(d, '.hemvist', 'contract'), '2\n');
    expect(coreContract(d).supported).toBe(false);
  });
});
