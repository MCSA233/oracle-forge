#!/usr/bin/env node
// Minimal local MCP server (JSON-RPC over stdio) for Oracle Forge.
import { readSeeds, readExam, sealExam, judgeExam, inspectExam } from '../src/exam.mjs';

const VERSION = '0.1.0';
const PROTOCOL = '2025-06-18';
const TOOLS = [
  {
    name: 'oracle_seal',
    description: 'Seal a behavioral exam from an ORIGINAL implementation and JSON seed array/path. Generates boundary/mutation inputs, records expected outcomes, writes exam.json. Does not need the candidate.',
    inputSchema: {
      type: 'object', additionalProperties: false, required: ['oldCommand'],
      properties: {
        oldCommand: { type: 'string', description: 'Shell command for the original JSONL runner' },
        seeds: { type: 'array', description: 'JSON values used as seeds (preferred)' },
        seedsPath: { type: 'string', description: 'Path to JSONL seeds file (alternative to seeds)' },
        cases: { type: 'integer', minimum: 1, default: 200 },
        seed: { type: 'string', default: '1' },
        outDir: { type: 'string', default: '.oracle-forge' },
        name: { type: 'string' },
        timeoutMs: { type: 'integer', minimum: 1, default: 2000 },
        cwd: { type: 'string', description: 'Working directory for commands (default: server cwd)' }
      }
    }
  },
  {
    name: 'oracle_judge',
    description: 'Verify an exam seal, run a CANDIDATE against every sealed case, and shrink the first mismatch to a counterexample. Returns PASS_ON_SEALED_EXAM, FAIL, or an error. A pass is not a proof of equivalence.',
    inputSchema: {
      type: 'object', additionalProperties: false, required: ['examPath', 'newCommand'],
      properties: {
        examPath: { type: 'string' },
        newCommand: { type: 'string', description: 'Shell command for the candidate JSONL runner' },
        oldCommand: { type: 'string', description: 'Original runner for shrink (defaults to the command stored in the exam)' },
        timeoutMs: { type: 'integer', minimum: 1, default: 2000 },
        noShrink: { type: 'boolean', default: false },
        cwd: { type: 'string' }
      }
    }
  },
  {
    name: 'oracle_inspect',
    description: 'Verify an exam seal and return its name, seal, category counts and a short preview.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['examPath'], properties: { examPath: { type: 'string' }, cwd: { type: 'string' } } }
  }
];

function send(msg) { process.stdout.write(JSON.stringify(msg) + '\n'); }
function error(id, code, message) { send({ jsonrpc: '2.0', id, error: { code, message } }); }

async function callTool(name, args = {}) {
  const cwd = args.cwd || process.cwd();
  if (name === 'oracle_seal') {
    if (!args.oldCommand) throw new Error('oldCommand is required');
    let seeds;
    if (Array.isArray(args.seeds)) seeds = args.seeds;
    else if (args.seedsPath) seeds = await readSeeds(args.seedsPath);
    else throw new Error('pass seeds (array) or seedsPath');
    if (!seeds.length) throw new Error('seeds must not be empty');
    const r = await sealExam({
      oldCommand: args.oldCommand, seeds, outDir: args.outDir || '.oracle-forge', count: args.cases ?? 200,
      seed: args.seed === undefined ? '1' : String(args.seed), timeoutMs: args.timeoutMs ?? 2000,
      name: args.name || 'sealed exam', cwd
    });
    return { command: 'seal', ok: true, name: r.exam.name, seal: r.exam.seal, cases: r.exam.cases.length,
      categories: r.exam.generator.categories, examPath: r.examPath, elapsedMs: r.elapsedMs };
  }
  if (name === 'oracle_judge') {
    if (!args.examPath) throw new Error('examPath is required');
    if (!args.newCommand) throw new Error('newCommand is required');
    const exam = await readExam(args.examPath);
    const r = await judgeExam({ exam, newCommand: args.newCommand, oldCommand: args.oldCommand || null,
      timeoutMs: args.timeoutMs ?? 2000, noShrink: !!args.noShrink, cwd });
    const { mismatches, ...summary } = r;
    return summary;
  }
  if (name === 'oracle_inspect') {
    if (!args.examPath) throw new Error('examPath is required');
    return inspectExam(await readExam(args.examPath));
  }
  throw new Error('unknown tool: ' + name);
}

async function dispatch(msg) {
  const { id, method, params } = msg || {};
  if (method === 'notifications/initialized' || method === 'notifications/cancelled') return;
  if (method === 'initialize') {
    send({ jsonrpc: '2.0', id, result: { protocolVersion: params?.protocolVersion || PROTOCOL,
      capabilities: { tools: {} }, serverInfo: { name: 'oracle-forge', version: VERSION } } });
    return;
  }
  if (method === 'ping') { send({ jsonrpc: '2.0', id, result: {} }); return; }
  if (method === 'tools/list') { send({ jsonrpc: '2.0', id, result: { tools: TOOLS } }); return; }
  if (method === 'tools/call') {
    try {
      const payload = await callTool(params?.name, params?.arguments || {});
      send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }], isError: false } });
    } catch (e) {
      send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: String(e.message || e) }], isError: true } });
    }
    return;
  }
  if (id !== undefined && id !== null) error(id, -32601, 'Method not found: ' + String(method));
}

let buf = '';
let chain = Promise.resolve();
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => {
  buf += chunk;
  let nl;
  while ((nl = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
    if (!line) continue;
    let msg;
    try { msg = JSON.parse(line); } catch { error(null, -32700, 'Parse error'); continue; }
    chain = chain.then(() => dispatch(msg)).catch(e => console.error('oracle-forge-mcp:', e));
  }
});
process.stdin.on('end', () => { chain.finally(() => process.exit(0)); });
