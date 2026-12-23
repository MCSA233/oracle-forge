let raw = ''; for await (const c of process.stdin) raw += c;
const value = JSON.parse(raw);
// A plausible AI rewrite: the common case is right, but embedded quotes are not doubled.
function csvField(s) {
  if (typeof s !== 'string') throw new TypeError('csvField expects a string');
  if (!/[",\r\n]/.test(s)) return s;
  return '"' + s + '"';
}
process.stdout.write(JSON.stringify(csvField(value)));
