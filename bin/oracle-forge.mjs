#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { sealExam, judgeExam, inspectExam, readExam, readSeeds, ExamError } from '../src/exam.mjs';
import { truncate, ms } from '../src/util.mjs';

const VERSION = '0.2.0';
const VALUE = new Set(['old','new','seeds','exam','out','cases','seed','timeout','name']);
const BOOL = new Set(['json','no-shrink','help']);
const ALLOWED = { seal:['old','seeds','out','cases','seed','timeout','name','json'], judge:['exam','new','old','timeout','no-shrink','json'], inspect:['exam','json'] };
let asJson = false;
class UsageError extends Error {}
const fail = m => { throw new UsageError(m); };
const showHelp = async () => process.stdout.write(await readFile(new URL('../docs/CLI_HELP.txt', import.meta.url), 'utf8'));
const cats = c => Object.entries(c).map(([k, v]) => k + ' ' + v).join(' · ');

function parse(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') { o._.push(...argv.slice(i + 1)); break; }
    if (!a.startsWith('--')) { o._.push(a); continue; }
    let k = a.slice(2), v; const e = k.indexOf('=');
    if (e >= 0) { v = k.slice(e + 1); k = k.slice(0, e); }
    if (BOOL.has(k)) { if (v !== undefined) fail('--' + k + ' takes no value'); o[k] = true; continue; }
    if (!VALUE.has(k)) fail('unknown option --' + k);
    if (v === undefined) { if (i + 1 >= argv.length) fail('--' + k + ' needs a value'); v = argv[++i]; }
    o[k] = v;
  }
  return o;
}
function posInt(v, name, dflt, max) {
  if (v === undefined) return dflt;
  const n = Number(v); if (!Number.isInteger(n) || n < 1 || n > max) fail('--' + name + ' must be an integer between 1 and ' + max);
  return n;
}

function print(r) {
  if (asJson) return console.log(JSON.stringify(r, null, 2));
  const c = r.counterexample, s = r.shrink, out = [];
  if (r.command === 'seal') out.push('Oracle Forge · SEALED EXAM', '  name   ' + r.name, '  seal   ' + r.seal, '  cases  ' + r.cases + '  (' + cats(r.categories) + ')', '  exam   ' + r.exam, '  took   ' + ms(r.elapsedMs), 'Next: judge a rewrite with  oracle-forge judge --exam ' + r.exam + ' --new "YOUR CMD"');
  else if (r.command === 'inspect') out.push('Oracle Forge · EXAM', '  name      ' + r.name, '  seal      ' + r.seal, '  format    ' + r.format, '  cases     ' + r.cases + '  (' + cats(r.categories) + ')', '  createdAt ' + r.createdAt, '  original  ' + (r.oldCommand || '—'));
  else {
    out.push('Oracle Forge · ' + (r.verdict === 'PASS_ON_SEALED_EXAM' ? 'PASS_ON_SEALED_EXAM' : 'FAIL'), '  ' + r.mismatched + ' of ' + r.total + ' sealed cases diverged  (' + ms(r.elapsedMs) + ')', '  seal ' + r.seal);
    if (c) {
      out.push('', '  first mismatch  ' + c.id + ' [' + c.category + ']' + (c.minimized ? '  (minimized)' : ''), '  input     ' + truncate(c.input, 300), '  expected  ' + truncate(c.expected, 300), '  actual    ' + truncate(c.actual, 300));
      if (c.diff) out.push('  diff      ' + c.diff.path);
      if (s && s.fromTokens) out.push('  shrink    ' + (s.fromTokens > s.toTokens ? s.fromTokens + ' → ' + s.toTokens + ' chars  (' + s.evaluations + ' probes, ' + s.runnerCalls + ' runner calls)' : 'no smaller counterexample found (' + s.toTokens + ' chars; ' + s.evaluations + ' probes)') + (s.converged ? '' : '  [limit reached; NOT proven minimal]'));
      else if (s && s.skipped) out.push('  shrink    skipped — ' + s.reason);
      else if (s && s.error) out.push('  shrink    failed — ' + s.error);
    }
    out.push('', '  NOT A PROOF: a pass means only that these sealed cases matched; unseen inputs can still diverge.');
  }
  console.log(out.join('\n'));
}

async function main() {
  const argv = process.argv.slice(2), cmd = argv[0];
  if (!argv.length || ['--help','-h','help'].includes(cmd) || argv.includes('--help')) return showHelp();
  if (cmd === '--version' || cmd === '-v') return console.log(VERSION);
  if (!ALLOWED[cmd]) fail('unknown command: ' + cmd);
  const o = parse(argv.slice(1));
  if (o._.length) fail('unexpected argument: ' + o._[0]);
  for (const k of Object.keys(o)) if (k !== '_' && !ALLOWED[cmd].includes(k)) fail('option --' + k + ' is not valid for ' + cmd);
  asJson = !!o.json;
  const timeoutMs = posInt(o.timeout, 'timeout', 2000, 2147483647);
  if (cmd === 'seal') {
    if (!o.old) fail('seal needs --old CMD'); if (!o.seeds) fail('seal needs --seeds FILE');
    const r = await sealExam({ oldCommand: o.old, seeds: await readSeeds(o.seeds), outDir: o.out || '.oracle-forge', count: posInt(o.cases, 'cases', 200, 100000), seed: o.seed === undefined ? '1' : String(o.seed), timeoutMs, name: o.name || 'sealed exam' });
    print({ command: 'seal', ok: true, name: r.exam.name, seal: r.exam.seal, cases: r.exam.cases.length, categories: r.exam.generator.categories, exam: r.examPath, elapsedMs: r.elapsedMs });
    return;
  }
  if (!o.exam) fail(cmd + ' needs --exam FILE');
  const exam = await readExam(o.exam);
  if (cmd === 'inspect') { print(inspectExam(exam)); return; }
  if (!o.new) fail('judge needs --new CMD');
  const r = await judgeExam({ exam, newCommand: o.new, oldCommand: o.old || null, timeoutMs, noShrink: !!o['no-shrink'] });
  if (asJson) { const { mismatches, ...summary } = r; print(summary); } else print(r);
  process.exitCode = r.verdict === 'PASS_ON_SEALED_EXAM' ? 0 : 1;
}
try { await main(); }
catch (e) {
  if (e instanceof ExamError && asJson) process.stdout.write(JSON.stringify({ command: process.argv[2] || 'oracle-forge', verdict: 'INVALID', error: e.message }, null, 2) + '\n');
  console.error('oracle-forge: ' + (e instanceof ExamError ? 'INVALID — ' : 'error — ') + String(e.message || e)); process.exitCode = 2;
}
