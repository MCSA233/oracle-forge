import { readFile, writeFile, mkdir, rename, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { canonical, firstDiff, sha256, truncate, parseJson, depthExceeds } from './util.mjs';
import { generateCases } from './generate.mjs';
import { runCommand, outcomesEqual } from './runner.mjs';
import { shrinkInput } from './shrink.mjs';

export const FORMAT = 'oracle-forge/exam/v1';
export class ExamError extends Error { constructor(m) { super(m); this.name = 'ExamError'; this.code = 'INVALID_EXAM'; } }
const invalid = m => { throw new ExamError(m); };

export async function readSeeds(path) {
  if ((await stat(path)).size > 8 * 1024 * 1024) throw new Error('seeds file is larger than 8 MiB');
  const lines = (await readFile(path, 'utf8')).replace(/^\uFEFF/, '').split(/\r?\n/), seeds = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim(); if (!line) continue;
    if (Buffer.byteLength(line, 'utf8') > 1024 * 1024) throw new Error('seed line ' + (i + 1) + ' is larger than 1 MiB');
    let v;
    try { v = parseJson(line); if (depthExceeds(v)) throw new RangeError('stack'); }
    catch (e) { throw new Error('seed line ' + (i + 1) + ' is ' + (e instanceof RangeError || /stack|too deep/i.test(String(e.message)) ? 'nested deeper than 128 levels' : 'not valid JSON')); }
    seeds.push(v);
  }
  if (!seeds.length) throw new Error('seeds file has no JSON lines');
  return seeds;
}

export const sealOf = exam => 'sha256:' + sha256(canonical({ format: exam.format, name: exam.name, oldCommand: exam.oldCommand ?? null, cases: exam.cases }));
export function validateExam(exam) {
  if (!exam || typeof exam !== 'object') invalid('exam is not an object');
  if (exam.format !== FORMAT) invalid('unsupported format: ' + String(exam.format));
  if (typeof exam.name !== 'string' || !Array.isArray(exam.cases) || !exam.cases.length) invalid('exam.name string and non-empty exam.cases are required');
  for (const [i, c] of exam.cases.entries()) {
    if (!c || typeof c !== 'object' || !('input' in c) || !('expected' in c) || typeof c.id !== 'string' || typeof c.category !== 'string') invalid('case ' + i + ' is malformed');
    const o = c.expected;
    if (!o || typeof o !== 'object' || typeof o.ok !== 'boolean' || (o.ok && !('value' in o)) || (!o.ok && typeof o.code !== 'string')) invalid('case ' + c.id + '.expected has an invalid outcome');
  }
  const want = sealOf(exam);
  if (exam.seal !== want) invalid('seal mismatch: exam was edited after sealing (expected ' + want.slice(0, 23) + '…, got ' + String(exam.seal).slice(0, 23) + '…)');
  return true;
}
export async function readExam(p) {
  let e; try { e = parseJson(await readFile(p, 'utf8')); } catch (err) { invalid('cannot read exam JSON: ' + err.message); }
  validateExam(e); return e;
}

export async function sealExam({ oldCommand, seeds, outDir = '.oracle-forge', count = 200, seed = '1', timeoutMs = 2000, name = 'sealed exam', cwd = process.cwd() } = {}) {
  if (!oldCommand) throw new Error('--old is required');
  const t0 = Date.now(), g = generateCases(seeds, { count, seed }), cases = [];
  for (let i = 0; i < g.cases.length; i++) {
    const c = g.cases[i], r = await runCommand(oldCommand, c.input, { timeoutMs, cwd });
    if (r.setupError) throw new Error('original runner could not start: ' + String(r.stderr).split('\n')[0].slice(0, 240));
    cases.push({ id: 'c' + String(i + 1).padStart(4, '0'), category: c.category, input: c.input, expected: r.outcome });
  }
  if (!cases.some(c => c.expected.ok)) throw new Error('refusing to seal: every case produced an error outcome. Check --old, or include valid inputs in seeds. (all-error exams would allow a broken candidate to PASS)');
  const exam = { format: FORMAT, name: name || 'sealed exam', createdAt: new Date().toISOString(), oldCommand,
    generator: { seed: String(seed), requested: g.requested, target: g.target, seedCount: seeds.length, categories: g.categories }, cases };
  exam.seal = sealOf(exam);
  const examPath = join(outDir, 'exam.json'), tmp = examPath + '.tmp-' + process.pid;
  await mkdir(outDir, { recursive: true }); await writeFile(tmp, JSON.stringify(exam, null, 2) + '\n', 'utf8'); await rename(tmp, examPath);
  return { exam, examPath, elapsedMs: Date.now() - t0, generated: g };
}

const diffOutcomes = (e, a) => e.ok !== a.ok ? { path: '$.ok', expected: e.ok, actual: a.ok } : !e.ok ? (e.code === a.code ? null : { path: '$.code', expected: e.code, actual: a.code }) : firstDiff(e.value, a.value, '$');
const mismatch = (c, actual) => ({ id: c.id, category: c.category, input: c.input, expected: c.expected, actual, diff: diffOutcomes(c.expected, actual) });
const CAVEAT = 'NOT A PROOF of equivalence. A pass only means these sealed cases matched; unseen inputs can still diverge.';

export async function judgeExam({ exam, newCommand, oldCommand = null, timeoutMs = 2000, noShrink = false, cwd = process.cwd() } = {}) {
  if (!newCommand) throw new Error('--new is required');
  validateExam(exam); const t0 = Date.now(), mismatches = [];
  for (const c of exam.cases) {
    const r = await runCommand(newCommand, c.input, { timeoutMs, cwd });
    if (r.setupError) throw new Error('candidate runner could not start: ' + String(r.stderr).split('\n')[0].slice(0, 240));
    if (!outcomesEqual(c.expected, r.outcome)) mismatches.push(mismatch(c, r.outcome));
  }
  const verdict = mismatches.length ? 'FAIL' : 'PASS_ON_SEALED_EXAM';
  let counterexample = null, shrink = null;
  if (mismatches.length) {
    const first = mismatches[0];
    counterexample = { ...first, originalInput: first.input, minimized: false, shrunk: false };
    if (noShrink) shrink = { skipped: true, reason: '--no-shrink' };
    else if (!(oldCommand || exam.oldCommand)) shrink = { skipped: true, reason: 'no old command for shrink; pass --old' };
    else {
      const oracle = oldCommand || exam.oldCommand;
      try {
        const repo = await runCommand(oracle, first.input, { timeoutMs, cwd });
        if (!outcomesEqual(repo.outcome, first.expected)) shrink = { skipped: true, reason: 'original command did not reproduce the sealed outcome for the first mismatch (wrong --old, changed code, or nondeterminism)' };
        else {
          const s = await shrinkInput(first.input, async candidate => {
            const a = await runCommand(oracle, candidate, { timeoutMs, cwd }), b = await runCommand(newCommand, candidate, { timeoutMs, cwd });
            return !outcomesEqual(a.outcome, b.outcome);
          }, { maxEvaluations: 198 }); // 198*2 + precheck + final 2 = 399 <= 400
          let finalChecked = false;
          if (s.toTokens < s.fromTokens) {
            const o = await runCommand(oracle, s.value, { timeoutMs, cwd }), n = await runCommand(newCommand, s.value, { timeoutMs, cwd });
            finalChecked = true;
            if (!outcomesEqual(o.outcome, n.outcome)) counterexample = { ...counterexample, input: s.value, expected: o.outcome, actual: n.outcome, diff: diffOutcomes(o.outcome, n.outcome), shrunk: true };
            else { s.stop = 'verification-failed'; s.converged = false; }
          }
          counterexample.minimized = !!s.converged;
          shrink = { evaluations: s.evaluations, runnerCalls: 1 + s.evaluations * 2 + (finalChecked ? 2 : 0), fromTokens: s.fromTokens, toTokens: s.toTokens,
            shrunk: counterexample.shrunk, minimized: counterexample.minimized, converged: s.converged, exhausted: !!s.exhausted, stop: s.stop, oracleUsed: true };
        }
      } catch (e) { shrink = { error: String(e.message || e), oracleUsed: true }; }
    }
  }
  return { command: 'judge', verdict, total: exam.cases.length, mismatched: mismatches.length, seal: exam.seal, name: exam.name,
    cases: exam.cases.length, verdictLine: verdict === 'PASS_ON_SEALED_EXAM' ? 'PASS — all sealed cases matched' : 'FAIL — behavior diverged on the sealed exam',
    counterexample, shrink, mismatches, elapsedMs: Date.now() - t0, caveat: CAVEAT };
}

export function inspectExam(exam) {
  validateExam(exam);
  const categories = {}; for (const c of exam.cases) categories[c.category] = (categories[c.category] || 0) + 1;
  return { command: 'inspect', name: exam.name, seal: exam.seal, format: exam.format, cases: exam.cases.length, categories,
    createdAt: exam.createdAt, oldCommand: exam.oldCommand || null,
    preview: exam.cases.slice(0, 3).map(c => ({ id: c.id, category: c.category, input: truncate(c.input, 140), expected: c.expected })) };
}
