// Small formatting helpers shared by the app's views.
export function ago(t: number): string {   // t in milliseconds
  const s = (Date.now() - t) / 1000;
  for (const [n, u] of [[31536000, 'year'], [2592000, 'month'], [604800, 'week'], [86400, 'day'], [3600, 'hour'], [60, 'minute']] as const)
    if (s >= n) { const k = Math.floor(s / n); return `${k} ${u}${k > 1 ? 's' : ''} ago`; }
  return 'just now';
}
export const tilde = (p: string) => p.replace(/^\/Users\/[^/]+|^\/home\/[^/]+|^C:\\Users\\[^\\]+/, '~');
// What a project's remote is called on its card: owner/repo on any git host (GitHub, GitLab, Codeberg, a server of its own), a
// folder on this computer for a path, and nothing for a project that has no remote.
export const repoName = (url?: string | null) => {
  if (!url) return null;
  if (/^(\/|\.|~|[A-Za-z]:[\\/]|file:)/.test(url)) return 'a folder on this computer';
  return url.match(/[:/]([^/:]+\/[^/:]+?)(?:\.git)?\/?$/)?.[1] ?? 'remote';
};
