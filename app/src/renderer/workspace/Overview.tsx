// The top of a project's overview: what the project is, its deliverables and its activity from git.
// The README below it, and switching between overview and files, stay in workspace.ts for now.
import { createRoot, type Root } from 'react-dom/client';
import type { Summary } from '../../main/projects';
import type { Deliverable } from '../../main/deliverables';

const shortAgo = (t: number) => {   // t in milliseconds
  const s = (Date.now() - t) / 1000;
  for (const [n, u] of [[31536000, 'y'], [2592000, 'mo'], [604800, 'w'], [86400, 'd'], [3600, 'h'], [60, 'min']] as const) if (s >= n) return `${Math.floor(s / n)} ${u} ago`;
  return 'just now';
};
const KIND = { run: 'app', page: 'page', doc: 'document' } as const;

function Deliverables({ dl, open }: { dl: Manifest; open: (d: Deliverable) => void }) {
  return (
    <div className="card"><h2>Deliverables</h2>
      {dl.error ? <div className="hint">{dl.error}</div>
        : !dl.items.length ? <div className="hint">None declared yet. Apps, pages and documents the project produces are listed in <code>deliverables.toml</code>, and then open from here.</div>
        : <div className="dlv">{dl.items.map(d => 'error' in d
            ? <button key={d.index} className="bad" disabled><b>{d.name}</b><small>{d.error}</small></button>
            : <button key={d.index} title={'open' in d ? d.open : `Runs in ${d.cwd}: ${d.run}`} onClick={() => open(d)}>
                <span className="kind">{KIND[d.kind]}</span><b>{d.name}</b>{d.description && <small>{d.description}</small>}
              </button>)}</div>}
    </div>
  );
}

function Activity({ o }: { o: Summary }) {
  const weeks = o.weeks ?? [], max = Math.max(1, ...weeks);
  return (
    <div className="cols">
      <div className="card"><h2>Commits per week</h2>
        <div className="bars">{weeks.map((n, i) => <i key={i} className={n ? '' : 'z'} style={{ height: `${n ? Math.max(4, n / max * 100) : 2}%` }} title={`${n} commits, ${11 - i} weeks ago`} />)}</div>
        <div className="axis"><span>12 weeks ago</span><span>this week</span></div>
        <div className="meta">{o.first && <>Started {new Date(o.first).toLocaleDateString()}<br /></>}{o.origin ? `Remote: ${o.origin}` : 'No remote yet'}</div>
      </div>
      <div className="card"><h2>Recent changes</h2>
        <ul className="log">{o.latest?.length ? o.latest.map((c, i) => (
          <li key={i}><span className="when">{shortAgo(c.t)}</span><span className="what" title={c.subject}>{c.subject}</span>{c.agent && <span className="ag" title="Made with an agent">agent</span>}</li>
        )) : <li className="sum">No commits yet.</li>}</ul>
      </div>
    </div>
  );
}

type Manifest = { items: Deliverable[]; manifest: boolean; error?: string };

function Dashboard({ o, dl, open }: { o: Summary; dl: Manifest; open: (d: Deliverable) => void }) {
  const tiles: [string | number, string][] = o.isGit ? [[o.commits!, 'commits'], [o.recent!, 'in the last 30 days'],
    [o.commits ? Math.round(o.agentCommits! / o.commits * 100) + '%' : '—', 'made with an agent'], [o.changed ?? '—', 'uncommitted files']] : [];
  return (
    <>
      <h1>{o.name}</h1>
      {o.summary && <p className="sum">{o.summary}</p>}
      <Deliverables dl={dl} open={open} />
      {tiles.length ? <div className="tiles">{tiles.map(([n, l]) => <div key={l} className="tile"><b>{n}</b><span>{l}</span></div>)}</div>
        : <p className="sum">This folder is not a git repository yet.</p>}
      {o.isGit && <Activity o={o} />}
    </>
  );
}

const roots = new WeakMap<Element, Root>();
export function renderDashboard(el: Element, o: Summary, dl: Manifest, open: (d: Deliverable) => void) {
  let root = roots.get(el);
  if (!root) { root = createRoot(el); roots.set(el, root); }
  root.render(<Dashboard o={o} dl={dl} open={open} />);
}
