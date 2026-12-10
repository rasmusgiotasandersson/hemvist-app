// The app's entry. Hemvist launches each deliverable as a process of its own from the same program, marked by FLAG on
// its command line; that process runs only the deliverable (standalone.ts), and every other start is Hemvist itself.
import { FLAG } from './deliverables';
import { run } from './standalone';

const arg = process.argv.find(a => a.startsWith(FLAG));
if (arg) run(arg);
else void import('./hemvist');
