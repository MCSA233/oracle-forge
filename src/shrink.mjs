import { canonical, isPlainObject } from './util.mjs';
import { collectNodes, setAt } from './generate.mjs';
export { setAt as replaceAt } from './generate.mjs';

export function localShrinks(v) {
  const out = [], add = x => { try { canonical(x); out.push(x); } catch {} };
  if (typeof v === 'string') {
    add(''); add('a'); add('0'); add(' '); add('\n');
    if (v.length > 1) { add(v.slice(0, v.length >> 1)); add(v.slice(1)); add(v.slice(0, -1)); }
    if (v.length <= 24) for (let i = 0; i < v.length; i++) add(v.slice(0, i) + v.slice(i + 1));
  } else if (typeof v === 'number') {
    add(0); add(1); add(-1);
    if (Number.isFinite(v)) { add(Math.trunc(v)); add(v / 2); add(v - 1); add(v + 1); add(-v); }
  } else if (typeof v === 'boolean') add(!v);
  else if (v === null) { add(0); add(false); add(''); }
  else if (Array.isArray(v)) {
    add([]); add([null]); add([0]); add([{}]);
    if (v.length) {
      add(v.slice(0, v.length >> 1)); add(v.slice(Math.ceil(v.length / 2))); add([v[0]]); add([v[v.length - 1]]);
      if (v.length <= 12) for (let i = 0; i < v.length; i++) add(v.slice(0, i).concat(v.slice(i + 1)));
    }
  } else if (isPlainObject(v)) {
    add({}); const ks = Object.keys(v);
    if (ks.length) {
      if (ks.length <= 12) for (const k of ks) { const o = structuredClone(v); delete o[k]; add(o); add({ [k]: v[k] }); }
      else for (const k of ks.slice(0, 6)) { const o = structuredClone(v); delete o[k]; add(o); }
    }
  }
  const seen = new Set();
  return out.filter(x => { let k; try { k = canonical(x); } catch { return false; } return !seen.has(k) && seen.add(k); });
}

export async function shrinkInput(input, isMismatch, { maxEvaluations = 400, maxCandidates = 22 } = {}) {
  let best = structuredClone(input), bestKey = canonical(best);
  const inputKey = bestKey, seen = new Set([bestKey]);
  let evals = 0, stop = 'fixpoint';
  while (true) {
    if (evals >= maxEvaluations) { stop = 'budget'; break; }
    const byKey = new Map();
    for (const { path, value } of collectNodes(best, 250)) {
      for (const c of localShrinks(value)) {
        let root; try { root = setAt(best, path, c); } catch { continue; }
        let k; try { k = canonical(root); } catch { continue; }
        if (k.length < bestKey.length && !seen.has(k)) byKey.set(k, root);
      }
    }
    const cands = [...byKey].sort((a, b) => a[0].length - b[0].length).map(e => e[1]);
    if (!cands.length) break;
    let accepted = null;
    for (const c of cands.slice(0, maxCandidates)) {
      if (evals >= maxEvaluations) break;
      evals++;
      let diff = false; try { diff = !!(await isMismatch(c)); } catch {}
      if (diff) { accepted = c; break; }
    }
    if (!accepted) { stop = evals >= maxEvaluations ? 'budget' : cands.length > maxCandidates ? 'candidate-limit' : 'fixpoint'; break; }
    best = accepted; bestKey = canonical(best); seen.add(bestKey);
  }
  return { value: best, evaluations: evals, fromTokens: inputKey.length, toTokens: bestKey.length, stop, converged: stop === 'fixpoint', exhausted: stop === 'budget' };
}
