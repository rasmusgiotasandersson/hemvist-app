// The first screen of the get-started wizard, on New project: the project's name, where it goes, and (folded away) the
// upstream it takes its way of working from. The project's own window carries on with the first conversation
// (workspace/Wizard.tsx).
import { useEffect, useState } from 'react';
import TitleBar from '../TitleBar';
import { tilde } from '../format';

type Check = { git: boolean; uv: boolean; agent: boolean };
const NEEDS: [keyof Check, string][] = [
  ['git', 'git, which keeps the project’s history (git-scm.com/downloads)'],
  ['uv', 'uv, which runs the project’s scripts (docs.astral.sh/uv)'],
  ['agent', 'an AI agent, installed and signed in, such as Claude Code (claude.com/claude-code)'],
];

export default function Start({ close, done }: { close: () => void; done: () => void }) {
  const [name, setName] = useState('');
  const [parent, setParent] = useState('');
  const [upstream, setUpstream] = useState('');
  const [advanced, setAdvanced] = useState(false);
  const [check, setCheck] = useState<Check | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const look = () => { setCheck(null); window.cp.createCheck().then(setCheck); };
  useEffect(() => {
    window.cp.createDefaults().then((d: { parent: string; upstream: string }) => { setParent(d.parent); setUpstream(d.upstream); if (!d.upstream) setAdvanced(true); });
    look();
  }, []);
  const missing = check ? NEEDS.filter(([k]) => !check[k]) : [];
  const create = async () => {
    setBusy(true); setError('');
    const r = await window.cp.create(parent, name, upstream);
    setBusy(false);
    if (r.error) setError(r.error); else { done(); close(); }
  };
  return (
    <div className="wiz" onKeyDown={e => { if (e.key === 'Escape' && !busy) close(); }}>
      <TitleBar><span className="spacer" /></TitleBar>
      <div className="wizpage">
        <form className="wizbox" onSubmit={e => { e.preventDefault(); if (!busy && name.trim() && !missing.length) create(); }}>
          <h1>New project</h1>
          <p className="lead">Projects that people and AI agents build together. They stay on your computer as plain text files that are yours, so you can use any agent, and change whenever you like.</p>
          {!!missing.length && <div className="wizmissing">Before you start, install:
            <ul>{missing.map(([k, t]) => <li key={k}>{t}</li>)}</ul>
            <button type="button" onClick={look}>Check again</button></div>}
          <label>Name your project<input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="Seating Planner" /></label>
          <label>Where should it live?
            <span className="row"><input value={parent} onChange={e => setParent(e.target.value)} />
              <button type="button" onClick={async () => { const p = await window.cp.pickFolder(parent); if (p) setParent(p); }}>Choose…</button></span>
            <small>{name.trim() ? `The project is created in ${tilde(parent.replace(/\/$/, ''))}/${name.trim()}.` : 'The project gets a folder of its own here.'}</small>
          </label>
          <details open={advanced} onToggle={e => setAdvanced(e.currentTarget.open)}><summary>Advanced</summary>
            <label>Upstream<input value={upstream} onChange={e => setUpstream(e.target.value)} placeholder="A folder or git address with a .hemvist/ core" />
              <small>The project it takes its way of working from: its rules, scripts and checks. Updates come from there, and improvements go back to it.</small></label>
          </details>
          {error && <p className="err">{error}</p>}
          <div className="wizbtns">
            <button className="primary" disabled={busy || !name.trim() || !check || !!missing.length}>{busy ? 'Creating…' : 'Get started'}</button>
            <button type="button" disabled={busy} onClick={close}>Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
}
