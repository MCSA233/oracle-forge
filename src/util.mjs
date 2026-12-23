import { createHash } from 'node:crypto';

export function sha256(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

/** Deterministic JSON: object keys sorted, arrays order preserved. JSON values only. */
export function canonical(value) {
  if (value === null) return 'null';
  const t = typeof value;
  if (t === 'boolean' || t === 'string') return JSON.stringify(value);
  if (t === 'number') {
    if (!Number.isFinite(value)) throw new TypeError('non-finite number is not JSON');
    return JSON.stringify(Object.is(value, -0) ? 0 : value);
  }
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (t === 'object') {
    const keys = Object.keys(value).sort();
    return '{' + keys.map(k => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
  }
  throw new TypeError('not a JSON value: ' + t);
}

export function sameValue(a, b) {
  return canonical(a) === canonical(b);
}

export function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

/** Return first path where a and b differ, or null. */
export function firstDiff(a, b, path = '$') {
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') {
    return sameValue(a, b) ? null : { path, expected: a, actual: b };
  }
  if (Array.isArray(a) !== Array.isArray(b)) return { path, expected: a, actual: b };
  if (Array.isArray(a)) {
    const n = Math.max(a.length, b.length);
    for (let i = 0; i < n; i++) {
      if (i >= a.length || i >= b.length) return { path: path + '[' + i + ']', expected: a[i], actual: b[i] };
      const d = firstDiff(a[i], b[i], path + '[' + i + ']');
      if (d) return d;
    }
    return null;
  }
  const ka = Object.keys(a).sort(), kb = Object.keys(b).sort();
  const keys = [...new Set([...ka, ...kb])].sort();
  for (const k of keys) {
    if (!Object.prototype.hasOwnProperty.call(a, k) || !Object.prototype.hasOwnProperty.call(b, k)) {
      return { path: path + '.' + k, expected: a[k], actual: b[k] };
    }
    const d = firstDiff(a[k], b[k], path + '.' + k);
    if (d) return d;
  }
  return null;
}

export function hashSeed(text) {
  let h = 2166136261 >>> 0;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** Small deterministic PRNG; returns [0,1). */
export function mulberry32(a) {
  return function() {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function tokens(v) {
  return canonical(v).length;
}

export function truncate(v, max = 240) {
  const s = typeof v === 'string' ? JSON.stringify(v) : canonical(v);
  return s.length <= max ? s : s.slice(0, max - 1) + '…';
}

export function ms(n) {
  return Number.isFinite(n) ? (n < 10 ? n.toFixed(1) : Math.round(n)) + ' ms' : '—';
}
