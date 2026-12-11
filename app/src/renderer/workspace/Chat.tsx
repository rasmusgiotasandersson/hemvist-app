// Conversations with agents. The Conversations view covers the project window beside the sidebar: the conversations,
// newest first, in a narrow column, and the open one beside them. An item's page shows its own conversation in its right half
// (Overview.tsx). Both draw the same thread: your messages, the agent's reply as it streams, its tool calls folded to
// one line, its permission requests as buttons, and the commits the turn made. The agent runs in the main process
// (agents.ts); there is one conversation open at a time per project window (chat.ts).
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { ChatState, Item } from '../../main/chat';
import { Inline, Md } from './Overview';

// The chat's state, kept current from the main process.
export function useChat() {
  const [s, setS] = useState<ChatState | null>(null);
  useEffect(() => { window.cp.chat.state().then(x => setS(x as ChatState)); return window.cp.chat.onState(x => setS(x as ChatState)); }, []);
  return s;
}

// Whether the agent is in the middle of something. One that has stopped to wait for you (a plan's go-ahead or a
// permission) is not: leaving its conversation loses nothing, since the answer resumes it later (chat.ts, answer).
export const waitsForYou = (s: ChatState) => !!s.conversation?.items.some(i => (i.t === 'perm' || i.t === 'plan') && !i.answer);
export const working = (s: ChatState | null) => !!s?.busy && !waitsForYou(s);

const ICON = { running: '◌', done: '✓', failed: '✕' } as const;
// onPage: the thread sits beside its item's page, which holds the go-ahead, so the plan card only points to it.
function Row({ it, go, answer, plan, onPage }: { it: Item; go: (href: string) => void; answer: (id: string, o: string) => void; plan?: string; onPage?: boolean }) {
  switch (it.t) {
    case 'user': return <div className="cu">{it.text}</div>;
    case 'text': return <div className="ca"><Md text={it.text} go={go} />{it.open && <span className="caret" />}</div>;
    case 'tool': if (it.title === 'ExitPlanMode') return null;   // the plan card stands for it
      return <div className={'ct ' + it.status} title={it.title}><span className="ic">{ICON[it.status]}</span><span className="tt">{it.title}</span></div>;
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

const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
const NO_AGENT = 'No agent found on this computer. Hemvist runs the agents you already use, signed in with your own account: install Claude Code, Codex or Gemini CLI, sign in there, and reopen this window.';

// One conversation: its messages and the box to write in. Used in the Conversations view and on an item's page.
export function Thread({ s, go, onPage, focus }: { s: ChatState; go: (href: string) => void; onPage?: boolean; focus?: number }) {
  const [text, setText] = useState('');
  const [agent, setAgent] = useState('');
  const end = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null);
  const c = s.conversation;
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [c?.id, c?.items.length, c?.items.at(-1)]);
  useEffect(() => { if (focus) box.current?.focus(); }, [focus]);
  if (!s.agents.length) return <div className="thread"><div className="cempty">{NO_AGENT}</div></div>;
  const chosen = agent || c?.agent || s.agents[0]?.id || '';
  const away = s.phone.state !== 'off';
  const planWaits = !!c?.items.some(i => i.t === 'plan' && !i.answer);   // while a plan waits, what you write is feedback on it
  const send = () => { if (!text.trim() || (s.busy && !planWaits) || away) return; window.cp.chat.send(text); setText(''); };
  return (
    <div className="thread">
      <div className="cbody"><div className="cin">
        {!c?.items.length && <div className="cempty">Ask {s.agents.find(a => a.id === chosen)?.name ?? 'the agent'} about this project, or open an item under Work. It works in the project's folder with its own rules, and asks before it changes anything. The conversation is kept on this computer, outside the repo.</div>}
        {c?.items.map((it, i) => <Row key={i} it={it} go={go} plan={c.plan} onPage={onPage} answer={(id, o) => window.cp.chat.answer(id, o)} />)}
        {working(s) && c?.items.at(-1)?.t !== 'text' && <div className="cn working">Working…</div>}
        <div ref={end} />
      </div></div>
      {away && <div className="cphone">
        <span>{s.phone.state === 'starting' ? 'Connecting to your phone…' : 'This conversation is on your phone.'}</span>
        <button className="primary" onClick={() => window.cp.chat.fromPhone()}>{s.phone.state === 'starting' ? 'Cancel' : 'Bring it back'}</button>
      </div>}
      <div className="cfoot"><div className="cin">
        <textarea ref={box} value={text} rows={3} disabled={away} placeholder={away ? 'Bring the conversation back to write here' : planWaits ? 'What should change in the plan? (Enter sends)' : s.busy ? 'The agent is working…' : 'Message the agent (Enter sends, Shift-Enter for a new line)'}
          onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
        <div className="cbar">
          <select value={chosen} disabled={!!c?.items.length} onChange={e => { setAgent(e.target.value); if (c && !c.items.length) window.cp.chat.newConversation(e.target.value); }}
            title={c?.items.length ? 'A conversation keeps its agent; start a new one to switch' : 'Which agent to talk to'}>
            {s.agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <span className="spacer" />
          {s.busy && !planWaits ? <button onClick={() => window.cp.chat.stop()}>Stop</button> : <button className="primary" disabled={!text.trim()} onClick={send}>Send</button>}
        </div>
      </div></div>
    </div>
  );
}

// The Conversations view: the conversations, newest first, beside the open one. Close (or Esc, or ⌘J) returns to where you were.
function ConversationsView({ go, close, focus }: { go: (href: string) => void; close: () => void; focus: number }) {
  const s = useChat();
  if (!s) return null;
  const c = s.conversation;
  const canPhone = !!c?.session && !s.busy && s.phone.state === 'off' && s.agents.find(a => a.id === c.agent)?.protocol === 'claude';
  const pick = (id: string) => {
    if (id === c?.id) return;
    if (working(s) && !confirm('The agent is still working in this conversation. Stop it and open the other one?')) return;
    window.cp.chat.open(id);
  };
  const fresh = () => {
    if (working(s) && !confirm('The agent is still working in this conversation. Stop it and start a new one?')) return;
    window.cp.chat.newConversation(c?.agent ?? '');
  };
  return (
    <div className="convos">
      <div className="clist">
        <div className="clhead"><b>Conversations</b><button title="Start a new conversation" onClick={fresh}>New</button></div>
        <div className="clrows">
          {c && !s.list.some(x => x.id === c.id) && <div className="clrow sel"><span className="t">{c.title}</span><span className="m">not started</span></div>}
          {s.list.map(x => <div key={x.id} className={'clrow' + (x.id === c?.id ? ' sel' : '')} onClick={() => pick(x.id)} title={x.title}>
            <span className="t">{x.title}</span><span className="m">{s.agents.find(a => a.id === x.agent)?.name ?? x.agent} · {ago(x.updated)}{x.id === c?.id ? (working(s) ? ' · working' : s.busy ? ' · waiting for you' : '') : ''}</span>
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
export function AskBox({ ask, openChat }: { ask: (text: string, agent: string) => void; openChat: () => void }) {
  const s = useChat();
  const [text, setText] = useState('');
  const [agent, setAgent] = useState('');
  if (!s) return <div className="askbox" />;
  if (!s.agents.length) return <div className="askbox none">{NO_AGENT}</div>;
  const chosen = agent || s.conversation?.agent || s.agents[0].id;
  const name = s.agents.find(a => a.id === chosen)?.name ?? 'the agent';
  const go = () => { if (text.trim()) { ask(text.trim(), chosen); setText(''); } };
  return (
    <div className="askbox">
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round"><path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z" /></svg>
      <input value={text} placeholder={`Ask ${name} about this project…`} onChange={e => setText(e.target.value)} aria-label="Ask the agent"
        onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); go(); } }} />
      {s.agents.length > 1 && <select value={chosen} onChange={e => setAgent(e.target.value)} title="Which agent to ask">
        {s.agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>}
      {working(s) ? <button onClick={openChat} title="The agent is working in a conversation">Working… open it</button>
        : <button className="primary" disabled={!text.trim()} onClick={go}>Ask</button>}
    </div>
  );
}

let root: ReturnType<typeof createRoot> | null = null;
export function renderConversations(el: Element, go: (href: string) => void, close: () => void, focus: number) {
  if (!root) root = createRoot(el);
  root.render(<ConversationsView go={go} close={close} focus={focus} />);
}
