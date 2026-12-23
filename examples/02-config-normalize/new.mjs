let raw=''; for await (const c of process.stdin) raw += c; const input = JSON.parse(raw);
function normalize(input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('config object expected');
  const name = String(input.name ?? '').trim();
  const tags = Array.isArray(input.tags) ? [...new Set(input.tags.filter(t => typeof t === 'string'))] : [];
  const active = Boolean(input.active);
  const n = Number(input.limit);
  const limit = Number.isFinite(n) && n >= 1 ? Math.min(100, Math.floor(n)) : 20;
  return { name, tags, active, limit };
}
process.stdout.write(JSON.stringify(normalize(input)));
