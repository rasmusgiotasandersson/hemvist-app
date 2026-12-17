// Drives one agent through the Agent Client Protocol (ACP) over stdio, with plain JSON-RPC and no SDK, to see what
// the app would get: streamed text, tool calls, a permission request answered, and a cancelled turn.
// Usage: node run.mjs <adapter command...>   e.g. node run.mjs npx claude-agent-acp
// For Codex: CODEX_PATH=$(which codex) INITIAL_AGENT_MODE=read-only node run.mjs npx -y @agentclientprotocol/codex-acp@2.16.1
// It ends by starting the adapter again and loading the session, to see what comes back.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';

const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'acp-proto-'));
const [cmd, ...args] = process.argv.slice(2);
const start = () => spawn(cmd, args, { cwd, stdio: ['pipe', 'pipe', 'inherit'] });
let agent = start();
let nextId = 1;
const pending = new Map();
const seen = {};
const send = m => agent.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n');
const request = (method, params) => new Promise((ok, fail) => { const id = nextId++; pending.set(id, { ok, fail }); send({ id, method, params }); });
const log = (...a) => console.log(new Date().toISOString().slice(11, 23), ...a);
let onUpdate = () => {};

const listen = () => readline.createInterface({ input: agent.stdout }).on('line', line => {
  let m; try { m = JSON.parse(line); } catch { return log('non-JSON:', line.slice(0, 120)); }
  if (m.id !== undefined && !m.method) {                               // a response to us
    const p = pending.get(m.id); pending.delete(m.id);
    return m.error ? p.fail(m.error) : p.ok(m.result);
  }
  if (m.method === 'session/update') {
    const u = m.params.update, k = u.sessionUpdate;
    seen[k] = (seen[k] || 0) + 1;
    if (k === 'agent_message_chunk') process.stdout.write(u.content?.text ?? '');
    else log('update', k, u.title ?? u.status ?? '', u.kind ?? '');
    return onUpdate(u);
  }
  if (m.method === 'session/request_permission') {                     // the agent asks us; we allow once
    seen.permission = (seen.permission || 0) + 1;
    const opt = m.params.options.find(o => o.kind === 'allow_once') ?? m.params.options[0];
    log('permission asked for', m.params.toolCall?.title, '| options:', m.params.options.map(o => o.kind).join(', '), '| answering', opt.kind);
    return send({ id: m.id, result: { outcome: { outcome: 'selected', optionId: opt.optionId } } });
  }
  log('agent called', m.method);                                       // fs/terminal calls: we offered none
  if (m.id !== undefined) send({ id: m.id, error: { code: -32601, message: 'not offered' } });
});
listen();

const init = await request('initialize', { protocolVersion: 1, clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false } });
log('initialize:', JSON.stringify({ protocolVersion: init.protocolVersion, agentInfo: init.agentInfo, authMethods: init.authMethods?.map(a => a.id), loadSession: init.agentCapabilities?.loadSession }));
const { sessionId, modes, models } = await request('session/new', { cwd, mcpServers: [] });
log('session', sessionId, '| modes:', modes?.availableModes?.map(m => m.id).join(', '), '| models:', models?.availableModels?.map(m => m.modelId).join(', '));

if (modes?.availableModes?.some(m => m.id === 'default')) { await request('session/set_mode', { sessionId, modeId: 'default' }); log('mode set to default, so edits ask first'); }
log('--- turn 1: a file write, which should ask permission');
const r1 = await request('session/prompt', { sessionId, prompt: [{ type: 'text', text: 'Create a file hello.txt containing the word hi. Reply with one word when done.' }] });
log('\nturn 1 stopped:', r1.stopReason, '| hello.txt exists:', fs.existsSync(path.join(cwd, 'hello.txt')));

log('--- turn 2: cancelled at the first update');
onUpdate = () => { onUpdate = () => {}; log('cancelling'); send({ method: 'session/cancel', params: { sessionId } }); };
const r2 = await request('session/prompt', { sessionId, prompt: [{ type: 'text', text: 'Write the numbers from 1 to 200, one per line.' }] });
log('\nturn 2 stopped:', r2.stopReason);

log('updates seen:', JSON.stringify(seen));
agent.kill();

log('--- resume: a new process loads the session');
for (const k of Object.keys(seen)) delete seen[k];
agent = start();
listen();
await request('initialize', { protocolVersion: 1, clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false } });
await request('session/load', { sessionId, cwd, mcpServers: [] });
log('\nreplayed before the load answered:', JSON.stringify(seen));
await new Promise(ok => setTimeout(ok, 2000));
log('\nreplayed on load:', JSON.stringify(seen));
const r3 = await request('session/prompt', { sessionId, prompt: [{ type: 'text', text: 'Which file did you create first? Answer with its name only.' }] });
log('\nturn 3 stopped:', r3.stopReason);
agent.kill();
process.exit(0);
