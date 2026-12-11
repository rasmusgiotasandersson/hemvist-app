// The home view: one card per project, newest activity first.
import { createRoot } from 'react-dom/client';
import { useCallback, useEffect, useState } from 'react';
import type { Summary } from '../../main/projects';
import TitleBar from '../TitleBar';
import Mark from '../Mark';
import { ago, repoName, tilde } from '../format';
import '../app.css';
import './home.css';

// Twelve weeks of commits as small bars, oldest left.
function Spark({ weeks }: { weeks: number[] }) {
  const max = Math.max(1, ...weeks), w = 4, gap = 2, h = 22;
  return (
    <svg className="spark" width={weeks.length * (w + gap) - gap} height={h} aria-label="Commits per week, last 12 weeks">
      {weeks.map((n, i) => {
        const bh = n ? Math.max(3, Math.round(n / max * h)) : 2;
        return <rect key={i} className={n ? '' : 'zero'} x={i * (w + gap)} y={h - bh} width={w} height={bh} rx={1}>
          <title>{`${n} commit${n === 1 ? '' : 's'}, ${11 - i} week${11 - i === 1 ? '' : 's'} ago`}</title></rect>;
      })}
    </svg>
  );
}

function Card({ p, changed }: { p: Summary; changed: () => void }) {
  const agentShare = p.commits ? Math.round(p.agentCommits! / p.commits * 100) : 0;
  const remote = repoName(p.origin);
  const stop = (f: () => unknown) => (e: React.MouseEvent) => { e.stopPropagation(); f(); };
  return (
    <div className="card" onClick={() => window.cp.open(p.dir)}>
      {p.weeks && <Spark weeks={p.weeks} />}
      <h2>{p.title}</h2>
      <div className="path">{tilde(p.dir)}</div>
      <div className="last">{p.last ? p.last.subject : <span className="muted">No commits yet</span>}</div>
      <div className="chips">
        {!p.isGit && <span className="chip warn">not a git repo</span>}
        {!!p.changed && <span className="chip warn" title="Files changed since the last commit">{p.changed} uncommitted</span>}
        {p.oldKit && <span className="chip warn" title="Its kit is in an older layout (.soredia/ or .template/); the migration moves it to .hemvist/">older kit</span>}
        {remote && <span className="chip">{remote}</span>}
      </div>
      <div className="stats">
        {p.last && <span>{ago(p.last.t)}</span>}
        {p.commits != null && <><span>{p.commits} commits</span><span>{p.recent} this month</span>
          <span title="Commits with a Co-Authored-By line">{agentShare}% with an agent</span></>}
      </div>
      <div className="menu">
        <button onClick={stop(() => window.cp.reveal(p.dir))}>Show in Finder</button>
        <button title="Remove from this list. The folder is not touched." onClick={stop(() => window.cp.remove(p.dir).then(changed))}>Remove</button>
      </div>
    </div>
  );
}

// The New project dialog: a name, the folder it goes in, and the upstream it takes its kit from.
function NewProject({ close, done }: { close: () => void; done: () => void }) {
  const [name, setName] = useState('');
  const [parent, setParent] = useState('');
  const [upstream, setUpstream] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { window.cp.createDefaults().then((d: { parent: string; upstream: string }) => { setParent(d.parent); setUpstream(d.upstream); }); }, []);
  const create = async () => {
    setBusy(true); setError('');
    const r = await window.cp.create(parent, name, upstream);
    setBusy(false);
    if (r.error) setError(r.error); else { done(); close(); }
  };
  return (
    <div className="dlg" onMouseDown={e => { if (e.target === e.currentTarget && !busy) close(); }}
      onKeyDown={e => { if (e.key === 'Escape' && !busy) close(); }}>
      <form className="dlgbox" onSubmit={e => { e.preventDefault(); if (!busy) create(); }}>
        <h3>New project</h3>
        <label>Name<input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="Pricing research" /></label>
        <label>Folder
          <span className="row"><input value={parent} onChange={e => setParent(e.target.value)} />
            <button type="button" onClick={async () => { const p = await window.cp.pickFolder(parent); if (p) setParent(p); }}>Choose…</button></span>
          <small>{name.trim() ? `The project is created in ${tilde(parent.replace(/\/$/, ''))}/${name.trim()}.` : 'The project gets a folder of its own here.'}</small>
        </label>
        <label>Upstream
          <input value={upstream} onChange={e => setUpstream(e.target.value)} placeholder="A folder or git address with a .hemvist/ kit" />
          <small>The repository the kit comes from: its rules, scripts and hook, pinned to its latest version. Updates come from here, and improvements go back to it.</small>
        </label>
        {error && <p className="err">{error}</p>}
        <div className="btns">
          <button type="button" disabled={busy} onClick={close}>Cancel</button>
          <button className="primary" disabled={busy || !name.trim()}>{busy ? 'Creating…' : 'Create'}</button>
        </div>
      </form>
    </div>
  );
}

// Settings: the person's own, kept in their file outside every repo, so they follow them into every project and never
// into a teammate's. Agents read the same file.
type Settings = { eager: boolean; auto: boolean; transcripts: { commit: boolean; except: string[] }; file: string; exists: boolean };
function SettingsPanel({ close }: { close: () => void }) {
  const [s, setS] = useState<Settings | null>(null);
  useEffect(() => { window.cp.settings().then(setS); }, []);
  return (
    <div className="dlg" onMouseDown={e => { if (e.target === e.currentTarget) close(); }} onKeyDown={e => { if (e.key === 'Escape') close(); }}>
      <div className="dlgbox" role="dialog" aria-modal="true" aria-label="Settings">
        <h3>Settings</h3>
        {s && <>
          <label className="toggle"><input type="checkbox" autoFocus checked={s.eager} onChange={e => window.cp.setEager(e.target.checked).then(setS)} />
            <span><b>Eager execution</b><small>{s.eager
              ? 'On: when an agent finishes a piece of work, it takes up the next one in the plan by itself. Faster, and it spends more of your tokens.'
              : 'Off: when an agent finishes a piece of work, it proposes the next one and offers to run independent pieces in parallel, and waits for your go.'}</small></span></label>
          <label className="toggle"><input type="checkbox" checked={s.auto} onChange={e => window.cp.setAuto(e.target.checked).then(setS)} />
            <span><b>Auto mode</b><small>{s.auto
              ? 'On: conversations run in Claude Code’s auto mode. Its own safety check lets routine commands and edits go ahead without asking you, and stops those it judges risky.'
              : 'Off: the agent asks you before each command and edit it makes.'}</small></span></label>
          <label className="toggle"><input type="checkbox" checked={s.transcripts.commit} onChange={e => window.cp.setCommitTranscripts(e.target.checked).then(setS)} />
            <span><b>Commit transcripts</b><small>{s.transcripts.commit
              ? 'On: each conversation’s transcript in transcripts/conversations/ is committed when you leave it, so a team that shares them can read them.'
              : 'Off: each conversation’s transcript is kept in transcripts/conversations/ on this computer only, out of git.'}
              {s.transcripts.except.length > 0 && <> Except in {s.transcripts.except.map(tilde).join(', ')}.</>} Projects that differ are listed in the file.</small></span></label>
          <small>Kept in <code>{tilde(s.file)}</code>, your own file outside every repo. Agents read it at the start of a session, so the setting follows you into every project and never into a teammate's.{s.exists && <> <button type="button" className="link" onClick={() => window.cp.revealSettings()}>Show in Finder</button></>}</small>
        </>}
        <div className="btns"><button type="button" onClick={close}>Done</button></div>
      </div>
    </div>
  );
}

function Home() {
  const [list, setList] = useState<Summary[] | null>(null);
  const [note, setNote] = useState('');
  const [creating, setCreating] = useState(false);
  const [settings, setSettings] = useState(false);
  const refresh = useCallback(() => {
    window.cp.list().then((l: Summary[]) => setList([...l].sort((a, b) => (b.last?.t ?? 0) - (a.last?.t ?? 0))));
  }, []);
  useEffect(() => { refresh(); window.addEventListener('focus', refresh); return () => window.removeEventListener('focus', refresh); }, [refresh]);
  return (
    <>
      <TitleBar>
        <span className="wm"><Mark /><span className="title">Hemvist</span></span>
        <span className="spacer" />
        <button title="Look for projects under your home folder" onClick={async () => {
          const fresh: string[] = await window.cp.scan();
          setNote(fresh.length ? '' : 'No new projects found under your home folder.');
          refresh();
        }}>Find projects</button>
        <button title="Add a project folder to this list" onClick={async () => {
          const r = await window.cp.add();
          setNote(r?.error ?? '');
          refresh();
        }}>Add folder…</button>
        <button title="Your own settings, for every project" onClick={() => setSettings(true)}>Settings</button>
        <button className="primary" onClick={() => setCreating(true)}>New project</button>
      </TitleBar>
      {creating && <NewProject close={() => setCreating(false)} done={refresh} />}
      {settings && <SettingsPanel close={() => setSettings(false)} />}
      <main>
        <div className="head"><h1>Projects</h1><span className="muted">{list?.length || ''}</span></div>
        {note && <div className="note">{note}</div>}
        <div className="grid">
          {list?.map(p => <Card key={p.dir} p={p} changed={refresh} />)}
          {list && !list.length && <div className="empty">No projects yet. <b>Find projects</b> looks under your home folder; <b>Add folder…</b> adds one you choose.</div>}
        </div>
      </main>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<Home />);
