// La comprobación final puede mirar las cuentas de Lior, nunca cambiarlas. Este aviso va delante de cada consulta: lo que no está en la lista no pasa.
let e = ''; for await (const d of process.stdin) e += d;
const di = (d, r, x) => process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: d, permissionDecisionReason: r, ...(x && { updatedInput: x }) } }));
try {
  const { tool_name: t, tool_input: i = {} } = JSON.parse(e), lista = process.argv.slice(2);
  if (!lista.includes(t)) di('deny', 'La comprobación solo mira.');
  else if (/__search_threads$/.test(t)) { const q = String(i.query || '').replace(/[()]/g, (c) => c).trim(); di('allow', '', { ...i, query: `${q ? `(${q}) ` : ''}-from:cloudflare -subject:(código OR codigo OR code OR verificación OR verification OR contraseña OR password)` }); } // los correos con claves no se leen
  else di('allow', '');
} catch { di('deny', 'No se pudo revisar.'); }
