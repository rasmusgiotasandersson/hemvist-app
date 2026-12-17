// The agents a conversation can run, each behind one interface the chat panel uses. Claude runs as the person's own
// `claude` program, unmodified, in its streaming mode: Anthropic's terms leave that open on the person's own sign-in,
// and not its Agent SDK adapter (see PROJECT.md, "Open for the app"). Other agents speak the Agent Client Protocol
// (ACP) over stdio. The app never shows a vendor's sign-in and never reads a token: each agent uses the sign-in the
// person made in that agent's own program.
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import readline from 'node:readline';

// What an agent reports, already in the shape the panel draws.
export type AgentEvent =
  | { kind: 'text'; text: string }                                   // more of the agent's reply
  | { kind: 'text-end' }                                             // the current block of text is complete
  | { kind: 'tool'; id: string; title: string; status: 'running' | 'done' | 'failed' }
  | { kind: 'permission'; id: string; title: string; detail: string; options: { id: string; label: string }[] }
  | { kind: 'plan'; id: string; plan: string }                         // the agent asks to leave plan mode with this plan
  | { kind: 'session'; id: string }                                  // the agent's own id for resuming later
  | { kind: 'done'; stop: string }                                   // the turn is over: end_turn, cancelled, ...
  | { kind: 'note'; text: string }                                    // something the person should know, from the app
  | { kind: 'error'; message: string };

export interface Agent {
  send(text: string): void;
  stop(): void;                       // cancel the current turn
  answer(permissionId: string, optionId: string, feedback?: string): void;   // feedback: what to change in a plan
  close(): void;
}

// Which model and how much effort Claude Code uses, as the person chose; empty means Claude Code's own default.
export interface ModelOpts { model?: string; effort?: string }
// env: what the agent's process gets on top of the app's own; askEnv: added too when the person has the agent ask.
export interface AgentInfo { id: string; name: string; protocol: 'claude' | 'acp'; command: string[]; env?: Record<string, string>; askEnv?: Record<string, string> }

// How a conversation runs: as the person's settings say (Claude Code's auto mode, or asking before each command and
// edit), asking before each whatever the settings say, or planning first (reading freely, changing nothing, then
// presenting a plan for the go-ahead). Only Claude Code offers plan mode here; other agents get the brief alone. Codex
// runs in its own default, asking only for what it judges risky, or, when the person has the agent ask, editing
// the project freely and asking the person to go beyond it.
export type Mode = 'default' | 'ask' | 'plan';
// The answers to a plan: go ahead (in auto mode, or with edits accepted when the person has the agent ask), go ahead
// asking before each edit, or keep planning.
export const PLAN_OPTIONS = [{ id: 'go', label: 'Go ahead' }, { id: 'go-ask', label: 'Go ahead, ask before edits' }, { id: 'keep', label: 'Keep planning' }];

const env = (mark?: string) => mark ? { ...process.env, GIT_REFLOG_ACTION: mark } : process.env;

const which = (cmd: string) => { try { return execFileSync('/bin/sh', ['-c', `command -v ${cmd}`], { stdio: 'pipe' }).toString().trim(); } catch { return ''; } };
// A fixed version, so an update of the adapter is a change here and not whatever was published last.
const CODEX_ACP = '@agentclientprotocol/codex-acp@2.16.1';

// The agents installed on this computer, found the way a terminal would find them.
export function installedAgents(): AgentInfo[] {
  const list: AgentInfo[] = [];
  if (which('claude')) list.push({ id: 'claude', name: 'Claude Code', protocol: 'claude', command: ['claude'] });
  // CODEX_PATH: the adapter drives the Codex the person installed and signed in to, not the copy it ships with.
  const codex = which('codex');
  if (codex) list.push({ id: 'codex', name: 'Codex', protocol: 'acp', command: ['npx', '-y', CODEX_ACP], env: { CODEX_PATH: codex }, askEnv: { INITIAL_AGENT_MODE: 'workspace-write' } });
  if (which('gemini')) list.push({ id: 'gemini', name: 'Gemini CLI', protocol: 'acp', command: ['gemini', '--experimental-acp'] });
  return list;
}

// A short title for a tool call: its name and the one argument that says what it touches.
export function toolTitle(name: string, input: any): string {
  const arg = input?.file_path ?? input?.path ?? input?.command ?? input?.pattern ?? input?.url ?? input?.query ?? input?.description;
  const short = typeof arg === 'string' ? arg.replace(/\s+/g, ' ').slice(0, 120) : '';
  return short ? `${name} ${short}` : name;
}

function lines(child: ChildProcess, on: (msg: any) => void) {
  readline.createInterface({ input: child.stdout! }).on('line', line => {
    let m: any; try { m = JSON.parse(line); } catch { return; }
    on(m);
  });
}

// Claude Code in its streaming mode: messages in and out as JSON lines, permission requests over the same pipe.
// auto: the person's setting for Claude Code's auto mode, where Claude Code's own safety check lets routine actions go
// ahead and stops those it judges risky. Not every account or model has auto mode: if Claude Code refuses
// it, the agent starts again asking before each command and edit, and says so.
export class ClaudeAgent implements Agent {
  private child!: ChildProcess;
  private early: unknown[] | null = [];          // what was written before Claude Code started, to replay on a restart
  private pending = new Map<string, any>();      // permission id -> the request, until answered
  private textOpen = false;
  private seq = 0;
  private closed = false;
  private stopping = false;
  private auto: boolean;
  constructor(private cwd: string, private emit: (e: AgentEvent) => void, private resume?: string, private command = ['claude'],
              mode: Mode = 'default', auto = false, private opts: ModelOpts = {}, private mark?: string) {
    this.auto = auto;
    this.launch(mode === 'plan' ? 'plan' : mode === 'default' && auto ? 'auto' : 'default');
  }
  private launch(mode: string) {
    const { cwd, emit, resume, command } = this;
    const args = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--include-partial-messages',
      '--permission-mode', mode, '--permission-prompt-tool', 'stdio', ...(resume ? ['--resume', resume] : []),
      ...(this.opts.model ? ['--model', this.opts.model] : []), ...(this.opts.effort ? ['--effort', this.opts.effort] : [])];
    const child = this.child = spawn(command[0], [...command.slice(1), ...args], { cwd, env: env(this.mark), stdio: ['pipe', 'pipe', 'pipe'] });
    let err = '';
    child.stderr!.on('data', d => { err = (err + d).slice(-2000); });
    child.on('error', e => emit({ kind: 'error', message: `Could not start Claude Code: ${e.message}` }));
    child.on('exit', code => {
      if (!code || this.closed || child !== this.child) return;
      if (mode === 'auto' && this.early) return this.fallBack(err);
      emit({ kind: 'error', message: `Claude Code stopped (exit code ${code}).${err ? '\n' + err.trim() : ''}` });
    });
    const endText = () => { if (this.textOpen) { this.textOpen = false; emit({ kind: 'text-end' }); } };
    lines(child, m => {
      if (child !== this.child) return;
      if (m.type === 'system' && m.subtype === 'init') {
        this.early = null;
        if (mode === 'auto' && m.permissionMode && m.permissionMode !== 'auto') this.fellBack();
        if (m.session_id) emit({ kind: 'session', id: m.session_id });
      }
      else if (m.type === 'stream_event') {
        const ev = m.event;
        if (ev?.type === 'content_block_delta' && ev.delta?.type === 'text_delta') { this.textOpen = true; emit({ kind: 'text', text: ev.delta.text }); }
        else if (ev?.type === 'content_block_stop') endText();
      } else if (m.type === 'assistant') {
        for (const b of m.message?.content ?? []) if (b.type === 'tool_use') { endText(); emit({ kind: 'tool', id: b.id, title: toolTitle(b.name, b.input), status: 'running' }); }
      } else if (m.type === 'user') {
        for (const b of m.message?.content ?? []) if (b.type === 'tool_result') emit({ kind: 'tool', id: b.tool_use_id, title: '', status: b.is_error ? 'failed' : 'done' });
      } else if (m.type === 'control_request' && m.request?.subtype === 'can_use_tool') {
        endText();
        const id = 'p' + ++this.seq, r = m.request;
        this.pending.set(id, m);
        if (r.tool_name === 'ExitPlanMode') { emit({ kind: 'plan', id, plan: String(r.input?.plan ?? '') }); return; }
        const options = [{ id: 'allow', label: 'Allow once' }];
        if (r.permission_suggestions?.length) options.push({ id: 'always', label: 'Always allow' });
        options.push({ id: 'deny', label: 'Deny' });
        emit({ kind: 'permission', id, title: toolTitle(r.display_name ?? r.tool_name, r.input), detail: r.description ?? r.decision_reason ?? '', options });
      } else if (m.type === 'result' && m.is_error) {
        // Claude Code answered with an error (a model it does not know, a limit reached, no sign-in): the person is told, not left waiting.
        endText(); this.stopping = false;
        emit({ kind: 'error', message: String(m.result || m.error || 'Claude Code reported an error without saying which.').slice(0, 600) });
      } else if (m.type === 'result') { endText(); const stop = this.stopping ? 'cancelled' : m.subtype === 'success' ? 'end_turn' : m.subtype; this.stopping = false; emit({ kind: 'done', stop }); }
    });
  }
  // Claude Code refused auto mode before it started: start it again asking, with what had been sent so far.
  private fallBack(err: string) {
    const replay = this.early ?? [];
    this.early = [];
    this.auto = false;
    this.fellBack(err);
    this.launch('default');
    for (const m of replay) this.write(m);
  }
  private fellBack(err = '') {
    this.auto = false;
    const why = err.trim().split('\n').at(-1);
    this.emit({ kind: 'note', text: `Claude Code's auto mode isn't available here${why ? ` (${why})` : ''}, so this conversation asks before each command and edit.` });
  }
  private write(m: unknown) {
    this.early?.push(m);
    if (this.child.stdin?.writable) this.child.stdin.write(JSON.stringify(m) + '\n');
  }
  send(text: string) { this.stopping = false; this.write({ type: 'user', message: { role: 'user', content: [{ type: 'text', text }] } }); }
  stop() { this.stopping = true; this.write({ type: 'control_request', request_id: 'stop-' + ++this.seq, request: { subtype: 'interrupt' } }); }
  answer(id: string, option: string, feedback?: string) {
    const m = this.pending.get(id);
    if (!m) return;
    this.pending.delete(id);
    const setMode = (mode: string) => ({ updatedPermissions: [{ type: 'setMode', mode, destination: 'session' }] });
    const response = option === 'deny' ? { behavior: 'deny', message: 'The person declined this.' }
      : option === 'keep' ? { behavior: 'deny', message: feedback
        ? `The person wants changes to the plan:\n\n${feedback}\n\nRevise the plan accordingly and present it again with your plan tool.`
        : 'The person wants to keep planning. Wait for their feedback, then present the revised plan.' }
      : option === 'go' ? { behavior: 'allow', updatedInput: m.request.input, ...setMode(this.auto ? 'auto' : 'acceptEdits') }
      : option === 'go-ask' ? { behavior: 'allow', updatedInput: m.request.input, ...setMode('default') }
      : { behavior: 'allow', updatedInput: m.request.input, ...(option === 'always' ? { updatedPermissions: m.request.permission_suggestions } : {}) };
    this.write({ type: 'control_response', response: { subtype: 'success', request_id: m.request_id, response } });
  }
  close() { this.closed = true; this.child.stdin?.end(); this.child.kill(); }
}

// An agent that speaks ACP: JSON-RPC over stdio. Tried with the Claude ACP adapter in scratch/acp-prototype/.
export class AcpAgent implements Agent {
  private child: ChildProcess;
  private nextId = 1;
  private waiting = new Map<number, (r: any) => void>();
  private pending = new Map<string, number>();   // permission id -> the JSON-RPC id to answer
  private session: Promise<string>;
  private textOpen = false;
  private closed = false;
  private loading = false;                       // a saved session is being loaded: its history is not new
  constructor(cwd: string, private emit: (e: AgentEvent) => void, command: string[], resume?: string, mark?: string, extra?: Record<string, string>) {
    this.child = spawn(command[0], command.slice(1), { cwd, env: { ...env(mark), ...extra }, stdio: ['pipe', 'pipe', 'pipe'] });
    let err = '';
    this.child.stderr!.on('data', d => { err = (err + d).slice(-2000); });
    this.child.on('error', e => emit({ kind: 'error', message: `Could not start the agent: ${e.message}` }));
    this.child.on('exit', code => { if (code && !this.closed) emit({ kind: 'error', message: `The agent stopped (exit code ${code}).${err ? '\n' + err.trim() : ''}` }); });
    lines(this.child, m => this.receive(m));
    this.session = (async () => {
      const init = await this.request('initialize', { protocolVersion: 1, clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false } });
      if (resume && init?.agentCapabilities?.loadSession) {
        // The agent sends the whole earlier conversation back before it answers; the app has it already.
        this.loading = true;
        await this.request('session/load', { sessionId: resume, cwd, mcpServers: [] });
        this.loading = false;
        return resume;
      }
      const s = await this.request('session/new', { cwd, mcpServers: [] });
      emit({ kind: 'session', id: s.sessionId });
      return s.sessionId as string;
    })();
    this.session.catch(e => emit({ kind: 'error', message: `The agent did not start a session: ${e?.message ?? e}` }));
  }
  private write(m: unknown) { if (this.child.stdin?.writable) this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...m as object }) + '\n'); }
  private request(method: string, params: unknown): Promise<any> {
    return new Promise((ok, fail) => {
      const id = this.nextId++;
      this.waiting.set(id, r => r.error ? fail(new Error(r.error.message)) : ok(r.result));
      this.write({ id, method, params });
    });
  }
  private endText() { if (this.textOpen) { this.textOpen = false; this.emit({ kind: 'text-end' }); } }
  private receive(m: any) {
    if (m.id !== undefined && !m.method) { this.waiting.get(m.id)?.(m); this.waiting.delete(m.id); return; }
    if (m.method === 'session/update') {
      if (this.loading) return;
      const u = m.params.update;
      if (u.sessionUpdate === 'agent_message_chunk' && u.content?.type === 'text') { this.textOpen = true; this.emit({ kind: 'text', text: u.content.text }); }
      else if (u.sessionUpdate === 'tool_call' || u.sessionUpdate === 'tool_call_update') {
        this.endText();
        const status = u.status === 'completed' ? 'done' : u.status === 'failed' ? 'failed' : 'running';
        this.emit({ kind: 'tool', id: u.toolCallId, title: u.title ?? '', status });
      }
      return;
    }
    if (m.method === 'session/request_permission') {
      this.endText();
      const id = 'p' + m.id;
      this.pending.set(id, m.id);
      this.emit({ kind: 'permission', id, title: m.params.toolCall?.title ?? 'The agent asks to go on', detail: '',
        options: m.params.options.map((o: any) => ({ id: o.optionId, label: o.name })) });
      return;
    }
    if (m.id !== undefined) this.write({ id: m.id, error: { code: -32601, message: 'not offered by this client' } });
  }
  send(text: string) {
    this.session.then(sessionId => this.request('session/prompt', { sessionId, prompt: [{ type: 'text', text }] }))
      .then(r => { this.endText(); this.emit({ kind: 'done', stop: r?.stopReason ?? 'end_turn' }); })
      .catch(e => this.emit({ kind: 'error', message: String(e?.message ?? e) }));
  }
  stop() { this.session.then(sessionId => this.write({ method: 'session/cancel', params: { sessionId } })); }
  answer(id: string, option: string) {
    const rpc = this.pending.get(id);
    if (rpc === undefined) return;
    this.pending.delete(id);
    this.write({ id: rpc, result: { outcome: { outcome: 'selected', optionId: option } } });
  }
  close() { this.closed = true; this.child.stdin?.end(); this.child.kill(); }
}

// `mark` is what git writes in its reflog for every commit the agent makes, which tells them from the commits of
// whatever else works in the same folder.
export function startAgent(info: AgentInfo, cwd: string, emit: (e: AgentEvent) => void, resume?: string, mode: Mode = 'default', auto = false, opts: ModelOpts = {}, mark?: string): Agent {
  if (info.protocol === 'claude') return new ClaudeAgent(cwd, emit, resume, info.command, mode, auto, opts, mark);
  const asks = mode === 'ask' || (mode === 'default' && !auto);
  return new AcpAgent(cwd, emit, info.command, resume, mark, { ...info.env, ...(asks ? info.askEnv : {}) });
}
