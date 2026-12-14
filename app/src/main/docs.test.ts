import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// The app's README lists what each file in src/main/ does; a new file without a line there fails here,
// so the list cannot fall behind the code unnoticed.
describe('app/README.md', () => {
  it('names every source file in src/main', () => {
    const readme = readFileSync(join(__dirname, '../../README.md'), 'utf8');
    const files = readdirSync(__dirname).filter(f => f.endsWith('.ts') && !f.endsWith('.test.ts'));
    const missing = files.filter(f => !readme.includes('`' + f + '`'));
    expect(missing).toEqual([]);
  });
});
