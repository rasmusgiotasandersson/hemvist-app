// The home view: one card per project, newest activity first.
import { createRoot } from 'react-dom/client';
import { useCallback, useEffect, useState } from 'react';
import type { Summary } from '../../main/projects';
import TitleBar from '../TitleBar';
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
        {p.oldKit && <span className="chip warn" title="Its kit is in the older .template/ layout; the migration moves it to .soredia/">older kit</span>}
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

function Home() {
  const [list, setList] = useState<Summary[] | null>(null);
  const [note, setNote] = useState('');
  const refresh = useCallback(() => {
    window.cp.list().then((l: Summary[]) => setList([...l].sort((a, b) => (b.last?.t ?? 0) - (a.last?.t ?? 0))));
  }, []);
  useEffect(() => { refresh(); window.addEventListener('focus', refresh); return () => window.removeEventListener('focus', refresh); }, [refresh]);
  return (
    <>
      <TitleBar>
        <span className="title">Soredia</span>
        <span className="spacer" />
        <button title="Look for projects under your home folder" onClick={async () => {
          const fresh: string[] = await window.cp.scan();
          setNote(fresh.length ? '' : 'No new projects found under your home folder.');
          refresh();
        }}>Find projects</button>
        <button className="primary" title="Add a project folder to this list" onClick={async () => {
          const r = await window.cp.add();
          setNote(r?.error ?? '');
          refresh();
        }}>Add folder…</button>
      </TitleBar>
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
