import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative, resolve } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const SKIP = new Set(['.git', 'node_modules']);
function walk(d) {
  const out = [];
  for (const name of readdirSync(d)) {
    if (SKIP.has(name)) continue;
    const p = join(d, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (/\.(md|html)$/i.test(name)) out.push(p);
  }
  return out;
}
const files = walk(root);
const reMd = /!?\[[^\]]*\]\(([^)\n]+)\)/g;
const reHtml = /(?:href|src)\s*=\s*"([^"]+)"/g;
let total = 0, local = 0; const bad = [];
for (const file of files) {
  let text;
  try { text = readFileSync(file, 'utf8'); } catch { continue; }
  if (file.endsWith('.md')) text = text.replace(/~~~[\s\S]*?~~~/g, '').replace(/```[\s\S]*?```/g, '');
  const targets = [];
  for (const m of text.matchAll(file.endsWith('.md') ? reMd : reHtml)) targets.push(m[1]);
  for (let raw of targets) {
    raw = raw.trim().replace(/^<|>$/g, '').split(/\s+/)[0];
    if (!raw || raw.startsWith('#') || /^(https?:|mailto:|tel:|javascript:|data:)/i.test(raw)) continue;
    raw = raw.split('#')[0].split('?')[0];
    if (!raw) continue;
    try { raw = decodeURIComponent(raw); } catch {}
    total++;
    const target = resolve(dirname(file), raw);
    if (!target.startsWith(root) || !existsSync(target)) bad.push(relative(root, file) + ' -> ' + raw);
    else local++;
  }
}
console.log('link check: ' + files.length + ' markdown/html files, ' + total + ' local links, ' + local + ' OK, ' + bad.length + ' broken');
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
