// The project window's views, drawn from the project's files: the overview, the work (PLAN.md as a board, and a
// page for each item), the decision log and the deliverables. Each view links to the file it shows, so the files stay the place things live.
// The README below it, and switching between overview and files, stay in workspace.ts for now.
import { Children, Fragment, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { highlight } from './highlight';
import { createRoot, type Root } from 'react-dom/client';
import type { Summary } from '../../main/projects';
import type { Deliverable } from '../../main/deliverables';
import type { CoreStatus } from '../../main/coreupdate';
import type { Plan } from '../../main/plan';
import type { Decisions } from '../../main/decisions';
import type { Item as ChatItem } from '../../main/chat';
type PlanCard = Extract<ChatItem, { t: 'plan' }>;
import { alike, itemKey, planLink, withoutPlanLink } from '../../main/planlink';
import { AskBox, Thread, useChat } from './Chat';

const shortAgo = (t: number) => {   // t in milliseconds
  const s = (Date.now() - t) / 1000;
  for (const [n, u] of [[31536000, 'y'], [2592000, 'mo'], [604800, 'w'], [86400, 'd'], [3600, 'h'], [60, 'min']] as const) if (s >= n) return `${Math.floor(s / n)} ${u} ago`;
  return 'just now';
};
const KIND = { run: 'app', page: 'page', doc: 'document' } as const;

// Which deliverables are running as apps of their own. They outlive Hemvist and close on their own, so it is asked again
// every few seconds while the list is in view.
function useRunning() {
  const [running, setRunning] = useState<number[]>([]);
  useEffect(() => {
    let live = true;
    const ask = () => window.cp.running().then(r => { if (live) setRunning(r); });
    ask();
    const t = setInterval(ask, 2000);
    return () => { live = false; clearInterval(t); };
  }, []);
  return running;
}

function Deliverables({ dl, open }: { dl: Manifest; open: (d: Deliverable) => void }) {
  const main = dl.items.filter(d => !d.report);
  const running = useRunning();
  return (
    <div className="card"><h2>Deliverables</h2>
      {dl.error ? <div className="hint">{dl.error}</div>
        : !main.length ? <div className="hint">None declared yet. The project's main outputs, such as an app or a site, are listed in <code>deliverables.toml</code>, and then open from here.</div>
        : <div className="dlv">{main.map(d => 'error' in d
            ? <button key={d.index} className="bad" disabled><b>{d.name}</b><small>{d.error}</small></button>
            : <div key={d.index} className="it">
                <button title={'open' in d ? d.open : `Runs in ${d.cwd}: ${d.run}`} onClick={() => open(d)}>
                  <span className="kind">{KIND[d.kind]}{running.includes(d.index) && <span className="on"> · running</span>}</span><b>{d.name}</b>{d.description && <small>{d.description}</small>}
                </button>
                {running.includes(d.index) && <button className="stop" title={`Close ${d.name}'s window and stop what it runs`} onClick={() => window.cp.stopDeliverable(d.index)}>Stop</button>}
              </div>)}</div>}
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

// A project needs no hosting service. This is the optional step, written for a person who knows nothing about git: GitHub is the
// default we steer to (an account, a sign-in, one button), and any other git address, or a folder, goes in the field below.
// The first thing a person sees on a project that exists only on their computer: a short, plain call to back it up. The
// choice is already made for them in the form below (private, public later is preselected), so it is one click to go on.
function BackupBanner() {
  const [open, setOpen] = useState(false), [later, setLater] = useState(false);
  if (later) return null;
  if (!open) return <div className="card setup"><span><b>This project only exists on this computer.</b> If the computer is lost or breaks, so is your work. Back it up in a minute, free and private, and invite colleagues when you want to work together.</span>
    <button className="primary" onClick={() => setOpen(true)}>Back it up</button><button onClick={() => setLater(true)}>Later</button></div>;
  return <div className="card"><h2>Back it up and share it</h2><div style={{ lineHeight: 1.5 }}><Explainer /><GitHubSteps /><Other /></div></div>;
}

// What putting a project online means, in words for a person who has never used git. Nothing here is required.
function Explainer() {
  return <div className="hint" style={{ margin: '6px 0' }}>
    <b>A second copy, kept safe.</b> Your project is a folder on this computer, with every change remembered by a tool called git. Backing it up keeps a second copy on a website that stores git projects (git calls that a "remote"). It is private: nobody sees it unless you invite them. It is also what lets you
    <ul style={{ margin: '4px 0 4px 18px' }}>
      <li><b>recover the project</b> if this computer is lost or breaks,</li>
      <li><b>work together with colleagues</b>: you invite them, and everyone's changes meet in the same project,</li>
      <li><b>carry on from another computer</b>.</li>
    </ul>
    Making a project public, for anyone to read, is a separate choice, for later, and you never have to make it. (Unless the work is proprietary, we hope you will, once it is mature: what people share is what the commons around Hemvist is built from.) Nothing here is required: everything works without it. GitHub is the usual place, and it is free; you can pick another (GitLab, Codeberg, a server of your own) below.
  </div>;
}

function GitHubSteps() {
  const [s, setS] = useState<{ gh: string; login?: string; installer?: string | null } | null>(null);
  const [busy, setBusy] = useState(''), [msg, setMsg] = useState(''), [code, setCode] = useState(''), [done, setDone] = useState('');
  const check = () => window.cp.github.state().then(setS);
  useEffect(() => { check(); return window.cp.github.onCode(c => setCode(c)); }, []);
  const [vis, setVis] = useState<'private' | 'public'>('private'), [later, setLater] = useState(true);
  const step = async (name: string, f: () => Promise<{ ok: boolean; message?: string } | null>) => {
    setBusy(name); setMsg('');
    const r = await f();
    setBusy(''); setCode('');
    if (!r?.ok) setMsg(r?.message || 'That did not work.');
    return r;
  };
  if (!s) return <span className="hint">Checking…</span>;
  if (done) return <div>Backed up{done !== 'yes' && <>: <a href={done} target="_blank" rel="noreferrer">{done}</a></>}. It is {vis === 'public' ? 'public' : 'private'}. {vis === 'private' && later ? 'To invite colleagues, use the repository page on GitHub (Settings, then Collaborators). Come back here if you ever want to make it public.' : vis === 'private' ? 'To invite colleagues, use the repository page on GitHub (Settings, then Collaborators).' : ''}</div>;
  return <div>
    <b>Back up to GitHub</b> (free; private unless you decide otherwise)
    {s.gh === 'missing' && <div className="hint">First, GitHub's helper program is needed on this computer. {s.installer
      ? <button disabled={!!busy} onClick={async () => { if ((await step('install', window.cp.github.install))?.ok) check(); }}>{busy === 'install' ? 'Installing… this takes a minute' : 'Install it'}</button>
      : <>Download it from <a href="https://cli.github.com" target="_blank" rel="noreferrer">cli.github.com</a>, install it, then <a href="#" onClick={e => { e.preventDefault(); check(); }}>check again</a>.</>}</div>}
    {s.gh === 'signed-out' && <div className="hint">
      No account yet? <button onClick={() => window.cp.github.signup()}>Create a GitHub account</button> (opens github.com; come back here when you have one).<br />
      Have one? <button disabled={!!busy} onClick={async () => { if ((await step('login', window.cp.github.login))?.ok) check(); }}>{busy === 'login' ? 'Waiting for GitHub…' : 'Sign in to GitHub'}</button>
      {code && <div>Your browser opened GitHub. Type this code there: <b style={{ fontSize: '1.3em', letterSpacing: '.1em' }}>{code}</b>, then press Continue and Authorize.</div>}
    </div>}
    {s.gh === 'ready' && <div className="hint">Signed in as {s.login}. Who may see the backup?
      <label style={{ display: 'block', margin: '6px 0' }}><input type="radio" checked={vis === 'private' && !later} onChange={() => { setVis('private'); setLater(false); }} /> <b>Private.</b> Only you, and the colleagues you invite, can see it. This is the usual choice.</label>
      <label style={{ display: 'block', margin: '6px 0' }}><input type="radio" checked={vis === 'private' && later} onChange={() => { setVis('private'); setLater(true); }} /> <b>Private for now, public later</b> (recommended). It starts private; a button in the overview makes it public when you are ready. Hemvist is built around a commons that people add to, so unless the work is proprietary we hope you will share it once it is mature.</label>
      <label style={{ display: 'block', margin: '6px 0' }}><input type="radio" checked={vis === 'public'} onChange={() => setVis('public')} /> <b>Public.</b> Anyone on the internet can read it, with everything in its history. Choose this only if nothing in the project is private.</label>
      <button style={{ marginTop: 8 }} disabled={!!busy} onClick={async () => { const r = await step('create', () => window.cp.github.create(vis)); if (r?.ok) setDone((r as { url?: string }).url || 'yes'); }}>{busy === 'create' ? 'Backing up…' : 'Back this project up'}</button></div>}
    {msg && <div className="hint" style={{ whiteSpace: 'pre-wrap' }}>{msg}</div>}
  </div>;
}

function Other() {
  const [open, setOpen] = useState(false), [url, setUrl] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  if (!open) return <div className="hint">Use GitLab, Codeberg, your own server or a folder instead? <a href="#" onClick={e => { e.preventDefault(); setOpen(true); }}>Enter its address</a></div>;
  const go = async () => { setBusy(true); setMsg(''); const r = await window.cp.setRemote(url); setBusy(false); setMsg(r?.ok ? 'Pushed. Reload the overview to see it.' : r?.message || 'That did not work.'); };
  return <div>
    <input value={url} placeholder="https://… or git@… or a folder" onChange={e => setUrl(e.target.value)} style={{ width: '100%' }} />
    <button disabled={busy || !url.trim()} onClick={go}>{busy ? 'Pushing…' : 'Save and push'}</button>
    {msg && <div className="hint" style={{ whiteSpace: 'pre-wrap' }}>{msg}</div>}
  </div>;
}

// For a GitHub project: whether it is private or public now, and, while private, the button that makes it public once the
// person decides it is ready. Public cannot be quietly undone, so it asks first and says what that means.
function Visibility({ origin }: { origin: string }) {
  const [v, setV] = useState<string | null>(null), [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  useEffect(() => { if (/github\.com/.test(origin)) window.cp.github.visibility().then(setV); }, [origin]);
  if (!v) return null;
  const go = async () => {
    if (!window.confirm('Make this project public?\n\nAnyone on the internet will be able to read it, including everything written in it and its whole history, and anyone can keep a copy. Check that nothing private is in it first. You can make it private again later, but copies others already made stay theirs.')) return;
    setBusy(true); const r = await window.cp.github.makePublic(); setBusy(false);
    if (r?.ok) setV('public'); else setMsg(r?.message || 'GitHub did not change it.');
  };
  return <div className="hint">It is {v}. {v === 'private' && <button disabled={busy} onClick={go}>{busy ? 'Making it public…' : 'It is ready: make it public'}</button>}{msg && <div style={{ whiteSpace: 'pre-wrap' }}>{msg}</div>}</div>;
}

// Conversations stay on this computer, out of the project's repository. Where the project is backed up, this offers a
// private side repository for them on the same host (made on GitHub, or an address made by hand elsewhere), and says where
// they go once there is one.
function PrivateBackup() {
  const [s, setS] = useState<Awaited<ReturnType<typeof window.cp.privateBackup.status>>>(null);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [addr, setAddr] = useState('');
  const load = () => window.cp.privateBackup.status().then(setS);
  useEffect(() => { load(); }, []);
  if (!s) return null;
  if (s.repo && s.url) return <div className="hint">Conversations are kept on this computer, and backed up privately at: {s.url}{s.pending ? ` (${s.pending} not sent yet)` : ''}</div>;
  const go = async (address?: string) => {
    setBusy(true); setMsg(''); const r = await window.cp.privateBackup.start(address); setBusy(false);
    if (r?.ok) load(); else setMsg(r?.message || 'The backup could not be made.');
  };
  return <div className="hint">Conversations are kept on this computer, never in the project's repository.{' '}
    {s.github
      ? <button disabled={busy} onClick={() => go()} title={`Makes ${s.suggested} on GitHub, private, and sends the conversations there as they go quiet`}>{busy ? 'Backing up…' : 'Back them up to a private repository'}</button>
      : <span>To back them up, make a private repository on the host{s.suggested ? <> (such as {s.suggested})</> : null} and give its address:{' '}
        <input value={addr} placeholder={s.suggested ?? 'git address'} onChange={e => setAddr(e.target.value)} /> <button disabled={busy || !addr.trim()} onClick={() => go(addr)}>{busy ? 'Backing up…' : 'Back up'}</button></span>}
    {msg && <div style={{ whiteSpace: 'pre-wrap' }}>{msg}</div>}</div>;
}

function Activity({ o, a }: { o: Summary; a: Actions }) {
  const weeks = o.weeks ?? [], max = Math.max(1, ...weeks);
  return (
    <div className="cols">
      <div className="card"><h2>Commits per week</h2>
        <div className="bars">{weeks.map((n, i) => <i key={i} className={n ? '' : 'z'} style={{ height: `${n ? Math.max(4, n / max * 100) : 2}%` }} title={`${n} commits, ${11 - i} weeks ago`} />)}</div>
        <div className="axis"><span>12 weeks ago</span><span>this week</span></div>
        <div className="meta">{o.first && <>Started {new Date(o.first).toLocaleDateString()}<br /></>}{o.origin ? <>Backed up at: {o.origin}<Visibility origin={o.origin} /><PrivateBackup /></> : 'Only on this computer'}</div>
      </div>
      <div className="card"><h2>Recent changes</h2>
        <ul className="log">{o.latest?.length ? o.latest.map((c, i) => (
          <li key={i}><span className="when">{shortAgo(c.t)}</span>{/^(Add|Update) conversation: /.test(c.subject)
            ? <a className="what conv" href="#" title={c.subject + ' (open the conversation)'} onClick={e => { e.preventDefault(); a.conversation(c.subject.replace(/^(Add|Update) conversation: /, '')); }}>{c.subject}</a>
            : <span className="what" title={c.subject}>{c.subject}</span>}{c.agent && <span className="ag" title="Made with an agent">agent</span>}</li>
        )) : <li className="sum">No commits yet.</li>}</ul>
      </div>
    </div>
  );
}

const short = (c: string) => c.slice(0, 7);
const where = (url: string) => url.replace(/^.*[/:]([^/:]+?)(\.git)?$/, '$1');

// Hemvist core (.hemvist/) against its upstream: up to date, or what an update would change, reviewed before it is applied.
function Core() {
  const [s, setS] = useState<(CoreStatus & { contract?: { number: number; supported: boolean } }) | null>(null);
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const check = () => { setS(null); window.cp.core().then(setS); };
  useEffect(check, []);
  const apply = async (next: string) => {
    setBusy(true); setMsg('');
    const r = await window.cp.coreUpdate(next);
    setBusy(false);
    if (r?.ok) { setReview(false); check(); } else setMsg(r?.message || 'The update failed.');
  };
  let body;
  if (!s) body = <span className="hint">Checking the upstream…</span>;
  else if (s.state === 'source') body = <span className="hint">This project is an upstream: its core is the source, and projects made from it take their updates from here.</span>;
  else if (s.state === 'old') body = <span className="hint">The core is in an older layout (<code>.soredia/</code> or <code>.template/</code>). The migration script in the upstream moves it to <code>.hemvist/</code>.</span>;
  else if (s.state === 'unknown') body = <span className="hint">Could not check for updates: {s.reason}. <button onClick={check}>Try again</button></span>;
  else if (s.state === 'current') {
    // Hemvist takes core updates on its own, so the latest one is shown for a while: the rules agents follow changed.
    const last = s.last && Date.now() - s.last.t < 14 * 86400_000 ? s.last : undefined;
    body = <>
      <span className="hint">Up to date with {where(s.url)} at {short(s.commit)}{last ? <>, updated {new Date(last.t).toLocaleDateString()} from {short(last.from)}</> : null}. Hemvist takes the upstream's updates on its own.</span>
      {last && !!last.commits.length && <details className="corelast"><summary>What that update changed ({last.commits.length})</summary>
        <ul className="corelog">{last.commits.map(c => <li key={c.sha}><code>{short(c.sha)}</code> {c.subject}</li>)}</ul></details>}
    </>;
  }
  else body = <div className="corerow"><span><b>{s.commits.length || 'An'} update{s.commits.length === 1 ? '' : 's'}</b> from {where(s.url)} since {short(s.commit)}.
    {s.held ? <> Not taken on its own because {s.held}.</> : null}</span>
    <button className="primary" onClick={() => { setMsg(''); setReview(true); }}>Review update</button></div>;
  const c = s?.contract;
  const contractNote = c && !c.supported && <p className="coreerr">{c.number === 0
    ? <>This project's core predates the contract between the core and the app, so some actions may not work until it is updated.</>
    : <>This project's core is at contract {c.number}, newer than this version of Hemvist supports, so some actions may not work until Hemvist is updated.</>}</p>;
  return (
    <div className="card core"><h2>Hemvist core</h2>{body}{contractNote}
      {review && s?.state === 'behind' && (
        <div className="coredlg" onMouseDown={e => { if (e.target === e.currentTarget && !busy) setReview(false); }}>
          <div className="corebox" role="dialog" aria-modal="true" aria-label="Core update">
            <h3>Update the core from {short(s.commit)} to {short(s.next)}</h3>
            <p className="hint">These changes from {s.url} are applied to <code>.hemvist/</code> as one commit. Edits you made there are kept; if one conflicts, the update stops and nothing is committed.</p>
            {!!s.commits.length && <ul className="corelog">{s.commits.map(c => <li key={c.sha}><code>{short(c.sha)}</code> {c.subject}</li>)}</ul>}
            <pre className="corediff">{s.diff.split('\n').map((l, i) => <div key={i} className={/^(\+\+\+|---)/.test(l) ? 'f' : l[0] === '+' ? 'a' : l[0] === '-' ? 'd' : l.startsWith('@@') ? 'h' : l.startsWith('diff ') ? 'f' : ''}>{l || ' '}</div>)}
              {s.truncated && <div className="h">… the rest is too long to show here</div>}</pre>
            {msg && <pre className="coreerr">{msg}</pre>}
            <div className="corebtns"><button disabled={busy} onClick={() => setReview(false)}>Cancel</button>
              <button className="primary" disabled={busy} onClick={() => apply(s.next)}>{busy ? 'Updating…' : 'Update'}</button></div>
          </div>
        </div>)}
    </div>
  );
}

// Inline markdown in a plan item: links (which open their file), code and bold, and bare web addresses as links, as
// GitHub and chat apps show them. Built as elements, never as HTML.
export function Inline({ text, go }: { text: string; go: (href: string) => void }) {
  const parts: React.ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|`([^`]+)`|\*\*([^*]+)\*\*|<(https?:\/\/[^\s<>]+)>|(https?:\/\/[^\s<>]+)/g;
  let last = 0, m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const k = parts.length, href = m[2];
    const web = (url: string) => <a key={k} href={url} title={url} onClick={e => { e.preventDefault(); go(url); }}>{url}</a>;
    if (m[1] !== undefined) parts.push(<a key={k} href={href} title={href} onClick={e => { e.preventDefault(); go(href); }}><Inline text={m[1]} go={go} /></a>);
    else if (m[3] !== undefined) parts.push(<code key={k}>{m[3]}</code>);
    else if (m[4] !== undefined) parts.push(<b key={k}>{m[4]}</b>);
    else if (m[5] !== undefined) parts.push(web(m[5]));
    else {
      // A bare address: a sentence's closing punctuation, or a bracket it didn't open, isn't part of it.
      let url = m[6];
      while (/[.,;:!?'"]$/.test(url) || (url.endsWith(')') && url.split('(').length < url.split(')').length)) url = url.slice(0, -1);
      parts.push(web(url));
      re.lastIndex = m.index + url.length;
    }
    last = re.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

// Markdown as elements and never as HTML, rendered by react-markdown with GitHub's extras (tables, task lists,
// strikethrough, bare addresses as links). Links go through `go`, so a project file opens in the workspace; code blocks get a copy button.
function CodeBlock({ children }: { children?: React.ReactNode }) {
  const [done, setDone] = useState(false);
  const code = Children.toArray(children)[0] as React.ReactElement<{ className?: string; children?: React.ReactNode }> | undefined;
  const text = String(code?.props?.children ?? '').replace(/\n$/, '');
  const lang = /language-(\S+)/.exec(code?.props?.className ?? '')?.[1];
  const html = highlight(text, lang);
  return (
    <div className="codeblock">
      <div className="cbtop"><span>{lang ?? ''}</span><button onClick={() => { navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }}>{done ? 'Copied' : 'Copy'}</button></div>
      {html !== null ? <pre><code className={'hljs language-' + lang} dangerouslySetInnerHTML={{ __html: html }} /></pre> : <pre>{children}</pre>}
    </div>);
}
export function Md({ text, go }: { text: string; go: (href: string) => void }) {
  return <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
    a: ({ href = '', children }) => <a href={href} title={href} onClick={e => { e.preventDefault(); go(href); }}>{children}</a>,
    pre: CodeBlock,
    table: ({ children }) => <div className="tablewrap"><table>{children}</table></div>,
  }}>{text}</ReactMarkdown>;
}

// A plan item in the core's line format, "What it is (who holds it). → links": what it is, who holds it with any note
// ("Rasmus; the agent brings the options" or "agent, after Rasmus signs in"), and the links. Any other shape is all "what".
function parseItem(text: string) {
  const [main, link] = text.split(/\s+→\s+/, 2);
  const m = /^(.*?)\s*\(([^()]*)\)\.?$/.exec(main);
  const what = m ? m[1].replace(/[.:]$/, '') : main;
  const split = m ? /^([^;,]*)[;,]\s*(.*)$/.exec(m[2]) : null;
  const [who, note] = split ? [split[1], split[2]] : m ? [m[2], undefined] : [];
  return { what, who, note, link };
}

// One plan item as a card; clicking it opens the item's own page. Who holds it shows as a tag, an agent's and a
// person's told apart, since the board is where the two hand work to each other.
const isAgent = (who?: string) => !!who && /^(the )?agent\b/i.test(who.trim());
function Item({ text, n, go, open, drag, edit, away }: { text: string; n: number; go: (href: string) => void; open?: (item: string) => void; drag?: React.HTMLAttributes<HTMLDivElement>; edit?: () => void; away?: boolean }) {
  return (
    <div className={'item' + (open ? ' opens' : '')} title={plain(parseItem(text).what)} {...drag}
      onClick={e => { if (open && !(e.target as Element).closest('a, button')) open(text); }}>
      {edit && <button className="cardedit" title="Edit this card" onClick={e => { e.stopPropagation(); edit(); }}>✎</button>}
      <div className="what">{n > 0 && <span className="n">{n}</span>}<Inline text={gist(parseItem(text).what)} go={go} /></div>
      <Meta text={text} go={go} compact />
      {away && <div className="away" title="Claimed in PLAN.md by an agent or person working outside this app">In progress outside the app</div>}
    </div>
  );
}
// A card's title is the gist of the item: its first sentence, cut at a word when it is still long. The whole text, and
// the links, are on the item's page and in the tooltip.
const plain = (t: string) => t.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '');
function gist(what: string) {
  const m = /^(.*?[.:;])(\s|$)/.exec(what), first = (m ? m[1] : what).replace(/[.:;]$/, '');
  return first.length > 110 ? first.slice(0, 110).replace(/\s+\S*$/, '') + '…' : first;
}
function Meta({ text, go, compact }: { text: string; go: (href: string) => void; compact?: boolean }) {
  const { who, note, link } = parseItem(text);
  if (compact) return who ? <div className="meta"><span className={'who' + (isAgent(who) ? ' agent' : ' person')}>{who}</span></div> : null;
  return (who || link) ? <div className="meta">{who && <span className={'who' + (isAgent(who) ? ' agent' : ' person')}>{who}</span>}{note && <span className="note">{note}</span>}{link && <span className="to"><Inline text={link} go={go} /></span>}</div> : null;
}

const post = (url: string, body: unknown) => fetch(url, { method: 'POST', body: JSON.stringify(body) }).then(r => r.json());
type Finished = { text: string; how: 'done' | 'dropped'; sha: string; when: number; subject: string };

// What a card says and who holds it, the agent or a person: the form for adding a card and for editing one in place.
// Enter saves, Shift-Enter starts a new line, Esc closes.
function CardForm({ what: what0, who: who0, user, label, submit, close }: { what: string; who?: string; user: string; label: string; submit: (what: string, who?: string) => void; close: () => void }) {
  const [what, setWhat] = useState(what0);
  const [who, setWho] = useState(isAgent(who0) ? 'agent' : who0);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const t = ref.current; if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } }, []);
  useEffect(() => { const t = ref.current; if (t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; } }, [what]);   // grows with the text
  const people = ['agent', ...(user ? [user] : []), ...(who0 && !isAgent(who0) && who0 !== user ? [who0] : [])];
  const save = () => { if (!what.trim()) return; submit(what, who); setWhat(''); };
  return (
    <div className="addform" onClick={e => e.stopPropagation()}>
      <textarea ref={ref} rows={2} value={what} placeholder="What needs doing?" onChange={e => setWhat(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); save(); } if (e.key === 'Escape') { e.stopPropagation(); close(); } }} />
      <div className="addbar">
        <span className="seg holder" role="group" aria-label="Who holds it">
          {people.map(p => <button key={p} className={who === p ? 'on' : ''} onClick={() => setWho(p)}>{p === 'agent' ? 'Agent' : p}</button>)}
        </span>
        <span className="grow" />
        <button className="primary" disabled={!what.trim()} onClick={save}>{label}</button>
        <button title="Close (Esc)" onClick={close}>✕</button>
      </div>
    </div>
  );
}
// "+ Add a card" at the foot of a column; the form stays open for the next one.
function AddCard({ section, user, done }: { section: string; user: string; done: (r: any) => void }) {
  const [open, setOpen] = useState(false);
  if (!open) return <button className="addcard" onClick={() => setOpen(true)}>+ Add a card</button>;
  return <CardForm what="" who={section === 'Waiting on' && user ? user : 'agent'} user={user} label="Add card"
    submit={(what, who) => post('/api/plan/add', { section, what, who }).then(done)} close={() => setOpen(false)} />;
}

// Work that runs in a working copy of its own (the core's task.py). An item's card is in one column: it stays where
// PLAN.md has it while the agent works (a conversation mid-turn or asking something, uncommitted changes, nothing
// committed yet), and moves to Review once there is finished work to look at. PLAN.md itself is not changed by that. A
// copy no card stands for is listed in Review whatever its state, so none goes unseen.
export interface Copy { name: string; branch: string; folder: string; ahead: number; behind: number; dirty: boolean; plan: string; subject: string }
export interface InReview { copy: Copy; item?: string }
export function inReview(copies: Copy[], cards: string[], conversations: { plan?: string; state: string }[]): InReview[] {
  return copies.flatMap(copy => {
    const item = cards.find(t => planLink(t) === copy.plan);
    const busy = conversations.some(c => c.plan === copy.plan && (c.state === 'working' || c.state === 'waiting'));
    return !item || (!busy && !copy.dirty && copy.ahead > 0) ? [{ copy, item }] : [];
  });
}

// The project's PLAN.md as a kanban board: Now, Next (in order), Waiting on and Later, and a folded column of what
// left it, done or dropped, read from git. Cards are dragged between columns and within one; dropping one on Done or
// Dropped takes it off. Each change is written to PLAN.md and committed at once, so the file stays the board's source.
function Board({ plan, go, chat, finished: openDone, refresh }: { plan: Plan & { user?: string }; go: (href: string) => void; chat?: (item: string) => void; finished?: (item: string) => void; refresh?: () => void }) {
  const [sections, setSections] = useState(plan.sections);
  const [finished, setFinished] = useState<Finished[] | null>(null);   // null until read from git
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<{ to: string; index: number } | null>(null);
  const [shut, setShut] = useState(() => localStorage.getItem('board-finished') !== 'open');
  const [note, setNote] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const cs = useChat();
  const [copies, setCopies] = useState<Copy[]>([]);
  const loadCopies = () => fetch('/api/copies').then(r => r.json()).then(setCopies).catch(() => {});
  useEffect(() => { loadCopies(); const t = setInterval(loadCopies, 5000); return () => clearInterval(t); }, [plan]);
  const review = inReview(copies, sections.flatMap(x => x.items), cs?.list ?? []);
  const moved = new Set(review.map(r => r.item));
  const shown = (items: string[]) => items.filter(t => !moved.has(t));
  // A card in Now whose plan file no conversation here owns was claimed outside the app (the core's claim).
  const away = (section: string, t: string) => !!cs && section === 'Now' && !!planLink(t) && !cs.list.some(x => x.plan === planLink(t));
  useEffect(() => setSections(plan.sections), [plan]);
  useEffect(() => { fetch('/api/plan/finished').then(r => r.json()).then(setFinished).catch(() => {}); }, [plan]);
  if (!plan.exists) return <div className="hint">No <code>PLAN.md</code> yet. The core's starter files include one: the work ahead in four sections, Now, Next, Waiting on and Later, which agents keep current as they work.</div>;
  const after = (r: any) => { setNote(r?.error ? 'Not committed: ' + r.error : r?.reason ? r.reason[0].toUpperCase() + r.reason.slice(1) + '.' : ''); refresh?.(); };
  const toggle = () => { setShut(!shut); localStorage.setItem('board-finished', shut ? 'open' : 'shut'); };
  // Where in a column the dragged card would land: before the first card whose middle is below the pointer.
  const indexAt = (el: HTMLElement, y: number) => {
    const cards = [...el.querySelectorAll<HTMLElement>(':scope > .items > .item:not(.dragging)')];
    const i = cards.findIndex(c => { const b = c.getBoundingClientRect(); return y < b.top + b.height / 2; });
    return i < 0 ? cards.length : i;
  };
  const dropOn = (to: string, at: number) => {
    const item = drag; setDrag(null); setOver(null);
    if (!item) return;
    // `at` counts the cards on screen; PLAN.md's column also holds those that are in Review.
    const column = sections.find(x => x.name === to)!.items, before = shown(column)[at];
    const index = before === undefined ? column.length : column.indexOf(before);
    // Shown at once; the board is read again from PLAN.md once the change is written.
    setSections(sections.map(x => ({ ...x, items: x.items.filter(t => t !== item) })).map(x => {
      if (x.name !== to) return x;
      const from = sections.find(y => y.items.includes(item))!;
      const at = from.name === to && index > from.items.indexOf(item) ? index - 1 : index;
      const items = [...x.items]; items.splice(at, 0, item); return { ...x, items };
    }));
    post('/api/plan/move', { item, to, index }).then(after);
  };
  const finish = (how: 'done' | 'dropped') => {
    const item = drag; setDrag(null); setOver(null);
    if (!item) return;
    setSections(sections.map(x => ({ ...x, items: x.items.filter(t => t !== item) })));
    setFinished([{ text: item, how, sha: '', when: Date.now(), subject: '' }, ...(finished ?? [])]);
    post('/api/plan/finish', { item, how }).then(after);
  };
  const done = (finished ?? []).filter(f => f.how === 'done'), dropped = (finished ?? []).filter(f => f.how === 'dropped');
  const zone = (how: 'done' | 'dropped') => ({
    onDragOver: (e: React.DragEvent) => { if (drag) { e.preventDefault(); setOver({ to: how, index: 0 }); } },
    onDrop: (e: React.DragEvent) => { e.preventDefault(); finish(how); },
  });
  return (
    <>
      {note && <div className="boardnote">{note}</div>}
      <div className={'lanes' + (shut && !drag ? ' shut' : '') + (drag ? ' dragging' : '')}>
        {sections.map(s =>
          <section key={s.name} className={'lane ' + s.name.toLowerCase().replace(/\s+/g, '-') + (over?.to === s.name ? ' over' : '')}
            onDragOver={e => { if (!drag) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; const index = indexAt(e.currentTarget, e.clientY); if (over?.to !== s.name || over.index !== index) setOver({ to: s.name, index }); }}
            onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }}
            onDrop={e => { e.preventDefault(); dropOn(s.name, indexAt(e.currentTarget, e.clientY)); }}>
            <h3>{s.name}<span>{shown(s.items).length || ''}</span></h3>
            <div className="items">
              {shown(s.items).map((t, i) => <Fragment key={t}>
                {over?.to === s.name && over.index === i && <div className="slot" />}
                {editing === t ? <CardForm what={parseItem(t).what} who={parseItem(t).who} user={plan.user ?? ''} label="Save" close={() => setEditing(null)}
                  submit={(what, who) => {
                    setEditing(null);
                    const p = parseItem(t);
                    if (what.trim() === p.what && (who ?? '') === (isAgent(p.who) ? 'agent' : p.who ?? '')) return;
                    post('/api/plan/edit', { item: t, what, who }).then(after);
                  }} /> :
                <Item text={t} n={s.name === 'Next' ? s.items.indexOf(t) + 1 : 0} go={go} open={chat} edit={() => setEditing(t)} away={away(s.name, t)} drag={{
                  draggable: true, className: 'item' + (chat ? ' opens' : '') + (drag === t ? ' dragging' : ''),
                  onDragStart: e => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t); setTimeout(() => setDrag(t)); },
                  onDragEnd: () => { setDrag(null); setOver(null); },
                }} />}
              </Fragment>)}
              {over?.to === s.name && over.index >= shown(s.items).length && <div className="slot" />}
            </div>
            <AddCard section={s.name} user={plan.user ?? ''} done={after} />
          </section>)}
        <ReviewLane review={review} go={go} open={chat} reload={loadCopies} refresh={refresh} />
        <section className={'lane finished' + (shut && !drag ? ' shut' : '')} onClick={shut && !drag ? toggle : undefined}
          title={shut && !drag ? 'Show what is done or dropped' : undefined}>
          {shut && !drag ? <div className="vert">Done {done.length}{dropped.length ? ` · Dropped ${dropped.length}` : ''}</div> : <>
            <h3>Done<span>{done.length || ''}</span>{!drag && <button className="fold" title="Fold away" onClick={toggle}>‹</button>}</h3>
            <div className={'zone' + (over?.to === 'done' ? ' over' : '')} {...zone('done')}>
              {drag ? <div className="dropzone">Drop here when it's done</div> : null}
              <div className="items">{done.map(f => <FinishedCard key={f.text + f.when} f={f} go={go} open={openDone} />)}</div>
              {!drag && finished && !done.length && <div className="hint">Drag a card here when it's done.</div>}
            </div>
            <h3 className="sub">Dropped<span>{dropped.length || ''}</span></h3>
            <div className={'zone' + (over?.to === 'dropped' ? ' over' : '')} {...zone('dropped')}>
              {drag ? <div className="dropzone">Drop here to drop it</div> : null}
              <div className="items">{dropped.map(f => <FinishedCard key={f.text + f.when} f={f} go={go} open={openDone} />)}</div>
              {!drag && finished && !dropped.length && <div className="hint">Work given up on, without doing it.</div>}
            </div>
          </>}
        </section>
      </div>
    </>
  );
}
// The Review column: each card with what its branch changes and its two actions.
// A working copy's two actions, shared by its card in Review and by its conversation: the diff, and Merge, which rebases
// it onto the main branch, runs the tests and moves the main branch forward. A conflict or failing test is shown as the
// script said it, for the agent to resolve in the copy.
export function CopyActions({ name, blocked, onMerged }: { name: string; blocked: boolean; onMerged: (ok: boolean) => void }) {
  const [diff, setDiff] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const show = () => diff !== null ? setDiff(null) : fetch('/api/copies/diff?name=' + encodeURIComponent(name)).then(r => r.text()).then(setDiff);
  const merge = () => { setBusy(true); setSaid(null); post('/api/copies/merge', { name }).then(r => { setBusy(false); setSaid(r.ok ? 'Merged.' : r.output); onMerged(r.ok); }); };
  return (<>
    <div className="actions">
      <button onClick={show}>{diff !== null ? 'Hide diff' : 'Show diff'}</button>
      <button className="primary" disabled={blocked || busy} onClick={merge}>{busy ? 'Merging…' : 'Merge'}</button>
    </div>
    {diff !== null && <pre className="copydiff">{diff}</pre>}
    {said && <pre className="copysaid">{said}</pre>}
  </>);
}
export function ReviewLane({ review, go, open, reload, refresh }: { review: InReview[]; go: (href: string) => void; open?: (item: string) => void; reload: () => void; refresh?: () => void }) {
  const merged = (ok: boolean) => { reload(); if (ok) refresh?.(); };
  return (
    <section className="lane review">
      <h3>Review<span>{review.length || ''}</span></h3>
      <div className="items">
        {!review.length && <div className="hint">Finished work waits here for you to merge it.</div>}
        {review.map(({ copy: c, item }) => <div key={c.name} className={'item' + (item && open ? ' opens' : '')}
          onClick={e => { if (item && open && !(e.target as Element).closest('a, button, pre')) open(item); }}>
          <div className="what">{item ? <Inline text={gist(parseItem(item).what)} go={go} /> : c.subject && c.ahead ? c.subject : c.name}</div>
          <div className="meta">
            <span className="who">{c.dirty ? 'uncommitted changes' : c.ahead ? 'ready for review' : 'no changes yet'}</span>
            <span>{c.ahead} commit{c.ahead === 1 ? '' : 's'}{c.behind ? ` · ${c.behind} behind` : ''}</span>
            <a href={c.plan} onClick={e => { e.preventDefault(); go(c.plan); }}>plan</a>
          </div>
          {c.ahead > 0 && <CopyActions name={c.name} blocked={c.dirty} onMerged={merged} />}
        </div>)}
      </div>
    </section>
  );
}
function FinishedCard({ f, go, open }: { f: Finished; go: (href: string) => void; open?: (item: string) => void }) {
  return (
    <div className={'item ' + f.how + (open ? ' opens' : '')} title={plain(parseItem(f.text).what) + (f.subject ? `\n\n${f.sha} ${f.subject}` : '')}
      onClick={e => { if (open && !(e.target as Element).closest('a, button')) open(f.text); }}>
      <div className="what"><Inline text={gist(parseItem(f.text).what)} go={go} /></div>
      <div className="meta"><span>{shortAgo(f.when)}</span>{f.sha && <code>{f.sha}</code>}</div>
    </div>
  );
}

type Manifest = { items: Deliverable[]; manifest: boolean; error?: string };
export type View = 'overview' | 'work' | 'item' | 'decisions' | 'deliverables' | 'chat';
export interface ViewData { o: Summary; dl: Manifest; plan: Plan; decisions: Decisions; item?: string }
export interface Actions { conversation: (title: string) => void; open: (d: Deliverable) => void; go: (href: string) => void; view: (v: View) => void; chat?: (item: string) => void; finished?: (item: string) => void; ask: (text: string, agent: string) => void; read: (file: string) => Promise<string | null> }

// A view's heading, with the file it is drawn from one click away: every view is a view of files.
function Head({ title, file, go, children }: { title: string; file?: string; go: (href: string) => void; children?: React.ReactNode }) {
  return <div className="vhead"><h1>{title}</h1>{children}{file && <button onClick={() => go(file)} title={'Show ' + file + ' itself, to read or edit it'}>Show {file}</button>}</div>;
}

// The overview: a short summary that leads into the full views. What the project is, what is being worked on now,
// its main outputs, and its activity from git.
function Overview({ d, a }: { d: ViewData; a: Actions }) {
  const { o, dl, plan } = d;
  const now = plan.sections.find(s => s.name === 'Now')?.items ?? [];
  const waiting = plan.sections.find(s => s.name === 'Waiting on')?.items.length ?? 0;
  const tiles: [string | number, string][] = o.isGit ? [[o.commits!, 'commits'], [o.recent!, 'in the last 30 days'],
    [o.commits ? Math.round(o.agentCommits! / o.commits * 100) + '%' : '—', 'made with an agent'], [o.changed ?? '—', 'uncommitted files']] : [];
  return (
    <>
      {o.fresh && <div className="card setup"><span>This project is new. A first conversation with your agent writes down what it is about.</span>
        <button className="primary" onClick={() => window.dispatchEvent(new Event('hemvist:setup'))}>Finish setting up</button></div>}
      {o.isGit && !o.origin && !o.fresh && <BackupBanner />}
      <AskBox ask={a.ask} />
      <h1>{o.title}</h1>
      {o.summary && <p className="sum">{o.summary}</p>}
      <div className="card plan"><div className="planhead"><h2>Now</h2><button onClick={() => a.view('work')}>All work{waiting ? ` · ${waiting} waiting` : ''}</button></div>
        {!plan.exists ? <div className="hint">No <code>PLAN.md</code> yet.</div>
          : now.length ? <div className="items row-items">{now.map((t, i) => <Item key={i} text={t} n={0} go={a.go} open={a.chat} />)}</div>
          : <div className="hint">Nothing is being worked on right now.</div>}
      </div>
      <Deliverables dl={dl} open={a.open} />
      {tiles.length ? <div className="tiles">{tiles.map(([n, l]) => <div key={l} className="tile"><b>{n}</b><span>{l}</span></div>)}</div>
        : <p className="sum">This folder is not a git repository yet.</p>}
      {o.isGit && <Activity o={o} a={a} />}
      <Core />
    </>
  );
}

function WorkView({ d, a }: { d: ViewData; a: Actions }) {
  return <><Head title="Work" file={d.plan.exists ? 'PLAN.md' : undefined} go={a.go} /><Board plan={d.plan} go={a.go} chat={a.chat} finished={a.finished} refresh={() => a.view('work')} /></>;
}

// The plan page edited where it is shown: the markdown in a box that grows with it. Save writes the file (refused if it changed
// on disk meanwhile, so an agent's rewrite is never overwritten unseen) and tells the item's conversation, whose agent reads the
// file before its next reply. ⌘Enter saves, Esc cancels.
function PlanEditor({ file, text, mine, done }: { file: string; text: string; mine: boolean; done: (saved: string | null) => void }) {
  const [draft, setDraft] = useState(text), [err, setErr] = useState('');
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  useEffect(() => { const t = ref.current; if (t) { t.style.height = 'auto'; t.style.height = Math.max(240, t.scrollHeight + 2) + 'px'; } }, [draft]);
  const save = async () => {
    if (draft === text) return done(null);
    const q = encodeURIComponent(file);
    const m = (await (await fetch('/api/stat?path=' + q)).json()).mtime;
    const r = await fetch('/api/file?path=' + q + '&base=' + m, { method: 'PUT', body: draft });
    if (r.status === 409) return setErr('This page changed on disk while you were editing it, most likely the agent rewriting it. Copy what you wrote, cancel, and edit again.');
    if (!r.ok) return setErr('Could not save: ' + r.status);
    window.cp.chat.planEdited(file);   // commits the page, and tells the conversation that owns it, if there is one
    done(draft);
  };
  return (
    <div className="planbody editing">
      <textarea ref={ref} value={draft} spellCheck onChange={e => setDraft(e.target.value)} aria-label="The page, as markdown"
        onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); } }} />
      {err && <div className="err">{err}</div>}
      <div className="planedbar"><span className="hint">Markdown. ⌘Enter saves, Esc cancels.</span><span className="grow" /><button onClick={() => done(null)}>Cancel</button><button className="primary" disabled={draft === text} onClick={save}>Save</button></div>
    </div>);
}

// A plan item's own page, in two halves: on the left the item, its plan as the agent last presented it (kept in
// plans/<item>.md) and the go-ahead; on the right the item's conversation, where feedback on the plan is written.
function ItemView({ d, a }: { d: ViewData; a: Actions }) {
  const item = d.item ?? '';
  const s = useChat();
  const [text, setText] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const c = s?.conversation, linked = planLink(item), key = withoutPlanLink(item);
  const mine = !!c && ((!!linked && c.plan === linked) || c.items.some(i => i.t === 'item' && alike(i.text, key)));
  const onBoard = d.plan.sections.some(x => x.items.some(t => itemKey(t) === itemKey(key)));
  const away = !mine && !!s && !!linked && text !== null && !s.list.some(x => x.plan === linked)
    && !!d.plan.sections.find(x => x.name === 'Now')?.items.some(t => planLink(t) === linked);
  const early = d.plan.sections.some(x => (x.name === 'Waiting on' || x.name === 'Later') && x.items.some(t => itemKey(t) === itemKey(key)));   // not being worked on yet
  const file = (mine && c!.plan) || linked;
  const plans = mine ? c!.items.filter(i => i.t === 'plan').length : 0;
  useEffect(() => { let live = true; setText(null); if (file) a.read(file).then(t => { if (live) setText(t); }); return () => { live = false; }; }, [file, plans]);
  const cards = mine ? c!.items.filter((i): i is PlanCard => i.t === 'plan') : [];
  const waiting = cards.find(i => !i.answer), answered = [...cards].reverse().find(i => i.answer);
  const asks = mine ? c!.items.find((i): i is Extract<ChatItem, { t: 'perm' }> => i.t === 'perm' && !i.answer) : undefined;
  const busy = mine && s!.busy;
  const failure = mine ? [...c!.items].reverse().find((i): i is Extract<ChatItem, { t: 'note' }> => i.t === 'note' && !!i.error)?.text : undefined;   // an error that left the page empty
  return (
    <div className="itempage"><div className="ileft">
      <div className="vhead"><button onClick={() => a.view('work')} title="Back to the board">← Work</button><span className="grow" />
        {file && text !== null && <button onClick={() => a.go(file)} title={'Show ' + file + ' itself, to read or edit it'}>Show the plan file</button>}</div>
      <h1><Inline text={gist(parseItem(key).what)} go={a.go} /></h1>
      {parseItem(key).what.length > gist(parseItem(key).what).length + 1 && <p className="itemfull"><Inline text={parseItem(key).what} go={a.go} /></p>}
      <Meta text={key} go={a.go} />
      {!onBoard && <div className="go done"><span>This item is no longer on the board: it was done or dropped, here or outside the app.</span></div>}
      {away && <div className="go"><span>This item is being worked on outside the app: it is claimed in <code>PLAN.md</code> and its plan is below. Take it over to carry on here, in a conversation that starts from this plan.</span>
        <button onClick={() => window.cp.chat.startItem(item, true)}>Take it over here</button></div>}
      {asks ? <div className="go">
          <span>The agent asks to run <b>{asks.title}</b>{asks.detail ? `: ${asks.detail}` : ''}</span>
          {asks.options.map(o => <button key={o.id} className={o.id === 'allow' ? 'primary' : ''} onClick={() => window.cp.chat.answer(asks.id, o.id)}>{o.label}</button>)}
        </div>
        : waiting && onBoard ? <div className="go">
          <span>{early ? "This is a first look: what is known about the item and what is not. Nothing is being worked on. Going ahead has the agent turn it into a plan first; to change the page, write what you'd like different in the conversation." : "The agent is waiting for your go-ahead. To change the plan, write what you'd like different in the conversation."}</span>
          {waiting.options.filter(o => o.id !== 'keep').map(o =>
            <button key={o.id} className={o.id === 'go' ? 'primary' : ''} onClick={() => window.cp.chat.answer(waiting.id, o.id)}>{o.label}</button>)}
        </div>
        : answered?.answer && answered.answer !== 'Feedback' && !/keep/i.test(answered.answer) ? <div className="go done"><span>{busy ? 'Working on it: ' : ''}{answered.answer}.</span></div> : null}
      {text !== null && file && editing ? <PlanEditor file={file} text={text} mine={mine} done={t => { setEditing(false); if (t !== null) setText(t); }} />
        : text !== null ? <div className="planbody"><button className="planedit" title="Edit this page here" onClick={() => setEditing(true)}>✎ Edit</button><Md text={text} go={a.go} /></div>
        : <div className="hint">{failure ? <span className="err">The agent could not start on this item: {failure}</span> : !onBoard && !file ? 'No plan file was kept for this item.' : busy ? 'The agent is reading up on this item and writing its plan…'
          : mine && c!.items.some(i => i.t === 'text') ? 'No plan file for this item yet: what the agent has said so far is in the chat.'
          : 'Opening the item’s conversation…'}</div>}
    </div>
    <div className="iright">{mine ? <Thread s={s!} go={a.go} onPage /> : <div className="cempty">{away ? 'No conversation here: the work on this item is happening outside the app.' : !onBoard ? 'No conversation about this item is kept in this project.' : 'Opening the item’s conversation…'}</div>}</div>
    </div>
  );
}

// The decision log, newest first as the file keeps it: what was decided, who made the call, why, and where it lives.
function DecisionsView({ d, a }: { d: ViewData; a: Actions }) {
  const { exists, entries } = d.decisions;
  return (
    <><Head title="Decisions" file={exists ? 'DECISIONS.md' : undefined} go={a.go} />
      {!exists ? <div className="hint">No <code>DECISIONS.md</code> yet. It logs the calls that shape the project: when, who made each, what was decided and why.</div>
        : !entries.length ? <div className="hint">No decisions logged yet.</div>
        : <div className="decisions">{entries.map((e, i) => (
            <div key={i} className="decision">
              {e.date && <div className="dmeta"><span className="date">{e.date}</span><span className="who">{e.who}</span></div>}
              <div className="what"><Inline text={e.what} go={a.go} /></div>
              {e.why && <div className="why"><b>Why</b> <Inline text={e.why} go={a.go} /></div>}
              {e.where && <div className="where"><Inline text={e.where} go={a.go} /></div>}
            </div>))}</div>}
    </>
  );
}

function DeliverablesView({ d, a }: { d: ViewData; a: Actions }) {
  return <><Head title="Deliverables" file={d.dl.manifest ? 'deliverables.toml' : undefined} go={a.go} /><Deliverables dl={d.dl} open={a.open} /><Reports dl={d.dl} open={a.open} /></>;
}

const VIEWS = { overview: Overview, work: WorkView, item: ItemView, decisions: DecisionsView, deliverables: DeliverablesView };
const roots = new WeakMap<Element, Root>();
export function renderView(el: Element, view: Exclude<View, 'chat'>, d: ViewData, a: Actions) {
  let root = roots.get(el);
  if (!root) { root = createRoot(el); roots.set(el, root); }
  const V = VIEWS[view];
  root.render(<V d={d} a={a} />);
}
