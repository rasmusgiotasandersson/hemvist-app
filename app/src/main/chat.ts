// Conversations with agents, one project at a time. Transcripts live in the app's data folder, outside the repo:
// what matters from a conversation is written into the project's own documents and DECISIONS.md, while the
// transcript itself is noise a teammate never needs (PROJECT.md, "Chat design"). One agent works in a project at a time.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { installedAgents, PLAN_OPTIONS, startAgent, type Agent, type AgentEvent, type AgentInfo, type Mode } from './agents';
import { PhoneSession, saidSince, sessionFile } from './phone';
import { planLink, planSlug, withoutPlanLink } from './planlink';
export { planLink, planSlug, withoutPlanLink };

export type Item =
  | { t: 'user'; text: string }
  | { t: 'text'; text: string; open?: boolean }
  | { t: 'tool'; id: string; title: string; status: 'running' | 'done' | 'failed' }
  | { t: 'perm'; id: string; title: string; detail: string; options: { id: string; label: string }[]; answer?: string }
  | { t: 'commit'; sha: string; subject: string }
  | { t: 'note'; text: string; error?: boolean }
  | { t: 'item'; text: string }
  | { t: 'plan'; id: string; text: string; options: { id: string; label: string }[]; answer?: string };   // a plan awaiting the go-ahead                     // the plan item a conversation was started from

// `plan` is the file the agent's plan for its item is kept in (plans/<item>.md), once it has written one.
export interface Conversation { id: string; agent: string; title: string; created: number; updated: number; session?: string; mode?: Mode; plan?: string; items: Item[] }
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

// A plan item's own plan lives in the repo at plans/<item>.md, linked from the item's line in PLAN.md, so the
// people on the project and any agent can read it. The app writes it each time the agent presents its plan.
// Adds the plan's link to the item's line in PLAN.md, after its other links. Leaves the file alone when the line
// cannot be found as written (an item spread over several lines, or edited meanwhile).
export function linkPlan(dir: string, item: string, file: string) {
  const p = path.join(dir, 'PLAN.md');
  if (!fs.existsSync(p)) return;
  const lines = fs.readFileSync(p, 'utf8').split('\n');
  const i = lines.findIndex(l => { const m = /^\s*(?:[-*+]|\d+[.)])\s+(.*)$/.exec(l); return !!m && withoutPlanLink(m[1].trim()) === withoutPlanLink(item); });
  if (i < 0 || planLink(lines[i])) return;
  lines[i] = lines[i].replace(/\s+$/, '') + (/\s→\s/.test(lines[i]) ? ' · ' : ' → ') + `[plan](${file})`;
  fs.writeFileSync(p, lines.join('\n'));
}

// The opening brief for a conversation started from a plan item: the agent reads what it needs, proposes, and waits.
// In plan mode its plan comes back through the plan tool and the app keeps it in the plan file; an agent without plan
// mode writes the file itself.
export const itemBrief = (item: string, file: string, exists: boolean, planMode: boolean) => `This conversation is about one item in PLAN.md:

${item}

Read what you need to understand it (the documents it links to first${exists ? `, and its current plan in ${file}` : ''}), then ${planMode
  ? `present your plan for it with your plan tool. The app saves it to ${file}, shows it on the item's page and links it from the item's line in PLAN.md`
  : `write your plan for it to ${file}, and link it from the item's line in PLAN.md as \`[plan](${file})\``}. Write it as a short document someone new to the project can follow: what the item is about, what you will change, how you will check it, and anything you need decided. Then wait: the person gives feedback, which you fold into the plan and present again, or the go-ahead. Change nothing else until you have it. Commit ${file} with the work, and when the item is done delete it in the same commit that removes the item from PLAN.md.`;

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
  // The conversation about a plan item: its latest one when it has one, so its plan and answers carry on, else a new
  // one. A new one gets a brief as its first message, not shown in the panel, and the agent answers with its plan,
  // which lands in the item's plan file; the person gives feedback or the go-ahead from there.
  startItem(item: string) {
    item = item.trim();
    if (!item || this.phone.state !== 'off') return;
    const file = planLink(item), key = withoutPlanLink(item);
    const had = this.store.list(this.dir).find(c => (file && c.plan === file) || c.items.some(i => i.t === 'item' && withoutPlanLink(i.text) === key));
    if (had) { if (had.id !== this.c?.id) this.open(had.id); return; }
    if (this.busy) this.closeAgent();
    this.newConversation('');
    const c = this.c;
    if (!c) return;
    c.items.push({ t: 'item', text: key });
    c.plan = file ?? this.freePlanFile(key);
    const planMode = this.agents.find(a => a.id === c.agent)?.protocol === 'claude';
    if (planMode) c.mode = 'plan';
    c.title = key.split(/\s+→\s+/)[0].replace(/\s*\([^()]*\)\.?$/, '').replace(/\s+/g, ' ').slice(0, 70);
    this.send(itemBrief(key, c.plan, fs.existsSync(path.join(this.dir, c.plan)), planMode), true);
  }
  // plans/<item>.md, or with a number added when another item's plan already has that name.
  private freePlanFile(item: string) {
    const slug = planSlug(item);
    for (let n = 1; ; n++) {
      const f = `plans/${slug}${n > 1 ? '-' + n : ''}.md`;
      if (!fs.existsSync(path.join(this.dir, f))) return f;
    }
  }
  // Keeps the item's plan file in step with the plan the agent presents, and links it from the item's line.
  private writePlan(c: Conversation, text: string) {
    const item = c.items.find(i => i.t === 'item') as Extract<Item, { t: 'item' }> | undefined;
    if (!item || !c.plan || !text.trim()) return;
    const p = path.join(this.dir, c.plan);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, text.trim() + '\n');
    linkPlan(this.dir, item.text, c.plan);
  }
  send(text: string, hidden = false) {
    text = text.trim();
    if (!text || this.phone.state !== 'off') return;
    // Writing while a plan waits for its answer is feedback on it: the agent gets it and presents the plan again.
    const waiting = this.c?.items.find(i => i.t === 'plan' && !i.answer) as Extract<Item, { t: 'plan' }> | undefined;
    if (this.busy && waiting && this.c) {
      this.c.items.push({ t: 'user', text });
      waiting.answer = 'Feedback';
      this.agent?.answer(waiting.id, 'keep', text);
      return this.changed(true);
    }
    if (this.busy) return;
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
    // A plan left waiting when the app last closed has no agent to answer: the go-ahead becomes a message to a resumed one.
    if (!this.agent && p.t === 'plan' && option !== 'keep') { this.changed(true); return this.send(`Go ahead with the plan${this.c?.plan ? ` in ${this.c.plan}` : ''}.`); }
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
      case 'plan': c.items.push({ t: 'plan', id: e.id, text: e.plan, options: PLAN_OPTIONS }); this.writePlan(c, e.plan); break;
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
