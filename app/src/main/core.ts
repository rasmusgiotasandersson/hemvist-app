// The app's line to the core's Python (python/core_bridge.py): one long-running process, started on first use and
// restarted if it ends, answering table-formula and link requests in order.
import path from 'node:path';
import { spawn, type ChildProcess } from 'node:child_process';
import readline from 'node:readline';

export class Core {
  private child: ChildProcess | null = null;
  private next = 1;
  private waiting = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>();
  constructor(private appRoot: string, private uv = 'uv') {}

  private start() {
    const child = spawn(this.uv, ['run', '--no-project', '--python', '3.12', path.join(this.appRoot, 'python', 'core_bridge.py')],
      { cwd: this.appRoot, stdio: ['pipe', 'pipe', 'pipe'] });
    let err = '';
    child.stderr!.on('data', b => { err = (err + b).slice(-4000); });
    readline.createInterface({ input: child.stdout! }).on('line', line => {
      let m: any; try { m = JSON.parse(line); } catch { return; }
      const w = this.waiting.get(m.id); if (!w) return;
      this.waiting.delete(m.id);
      m.ok ? w.resolve(m.result) : w.reject(new Error(m.error));
    });
    child.on('exit', code => {
      if (this.child === child) this.child = null;
      for (const w of this.waiting.values()) w.reject(new Error(`the core helper stopped (${code}): ${err.slice(-500)}`));
      this.waiting.clear();
    });
    this.child = child;
  }

  call<T = any>(op: string, args: Record<string, unknown>): Promise<T> {
    if (!this.child) this.start();
    const id = this.next++;
    return new Promise((resolve, reject) => {
      this.waiting.set(id, { resolve, reject });
      this.child!.stdin!.write(JSON.stringify({ id, op, args }) + '\n');
    });
  }

  stop() { this.child?.kill(); this.child = null; }
}
