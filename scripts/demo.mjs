import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const bin = join(root, 'bin', 'oracle-forge.mjs');
const ex = join(root, 'examples', '01-csv-escape');
const exam = join(ex, '.forge', 'exam.json');

function run(args, expect) {
  const r = spawnSync(process.execPath, [bin, ...args], { cwd: root, stdio: 'inherit' });
  if (r.status !== expect) {
    console.error('demo: command expected exit ' + expect + ' but got ' + r.status);
    process.exit(r.status ?? 1);
  }
}

if (!existsSync(exam)) {
  run(['seal', '--old', 'node examples/01-csv-escape/old.mjs', '--seeds', 'examples/01-csv-escape/seeds.jsonl',
    '--cases', '60', '--seed', '9', '--out', 'examples/01-csv-escape/.forge', '--name', 'csv field rewrite'], 0);
}

console.log('\n=== demo 1/2: the original ===');
console.log('A parser rewrite passes the seeds; the sealed exam catches its hidden quote bug.\n');
run(['judge', '--exam', exam, '--new', 'node examples/01-csv-escape/new.mjs'], 1);

console.log('\n=== demo 2/2: the fix ===');
console.log('After fixing double-quote escaping, the candidate passes the same exam.\n');
run(['judge', '--exam', exam, '--new', 'node examples/01-csv-escape/fixed.mjs'], 0);

console.log('\nDEMO OK — caught the rewrite (exit 1), then passed the fixed candidate (exit 0).');
