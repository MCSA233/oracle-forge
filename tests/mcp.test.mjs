import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import readline from 'node:readline';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MCP_BIN = join(ROOT, 'bin', 'oracle-forge-mcp.mjs');
const fixture = (name) => '"' + process.execPath + '" "' + join(ROOT, 'tests', 'fixtures', name + '.mjs') + '"';

function startMcp() {
  const p = spawn(process.execPath, [MCP_BIN], { cwd:ROOT, stdio:['pipe','pipe','pipe'] });
  const pending = new Map(); let next = 1; let stderr = '';
  p.stderr.on('data', d => { stderr += d; });
  readline.createInterface({ input:p.stdout }).on('line', line => {
    const m = JSON.parse(line);
    if (m.id != null && pending.has(m.id)) { const { resolve } = pending.get(m.id); pending.delete(m.id); resolve(m); }
  });
  p.on('close', () => { for (const { reject } of pending.values()) reject(new Error('MCP exited early: ' + stderr)); pending.clear(); });
  const request = (method, params) => new Promise((resolve, reject) => {
    const id = next++; pending.set(id, { resolve, reject });
    p.stdin.write(JSON.stringify({ jsonrpc:'2.0', id, method, params }) + '\n');
  });
  const notify = (method, params) => p.stdin.write(JSON.stringify({ jsonrpc:'2.0', method, params }) + '\n');
  const close = () => new Promise(r => { p.on('close', r); p.stdin.end(); });
  return { p, request, notify, close, stderr: () => stderr };
}

test('MCP initialize, tools/list, seal -> judge -> inspect roundtrip', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'oracle-forge-mcp-'));
  t.after(() => rm(dir, { recursive:true, force:true }));
  const m = startMcp(); t.after(() => { try { m.p.kill(); } catch {} });

  const init = await m.request('initialize', { protocolVersion:'2025-06-18', capabilities:{}, clientInfo:{ name:'test', version:'0' } });
  assert.equal(init.result.serverInfo.name, 'oracle-forge');
  assert.ok(init.result.capabilities.tools);
  m.notify('notifications/initialized', {});

  const list = await m.request('tools/list', {});
  assert.deepEqual(list.result.tools.map(x => x.name).sort(), ['oracle_inspect','oracle_judge','oracle_seal']);

  const sealed = await m.request('tools/call', { name:'oracle_seal', arguments:{ oldCommand:fixture('identity'), seeds:[500,-42,'hello'], cases:8, seed:'mcp-test', outDir:dir, name:'mcp exam' } });
  assert.equal(sealed.result.isError, false, JSON.stringify(sealed.result));
  const s = JSON.parse(sealed.result.content[0].text);
  assert.equal(s.cases, 8);
  assert.match(s.seal, /^sha256:/);

  const judged = await m.request('tools/call', { name:'oracle_judge', arguments:{ examPath:s.examPath, newCommand:fixture('negate') } });
  assert.equal(judged.result.isError, false, JSON.stringify(judged.result));
  const j = JSON.parse(judged.result.content[0].text);
  assert.equal(j.verdict, 'FAIL');
  assert.ok(j.counterexample);

  const inspected = await m.request('tools/call', { name:'oracle_inspect', arguments:{ examPath:s.examPath } });
  assert.equal(inspected.result.isError, false);
  assert.equal(JSON.parse(inspected.result.content[0].text).cases, 8);

  const unknown = await m.request('tools/call', { name:'no_such_tool', arguments:{} });
  assert.equal(unknown.result.isError, true);
  await m.close();
});
