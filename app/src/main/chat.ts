// Conversations with agents, per project, as many running at once as the person likes. Each one's working state lives
// in the app's data folder; its transcript, as markdown, lives in the project's transcripts/conversations/ (transcript.ts),
// git-ignored unless the person's settings commit it. What matters from a conversation is still written into the
// project's own documents and DECISIONS.md (PROJECT.md, "Chat design" and "Transcripts are plain text in the project").
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { installedAgents, PLAN_OPTIONS, startAgent, type Agent, type AgentEvent, type AgentInfo, type Mode } from './agents';
import { PhoneSession, saidSince, sessionFile } from './phone';
import { alike, itemKey, planLink, planSlug, withoutPlanLink } from './planlink';
import { FINISHED_LOG, finishedFromLog, parsePlan } from './plan';
import { commitsTranscripts, readSettings } from './person';
import { commitTranscript, excludeTranscripts, hasContent, transcriptName, writeTranscript } from './transcript';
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
// `transcript` is the conversation's markdown in the project, named once and kept.
export interface Conversation { id: string; agent: string; title: string; created: number; updated: number; session?: string; mode?: Mode; plan?: string; transcript?: string; items: Item[] }
// The conversation's place while it is handed to the phone: starting, live there (with its address), or not.
export type Phone = { state: 'off' } | { state: 'starting' } | { state: 'live'; url: string };
// busy: the conversation on screen has a turn in progress. Each listed conversation says whether its agent is working,
// waiting for you (a plan's go-ahead or a permission), or idle.
export interface ChatState { agents: AgentInfo[]; conversation: Conversation | null; list: { id: string; title: string; agent: string; updated: number; state: 'working' | 'waiting' | 'idle'; plan?: string }[]; busy: boolean; phone: Phone }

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
  : `write your plan for it to ${file}, and link it from the item's line in PLAN.md as \`[plan](${file})\``}. Write it as a short document someone new to the project can follow: what the item is about, what you will change, how you will check it, and anything you need decided. Then wait: the person gives feedback, which you fold into the plan and present again, or the go-ahead. Change nothing else until you have it. Then, before anything else, claim the item as the kit's rules say: move it to Now in PLAN.md and commit that with ${file}, on its own. Commit ${file} with the work, and when the item is done delete it in the same commit that removes the item from PLAN.md.`;

// Whether an item stands in Now with its plan file written: claimed, in the kit's sense. Who claimed it is for the
// caller to say: an item no conversation here owns was claimed outside the app.
export function claimedElsewhere(dir: string, item: string) {
  const file = planLink(item);
  if (!file || !fs.existsSync(path.join(dir, file))) return false;
  try { return parsePlan(fs.readFileSync(path.join(dir, 'PLAN.md'), 'utf8')).find(x => x.name === 'Now')!.items.some(x => itemKey(x) === itemKey(item) || planLink(x) === file); }
  catch { return false; }
}

// The first item in Now whose plan file was added by commits since `from` and that no conversation owns: what an
// agent claimed during its turn.
export function claimIn(dir: string, from: string, owned: Set<string>) {
  let added: string[], text: string;
  try {
    added = execFileSync('git', ['diff', '--name-only', '--diff-filter=A', from, 'HEAD', '--', 'plans/'], { cwd: dir, stdio: 'pipe' }).toString().split('\n').filter(Boolean);
    text = fs.readFileSync(path.join(dir, 'PLAN.md'), 'utf8');
  } catch { return null; }
  const now = parsePlan(text).find(x => x.name === 'Now')?.items ?? [];
  for (const item of now) {
    const file = planLink(item);
    if (file && added.includes(file) && !owned.has(file)) return { item, file };
  }
  return null;
}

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

// A conversation's agent while it runs: started when a message is sent, kept while it works or waits on a permission
// prompt, and shut down by the app once it has sat idle (its turn done, or a plan waiting for the go-ahead) for a
// while. The conversation's memory is its saved session, so the next message resumes it; nobody has to close anything.
interface Run { agent: Agent; busy: boolean; before: string | null; idle: NodeJS.Timeout | null }

// The chat for one project window: its conversations, any number of them running at once, the one on screen, and
// what the page is sent.
export class Chat {
  private c: Conversation | null = null;            // the conversation on screen
  private live = new Map<string, Conversation>();   // conversations with a running agent or on the phone, held here so their agent's events land in one copy
  private runs = new Map<string, Run>();
  private timer: NodeJS.Timeout | null = null;
  private agents = installedAgents();
  private phone: Phone = { state: 'off' };
  private phoneId: string | null = null;            // the conversation handed to the phone
  private phoneSession: PhoneSession | null = null;
  private phoneSince = 0;
  constructor(private dir: string, private store: Store, private push: (s: ChatState) => void, private project = path.basename(dir),
              private start: typeof startAgent = startAgent, private idleMs = 10 * 60_000) {
    this.c = store.list(dir)[0] ?? null;
    // Transcripts: kept out of git unless the person's settings commit them, and written for conversations that
    // have none yet (from before transcripts, or written while the project was closed).
    try { excludeTranscripts(dir, !commitsTranscripts(dir)); } catch { /* the person's file is unreadable: leave git's ignore list alone */ }
    const taken = new Set<string>();
    for (const c of store.list(dir)) if (!c.transcript && hasContent(c)) { c.transcript = transcriptName(dir, c, taken); taken.add(c.transcript); store.save(dir, c); this.record(c); }
    fs.watchFile(this.planFile, { interval: 1500, persistent: false }, this.onPlan);
    this.reconcile();
  }
  private get planFile() { return path.join(this.dir, 'PLAN.md'); }
  private onPlan = () => { const a = this.adoptClaims(), b = this.reconcile(); if (a || b) this.push(this.state()); };
  // Work asked for in a conversation goes on the plan before it starts (the kit's rule): the agent adds it to Now
  // with its plan file and commits that as the claim. A conversation whose own commits claim an item, and that has
  // none yet, becomes that item's conversation, so its card opens it and isn't taken for work outside the app.
  // Returns whether anything changed.
  private adoptClaims() {
    let changed = false;
    for (const [id, r] of this.runs) {
      const c = this.live.get(id);
      if (!c || c.plan || !r.before) continue;
      const claim = claimIn(this.dir, r.before, new Set(this.store.list(this.dir).map(x => x.plan).filter(Boolean) as string[]));
      if (!claim) continue;
      c.plan = claim.file;
      c.items.push({ t: 'item', text: withoutPlanLink(claim.item) });
      c.updated = Date.now(); this.store.save(this.dir, c); this.record(c); changed = true;
    }
    return changed;
  }
  // Work on an item can happen outside the app: in the Claude app, a terminal, by hand. PLAN.md is where it shows,
  // so each change to it is checked against the conversations started from its items. An item reworded (the same
  // plan file, or mostly the same words) keeps its conversation, under the new wording. An item that left the board
  // while its plan waited for the go-ahead no longer waits: its agent, if still running, is shut down, and the
  // conversation says whether the item was done or dropped, and in which commit. Returns whether anything changed.
  reconcile() {
    let text: string;
    try { text = fs.readFileSync(this.planFile, 'utf8'); } catch { return false; }
    const board = parsePlan(text).flatMap(x => x.items);
    let changed = false, finished: ReturnType<typeof finishedFromLog> | null = null;
    for (const stored of this.store.list(this.dir)) {
      const c = this.live.get(stored.id) ?? (this.c?.id === stored.id ? this.c : stored);
      const item = c.items.find(i => i.t === 'item') as Extract<Item, { t: 'item' }> | undefined;
      if (!item || board.some(x => itemKey(x) === itemKey(item.text))) continue;
      const now = board.find(x => !!c.plan && planLink(x) === c.plan) ?? board.find(x => alike(x, item.text));
      if (now) { item.text = withoutPlanLink(now); this.store.save(this.dir, c); changed = true; continue; }
      const waiting = c.items.find(i => i.t === 'plan' && !i.answer) as Extract<Item, { t: 'plan' }> | undefined;
      if (!waiting) continue;               // nothing waits on it: what the conversation says stays as it was
      if (this.runs.has(c.id)) this.closeRun(c.id);
      waiting.answer = 'No longer on the board';
      finished ??= (() => { try { return finishedFromLog(execFileSync('git', FINISHED_LOG, { cwd: this.dir, stdio: 'pipe', maxBuffer: 64 << 20 }).toString(), board); } catch { return []; } })();
      const f = finished.find(x => alike(x.text, item.text));
      c.items.push({ t: 'note', text: f
        ? `This item was ${f.how === 'done' ? 'done' : 'dropped'} outside this conversation (${f.sha} ${f.subject}), so its plan no longer waits for your go-ahead.`
        : 'This item is no longer in PLAN.md, so its plan no longer waits for your go-ahead.' });
      c.updated = Date.now(); this.store.save(this.dir, c); this.record(c); changed = true;
    }
    return changed;
  }
  private get(id: string) { return this.live.get(id) ?? this.store.list(this.dir).find(c => c.id === id) ?? null; }
  // Waiting for you: a plan's go-ahead, which resumes a shut-down agent, or a permission its running agent asks for.
  // A permission left from an agent that is gone waits for no one.
  private stateOf(c: Conversation): 'working' | 'waiting' | 'idle' {
    const live = this.live.get(c.id) ?? c, run = this.runs.get(c.id);
    const waits = live.items.some(i => !(i.t === 'plan' || i.t === 'perm') ? false : !i.answer && (i.t === 'plan' || !!run));
    return waits ? 'waiting' : run?.busy ? 'working' : 'idle';
  }
  state(): ChatState {
    const c = this.c;
    return { agents: this.agents, conversation: c, busy: !!c && !!this.runs.get(c.id)?.busy,
      phone: c && this.phoneId === c.id ? this.phone : { state: 'off' },
      list: this.store.list(this.dir).map(x => ({ id: x.id, title: x.title, agent: x.agent, updated: x.updated, state: this.stateOf(x), plan: x.plan })) };
  }
  private person: string | null = null;
  // Writes the conversation's transcript, naming it the first time it has something said in it.
  private record(c: Conversation) {
    if (!hasContent(c) || !fs.existsSync(this.dir)) return;
    if (!c.transcript) { c.transcript = transcriptName(this.dir, c); this.store.save(this.dir, c); }
    if (this.person === null) { try { this.person = execFileSync('git', ['config', 'user.name'], { cwd: this.dir, stdio: 'pipe' }).toString().trim(); } catch { this.person = ''; } }
    try { writeTranscript(this.dir, c, this.person, this.agents.find(a => a.id === c.agent)?.name ?? c.agent); } catch { /* a transcript that cannot be written never stops the conversation */ }
  }
  // Leaving a conversation (opening another, starting one, closing the window) commits its transcript when the
  // person's settings say transcripts are committed: one commit per stretch of conversation, never one per message.
  private leave(c: Conversation | null) {
    if (!c?.transcript) return;
    let commit = false;
    try { commit = commitsTranscripts(this.dir); } catch { return; }
    try { excludeTranscripts(this.dir, !commit); } catch { /* as above */ }
    if (!commit) return;
    const id = c.id, title = c.title;
    void commitTranscript(this.dir, c.transcript, title).then(err => {
      if (!err) return;
      const x = this.get(id);
      if (x) { x.items.push({ t: 'note', text: `The transcript was not committed: ${err}`, error: true }); this.store.save(this.dir, x); this.push(this.state()); }
    });
  }
  private changed(c: Conversation | null = this.c, now = false) {
    if (c) { c.updated = Date.now(); this.store.save(this.dir, c); this.record(c); }
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.timer = null; this.push(this.state()); }, now ? 0 : 40);
  }
  private closeRun(id: string) {
    const r = this.runs.get(id);
    if (r) { if (r.idle) clearTimeout(r.idle); r.agent.close(); this.runs.delete(id); }
    if (this.phoneId !== id) this.live.delete(id);
  }
  // Shuts an idle agent down after a while; sending, answering or a new turn cancels it.
  private idleSoon(id: string) {
    const r = this.runs.get(id);
    if (!r) return;
    if (r.idle) clearTimeout(r.idle);
    r.idle = setTimeout(() => { this.closeRun(id); this.push(this.state()); }, this.idleMs);
  }
  private awake(r: Run) { if (r.idle) { clearTimeout(r.idle); r.idle = null; } }
  // A fresh conversation, with the agent asked for, else the one the current conversation uses. An empty current
  // conversation is reused rather than left behind. Whatever else is running carries on.
  newConversation(agent: string) {
    const info = this.agents.find(a => a.id === agent) ?? this.agents.find(a => a.id === this.c?.agent) ?? this.agents[0];
    if (this.c && !this.c.items.length && info && this.c.agent === info.id) return this.changed(this.c, true);
    this.leave(this.c);
    this.c = info ? { id: crypto.randomUUID(), agent: info.id, title: 'New conversation', created: Date.now(), updated: Date.now(), items: [] } : null;
    this.changed(this.c, true);
  }
  open(id: string) {
    if (this.c?.id === id) return;
    this.leave(this.c);
    this.c = this.get(id) ?? this.c;
    this.push(this.state());
  }
  // The conversation about a plan item: its latest one when it has one, so its plan and answers carry on, else a new
  // one. A new one gets a brief as its first message, not shown in the panel, and the agent answers with its plan,
  // which lands in the item's plan file; the person gives feedback or the go-ahead from there.
  // An item claimed outside the app (in Now, its plan file written, and no conversation here owns that file: the kit's
  // claim) is being worked on elsewhere, so no second agent is briefed on it unless the person takes it over.
  startItem(item: string, takeOver = false): 'opened' | 'started' | 'elsewhere' | undefined {
    item = item.trim();
    if (!item) return;
    this.reconcile();
    const file = planLink(item), key = withoutPlanLink(item);
    const had = this.store.list(this.dir).find(c => (file && c.plan === file) || c.items.some(i => i.t === 'item' && withoutPlanLink(i.text) === key));
    if (had) { if (had.id !== this.c?.id) this.open(had.id); return 'opened'; }
    if (!takeOver && file && claimedElsewhere(this.dir, item)) return 'elsewhere';
    this.newConversation('');
    const c = this.c;
    if (!c) return;
    c.items.push({ t: 'item', text: key });
    c.plan = file ?? this.freePlanFile(key);
    const planMode = this.agents.find(a => a.id === c.agent)?.protocol === 'claude';
    if (planMode) c.mode = 'plan';
    c.title = key.split(/\s+→\s+/)[0].replace(/\s*\([^()]*\)\.?$/, '').replace(/\s+/g, ' ').slice(0, 70);
    this.send(itemBrief(key, c.plan, fs.existsSync(path.join(this.dir, c.plan)), planMode), true);
    return 'started';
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
    if (!text) return;
    if (!this.c) this.newConversation(this.agents[0]?.id ?? '');
    const c = this.c;
    if (!c || this.phoneId === c.id) return;
    const run = this.runs.get(c.id);
    // Writing while a plan waits for its answer is feedback on it: the agent gets it and presents the plan again.
    const waiting = c.items.find(i => i.t === 'plan' && !i.answer) as Extract<Item, { t: 'plan' }> | undefined;
    if (run?.busy && waiting) {
      c.items.push({ t: 'user', text });
      waiting.answer = 'Feedback';
      this.awake(run);
      run.agent.answer(waiting.id, 'keep', text);
      return this.changed(c, true);
    }
    if (run?.busy) return;
    const info = this.agents.find(a => a.id === c.agent);
    if (!info) { c.items.push({ t: 'note', text: `${c.agent} is not installed on this computer.`, error: true }); return this.changed(c, true); }
    if (waiting) waiting.answer = 'Feedback';   // its agent was shut down while it waited: the resumed one gets this as feedback, still planning
    if (!c.items.some(i => i.t === 'user' || i.t === 'item')) c.title = text.replace(/\s+/g, ' ').slice(0, 70);
    if (!hidden) c.items.push({ t: 'user', text });
    let r = run;
    if (!r) {
      const made: Run = { agent: null as unknown as Agent, busy: false, before: null, idle: null };
      let auto = true;
      try { auto = readSettings().auto; } catch { /* the person's file is unreadable: the default, auto mode */ }
      made.agent = this.start(info, this.dir, e => { if (this.runs.get(c.id) === made) this.on(c, made, e); }, c.session, c.mode, auto);
      this.runs.set(c.id, made); this.live.set(c.id, c);
      r = made;
    }
    this.awake(r);
    r.busy = true;
    r.before = head(this.dir);
    r.agent.send(text);
    this.changed(c, true);
  }
  stop() { const r = this.c && this.runs.get(this.c.id); if (r?.busy) r.agent.stop(); }
  // Whether any of the project's conversations is mid-turn.
  working() { return [...this.runs.values()].some(r => r.busy); }
  answer(id: string, option: string) {
    const c = this.c;
    const p = c?.items.find(i => (i.t === 'perm' || i.t === 'plan') && i.id === id) as Extract<Item, { t: 'perm' | 'plan' }> | undefined;
    if (!c || !p || p.answer) return;
    p.answer = p.options.find(o => o.id === option)?.label ?? option;
    if (p.t === 'plan' && option !== 'keep') c.mode = option === 'go-ask' ? 'ask' : 'default';   // a resumed agent no longer plans
    const r = this.runs.get(c.id);
    // A plan whose agent has been shut down (idle, or the app closed) has no one to answer: the go-ahead becomes a
    // message to a resumed agent.
    if (!r && p.t === 'plan' && option !== 'keep') { this.changed(c, true); return this.send(`Go ahead with the plan${c.plan ? ` in ${c.plan}` : ''}.`); }
    if (r) { this.awake(r); r.agent.answer(id, option); }
    this.changed(c, true);
  }
  private on(c: Conversation, r: Run, e: AgentEvent) {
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
      case 'plan':
        c.items.push({ t: 'plan', id: e.id, text: e.plan, options: PLAN_OPTIONS }); this.writePlan(c, e.plan);
        this.idleSoon(c.id);       // a plan can wait for days; its go-ahead resumes a shut-down agent
        break;
      case 'session': c.session = e.id; break;
      case 'note': c.items.push({ t: 'note', text: e.text }); break;
      case 'error':
        c.items.push({ t: 'note', text: e.message, error: true });
        this.closeRun(c.id);
        break;
      case 'done':
        for (const i of c.items) if (i.t === 'text') delete i.open;
        if (e.stop === 'cancelled') c.items.push({ t: 'note', text: 'Stopped.' });
        if (r.before) for (const k of commitsSince(this.dir, r.before)) c.items.push({ t: 'commit', ...k });
        this.adoptClaims();
        r.busy = false;
        this.idleSoon(c.id);
        break;
    }
    this.changed(c, e.kind !== 'text');
  }
  // Hands the conversation on screen to the phone: its agent here stops, so only one program works in the session.
  toPhone() {
    const c = this.c;
    if (!c?.session || this.runs.get(c.id)?.busy || this.phone.state !== 'off' || this.agents.find(a => a.id === c.agent)?.protocol !== 'claude') return;
    this.closeRun(c.id);
    this.phoneId = c.id; this.live.set(c.id, c);
    this.phone = { state: 'starting' };
    this.phoneSince = Date.now();
    const name = `${this.project} · ${c.title}`.replace(/\s+/g, ' ').slice(0, 60);
    const ps = new PhoneSession(this.dir, c.session, name, e => {
      if (this.phoneSession !== ps) return;
      if (e.kind === 'live') {
        this.phone = { state: 'live', url: e.url };
        c.items.push({ t: 'note', text: `On your phone: open "${name}" under Code in the Claude app. The laptop has to stay awake with this window open. Bring it back here when you're done.` });
      } else if (e.kind === 'failed') {
        this.phoneSession = null; this.phone = { state: 'off' }; this.phoneId = null; this.live.delete(c.id);
        c.items.push({ t: 'note', text: e.message, error: true });
      } else this.fromPhone(true);
      this.changed(c, true);
    }, this.agents.find(a => a.id === 'claude')?.command[0]);
    this.phoneSession = ps;
    this.changed(c, true);
  }
  // Takes the conversation back: what was said on the phone is shown here, and the next message carries on from it.
  fromPhone(ended = false) {
    if (this.phone.state === 'off' || !this.phoneId) return;
    const c = this.get(this.phoneId);
    const ps = this.phoneSession;
    this.phoneSession = null;
    const wasLive = this.phone.state === 'live';
    this.phone = { state: 'off' };
    if (c && !this.runs.has(c.id)) this.live.delete(c.id);
    this.phoneId = null;
    ps?.close();
    if (!c) return;
    const file = c.session ? sessionFile(c.session) : null;
    const said = file ? saidSince(file, this.phoneSince) : [];
    if (said.length) c.items.push({ t: 'note', text: 'From the phone:' });
    for (const x of said) c.items.push(x.who === 'user' ? { t: 'user', text: x.text } : { t: 'text', text: x.text });
    if (wasLive) c.items.push({ t: 'note', text: ended ? 'The phone session ended; the conversation is back here.' : 'Back on the laptop.' });
    this.changed(c, true);
  }
  close() { fs.unwatchFile(this.planFile, this.onPlan); this.leave(this.c); this.fromPhone(); for (const id of [...this.runs.keys()]) this.closeRun(id); }
}
