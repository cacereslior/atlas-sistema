// Claude registra qué hará con un mensaje: node mensaje.mjs <n> sumar|despues|cambiar|responder ["nota corta"]
const [n, decision, nota] = process.argv.slice(2), { ATLAS_PUERTO: p, ATLAS_FICHA: f } = process.env;
const r = await fetch(`http://127.0.0.1:${p}/interno/decision`, { method: 'POST', headers: { 'x-ficha': f || '', 'content-type': 'application/json' }, body: JSON.stringify({ n: +n, decision, nota }) }).catch(() => null);
console.log(r ? await r.text() : 'El motor de ATLAS no responde.'); process.exitCode = r?.ok ? 0 : 1;
