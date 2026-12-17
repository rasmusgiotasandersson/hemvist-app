// The home view: one card per project, newest activity first.
import { createRoot } from 'react-dom/client';
import { useCallback, useEffect, useState } from 'react';
import type { Summary } from '../../main/projects';
import TitleBar from '../TitleBar';
import Mark from '../Mark';
import { ago, repoName, tilde } from '../format';
import Start from './Start';
import '../app.css';
import './home.css';
import '../wizard.css';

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
        {p.oldCore && <span className="chip warn" title="Its core is in an older layout (.soredia/ or .template/); the migration moves it to .hemvist/">older core</span>}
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

// Settings: the person's own, kept in their file outside every repo, so they follow them into every project and never
// into a teammate's. Agents read the same file.
type Settings = { eager: boolean; auto: boolean; file: string; exists: boolean };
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
  const none = !!list && !list.length;     // nothing yet: New project is the one thing on the screen
  const find = async () => {
    const fresh: string[] = await window.cp.scan();
    setNote(fresh.length ? '' : 'No new projects found under your home folder.');
    refresh();
  };
  const add = async () => {
    const r = await window.cp.add();
    setNote(r?.error ?? '');
    refresh();
  };
  const refresh = useCallback(() => {
    window.cp.list().then((l: Summary[]) => setList([...l].sort((a, b) => (b.last?.t ?? 0) - (a.last?.t ?? 0))));
  }, []);
  useEffect(() => { refresh(); window.addEventListener('focus', refresh); return () => window.removeEventListener('focus', refresh); }, [refresh]);
  return (
    <>
      <TitleBar>
        <span className="wm"><Mark /><span className="title">Hemvist</span></span>
        <span className="spacer" />
        {!none && <><button title="Look for projects under your home folder" onClick={find}>Find projects</button>
        <button title="Add a project folder to this list" onClick={add}>Add folder…</button></>}
        <button title="Your own settings, for every project" onClick={() => setSettings(true)}>Settings</button>
        {!none && <button className="primary" onClick={() => setCreating(true)}>New project</button>}
      </TitleBar>
      {creating && <Start close={() => setCreating(false)} done={refresh} />}
      {settings && <SettingsPanel close={() => setSettings(false)} />}
      <main>
        <div className="head"><h1>Projects</h1><span className="muted">{list?.length || ''}</span></div>
        {note && <div className="note">{note}</div>}
        {none && <div className="empty">
          <p>No projects yet.</p>
          <button className="primary big" autoFocus onClick={() => setCreating(true)}>+ New project</button>
          <p>Or <button className="link" onClick={find}>find</button> or <button className="link" onClick={add}>add</button> one that is already on this computer.</p>
        </div>}
        <div className="grid">
          {list?.map(p => <Card key={p.dir} p={p} changed={refresh} />)}
        </div>
      </main>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<Home />);
