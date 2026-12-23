import { canonical, hashSeed, mulberry32, isPlainObject } from './util.mjs';

export const BOUNDARY_STR = [
  '', ' ', '\t', '\n', '\r\n', '  ', '0', '-1', '01', '+1', '1e3', '1.0',
  'true', 'false', 'null', 'NaN', 'Infinity', 'undefined', 'a', 'A', 'é', '中', '😀',
  '\u0000', '\u200b', '\ufeff', 'a'.repeat(256), 'a'.repeat(2048),
  '"', "'", '\\', '/', '../..', '__proto__', 'constructor', 'toString',
  '<script>', '&amp;', '%20', ' null ', '9007199254740993',
  'a"b', 'say "hi"', '"quoted"', '  padded  ', 'hello\u00a0world', 'A, B, "C"'
];
export const BOUNDARY_NUM = [0, -1, 1, -2, 2, 0.5, -0.5, 0.1, -0.1, 10, 100, 1000, 1e9, -1e9,
  2147483647, 2147483648, 9007199254740991, 1e-9, 3.14159];
export const PROTO_TRAP = JSON.parse('{"__proto__":{"polluted":true}}');
export const BOUNDARY_ANY = [null, true, false, [], {}, [null], [0, 0], PROTO_TRAP,
  ...BOUNDARY_NUM, ...BOUNDARY_STR];

export function typeOf(v) {
  return v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
}

export function boundaryFor(v, rng) {
  const t = typeOf(v);
  let pool;
  if (t === 'string') pool = BOUNDARY_STR;
  else if (t === 'number') pool = BOUNDARY_NUM;
  else if (t === 'boolean') pool = [true, false];
  else if (t === 'null') pool = [null, 0, '', false, [], {}];
  else if (t === 'array') pool = [[], [null], [0], [0, 0], [{}], ...BOUNDARY_NUM.slice(0, 3)];
  else pool = [{}, PROTO_TRAP, { value: null }, { value: 0 }, [], null];
  // Keep the type most of the time so the input still reaches the target code path.
  if (t === 'string' || t === 'number' || t === 'boolean') {
    if (rng() < 0.8) return pool[Math.floor(rng() * pool.length)];
    return BOUNDARY_ANY[Math.floor(rng() * BOUNDARY_ANY.length)];
  }
  if (rng() < 0.7) return pool[Math.floor(rng() * pool.length)];
  return BOUNDARY_ANY[Math.floor(rng() * BOUNDARY_ANY.length)];
}

export function collectLeaves(root, limit = 800) {
  const out = [];
  (function walk(v, path) {
    if (out.length >= limit) return;
    if (Array.isArray(v)) {
      for (let i = 0; i < v.length; i++) walk(v[i], path.concat(i));
    } else if (isPlainObject(v)) {
      for (const k of Object.keys(v)) walk(v[k], path.concat(k));
    } else {
      out.push({ path, value: v });
    }
  })(root, []);
  return out;
}

export function collectNodes(root, limit = 800) {
  const out = [];
  (function walk(v, path) {
    if (out.length >= limit) return;
    out.push({ path, value: v });
    if (Array.isArray(v)) for (let i = 0; i < v.length; i++) walk(v[i], path.concat(i));
    else if (isPlainObject(v)) for (const k of Object.keys(v)) walk(v[k], path.concat(k));
  })(root, []);
  return out;
}

export function getAt(root, path) {
  let cur = root;
  for (const k of path) cur = cur[k];
  return cur;
}

export function setAt(root, path, value) {
  if (path.length === 0) return structuredClone(value);
  const copy = structuredClone(root);
  let cur = copy;
  for (let i = 0; i < path.length - 1; i++) cur = cur[path[i]];
  cur[path[path.length - 1]] = structuredClone(value);
  return copy;
}

function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }

function collectKeys(seeds) {
  const keys = new Set(['x', 'name', 'value', 'id', 'extra', '__proto__', 'constructor', '0']);
  for (const l of seeds.flatMap(s => collectLeaves(s, 100))) {
    // leaf path names are enough for extra-key mutation
    for (const k of l.path) if (typeof k === 'string') keys.add(k);
  }
  return [...keys];
}

export function genBoundary(seed, rng, leaves) {
  if (!leaves.length) return pick(rng, BOUNDARY_ANY);
  if (rng() < 0.12) return pick(rng, BOUNDARY_ANY);
  const leaf = pick(rng, leaves);
  const v = boundaryFor(leaf.value, rng);
  return setAt(seed, leaf.path, v);
}

export function genMutation(seed, rng, keys) {
  const nodes = collectNodes(seed);
  const containers = nodes.filter(n => n.value && typeof n.value === 'object');
  if (containers.length && rng() < 0.66) {
    const n = pick(rng, containers);
    const v = n.value;
    let nv;
    if (Array.isArray(v)) {
      const ops = ['remove', 'dup', 'swap', 'append', 'truncate', 'empty', 'reverse'];
      const op = pick(rng, ops.length ? ops : ['empty']);
      if (op === 'empty' || v.length === 0) nv = [];
      else if (op === 'remove') nv = v.slice(0, -1);
      else if (op === 'truncate') nv = v.slice(0, Math.floor(v.length / 2));
      else if (op === 'dup') nv = v.concat([structuredClone(v[v.length - 1])]);
      else if (op === 'swap') { nv = v.slice(); const i = Math.floor(rng() * nv.length); const j = Math.floor(rng() * nv.length); [nv[i], nv[j]] = [nv[j], nv[i]]; }
      else if (op === 'append') nv = v.concat([pick(rng, BOUNDARY_ANY)]);
      else nv = v.slice().reverse();
    } else {
      const ks = Object.keys(v);
      const op = pick(rng, ks.length ? ['delete', 'add', 'replace', 'nest'] : ['add']);
      nv = structuredClone(v);
      if (op === 'delete' && ks.length) delete nv[pick(rng, ks)];
      else if (op === 'add') nv[pick(rng, keys)] = pick(rng, BOUNDARY_ANY);
      else if (op === 'replace' && ks.length) nv[pick(rng, ks)] = pick(rng, BOUNDARY_ANY);
      else if (op === 'nest' && ks.length) nv[pick(rng, ks)] = [nv[pick(rng, ks)]];
    }
    return setAt(seed, n.path, nv);
  }
  const leaves = collectLeaves(seed);
  if (!leaves.length) return genBoundary(seed, rng, leaves);
  const leaf = pick(rng, leaves);
  let nv = structuredClone(leaf.value);
  if (typeof nv === 'string') {
    if (nv.length === 0) nv = 'a';
    else if (rng() < 0.35) nv = nv.slice(0, Math.floor(nv.length / 2));
    else if (rng() < 0.5) nv = nv + pick(rng, [' ', 'a', '0', '_', '\n', '"', '\\']);
    else if (rng() < 0.5) nv = nv.slice(1);
    else nv = nv.slice(0, -1);
  } else if (typeof nv === 'number') {
    nv = rng() < 0.5 ? nv + 1 : nv - 1;
  } else if (typeof nv === 'boolean') nv = !nv;
  else nv = pick(rng, BOUNDARY_ANY);
  return setAt(seed, leaf.path, nv);
}

export function genType(seed, rng) {
  if (isPlainObject(seed)) {
    const opts = [JSON.stringify(seed), [seed], null, 0, '', 'x', ...BOUNDARY_ANY.slice(0, 8)];
    return pick(rng, opts);
  }
  if (Array.isArray(seed)) return pick(rng, [{ value: seed }, JSON.stringify(seed), 0, null, '', ...BOUNDARY_ANY.slice(0, 6)]);
  if (typeof seed === 'string') return pick(rng, [seed.length, seed.split(''), { value: seed }, seed === '' ? 1 : '', null]);
  if (typeof seed === 'number') return pick(rng, [String(seed), [seed], { value: seed }, seed ? 0 : 1, null]);
  return pick(rng, [0, '', [], {}, true, ...BOUNDARY_ANY.slice(0, 6)]);
}

export function generateCases(seeds, { count = 200, seed = '1' } = {}) {
  if (!Array.isArray(seeds) || seeds.length === 0) throw new TypeError('at least one seed is required');
  const rng = mulberry32(hashSeed(String(seed)));
  const keys = collectKeys(seeds);
  const out = [];
  const seen = new Set();
  const categories = { seed: 0, boundary: 0, mutation: 0, type: 0 };
  const add = (value, category) => {
    let c;
    try { c = canonical(value); } catch { return false; }
    if (seen.has(c)) return false;
    seen.add(c); out.push({ category, input: structuredClone(value) }); categories[category]++;
    return true;
  };
  for (const s of seeds) add(s, 'seed');
  const target = Math.max(count, seeds.length);
  let attempts = 0;
  while (out.length < target && attempts < target * 200) {
    attempts++;
    const seedIndex = Math.floor(rng() * seeds.length);
    const base = seeds[seedIndex];
    const leaves = collectLeaves(base);
    const r = rng();
    let value;
    if (r < 0.48) { value = genBoundary(base, rng, leaves); var cat = 'boundary'; }
    else if (r < 0.84) { value = genMutation(base, rng, keys); var cat = 'mutation'; }
    else { value = genType(base, rng); var cat = 'type'; }
    add(value, cat);
  }
  return { cases: out, categories, requested: count, target, generated: out.length, attempts };
}
