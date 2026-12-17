// Conversations with agents. The Conversations view covers the project window beside the sidebar: the conversations,
// newest first, in a narrow column, and the open one beside them. An item's page shows its own conversation in its right half
// (Overview.tsx). Both draw the same thread: your messages, the agent's reply as it streams, each run of tool calls
// folded to one line that counts them (click to see each), its permission requests as buttons, and the commits the turn made. The agent runs in the main process
// (agents.ts); there is one conversation open at a time per project window (chat.ts).
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { ChatState, Item } from '../../main/chat';
import { CopyActions, Inline, Md, type Copy as WorkCopy } from './Overview';

// The chat's state, kept current from the main process.
export function useChat() {
  const [s, setS] = useState<ChatState | null>(null);
  useEffect(() => { window.cp.chat.state().then(x => setS(x as ChatState)); return window.cp.chat.onState(x => setS(x as ChatState)); }, []);
  return s;
}

// Whether the agent in the conversation on screen is in the middle of something, rather than waiting for you (a plan's
// go-ahead or a permission).
const waitsForYou = (s: ChatState) => !!s.conversation?.items.some(i => (i.t === 'perm' || i.t === 'plan') && !i.answer);
const working = (s: ChatState) => s.busy && !waitsForYou(s);
const STATE = { working: ' · working', waiting: ' · waiting for you', idle: '', elsewhere: ' · in another Hemvist' } as const;

// When a message was sent: the time today, else the day and the time; the full date on hover.
function Time({ at }: { at?: number }) {
  if (!at) return null;
  const d = new Date(at), today = new Date().toDateString() === d.toDateString();
  const t = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return <time dateTime={d.toISOString()} title={d.toLocaleString()}>{today ? t : d.toLocaleDateString([], { day: 'numeric', month: 'short' }) + ', ' + t}</time>;
}
// Copy a message's text; shown on hover.
function Copy({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return <button className="copy" title="Copy" aria-label="Copy message" onClick={() => { navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }}>{done ? 'Copied' : 'Copy'}</button>;
}

const isImage = (name: string) => /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(name);
// The files of a sent message: images as thumbnails, the rest by name. A file not on this computer shows by name too.
let imageBase: Promise<string | null> | null = null;
function Sent({ files }: { files: { name: string; path: string }[] }) {
  const [base, setBase] = useState<string | null>(null), [gone, setGone] = useState<string[]>([]);
  useEffect(() => { (imageBase ??= window.cp.images() as Promise<string | null>).then(setBase); }, []);
  return <div className="cfiles">{files.map(f => base && isImage(f.name) && !gone.includes(f.path)
    ? <img key={f.path} className="cthumb" alt={f.name} title={f.name} src={base + f.path.split('/').map(encodeURIComponent).join('/')} onError={() => setGone(g => [...g, f.path])} />
    : <span key={f.path} className="cfile" title={f.path}>{f.name}</span>)}</div>;
}

// A file waiting to be sent; `preview` is an image's data: address, for its thumbnail.
interface Pending { id: number; name: string; data: Uint8Array; preview?: string }
const MAX_BYTES = 30 * 1024 * 1024;
let nextFile = 0;
const preview = (f: File) => new Promise<string | undefined>(done => {
  if (!f.type.startsWith('image/')) return done(undefined);
  const r = new FileReader();
  r.onload = () => done(r.result as string); r.onerror = () => done(undefined);
  r.readAsDataURL(f);
});

const ICON = { running: '◌', done: '✓', failed: '✕' } as const;
// onPage: the thread sits beside its item's page, which holds the go-ahead, so the plan card only points to it.
function Row({ it, go, answer, plan, onPage }: { it: Item; go: (href: string) => void; answer: (id: string, o: string) => void; plan?: string; onPage?: boolean }) {
  switch (it.t) {
    case 'user': return <div className="cmsg user">{it.files && <Sent files={it.files} />}{it.text && <div className="cu">{it.text}</div>}<div className="cmeta"><Time at={it.at} /><Copy text={it.text} /></div></div>;
    case 'text': return <div className="cmsg agent"><div className="ca"><Md text={it.text} go={go} />{it.open && <span className="caret" />}</div>{!it.open && <div className="cmeta"><Time at={it.at} /><Copy text={it.text} /></div>}</div>;
    case 'tool': return <Tools calls={[it]} />;
    case 'perm': return (
      <div className="cp">
        <div className="pt">Allow <b>{it.title}</b>?</div>
        {it.detail && <div className="pd">{it.detail}</div>}
        {it.answer ? <div className="pa">{it.answer}</div>
          : <div className="pb">{it.options.map(o => <button key={o.id} className={o.id === 'allow' || /allow/i.test(o.label) && !/always/i.test(o.label) ? 'primary' : ''} onClick={() => answer(it.id, o.id)}>{o.label}</button>)}</div>}
      </div>);
    case 'plan': return (
      <div className="cplan">
        {plan ? <div className="lbl">The plan · <a href={plan} onClick={e => { e.preventDefault(); go(plan); }}>{plan}</a></div>
          : <><div className="lbl">The agent's plan</div><div className="ca"><Md text={it.text} go={go} /></div></>}
        {it.answer ? <div className="pa">{it.answer}</div>
          : onPage && plan ? <div className="pd">Waiting for your go-ahead, beside the plan. To change the plan, write what you'd like different below.</div>
          : <><div className="pb">{it.options.filter(o => !plan || o.id !== 'keep').map(o => <button key={o.id} className={o.id === 'go' ? 'primary' : ''} onClick={() => answer(it.id, o.id)}>{o.label}</button>)}</div>
            <div className="pd">Go ahead lets it make the changes without asking for each edit. To change the plan, write what you'd like different below.</div></>}
      </div>);
    case 'commit': return <div className="cc"><span className="ic">⎇</span><code>{it.sha}</code> {it.subject}</div>;
    case 'note': return <div className={'cn' + (it.error ? ' err' : '')}>{it.text}</div>;
    case 'item': return <div className="citem"><span className="lbl">From the plan</span><Inline text={it.text.split(/\s+→\s+/)[0]} go={go} /></div>;
  }
}

type Tool = Extract<Item, { t: 'tool' }>;
// A run of tool calls between two other items, as one line: how many, how many failed, and whether one is still running.
// The calls themselves are listed only when it is opened.
function Tools({ calls }: { calls: Tool[] }) {
  const [open, setOpen] = useState(false);
  const failed = calls.filter(c => c.status === 'failed').length;
  const status = calls.some(c => c.status === 'running') ? 'running' : failed ? 'failed' : 'done';
  const n = calls.length;
  return (
    <div className="ctools">
      <button className={'ct sum ' + status} aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="ic">{ICON[status]}</span>
        <span className="tt">{n} tool call{n === 1 ? '' : 's'}{failed ? ` · ${failed} failed` : ''}</span>
        <span className="chev">{open ? '▾' : '▸'}</span>
      </button>
      {open && calls.map(c => <div key={c.id} className={'ct ' + c.status} title={c.title}><span className="ic">{ICON[c.status]}</span><span className="tt">{c.title}</span></div>)}
    </div>);
}

// The thread's items with each run of tool calls gathered into one entry (the plan's ExitPlanMode left out: the plan card stands for it).
function rows(items: Item[]) {
  const out: (Item | Tool[])[] = [];
  for (const it of items) {
    if (it.t !== 'tool') { out.push(it); continue; }
    if (it.title === 'ExitPlanMode') continue;
    const last = out.at(-1);
    if (Array.isArray(last)) last.push(it); else out.push([it]);
  }
  return out;
}

const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
const NO_AGENT = 'No agent found on this computer. Hemvist runs the agents you already use, signed in with your own account: install Claude Code, Codex or Gemini CLI, sign in there, and reopen this window.';

// The finished work of the conversation's item, when its working copy is ahead of the main branch: the same diff and
// Merge as its card in Review. Read again when a turn starts or ends.
function ReadyToMerge({ plan, busy }: { plan: string; busy: boolean }) {
  const name = plan.replace(/^.*\//, '').replace(/\.md$/, '');
  const [copy, setCopy] = useState<WorkCopy | null>(null);
  const [merged, setMerged] = useState(false);
  const load = () => fetch('/api/copies').then(r => r.json()).then((all: WorkCopy[]) => setCopy(all.find(c => c.name === name) ?? null)).catch(() => {});
  useEffect(() => { load(); }, [name, busy]);
  if (merged) return <div className="cmerge"><span>Merged into the main branch.</span></div>;
  if (!copy?.ahead) return null;
  return (
    <div className="cmerge">
      <span>{copy.ahead} commit{copy.ahead === 1 ? '' : 's'} on <code>{copy.branch}</code>, {copy.dirty ? 'with uncommitted changes' : busy ? 'still being worked on' : 'ready to merge'}</span>
      <CopyActions name={name} blocked={copy.dirty || busy} onMerged={ok => { setMerged(ok); load(); }} />
    </div>);
}

// One conversation: its messages and the box to write in. Used in the Conversations view and on an item's page.
export function Thread({ s, go, onPage, focus, quiet }: { s: ChatState; go: (href: string) => void; onPage?: boolean; focus?: number; quiet?: boolean }) {
  const [text, setText] = useState('');
  const [agent, setAgent] = useState('');
  const [files, setFiles] = useState<Pending[]>([]), [tooBig, setTooBig] = useState(''), [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null);
  const c = s.conversation;
  useEffect(() => { setFiles([]); setTooBig(''); }, [c?.id]);
  const body = useRef<HTMLDivElement>(null), stick = useRef(true), [away_, setAway] = useState(false);
  // Follow the newest message, unless you have scrolled up to read: then a button takes you back down.
  const onScroll = () => { const b = body.current!; const near = b.scrollHeight - b.scrollTop - b.clientHeight < 80; stick.current = near; setAway(!near); };
  useEffect(() => { stick.current = true; setAway(false); }, [c?.id]);
  useEffect(() => { if (stick.current) end.current?.scrollIntoView({ block: 'end' }); }, [c?.id, c?.items.length, c?.items.at(-1)]);
  useEffect(() => { const t = box.current; if (t) { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 220) + 'px'; } }, [text]);
  useEffect(() => { if (focus) box.current?.focus(); }, [focus]);
  // Queued messages whose turn was stopped or failed come back into the box, in the thread that is on view.
  const queued = c?.queued ?? [];
  useEffect(() => {
    if (s.busy || !queued.length || !box.current?.offsetParent) return;
    (window.cp.chat.takeQueued() as Promise<string[]>).then(taken => { if (taken.length) setText(t => [...taken, t].filter(Boolean).join('\n\n')); });
  }, [c?.id, s.busy, queued.length]);
  if (!s.agents.length) return <div className="thread"><div className="cempty">{NO_AGENT}</div></div>;
  const chosen = agent || c?.agent || s.agents[0]?.id || '';
  const away = s.phone.state !== 'off', elsewhere = s.elsewhere;
  const inClaude = c?.source === 'claude-app' && !!c.session;    // lives in the Claude app: read here, carried on there
  const planWaits = !!c?.items.some(i => i.t === 'plan' && !i.answer);   // while a plan waits, what you write is feedback on it
  const closed = away || elsewhere || inClaude;
  const add = async (list: FileList | File[]) => {
    if (closed) return;
    const all = [...list], big = all.filter(f => f.size > MAX_BYTES);
    setTooBig(big.length ? `${big.map(f => f.name).join(', ')}: files over 30 MB can't be attached.` : '');
    const added = await Promise.all(all.filter(f => f.size <= MAX_BYTES).map(async f => ({ id: ++nextFile, name: f.name || 'pasted', data: new Uint8Array(await f.arrayBuffer()), preview: await preview(f) })));
    setFiles(x => [...x, ...added]);
  };
  const empty = !text.trim() && !files.length;
  const sending = useRef(false);
  const send = async () => {
    if (empty || (s.busy && !planWaits && files.length) || closed || sending.current) return;   // files wait for the turn to end; text is queued
    sending.current = true;
    try {
      if (await window.cp.chat.send(text, files.map(({ name, data }) => ({ name, data }))) === false) return;
      setText(''); setFiles([]); setTooBig('');
    } finally { sending.current = false; }
  };
  return (
    <div className={'thread' + (over ? ' dropping' : '')}
      onDragOver={e => { if (!e.dataTransfer.types.includes('Files')) return; e.preventDefault(); if (!closed) setOver(true); }}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }}
      onDrop={e => { if (!e.dataTransfer.types.includes('Files')) return; e.preventDefault(); setOver(false); void add(e.dataTransfer.files); }}>
      <div className="cbodywrap"><div className="cbody" ref={body} onScroll={onScroll}><div className="cin">
        {!c?.items.length && !quiet && <div className="cempty">Ask {s.agents.find(a => a.id === chosen)?.name ?? 'the agent'} about this project, or open an item under Work. It works in the project's folder with its own rules, and asks before it changes anything. The conversation is kept in the project, in <code>transcripts/conversations/</code>, and committed when it goes quiet, so everyone on the project can read it.</div>}
        {c && rows(c.items).map((it, i) => Array.isArray(it) ? <Tools key={'t' + it[0].id} calls={it} />
          : <Row key={i} it={it} go={go} plan={c.plan} onPage={onPage} answer={(id, o) => window.cp.chat.answer(id, o)} />)}
        {working(s) && c?.items.at(-1)?.t !== 'text' && <div className="cn working">Working…</div>}
        <div ref={end} />
      </div></div>
      {away_ && <button className="tolatest" onClick={() => { stick.current = true; end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }); }}>↓ Latest</button>}
      </div>
      {elsewhere && !away && <div className="cphone"><span>Another copy of Hemvist on this computer is running this conversation. It shows here as it goes; write to it there.</span></div>}
      {inClaude && <div className="cclaude"><span>This conversation lives in the Claude app. Carrying it on there keeps it one timeline; what you say there appears here the next time it is read.</span>
        <button className="primary" onClick={() => window.cp.chat.continueInClaude(c!.session!)}>Continue in the Claude app</button></div>}
      {away && <div className="cphone">
        <span>{s.phone.state === 'starting' ? 'Connecting to your phone…' : 'This conversation is on your phone.'}</span>
        <button className="primary" onClick={() => window.cp.chat.fromPhone()}>{s.phone.state === 'starting' ? 'Cancel' : 'Bring it back'}</button>
      </div>}
      {queued.length > 0 && <div className="cqueue">{queued.map((q, i) => <div key={i}>
        <b>Queued</b><span title={q}>{q}</span>
        <button title="Take it back" aria-label="Remove queued message" onClick={() => window.cp.chat.unqueue(i)}>✕</button>
      </div>)}</div>}
      {c?.plan && <ReadyToMerge key={c.id} plan={c.plan} busy={s.busy} />}
      <div className="cfoot"><div className="cin">
        {!!files.length && <div className="cfiles pending">{files.map(f => <span key={f.id} className="cfile">
          {f.preview && <img src={f.preview} alt="" />}<span className="n">{f.name}</span>
          <button title="Remove" aria-label={`Remove ${f.name}`} onClick={() => setFiles(x => x.filter(y => y.id !== f.id))}>✕</button></span>)}</div>}
        {tooBig && <div className="cn err">{tooBig}</div>}
        <textarea ref={box} value={text} rows={1} disabled={away || elsewhere || inClaude} placeholder={inClaude ? 'Continue this conversation in the Claude app' : away ? 'Bring the conversation back to write here' : elsewhere ? 'Running in another copy of Hemvist' : planWaits ? 'What should change in the plan? (Enter sends)' : s.busy ? 'The agent is working… (Enter queues your message)' : 'Message the agent (Enter sends, Shift-Enter for a new line)'}
          onPaste={e => { if (e.clipboardData.files.length) { e.preventDefault(); void add(e.clipboardData.files); } }}
          onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }} />
        <div className="cbar">
          <input ref={picker} type="file" multiple hidden onChange={e => { void add([...e.target.files!]); e.target.value = ''; }} />
          <button className="attach" title="Attach files (or drop or paste them)" aria-label="Attach files" disabled={closed} onClick={() => picker.current?.click()}>
            <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><path d="M13 7.5 8 12.5a3.2 3.2 0 0 1-4.5-4.5l5.3-5.3a2.1 2.1 0 0 1 3 3L6.6 10.9a1 1 0 0 1-1.5-1.5L10 4.5" /></svg>
          </button>
          <select value={chosen} disabled={!!c?.items.length} onChange={e => { setAgent(e.target.value); if (c && !c.items.length) window.cp.chat.newConversation(e.target.value); }}
            title={c?.items.length ? 'A conversation keeps its agent; start a new one to switch' : 'Which agent to talk to'}>
            {s.agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          {s.agents.find(a => a.id === chosen)?.protocol === 'claude' && <>
            <select value={c?.model ?? ''} disabled={s.busy} title="Which Claude model this conversation uses; a change applies from the next message" onChange={e => window.cp.chat.setModel(e.target.value, c?.effort ?? '')}>
              <option value="">Model: default</option><option value="opus">Opus</option><option value="sonnet">Sonnet</option><option value="haiku">Haiku</option>
              {c?.model && !['opus', 'sonnet', 'haiku'].includes(c.model) && <option value={c.model}>{c.model}</option>}
            </select>
            <select value={c?.effort ?? ''} disabled={s.busy} title="How much effort Claude puts in: lower is faster and cheaper, higher is more thorough" onChange={e => window.cp.chat.setModel(c?.model ?? '', e.target.value)}>
              <option value="">Effort: default</option>{['low', 'medium', 'high', 'xhigh', 'max'].map(x => <option key={x} value={x}>{x}</option>)}
            </select></>}
          <span className="spacer" />
          {s.busy && !planWaits ? <>{!empty && !files.length && <button onClick={send}>Queue</button>}<button onClick={() => window.cp.chat.stop()}>Stop</button></> : <button className="primary" disabled={empty} onClick={send}>Send</button>}
        </div>
      </div></div>
    </div>
  );
}

// The Conversations view: the conversations, the one you last wrote in first, beside the open one. Close (or Esc, or ⌘J) returns to where you were.
function ConversationsView({ go, close, focus }: { go: (href: string) => void; close: () => void; focus: number }) {
  const s = useChat();
  if (!s) return null;
  const c = s.conversation;
  const canPhone = !!c?.session && !s.busy && !s.elsewhere && s.phone.state === 'off' && s.agents.find(a => a.id === c.agent)?.protocol === 'claude';
  // Moving between conversations stops nothing: each one's agent carries on, and the app shuts idle ones down itself.
  const pick = (id: string) => { if (id !== c?.id) window.cp.chat.open(id); };
  const fresh = () => window.cp.chat.newConversation(c?.agent ?? '');
  return (
    <div className="convos">
      <div className="clist">
        <div className="clhead"><b>Conversations</b><button title="Start a new conversation" onClick={fresh}>New</button></div>
        <div className="clrows">
          {c && !s.list.some(x => x.id === c.id) && <div className="clrow sel"><span className="t">{c.title}</span><span className="m">not started</span></div>}
          {s.list.map(x => <div key={x.id} className={'clrow' + (x.id === c?.id ? ' sel' : '')} onClick={() => pick(x.id)} title={x.title}>
            <span className="t">{(x.state === 'working' || x.state === 'waiting') && <span className={'st ' + x.state} aria-hidden="true" />}{x.title}</span><span className="m">{s.agents.find(a => a.id === x.agent)?.name ?? x.agent} · {ago(x.updated)}{STATE[x.state]}</span>
          </div>)}
          {!s.list.length && !c && <div className="cempty">No conversations yet.</div>}
        </div>
      </div>
      <div className="cmain">
        <div className="chead">
          <span className="ctitle">{c?.title ?? 'New conversation'}</span>
          {canPhone && <button title="Carry on in the Claude app on your phone, with this conversation's memory" onClick={() => window.cp.chat.toPhone()}>Continue on phone</button>}
          <button title="Back to where you were (Esc)" onClick={close}>Close</button>
        </div>
        <Thread s={s} go={go} focus={focus} />
      </div>
    </div>
  );
}

// The ask box at the top of the overview: what you write starts a new conversation and opens it in the Conversations view.
export function AskBox({ ask }: { ask: (text: string, agent: string) => void }) {
  const s = useChat();
  const [text, setText] = useState('');
  const [agent, setAgent] = useState('');
  if (!s) return <div className="askbox" />;
  if (!s.agents.length) return <div className="askbox none">{NO_AGENT}</div>;
  const chosen = agent || s.conversation?.agent || s.agents[0].id;
  const name = s.agents.find(a => a.id === chosen)?.name ?? 'the agent';
  const go = () => { if (text.trim()) { ask(text.trim(), chosen); setText(''); } };
  return (
    <div className={'askbox' + (text ? ' writing' : '')}>
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round"><path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z" /></svg>
      <textarea value={text} rows={1} placeholder={`Ask ${name} about this project…`} onChange={e => setText(e.target.value)} aria-label="Ask the agent"
        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); go(); } }} />
      {text && <span className="hint">Enter sends, Shift-Enter for a new line</span>}
      {s.agents.length > 1 && <select value={chosen} onChange={e => setAgent(e.target.value)} title="Which agent to ask">
        {s.agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>}
      <button className="primary" disabled={!text.trim()} onClick={go}>Ask</button>
    </div>
  );
}

let root: ReturnType<typeof createRoot> | null = null;
export function renderConversations(el: Element, go: (href: string) => void, close: () => void, focus: number) {
  if (!root) root = createRoot(el);
  root.render(<ConversationsView go={go} close={close} focus={focus} />);
}
