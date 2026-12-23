import { spawn } from 'node:child_process';
import { sameValue, parseJson, stringifyJson, depthExceeds } from './util.mjs';
import { performance } from 'node:perf_hooks';

export const MAX_OUTPUT = 2 * 1024 * 1024;

function killChild(child) {
  if (process.platform === 'win32' && child.pid) {
    try {
      // taskkill /T walks the tree while cmd.exe is still alive. Kill cmd.exe first
      // and the child node process may be orphaned, keeping stdout open until it exits.
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
    } catch {
      try { child.kill('SIGKILL'); } catch {}
    }
    setTimeout(() => { try { child.kill('SIGKILL'); } catch {} }, 750).unref();
  } else {
    try { child.kill('SIGKILL'); } catch {}
  }
}

/**
 * Run a JSONL runner command once.
 * stdin: one JSON value + newline. stdout: one JSON value on exit 0.
 * Returns {outcome, durationMs, stderr}. outcome: {ok:true,value} | {ok:false,code}.
 */
export async function runCommand(command, input, { timeoutMs = 2000, cwd = process.cwd(), env = process.env, maxOutput = MAX_OUTPUT } = {}) {
  const started = performance.now();
  return await new Promise((resolve) => {
    let child;
    try {
      child = spawn(command, { shell: true, cwd, env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    } catch (e) {
      resolve({ outcome: { ok: false, code: 'spawn_error' }, durationMs: 0, stderr: String(e.message || e) });
      return;
    }
    const chunks = [];
    let total = 0, stderr = '', timedOut = false, oversized = false, spawnError = null, settled = false;
    const timer = setTimeout(() => { timedOut = true; killChild(child); }, timeoutMs);
    child.stdout.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxOutput) { oversized = true; killChild(child); return; }
      chunks.push(chunk);
    });
    child.stderr.on('data', (chunk) => {
      if (stderr.length < 65536) stderr += chunk.toString('utf8');
    });
    child.on('error', (err) => { spawnError = err; finish(); });
    child.on('close', (code, signal) => { finish(code, signal); });
    child.stdin.on('error', () => {}); // candidate may exit before consuming a large stdin (EPIPE/EOF)
    child.stdout.on('error', () => {});
    child.stderr.on('error', () => {});
    try { child.stdin.end(stringifyJson(input) + '\n'); } catch {}
    function finish(code, signal) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const durationMs = performance.now() - started;
      let outcome;
      const missing = code !== 0 && (code === 127 || /is not recognized as an internal or external command|不是内部或外部命令|command not found/i.test(stderr));
      if (timedOut) outcome = { ok: false, code: 'timeout' };
      else if (oversized) outcome = { ok: false, code: 'oversized' };
      else if (spawnError) outcome = { ok: false, code: 'spawn_error' };
      else if (missing) outcome = { ok: false, code: 'command_not_found' };
      else if (code === 0) {
        try {
          const value = parseJson(Buffer.concat(chunks).toString('utf8'));
          outcome = depthExceeds(value) ? { ok: false, code: 'too_deep' } : { ok: true, value };
        }
        catch { outcome = { ok: false, code: 'invalid_json' }; }
      } else if (signal) outcome = { ok: false, code: 'signal:' + signal };
      else outcome = { ok: false, code: 'exit:' + code };
      resolve({ outcome, durationMs, stderr, setupError: !!spawnError || missing || outcome.code === 'spawn_error' });
    }
  });
}

export function outcomesEqual(a, b) {
  if (a.ok !== b.ok) return false;
  if (!a.ok) return a.code === b.code;
  return sameValue(a.value, b.value);
}
