// Stands in for `claude` in its streaming mode, for tests: one turn with text, a tool call that asks permission, and a result.
import readline from 'node:readline';
const out = m => process.stdout.write(JSON.stringify(m) + '\n');
const mode = process.argv[process.argv.indexOf('--permission-mode') + 1];
if (mode === 'auto' && process.env.FAKE_NO_AUTO) { process.stderr.write('auto mode is not available for this account\n'); process.exit(1); }
out({ type: 'system', subtype: 'init', session_id: 'sess-1', permissionMode: mode });
readline.createInterface({ input: process.stdin }).on('line', line => {
  const m = JSON.parse(line);
  if (m.type === 'user' && /which mode/.test(JSON.stringify(m))) {   // say back the mode it was started in
    out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: mode } } });
    out({ type: 'result', subtype: 'success' });
  } else if (m.type === 'user' && /plan/.test(JSON.stringify(m))) {     // plan mode: ask to leave it with a plan
    out({ type: 'control_request', request_id: 'r2', request: { subtype: 'can_use_tool', tool_name: 'ExitPlanMode', input: { plan: '1. Do it.' } } });
  } else if (m.type === 'control_response' && m.response.request_id === 'r2') {   // say back what the answer was
    const r = m.response.response;
    out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: r.behavior + ' ' + (r.updatedPermissions?.[0]?.mode ?? '') } } });
    out({ type: 'result', subtype: 'success' });
  } else if (m.type === 'user') {
    out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Writ' } } });
    out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'ing.' } } });
    out({ type: 'stream_event', event: { type: 'content_block_stop' } });
    out({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 't1', name: 'Write', input: { file_path: 'a.txt' } }] } });
    out({ type: 'control_request', request_id: 'r1', request: { subtype: 'can_use_tool', tool_name: 'Write', input: { file_path: 'a.txt' } } });
  } else if (m.type === 'control_response') {
    const allowed = m.response.response.behavior === 'allow';
    out({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't1', is_error: !allowed }] } });
    out({ type: 'result', subtype: 'success' });
  }
});
