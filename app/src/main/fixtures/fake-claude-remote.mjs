#!/usr/bin/env node
// Stands in for interactive `claude --remote-control`, for tests: draws a little, then the remote's address, then waits.
process.stdout.write('\x1b[2J\x1b[1;1H Claude Code\r\n connecting…\r\n');
setTimeout(() => process.stdout.write('\x1b[32m/remote-control is active\x1b[0m · Continue at https://claude.ai/code/session_01Test123\r\n'), 200);
setInterval(() => {}, 1000);
