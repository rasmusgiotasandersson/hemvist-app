// The entry of an agent's host process (agenthost.ts): Hemvist's own program run as plain Node, detached from the app,
// told in its environment which file says what to run.
import fs from 'node:fs';
import { serve, SPEC_ENV, type HostSpec } from './agenthost';

const spec: HostSpec = JSON.parse(fs.readFileSync(process.env[SPEC_ENV]!, 'utf8'));
fs.rmSync(process.env[SPEC_ENV]!);
// Neither is for the agent or what it runs.
delete process.env[SPEC_ENV];
delete process.env.ELECTRON_RUN_AS_NODE;

const host = serve(spec);
process.on('SIGTERM', host.close);
process.on('SIGINT', host.close);
