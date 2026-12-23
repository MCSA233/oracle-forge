import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const bin = join(root, 'bin', 'oracle-forge.mjs');
const ex = join(root, 'examples', '02-config-normalize');
const exam = join(ex, '.forge', 'exam.json');

function run(args, expect) {
  const r = spawnSync(process.execPath, [bin, ...args], { cwd: root, stdio: 'inherit' });
  if (r.status !== expect) { console.error('demo2: expected exit ' + expect + ' but got ' + r.status); process.exit(r.status ?? 1); }
}
if (!existsSync(exam)) {
  run(['seal', '--old', 'node examples/02-config-normalize/old.mjs', '--seeds', 'examples/02-config-normalize/seeds.jsonl',
    '--cases', '60', '--seed', '19', '--out', 'examples/02-config-normalize/.forge', '--name', 'config normalizer rewrite'], 0);
}
console.log('\n=== demo 2/2: structured seed / config normalizer ===');
console.log('A rewrite turns missing active into false via Boolean(undefined). The sealed exam catches it and shrinks to {} unseen.\n');
run(['judge', '--exam', exam, '--new', 'node examples/02-config-normalize/new.mjs'], 1);
console.log('\n=== demo 2/2: the fix ===');
run(['judge', '--exam', exam, '--new', 'node examples/02-config-normalize/fixed.mjs'], 0);
console.log('\nDEMO2 OK — missing-field default caught and shrunk to {}.');
