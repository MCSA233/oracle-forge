let raw=''; for await (const c of process.stdin) raw += c; const input = JSON.parse(raw);
function normalize(input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('config object expected');
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const tags = Array.isArray(input.tags) ? [...new Set(input.tags.filter(t => typeof t === 'string'))] : [];
  const active = input.active !== false;
  const limit = Number.isInteger(input.limit) && input.limit >= 1 && input.limit <= 100 ? input.limit : 20;
  return { name, tags, active, limit };
}
process.stdout.write(JSON.stringify(normalize(input)));
