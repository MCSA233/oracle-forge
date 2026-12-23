import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCases, typeOf, BOUNDARY_STR } from '../src/generate.mjs';
import { canonical, sameValue } from '../src/util.mjs';

const seeds=[{name:'Alice',n:3},{name:'Bob, Jr.',n:-1},['x',1],'plain',null,true];

test('generator includes every seed first and reaches requested count', () => {
  const g=generateCases(seeds,{count:80,seed:'s'});
  assert.equal(g.generated,80);
  assert.equal(g.cases.length,80);
  assert.deepEqual(g.cases.slice(0,seeds.length).map(c=>c.input),seeds);
  assert.ok(g.cases.slice(0,seeds.length).every(c=>c.category==='seed'));
  assert.equal(Object.values(g.categories).reduce((a,b)=>a+b,0),80);
});

test('generator is deterministic and seed-sensitive', () => {
  const a=generateCases(seeds,{count:70,seed:'s'});
  const b=generateCases(seeds,{count:70,seed:'s'});
  const c=generateCases(seeds,{count:70,seed:'other'});
  assert.deepEqual(a.cases.map(x=>canonical(x.input)), b.cases.map(x=>canonical(x.input)));
  assert.notDeepEqual(a.cases.map(x=>canonical(x.input)), c.cases.map(x=>canonical(x.input)));
});

test('all generated inputs are unique canonical JSON and include boundary classes', () => {
  const g=generateCases(seeds,{count:200,seed:'s'});
  assert.equal(new Set(g.cases.map(c=>canonical(c.input))).size, g.cases.length);
  for (const c of g.cases) assert.doesNotThrow(()=>canonical(c.input));
  for (const cat of ['boundary','mutation','type']) assert.ok(g.categories[cat] > 0, cat);
  assert.ok(g.cases.some(c=>typeof c.input==='string' && c.input===''));
  assert.ok(g.cases.some(c=>typeof c.input==='number' && Number.isFinite(c.input)));
  assert.ok(g.cases.some(c=>Array.isArray(c.input)));
});

test('generator handles more seeds than requested count without losing seeds', () => {
  const g=generateCases(seeds,{count:2,seed:'x'});
  assert.equal(g.generated,seeds.length);
  assert.deepEqual(g.cases.map(c=>c.input),seeds);
});

test('objects with __proto__ key do not pollute prototypes', () => {
  const g=generateCases([JSON.parse('{"__proto__":{"polluted":true}}')],{count:30,seed:'p'});
  for (const c of g.cases) assert.equal(({}).polluted, undefined);
});

test('BOUNDARY_STR contains key traps', () => {
  for (const x of ['', '\n', '"', '\u0000', '😀', '__proto__']) assert.ok(BOUNDARY_STR.includes(x));
});


test('v0.2.2 restored structured seed mutation breadth (swap, truncate, nest, seed-derived keys)', () => {
  const rich = [{name:'Alice', tags:['a','b','c','d'], deep:{mysteryKey:1}, n:3}, {name:'Bob', tags:['x','y'], n:-1}];
  const g = generateCases(rich, {count:120, seed:'coverage'});
  const mut = g.cases.filter(c => c.category === 'mutation');
  assert.ok(mut.some(c => JSON.stringify(c.input.tags) === '["b","a","c","d"]'), 'swap');
  assert.ok(mut.some(c => c.input.name === 'Alice' && Array.isArray(c.input.deep?.mysteryKey) && c.input.deep.mysteryKey[0] === 1), 'nest');
  assert.ok(mut.some(c => c.input.name === 'Bob' && Array.isArray(c.input.tags) && c.input.tags.length === 1), 'truncate');
  assert.ok(mut.some(c => c.input.name === 'Bob' && Object.hasOwn(c.input, 'deep')), 'seed-derived key');
});
