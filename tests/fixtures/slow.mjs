let raw=''; for await (const c of process.stdin) raw += c; await new Promise(r => setTimeout(r, 5000)); process.stdout.write(JSON.stringify({slow:true}));
