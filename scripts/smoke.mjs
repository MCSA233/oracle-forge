import { generateCases } from '../src/generate.mjs';
import { readSeeds } from '../src/exam.mjs';
const s = await readSeeds('examples/01-csv-escape/seeds.jsonl');
const g = generateCases(s, { count: 60, seed: '7' });
console.log(g.generated, g.categories);
console.log('quote cases:', g.cases.filter(c => c.input === '"').length);
console.log(g.cases.slice(0, 20).map(c => JSON.stringify(c.input)).join(' | '));
const g2 = generateCases(s, { count: 60, seed: '7' });
console.log('deterministic:', JSON.stringify(g2.cases) === JSON.stringify(g.cases));
