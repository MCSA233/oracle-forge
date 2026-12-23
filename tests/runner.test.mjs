import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCommand, outcomesEqual } from '../src/runner.mjs';
import { parseJson } from '../src/util.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const cmd = (name) => '"' + process.execPath + '" "' + join(ROOT, 'tests', 'fixtures', name + '.mjs') + '"';

test('runner returns ok value for exit 0 + JSON', async () => {
  const r = await runCommand(cmd('identity'), {a:1,b:[2]});
  assert.deepEqual(r.outcome, {ok:true, value:{a:1,b:[2]}});
});

test('runner classifies nonzero exit, invalid JSON and timeout', async () => {
  const bad = await runCommand(cmd('thrower'), 'x', {timeoutMs: 2000});
  assert.equal(bad.outcome.ok, false);
  assert.ok(/^exit:\d+$/.test(bad.outcome.code), bad.outcome.code);
  const inv = await runCommand(cmd('invalid'), 'x');
  assert.deepEqual(inv.outcome, {ok:false, code:'invalid_json'});
  const slow = await runCommand(cmd('slow'), 'x', {timeoutMs: 200});
  assert.deepEqual(slow.outcome, {ok:false, code:'timeout'});
});

test('runner caps oversized stdout', async () => {
  const r = await runCommand(cmd('spam'), 'x', {maxOutput: 100, timeoutMs: 2000});
  assert.equal(r.outcome.ok, false);
  assert.equal(r.outcome.code, 'oversized');
});

test('outcomesEqual compares values canonically, errors by code', () => {
  assert.equal(outcomesEqual({ok:true,value:{a:1,b:2}},{ok:true,value:{b:2,a:1}}), true);
  assert.equal(outcomesEqual({ok:true,value:1},{ok:true,value:2}), false);
  assert.equal(outcomesEqual({ok:false,code:'exit:1'},{ok:false,code:'exit:1'}), true);
  assert.equal(outcomesEqual({ok:false,code:'exit:1'},{ok:false,code:'exit:2'}), false);
  assert.equal(outcomesEqual({ok:false,code:'exit:1'},{ok:true,value:null}), false);
});


test('runner accepts valid 1e400 output as a preserved JSON number', async () => {
  const r = await runCommand(cmd('num1e400'), {x:1});
  assert.equal(r.outcome.ok, true);
  assert.ok(JSON.isRawJSON(r.outcome.value));
  assert.equal(JSON.stringify(r.outcome.value), '1e400');
});

test('runner flags a missing command as a setup error instead of a normal fail', async () => {
  const r = await runCommand('definitely-not-a-command-for-oracle-forge-xyz', 'x');
  assert.equal(r.outcome.ok, false);
  assert.equal(r.outcome.code, 'command_not_found');
  assert.equal(r.setupError, true);
});
