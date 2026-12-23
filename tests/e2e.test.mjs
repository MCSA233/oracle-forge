import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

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
  const v = cli(['--version']); assert.equal(v.status, 0); assert.equal(v.stdout.trim(), '0.1.0');
});
