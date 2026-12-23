import test from 'node:test';
import assert from 'node:assert/strict';
import { FORMAT, sealOf, validateExam, ExamError, readSeeds } from '../src/exam.mjs';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function tinyExam() {
  const e = { format:FORMAT, name:'tiny', oldCommand:'node old.mjs', createdAt:'2026-01-01T00:00:00Z',
    generator:{seed:'1',requested:1,seedCount:1,categories:{seed:1}},
    cases:[{id:'c0001',category:'seed',input:{a:1},expected:{ok:true,value:{b:2}}}] };
  e.seal = sealOf(e); return e;
}

test('seal is stable across non-sealed metadata and detects each protected field', () => {
  const e = tinyExam();
  assert.equal(validateExam(e), true);
  assert.equal(sealOf({...e, createdAt:'2099-01-01T00:00:00Z'}), e.seal);
  assert.notEqual(sealOf({...e, name:'other'}), e.seal);
  assert.notEqual(sealOf({...e, oldCommand:'node evil.mjs'}), e.seal);
  for (const mut of [
    e2 => { e2.cases[0].expected.value.b = 3; },
    e2 => { e2.cases[0].input.a = 9; },
    e2 => { e2.name = 'other'; },
    e2 => { e2.oldCommand = 'node evil.mjs'; },
  ]) {
    const x = structuredClone(e); mut(x);
    assert.throws(() => validateExam(x), ExamError);
  }
});

test('validateExam rejects unknown format and empty cases', () => {
  const e = tinyExam();
  assert.throws(() => validateExam({...e, format:'v999'}), /unsupported format/);
  assert.throws(() => validateExam({...e, cases:[]}), /non-empty/);
});


test('readSeeds enforces the 1 MiB cap in UTF-8 bytes, not JS character count', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'oracle-forge-seed-'));
  t.after(() => rm(dir, {recursive:true, force:true}));
  const f = join(dir, 'cjk.jsonl');
  await writeFile(f, JSON.stringify('中'.repeat(400000)) + '\n');
  await assert.rejects(readSeeds(f), /larger than 1 MiB/);
});

test('readSeeds rejects overly deep JSON with a friendly error instead of overflowing the stack', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'oracle-forge-seed-'));
  t.after(() => rm(dir, {recursive:true, force:true}));
  const f = join(dir, 'deep.jsonl');
  await writeFile(f, '['.repeat(5000) + '0' + ']'.repeat(5000) + '\n');
  await assert.rejects(readSeeds(f), /nested deeper than 128 levels/);
});
