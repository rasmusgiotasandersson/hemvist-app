// A new project's window until its first conversation is written up: the conversation alone on the screen. It covers
// the workspace, which is inert meanwhile.
import { useEffect, useState } from 'react';
import TitleBar from '../TitleBar';
import { Thread, useChat } from './Chat';

type Step = 'off' | 'talk';
type Project = { dir: string; title: string; fresh: boolean };

const skipKey = (dir: string) => 'setup-skipped:' + dir;
const toOverview = () => window.dispatchEvent(new Event('hemvist:overview'));
// Links in the conversation: web addresses open outside; files wait for the workspace.
const go = (href: string) => { if (/^[a-z][a-z0-9+.-]*:/i.test(href)) window.open(href, '_blank'); };

export default function Wizard() {
  const [step, setStep] = useState<Step>('off');
  const [p, setP] = useState<Project | null>(null);
  const talk = () => { setStep('talk'); window.cp.chat.startInterview(); };

  useEffect(() => {
    window.cp.setup.state().then(x => { setP(x); if (x?.fresh && !localStorage.getItem(skipKey(x.dir))) talk(); });
    const setup = () => { window.cp.setup.state().then(x => { setP(x); if (x) localStorage.removeItem(skipKey(x.dir)); if (x?.fresh) talk(); else toOverview(); }); };
    window.addEventListener('hemvist:setup', setup);
    return () => { window.removeEventListener('hemvist:setup', setup); };
  }, []);

  // While the conversation is on screen, watch for the agent writing the project up.
  useEffect(() => {
    if (step !== 'talk') return;
    const t = setInterval(() => window.cp.setup.state().then(setP), 2000);
    return () => clearInterval(t);
  }, [step]);

  // Nothing behind the wizard takes a click or a shortcut.
  useEffect(() => {
    const ws = document.getElementById('ws');
    if (step === 'off') return;
    if (ws) ws.inert = true;
    const block = (e: KeyboardEvent) => { if (((e.metaKey || e.ctrlKey) && /^[kpj1-5]$/i.test(e.key)) || e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); } };
    window.addEventListener('keydown', block, true);
    return () => { if (ws) ws.inert = false; window.removeEventListener('keydown', block, true); };
  }, [step]);

  if (step === 'off' || !p) return null;
  const end = () => { setStep('off'); toOverview(); };
  return <Talk p={p} next={end} skip={() => { localStorage.setItem(skipKey(p.dir), '1'); end(); }} />;
}

function Talk({ p, next, skip }: { p: Project; next: () => void; skip: () => void }) {
  const s = useChat();
  const mine = !!s?.conversation?.interview;
  const written = !p.fresh;
  return (
    <div className="wiz">
      <TitleBar><span className="title">{p.title}</span><span className="spacer" />{!written && <button onClick={skip}>Skip for now</button>}</TitleBar>
      {s && (mine || !s.agents.length) ? <Thread s={s} go={go} focus={1} quiet /> : <div className="wizpage" />}
      {written && !s?.busy && <div className="wiznext"><span>What you agreed on is written up.</span><button className="primary" onClick={next}>Continue</button></div>}
    </div>
  );
}
