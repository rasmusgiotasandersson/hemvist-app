// Conversations with agents, per project, as many running at once as the person likes. Each one lives in the project,
// in transcripts/conversations/: its state as JSON beside its transcript as markdown (transcript.ts), committed when it
// goes quiet, so every copy of Hemvist, and everyone on the project, finds the same conversations. What matters from a
// conversation is still written into the project's own documents and DECISIONS.md (PROJECT.md, "Chat design" and
// "Transcripts are plain text in the project").
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { installedAgents, PLAN_OPTIONS, startAgent, type Agent, type AgentEvent, type AgentInfo, type Mode } from './agents';
import { Hosted, type Hosts, type Listener } from './agenthost';
import { PhoneSession, saidSince, sessionFile } from './phone';
import { alike, itemKey, planLink, planSlug, withoutPlanLink } from './planlink';
import { FINISHED_LOG, finished as allFinished, finishedFromDone, finishedFromLog, moveItem, parsePlan, type Finished } from './plan';
import { copyFolder, hasTaskScript, startCopy } from './copies';
import { changePlan } from './workspace';
import { readSettings } from './person';
import { isNew } from './projects';
import { importSessions } from './claudeapp';
import { saveAttachments, withAttachments, type Attached, type Upload } from './attachments';
import { FOLDER, commitTranscript, hasContent, keepEarlierLocal, stateFile, transcriptName, writeTranscript } from './transcript';
export { planLink, planSlug, withoutPlanLink };

export type Item =
  | { t: 'user'; text: string; at?: number; files?: Attached[] }
  | { t: 'text'; text: string; open?: boolean; at?: number }
  | { t: 'tool'; id: string; title: string; status: 'running' | 'done' | 'failed' }
  | { t: 'perm'; id: string; title: string; detail: string; options: { id: string; label: string }[]; answer?: string }
  | { t: 'commit'; sha: string; subject: string }
  | { t: 'note'; text: string; error?: boolean }
  | { t: 'item'; text: string }
  | { t: 'plan'; id: string; text: string; options: { id: string; label: string }[]; answer?: string };   // a plan awaiting the go-ahead                     // the plan item a conversation was started from

// `plan` is the file the agent's plan for its item is kept in (plans/<item>.md), once it has written one.
// `transcript` is the conversation's markdown in the project, named once and kept; its state is the .json beside it.
export interface Conversation { id: string; agent: string; title: string; created: number; updated: number; session?: string; mode?: Mode; model?: string; effort?: string; source?: 'claude-app'; planEdited?: boolean; queued?: string[]; plan?: string; transcript?: string; interview?: boolean; look?: boolean; items: Item[] }
// The conversation's place while it is handed to the phone: starting, live there (with its address), or not.
export type Phone = { state: 'off' } | { state: 'starting' } | { state: 'live'; url: string };
// busy: the conversation on screen has a turn in progress. Each listed conversation says whether its agent is working,
// waiting for you (a plan's go-ahead or a permission), or idle.
// elsewhere: another copy of Hemvist on this computer is running the conversation on screen, which is then read-only here.
export interface ChatState { agents: AgentInfo[]; conversation: Conversation | null; list: { id: string; title: string; agent: string; updated: number; state: 'working' | 'waiting' | 'idle' | 'elsewhere'; plan?: string }[]; busy: boolean; elsewhere: boolean; phone: Phone }

const head = (dir: string) => { try { return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: dir, stdio: 'pipe' }).toString().trim(); } catch { return null; } };
// What a conversation's agent stamps its commits with in git's reflog (startAgent).
const markOf = (id: string) => `hemvist/${id}`;
// The commits since `from` that carry this stamp, oldest first. Other sessions commit in the same folder, so what
// landed during a turn is not all this conversation's. A rebase's "(start)" entry is the commit it moves onto, which
// carries the stamp without being the agent's.
const commitsBy = (dir: string, from: string, mark: string) => {
  const rows = (...a: string[]) => execFileSync('git', ['log', ...a], { cwd: dir, stdio: 'pipe' }).toString().split('\n').filter(Boolean).map(l => l.split('\x1f'));
  try {
    const made = new Set(rows('-g', '-n', '2000', '--format=%H%x1f%gs', 'HEAD').filter(([, how]) => how.startsWith(`${mark}:`) || how.startsWith(`${mark} `) && !how.startsWith(`${mark} (start)`)).map(([full]) => full));
    return rows('--format=%H%x1f%h%x1f%s', `${from}..HEAD`).filter(([full]) => made.has(full)).map(([full, sha, subject]) => ({ full, sha, subject })).reverse();
  } catch { return []; }
};

// A plan item's own plan lives in the repo at plans/<item>.md, linked from the item's line in PLAN.md, so the
// people on the project and any agent can read it. The app writes it each time the agent presents its plan.
// Adds the plan's link to the item's line in PLAN.md, after its other links. Leaves the text alone when the line
// cannot be found as written (an item spread over several lines, or edited meanwhile).
const withLink = (text: string, item: string, file: string) => {
  const lines = text.split('\n');
  const i = lines.findIndex(l => { const m = /^\s*(?:[-*+]|\d+[.)])\s+(.*)$/.exec(l); return !!m && withoutPlanLink(m[1].trim()) === withoutPlanLink(item); });
  if (i < 0 || planLink(lines[i])) return text;
  lines[i] = lines[i].replace(/\s+$/, '') + (/\s→\s/.test(lines[i]) ? ' · ' : ' → ') + `[plan](${file})`;
  return lines.join('\n');
};
export function linkPlan(dir: string, item: string, file: string) {
  const p = path.join(dir, 'PLAN.md');
  if (!fs.existsSync(p)) return;
  const text = fs.readFileSync(p, 'utf8'), next = withLink(text, item, file);
  if (next !== text) fs.writeFileSync(p, next);
}
// The core's claim, made at the go-ahead: the item moves to Now and that is committed with its plan file, on its own.
// Resolves to why it could not be, or null.
export async function claimItem(dir: string, item: string, file: string): Promise<string | null> {
  let line: string | undefined;
  const claim = (text: string) => {
    const board = parsePlan(text), same = (x: string) => planLink(x) === file || itemKey(x) === itemKey(item);
    line = board.flatMap(x => x.items).find(same);
    if (!line) throw new Error('That item is no longer in PLAN.md.');
    const moved = board.find(x => x.name === 'Now')?.items.includes(line) ? text : moveItem(text, line, 'Now', Infinity);
    return withLink(moved, line, file);
  };
  const what = withoutPlanLink(item).split(/\s+→\s+/)[0].replace(/\s*\([^()]*\)\.?$/, '');
  try {
    const r = await changePlan(dir, { 'PLAN.md': claim, [file]: t => t }, `Claim: ${what}`, [file]) as { committed: boolean; reason?: string; error?: string };
    return r.committed ? null : r.error ?? r.reason ?? 'the claim was not committed';
  } catch (e) { return (e as Error).message; }
}

// The opening brief for a conversation started from a plan item: the agent reads what it needs, proposes, and waits.
// In plan mode its plan comes back through the plan tool and the app keeps it in the plan file; an agent without plan
// mode writes the file itself.
// An item that is not being worked on yet (Waiting on, Later) gets a first look in place of a plan: what is known about it,
// what is not, and what finding out would take.
export const lookBrief = (item: string, file: string, exists: boolean, planMode: boolean) => `This conversation is about one item in PLAN.md, one that is not being worked on yet:

${item}

Read what you need to understand it (the documents it links to first${exists ? `, and what is already written in ${file}` : ''}), then ${planMode
  ? `present a first look at it with your plan tool. The app saves it to ${file}, shows it on the item's page and links it from the item's line in PLAN.md`
  : `write a first look at it to ${file}, and link it from the item's line in PLAN.md as \`[plan](${file})\``}. This is not a plan to carry out. Write a short page someone new to the project can follow, with these headings: What this is; What we know (each fact with where it comes from: a document, a decision, a commit); What we do not know yet (the open questions, what would have to be found out or decided and by whom, and what is only your guess, marked as such); What could come first once it is picked up. Say plainly where the project's documents are silent, and do not fill the gaps with invention. Change nothing else, and do not move or claim the item. Then wait. If the person later gives the go-ahead, first turn the page into a full plan and present it again.`;

export const itemBrief = (item: string, file: string, exists: boolean, planMode: boolean) => `This conversation is about one item in PLAN.md:

${item}

Read what you need to understand it (the documents it links to first${exists ? `, and its current plan in ${file}` : ''}), then ${planMode
  ? `present your plan for it with your plan tool. The app saves it to ${file}, shows it on the item's page and links it from the item's line in PLAN.md`
  : `write your plan for it to ${file}, and link it from the item's line in PLAN.md as \`[plan](${file})\``}. Write it as a short document someone new to the project can follow: what the item is about, what you will change, how you will check it, and anything you need decided. Then wait: the person gives feedback, which you fold into the plan and present again, or the go-ahead. Change nothing else until you have it. Then, before anything else, claim the item as the core's rules say: move it to Now in PLAN.md and commit that with ${file}, on its own. Commit ${file} with the work, and keep it: when the item is done, add an Outcome section to it (what was actually done, how and why, what turned out differently, the commits) and move the item's line from PLAN.md to the top of DONE.md, as the core's rules say, in the same commit.`;

// The opening brief of a new project's first conversation, not shown in the panel: the agent speaks first.
export const interviewBrief = (name: string) => `This project, ${name}, is new, and the person has just pressed Get started: they have written nothing yet. Follow .hemvist/interview.md (in a project with an older core, the "First task" section of PROJECT.md). Do not read around first: greet them and ask your first question, in two or three short sentences, such as "Hi! I'll be working on this with you. What is the project about?"`;

// Whether an item stands in Now with its plan file written: claimed, in the core's sense. Who claimed it is for the
// caller to say: an item no conversation here owns was claimed outside the app.
export function claimedElsewhere(dir: string, item: string) {
  const file = planLink(item);
  if (!file || !fs.existsSync(path.join(dir, file))) return false;
  try { return parsePlan(fs.readFileSync(path.join(dir, 'PLAN.md'), 'utf8')).find(x => x.name === 'Now')!.items.some(x => itemKey(x) === itemKey(item) || planLink(x) === file); }
  catch { return false; }
}

// The first item in Now whose plan file was added by one of these commits and that no conversation owns: what an
// agent claimed during its turn.
export function claimIn(dir: string, commits: string[], owned: Set<string>) {
  if (!commits.length) return null;
  let added: string[], text: string;
  try {
    added = execFileSync('git', ['show', '--format=', '--name-only', '--diff-filter=A', '--diff-merges=first-parent', ...commits, '--', 'plans/'], { cwd: dir, stdio: 'pipe' }).toString().split('\n').filter(Boolean);
    text = fs.readFileSync(path.join(dir, 'PLAN.md'), 'utf8');
  } catch { return null; }
  const now = parsePlan(text).find(x => x.name === 'Now')?.items ?? [];
  for (const item of now) {
    const file = planLink(item);
    if (file && added.includes(file) && !owned.has(file)) return { item, file };
  }
  return null;
}

// The project's conversations, read from and written to its transcripts/conversations/. A conversation is saved once
// something is in it, under the name its transcript gets. `legacy` is the app's data folder where conversations
// were kept before they moved into the project: the first time a project is listed, its conversations there are moved
// in, the newer copy winning where the project already has the same conversation, and the old files removed.
export class Store {
  private adopted = new Set<string>();
  constructor(private legacy?: string) {}
  folder(dir: string) { return path.join(dir, FOLDER); }
  private legacyFolder(dir: string) { return path.join(this.legacy!, crypto.createHash('sha1').update(dir).digest('hex').slice(0, 16)); }
  private read(dir: string): Conversation[] {
    const f = this.folder(dir);
    if (!fs.existsSync(f)) return [];
    return fs.readdirSync(f).filter(n => n.endsWith('.json')).flatMap(n => {
      try { const c = JSON.parse(fs.readFileSync(path.join(f, n), 'utf8')) as Conversation; return c?.id && Array.isArray(c.items) ? [c] : []; } catch { return []; }
    });
  }
  // Set by the app: the Claude app's sessions from a project's folder are brought in as conversations (claudeapp.ts).
  claudeSessions = false;
  private seen = new Map<string, number>(); private lastImport = new Map<string, number>();
  private importClaude(dir: string) {
    if (!this.claudeSessions || Date.now() - (this.lastImport.get(dir) ?? 0) < 15000) return;
    this.lastImport.set(dir, Date.now());
    const have = this.read(dir), byId = new Map(have.map(c => [c.id, c]));
    for (const c of importSessions(dir, have, this.seen)) {
      const mine = byId.get(c.id);
      if (mine) c.transcript = mine.transcript;
      this.save(dir, c);
      writeTranscript(dir, c, '', 'Claude');
      // Committed once the session has been quiet as long as the panel's own conversations are.
      if (Date.now() - c.updated > COMMIT_QUIET_MS) void commitTranscript(dir, c.transcript!, c.title);
    }
  }
  list(dir: string): Conversation[] {
    this.adopt(dir);
    this.importClaude(dir);
    return this.read(dir).sort((a, b) => b.updated - a.updated);
  }
  save(dir: string, c: Conversation) {
    if (!c.items.length || !fs.existsSync(dir)) return;
    if (!c.transcript) c.transcript = transcriptName(dir, c);
    const p = path.join(dir, stateFile(c.transcript)), tmp = `${p}.${process.pid}.tmp`;
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify(c));
    fs.renameSync(tmp, p);       // whole or not at all, since another copy of Hemvist may be reading it
  }
  private adopt(dir: string) {
    if (!this.legacy || this.adopted.has(dir)) return;
    this.adopted.add(dir);
    const old = this.legacyFolder(dir);
    if (!fs.existsSync(old) || !fs.existsSync(dir)) return;
    const have = new Map(this.read(dir).map(c => [c.id, c]));
    for (const n of fs.readdirSync(old).filter(n => n.endsWith('.json'))) {
      const f = path.join(old, n);
      let c: Conversation;
      try { c = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { continue; }      // unreadable: left where it is
      const mine = have.get(c.id);
      if (mine) c.transcript = mine.transcript;
      else if (c.transcript) {
        // A name another conversation's state already holds goes to a fresh one.
        try { if ((JSON.parse(fs.readFileSync(path.join(dir, stateFile(c.transcript)), 'utf8')) as Conversation).id !== c.id) c.transcript = undefined; } catch { /* free */ }
      }
      if (c.items?.length && (!mine || c.updated > mine.updated)) this.save(dir, c);
      fs.rmSync(f);
    }
    try { fs.rmdirSync(old); } catch { /* something unreadable stayed */ }
  }
}

// Which copy of Hemvist runs a conversation's agent, so two copies on one computer (the everyday one and the one being
// developed) never drive the same conversation. Each mark is a file in the clone's own .git, shared by every copy on
// this computer and never committed, naming the copy's process; a mark whose process is gone counts for nothing.
export class Holds {
  private folder: string | null;
  constructor(dir: string, private me: string = crypto.randomUUID()) {
    try { this.folder = path.resolve(dir, execFileSync('git', ['rev-parse', '--git-path', 'hemvist/running'], { cwd: dir, stdio: 'pipe' }).toString().trim()); }
    catch { this.folder = null; }       // not a git repository: nothing to share marks through
  }
  private file(id: string) { return path.join(this.folder!, id.replace(/[^\w-]/g, '_')); }
  hold(id: string) {
    if (!this.folder) return;
    try { fs.mkdirSync(this.folder, { recursive: true }); fs.writeFileSync(this.file(id), JSON.stringify({ pid: process.pid, app: this.me })); } catch { /* unmarked: only this copy knows */ }
  }
  release(id: string) {
    if (!this.folder) return;
    try { if ((JSON.parse(fs.readFileSync(this.file(id), 'utf8')) as { app: string }).app === this.me) fs.rmSync(this.file(id)); } catch { /* not held */ }
  }
  elsewhere(id: string) {
    if (!this.folder) return false;
    let m: { pid: number; app: string };
    try { m = JSON.parse(fs.readFileSync(this.file(id), 'utf8')); } catch { return false; }
    if (m.app === this.me) return false;
    try { process.kill(m.pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === 'EPERM'; }
  }
}

// A conversation's agent while it runs: started when a message is sent, kept while it works or waits on a permission
// prompt, and shut down by the app once it has sat idle (its turn done, or a plan waiting for the go-ahead) for a
// while. The conversation's memory is its saved session, so the next message resumes it; nobody has to close anything.
// `folder` is where its agent works: the project's, or its item's working copy. `before` holds each one's head when
// the turn began. An agent in a process of its own (agenthost.ts) outlives the app; `seq` is the last thing heard from it.
interface Run { agent: Agent; folder: string; busy: boolean; before: { main: string; copy?: string } | null; idle: NodeJS.Timeout | null; commit?: NodeJS.Timeout | null; seq?: number }
// How long a conversation sits quiet before it is committed, and before its idle agent is shut down (PROJECT.md, "Chat design").
export const COMMIT_QUIET_MS = 60_000, AGENT_IDLE_MS = 5 * 60_000;

// When the person last wrote in a conversation; its start, if they haven't.
const lastSaid = (c: Conversation) => c.items.reduce((t, i) => i.t === 'user' && i.at ? Math.max(t, i.at) : t, c.created);

// The chat for one project window: its conversations, any number of them running at once, the one on screen, and
// what the page is sent.
export class Chat {
  private c: Conversation | null = null;            // the conversation on screen
  private live = new Map<string, Conversation>();   // conversations with a running agent or on the phone, held here so their agent's events land in one copy
  private runs = new Map<string, Run>();
  private starting = new Set<string>();             // conversations whose working copy is being made
  private closed = false;
  private timer: NodeJS.Timeout | null = null;
  private agents = installedAgents();
  private phone: Phone = { state: 'off' };
  private phoneId: string | null = null;            // the conversation handed to the phone
  private phoneSession: PhoneSession | null = null;
  private phoneSince = 0;
  private holds: Holds;
  private dirty = new Set<string>();                 // conversations saved since they were last committed
  private commits: Promise<unknown> = Promise.resolve();
  private watcher: fs.FSWatcher | null = null;
  private seen: NodeJS.Timeout | null = null;
  constructor(private dir: string, private store: Store, private push: (s: ChatState) => void, private project = path.basename(dir),
              private start: typeof startAgent = startAgent, private idleMs = AGENT_IDLE_MS, private commitMs = COMMIT_QUIET_MS,
              private hosts?: Hosts) {
    this.holds = new Holds(dir);
    this.reattach();     // first, so what the agents did while the app was closed is in before anything is committed
    // Transcripts: those written while the app kept them on this computer stay there; the rest are committed. Each
    // conversation gets one if it has none (moved in from the app's data folder), and one left uncommitted when the
    // app last closed (or crashed) is committed now, unless another copy of Hemvist is still running it.
    try { keepEarlierLocal(dir); } catch { /* git's ignore list is unreadable: left as it is */ }
    for (const c of store.list(dir)) {
      if (c.transcript && !fs.existsSync(path.join(dir, c.transcript))) this.record(c);
      if (c.transcript && !this.elsewhere(c.id) && !this.runs.get(c.id)?.busy) { this.dirty.add(c.id); this.quiet(c.id); }
    }
    const first = store.list(dir)[0];
    this.c = first ? this.get(first.id) : null;
    fs.watchFile(this.planFile, { interval: 1500, persistent: false }, this.onPlan);
    this.reconcile();
    this.watch();
  }
  // The agents this copy of the app left running when it last closed: each conversation hears what its agent reported
  // meanwhile, and carries on with it. One whose process has ended since leaves what it logged.
  private reattach() {
    if (!this.hosts) return;
    for (const found of this.hosts.list(this.dir)) {
      if (!found.mine || this.holds.elsewhere(found.id)) continue;     // a second instance of this copy holds it
      const c = this.store.list(this.dir).find(x => x.id === found.id);
      if (!c) { if (found.alive) this.hosts.attach(this.dir, found, () => {}).agent?.close(); else this.hosts.forget(this.dir, found.id); continue; }
      const made: Run = { agent: null as unknown as Agent, folder: found.folder, busy: found.busy, before: null, idle: null };
      const { agent, missed, seq, before } = this.hosts.attach(this.dir, found, this.listener(c, made));
      made.seq = seq; made.before = before;
      // A dead one is stood in for while what it logged is read.
      made.agent = agent ?? { send: () => {}, stop: () => {}, answer: () => {}, close: () => this.hosts!.forget(this.dir, c.id) };
      this.runs.set(c.id, made); this.live.set(c.id, c); this.holds.hold(c.id);
      for (const x of missed) if (x.e && this.runs.get(c.id) === made) { made.seq = x.seq; this.on(c, made, x.e, true); }
      if (this.runs.get(c.id) === made) {
        if (!agent) {
          if (made.busy) c.items.push({ t: 'note', text: 'The agent stopped while Hemvist was closed. Your next message resumes the conversation.', error: true });
          this.closeRun(c.id);
        } else if (!made.busy || c.items.some(i => i.t === 'plan' && !i.answer)) this.idleSoon(c.id);
        // A page being written ahead still counts as the one being written.
        if (made.busy && agent && !c.items.some(i => i.t === 'user')) this.preparing.add(c.id);
      }
      if (missed.length || !agent) this.changed(c, true);
      this.note(c, made);
    }
  }
  private listener(c: Conversation, r: Run): Listener {
    return (e, seq) => {
      if (this.runs.get(c.id) !== r) return;
      if (seq) r.seq = seq;
      this.on(c, r, e);
    };
  }
  // Records how far the conversation has heard its hosted agent, once that is saved with it.
  private note(c: Conversation, r: Run) {
    if (this.runs.get(c.id) === r) this.hosts?.mark(this.dir, c.id, r.seq ?? 0, r.before);
  }
  // Another copy of Hemvist may change the project's conversations: what it writes shows here as it lands.
  private watch() {
    if (this.watcher || !fs.existsSync(this.store.folder(this.dir))) return;
    try {
      this.watcher = fs.watch(this.store.folder(this.dir), { persistent: false }, () => {
        if (this.seen) clearTimeout(this.seen);
        this.seen = setTimeout(() => { this.seen = null; this.push(this.state()); }, 250);
      });
      this.watcher.on('error', () => { this.watcher?.close(); this.watcher = null; });
    } catch { /* not watchable: changes from elsewhere show on the next refresh */ }
  }
  // Plans in advance: every card on the board that has no plan page yet gets its conversation started in the background,
  // one at a time, so its page is written by the time the person opens the card: a plan for what is in Now and Next, a first
  // look (what is known, what is not) for what is waiting or later. What is on screen stays where it was.
  // Items that already have a plan file, a conversation, or a claim from outside the app are left alone.
  private preparing = new Set<string>();
  private prepareTimer: NodeJS.Timeout | null = null;
  startPreparing() {
    if (this.prepareTimer) return;
    this.prepareTimer = setInterval(() => this.prepareNext(), 4000);
    this.prepareTimer.unref();
    this.prepareNext();
  }
  stopPreparing() {
    if (this.prepareTimer) clearInterval(this.prepareTimer);
    this.prepareTimer = null;
  }
  prepareNext() {
    for (const id of this.preparing) if (!this.runs.get(id)?.busy) this.preparing.delete(id);
    if (this.preparing.size || !this.agents.length || isNew(this.dir)) return;   // a new project's first conversation comes first
    let text: string;
    try { text = fs.readFileSync(this.planFile, 'utf8'); } catch { return; }
    const known = this.store.list(this.dir);
    for (const sec of parsePlan(text)) {
      for (const item of sec.items) {
        const file = planLink(item), key = withoutPlanLink(item);
        if (file && fs.existsSync(path.join(this.dir, file))) continue;
        if (known.some(c => (file && c.plan === file) || c.items.some(i => i.t === 'item' && withoutPlanLink(i.text) === key))) continue;
        const shown = this.c;
        if (shown && !shown.items.length) this.c = null;       // an empty conversation on screen would be reused for the item
        const r = this.startItem(item);
        const made = this.c;
        if (r === 'started' && made) this.preparing.add(made.id);
        this.c = shown && shown.id !== made?.id ? this.get(shown.id) ?? shown : made;
        this.push(this.state());
        return;                                                // one at a time
      }
    }
  }
  // Whether another copy of Hemvist runs this conversation; it is then read-only here.
  private elsewhere(id: string) { return !this.live.has(id) && (this.holds.elsewhere(id) || !!this.hosts?.other(this.dir, id)); }
  private get planFile() { return path.join(this.dir, 'PLAN.md'); }
  private onPlan = () => { const a = this.adoptClaims(), b = this.reconcile(); if (a || b) this.push(this.state()); };
  // Work asked for in a conversation goes on the plan before it starts (the core's rule): the agent adds it to Now
  // with its plan file and commits that as the claim. A conversation whose own commits claim an item, and that has
  // none yet, becomes that item's conversation, so its card opens it and isn't taken for work outside the app.
  // Returns whether anything changed.
  private adoptClaims() {
    let changed = false;
    for (const [id, r] of this.runs) {
      const c = this.live.get(id);
      if (!c || c.plan || !r.before) continue;
      const claim = claimIn(this.dir, commitsBy(this.dir, r.before.main, markOf(id)).map(k => k.full), new Set(this.store.list(this.dir).map(x => x.plan).filter(Boolean) as string[]));
      if (!claim) continue;
      c.plan = claim.file;
      c.items.push({ t: 'item', text: withoutPlanLink(claim.item) });
      c.updated = Date.now(); this.save(c); this.record(c); changed = true;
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
    let changed = false, finished: Finished[] | null = null;
    for (const stored of this.store.list(this.dir)) {
      if (this.elsewhere(stored.id)) continue;       // its own copy of Hemvist keeps it in step
      const c = this.live.get(stored.id) ?? stored;
      if (this.c?.id === c.id) this.c = c;
      const item = c.items.find(i => i.t === 'item') as Extract<Item, { t: 'item' }> | undefined;
      if (!item || board.some(x => itemKey(x) === itemKey(item.text))) continue;
      const now = board.find(x => !!c.plan && planLink(x) === c.plan) ?? board.find(x => alike(x, item.text));
      if (now) { item.text = withoutPlanLink(now); this.save(c); changed = true; continue; }
      const waiting = c.items.find(i => i.t === 'plan' && !i.answer) as Extract<Item, { t: 'plan' }> | undefined;
      if (!waiting) continue;               // nothing waits on it: what the conversation says stays as it was
      if (this.runs.has(c.id)) this.closeRun(c.id);
      waiting.answer = 'No longer on the board';
      finished ??= (() => {
        let done: Finished[] = [], log: Finished[] = [];
        try { done = finishedFromDone(fs.readFileSync(path.join(this.dir, 'DONE.md'), 'utf8')); } catch { /* no DONE.md yet */ }
        try { log = finishedFromLog(execFileSync('git', FINISHED_LOG, { cwd: this.dir, stdio: 'pipe', maxBuffer: 64 << 20 }).toString(), board); } catch { /* not a git repository */ }
        return allFinished(done, log);
      })();
      const f = finished.find(x => alike(x.text, item.text));
      c.items.push({ t: 'note', text: f
        ? `This item was ${f.how === 'done' ? 'done' : 'dropped'} outside this conversation (${f.sha ? `${f.sha} ${f.subject}` : 'see DONE.md'}), so its plan no longer waits for your go-ahead.`
        : 'This item is no longer in PLAN.md, so its plan no longer waits for your go-ahead.' });
      c.updated = Date.now(); this.save(c); this.record(c); changed = true;
    }
    return changed;
  }
  private get(id: string) { return this.live.get(id) ?? this.store.list(this.dir).find(c => c.id === id) ?? null; }
  // Waiting for you: a plan's go-ahead, which resumes a shut-down agent, or a permission its running agent asks for.
  // A permission left from an agent that is gone waits for no one.
  private stateOf(c: Conversation): 'working' | 'waiting' | 'idle' | 'elsewhere' {
    if (this.elsewhere(c.id)) return 'elsewhere';
    const live = this.live.get(c.id) ?? c, run = this.runs.get(c.id);
    const waits = live.items.some(i => !(i.t === 'plan' || i.t === 'perm') ? false : !i.answer && (i.t === 'plan' || !!run));
    return waits ? 'waiting' : run?.busy || this.starting.has(c.id) ? 'working' : 'idle';
  }
  state(): ChatState {
    this.watch();
    const list = this.store.list(this.dir);
    // The conversation on screen as saved, unless this copy runs it: another copy may have moved it on.
    if (this.c && !this.live.has(this.c.id)) this.c = list.find(x => x.id === this.c!.id) ?? this.c;
    const c = this.c;
    return { agents: this.agents, conversation: c, busy: !!c && (!!this.runs.get(c.id)?.busy || this.starting.has(c.id)), elsewhere: !!c && this.elsewhere(c.id),
      phone: c && this.phoneId === c.id ? this.phone : { state: 'off' },
      // Ordered by the person's own last message, so an agent at work never moves a row from under them.
      list: list.sort((a, b) => lastSaid(b) - lastSaid(a)).map(x => ({ id: x.id, title: x.title, agent: x.agent, updated: x.updated, state: this.stateOf(x), plan: x.plan })) };
  }
  private person: string | null = null;
  // Writes the conversation's transcript, naming it the first time it has something said in it.
  private record(c: Conversation) {
    if (!hasContent(c) || !fs.existsSync(this.dir)) return;
    if (!c.transcript) this.save(c);     // names it
    if (!c.transcript) return;
    if (this.person === null) { try { this.person = execFileSync('git', ['config', 'user.name'], { cwd: this.dir, stdio: 'pipe' }).toString().trim(); } catch { this.person = ''; } }
    try { writeTranscript(this.dir, c, this.person, this.agents.find(a => a.id === c.agent)?.name ?? c.agent); } catch { /* a transcript that cannot be written never stops the conversation */ }
  }
  private save(c: Conversation) { this.store.save(this.dir, c); if (c.transcript) this.dirty.add(c.id); }
  // A conversation is committed when it goes quiet: a minute after its agent finishes a turn or presents a plan, when the agent is shut down, and, for every
  // conversation changed since, when the window or the app closes. One commit per stretch of conversation, never one
  // per message, whichever conversation is on screen. Commits run one at a time.
  private quiet(id: string, closing = false) {
    if (!this.dirty.has(id)) return;
    const c = this.get(id);
    if (!c?.transcript) return;
    this.dirty.delete(id);
    const file = c.transcript, title = c.title;
    if (closing) { void commitTranscript(this.dir, file, title, true); return; }
    this.commits = this.commits.then(() => commitTranscript(this.dir, file, title)).then(err => {
      if (!err) return;
      const x = this.get(id);
      // Said in the conversation, and saved without marking it changed, so a commit that keeps failing is not retried in a loop.
      if (x) { x.items.push({ t: 'note', text: `The conversation was not committed: ${err}`, error: true }); this.store.save(this.dir, x); this.push(this.state()); }
    }).catch(() => {});
  }
  private changed(c: Conversation | null = this.c, now = false) {
    if (c) { c.updated = Date.now(); this.save(c); this.record(c); }
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.timer = null; this.push(this.state()); }, now ? 0 : 40);
  }
  private closeRun(id: string) {
    const r = this.runs.get(id);
    if (r) { if (r.idle) clearTimeout(r.idle); if (r.commit) clearTimeout(r.commit); r.agent.close(); this.runs.delete(id); }
    if (this.phoneId !== id) { this.live.delete(id); this.holds.release(id); }
  }
  // Shuts an idle agent down after a while; sending, answering or a new turn cancels it.
  private idleSoon(id: string) {
    const r = this.runs.get(id);
    if (!r) return;
    if (r.idle) clearTimeout(r.idle);
    r.idle = setTimeout(() => { this.closeRun(id); this.quiet(id); this.push(this.state()); }, this.idleMs);
    // The conversation is committed sooner than the agent is shut down: other clones can have it while the agent still waits.
    if (r.commit) clearTimeout(r.commit);
    r.commit = setTimeout(() => { r.commit = null; this.quiet(id); }, Math.min(this.commitMs, this.idleMs));
  }
  private awake(r: Run) { if (r.idle) { clearTimeout(r.idle); r.idle = null; } if (r.commit) { clearTimeout(r.commit); r.commit = null; } }
  // A fresh conversation, with the agent asked for, else the one the current conversation uses. An empty current
  // conversation is reused rather than left behind. Whatever else is running carries on.
  newConversation(agent: string) {
    const info = this.agents.find(a => a.id === agent) ?? this.agents.find(a => a.id === this.c?.agent) ?? this.agents[0];
    if (this.c && !this.c.items.length && info && this.c.agent === info.id) return this.changed(this.c, true);
    this.c = info ? { id: crypto.randomUUID(), agent: info.id, title: 'New conversation', created: Date.now(), updated: Date.now(), items: [] } : null;
    this.changed(this.c, true);
  }
  open(id: string) {
    if (this.c?.id === id) return;
    this.c = this.get(id) ?? this.c;
    this.push(this.state());
  }
  // The first conversation of a new project, started or reopened, so closing the app midway loses nothing. A new one
  // opens with a brief that is not shown, and the agent asks the first question.
  startInterview() {
    if (!isNew(this.dir)) return;
    const had = this.c?.interview ? this.c : this.store.list(this.dir).find(c => c.interview);
    if (had) {
      if (had !== this.c) this.open(had.id);
      // Under way, or said something already; one that only got an error (not signed in, say) is tried again.
      if (this.runs.has(had.id) || this.elsewhere(had.id) || had.items.some(i => i.t === 'text' || i.t === 'user')) return;
    } else this.newConversation('');
    const c = this.c;
    if (!c) return;
    c.interview = true;
    c.title = 'Getting started';
    this.send(interviewBrief(this.project), true);
  }
  // The conversation about a plan item: its latest one when it has one, so its plan and answers carry on, else a new
  // one. A new one gets a brief as its first message, not shown in the panel, and the agent answers with its plan,
  // which lands in the item's plan file; the person gives feedback or the go-ahead from there.
  // An item claimed outside the app (in Now, its plan file written, and no conversation here owns that file: the core's
  // claim) is being worked on elsewhere, so no second agent is briefed on it unless the person takes it over.
  startItem(item: string, takeOver = false): 'opened' | 'started' | 'elsewhere' | undefined {
    const notYet = this.sectionOf(item);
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
    c.look = notYet;
    c.title = key.split(/\s+→\s+/)[0].replace(/\s*\([^()]*\)\.?$/, '').replace(/\s+/g, ' ').slice(0, 70);
    this.send((notYet ? lookBrief : itemBrief)(key, c.plan, fs.existsSync(path.join(this.dir, c.plan)), planMode), true);
    return 'started';
  }
  // Whether the item stands in Waiting on or Later: not being worked on yet, so it gets a first look rather than a plan.
  private sectionOf(item: string) {
    try {
      const key = withoutPlanLink(item.trim());
      const sec = parsePlan(fs.readFileSync(this.planFile, 'utf8')).find(x => x.items.some(t => itemKey(t) === itemKey(key) || withoutPlanLink(t) === key));
      return !!sec && (sec.name === 'Waiting on' || sec.name === 'Later');
    } catch { return false; }
  }
  // Opens the conversation an item already has, if any: for a finished item, whose page shows its kept plan and never starts an agent.
  openItem(item: string) {
    const file = planLink(item), key = withoutPlanLink(item);
    const had = this.store.list(this.dir).find(c => (file && c.plan === file) || c.items.some(i => i.t === 'item' && withoutPlanLink(i.text) === key));
    if (had) this.open(had.id);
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
  // Returns whether the message was taken, so the page keeps what was written and attached when it was not.
  send(text: string, hidden = false, uploads: Upload[] = []) {
    text = text.trim();
    if (!text && !uploads.length) return false;
    if (!this.c) this.newConversation(this.agents[0]?.id ?? '');
    return !!this.c && this.sendTo(this.c, text, hidden, uploads);
  }
  // Saves what was attached; when that fails, the conversation says why and nothing is sent.
  private attach(c: Conversation, uploads: Upload[]): Attached[] | null {
    try { return saveAttachments(this.dir, uploads); }
    catch (e) { c.items.push({ t: 'note', text: `Not sent, the file could not be attached: ${(e as Error).message}`, error: true }); this.changed(c, true); return null; }
  }
  private sendTo(c: Conversation, text: string, hidden: boolean, uploads: Upload[] = []): boolean {
    if (this.phoneId === c.id || this.elsewhere(c.id)) return false;
    if (c.source === 'claude-app') return false;      // lives in the Claude app: carrying it on here would fork its timeline
    if (this.starting.has(c.id)) return this.hold(c, text, hidden, uploads);
    const run = this.runs.get(c.id);
    // Writing while a plan waits for its answer is feedback on it: the agent gets it and presents the plan again.
    const waiting = c.items.find(i => i.t === 'plan' && !i.answer) as Extract<Item, { t: 'plan' }> | undefined;
    if (run?.busy && waiting) {
      const files = this.attach(c, uploads);
      if (!files) return false;
      c.items.push({ t: 'user', text, at: Date.now(), ...(files.length && { files }) });
      waiting.answer = 'Feedback';
      this.awake(run);
      run.agent.answer(waiting.id, 'keep', this.withEdits(c, withAttachments(this.dir, text, files)));
      this.changed(c, true);
      return true;
    }
    if (run?.busy) return this.hold(c, text, hidden, uploads);
    const info = this.agents.find(a => a.id === c.agent);
    if (!info) { c.items.push({ t: 'note', text: `${c.agent} is not installed on this computer.`, error: true }); this.changed(c, true); return false; }
    const files = this.attach(c, uploads);
    if (!files) return false;
    if (waiting) waiting.answer = 'Feedback';   // its agent was shut down while it waited: the resumed one gets this as feedback, still planning
    if (!c.interview && !c.items.some(i => i.t === 'user' || i.t === 'item')) c.title = (text || files.map(x => x.name).join(', ')).replace(/\s+/g, ' ').slice(0, 70);
    if (!hidden) c.items.push({ t: 'user', text, at: Date.now(), ...(files.length && { files }) });
    let r = run;
    if (!r) {
      const folder = copyFolder(this.dir, c.plan) ?? this.dir;
      const made: Run = { agent: null as unknown as Agent, folder, busy: false, before: null, idle: null };
      let auto = true, set = { model: '', effort: '' };
      try { const s = readSettings(); auto = s.auto; set = s; } catch { /* the person's file is unreadable: the defaults, auto mode */ }
      const hear = this.listener(c, made), opts = { model: c.model ?? set.model, effort: c.effort ?? set.effort };
      made.agent = this.hosts?.folder(this.dir)
        ? this.hosts.start(this.dir, c.id, info, folder, hear, c.session, c.mode, auto, opts, markOf(c.id))
        : this.start(info, folder, e => hear(e), c.session, c.mode, auto, opts, markOf(c.id));
      this.runs.set(c.id, made); this.live.set(c.id, c); this.holds.hold(c.id);
      r = made;
    }
    this.awake(r);
    r.busy = true;
    r.before = this.heads(c);
    r.agent.send(this.withEdits(c, withAttachments(this.dir, text, files)));
    this.changed(c, true);
    this.note(c, r);
    return true;
  }
  // What is written while the agent works waits here, and goes as one message when the turn ends. A turn that was
  // stopped or failed leaves it unsent: the panel takes it back into the box (takeQueued).
  // Text written while the agent works is queued; files and hidden briefs are not, so the page keeps them.
  private hold(c: Conversation, text: string, hidden: boolean, uploads: Upload[]): boolean {
    if (hidden || uploads.length) return false;
    this.queue(c, text);
    return true;
  }
  private queue(c: Conversation, text: string) {
    (c.queued ??= []).push(text);
    this.changed(c, true);
  }
  unqueue(index: number) {
    const c = this.c;
    if (!c?.queued?.[index]) return;
    c.queued.splice(index, 1);
    this.changed(c, true);
  }
  // Hands over what is queued in the conversation on screen, once: empty while its agent works.
  takeQueued(): string[] {
    const c = this.c;
    if (!c?.queued?.length || this.runs.get(c.id)?.busy || this.starting.has(c.id) || this.elsewhere(c.id)) return [];
    const taken = c.queued;
    c.queued = [];
    this.changed(c, true);
    return taken;
  }
  // The person edited the plan page by hand (planEdited): the agent's next message says so, so it works from the file as it is now.
  private withEdits(c: Conversation, text: string) {
    if (!c.planEdited) return text;
    c.planEdited = false;
    return `(The person edited ${c.plan ?? 'the plan file'} by hand since you last wrote it. Read the file first and work from it, not from your earlier version.)\n\n${text}`;
  }
  // The plan file was edited on the item's page: its conversation notes it, and the agent is told with its next message.
  planEdited(file: string) {
    const c = this.store.list(this.dir).map(x => this.live.get(x.id) ?? x).find(x => x.plan === file);
    if (!c) return;
    c.planEdited = true;
    c.items.push({ t: 'note', text: 'You edited the plan page directly. The agent is told before its next reply.' });
    this.changed(c, true);
  }
  // The model and effort the conversation on screen runs with ('' is Claude Code's default). A running agent is shut
  // down so the next message starts it again with the new choice and resumes the session; one mid-turn is left alone.
  setModel(model: string, effort: string) {
    const c = this.c;
    if (!c || this.runs.get(c.id)?.busy || this.starting.has(c.id)) return;
    c.model = /^[\w.\[\]-]*$/.test(model) ? model : ''; c.effort = /^(low|medium|high|xhigh|max)?$/.test(effort) ? effort : '';
    if (this.runs.has(c.id)) this.closeRun(c.id);
    this.changed(c, true);
  }
  stop() { const r = this.c && this.runs.get(this.c.id); if (r?.busy) r.agent.stop(); }
  // Whether any of the project's conversations is mid-turn.
  working() { return [...this.runs.values()].some(r => r.busy); }
  answer(id: string, option: string) {
    const c = this.c;
    const p = c?.items.find(i => (i.t === 'perm' || i.t === 'plan') && i.id === id) as Extract<Item, { t: 'perm' | 'plan' }> | undefined;
    if (!c || !p || p.answer || this.elsewhere(c.id)) return;
    p.answer = p.options.find(o => o.id === option)?.label ?? option;
    if (p.t === 'plan' && option !== 'keep') c.mode = option === 'go-ask' ? 'ask' : 'default';   // a resumed agent no longer plans
    if (p.t === 'plan' && option !== 'keep') {
      // A first look's go-ahead only asks for the full plan; the go-ahead on that one starts the work.
      if (c.look) c.look = false;
      else if (this.wantsCopy(c)) { void this.goInCopy(c); return; }
    }
    const r = this.runs.get(c.id);
    // A plan whose agent has been shut down (idle, or the app closed) has no one to answer: the go-ahead becomes a
    // message to a resumed agent.
    if (!r && p.t === 'plan' && option !== 'keep') { this.changed(c, true); return this.send(`Go ahead with the plan${c.plan ? ` in ${c.plan}` : ''}.`); }
    if (r) { this.awake(r); r.agent.answer(id, option); }
    this.changed(c, true);
  }
  private wantsCopy(c: Conversation) {
    return !!c.plan && c.items.some(i => i.t === 'item') && !copyFolder(this.dir, c.plan) && hasTaskScript(this.dir);
  }
  // The go-ahead on an item's plan: the app claims the item and makes its working copy, and the agent, shut down
  // where it planned, resumes inside it. When either cannot be done it carries on in the project's folder.
  private async goInCopy(c: Conversation) {
    this.closeRun(c.id);
    for (const i of c.items) if (i.t === 'tool' && i.status === 'running') i.status = 'done';    // the plan tool, whose agent is gone
    this.starting.add(c.id); this.live.set(c.id, c); this.holds.hold(c.id);
    this.changed(c, true);
    const item = c.items.find(i => i.t === 'item') as Extract<Item, { t: 'item' }>;
    const unclaimed = await claimItem(this.dir, item.text, c.plan!);
    const failed = unclaimed ?? await startCopy(this.dir, c.plan!);
    this.starting.delete(c.id);
    if (this.closed) return;                       // the window closed meanwhile: the next message carries on
    const name = path.basename(c.plan!, '.md'), go = `Go ahead with the plan in ${c.plan}.`;
    c.items.push(failed
      ? { t: 'note', text: `No working copy, so the agent works in the project's folder: ${failed}`, error: true }
      : { t: 'note', text: `The item is claimed, and the work runs in its own copy, .worktrees/${name} (branch task/${name}).` });
    this.sendTo(c, failed ? go : `${go} The app has claimed the item on the main branch and made its working copy, which you are now in (.worktrees/${name}, branch task/${name}). Work and commit here; do not claim the item or run task.py start again. Do not merge: the person does that.`, true);
    if (!this.runs.has(c.id)) { this.live.delete(c.id); this.holds.release(c.id); this.changed(c, true); }
  }
  // Before a working copy is merged and removed: shuts down the agents of its item's conversations, unless one is
  // mid-turn or on the phone.
  releaseCopy(name: string) {
    const mine = [...this.live.values()].filter(c => c.plan && path.basename(c.plan, '.md') === name);
    if (mine.some(c => this.starting.has(c.id) || this.runs.get(c.id)?.busy || this.phoneId === c.id)) return false;
    for (const c of mine) { this.closeRun(c.id); this.quiet(c.id); }
    return true;
  }
  private heads(c: Conversation) {
    const main = head(this.dir), copy = copyFolder(this.dir, c.plan);
    return main ? { main, copy: copy ? head(copy) ?? undefined : undefined } : null;
  }
  // The turn's commits, in the project's folder and in the item's working copy, each once. A rebase gives commits of
  // earlier turns new names: those keep their author time and subject, and are not listed again.
  private turnCommits(c: Conversation, r: Run) {
    if (!r.before) return [];
    const copy = copyFolder(this.dir, c.plan), mark = markOf(c.id);
    const found = [...commitsBy(this.dir, r.before.main, mark), ...(copy ? commitsBy(copy, r.before.copy ?? r.before.main, mark) : [])];
    if (!found.length) return [];
    const key = (shas: string[]) => {
      try { return execFileSync('git', ['log', '--no-walk=unsorted', '--format=%at %s', ...shas, '--'], { cwd: this.dir, stdio: 'pipe' }).toString().split('\n').filter(Boolean); }
      catch { return []; }
    };
    const had = c.items.flatMap(i => i.t === 'commit' ? [i.sha] : []);
    const seen = new Set(had.length ? key(had) : []), keys = key(found.map(k => k.full));
    return found.filter((_, i) => { if (seen.has(keys[i])) return false; seen.add(keys[i]); return true; });
  }
  // replayed: heard from the log after a restart, saved once when all of it is in.
  private on(c: Conversation, r: Run, e: AgentEvent, replayed = false) {
    const last = c.items[c.items.length - 1];
    switch (e.kind) {
      case 'text':
        if (last?.t === 'text' && last.open) last.text += e.text; else c.items.push({ t: 'text', text: e.text, open: true, at: Date.now() });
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
        this.save(c); this.quiet(c.id);
        break;
      case 'done':
        for (const i of c.items) if (i.t === 'text') delete i.open;
        if (e.stop === 'cancelled') c.items.push({ t: 'note', text: 'Stopped.' });
        for (const k of this.turnCommits(c, r)) c.items.push({ t: 'commit', sha: k.sha, subject: k.subject });
        this.adoptClaims();
        r.busy = false;
        this.idleSoon(c.id);
        if (e.stop === 'end_turn' && c.queued?.length) {
          const next = c.queued.join('\n\n');
          c.queued = [];
          this.sendTo(c, next, false);
        }
        break;
    }
    if (replayed) return;
    this.changed(c, e.kind !== 'text');
    this.note(c, r);
  }
  // Hands the conversation on screen to the phone: its agent here stops, so only one program works in the session.
  toPhone() {
    const c = this.c;
    if (!c?.session || this.runs.get(c.id)?.busy || this.phone.state !== 'off' || this.elsewhere(c.id) || this.agents.find(a => a.id === c.agent)?.protocol !== 'claude') return;
    this.closeRun(c.id);
    this.phoneId = c.id; this.live.set(c.id, c); this.holds.hold(c.id);
    this.phone = { state: 'starting' };
    this.phoneSince = Date.now();
    const name = `${this.project} · ${c.title}`.replace(/\s+/g, ' ').slice(0, 60);
    const ps = new PhoneSession(copyFolder(this.dir, c.plan) ?? this.dir, c.session, name, e => {
      if (this.phoneSession !== ps) return;
      if (e.kind === 'live') {
        this.phone = { state: 'live', url: e.url };
        c.items.push({ t: 'note', text: `On your phone: open "${name}" under Code in the Claude app. The laptop has to stay awake with this window open. Bring it back here when you're done.` });
      } else if (e.kind === 'failed') {
        this.phoneSession = null; this.phone = { state: 'off' }; this.phoneId = null; this.live.delete(c.id); this.holds.release(c.id);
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
    if (c && !this.runs.has(c.id)) { this.live.delete(c.id); this.holds.release(c.id); }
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
  // The app is closing: an agent at work in a process of its own is left to it, for the next start to take up; the
  // rest are shut down.
  close() {
    this.closed = true; this.stopPreparing(); fs.unwatchFile(this.planFile, this.onPlan); this.watcher?.close(); if (this.seen) clearTimeout(this.seen); this.fromPhone();
    for (const [id, r] of [...this.runs]) {
      const planWaits = this.live.get(id)?.items.some(i => i.t === 'plan' && !i.answer);
      if (r.agent instanceof Hosted && r.busy && !planWaits) {
        if (r.idle) clearTimeout(r.idle);
        if (r.commit) clearTimeout(r.commit);
        r.agent.detach(); this.runs.delete(id); this.live.delete(id); this.holds.release(id);
      } else this.closeRun(id);
    }
    for (const id of [...this.dirty]) this.quiet(id, true);
  }
}
