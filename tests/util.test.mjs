import test from 'node:test';
import assert from 'node:assert/strict';
import { canonical, sameValue, firstDiff, hashSeed, mulberry32, tokens, parseJson, stringifyJson, depthExceeds } from '../src/util.mjs';

test('canonical sorts object keys and preserves array order', () => {
  assert.equal(canonical({b:1,a:{z:true,y:[2,1]}}), '{"a":{"y":[2,1],"z":true},"b":1}');
  assert.equal(canonical([2,1]), '[2,1]');
  assert.equal(canonical(-0), '0');
  assert.equal(canonical('😀'), JSON.stringify('😀'));
});

test('sameValue ignores object key order and numeric spelling', () => {
  assert.ok(sameValue({a:1,b:2},{b:2,a:1}));
  assert.ok(sameValue(1, 1.0));
  assert.ok(!sameValue([1,2],[2,1]));
  assert.ok(!sameValue({a:1},{a:'1'}));
});

test('firstDiff finds nested path, missing key and array index', () => {
  assert.deepEqual(firstDiff({a:[1,{b:2}]},{a:[1,{b:3}]}), {path:'$.a[1].b', expected:2, actual:3});
  assert.equal(firstDiff({a:1},{a:1,b:2}).path, '$.b');
  assert.equal(firstDiff([1,2],[1,2,3]).path, '$[2]');
  assert.equal(firstDiff({a:1},{a:1}), null);
});

test('hashSeed and mulberry32 are deterministic and varied', () => {
  assert.equal(hashSeed('abc'), hashSeed('abc'));
  assert.notEqual(hashSeed('abc'), hashSeed('abd'));
  const a=mulberry32(hashSeed('seed-7')); const b=mulberry32(hashSeed('seed-7'));
  const seq=[a(),a(),a()]; assert.deepEqual(seq,[b(),b(),b()]);
  assert.ok(seq.every(x => x>=0 && x<1));
  assert.notDeepEqual(seq, [mulberry32(hashSeed('other'))(),0,0]);
});

test('tokens is canonical JSON length', () => {
  assert.equal(tokens({a:1}), canonical({a:1}).length);
});


test('non-finite JSON numbers are preserved as raw tokens, not Infinity/null', () => {
  const v = parseJson('{"a":1e400,"b":[1e309,2]}');
  assert.ok(JSON.isRawJSON(v.a) && JSON.isRawJSON(v.b[0]));
  assert.equal(JSON.stringify(v.a), '1e400');
  assert.equal(JSON.stringify(v.b[0]), '1e309');
  assert.equal(stringifyJson(v), '{"a":1e400,"b":[1e309,2]}');
  assert.equal(canonical(v), '{"a":1e400,"b":[1e309,2]}');
  assert.doesNotThrow(() => canonical(v));
});

test('rawJSON numbers cannot be spoofed by a user object that looks like a tag', () => {
  const raw = parseJson('1e400');
  assert.ok(JSON.isRawJSON(raw));
  assert.equal(sameValue(raw, {$number:'1e400'}), false);
  assert.equal(stringifyJson({$number:'1e400'}), '{"$number":"1e400"}');
  assert.equal(canonical({$number:'1e400'}), '{"$number":"1e400"}');
  assert.equal(firstDiff(raw, {$number:'1e400'}).path, '$');
});

test('depthExceeds is iterative and catches deep JSON without stack overflow', () => {
  let deep = 0; for (let i=0;i<5000;i++) deep=[deep];
  assert.equal(depthExceeds(deep), true);
  assert.equal(depthExceeds({a:[1,2,3]}), false);
});
