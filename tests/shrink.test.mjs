import test from 'node:test';
import assert from 'node:assert/strict';
import { shrinkInput, localShrinks, replaceAt } from '../src/shrink.mjs';

test('localShrinks offers smaller scalars and containers', () => {
  assert.ok(localShrinks('hello').includes(''));
  assert.ok(localShrinks(100).includes(0));
  assert.ok(localShrinks([1,2]).some(v=>Array.isArray(v)&&v.length===0));
  assert.ok(localShrinks({a:1,b:2}).some(v=>v&&typeof v==='object'&&!('a' in v)));
});

test('replaceAt does not mutate the original tree', () => {
  const root={a:[1,2]}; const next=replaceAt(root,['a',1],9);
  assert.deepEqual(next,{a:[1,9]}); assert.deepEqual(root,{a:[1,2]});
});

test('shrinker reaches a small still-failing counterexample', async () => {
  const isMismatch = async (v) => !!v && !Array.isArray(v) && typeof v === 'object' && v.flag === true && v.text === 'bad';
  const start = {flag:true, text:'bad', junk:['x','y'], note:'a much longer note string'};
  const s = await shrinkInput(start, isMismatch, {maxEvaluations: 100});
  assert.ok(isMismatch(s.value));
  assert.ok(s.toTokens < s.fromTokens, JSON.stringify(s));
  assert.deepEqual(s.value, {flag:true, text:'bad'});
  assert.ok(s.evaluations > 0);
});

test('shrinker returns the input unchanged when nothing smaller fails', async () => {
  const s = await shrinkInput('x', async v => v === 'x', {maxEvaluations: 10});
  assert.equal(s.value, 'x');
});


test('shrinker reports budget exhaustion honestly and never claims convergence', async () => {
  const isMismatch = async (v) => !!v && !Array.isArray(v) && typeof v === 'object' && v.flag === true;
  const s = await shrinkInput({flag:true, payload:'x'.repeat(5000), extra:Array.from({length:40}, (_,i)=>i)}, isMismatch, {maxEvaluations:2, maxCandidates:10});
  assert.equal(s.exhausted, true);
  assert.equal(s.converged, false);
  assert.equal(s.stop, 'budget');
  assert.ok(s.evaluations <= 2);
});

test('a tiny fixpoint is reported as converged', async () => {
  const s = await shrinkInput('x', async v => v === 'x', {maxEvaluations:20});
  assert.equal(s.converged, true);
  assert.equal(s.exhausted, false);
});
