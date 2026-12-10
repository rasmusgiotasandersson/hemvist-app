// Conversations with agents, one project at a time. Transcripts live in the app's data folder, outside the repo:
// what matters from a conversation is written into the project's own documents and DECISIONS.md, while the
// transcript itself is noise a teammate never needs (PROJECT.md, "Chat design"). One agent works in a project at a time.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { installedAgents, PLAN_OPTIONS, startAgent, type Agent, type AgentEvent, type AgentInfo, type Mode } from './agents';
import { PhoneSession, saidSince, sessionFile } from './phone';

export type Item =
  | { t: 'user'; text: string }
  | { t: 'text'; text: string; open?: boolean }
  | { t: 'tool'; id: string; title: string; status: 'running' | 'done' | 'failed' }
  | { t: 'perm'; id: string; title: string; detail: string; options: { id: string; label: string }[]; answer?: string }
  | { t: 'commit'; sha: string; subject: string }
  | { t: 'note'; text: string; error?: boolean }
  | { t: 'item'; text: string }
  | { t: 'plan'; id: string; text: string; options: { id: string; label: string }[]; answer?: string };   // a plan awaiting the go-ahead                     // the plan item a conversation was started from

export interface Conversation { id: string; agent: string; title: string; created: number; updated: number; session?: string; mode?: Mode; items: Item[] }
// The conversation's place while it is handed to the phone: starting, live there (with its address), or not.
export type Phone = { state: 'off' } | { state: 'starting' } | { state: 'live'; url: string };
export interface ChatState { agents: AgentInfo[]; conversation: Conversation | null; list: { id: string; title: string; agent: string; updated: number }[]; busy: boolean; phone: Phone }

const head = (dir: string) => { try { return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: dir, stdio: 'pipe' }).toString().trim(); } catch { return null; } };
const commitsSince = (dir: string, from: string) => {
  try {
    return execFileSync('git', ['log', '--format=%h%x1f%s', `${from}..HEAD`], { cwd: dir, stdio: 'pipe' }).toString()
      .split('\n').filter(Boolean).map(l => { const [sha, subject] = l.split('\x1f'); return { sha, subject }; }).reverse();
  } catch { return []; }
};

// The opening brief for a conversation started from a plan item: the agent reads what it needs, proposes, and waits.
export const itemBrief = (item: string) => `This conversation is about one item in PLAN.md:

${item}

Read what you need to understand it (the documents it links to first), then reply with your plan for it: a few short points, what you will change and how you will check it, and anything you need decided. Ask for feedback or a go-ahead, and change nothing until you have it. When the work is done, update PLAN.md in the same commit.`;

export class Store {
  constructor(private root: string) {}
  folder(dir: string) { return path.join(this.root, crypto.createHash('sha1').update(dir).digest('hex').slice(0, 16)); }
  list(dir: string): Conversation[] {
    const f = this.folder(dir);
    if (!fs.existsSync(f)) return [];
    return fs.readdirSync(f).filter(n => n.endsWith('.json')).flatMap(n => {
      try { return [JSON.parse(fs.readFileSync(path.join(f, n), 'utf8')) as Conversation]; } catch { return []; }
    }).sort((a, b) => b.updated - a.updated);
  }
  save(dir: string, c: Conversation) {
    fs.mkdirSync(this.folder(dir), { recursive: true });
    fs.writeFileSync(path.join(this.folder(dir), c.id + '.json'), JSON.stringify(c));
  }
}

// The chat for one project window: its conversation, its running agent, and what the panel is sent.
export class Chat {
  private c: Conversation | null = null;
  private agent: Agent | null = null;
  private busy = false;
  private before: string | null = null;            // HEAD when the turn started, to show the commits it made
  private timer: NodeJS.Timeout | null = null;
  private agents = installedAgents();
  private phone: Phone = { state: 'off' };
  private phoneSession: PhoneSession | null = null;
  private phoneSince = 0;
  constructor(private dir: string, private store: Store, private push: (s: ChatState) => void, private project = path.basename(dir)) {
    this.c = store.list(dir)[0] ?? null;
  }
  state(): ChatState {
    return { agents: this.agents, conversation: this.c, busy: this.busy, phone: this.phone,
      list: this.store.list(this.dir).map(c => ({ id: c.id, title: c.title, agent: c.agent, updated: c.updated })) };
  }
  private changed(now = false) {
    if (this.c) { this.c.updated = Date.now(); this.store.save(this.dir, this.c); }
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.timer = null; this.push(this.state()); }, now ? 0 : 40);
  }
  private closeAgent() { this.agent?.close(); this.agent = null; this.busy = false; }
  // A fresh conversation, with the agent asked for, else the one the current conversation uses. An empty current
  // conversation is reused rather than left behind.
  newConversation(agent: string) {
    this.fromPhone();
    const info = this.agents.find(a => a.id === agent) ?? this.agents.find(a => a.id === this.c?.agent) ?? this.agents[0];
    if (this.c && !this.c.items.length && info && this.c.agent === info.id) return this.changed(true);
    this.closeAgent();
    this.c = info ? { id: crypto.randomUUID(), agent: info.id, title: 'New conversation', created: Date.now(), updated: Date.now(), items: [] } : null;
    this.changed(true);
  }
  open(id: string) {
    if (this.c?.id === id) return;
    this.fromPhone();
    this.closeAgent();
    this.c = this.store.list(this.dir).find(c => c.id === id) ?? this.c;
    this.push(this.state());
  }
  // Starts a conversation of its own about a plan item. The agent gets a brief as its first message, not shown in
  // the panel, and answers with its plan for the item; the person gives feedback or the go-ahead from there.
  // An item that already has a conversation reopens its latest one, so its plan and answers carry on.
  startItem(item: string) {
    item = item.trim();
    if (!item || this.phone.state !== 'off') return;
    const had = this.store.list(this.dir).find(c => c.items.some(i => i.t === 'item' && i.text === item));
    if (had) return this.open(had.id);
    if (this.busy) this.closeAgent();
    this.newConversation('');
    const c = this.c;
    if (!c) return;
    c.items.push({ t: 'item', text: item });
    c.mode = 'plan';
    c.title = item.replace(/\s*\([^()]*\)\.?$/, '').replace(/\s+/g, ' ').slice(0, 70);
    this.send(itemBrief(item), true);
  }
  send(text: string, hidden = false) {
    text = text.trim();
    if (!text || this.busy || this.phone.state !== 'off') return;
    if (!this.c) this.newConversation(this.agents[0]?.id ?? '');
    const c = this.c;
    if (!c) return;
    const info = this.agents.find(a => a.id === c.agent);
    if (!info) { c.items.push({ t: 'note', text: `${c.agent} is not installed on this computer.`, error: true }); return this.changed(true); }
    if (!c.items.some(i => i.t === 'user' || i.t === 'item')) c.title = text.replace(/\s+/g, ' ').slice(0, 70);
    if (!hidden) c.items.push({ t: 'user', text });
    this.busy = true;
    this.before = head(this.dir);
    if (!this.agent) { const a: Agent = startAgent(info, this.dir, e => { if (this.agent === a) this.on(e); }, c.session, c.mode); this.agent = a; }
    this.agent.send(text);
    this.changed(true);
  }
  stop() { if (this.busy) this.agent?.stop(); }
  answer(id: string, option: string) {
    const p = this.c?.items.find(i => (i.t === 'perm' || i.t === 'plan') && i.id === id) as Extract<Item, { t: 'perm' | 'plan' }> | undefined;
    if (!p || p.answer) return;
    p.answer = p.options.find(o => o.id === option)?.label ?? option;
    if (p.t === 'plan' && option !== 'keep' && this.c) this.c.mode = 'default';   // a resumed agent no longer plans
    this.agent?.answer(id, option);
    this.changed(true);
  }
  private on(e: AgentEvent) {
    const c = this.c;
    if (!c) return;
    const last = c.items[c.items.length - 1];
    switch (e.kind) {
      case 'text':
        if (last?.t === 'text' && last.open) last.text += e.text; else c.items.push({ t: 'text', text: e.text, open: true });
        break;
      case 'text-end': if (last?.t === 'text') delete last.open; break;
      case 'tool': {
        const have = c.items.find(i => i.t === 'tool' && i.id === e.id) as Extract<Item, { t: 'tool' }> | undefined;
        if (have) { have.status = e.status; if (e.title) have.title = e.title; }
        else c.items.push({ t: 'tool', id: e.id, title: e.title || 'Tool', status: e.status });
        break;
      }
      case 'permission': c.items.push({ t: 'perm', id: e.id, title: e.title, detail: e.detail, options: e.options }); break;
      case 'plan': c.items.push({ t: 'plan', id: e.id, text: e.plan, options: PLAN_OPTIONS }); break;
      case 'session': c.session = e.id; break;
      case 'error':
        c.items.push({ t: 'note', text: e.message, error: true });
        this.closeAgent();
        break;
      case 'done':
        for (const i of c.items) if (i.t === 'text') delete i.open;
        if (e.stop === 'cancelled') c.items.push({ t: 'note', text: 'Stopped.' });
        if (this.before) for (const k of commitsSince(this.dir, this.before)) c.items.push({ t: 'commit', ...k });
        this.busy = false;
        break;
    }
    this.changed(e.kind !== 'text');
  }
  // Hands the conversation to the phone: the panel's own agent stops, so only one program works in the session.
  toPhone() {
    const c = this.c;
    if (!c?.session || this.busy || this.phone.state !== 'off' || this.agents.find(a => a.id === c.agent)?.protocol !== 'claude') return;
    this.closeAgent();
    this.phone = { state: 'starting' };
    this.phoneSince = Date.now();
    const name = `${this.project} · ${c.title}`.replace(/\s+/g, ' ').slice(0, 60);
    const ps = new PhoneSession(this.dir, c.session, name, e => {
      if (this.phoneSession !== ps) return;
      if (e.kind === 'live') {
        this.phone = { state: 'live', url: e.url };
        c.items.push({ t: 'note', text: `On your phone: open "${name}" under Code in the Claude app. The laptop has to stay awake with this window open. Bring it back here when you're done.` });
      } else if (e.kind === 'failed') {
        this.phoneSession = null; this.phone = { state: 'off' };
        c.items.push({ t: 'note', text: e.message, error: true });
      } else this.fromPhone(true);
      this.changed(true);
    }, this.agents.find(a => a.id === 'claude')?.command[0]);
    this.phoneSession = ps;
    this.changed(true);
  }
  // Takes the conversation back: what was said on the phone is shown here, and the next message carries on from it.
  fromPhone(ended = false) {
    if (this.phone.state === 'off') return;
    const ps = this.phoneSession;
    this.phoneSession = null;
    const wasLive = this.phone.state === 'live';
    this.phone = { state: 'off' };
    ps?.close();
    const c = this.c;
    if (!c) return;
    const file = c.session ? sessionFile(c.session) : null;
    const said = file ? saidSince(file, this.phoneSince) : [];
    if (said.length) c.items.push({ t: 'note', text: 'From the phone:' });
    for (const x of said) c.items.push(x.who === 'user' ? { t: 'user', text: x.text } : { t: 'text', text: x.text });
    if (wasLive) c.items.push({ t: 'note', text: ended ? 'The phone session ended; the conversation is back here.' : 'Back on the laptop.' });
    this.changed(true);
  }
  close() { this.fromPhone(); this.closeAgent(); }
}
