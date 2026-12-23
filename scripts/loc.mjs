import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const dirs = ['src', 'bin'];
const files = [];
for (const d of dirs) for (const f of readdirSync(join(root, d)).filter(f => f.endsWith('.mjs')).sort()) files.push(join(d, f));
let total = 0, nonblank = 0;
const rows = [];
for (const f of files) {
  const s = readFileSync(join(root, f), 'utf8');
  const lines = s.split('\n');
  const nb = lines.filter(x => x.trim()).length;
  total += lines.length; nonblank += nb;
  rows.push({ file: f, lines: lines.length, nonblank: nb });
}
const out = { measuredAt: new Date().toISOString(), files: rows, totalLines: total, nonblankLines: nonblank };
console.log(JSON.stringify(out, null, 2));
const saveAt = process.argv.indexOf('--save');
if (saveAt >= 0) writeFileSync(join(root, 'docs', 'loc-' + (process.argv[saveAt + 1] || 'current') + '.json'), JSON.stringify(out, null, 2) + '\n');
if (process.argv.includes('--check')) {
  const base = JSON.parse(readFileSync(join(root, 'docs', 'loc-v0.1.json'), 'utf8'));
  const pass = out.nonblankLines * 2 <= base.nonblankLines && out.totalLines * 2 <= base.totalLines;
  console.log('LOC GATE ' + (pass ? 'PASS' : 'FAIL') + ': v0.1 ' + base.nonblankLines + ' -> current ' + out.nonblankLines + ' nonblank; v0.1 ' + base.totalLines + ' -> current ' + out.totalLines + ' total (need <=50%)');
  process.exitCode = pass ? 0 : 1;
}
