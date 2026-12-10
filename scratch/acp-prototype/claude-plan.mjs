// Claude Code's plan mode in its streaming mode: which tool calls ask permission, and how the finished plan arrives.
import { spawn } from 'node:child_process';
import readline from 'node:readline';
const c = spawn('claude', ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose',
  '--permission-mode', 'plan', '--permission-prompt-tool', 'stdio'], { cwd: process.argv[2], stdio: ['pipe', 'pipe', 'pipe'] });
const send = m => c.stdin.write(JSON.stringify(m) + '\n');
readline.createInterface({ input: c.stdout }).on('line', line => {
  let m; try { m = JSON.parse(line); } catch { return; }
  if (m.type === 'system' && m.subtype === 'init') console.log('init permissionMode', m.permissionMode);
  if (m.type === 'assistant') for (const b of m.message.content) {
    if (b.type === 'tool_use') console.log('TOOL', b.name, JSON.stringify(b.input).slice(0, 160));
    if (b.type === 'text') console.log('TEXT', b.text.slice(0, 200).replace(/\n/g, ' '));
  }
  if (m.type === 'control_request') {
    const r = m.request;
    console.log('ASK', r.subtype, r.tool_name, JSON.stringify(r.input).slice(0, 300), 'suggestions:', JSON.stringify(r.permission_suggestions ?? null).slice(0, 200));
    // Deny leaving plan mode so nothing gets changed; allow anything else (reads).
    const allow = r.tool_name !== 'ExitPlanMode';
    send({ type: 'control_response', response: { subtype: 'success', request_id: m.request_id, response: allow ? { behavior: 'allow', updatedInput: r.input } : { behavior: 'deny', message: 'Not now, this is a test.' } } });
  }
  if (m.type === 'result') { console.log('RESULT', m.subtype); c.kill(); process.exit(0); }
});
send({ type: 'user', message: { role: 'user', content: [{ type: 'text', text: 'Use the shell to count the lines of PLAN.md with wc -l, and read it. Then propose a short plan (two points) for adding a "Later" item about dark-mode screenshots. Keep it very brief.' }] } });
setTimeout(() => { console.log('timeout'); c.kill(); process.exit(1); }, 150000);
