// Aviso de Claude Code al motor. Si el motor no contesta, la acción no se hace.
let e = ''; for await (const d of process.stdin) e += d;
const { ATLAS_PUERTO: p, ATLAS_FICHA: f } = process.env, ev = JSON.parse(e);
try {
  const r = await fetch(`http://127.0.0.1:${p}/interno/hook`, { method: 'POST', headers: { 'x-ficha': f, 'content-type': 'application/json' }, body: e, signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw Error(r.status);
  const t = await r.text(); if (t && t !== 'null') process.stdout.write(t);
} catch (x) {
  if (ev.hook_event_name === 'PreToolUse') process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: 'El motor de ATLAS no responde. No hagas nada más.' } }));
}
