import { canonical, isPlainObject } from './util.mjs';

export function getAt(root, path) {
  let cur = root;
  for (const k of path) cur = cur[k];
  return cur;
}

/** Immutable-ish replace for JSON trees; path arrays are from collectNodes. */
export function replaceAt(root, path, value) {
  if (path.length === 0) return structuredClone(value);
  const copy = structuredClone(root);
  let cur = copy;
  for (let i = 0; i < path.length - 1; i++) cur = cur[path[i]];
  cur[path[path.length - 1]] = structuredClone(value);
  return copy;
}

function collect(root, limit = 300) {
  const out = [];
  (function walk(v, path) {
    if (out.length >= limit) return;
    out.push({ path, value: v });
    if (Array.isArray(v)) for (let i = 0; i < v.length; i++) walk(v[i], path.concat(i));
    else if (isPlainObject(v)) for (const k of Object.keys(v)) walk(v[k], path.concat(k));
  })(root, []);
  return out;
}

/** Local, semantically simpler replacements for one JSON value. */
export function localShrinks(v) {
  const out = [];
  const add = (x) => {
    try { canonical(x); out.push(x); } catch {}
  };
  if (typeof v === 'string') {
    add(''); add('a'); add('0'); add(' '); add('\n');
    if (v.length > 1) {
      add(v.slice(0, Math.floor(v.length / 2)));
      add(v.slice(1));
      add(v.slice(0, -1));
    }
    if (v.length <= 24) for (let i = 0; i < v.length; i++) add(v.slice(0, i) + v.slice(i + 1));
  } else if (typeof v === 'number') {
    add(0); add(1); add(-1);
    if (Number.isFinite(v)) {
      add(Math.trunc(v)); add(v / 2); add(v - 1); add(v + 1); add(-v);
    }
  } else if (typeof v === 'boolean') {
    add(!v);
  } else if (v === null) {
    add(0); add(false); add('');
  } else if (Array.isArray(v)) {
    add([]); add([null]); add([0]); add([{}]);
    if (v.length) {
      add(v.slice(0, Math.floor(v.length / 2)));
      add(v.slice(Math.ceil(v.length / 2)));
      add([v[0]]); add([v[v.length - 1]]);
      if (v.length <= 12) for (let i = 0; i < v.length; i++) add(v.slice(0, i).concat(v.slice(i + 1)));
    }
  } else if (isPlainObject(v)) {
    add({});
    const keys = Object.keys(v);
    if (keys.length) {
      add({});
      if (keys.length <= 12) {
        for (const k of keys) {
          const o = structuredClone(v); delete o[k]; add(o);
          add({ [k]: v[k] });
        }
      } else {
        for (const k of keys.slice(0, 6)) { const o = structuredClone(v); delete o[k]; add(o); }
      }
    }
  }
  // unique by canonical, preserve order; caller filters size.
  const seen = new Set();
  return out.filter(x => {
    let k; try { k = canonical(x); } catch { return false; }
    if (seen.has(k)) return false; seen.add(k); return true;
  });
}

export async function shrinkInput(input, isMismatch, { maxEvaluations = 400, maxCandidates = 22 } = {}) {
  let best = structuredClone(input);
  let bestKey = canonical(best);
  const inputKey = bestKey;
  let evals = 0;
  const seen = new Set([bestKey]);

  let stop = 'fixpoint';
  while (true) {
    if (evals >= maxEvaluations) { stop = 'budget'; break; }
    const nodes = collect(best, 250);
    const byKey = new Map();
    for (const node of nodes) {
      for (const candidate of localShrinks(node.value)) {
        let root;
        try { root = replaceAt(best, node.path, candidate); } catch { continue; }
        let key;
        try { key = canonical(root); } catch { continue; }
        if (key.length >= bestKey.length || seen.has(key)) continue;
        byKey.set(key, root);
      }
    }
    const candidates = [...byKey.entries()].sort((a, b) => a[0].length - b[0].length).map(e => e[1]);
    if (!candidates.length) { stop = 'fixpoint'; break; }
    let accepted = null;
    for (const candidate of candidates.slice(0, maxCandidates)) {
      if (evals >= maxEvaluations) break;
      evals++;
      let differs = false;
      try { differs = !!(await isMismatch(candidate)); } catch { differs = false; }
      if (differs) { accepted = candidate; break; }
    }
    if (!accepted) {
      stop = evals >= maxEvaluations ? 'budget' : candidates.length > maxCandidates ? 'candidate-limit' : 'fixpoint';
      break;
    }
    best = accepted; bestKey = canonical(best); seen.add(bestKey);
  }
  return { value: best, evaluations: evals, fromTokens: inputKey.length, toTokens: bestKey.length,
    stop, converged: stop === 'fixpoint', exhausted: stop === 'budget' };
}
