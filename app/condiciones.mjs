// Claude anota qué se va a comprobar, pide la comprobación o se detiene a esperar el sí de Lior: node condiciones.mjs anotar "una" "otra" | revisar | esperar
const [que, ...lista] = process.argv.slice(2), { ATLAS_PUERTO: p, ATLAS_FICHA: f } = process.env;
const r = await fetch(`http://127.0.0.1:${p}/interno/${{ anotar: 'condiciones', esperar: 'esperar' }[que] || 'comprobar'}`, { method: 'POST', headers: { 'x-ficha': f || '', 'content-type': 'application/json' }, body: JSON.stringify({ lista }) }).catch(() => null);
console.log(r ? await r.text() : 'El motor de ATLAS no responde.'); process.exitCode = r?.ok ? 0 : 1;
