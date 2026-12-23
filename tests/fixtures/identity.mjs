let raw=''; for await (const c of process.stdin) raw += c; const v=JSON.parse(raw); process.stdout.write(JSON.stringify(v));
