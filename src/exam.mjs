import { readFile, writeFile, mkdir, rename, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { canonical, firstDiff, sameValue, sha256, truncate, parseJson, depthExceeds } from './util.mjs';
import { generateCases } from './generate.mjs';
import { runCommand, outcomesEqual } from './runner.mjs';
import { shrinkInput } from './shrink.mjs';

export const FORMAT = 'oracle-forge/exam/v1';

export class ExamError extends Error {
  constructor(message) { super(message); this.name = 'ExamError'; this.code = 'INVALID_EXAM'; }
}

export async function readSeeds(path) {
  const st = await stat(path);
  if (st.size > 8 * 1024 * 1024) throw new Error('seeds file is larger than 8 MiB');
  const text = (await readFile(path, 'utf8')).replace(/^\uFEFF/, '');
  const seeds = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (Buffer.byteLength(line, 'utf8') > 1024 * 1024) throw new Error('seed line ' + (i + 1) + ' is larger than 1 MiB');
    let value;
    try { value = parseJson(line); }
    catch (e) {
      if (e instanceof RangeError || /stack|too deep/i.test(String(e.message || e))) {
        throw new Error('seed line ' + (i + 1) + ' is nested deeper than 128 levels');
      }
      throw new Error('seed line ' + (i + 1) + ' is not valid JSON');
    }
    if (depthExceeds(value)) throw new Error('seed line ' + (i + 1) + ' is nested deeper than 128 levels');
    seeds.push(value);
  }
  if (!seeds.length) throw new Error('seeds file has no JSON lines');
  return seeds;
}

function assertOutcome(o, label) {
  if (!o || typeof o !== 'object' || typeof o.ok !== 'boolean') throw new ExamError(label + ' has an invalid outcome');
  if (o.ok === false && typeof o.code !== 'string') throw new ExamError(label + ' has an invalid error outcome');
  if (o.ok === true && !('value' in o)) throw new ExamError(label + ' has no value');
}

export function sealOf(exam) {
  return 'sha256:' + sha256(canonical({ format: exam.format, name: exam.name, oldCommand: exam.oldCommand ?? null, cases: exam.cases }));
}

export function validateExam(exam) {
  if (!exam || typeof exam !== 'object') throw new ExamError('exam is not an object');
  if (exam.format !== FORMAT) throw new ExamError('unsupported format: ' + String(exam.format));
  if (typeof exam.name !== 'string') throw new ExamError('exam.name must be a string');
  if (!Array.isArray(exam.cases) || exam.cases.length === 0) throw new ExamError('exam.cases must be a non-empty array');
  for (let i = 0; i < exam.cases.length; i++) {
    const c = exam.cases[i];
    if (!c || typeof c !== 'object' || !('input' in c) || !('expected' in c)) throw new ExamError('case ' + i + ' is malformed');
    if (typeof c.id !== 'string' || typeof c.category !== 'string') throw new ExamError('case ' + i + ' needs id/category');
    assertOutcome(c.expected, 'case ' + c.id + '.expected');
  }
  const want = sealOf(exam);
  if (exam.seal !== want) throw new ExamError('seal mismatch: exam was edited after sealing (expected ' + want.slice(0, 23) + '…, got ' + String(exam.seal).slice(0, 23) + '…)');
  return true;
}

export async function readExam(examPath) {
  let exam;
  try { exam = parseJson(await readFile(examPath, 'utf8')); }
  catch (e) { throw new ExamError('cannot read exam JSON: ' + e.message); }
  validateExam(exam);
  return exam;
}

function pad4(n) { return String(n).padStart(4, '0'); }

export async function sealExam({ oldCommand, seeds, outDir = '.oracle-forge', count = 200, seed = '1', timeoutMs = 2000, name = 'sealed exam', cwd = process.cwd(), onProgress = null } = {}) {
  if (!oldCommand) throw new Error('--old is required');
  const t0 = Date.now();
  const g = generateCases(seeds, { count, seed });
  const cases = [];
  for (let i = 0; i < g.cases.length; i++) {
    const c = g.cases[i];
    const { outcome, setupError, stderr } = await runCommand(oldCommand, c.input, { timeoutMs, cwd });
    if (setupError) throw new Error('original runner could not start: ' + String(stderr).split('\n')[0].slice(0, 240));
    cases.push({ id: 'c' + pad4(i + 1), category: c.category, input: c.input, expected: outcome });
    if (onProgress && (i + 1) % Math.max(1, Math.floor(g.cases.length / 4)) === 0) onProgress(i + 1, g.cases.length);
  }
  if (!cases.some(c => c.expected.ok)) {
    throw new Error('refusing to seal: every case produced an error outcome. Check --old, or include valid inputs in seeds. (all-error exams would allow a broken candidate to PASS)');
  }
  const exam = {
    format: FORMAT,
    name: name || 'sealed exam',
    createdAt: new Date().toISOString(),
    oldCommand,
    generator: { seed: String(seed), requested: g.requested, target: g.target, seedCount: seeds.length, categories: g.categories },
    cases,
  };
  exam.seal = sealOf(exam);
  const examPath = join(outDir, 'exam.json');
  await mkdir(outDir, { recursive: true });
  const tmp = examPath + '.tmp-' + process.pid;
  await writeFile(tmp, JSON.stringify(exam, null, 2) + '\n', 'utf8');
  await rename(tmp, examPath);
  return { exam, examPath, elapsedMs: Date.now() - t0, generated: g };
}

function diffOutcomes(expected, actual) {
  if (expected.ok !== actual.ok) return { path: '$.ok', expected: expected.ok, actual: actual.ok };
  if (!expected.ok) return expected.code === actual.code ? null : { path: '$.code', expected: expected.code, actual: actual.code };
  return firstDiff(expected.value, actual.value, '$');
}

function firstMismatchSummary(caseObj, actual) {
  const diff = outcomesEqual(caseObj.expected, actual) ? null : diffOutcomes(caseObj.expected, actual);
  return { id: caseObj.id, category: caseObj.category, input: caseObj.input, expected: caseObj.expected, actual, diff };
}

export async function judgeExam({ exam, newCommand, oldCommand = null, timeoutMs = 2000, noShrink = false, cwd = process.cwd(), onProgress = null } = {}) {
  if (!newCommand) throw new Error('--new is required');
  validateExam(exam);
  const t0 = Date.now();
  const mismatches = [];
  for (let i = 0; i < exam.cases.length; i++) {
    const c = exam.cases[i];
    const { outcome, setupError, stderr } = await runCommand(newCommand, c.input, { timeoutMs, cwd });
    if (setupError) throw new Error('candidate runner could not start: ' + String(stderr).split('\n')[0].slice(0, 240));
    if (!outcomesEqual(c.expected, outcome)) mismatches.push(firstMismatchSummary(c, outcome));
    if (onProgress && (i + 1) % Math.max(1, Math.floor(exam.cases.length / 4)) === 0) onProgress(i + 1, exam.cases.length);
  }
  const verdict = mismatches.length ? 'FAIL' : 'PASS_ON_SEALED_EXAM';
  let shrink = null;
  let counterexample = null;
  if (mismatches.length) {
    const first = mismatches[0];
    counterexample = { ...first, originalInput: first.input, minimized: false, shrunk: false };
    if (!noShrink) {
      const oracleCommand = oldCommand || exam.oldCommand;
      if (oracleCommand) {
        try {
          // Before trusting the oracle live for shrink, make sure it still reproduces
          // the sealed expectation on the mismatch input. Wrong cwd, a changed old
          // implementation, or nondeterminism would otherwise create a bogus shrink.
          const repo = await runCommand(oracleCommand, first.input, { timeoutMs, cwd });
          if (!outcomesEqual(repo.outcome, first.expected)) {
            shrink = { skipped: true, reason: 'original command did not reproduce the sealed outcome for the first mismatch (wrong --old, changed code, or nondeterminism)' };
          } else {
            let evals = 0;
            const isMismatch = async (candidate) => {
              evals++;
              const a = await runCommand(oracleCommand, candidate, { timeoutMs, cwd });
              const b = await runCommand(newCommand, candidate, { timeoutMs, cwd });
              return !outcomesEqual(a.outcome, b.outcome);
            };
            // 198 candidate probes * 2 processes + oracle precheck + final verification = 399 <= 400.
            const s = await shrinkInput(first.input, isMismatch, { maxEvaluations: 198 });
            let finalChecked = false;
            if (s.toTokens < s.fromTokens) {
              // Prove the shrunken input really still diverges, with fresh runs.
              const o = await runCommand(oracleCommand, s.value, { timeoutMs, cwd });
              const n = await runCommand(newCommand, s.value, { timeoutMs, cwd });
              finalChecked = true;
              if (!outcomesEqual(o.outcome, n.outcome)) {
                counterexample = { ...counterexample, input: s.value, expected: o.outcome, actual: n.outcome,
                  diff: diffOutcomes(o.outcome, n.outcome), minimized: s.converged, shrunk: true };
              } else {
                s.stop = 'verification-failed'; s.converged = false;
              }
            }
            counterexample.minimized = !!s.converged;
            shrink = { evaluations: s.evaluations, runnerCalls: 1 + s.evaluations * 2 + (finalChecked ? 2 : 0),
              fromTokens: s.fromTokens, toTokens: s.toTokens, shrunk: counterexample.shrunk,
              minimized: counterexample.minimized, converged: s.converged, exhausted: !!s.exhausted, stop: s.stop,
              oracleUsed: true };
          }
        } catch (e) { shrink = { error: String(e.message || e), oracleUsed: true }; }
      } else shrink = { skipped: true, reason: 'no old command for shrink; pass --old' };
    } else shrink = { skipped: true, reason: '--no-shrink' };
  }
  return {
    command: 'judge', verdict, total: exam.cases.length, mismatched: mismatches.length,
    seal: exam.seal, name: exam.name, cases: exam.cases.length,
    verdictLine: verdict === 'PASS_ON_SEALED_EXAM' ? 'PASS — all sealed cases matched' : 'FAIL — behavior diverged on the sealed exam',
    counterexample, shrink, mismatches, elapsedMs: Date.now() - t0,
    caveat: 'NOT A PROOF of equivalence. A pass only means these sealed cases matched; unseen inputs can still diverge.'
  };
}

export function inspectExam(exam) {
  validateExam(exam);
  const categories = {};
  for (const c of exam.cases) categories[c.category] = (categories[c.category] || 0) + 1;
  return { command: 'inspect', name: exam.name, seal: exam.seal, format: exam.format, cases: exam.cases.length,
    categories, createdAt: exam.createdAt, oldCommand: exam.oldCommand || null,
    preview: exam.cases.slice(0, 3).map(c => ({ id: c.id, category: c.category, input: truncate(c.input, 140), expected: c.expected })) };
}
