// Exploratory evaluation on the CSV escape demo: how often does a 60-case sealed exam
// contain at least one divergence from the buggy rewrite, across generator seeds?
import { generateCases } from '../src/generate.mjs';
import { readSeeds } from '../src/exam.mjs';

const seeds = await readSeeds('examples/01-csv-escape/seeds.jsonl');
const oldCsv = s => { if (typeof s !== 'string') return null; return /[",\r\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s; };
const buggy = s => { if (typeof s !== 'string') return null; return /[",\r\n]/.test(s) ? '"' + s + '"' : s; };
let hits=0; const firstLens=[];
for (let i=1;i<=200;i++) {
  const g=generateCases(seeds,{count:60,seed:String(i)});
  const idx=g.cases.findIndex(c=>oldCsv(c.input)!==buggy(c.input));
  if (idx>=0) { hits++; firstLens.push(JSON.stringify(g.cases[idx].input).length); }
}
console.log('CSV demo · generator seeds 1..200 · 60 cases each');
console.log('exams containing at least one divergence: '+hits+'/200');
console.log('first-mismatch JSON length: min '+Math.min(...firstLens)+', median '+firstLens.sort((a,b)=>a-b)[Math.floor(firstLens.length/2)]+', max '+Math.max(...firstLens));
console.log('NOTE: this is a bounded micro-benchmark on one synthetic fixture, not a general detection rate.');
