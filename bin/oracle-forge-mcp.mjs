#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { readSeeds, readExam, sealExam, judgeExam, inspectExam } from '../src/exam.mjs';

const VERSION = '0.2.1', PROTOCOL = '2025-06-18';
const TOOLS = JSON.parse(await readFile(new URL('../docs/mcp-tools.json', import.meta.url), 'utf8'));
const send = msg => process.stdout.write(JSON.stringify(msg) + '\n');
const error = (id, code, message) => send({ jsonrpc: '2.0', id, error: { code, message } });

async function callTool(name, a = {}) {
  const cwd = a.cwd || process.cwd();
  if (name === 'oracle_seal') {
    if (!a.oldCommand) throw new Error('oldCommand is required');
    const seeds = Array.isArray(a.seeds) ? a.seeds : a.seedsPath ? await readSeeds(a.seedsPath) : null;
    if (!seeds?.length) throw new Error('pass seeds (array) or seedsPath');
    const r = await sealExam({ oldCommand: a.oldCommand, seeds, outDir: a.outDir || '.oracle-forge', count: a.cases ?? 200, seed: a.seed === undefined ? '1' : String(a.seed), timeoutMs: a.timeoutMs ?? 2000, name: a.name || 'sealed exam', cwd });
    return { command: 'seal', ok: true, name: r.exam.name, seal: r.exam.seal, cases: r.exam.cases.length, categories: r.exam.generator.categories, examPath: r.examPath, elapsedMs: r.elapsedMs };
  }
  if (name === 'oracle_judge') {
    if (!a.examPath || !a.newCommand) throw new Error('examPath and newCommand are required');
    const { mismatches, ...summary } = await judgeExam({ exam: await readExam(a.examPath), newCommand: a.newCommand, oldCommand: a.oldCommand || null, timeoutMs: a.timeoutMs ?? 2000, noShrink: !!a.noShrink, cwd });
    return summary;
  }
  if (name === 'oracle_inspect') { if (!a.examPath) throw new Error('examPath is required'); return inspectExam(await readExam(a.examPath)); }
  throw new Error('unknown tool: ' + name);
}

async function dispatch(msg) {
  const { id, method, params } = msg || {};
  if (method && method.startsWith('notifications/')) return;
  if (method === 'initialize') return send({ jsonrpc: '2.0', id, result: { protocolVersion: params?.protocolVersion || PROTOCOL, capabilities: { tools: {} }, serverInfo: { name: 'oracle-forge', version: VERSION } } });
  if (method === 'ping') return send({ jsonrpc: '2.0', id, result: {} });
  if (method === 'tools/list') return send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
  if (method === 'tools/call') {
    try { send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(await callTool(params?.name, params?.arguments || {}), null, 2) }], isError: false } }); }
    catch (e) { send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: String(e.message || e) }], isError: true } }); }
    return;
  }
  if (id != null) error(id, -32601, 'Method not found: ' + String(method));
}

let buf = '', chain = Promise.resolve();
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => {
  buf += chunk; let nl;
  while ((nl = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1); if (!line) continue;
    let msg; try { msg = JSON.parse(line); } catch { error(null, -32700, 'Parse error'); continue; }
    chain = chain.then(() => dispatch(msg)).catch(e => console.error('oracle-forge-mcp:', e));
  }
});
process.stdin.on('end', () => chain.finally(() => process.exit(0)));
