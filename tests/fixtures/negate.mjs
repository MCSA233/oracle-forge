let raw=''; for await (const c of process.stdin) raw += c; const v=JSON.parse(raw); if (typeof v === 'number') process.stdout.write(JSON.stringify(-v)); else process.stdout.write(JSON.stringify(v));
