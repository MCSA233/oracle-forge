import { createHash } from 'node:crypto';

export const sha256 = t => createHash('sha256').update(t, 'utf8').digest('hex');
export const isPlainObject = v => v !== null && typeof v === 'object' && !Array.isArray(v) && !JSON.isRawJSON(v);
export const tokens = v => canonical(v).length;
export const sameValue = (a, b) => canonical(a) === canonical(b);

export function canonical(v) {
  if (v === null) return 'null';
  if (JSON.isRawJSON(v)) return JSON.stringify(v);
  if (typeof v === 'number') { if (!Number.isFinite(v)) throw new TypeError('non-finite number is not JSON'); return JSON.stringify(Object.is(v, -0) ? 0 : v); }
  if (typeof v === 'string' || typeof v === 'boolean') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (typeof v !== 'object') throw new TypeError('not a JSON value: ' + typeof v);
  return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
}
export function firstDiff(a, b, path = '$') {
  if (JSON.isRawJSON(a) || JSON.isRawJSON(b)) { const x = JSON.stringify(a), y = JSON.stringify(b); return x === y ? null : { path, expected: a, actual: b }; }
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return sameValue(a, b) ? null : { path, expected: a, actual: b };
  if (Array.isArray(a) !== Array.isArray(b)) return { path, expected: a, actual: b };
  if (Array.isArray(a)) {
    for (let i = 0; i < Math.max(a.length, b.length); i++) { if (i >= a.length || i >= b.length) return { path: path + '[' + i + ']', expected: a[i], actual: b[i] }; const d = firstDiff(a[i], b[i], path + '[' + i + ']'); if (d) return d; }
    return null;
  }
  for (const k of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
    if (!Object.hasOwn(a, k) || !Object.hasOwn(b, k)) return { path: path + '.' + k, expected: a[k], actual: b[k] };
    const d = firstDiff(a[k], b[k], path + '.' + k); if (d) return d;
  }
  return null;
}
export function hashSeed(s) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
export function mulberry32(a) { return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const truncate = (v, max = 240) => { const s = typeof v === 'string' ? JSON.stringify(v) : canonical(v); return s.length <= max ? s : s.slice(0, max - 1) + '…'; };
export const ms = n => Number.isFinite(n) ? (n < 10 ? n.toFixed(1) : Math.round(n)) + ' ms' : '—';

export const parseJson = text => JSON.parse(text, (k, v, c) => typeof v === 'number' && !Number.isFinite(v) ? JSON.rawJSON(c?.source || 'null') : v);
export const stringifyJson = value => JSON.stringify(value);
export const clone = v => JSON.isRawJSON(v) ? JSON.rawJSON(JSON.stringify(v)) : Array.isArray(v) ? v.map(clone) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)])) : v;
export function depthExceeds(root, max = 128) { const stack = [[root, 0]]; while (stack.length) { const [v, d] = stack.pop(); if (d > max) return true; if (v !== null && typeof v === 'object' && !JSON.isRawJSON(v)) for (const k of Object.keys(v)) stack.push([v[k], d + 1]); } return false; }
