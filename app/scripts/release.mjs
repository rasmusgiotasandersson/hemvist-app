// npm run release: builds Hemvist, packages it as an app of its own and installs it, for everyday use apart from the
// copy being developed (npm run dev), which keeps its own data folder and can restart without touching this one.
// macOS only for now: it makes Hemvist.app and puts it in ~/Applications, replacing an earlier one. Unsigned, as a
// build made on this computer for this computer; signing and release builds for others are still open (PROJECT.md).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { packager } from '@electron/packager';

const root = path.resolve(import.meta.dirname, '..');
if (process.platform !== 'darwin') { console.error('npm run release makes a macOS app; on other systems run the app with `npm start` for now.'); process.exit(1); }
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const run = (cmd, args) => execFileSync(cmd, args, { cwd: root, stdio: 'inherit' });

run('npm', ['run', 'build']);

// The Dock icon, made from resources/icon.png in the sizes macOS asks for.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hemvist-release-'));
const set = path.join(tmp, 'Hemvist.iconset');
fs.mkdirSync(set);
for (const n of [16, 32, 128, 256, 512]) {
  execFileSync('sips', ['-z', String(n), String(n), 'resources/icon.png', '--out', path.join(set, `icon_${n}x${n}.png`)], { cwd: root, stdio: 'ignore' });
  execFileSync('sips', ['-z', String(n * 2), String(n * 2), 'resources/icon.png', '--out', path.join(set, `icon_${n}x${n}@2x.png`)], { cwd: root, stdio: 'ignore' });
}
execFileSync('iconutil', ['-c', 'icns', set, '-o', path.join(tmp, 'Hemvist.icns')]);

// What the app needs at run time, and nothing else: the build, the core bridge, the icon and the one package the
// main process loads (the pages have theirs built in). A plain folder rather than an archive, since uv runs the core
// bridge from it as an ordinary file.
const KEEP = ['/package.json', '/out', '/python', '/resources', '/node_modules', '/node_modules/smol-toml'];
const [out] = await packager({
  dir: root, out: path.join(tmp, 'dist'), name: 'Hemvist', platform: 'darwin', arch: process.arch,
  appBundleId: 'io.github.hemvist', appVersion: pkg.version, icon: path.join(tmp, 'Hemvist.icns'), overwrite: true,
  asar: false, prune: false,
  ignore: p => !!p && !KEEP.some(k => p === k || (k !== '/node_modules' && p.startsWith(k + '/'))),
});

const dest = path.join(os.homedir(), 'Applications', 'Hemvist.app');
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.rmSync(dest, { recursive: true, force: true });
execFileSync('ditto', [path.join(out, 'Hemvist.app'), dest]);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\nInstalled ${dest} (version ${pkg.version}, built from ${execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root }).toString().trim()}). Quit Hemvist and open it again to use it.`);
