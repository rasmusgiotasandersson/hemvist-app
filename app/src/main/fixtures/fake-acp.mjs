// Stands in for an ACP agent, for tests: a session, one prompt turn with text, a tool call that asks permission, and its end.
import readline from 'node:readline';
const out = m => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n');
let promptId;
readline.createInterface({ input: process.stdin }).on('line', line => {
  const m = JSON.parse(line);
  if (m.method === 'initialize') out({ id: m.id, result: { protocolVersion: 1, agentCapabilities: { loadSession: true } } });
  else if (m.method === 'session/load') {
    // As real agents do: the earlier conversation comes back first, then the answer. The text shows what env it got.
    out({ method: 'session/update', params: { sessionId: 'acp-1', update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: 'Old reply.' } } } });
    out({ id: m.id, result: {} });
  }
  else if (m.method === 'session/new') out({ id: m.id, result: { sessionId: 'acp-1' } });
  else if (m.method === 'session/prompt') {
    promptId = m.id;
    const update = u => out({ method: 'session/update', params: { sessionId: 'acp-1', update: u } });
    update({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: 'On it.' } });
    if (process.env.FAKE_MODE) update({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: ` (${process.env.FAKE_MODE})` } });
    update({ sessionUpdate: 'tool_call', toolCallId: 'c1', title: 'Edit a.txt', status: 'pending' });
    out({ id: 900, method: 'session/request_permission', params: { sessionId: 'acp-1', toolCall: { title: 'Edit a.txt' }, options: [{ optionId: 'yes', name: 'Allow', kind: 'allow_once' }, { optionId: 'no', name: 'Reject', kind: 'reject_once' }] } });
  } else if (m.id === 900) {
    const ok = m.result.outcome.optionId === 'yes';
    out({ method: 'session/update', params: { sessionId: 'acp-1', update: { sessionUpdate: 'tool_call_update', toolCallId: 'c1', status: ok ? 'completed' : 'failed' } } });
    out({ id: promptId, result: { stopReason: 'end_turn' } });
  }
});
