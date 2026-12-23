import { readdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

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
if (process.argv.includes('--save')) writeFileSync(join(root, 'docs', 'loc-' + (process.argv[2] || 'current') + '.json'), JSON.stringify(out, null, 2) + '\n');
