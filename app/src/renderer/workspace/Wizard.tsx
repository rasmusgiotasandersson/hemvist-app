// A new project's window before and just after its first conversation: the conversation alone on the screen, then,
// for someone new to Hemvist, a short tour of the interface. It covers the workspace, which is inert meanwhile.
import { useEffect, useLayoutEffect, useState } from 'react';
import TitleBar from '../TitleBar';
import { Thread, useChat } from './Chat';

type Step = 'off' | 'talk' | 'used' | 'tour';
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
    const tour = () => { toOverview(); setStep('tour'); };
    window.addEventListener('hemvist:setup', setup);
    window.addEventListener('hemvist:tour', tour);
    return () => { window.removeEventListener('hemvist:setup', setup); window.removeEventListener('hemvist:tour', tour); };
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
  const known = () => { window.cp.setup.toured(); end(); };
  const next = async () => { if (await window.cp.setup.tourNeeded()) setStep('used'); else end(); };

  if (step === 'talk') return <Talk p={p} next={next} skip={() => { localStorage.setItem(skipKey(p.dir), '1'); end(); }} />;
  if (step === 'used') return (
    <div className="wiz">
      <TitleBar><span className="title">{p.title}</span></TitleBar>
      <div className="wizpage"><div className="wizbox">
        <h1>Have you used Hemvist before?</h1>
        <p className="lead">If not, a short look around shows where things are.</p>
        <div className="wizbtns"><button className="primary" autoFocus onClick={() => { toOverview(); setStep('tour'); }}>Show me around</button><button onClick={known}>Yes, I have</button></div>
      </div></div>
    </div>
  );
  return <Tour done={known} />;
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

const STOPS: { at: string[]; title: string; text: string }[] = [
  { at: ['#overview .askbox'], title: 'Ask anything', text: 'The overview shows where the project stands. Write here to start a conversation with your agent about it.' },
  { at: ['#nav .nv[data-view="work"]'], title: 'Work', text: 'The plan, as a board: what is being worked on, what comes next and what waits on someone. Open a card to plan it with an agent.' },
  { at: ['#nav .nv[data-view="decisions"]', '#nav .nv[data-view="chat"]'], title: 'Decisions and conversations', text: 'What was decided, by whom and why, and every conversation held with an agent here.' },
  { at: ['#filestoggle', '#files'], title: 'Your files', text: 'The project is these plain text files. Press ⌘K to jump to any of them, or to a view or a card.' },
];

// The rectangle around all of the elements a stop points at.
function around(selectors: string[]) {
  const boxes = selectors.flatMap(q => { const r = document.querySelector(q)?.getBoundingClientRect(); return r && r.width && r.height ? [r] : []; });
  if (!boxes.length) return null;
  const x = Math.min(...boxes.map(b => b.left)), y = Math.min(...boxes.map(b => b.top));
  return { x: x - 4, y: y - 4, w: Math.max(...boxes.map(b => b.right)) - x + 8, h: Math.min(Math.max(...boxes.map(b => b.bottom)), innerHeight - 8) - y + 8 };
}

function Tour({ done }: { done: () => void }) {
  const [i, setI] = useState(0);
  const [r, setR] = useState<ReturnType<typeof around>>(null);
  const stop = STOPS[i];
  // Measured again and again: the overview behind is still loading when the tour starts, and the window may be resized.
  useLayoutEffect(() => {
    const measure = () => setR(around(stop.at));
    measure();
    const t = setInterval(measure, 200);
    return () => clearInterval(t);
  }, [stop]);
  // Beside what it points at when there is room, else below it.
  const beside = !!r && r.x + r.w + 320 < innerWidth;
  const place = !r ? { left: innerWidth / 2 - 150, top: innerHeight / 3 }
    : beside ? { left: r.x + r.w + 14, top: Math.max(56, Math.min(r.y, innerHeight - 200)) }
    : { left: Math.max(12, Math.min(r.x + r.w / 2 - 150, innerWidth - 312)), top: r.y + r.h + 14 };
  return (
    <div className="tour">
      {r && <div className="tourspot" style={{ left: r.x, top: r.y, width: r.w, height: r.h }} />}
      <div className="tourbubble" style={place} role="dialog" aria-label={stop.title}>
        <b>{stop.title}</b><span>{stop.text}</span>
        <div className="wizbtns"><span>{i + 1} of {STOPS.length}</span>
          {i < STOPS.length - 1 && <button onClick={done}>Skip</button>}
          <button className="primary" autoFocus onClick={() => i < STOPS.length - 1 ? setI(i + 1) : done()}>{i < STOPS.length - 1 ? 'Next' : 'Done'}</button></div>
      </div>
    </div>
  );
}
