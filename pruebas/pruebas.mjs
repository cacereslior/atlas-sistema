// Pruebas sin IA: node pruebas/pruebas.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const aqui = path.dirname(fileURLToPath(import.meta.url));
const grupo = process.argv[2];
if (!grupo) { // sin argumento corre los tres grupos a la vez, cada uno en su carpeta
  const cod = await Promise.all(['cierre', 'limites', 'diseno'].map((g) => new Promise((ok) => {
    const p = spawn('node', [fileURLToPath(import.meta.url), g]); let s = '';
    p.stdout.on('data', (d) => { s += d; }); p.stderr.on('data', (d) => { s += d; });
    p.on('close', (c) => { console.log(`== ${g}\n${s}`); ok(c); });
  })));
  process.exit(cod.some(Boolean) ? 1 : 0);
}
const R = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-pruebas-'));
const P = path.join(R, 'Sistema', 'atlas.mjs');
fs.mkdirSync(path.dirname(P), { recursive: true });
fs.copyFileSync(path.join(aqui, '..', 'atlas.mjs'), P);
const git = (...a) => spawnSync('git', a, { encoding: 'utf8' });
const C = path.join(R, 'Cerebro');
fs.mkdirSync(path.join(C, '02-Proyectos'), { recursive: true });
git('init', '-q', '--bare', '-b', 'main', path.join(R, 'remoto.git')); git('init', '-q', '-b', 'main', C);
for (const [k, v] of [['user.name', 'Prueba'], ['user.email', 'prueba@example.com'], ['remote.origin.url', path.join(R, 'remoto.git')]]) git('-C', C, 'config', k, v);

let S = 'sesion-1', uso = 0, buenas = 0, malas = 0;
const env = () => ({ ...process.env, CLAUDE_CODE_SESSION_ID: S });
const a = (...x) => { const r = spawnSync('node', [P, ...x], { encoding: 'utf8', env: env() }); return { ok: r.status === 0, t: r.stdout + r.stderr }; };
const h = (nombre, d = {}, s = S) => {
  const r = spawnSync('node', [P, 'hook', nombre], { encoding: 'utf8', input: JSON.stringify({ session_id: s, cwd: R, hook_event_name: nombre, ...d }) });
  if (r.status !== 0) throw new Error(`${nombre}: ${r.stderr}`);
  try { return JSON.parse(r.stdout); } catch { return r.stdout; }
};
const lior = (t) => h('UserPromptSubmit', { prompt: t });
const pre = (tool_name, tool_input, s) => { const id = `u${++uso}`; const r = h('PreToolUse', { tool_name, tool_input, tool_use_id: id }, s); return { id, d: r?.hookSpecificOutput?.permissionDecision || 'normal' }; };
const usar = (tool_name, tool_input, como = 'si') => { // si, no, clasificador, falla
  const { id, d } = pre(tool_name, tool_input);
  if (d === 'ask' || como === 'no') h('PermissionRequest', { tool_name, tool_input });
  if (como === 'clasificador') h('PermissionDenied', { tool_name, tool_input, tool_use_id: id });
  if (d !== 'deny' && como === 'si') h('PostToolUse', { tool_name, tool_input, tool_use_id: id, tool_response: 'enviado' });
  if (como === 'falla') h('PostToolUseFailure', { tool_name, tool_input, tool_use_id: id, error: 'Exit code 1' });
  return { d, lote: h('PostToolBatch', { tool_calls: [{ tool_name, tool_input, tool_use_id: id, tool_response: '' }] }) };
};
const avisar = () => usar('PushNotification', { message: 'listo' });
const parar = (x = {}) => h('Stop', { background_tasks: [], ...x });
const act = () => JSON.parse(fs.readFileSync(path.join(R, 'Misiones', 'ACTIVA.json')));
const mis = (id = act().mision) => JSON.parse(fs.readFileSync(path.join(R, 'Misiones', id, 'mision.json')));
const proy = (f, t) => { const d = mis().proyecto; fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, f), t); };
const nota = () => fs.writeFileSync(path.join(C, '02-Proyectos', `${path.basename(mis().proyecto)}.md`), `nota ${Date.now()}`);
const ver = (texto, x) => { x ? buenas++ : malas++; console.log(`${x ? 'bien ' : 'MAL  '} ${texto}`); };
const crear = (titulo, cond = ['--texto', 'existe a.txt', '--tipo', 'archivo', '--comprobacion', 'a.txt'], ...x) => { lior(`haz ${titulo}`); a('nueva', '--titulo', titulo, ...x); a('condicion', ...cond); lior('sí, empieza'); return a('iniciar'); };
const cancelar = () => a('cancelar');
const cam = `node "${P}"`;

try {
  if (grupo === 'cierre') { // 2.1 y 2.2
  lior('¿Qué hora es?'); ver('2.1 una pregunta no crea misión', !fs.existsSync(path.join(R, 'Misiones', 'ACTIVA.json')) && parar() === '');
  lior('Crea una página con "saludo" y ñandú'); ver('nueva', a('nueva', '--titulo', 'Página de prueba').ok);
  ver('2.2 guarda la orden literal', mis().orden_original === 'Crea una página con "saludo" y ñandú' && mis().estado === 'borrador');
  a('condicion', '--texto', 'existe a.txt', '--tipo', 'archivo', '--comprobacion', 'a.txt');
  a('condicion', '--texto', 'a.txt dice hola', '--comprobacion', 'findstr hola a.txt');
  ver('2.3 no inicia sin respuesta de Lior', !a('iniciar').ok && mis().estado === 'borrador');
  ver('2.3 en borrador no escribe ni usa la terminal', pre('Write', { file_path: path.join(R, 'x') }).d === 'deny' && pre('Bash', { command: 'echo x > y' }).d === 'deny' && pre('Read', { file_path: 'x' }).d === 'normal');
  h('UserPromptSubmit', { prompt: '<task-notification>sí</task-notification>' }); h('UserPromptSubmit', { prompt: '[VIGILANTE] sí' });
  ver('un mensaje automático no cuenta como un sí', !a('iniciar').ok);
  lior('sí'); ver('inicia tras el sí', a('iniciar').ok && mis().estado === 'trabajando');
  // 2.4, 2.5, 2.6
  ver('2.5 decir "ya terminé" no cierra', parar({ last_assistant_message: 'ya terminé' }).decision === 'block');
  proy('a.txt', 'adios'); const v = a('verificar').t;
  ver('2.4 dice cuál falta', v.includes('Faltan C2') && parar().reason.includes('C2'));
  proy('a.txt', 'hola'); a('verificar'); ver('las dos pasan', mis().condiciones.every((c) => c.resultado === 'pasa'));
  ver('evidencia en disco', fs.readFileSync(path.join(R, 'Misiones', act().mision, 'evidencia', mis().condiciones[1].evidencia), 'utf8').includes('código de salida: 0'));
  proy('a.txt', 'hola!'); ver('2.6 un cambio posterior caduca el resultado', parar().reason.includes('caducada') && !a('cerrar').ok);
  // 2.7 negativas
  a('verificar');
  ver('un comando que falla no es un no', usar('Bash', { command: 'npm test' }, 'falla').lote === '' && mis().estado === 'trabajando');
  ver('una negativa del clasificador no es de Lior', usar('Bash', { command: 'x' }, 'clasificador').lote === '' && mis().estado === 'trabajando');
  ver('2.7 un no detiene', usar('Bash', { command: 'mkdir negada' }, 'no').lote.continue === false && mis().estado === 'esperando_lior');
  ver('2.7 después no se ejecuta nada', ['Bash', 'Write', 'Read', 'WebFetch'].every((t) => pre(t, { command: 'echo hola', file_path: 'x' }).d === 'deny'));
  h('UserPromptSubmit', { prompt: '<task-notification>fin</task-notification>' }); ver('2.7 un aviso automático no quita la espera', mis().estado === 'esperando_lior');
  ver('2.7 tras el no puede terminar el turno', parar() === '');
  const r = lior('sigue pero sin esa carpeta'); ver('2.7 sigue cuando Lior escribe', mis().estado === 'trabajando' && r.includes('mkdir negada'));
  h('PermissionRequest', { tool_name: 'Bash', tool_input: { command: 'otra' } }); h('Interrupt', { source: 'user', reason: 'permission_denied' });
  ver('un no que corta el turno también detiene', mis().estado === 'esperando_lior'); lior('sigue');
  h('Interrupt', { source: 'user', reason: 'stop' }); ver('si Lior interrumpe, espera', mis().estado === 'esperando_lior'); lior('sigue');
  const p1 = pre('Bash', { command: 'uno' }), p2 = pre('Bash', { command: 'dos' });
  h('PermissionRequest', { tool_name: 'Bash', tool_input: { command: 'dos' } }); h('PostToolUse', { tool_name: 'Bash', tool_use_id: p1.id });
  const par = h('PostToolBatch', { tool_calls: [{ tool_name: 'Bash', tool_use_id: p1.id, tool_input: { command: 'uno' } }, { tool_name: 'Bash', tool_use_id: p2.id, tool_input: { command: 'dos' } }] });
  ver('en llamadas paralelas señala solo la negada', par.continue === false && par.stopReason.includes('dos') && !par.stopReason.includes('uno'));
  // 2.10
  ver('2.10 no cierra con mensajes sin atender', (lior('que diga hola mundo'), parar().reason.includes('hola mundo')) && !a('cerrar').ok);
  for (const m of mis().mensajes_pendientes) a('atender', String(m.n), '--nota', 'hecho');
  ver('agregar condiciones después de iniciar pide permiso', pre('Bash', { command: `node "${P}" condicion --texto x --comprobacion y` }).d === 'ask');
  const pk = pre('Bash', { command: `node "${P}" condicion --texto x --comprobacion y` });
  ver('un no a una orden del programa también detiene', h('PostToolBatch', { tool_calls: [{ tool_name: 'Bash', tool_use_id: pk.id, tool_input: { command: 'condicion' } }] }).continue === false && mis().estado === 'esperando_lior'); lior('sigue');
  for (const m of mis().mensajes_pendientes) a('atender', String(m.n), '--nota', 'hecho');
  // borrados: solo pasan sin preguntar los de la carpeta temporal propia
  const tmp = path.join(R, 'tmp', 'scratchpad'); fs.mkdirSync(path.join(tmp, 'rota'), { recursive: true });
  const tb = '/' + tmp[0].toLowerCase() + tmp.slice(2).replace(/\\/g, '/');
  const borra = (command, tool_name = 'Bash') => { const r = h('PreToolUse', { tool_name, tool_input: { command }, tool_use_id: `b${++uso}`, scratchpad_dir: tmp }); return r?.hookSpecificOutput?.permissionDecision || 'normal'; };
  const libres = [`S=${tb}; CAP=x; rm -r "$S/rota"; mkdir "$S/rota"`, `rm -rf ${tb}/rota`, `rm -rf "${tb}/a b" ${tb}/c`, `rm -f ${tb}/*.txt`, 'rm archivo.txt', 'npm run rm-cache', 'echo hola'];
  const preguntan = [`rm -r /c/ATLAS/Proyectos/borrador-viejo`, `cd /c/x && rm -r y`, 'rm -rf carpeta', `rm -rf ${tb}`, `rm -rf ${tb}/../otra`, `rm -rf ${tb}/rota /c/ATLAS`, `S=${tb}; S=/c; rm -r "$S/rota"`, 'rm -r "$S/rota"', 'S=$(pwd); rm -r "$S/x"', `rm -rf ${tb}/rota; rm -rf /c/ATLAS/Cerebro`, `bash -c "rm -rf /c/x"`, 'rm -rf ~/Documents', `rm -r '$S/rota'`, 'x | xargs rm -rf /c/y'];
  const psPreg = ['Remove-Item C:\\ATLAS\\Proyectos -Recurse -Force', 'rmdir /s /q C:\\x', '$p = "C:\\x"; Remove-Item $p -Recurse'];
  const mal = [...libres.filter((c) => borra(c) !== 'normal'), ...preguntan.filter((c) => borra(c) !== 'ask'), ...psPreg.filter((c) => borra(c, 'PowerShell') !== 'ask'), ...[`Remove-Item "${tmp}\\rota" -Recurse`].filter((c) => borra(c, 'PowerShell') !== 'normal')];
  ver('pregunta antes de borrar, salvo temporales propios', !mal.length || console.log('   ', mal));
  // 2.13 cierre
  a('verificar'); ver('pide la nota del Cerebro', !a('cerrar').ok && parar().reason.includes('nota'));
  nota(); const ce = a('cerrar'); ver('2.13 respaldo subido', ce.t.includes('subido') && git('-C', path.join(R, 'remoto.git'), 'log', '--oneline').stdout.includes('Cierra la misión'));
  ver('2.8 exige el aviso', parar().reason.includes('PushNotification'));
  const id1 = act().mision; avisar(); const fin = parar(); ver('con aviso, termina', fin.systemMessage?.includes('terminada') && mis(id1).estado === 'terminada' && !fs.existsSync(path.join(R, 'Misiones', 'ACTIVA.json')));
  ver('una terminada no cambia', !a('pausar').ok && a('estado', id1).ok);
  }
  if (grupo === 'limites') { // 2.9
  crear('Imposible', ['--texto', 'imposible', '--comprobacion', 'exit 1']);
  a('verificar'); a('verificar'); ver('2.9 dos fallos: sigue', mis().estado === 'trabajando'); a('verificar');
  ver('2.9 tres fallos: bloqueada', mis().estado === 'bloqueada'); ver('2.9 exige avisar', parar().decision === 'block'); avisar(); ver('2.9 avisada, termina el turno', parar() === '');
  lior('prueba otra cosa'); ver('sale del bloqueo cuando Lior escribe', mis().estado === 'trabajando' && mis().fallos_sin_avance === 0);
  let n = 0; while (parar().decision === 'block' && n < 10) n++; ver('nunca llega a 8 cierres seguidos', n < 8 && mis().estado === 'bloqueada');
  // cola y otra sesión
  S = 'sesion-2'; lior('otra tarea'); ver('una segunda misión va a la cola', a('nueva', '--titulo', 'Segunda').t.includes('cola'));
  ver('2.14 otra sesión no se bloquea', pre('Bash', { command: 'echo' }).d === 'normal' && parar() === '' && h('SessionStart').includes('otra conversación'));
  ver('2.14 pero no toca el estado', pre('Write', { file_path: path.join(R, 'Misiones', 'ACTIVA.json') }).d === 'deny' && pre('Bash', { command: 'echo x > Misiones/ACTIVA.json' }).d === 'deny'); S = 'sesion-1';
  // 2.11
  ver('cancelar pide permiso', pre('Bash', { command: `node "${P}" cancelar` }).d === 'ask'); cancelar();
  const q = lior('continúa'); ver('2.11 cancelada no se reanuda', q.includes('cancelada') && !a('reanudar').ok && mis().estado === 'cancelada' && pre('Bash', { command: 'echo' }).d === 'deny');
  // 2.12
  crear('Retomar'); proy('a.txt', 'x'); a('verificar'); lior('mensaje guardado');
  const ss = h('SessionStart', { source: 'resume' }); ver('2.12 al retomar conserva condiciones y mensajes', ss.includes('✓ C1') && ss.includes('mensaje guardado') && ss.length <= 2500);
  ver('pausa', a('pausar').ok && pre('Bash', { command: 'echo' }).d === 'deny' && !a('reanudar').ok); lior('reanuda'); ver('reanuda', a('reanudar').ok && mis().estado === 'trabajando');
  // comandos disfrazados
  a('preguntar', 'algo'); ver('en espera no pasan comandos pegados', [`${cam} estado && del x`, `${cam} estado; echo`, `${cam} estado $(x)`, `${cam} estado "$(x)"`, `${cam} estado > y`, `node otro.mjs estado`, `${cam} estado\necho`].every((c) => pre('Bash', { command: c }).d === 'deny') && pre('Bash', { command: `${cam} estado` }).d === 'normal' && pre('Bash', { command: `${cam} hook Stop` }).d === 'deny');
  // manipulación
  const f = path.join(R, 'Misiones', act().mision, 'mision.json'); const bueno = fs.readFileSync(f, 'utf8');
  fs.writeFileSync(f, bueno.replace('"esperando_lior"', '"trabajando"')); ver('detecta un estado cambiado por fuera', !a('verificar').ok && a('estado').t.includes('ALERTA')); fs.writeFileSync(f, bueno); cancelar();
  // claves
  crear('Claves'); nota(); fs.writeFileSync(path.join(C, 'mala.md'), 'token: ' + 'ghp_' + 'a1B2'.repeat(9)); ver('no sube claves al respaldo', a('respaldar').t.includes('sospechoso')); fs.rmSync(path.join(C, 'mala.md'));
  git('-C', C, 'config', 'remote.origin.url', path.join(R, 'no-existe')); ver('sin internet queda pendiente', a('respaldar').t.includes('pendiente')); git('-C', C, 'config', 'remote.origin.url', path.join(R, 'remoto.git')); cancelar();
  }
  if (grupo === 'diseno') { // 2.15
  ver('misión visual empieza en diseño', crear('Visual', undefined, '--visual').t.includes('diseño') && mis().estado === 'disenando');
  const boc = path.join(R, 'Misiones', act().mision, 'diseno', 'boceto', 'i.html');
  ver('2.15 en diseño no toca el proyecto', pre('Write', { file_path: path.join(mis().proyecto, 'a.txt') }).d === 'deny' && pre('Bash', { command: 'echo' }).d === 'deny' && pre('Write', { file_path: boc }).d === 'normal');
  ver('2.15 no aprueba sin maqueta', !a('aprobar-diseno').ok && !a('verificar').ok);
  fs.mkdirSync(path.dirname(boc), { recursive: true }); fs.writeFileSync(boc, '<meta name=viewport content="width=device-width"><body style="background:#e63">Hola');
  const mq = a('maqueta', 'i.html'); a('maqueta', 'i.html', '--movil'); ver('2.15 captura maquetas', mis().diseno.maquetas.length === 2 && mis().diseno.version === 1 || console.log(mq.t));
  ver('2.15 no aprueba sin Lior', !a('aprobar-diseno').ok); ver('2.15 exige el aviso', parar().decision === 'block'); avisar(); ver('2.15 espera a Lior', parar() === '');
  lior('cambia el color'); a('maqueta', 'i.html'); ver('2.15 un cambio crea otra versión y conserva la anterior', mis().diseno.version === 2 && fs.existsSync(path.join(path.dirname(boc), '..', 'v1-inicio-pc.png')));
  lior('me gusta'); ver('2.15 aprueba y construye', pre('Bash', { command: `${cam} aprobar-diseno` }).d === 'ask' && a('aprobar-diseno').ok && mis().estado === 'trabajando' && mis().diseno.aprobada.version === 2);
  proy('a.txt', 'x'); proy('i.html', 'hola'); a('verificar'); nota(); ver('exige la captura final', !a('cerrar').ok); ver('captura final', a('captura', 'i.html').ok); a('cerrar'); avisar(); parar();
  ver('queda por revisar', mis().estado === 'por_revisar' && !a('aprobar').ok); lior('cambia algo'); ver('Lior pide cambios', a('cambios').ok);
  for (const m of mis().mensajes_pendientes) a('atender', String(m.n), '--nota', 'ok');
  a('verificar'); a('cerrar'); avisar(); parar(); const idv = act().mision; lior('aprobado'); ver('Lior aprueba y termina', a('aprobar').ok && mis(idv).estado === 'terminada');
  const t0 = Date.now(); for (let i = 0; i < 5; i++) h('PreToolUse', { tool_name: 'Read', tool_input: {}, tool_use_id: 'z' }); const ms = (Date.now() - t0) / 5; ver(`cada hook tarda menos de 1 s (${ms.toFixed(0)} ms)`, ms < 1000);
  }
} catch (e) { malas++; console.log(e.stack); }
console.log(`\n${buenas} bien, ${malas} mal`);
const err = path.join(R, 'Misiones', 'errores.log');
if (malas) { console.log(R); if (fs.existsSync(err)) console.log(fs.readFileSync(err, 'utf8').slice(-2500)); } else fs.rmSync(R, { recursive: true, force: true });
process.exitCode = malas ? 1 : 0;
