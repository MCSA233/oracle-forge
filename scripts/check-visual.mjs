import { readFileSync, existsSync } from 'node:fs';
const h = readFileSync('docs/demo-report.html', 'utf8');
const bad = ['${', 'undefined', 'NaN'];
for (const b of bad) { if (h.includes(b)) { console.error('bad marker', b); process.exit(1); } }
for (const good of ['4 / 60', '16 → 4', '2256e5ad', 'PASS', '60 / 60']) if (!h.includes(good)) { console.error('missing', good); process.exit(1); }
const required = ['docs/hero.svg', 'docs/demo-report.png', 'docs/index.html', 'README.zh-CN.md', 'docs/USE_WITH_AI.md', '一键体验.bat', 'AGENTS.md', 'llms.txt', 'docs/mini-exam.png', 'docs/mini-exam-mobile.png'];
for (const f of required) if (!existsSync(f)) { console.error('missing required asset', f); process.exit(1); }
const landing = readFileSync('docs/index.html', 'utf8');
if (!landing.includes('AI 改完代码') || !landing.includes('copy') || !landing.includes('demo-report.html')) { console.error('landing page missing core content'); process.exit(1); }
for (const need of ['id="mini-exam"', 'examReveal', 'sha256:2256e5ad', '5 seeds + 30 boundary + 18 mutation + 7 type', 'trust-steps']) if (!landing.includes(need)) { console.error('landing page missing mini-exam content:', need); process.exit(1); }
console.log('VISUAL_OK', h.length, landing.length);
