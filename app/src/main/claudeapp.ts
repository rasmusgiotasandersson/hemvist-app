// Sessions held in the Claude app (Claude Code) or a terminal from a project's folder, brought into the project as
// conversations. The reading, the conversion and the saving belong to the core's `transcripts.py import`, asked of the
// project's own copy; this only remembers which session files it has already had read, so an unchanged one is not read
// again. The project's working copies have folders of their own, read too.
import { runCore } from './corescript';

// Brings in every session of the project's folder that is new or has changed since it was last read. `seen` maps each file
// to the modification time read, and is updated. `quietMs` is how long a session must have been quiet to be committed.
export async function importSessions(dir: string, seen: Map<string, number>, quietMs: number, home?: string): Promise<string[]> {
  const r = await runCore<{ ids: string[]; seen: Record<string, number> }>(dir, 'transcripts.py', ['import', `--quiet-ms=${quietMs}`], JSON.stringify({ seen: Object.fromEntries(seen), home }));
  for (const [f, m] of Object.entries(r.seen)) seen.set(f, m);
  return r.ids;
}
