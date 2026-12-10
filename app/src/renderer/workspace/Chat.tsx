// The chat panel, on the right of a project window and kept while you move between views and files. It shows one
// conversation with an agent: your messages, the agent's reply as it streams, its tool calls folded to one line, its
// permission requests as buttons, and the commits the turn made. The agent runs in the main process (agents.ts).
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { ChatState, Item } from '../../main/chat';
import { Inline } from './Overview';

// The agent's markdown, as elements and never as HTML: paragraphs, headings, lists, code blocks, and inline links, code and bold.
function Md({ text, go }: { text: string; go: (href: string) => void }) {
  const blocks: React.ReactNode[] = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length;) {
    const l = lines[i];
    if (/^```/.test(l)) {
      const body: string[] = [];
      for (i++; i < lines.length && !/^```/.test(lines[i]); i++) body.push(lines[i]);
      i++;
      blocks.push(<pre key={blocks.length}>{body.join('\n')}</pre>);
    } else if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) {
      const items: string[] = [], ordered = /^\s*\d/.test(l);
      for (; i < lines.length && /^\s*([-*+]|\d+[.)])\s+/.test(lines[i]); i++) items.push(lines[i].replace(/^\s*([-*+]|\d+[.)])\s+/, ''));
      const L = ordered ? 'ol' : 'ul';
      blocks.push(<L key={blocks.length}>{items.map((t, k) => <li key={k}><Inline text={t} go={go} /></li>)}</L>);
    } else if (/^#{1,6}\s/.test(l)) {
      blocks.push(<h4 key={blocks.length}><Inline text={l.replace(/^#+\s*/, '')} go={go} /></h4>); i++;
    } else if (!l.trim()) i++;
    else {
      const para: string[] = [];
      for (; i < lines.length && lines[i].trim() && !/^(```|#{1,6}\s|\s*([-*+]|\d+[.)])\s+)/.test(lines[i]); i++) para.push(lines[i]);
      blocks.push(<p key={blocks.length}>{para.map((t, k) => <span key={k}>{k > 0 && <br />}<Inline text={t} go={go} /></span>)}</p>);
    }
  }
  return <>{blocks}</>;
}

const ICON = { running: '◌', done: '✓', failed: '✕' } as const;
function Row({ it, go, answer }: { it: Item; go: (href: string) => void; answer: (id: string, o: string) => void }) {
  switch (it.t) {
    case 'user': return <div className="cu">{it.text}</div>;
    case 'text': return <div className="ca"><Md text={it.text} go={go} />{it.open && <span className="caret" />}</div>;
    case 'tool': return <div className={'ct ' + it.status} title={it.title}><span className="ic">{ICON[it.status]}</span><span className="tt">{it.title}</span></div>;
    case 'perm': return (
      <div className="cp">
        <div className="pt">Allow <b>{it.title}</b>?</div>
        {it.detail && <div className="pd">{it.detail}</div>}
        {it.answer ? <div className="pa">{it.answer}</div>
          : <div className="pb">{it.options.map(o => <button key={o.id} className={o.id === 'allow' || /allow/i.test(o.label) && !/always/i.test(o.label) ? 'primary' : ''} onClick={() => answer(it.id, o.id)}>{o.label}</button>)}</div>}
      </div>);
    case 'plan': return (
      <div className="cplan">
        <div className="lbl">The agent's plan</div>
        <div className="ca"><Md text={it.text} go={go} /></div>
        {it.answer ? <div className="pa">{it.answer}</div>
          : <><div className="pb">{it.options.map(o => <button key={o.id} className={o.id === 'go' ? 'primary' : ''} onClick={() => answer(it.id, o.id)}>{o.label}</button>)}</div>
            <div className="pd">Go ahead lets it make the changes without asking for each edit. To change the plan, choose Keep planning and write what you'd like different.</div></>}
      </div>);
    case 'commit': return <div className="cc"><span className="ic">⎇</span><code>{it.sha}</code> {it.subject}</div>;
    case 'note': return <div className={'cn' + (it.error ? ' err' : '')}>{it.text}</div>;
    case 'item': return <div className="citem"><span className="lbl">From the plan</span><Inline text={it.text.split(/\s+→\s+/)[0]} go={go} /></div>;
  }
}

const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };

function ChatPanel({ go }: { go: (href: string) => void }) {
  const [s, setS] = useState<ChatState | null>(null);
  const [text, setText] = useState('');
  const [agent, setAgent] = useState('');
  const end = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { window.cp.chat.state().then(setS); return window.cp.chat.onState(x => setS(x as ChatState)); }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [s?.conversation?.items.length, s?.conversation?.items.at(-1)]);
  if (!s) return null;
  const c = s.conversation, chosen = agent || c?.agent || s.agents[0]?.id || '';
  const away = s.phone.state !== 'off';
  const canPhone = !!c?.session && !s.busy && !away && s.agents.find(a => a.id === c.agent)?.protocol === 'claude';
  const send = () => { if (!text.trim() || s.busy || away) return; window.cp.chat.send(text); setText(''); };
  if (!s.agents.length) return (
    <div className="chat"><div className="chead"><b>Chat</b></div>
      <div className="cempty">No agent found on this computer. Hemvist runs the agents you already use, signed in with your own account: install Claude Code, Codex or Gemini CLI, sign in there, and reopen this window.</div></div>);
  return (
    <div className="chat">
      <div className="chead">
        <select value={c?.id ?? ''} onChange={e => window.cp.chat.open(e.target.value)} title="Earlier conversations in this project">
          {!c && <option value="">New conversation</option>}
          {s.list.map(x => <option key={x.id} value={x.id}>{x.title} · {ago(x.updated)}</option>)}
        </select>
        {canPhone && <button title="Carry on in the Claude app on your phone, with this conversation's memory" onClick={() => window.cp.chat.toPhone()}>Continue on phone</button>}
        <button title="Start a new conversation" onClick={() => window.cp.chat.newConversation(chosen)}>New</button>
      </div>
      <div className="cbody">
        {!c?.items.length && <div className="cempty">Ask {s.agents.find(a => a.id === chosen)?.name ?? 'the agent'} about this project, or start from an item in the plan. It works in the project's folder with its own rules, and asks before it changes anything. The conversation is kept on this computer, outside the repo.</div>}
        {c?.items.map((it, i) => <Row key={i} it={it} go={go} answer={(id, o) => window.cp.chat.answer(id, o)} />)}
        {s.busy && !c?.items.some(i => (i.t === 'perm' || i.t === 'plan') && !i.answer) && c?.items.at(-1)?.t !== 'text' && <div className="cn working">Working…</div>}
        <div ref={end} />
      </div>
      {away && <div className="cphone">
        <span>{s.phone.state === 'starting' ? 'Connecting to your phone…' : 'This conversation is on your phone.'}</span>
        <button className="primary" onClick={() => window.cp.chat.fromPhone()}>{s.phone.state === 'starting' ? 'Cancel' : 'Bring it back'}</button>
      </div>}
      <div className="cfoot">
        <textarea ref={box} value={text} rows={3} disabled={away} placeholder={away ? 'Bring the conversation back to write here' : s.busy ? 'The agent is working…' : 'Message the agent (Enter sends, Shift-Enter for a new line)'}
          onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
        <div className="cbar">
          <select value={chosen} disabled={!!c?.items.length} onChange={e => { setAgent(e.target.value); if (c && !c.items.length) window.cp.chat.newConversation(e.target.value); }}
            title={c?.items.length ? 'A conversation keeps its agent; start a new one to switch' : 'Which agent to talk to'}>
            {s.agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <span className="spacer" />
          {s.busy ? <button onClick={() => window.cp.chat.stop()}>Stop</button> : <button className="primary" disabled={!text.trim()} onClick={send}>Send</button>}
        </div>
      </div>
    </div>
  );
}

let root: ReturnType<typeof createRoot> | null = null;
export function renderChat(el: Element, go: (href: string) => void) {
  if (!root) root = createRoot(el);
  root.render(<ChatPanel go={go} />);
}
