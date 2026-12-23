#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { sealExam, judgeExam, inspectExam, readExam, readSeeds, ExamError, FORMAT } from '../src/exam.mjs';
import { truncate, ms } from '../src/util.mjs';

const VERSION = '0.1.0';
const HELP = `Oracle Forge — seal the original's behavior before any rewrite.

USAGE
  oracle-forge seal --old CMD --seeds FILE [--out DIR] [--cases N] [--seed STR] [--timeout MS] [--name STR] [--json]
  oracle-forge judge --exam FILE --new CMD [--old CMD] [--timeout MS] [--no-shrink] [--json]
  oracle-forge inspect --exam FILE [--json]

WHAT IT DOES
  seal    Run the ORIGINAL implementation on generated boundary/mutation inputs.
          Write a sealed exam whose cases carry expected outcomes + a SHA-256 seal.
  judge   Verify the seal, run the CANDIDATE on the same inputs, compare deterministic JSON.
          On the first mismatch, shrink it to a minimal counterexample (needs original command).
  inspect Verify + summarize an exam.

RUNNER PROTOCOL
  Read one JSON value (one line) from stdin; write one JSON value to stdout; exit 0.
  Non-zero exit / timeout / invalid JSON are compared as error outcomes (by code only).

EXIT CODES
  0  PASS_ON_SEALED_EXAM (or seal/inspect succeeded)
  1  FAIL: candidate diverged from the sealed exam
  2  INVALID: malformed/tampered exam, usage error, or runner setup error

A PASS IS NOT A PROOF OF EQUIVALENCE. It only covers the sealed cases.
`;

const VALUE_OPTS = new Set(['old', 'new', 'seeds', 'exam', 'out', 'cases', 'seed', 'timeout', 'name']);
const BOOL_OPTS = new Set(['json', 'no-shrink', 'help', 'version']);
const ALLOWED = {
  seal: new Set(['old','seeds','out','cases','seed','timeout','name','json','help']),
  judge: new Set(['exam','new','old','timeout','no-shrink','json','help']),
  inspect: new Set(['exam','json','help']),
};
let fatal = false;

function die(message) {
  console.error('oracle-forge: ' + message);
  process.exitCode = 2;
  fatal = true;
}

function parse(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') { o._.push(...argv.slice(i + 1)); break; }
    if (!a.startsWith('--')) { o._.push(a); continue; }
    let key = a.slice(2), value;
    const eq = key.indexOf('=');
    if (eq >= 0) { value = key.slice(eq + 1); key = key.slice(0, eq); }
    if (BOOL_OPTS.has(key)) { if (value !== undefined) die('--' + key + ' takes no value'); o[key] = true; continue; }
    if (!VALUE_OPTS.has(key)) { die('unknown option --' + key); continue; }
    if (value === undefined) {
      if (i + 1 >= argv.length) { die('--' + key + ' needs a value'); continue; }
      value = argv[++i];
    }
    o[key] = value;
  }
  return o;
}

function positiveInt(v, name, fallback, max = Number.MAX_SAFE_INTEGER) {
  if (v === undefined) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0 || n > max) { die('--' + name + ' must be an integer between 1 and ' + max); return fallback; }
  return n;
}

function print(result, json) {
  if (json) { process.stdout.write(JSON.stringify(result, null, 2) + '\n'); return; }
  if (result.command === 'seal') {
    console.log('Oracle Forge · SEALED EXAM');
    console.log('  name   ' + result.name);
    console.log('  seal   ' + result.seal);
    console.log('  cases  ' + result.cases + '  (' + Object.entries(result.categories).map(([k, v]) => k + ' ' + v).join(' · ') + ')');
    console.log('  exam   ' + result.exam);
    console.log('  took   ' + ms(result.elapsedMs));
    console.log('Next: judge a rewrite with  oracle-forge judge --exam ' + result.exam + ' --new "YOUR CMD"');
  } else if (result.command === 'inspect') {
    console.log('Oracle Forge · EXAM');
    console.log('  name      ' + result.name);
    console.log('  seal      ' + result.seal);
    console.log('  format    ' + result.format);
    console.log('  cases     ' + result.cases + '  (' + Object.entries(result.categories).map(([k, v]) => k + ' ' + v).join(' · ') + ')');
    console.log('  createdAt ' + result.createdAt);
    console.log('  original  ' + (result.oldCommand || '—'));
  } else if (result.command === 'judge') {
    const glyph = result.verdict === 'PASS_ON_SEALED_EXAM' ? 'PASS_ON_SEALED_EXAM' : 'FAIL';
    console.log('Oracle Forge · ' + glyph);
    console.log('  ' + result.mismatched + ' of ' + result.total + ' sealed cases diverged  (' + ms(result.elapsedMs) + ')');
    console.log('  seal ' + result.seal);
    if (result.counterexample) {
      const c = result.counterexample;
      console.log('');
      console.log('  first mismatch  ' + c.id + ' [' + c.category + ']' + (c.minimized ? '  (minimized)' : ''));
      console.log('  input     ' + truncate(c.input, 300));
      console.log('  expected  ' + truncate(c.expected, 300));
      console.log('  actual    ' + truncate(c.actual, 300));
      if (c.diff) console.log('  diff      ' + c.diff.path);
      if (result.shrink) {
        if (result.shrink.fromTokens > result.shrink.toTokens) {
          console.log('  shrink    ' + result.shrink.fromTokens + ' → ' + result.shrink.toTokens + ' chars  (' + result.shrink.evaluations + ' probes, ' + result.shrink.runnerCalls + ' runner calls)' + (result.shrink.converged ? '' : '  [limit reached; NOT proven minimal]'));
        } else if (result.shrink.fromTokens) {
          console.log('  shrink    no smaller counterexample found (' + result.shrink.toTokens + ' chars; ' + result.shrink.evaluations + ' probes)' + (result.shrink.converged ? '' : '  [limit reached; NOT proven minimal]'));
        }
        else if (result.shrink.skipped) console.log('  shrink    skipped — ' + result.shrink.reason);
        else if (result.shrink.error) console.log('  shrink    failed — ' + result.shrink.error);
      }
    }
    console.log('');
    console.log('  NOT A PROOF: a pass means only that these sealed cases matched; unseen inputs can still diverge.');
  }
}

async function main() {
  const argv = process.argv.slice(2);
  if (!argv.length || argv[0] === '--help' || argv[0] === '-h' || argv[0] === 'help') { console.log(HELP); return; }
  if (argv[0] === '--version' || argv[0] === '-v') { console.log(VERSION); return; }
  const command = argv[0];
  const o = parse(argv.slice(1));
  if (o.help) { console.log(HELP); return; }
  if (fatal) return;
  if (o._.length) { die('unexpected argument: ' + o._[0]); return; }
  if (command !== 'seal' && command !== 'judge' && command !== 'inspect') { die('unknown command: ' + command); return; }
  for (const key of Object.keys(o)) if (key !== '_' && !ALLOWED[command].has(key)) { die('option --' + key + ' is not valid for ' + command); return; }
  const json = !!o.json;
  const timeoutMs = positiveInt(o.timeout, 'timeout', 2000, 2147483647);
  if (fatal) return;

  try {
    if (command === 'seal') {
      if (!o.old) return die('seal needs --old CMD');
      if (!o.seeds) return die('seal needs --seeds FILE');
      const seeds = await readSeeds(o.seeds);
      const c = positiveInt(o.cases, 'cases', 200, 100000);
      if (fatal) return;
      const r = await sealExam({ oldCommand: o.old, seeds, outDir: o.out || '.oracle-forge', count: c, seed: o.seed === undefined ? '1' : String(o.seed), timeoutMs, name: o.name || 'sealed exam' });
      print({ command: 'seal', ok: true, name: r.exam.name, seal: r.exam.seal, cases: r.exam.cases.length, categories: r.exam.generator.categories, exam: r.examPath, elapsedMs: r.elapsedMs }, json);
      return;
    }
    if (command === 'inspect') {
      if (!o.exam) return die('inspect needs --exam FILE');
      const exam = await readExam(o.exam);
      print(inspectExam(exam), json);
      return;
    }
    if (command === 'judge') {
      if (!o.exam) return die('judge needs --exam FILE');
      if (!o.new) return die('judge needs --new CMD');
      const exam = await readExam(o.exam);
      const r = await judgeExam({ exam, newCommand: o.new, oldCommand: o.old || null, timeoutMs, noShrink: !!o['no-shrink'] });
      if (json) {
        const { mismatches, ...summary } = r;
        print(summary, true);
      } else print(r, false);
      process.exitCode = r.verdict === 'PASS_ON_SEALED_EXAM' ? 0 : 1;
      return;
    }
  } catch (e) {
    if (e instanceof ExamError) {
      if (json) process.stdout.write(JSON.stringify({ command, verdict: 'INVALID', error: e.message }, null, 2) + '\n');
      console.error('oracle-forge: INVALID — ' + e.message);
      process.exitCode = 2;
    } else {
      console.error('oracle-forge: error — ' + String(e.message || e));
      process.exitCode = 2;
    }
  }
}

await main();
