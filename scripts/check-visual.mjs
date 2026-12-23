import { readFileSync, existsSync } from 'node:fs';
const h = readFileSync('docs/demo-report.html', 'utf8');
const bad = ['${', 'undefined', 'NaN'];
for (const b of bad) { if (h.includes(b)) { console.error('bad marker', b); process.exit(1); } }
for (const good of ['4 / 60', '16 → 4', '2256e5ad', 'PASS', '60 / 60']) if (!h.includes(good)) { console.error('missing', good); process.exit(1); }
if (!existsSync('docs/hero.svg') || !existsSync('docs/demo-report.png')) { console.error('missing visual asset'); process.exit(1); }
console.log('VISUAL_OK', h.length);
