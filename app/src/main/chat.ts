// Conversations with agents, one project at a time. Transcripts live in the app's data folder, outside the repo:
// what matters from a conversation is written into the project's own documents and DECISIONS.md, while the
// transcript itself is noise a teammate never needs (PROJECT.md, "Chat design"). One agent works in a project at a time.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { installedAgents, startAgent, type Agent, type AgentEvent, type AgentInfo } from './agents';

export type Item =
  | { t: 'user'; text: string }
  | { t: 'text'; text: string; open?: boolean }
  | { t: 'tool'; id: string; title: string; status: 'running' | 'done' | 'failed' }
  | { t: 'perm'; id: string; title: string; detail: string; options: { id: string; label: string }[]; answer?: string }
  | { t: 'commit'; sha: string; subject: string }
  | { t: 'note'; text: string; error?: boolean };

export interface Conversation { id: string; agent: string; title: string; created: number; updated: number; session?: string; items: Item[] }
export interface ChatState { agents: AgentInfo[]; conversation: Conversation | null; list: { id: string; title: string; agent: string; updated: number }[]; busy: boolean }

const head = (dir: string) => { try { return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: dir, stdio: 'pipe' }).toString().trim(); } catch { return null; } };
const commitsSince = (dir: string, from: string) => {
  try {
    return execFileSync('git', ['log', '--format=%h%x1f%s', `${from}..HEAD`], { cwd: dir, stdio: 'pipe' }).toString()
      .split('\n').filter(Boolean).map(l => { const [sha, subject] = l.split('\x1f'); return { sha, subject }; }).reverse();
  } catch { return []; }
};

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
  constructor(private dir: string, private store: Store, private push: (s: ChatState) => void) {
    this.c = store.list(dir)[0] ?? null;
  }
  state(): ChatState {
    return { agents: this.agents, conversation: this.c, busy: this.busy,
      list: this.store.list(this.dir).map(c => ({ id: c.id, title: c.title, agent: c.agent, updated: c.updated })) };
  }
  private changed(now = false) {
    if (this.c) { this.c.updated = Date.now(); this.store.save(this.dir, this.c); }
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.timer = null; this.push(this.state()); }, now ? 0 : 40);
  }
  private closeAgent() { this.agent?.close(); this.agent = null; this.busy = false; }
  newConversation(agent: string) {
    this.closeAgent();
    const info = this.agents.find(a => a.id === agent) ?? this.agents[0];
    this.c = info ? { id: crypto.randomUUID(), agent: info.id, title: 'New conversation', created: Date.now(), updated: Date.now(), items: [] } : null;
    this.changed(true);
  }
  open(id: string) {
    if (this.c?.id === id) return;
    this.closeAgent();
    this.c = this.store.list(this.dir).find(c => c.id === id) ?? this.c;
    this.push(this.state());
  }
  send(text: string) {
    text = text.trim();
    if (!text || this.busy) return;
    if (!this.c) this.newConversation(this.agents[0]?.id ?? '');
    const c = this.c;
    if (!c) return;
    const info = this.agents.find(a => a.id === c.agent);
    if (!info) { c.items.push({ t: 'note', text: `${c.agent} is not installed on this computer.`, error: true }); return this.changed(true); }
    if (!c.items.some(i => i.t === 'user')) c.title = text.replace(/\s+/g, ' ').slice(0, 70);
    c.items.push({ t: 'user', text });
    this.busy = true;
    this.before = head(this.dir);
    if (!this.agent) { const a: Agent = startAgent(info, this.dir, e => { if (this.agent === a) this.on(e); }, c.session); this.agent = a; }
    this.agent.send(text);
    this.changed(true);
  }
  stop() { if (this.busy) this.agent?.stop(); }
  answer(id: string, option: string) {
    const p = this.c?.items.find(i => i.t === 'perm' && i.id === id) as Extract<Item, { t: 'perm' }> | undefined;
    if (!p || p.answer) return;
    p.answer = p.options.find(o => o.id === option)?.label ?? option;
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
  close() { this.closeAgent(); }
}
