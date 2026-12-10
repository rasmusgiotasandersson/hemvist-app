// Drives the person's own `claude` program in its streaming mode (stream-json in and out), to see what the chat
// panel gets: text, tool calls, a permission request answered over stdio, and the turn's result.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';

const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-stream-'));
const args = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--include-partial-messages',
  '--permission-mode', 'manual', '--permission-prompt-tool', 'stdio'];
const c = spawn('claude', args, { cwd, stdio: ['pipe', 'pipe', 'pipe'] });
c.stderr.on('data', d => process.stdout.write('[stderr] ' + d));
const send = m => c.stdin.write(JSON.stringify(m) + '\n');
const log = (...a) => console.log(new Date().toISOString().slice(11, 23), ...a);
const seen = {};
readline.createInterface({ input: c.stdout }).on('line', line => {
  let m; try { m = JSON.parse(line); } catch { return log('non-JSON', line.slice(0, 100)); }
  const k = m.type + (m.subtype ? '/' + m.subtype : '') + (m.event?.type ? ':' + m.event.type : '');
  seen[k] = (seen[k] || 0) + 1;
  if (m.type === 'stream_event') { if (m.event?.delta?.text) process.stdout.write(m.event.delta.text); return; }
  if (m.type === 'control_request') {
    log('CONTROL', JSON.stringify(m).slice(0, 300));
    if (m.request?.subtype === 'can_use_tool') send({ type: 'control_response', response: { subtype: 'success', request_id: m.request_id, response: { behavior: 'allow', updatedInput: m.request.input } } });
    return;
  }
  if (m.type === 'assistant') for (const b of m.message.content) if (b.type === 'tool_use') log('tool_use', b.name, JSON.stringify(b.input).slice(0, 100));
  if (m.type === 'system' && m.subtype === 'init') log('init session', m.session_id, 'model', m.model, 'permissionMode', m.permissionMode);
  if (m.type === 'result') { log('\nresult', m.subtype, 'is_error', m.is_error, '| hello.txt:', fs.existsSync(path.join(cwd, 'hello.txt'))); log('seen', JSON.stringify(seen)); c.kill(); process.exit(0); }
});
send({ type: 'user', message: { role: 'user', content: [{ type: 'text', text: 'Create a file hello.txt containing the word hi. Reply with one word when done.' }] } });
setTimeout(() => { log('timeout; seen', JSON.stringify(seen)); c.kill(); process.exit(1); }, 120000);
