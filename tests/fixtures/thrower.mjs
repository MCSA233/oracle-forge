let raw=''; for await (const c of process.stdin) raw += c; JSON.parse(raw); throw new Error('expected failure');
