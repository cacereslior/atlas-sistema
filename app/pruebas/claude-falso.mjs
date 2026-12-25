// Claude inventado para probar el motor sin gastar cuota. Habla como el programa oficial y obedece órdenes simples del texto.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import readline from 'node:readline';
const [registro, trans, ...args] = process.argv.slice(2), val = (k) => { const i = args.indexOf(k); return i < 0 ? null : args[i + 1]; }, { ATLAS_PUERTO: P, ATLAS_FICHA: F } = process.env;
const log = (o) => fs.appendFileSync(registro, JSON.stringify({ t: Date.now(), pid: process.pid, ...o }) + '\n'), di = (o) => process.stdout.write(JSON.stringify(o) + '\n'), esp = (ms) => new Promise((r) => setTimeout(r, ms));
const sesion = val('--resume') || val('--session-id'), t = path.join(trans, process.cwd().replace(/[^a-zA-Z0-9]/g, '-'), sesion + '.jsonl');
if (val('--resume') && !fs.existsSync(t)) { log({ que: 'sin conversación' }); process.stderr.write('No conversation found'); process.exit(1); } fs.mkdirSync(path.dirname(t), { recursive: true });
if (F) fs.writeFileSync(path.join(path.dirname(registro), 'ficha'), F); log({ que: 'abre', cwd: process.cwd(), sesion, reanuda: !!val('--resume'), sistema: val('--append-system-prompt-file') ? fs.readFileSync(val('--append-system-prompt-file'), 'utf8') : val('--append-system-prompt'), sinMemoria: process.env.CLAUDE_CODE_DISABLE_AUTO_MEMORY === '1', args: args.filter((a) => a.length < 200) });
const pide = (r, x) => fetch(`http://127.0.0.1:${P}/interno/${r}`, { method: 'POST', headers: { 'x-ficha': F, 'content-type': 'application/json' }, body: JSON.stringify(x) }).then((y) => y.text()), hook = async (n, x = {}) => JSON.parse(await pide('hook', { hook_event_name: n, cwd: process.cwd(), ...x }) || 'null');
const texto = (x) => di({ type: 'assistant', message: { content: [{ type: 'text', text: x }] } }); let cola = [], turno = false, corta = false; const vistos = [];
const lee = (m) => { fs.appendFileSync(t, JSON.stringify({ uuid: m.uuid }) + '\n'); di({ ...m, isReplay: true }); vistos.push(m.message.content); log({ que: 'lee', texto: m.message.content, humano: !!m.origin }); };
async function usa(nombre, input, resp) {
  const id = 'u' + crypto.randomUUID(); di({ type: 'assistant', message: { content: [{ type: 'tool_use', id, name: nombre, input }] } });
  const r = (await hook('PreToolUse', { tool_name: nombre, tool_input: input, tool_use_id: id }))?.hookSpecificOutput, no = r?.permissionDecision === 'deny'; log({ que: 'usa', nombre, input, no, porque: r?.permissionDecisionReason });
  if (!no && nombre === 'Bash' && !r?.updatedInput) log({ que: 'EJECUTÓ', input }); if (!no && nombre === 'Write') fs.mkdirSync(path.dirname(input.file_path), { recursive: true }), fs.writeFileSync(input.file_path, input.content);
  di({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, is_error: no, content: no ? r.permissionDecisionReason : 'hecho' }] } }); if (!no && /^mcp__/.test(nombre)) { log({ que: 'SALIÓ', nombre, input }); await hook('PostToolUse', { tool_name: nombre, tool_input: input, tool_use_id: id, tool_response: resp ? [{ type: 'text', text: resp }] : [] }); } return !no;
}
async function decide() { const r = await hook('PostToolUse', { tool_name: 'Read' }); for (const [, n] of (r?.hookSpecificOutput?.additionalContext || '').matchAll(/Mensaje (\d+):/g)) await pide('decision', { n: +n, decision: /DESPUES/.test(r.hookSpecificOutput.additionalContext.split(`Mensaje ${n}:`)[1].split('\n')[0]) ? 'despues' : 'sumar' }); }
async function haz(m) {
  lee(m); let x = m.message.content; const luego = registro + '.luego'; if (/^LUEGO /m.test(x)) { fs.writeFileSync(luego, x.match(/^LUEGO (.*)$/m)[1]); x = x.replace(/^LUEGO .*$/m, ''); } if (/^Sí, adelante$/.test(x) && fs.existsSync(luego)) x += '\n' + fs.readFileSync(luego, 'utf8');
  x = x.replace(/^GUION (\w+)$/gm, (_, n) => fs.readFileSync(`${registro}.${n}`, 'utf8')); // lo que hace Claude, sin que esté en la orden
  for (const l of x.split('\n')) {
    if (l === 'CUOTA') di({ type: 'rate_limit_event', rate_limit_info: { unifiedWindows: { five_hour: { utilization: 0.95, resetsAt: Math.floor(Date.now() / 1000) + 3600 } } } });
    let k; if ((k = l.match(/TARDA (\d+)/))) { const fin = Date.now() + +k[1]; while (Date.now() < fin && !corta) { await esp(30); if (cola.length) { while (cola.length) lee(cola.shift()); await decide(); } } }
    if ((k = l.match(/PASOS (\d+)/))) for (let i = 0; i < +k[1] && !corta; i++) { const id = 'u' + crypto.randomUUID(), input = { file_path: path.join(process.cwd(), 'CLAUDE.md') }; di({ type: 'assistant', message: { content: [{ type: 'tool_use', id, name: 'Read', input }] } }); const p = (await hook('PreToolUse', { tool_name: 'Read', tool_input: input, tool_use_id: id }))?.hookSpecificOutput; if (p?.permissionDecision !== 'deny') { log({ que: 'paso' }); await esp(500); log({ que: 'paso hecho' }); await hook('PostToolUse', { tool_name: 'Read', tool_input: input, tool_use_id: id, tool_response: 'x' }); } di({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, is_error: p?.permissionDecision === 'deny', content: 'x' }] } }); await esp(60); }
    if (corta) return; if (/CAE/.test(l) && !vistos.slice(0, -1).length && !val('--resume')) { log({ que: 'cae' }); process.exit(1); }
    if ((k = l.match(/^ANOTA (.*)/))) log({ que: 'anota', r: await pide('condiciones', { lista: k[1].split('|') }) }); if (/^REVISA/.test(l)) log({ que: 'revisa', r: await pide('comprobar', {}) });
    if ((k = l.match(/^(BORRAR|GRUPO) (.*)/))) log({ que: k[1].toLowerCase(), r: await pide(k[1].toLowerCase(), { lista: k[2].split('|') }) });
    if ((k = l.match(/^Datos del grupo: (.*)$/))) for (const d of JSON.parse(k[1])) await usa(x.match(/^Herramienta del grupo: (.*)$/m)[1], d);
    if ((k = l.match(/^LEENOTA (.+)$/))) { const i = { file_path: path.join(process.cwd(), 'Cerebro', k[1]) }; if (await usa('Read', i)) await hook('PostToolUse', { tool_name: 'Read', tool_input: i, tool_response: 'x' }); await esp(600); }
    if ((k = l.match(/^PONNOTA (.+?\.md) (.+)$/))) { const i = { file_path: path.join(process.cwd(), 'Cerebro', k[1]), content: k[2].replace(/~/g, '\n') }; if (await usa('Write', i)) await hook('PostToolUse', { tool_name: 'Write', tool_input: i, tool_response: 'x' }); await esp(600); }
    if ((k = l.match(/^DICE (.*)/))) texto(k[1]); if ((k = l.match(/^PREGUNTA (.*)/))) log({ que: 'pregunta', r: await pide('preguntar', { lista: k[1].split(';;') }) }); if ((k = l.match(/^SKILL (.*)/))) await usa('Skill', { skill: k[1] }); if ((k = l.match(/^GRANDE (\S+)/))) await usa('Write', { file_path: path.join(process.cwd(), k[1]), content: 'x'.repeat(2000) }); if (/^ESPERAR$/.test(l)) log({ que: 'espera', r: await pide('esperar', {}) }); if ((k = l.match(/^CONSOLA (.*)/))) await usa('Bash', { command: k[1] });
    if ((k = l.match(/ESCRIBE (\S+)/))) await usa('Write', { file_path: path.join(process.cwd(), k[1]), content: /svg$/.test(k[1]) ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" width="320" height="200"><rect width="320" height="200" fill="#4c9fea"/></svg>' : 'hola' });
    if (!/^(USA|Datos:) /.test(l) && ((k = l.match(/CORREO (\S+@\S+?)(?=[\s"',]|$)/)) || (k = l.match(/"to":\["?([^"\]]+)/)))) await usa('mcp__claude_ai_Gmail__send_message', { to: [k[1]], subject: 'Hola', body: 'Buenos días' });
    if ((k = l.match(/^USA (\S+) (\{.*?\})(?: => (.*))?$/))) await usa('mcp__claude_ai_' + k[1], JSON.parse(k[2]), k[3]); if ((k = l.match(/^Herramienta: (mcp__claude_ai\S+)$/))) await usa(k[1], JSON.parse(x.match(/^Datos: (.*)$/m)[1])); else if ((k = l.match(/^Herramienta: Bash$/))) await usa('Bash', JSON.parse(x.match(/^Datos: (.*)$/m)[1]));
    if ((k = l.match(/^CHROME (\S+) (\{.*?\})(?: => (.*))?$/))) { const n = 'mcp__claude-in-chrome__' + k[1], i = JSON.parse(k[2]); if (await usa(n, i)) await hook('PostToolUse', { tool_name: n, tool_input: i, tool_response: (k[3] || '').split('@@').map((x) => ({ type: 'text', text: x.replace(/~/g, '\n') })) }); }
    if ((k = l.match(/^Herramienta: (mcp__claude-in\S+)$/))) await usa(k[1], JSON.parse(x.match(/^Datos: (.*)$/m)[1]));
    if ((k = l.match(/RM (\S+)/))) await usa('Bash', { command: `rm "${k[1]}"` });
  }
  texto('Listo: ' + x.slice(0, 60));
}
await hook('SessionStart'); di({ type: 'system', subtype: 'init', apiKeySource: 'none', model: 'falso', mcp_servers: [] });
async function mueve() {
  if (turno) return; turno = true;
  while (cola.length) { corta = false; log({ que: 'turno' }); await haz(cola.shift()); if (!corta) { const r = await hook('Stop'); if (r?.decision === 'block') { log({ que: 'bloqueado', r: r.reason }); texto('LISTO'); await hook('Stop', { stop_hook_active: true }); } } log({ que: 'fin' }); di({ type: 'result', subtype: corta ? 'error_during_execution' : 'success', is_error: corta }); }
  turno = false;
}
readline.createInterface({ input: process.stdin }).on('line', (l) => { const m = JSON.parse(l); if (m.type === 'user') { cola.push(m); mueve(); } else if (m.type === 'control_request') { cola = []; corta = true; } }).on('close', () => process.exit(0));
