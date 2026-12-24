import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const steps = [
  ['tests', process.execPath, ['--test'], 240000],
  ['LOC gate (<= 50%)', process.execPath, ['scripts/loc.mjs', '--check'], 30000],
  ['docs/link check', process.execPath, ['scripts/check-links.mjs'], 30000],
  ['CSV detection sweep', process.execPath, ['scripts/eval-csv-detection.mjs'], 30000],
  ['config detection sweep', process.execPath, ['scripts/eval-config-detection.mjs'], 30000],
  ['visual assets', process.execPath, ['scripts/check-visual.mjs'], 30000],
  ['demo 1 (CSV quote)', process.execPath, ['scripts/demo.mjs'], 180000],
  ['demo 2 (config default)', process.execPath, ['scripts/demo2.mjs'], 180000],
];
let failed = 0;
for (const [name, cmd, args, timeout] of steps) {
  console.log('\n===== ' + name + ' =====');
  const r = spawnSync(cmd, args, { cwd: root, stdio: 'inherit', timeout });
  if (r.status !== 0) { console.error('VERIFY FAIL: ' + name + ' (status ' + r.status + ')'); failed = 1; }
}
console.log(failed ? '\nVERIFY FAILED' : '\nVERIFY OK - tests, LOC gate, detection sweeps, visuals, demos all passed');
process.exit(failed);
