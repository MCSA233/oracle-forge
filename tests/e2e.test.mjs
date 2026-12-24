import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseJson } from '../src/util.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BIN = join(ROOT, 'bin', 'oracle-forge.mjs');
const fixture = (name) => '"' + process.execPath + '" "' + join(ROOT, 'tests', 'fixtures', name + '.mjs') + '"';
const ID = fixture('identity'), NEG = fixture('negate');

function cli(args, cwd=ROOT) {
  return spawnSync(process.execPath, [BIN, ...args], {cwd, encoding:'utf8', timeout:120000});
}

test('CLI seal -> PASS/FAIL judge -> tamper INVALID -> inspect', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'oracle-forge-'));
  t.after(() => rm(dir, {recursive:true, force:true}));
  const seeds = join(dir, 'seeds.jsonl');
  await writeFile(seeds, ['500','-42','7','hello'].map(v => v === 'hello' ? JSON.stringify(v) : v).join('\n') + '\n');
  const out = join(dir, 'exam-out');
  const s = cli(['seal','--old',ID,'--seeds',seeds,'--out',out,'--cases','14','--seed','test-seed','--name','e2e identity']);
  assert.equal(s.status, 0, s.stderr + s.stdout);
  const exam = JSON.parse(await readFile(join(out,'exam.json'),'utf8'));
  assert.equal(exam.format, 'oracle-forge/exam/v1');
  assert.equal(exam.cases.length, 14);
  assert.match(exam.seal, /^sha256:[0-9a-f]{64}$/);

  const pass = cli(['judge','--exam',join(out,'exam.json'),'--new',ID,'--json']);
  assert.equal(pass.status, 0, pass.stderr + pass.stdout);
  const passJson = JSON.parse(pass.stdout);
  assert.equal(passJson.verdict, 'PASS_ON_SEALED_EXAM');
  assert.equal(passJson.mismatched, 0);

  const fail = cli(['judge','--exam',join(out,'exam.json'),'--new',NEG,'--json']);
  assert.equal(fail.status, 1, fail.stderr + fail.stdout);
  const failJson = JSON.parse(fail.stdout);
  assert.equal(failJson.verdict, 'FAIL');
  assert.ok(failJson.mismatched > 0);
  assert.ok(failJson.counterexample);
  assert.equal(failJson.counterexample.minimized, true);
  assert.ok(failJson.counterexample.id);
  assert.ok(failJson.counterexample.diff);
  assert.equal(failJson.shrink.converged, true);
  assert.ok(failJson.shrink.runnerCalls <= 400, 'shrink runner calls must be within budget');

  const tampered = JSON.parse(await readFile(join(out,'exam.json'),'utf8'));
  tampered.cases[0].expected.value = 123456;
  const tp = join(out, 'tampered.json');
  await writeFile(tp, JSON.stringify(tampered));
  const bad = cli(['judge','--exam',tp,'--new',ID,'--json']);
  assert.equal(bad.status, 2, bad.stderr + bad.stdout);
  assert.match(bad.stdout + bad.stderr, /INVALID|seal mismatch/i);

  const ins = cli(['inspect','--exam',join(out,'exam.json'),'--json']);
  assert.equal(ins.status, 0, ins.stderr);
  assert.equal(JSON.parse(ins.stdout).cases, 14);
});

test('CLI exposes help and version', () => {
  const h = cli(['--help']); assert.equal(h.status, 0); assert.match(h.stdout, /Oracle Forge/);
  const v = cli(['--version']); assert.equal(v.status, 0); assert.equal(v.stdout.trim(), '0.3.0');
});


test('F1: early-exit candidate with a 300 KB input gives FAIL JSON, not an EPIPE crash', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'oracle-forge-f1-'));
  t.after(() => rm(dir, {recursive:true, force:true}));
  const seeds = join(dir, 'seeds.jsonl');
  await writeFile(seeds, JSON.stringify('x'.repeat(300000)) + '\n');
  const out = join(dir, 'out');
  const s = cli(['seal','--old',ID,'--seeds',seeds,'--out',out,'--cases','1','--seed','1']);
  assert.equal(s.status, 0, s.stderr + s.stdout);
  const j = cli(['judge','--exam',join(out,'exam.json'),'--new',fixture('exit0'),'--no-shrink','--json']);
  assert.equal(j.status, 1, j.stderr + j.stdout);
  const v = JSON.parse(j.stdout);
  assert.equal(v.verdict, 'FAIL');
  assert.ok(v.mismatched > 0);
  assert.doesNotMatch(j.stderr, /Unhandled|write EOF|ERR_STREAM_WRITE_AFTER_END/i);
});

test('F2: large valid JSON numbers (1e400) do not crash sealing or judging', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'oracle-forge-f2-'));
  t.after(() => rm(dir, {recursive:true, force:true}));
  const seeds = join(dir, 'seeds.jsonl');
  await writeFile(seeds, '1\n2\n');
  const out = join(dir, 'num');
  const s = cli(['seal','--old',fixture('num1e400'),'--seeds',seeds,'--out',out,'--cases','4']);
  assert.equal(s.status, 0, s.stderr + s.stdout);
  const exam = parseJson(await readFile(join(out,'exam.json'),'utf8'));
  assert.ok(exam.cases.length >= 2);
  assert.ok(exam.cases.every(c => c.expected.ok === true && JSON.isRawJSON(c.expected.value) && JSON.stringify(c.expected.value) === '1e400'));
  const idOut = join(dir, 'id');
  const s2 = cli(['seal','--old',ID,'--seeds',seeds,'--out',idOut,'--cases','4']);
  assert.equal(s2.status, 0, s2.stderr + s2.stdout);
  const j = cli(['judge','--exam',join(idOut,'exam.json'),'--new',fixture('num1e400'),'--no-shrink','--json']);
  assert.equal(j.status, 1, j.stderr + j.stdout);
  assert.equal(JSON.parse(j.stdout).verdict, 'FAIL');
  assert.doesNotMatch(j.stderr, /non-finite|nonfinite/i);
});

test('F3: missing runners and all-error old implementations fail loudly, never PASS', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'oracle-forge-f3-'));
  t.after(() => rm(dir, {recursive:true, force:true}));
  const seeds = join(dir, 'seeds.jsonl'); await writeFile(seeds, '1\n2\n');
  const bad = 'definitely-not-a-command-for-oracle-forge-xyz';
  const b1 = cli(['seal','--old',bad,'--seeds',seeds,'--out',join(dir,'bad'),'--cases','2']);
  assert.equal(b1.status, 2, b1.stderr + b1.stdout);
  assert.match(b1.stderr, /could not start|not recognized/i);
  const out = join(dir, 'good');
  const g = cli(['seal','--old',ID,'--seeds',seeds,'--out',out,'--cases','4']);
  assert.equal(g.status, 0, g.stderr + g.stdout);
  const b2 = cli(['judge','--exam',join(out,'exam.json'),'--new',bad,'--json']);
  assert.equal(b2.status, 2, b2.stderr + b2.stdout);
  assert.doesNotMatch(b2.stdout, /PASS_ON_SEALED_EXAM/);
  const b3 = cli(['seal','--old',fixture('thrower'),'--seeds',seeds,'--out',join(dir,'allerr'),'--cases','2']);
  assert.equal(b3.status, 2, b3.stderr + b3.stdout);
  assert.match(b3.stderr, /refusing to seal/i);
});

test('F4: timeout beyond the Node 32-bit limit is rejected as a usage error', () => {
  const r = cli(['judge','--exam',join(ROOT,'examples','01-csv-escape','.forge','exam.json'),'--new',ID,'--timeout','2147483648']);
  assert.equal(r.status, 2, r.stderr + r.stdout);
  assert.match(r.stderr, /--timeout must be an integer between 1 and 2147483647/);
});
