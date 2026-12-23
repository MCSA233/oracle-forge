// Exploratory evaluation on the structured config-normalize demo (second fixture).
import { generateCases } from '../src/generate.mjs';
import { readSeeds } from '../src/exam.mjs';
const seeds = await readSeeds('examples/02-config-normalize/seeds.jsonl');
function old(x) { if (x === null || typeof x !== 'object' || Array.isArray(x)) return null; const tags = Array.isArray(x.tags) ? [...new Set(x.tags.filter(t => typeof t === 'string'))] : []; return { name: typeof x.name === 'string' ? x.name.trim() : '', tags, active: x.active !== false, limit: Number.isInteger(x.limit) && x.limit >= 1 && x.limit <= 100 ? x.limit : 20 }; }
function neu(x) { if (x === null || typeof x !== 'object' || Array.isArray(x)) return null; const tags = Array.isArray(x.tags) ? [...new Set(x.tags.filter(t => typeof t === 'string'))] : []; const n = Number(x.limit); return { name: String(x.name ?? '').trim(), tags, active: Boolean(x.active), limit: Number.isFinite(n) && n >= 1 ? Math.min(100, Math.floor(n)) : 20 }; }
let hits = 0; const firstLens = [];
for (let i = 1; i <= 200; i++) {
  const g = generateCases(seeds, { count: 60, seed: String(i) });
  const idx = g.cases.findIndex(c => { const a = old(c.input), b = neu(c.input); return a !== null && b !== null && JSON.stringify(a) !== JSON.stringify(b); });
  if (idx >= 0) { hits++; firstLens.push(JSON.stringify(g.cases[idx].input).length); }
}
firstLens.sort((a, b) => a - b);
console.log('Config demo · generator seeds 1..200 · 60 cases each');
console.log('exams containing at least one divergence: ' + hits + '/200');
console.log('first-mismatch JSON length: min ' + Math.min(...firstLens) + ', median ' + firstLens[Math.floor(firstLens.length / 2)] + ', max ' + Math.max(...firstLens));
console.log('NOTE: bounded micro-benchmark on one synthetic fixture, not a general detection rate.');
