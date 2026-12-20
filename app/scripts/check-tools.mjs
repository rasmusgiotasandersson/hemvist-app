// Runs before `npm start` and `npm run dev` (see package.json): checks that the tools the app needs are installed, and
// says how to get the missing ones. It installs nothing. Node is checked against `engines` in package.json.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const pkg = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '..', 'package.json'), 'utf8'));
const need = (pkg.engines?.node ?? '>=22.12.0').replace(/^>=/, '');
const atLeast = (have, want) => {
  const a = have.split('.').map(Number), b = want.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  return true;
};
if (process.platform === 'win32') {
  console.error('\nHemvist runs on Windows through WSL (the Windows Subsystem for Linux, a Linux that runs inside Windows).\nInstall it once with `wsl --install`, open its terminal, and run this from there: https://learn.microsoft.com/windows/wsl/install\n');
  process.exit(1);
}
const os = process.platform === 'darwin' ? 'macos' : 'linux';
const how = {
  node: { macos: 'brew install node', linux: 'https://nodejs.org/en/download (or your package manager)' },
  git: { macos: 'git --version, and accept the offer to install Apple\'s tools (or brew install git)', linux: 'sudo apt install git (or your package manager)' },
  uv: { macos: 'brew install uv', linux: 'curl -LsSf https://astral.sh/uv/install.sh | sh' },
};
const has = (cmd) => { try { execFileSync(cmd, ['--version'], { stdio: 'ignore' }); return true; } catch { return false; } };

const missing = [];
if (!atLeast(process.versions.node, need)) missing.push(['node', `Node ${need} or newer (this is ${process.versions.node})`]);
if (!has('git')) missing.push(['git', 'git']);
if (!has('uv')) missing.push(['uv', 'uv']);

if (missing.length) {
  console.error('\nHemvist needs a few tools that are not set up on this computer:\n');
  for (const [k, what] of missing) console.error(`  - ${what}: ${how[k][os]}`);
  console.error('\nInstall them, open a new terminal window, and run this again. The README has the full list, an AI coding agent included.\n');
  process.exit(1);
}
