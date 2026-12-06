// Small formatting helpers shared by the app's views.
export function ago(t: number): string {   // t in milliseconds
  const s = (Date.now() - t) / 1000;
  for (const [n, u] of [[31536000, 'year'], [2592000, 'month'], [604800, 'week'], [86400, 'day'], [3600, 'hour'], [60, 'minute']] as const)
    if (s >= n) { const k = Math.floor(s / n); return `${k} ${u}${k > 1 ? 's' : ''} ago`; }
  return 'just now';
}
export const tilde = (p: string) => p.replace(/^\/Users\/[^/]+|^\/home\/[^/]+|^C:\\Users\\[^\\]+/, '~');
export const repoName = (url?: string | null) => url?.match(/github\.com[:/]([^/]+\/[^/.]+)/)?.[1] ?? (url ? 'remote' : null);
