import { describe, expect, it } from 'vitest';
import { repoName } from './format';

describe('repoName', () => {
  it('names a remote the same way on every git host, and a folder on this computer', () => {
    expect(repoName('https://github.com/a/b.git')).toBe('a/b');
    expect(repoName('git@gitlab.com:a/b.git')).toBe('a/b');
    expect(repoName('https://codeberg.org/a/b')).toBe('a/b');
    expect(repoName('ssh://git@git.example.org/team/repo.git')).toBe('team/repo');
    expect(repoName('/Users/someone/shared/project.git')).toBe('a folder on this computer');
    expect(repoName(null)).toBeNull();
  });
});
