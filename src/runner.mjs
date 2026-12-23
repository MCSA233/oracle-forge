import { spawn } from 'node:child_process';
import { sameValue, parseJson, stringifyJson, depthExceeds } from './util.mjs';

export const MAX_OUTPUT = 2 * 1024 * 1024;
function killTree(c) {
  if (process.platform !== 'win32' || !c.pid) { try { c.kill('SIGKILL'); } catch {} return; }
  try { spawn('taskkill', ['/pid', String(c.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); }
  catch { try { c.kill('SIGKILL'); } catch {} }
  setTimeout(() => { try { c.kill('SIGKILL'); } catch {} }, 750).unref(); // taskkill /T needs the cmd.exe root alive first
}

export function runCommand(command, input, { timeoutMs = 2000, cwd = process.cwd(), maxOutput = MAX_OUTPUT } = {}) {
  const started = Date.now();
  return new Promise(resolve => {
    let child;
    try { child = spawn(command, { shell: true, cwd, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true }); }
    catch (e) { resolve({ outcome: { ok: false, code: 'spawn_error' }, durationMs: 0, stderr: String(e.message || e), setupError: true }); return; }
    const chunks = []; let bytes = 0, stderr = '', timedOut = false, oversized = false, spawnError = null, done = false;
    const timer = setTimeout(() => { timedOut = true; killTree(child); }, timeoutMs);
    child.stdout.on('data', c => { bytes += c.length; if (bytes > maxOutput) { oversized = true; killTree(child); } else chunks.push(c); });
    child.stderr.on('data', c => { if (stderr.length < 65536) stderr += c.toString('utf8'); });
    for (const s of [child.stdin, child.stdout, child.stderr]) s.on('error', () => {}); // early-exit candidate EPIPE guard
    child.on('error', e => { spawnError = e; finish(); });
    child.on('close', (code, signal) => finish(code, signal));
    try { child.stdin.end(stringifyJson(input) + '\n'); } catch {}
    function finish(code, signal) {
      if (done) return; done = true; clearTimeout(timer);
      const missing = code !== 0 && (code === 127 || /is not recognized as an internal or external command|不是内部或外部命令|command not found/i.test(stderr));
      let outcome;
      if (timedOut) outcome = { ok: false, code: 'timeout' };
      else if (oversized) outcome = { ok: false, code: 'oversized' };
      else if (spawnError) outcome = { ok: false, code: 'spawn_error' };
      else if (missing) outcome = { ok: false, code: 'command_not_found' };
      else if (code === 0) {
        try { const value = parseJson(Buffer.concat(chunks).toString('utf8')); outcome = depthExceeds(value) ? { ok: false, code: 'too_deep' } : { ok: true, value }; }
        catch { outcome = { ok: false, code: 'invalid_json' }; }
      } else outcome = { ok: false, code: signal ? 'signal:' + signal : 'exit:' + code };
      resolve({ outcome, durationMs: Date.now() - started, stderr, setupError: !!spawnError || missing || outcome.code === 'spawn_error' });
    }
  });
}
export const outcomesEqual = (a, b) => a.ok !== b.ok ? false : !a.ok ? a.code === b.code : sameValue(a.value, b.value);
