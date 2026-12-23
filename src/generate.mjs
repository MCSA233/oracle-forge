import { canonical, hashSeed, mulberry32, isPlainObject, clone } from './util.mjs';

export const BOUNDARY_STR = [
  '', ' ', '\t', '\n', '\r\n', '  ', '0', '-1', '01', '+1', '1e3', '1.0', 'true', 'false', 'null', 'NaN', 'Infinity', 'undefined',
  'a', 'A', 'é', '中', '😀', '\u0000', '\u200b', '\ufeff', 'a'.repeat(256), 'a'.repeat(2048),
  '"', "'", '\\', '/', '../..', '__proto__', 'constructor', 'toString', '<script>', '&amp;', '%20', ' null ', '9007199254740993',
  'a"b', 'say "hi"', '"quoted"', '  padded  ', 'hello\u00a0world', 'A, B, "C"',
];
const BOUNDARY_NUM = [0, -1, 1, -2, 2, 0.5, -0.5, 0.1, -0.1, 10, 100, 1000, 1e9, -1e9, 2147483647, 2147483648, 9007199254740991, 1e-9, 3.14159];
const TRAP = JSON.parse('{"__proto__":{"polluted":true}}');
const ANY = [null, true, false, [], {}, [null], [0, 0], TRAP, ...BOUNDARY_NUM, ...BOUNDARY_STR];
export const typeOf = v => v === null ? 'null' : Array.isArray(v) ? 'array' : JSON.isRawJSON(v) ? 'number' : typeof v;
const pick = (r, a) => a[Math.floor(r() * a.length)];
const swap = (v, r) => { const a = v.slice(), i = Math.floor(r() * a.length), j = Math.floor(r() * a.length); [a[i], a[j]] = [a[j], a[i]]; return a; };

function tree(root, leaves, limit = 800) {
  const out = [];
  (function walk(v, path) {
    if (out.length >= limit) return;
    if (!leaves || v === null || typeof v !== 'object' || JSON.isRawJSON(v)) out.push({ path, value: v });
    if (Array.isArray(v)) for (let i = 0; i < v.length; i++) walk(v[i], path.concat(i));
    else if (isPlainObject(v)) for (const k of Object.keys(v)) walk(v[k], path.concat(k));
  })(root, []);
  return out;
}
export const collectLeaves = (root, limit = 800) => tree(root, true, limit);
export const collectNodes = (root, limit = 800) => tree(root, false, limit);
export function setAt(root, path, value) {
  if (!path.length) return clone(value);
  const copy = clone(root); let cur = copy;
  for (let i = 0; i < path.length - 1; i++) cur = cur[path[i]];
  cur[path[path.length - 1]] = clone(value);
  return copy;
}

function boundaryFor(v, rng) {
  const t = typeOf(v);
  const pool = t === 'string' ? BOUNDARY_STR : t === 'number' ? BOUNDARY_NUM : t === 'boolean' ? [true, false]
    : t === 'null' ? [null, 0, '', false, [], {}] : t === 'array' ? [[], [null], [0], [0, 0], [{}], ...BOUNDARY_NUM.slice(0, 3)]
    : [{}, TRAP, { value: null }, { value: 0 }, [], null];
  return rng() < (t === 'string' || t === 'number' || t === 'boolean' ? 0.8 : 0.7) ? pick(rng, pool) : pick(rng, ANY);
}
function genBoundary(seed, rng, leaves) {
  if (!leaves.length || rng() < 0.12) return pick(rng, ANY);
  const leaf = pick(rng, leaves); return setAt(seed, leaf.path, boundaryFor(leaf.value, rng));
}
function genMutation(seed, rng, keys) {
  const cs = collectNodes(seed).filter(n => n.value && typeof n.value === 'object');
  if (cs.length && rng() < 0.66) {
    const n = pick(rng, cs), v = n.value; let nv = clone(v);
    if (Array.isArray(v)) {
      const op = Math.floor(rng() * 7);
      nv = op === 0 || !v.length ? [] : op === 1 ? v.slice(0, -1) : op === 2 ? [...v, pick(rng, ANY)] : op === 3 ? v.slice().reverse() : op === 4 ? [v[v.length - 1], ...v] : op === 5 ? v.slice(0, Math.max(1, v.length >> 1)) : swap(v, rng);
    } else {
      const ks = Object.keys(v), k = ks.length ? pick(rng, ks) : pick(rng, keys);
      if (rng() < 0.3) nv[pick(rng, keys)] = pick(rng, ANY);
      else if (ks.length && rng() < 0.34) delete nv[k];
      else if (ks.length && rng() < 0.5) nv[k] = [nv[k]];
      else nv[k] = pick(rng, ANY);
    }
    return setAt(seed, n.path, nv);
  }
  const leaves = collectLeaves(seed); if (!leaves.length) return genBoundary(seed, rng, leaves);
  const leaf = pick(rng, leaves); let nv = clone(leaf.value);
  if (typeof nv === 'string') nv = nv === '' ? 'a' : rng() < 0.35 ? nv.slice(0, nv.length >> 1) : rng() < 0.5 ? nv + pick(rng, [' ', 'a', '0', '_', '\n', '"', '\\']) : rng() < 0.5 ? nv.slice(1) : nv.slice(0, -1);
  else if (typeof nv === 'number') nv += rng() < 0.5 ? 1 : -1;
  else if (typeof nv === 'boolean') nv = !nv; else nv = pick(rng, ANY);
  return setAt(seed, leaf.path, nv);
}
function genType(seed, rng) {
  if (isPlainObject(seed)) return pick(rng, [JSON.stringify(seed), [seed], null, 0, '', 'x', ...ANY.slice(0, 8)]);
  if (Array.isArray(seed)) return pick(rng, [{ value: seed }, JSON.stringify(seed), 0, null, '', ...ANY.slice(0, 6)]);
  if (typeof seed === 'string') return pick(rng, [seed.length, seed.split(''), { value: seed }, seed === '' ? 1 : '', null]);
  if (typeof seed === 'number') return pick(rng, [String(seed), [seed], { value: seed }, seed ? 0 : 1, null]);
  return pick(rng, [0, '', [], {}, true, ...ANY.slice(0, 6)]);
}
export function generateCases(seeds, { count = 200, seed = '1' } = {}) {
  if (!Array.isArray(seeds) || !seeds.length) throw new TypeError('at least one seed is required');
  const rng = mulberry32(hashSeed(String(seed))), out = [], seen = new Set(), categories = { seed: 0, boundary: 0, mutation: 0, type: 0 };
  const add = (value, category) => {
    let c; try { c = canonical(value); } catch { return; }
    if (seen.has(c)) return; seen.add(c); out.push({ category, input: clone(value) }); categories[category]++;
  };
  for (const s of seeds) add(s, 'seed');
  const keys = [...new Set(['x', 'name', 'value', 'extra', 'id', '__proto__', 'constructor', ...seeds.flatMap(s => collectLeaves(s, 200)).flatMap(l => l.path.filter(k => typeof k === 'string'))])];
  const target = Math.max(count, seeds.length);
  for (let a = 0; out.length < target && a < target * 200; a++) {
    const base = seeds[Math.floor(rng() * seeds.length)], q = rng();
    add(q < 0.48 ? genBoundary(base, rng, collectLeaves(base)) : q < 0.84 ? genMutation(base, rng, keys) : genType(base, rng), q < 0.48 ? 'boundary' : q < 0.84 ? 'mutation' : 'type');
  }
  return { cases: out, categories, requested: count, target, generated: out.length };
}
