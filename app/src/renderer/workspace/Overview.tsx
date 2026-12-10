// The top of a project's overview: what the project is, its plan, its deliverables and its activity from git.
// The README below it, and switching between overview and files, stay in workspace.ts for now.
import { useEffect, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Summary } from '../../main/projects';
import type { Deliverable } from '../../main/deliverables';
import type { KitStatus } from '../../main/kitupdate';
import type { Plan } from '../../main/plan';

const shortAgo = (t: number) => {   // t in milliseconds
  const s = (Date.now() - t) / 1000;
  for (const [n, u] of [[31536000, 'y'], [2592000, 'mo'], [604800, 'w'], [86400, 'd'], [3600, 'h'], [60, 'min']] as const) if (s >= n) return `${Math.floor(s / n)} ${u} ago`;
  return 'just now';
};
const KIND = { run: 'app', page: 'page', doc: 'document' } as const;

function Deliverables({ dl, open }: { dl: Manifest; open: (d: Deliverable) => void }) {
  const main = dl.items.filter(d => !d.report);
  return (
    <div className="card"><h2>Deliverables</h2>
      {dl.error ? <div className="hint">{dl.error}</div>
        : !main.length ? <div className="hint">None declared yet. The project's main outputs, such as an app or a site, are listed in <code>deliverables.toml</code>, and then open from here.</div>
        : <div className="dlv">{main.map(d => 'error' in d
            ? <button key={d.index} className="bad" disabled><b>{d.name}</b><small>{d.error}</small></button>
            : <button key={d.index} title={'open' in d ? d.open : `Runs in ${d.cwd}: ${d.run}`} onClick={() => open(d)}>
                <span className="kind">{KIND[d.kind]}</span><b>{d.name}</b>{d.description && <small>{d.description}</small>}
              </button>)}</div>}
    </div>
  );
}

// Reports: what the work produced along the way (analyses, proposals, boards). Findable, but below the main outputs.
function Reports({ dl, open }: { dl: Manifest; open: (d: Deliverable) => void }) {
  const list = dl.items.filter(d => d.report);
  if (!list.length) return null;
  return (
    <div className="card"><h2>Reports</h2>
      <ul className="reports">{list.map(d => <li key={d.index}>{'error' in d
        ? <span className="bad">{d.name}: {d.error}</span>
        : <a href="#" title={'open' in d ? d.open : d.run} onClick={e => { e.preventDefault(); open(d); }}>{d.name}</a>}
        {'description' in d && d.description && <small>{d.description}</small>}</li>)}</ul>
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

const short = (c: string) => c.slice(0, 7);
const where = (url: string) => url.replace(/^.*[/:]([^/:]+?)(\.git)?$/, '$1');

// The kit (.hemvist/) against its upstream: up to date, or what an update would change, reviewed before it is applied.
function Kit() {
  const [s, setS] = useState<KitStatus | null>(null);
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const check = () => { setS(null); window.cp.kit().then(setS); };
  useEffect(check, []);
  const apply = async (next: string) => {
    setBusy(true); setMsg('');
    const r = await window.cp.kitUpdate(next);
    setBusy(false);
    if (r?.ok) { setReview(false); check(); } else setMsg(r?.message || 'The update failed.');
  };
  let body;
  if (!s) body = <span className="hint">Checking the upstream…</span>;
  else if (s.state === 'source') body = <span className="hint">This project is an upstream: its kit is the source, and projects made from it take their updates from here.</span>;
  else if (s.state === 'old') body = <span className="hint">The kit is in an older layout (<code>.soredia/</code> or <code>.template/</code>). The migration script in the upstream moves it to <code>.hemvist/</code>.</span>;
  else if (s.state === 'unknown') body = <span className="hint">Could not check for updates: {s.reason}. <button onClick={check}>Try again</button></span>;
  else if (s.state === 'current') body = <span className="hint">Up to date with {where(s.url)} at {short(s.commit)}.</span>;
  else body = <div className="kitrow"><span><b>{s.commits.length || 'An'} update{s.commits.length === 1 ? '' : 's'}</b> from {where(s.url)} since {short(s.commit)}.</span>
    <button className="primary" onClick={() => { setMsg(''); setReview(true); }}>Review update</button></div>;
  return (
    <div className="card kit"><h2>Kit</h2>{body}
      {review && s?.state === 'behind' && (
        <div className="kitdlg" onMouseDown={e => { if (e.target === e.currentTarget && !busy) setReview(false); }}>
          <div className="kitbox" role="dialog" aria-modal="true" aria-label="Kit update">
            <h3>Update the kit from {short(s.commit)} to {short(s.next)}</h3>
            <p className="hint">These changes from {s.url} are applied to <code>.hemvist/</code> as one commit. Edits you made there are kept; if one conflicts, the update stops and nothing is committed.</p>
            {!!s.commits.length && <ul className="kitlog">{s.commits.map(c => <li key={c.sha}><code>{short(c.sha)}</code> {c.subject}</li>)}</ul>}
            <pre className="kitdiff">{s.diff.split('\n').map((l, i) => <div key={i} className={/^(\+\+\+|---)/.test(l) ? 'f' : l[0] === '+' ? 'a' : l[0] === '-' ? 'd' : l.startsWith('@@') ? 'h' : l.startsWith('diff ') ? 'f' : ''}>{l || ' '}</div>)}
              {s.truncated && <div className="h">… the rest is too long to show here</div>}</pre>
            {msg && <pre className="kiterr">{msg}</pre>}
            <div className="kitbtns"><button disabled={busy} onClick={() => setReview(false)}>Cancel</button>
              <button className="primary" disabled={busy} onClick={() => apply(s.next)}>{busy ? 'Updating…' : 'Update'}</button></div>
          </div>
        </div>)}
    </div>
  );
}

// Inline markdown in a plan item: links (which open their file), code and bold. Built as elements, never as HTML.
function Inline({ text, go }: { text: string; go: (href: string) => void }) {
  const parts: React.ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|`([^`]+)`|\*\*([^*]+)\*\*/g;
  let last = 0, m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const k = parts.length, href = m[2];
    if (m[1] !== undefined) parts.push(<a key={k} href={href} title={href} onClick={e => { e.preventDefault(); go(href); }}><Inline text={m[1]} go={go} /></a>);
    else if (m[3] !== undefined) parts.push(<code key={k}>{m[3]}</code>);
    else parts.push(<b key={k}>{m[4]}</b>);
    last = re.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

// One plan item as a card. The kit's line format is "What it is (who holds it). → link": the card shows what it is,
// with who holds it and the link below; a line in any other shape is shown as written.
function Item({ text, n, go }: { text: string; n: number; go: (href: string) => void }) {
  const [main, link] = text.split(/\s+→\s+/, 2);
  const m = /^(.*?)\s*\(([^()]*)\)\.?$/.exec(main);
  const what = m ? m[1].replace(/[.:]$/, '') : main, who = m?.[2];
  return (
    <div className="item">
      <div className="what">{n > 0 && <span className="n">{n}</span>}<Inline text={what} go={go} /></div>
      {(who || link) && <div className="meta">{who && <span className="who">{who}</span>}{link && <span className="to"><Inline text={link} go={go} /></span>}</div>}
    </div>
  );
}

// The project's PLAN.md as a board: Now, Next (in order), Waiting on and Later. The file stays the place to change it.
function Board({ plan, go }: { plan: Plan; go: (href: string) => void }) {
  return (
    <div className="card plan"><div className="planhead"><h2>Plan</h2>{plan.exists && <button onClick={() => go('PLAN.md')}>Open PLAN.md</button>}</div>
      {!plan.exists ? <div className="hint">No <code>PLAN.md</code> yet. The kit's starter files include one: the work ahead in four sections, Now, Next, Waiting on and Later, which agents keep current as they work.</div>
        : <div className="lanes">{plan.sections.map(s => {
            return <section key={s.name} className={'lane ' + s.name.toLowerCase().replace(/\s+/g, '-')}>
              <h3>{s.name}<span>{s.items.length || ''}</span></h3>
              {s.items.length ? <div className="items">{s.items.map((t, i) => <Item key={i} text={t} n={s.name === 'Next' ? i + 1 : 0} go={go} />)}</div> : <div className="hint">Nothing here.</div>}
            </section>;
          })}</div>}
    </div>
  );
}

type Manifest = { items: Deliverable[]; manifest: boolean; error?: string };

function Dashboard({ o, dl, plan, open, go }: { o: Summary; dl: Manifest; plan: Plan; open: (d: Deliverable) => void; go: (href: string) => void }) {
  const tiles: [string | number, string][] = o.isGit ? [[o.commits!, 'commits'], [o.recent!, 'in the last 30 days'],
    [o.commits ? Math.round(o.agentCommits! / o.commits * 100) + '%' : '—', 'made with an agent'], [o.changed ?? '—', 'uncommitted files']] : [];
  return (
    <>
      <h1>{o.title}</h1>
      {o.summary && <p className="sum">{o.summary}</p>}
      <Board plan={plan} go={go} />
      <Deliverables dl={dl} open={open} />
      {tiles.length ? <div className="tiles">{tiles.map(([n, l]) => <div key={l} className="tile"><b>{n}</b><span>{l}</span></div>)}</div>
        : <p className="sum">This folder is not a git repository yet.</p>}
      {o.isGit && <Activity o={o} />}
      <Reports dl={dl} open={open} />
      <Kit />
    </>
  );
}

const roots = new WeakMap<Element, Root>();
export function renderDashboard(el: Element, o: Summary, dl: Manifest, plan: Plan, open: (d: Deliverable) => void, go: (href: string) => void) {
  let root = roots.get(el);
  if (!root) { root = createRoot(el); roots.set(el, root); }
  root.render(<Dashboard o={o} dl={dl} plan={plan} open={open} go={go} />);
}
