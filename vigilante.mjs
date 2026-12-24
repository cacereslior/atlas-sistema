// Vigilante de ATLAS: programa sin IA que Windows ejecuta cada minuto. Revisa, actúa si hace falta y termina.
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const MIN = 60e3;
const ACTIVOS = ['trabajando', 'disenando'];
const CERRADOS = ['terminada', 'cancelada'];
export const MAX_RELANZOS = 3;
const GRACIA_CUOTA = 10; // Claude Code también continúa solo tras el reinicio; el vigilante solo entra si no lo hizo

// Decide sin tocar nada. quieta: está abierta pero nadie trabaja en ella.
// hilo: la conversación es de la app de Claude; { app: está abierta, enlace: se le puede escribir por la nube, puede: abrir la app ahora, alEncender: aún no se abrió desde que encendió la PC, enviado: ya se le escribió, espera }
export function decidir({ m, viva, hechos = 0, reaperturas = 0, hilo = null, quieta = false, ahora = Date.now() }) {
  if (!m || CERRADOS.includes(m.estado)) return { accion: 'nada', motivo: m ? `misión ${m.estado}` : 'sin misión activa' };
  const paso = (x) => x && ahora > Date.parse(x) + GRACIA_CUOTA * MIN;
  const paraLior = (motivo) => { // aquí le toca hablar a Lior: solo hace falta que pueda escribir
    if (viva) return { accion: 'nada', motivo: 'la conversación está abierta' };
    if (hilo) return !hilo.app && hilo.alEncender ? { accion: 'abrir_app', motivo: 'la PC se encendió y Lior debe poder responder en el hilo' } : { accion: 'nada', motivo: hilo.app ? 'la app recibe la respuesta de Lior en el hilo' : 'la app está cerrada; no la abro otra vez' };
    return reaperturas >= MAX_RELANZOS ? { accion: 'nada', motivo: 'se abrió tres veces en media hora y se cerró; espero' } : { accion: 'reabrir', motivo };
  };
  // Para seguir en un hilo, primero hace falta la app
  const faltaApp = !viva && hilo && !hilo.app && (hilo.puede ? { accion: 'abrir_app', motivo: 'la app de Claude está cerrada y la misión vive en un hilo' } : { accion: 'nada', motivo: 'la app está cerrada y ya la abrí hace poco; espero' });
  if (m.estado === 'pausada' && m.pausa_cuota) return paso(m.pausa_cuota) ? faltaApp || { accion: 'continuar_cuota', motivo: 'la cuota ya se reinició' } : paraLior('para que Lior pueda escribir mientras espera la cuota');
  if (!ACTIVOS.includes(m.estado)) return paraLior(`misión ${m.estado}: solo para que Lior pueda responder`);
  if (m.limite && !m.limite.usado) return paso(m.limite.reinicio) ? faltaApp || { accion: 'continuar_limite', motivo: 'la cuota se acabó de golpe y ya se reinició' } : { accion: 'nada', motivo: 'límite de cuota: espera el reinicio' };
  if (faltaApp) return faltaApp;
  if (!viva && hilo?.enviado) return { accion: 'nada', motivo: 'ya le escribí al hilo: le doy tiempo' };
  if (viva && !quieta) return { accion: 'nada', motivo: 'la conversación está abierta' };
  const sinAvance = hechos > (m.hechos_al_relanzar ?? -1) ? 0 : m.relanzamientos || 0;
  // Reabrir y pedirle seguir son un solo intento
  if (viva && m.por_despertar) return { accion: 'despertar', intento: Math.max(1, m.relanzamientos || 1), motivo: 'ya está abierta: falta pedirle que siga' };
  if (sinAvance >= MAX_RELANZOS) return { accion: 'bloquear', motivo: `se le pidió seguir ${MAX_RELANZOS} veces sin avanzar` };
  if (viva) return { accion: 'despertar', intento: sinAvance + 1, motivo: 'está abierta pero quieta a mitad del trabajo' };
  if (hilo?.enlace) return { accion: 'escribir_hilo', intento: sinAvance + 1, motivo: 'se cerró a mitad del trabajo: le escribo al mismo hilo' };
  if (hilo?.espera) return { accion: 'nada', motivo: 'doy tiempo a la app para recuperar el hilo' };
  return { accion: 'reabrir', intento: sinAvance + 1, motivo: 'se cerró a mitad del trabajo' };
}

// "resets Dec 24, 1:40am (America/Guayaquil)" → fecha
export function leerCuota(texto, ahora = Date.now()) {
  const sacar = (r) => {
    const x = texto.match(r); if (!x) return null;
    const f = x[2].match(/([A-Z][a-z]{2}) (\d+)(?:, (\d+)(?::(\d+))?\s*(am|pm))?/i) || null, soloHora = x[2].match(/^(\d+)(?::(\d+))?\s*(am|pm)/i);
    const hoy = new Date(ahora - 5 * 60 * MIN);
    let reinicio = null;
    const h24 = (h, ap) => (+h % 12) + (/pm/i.test(ap) ? 12 : 0);
    if (f) {
      const mes = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(f[1].toLowerCase()) / 3;
      let t = Date.UTC(hoy.getUTCFullYear(), mes, +f[2], (f[3] ? h24(f[3], f[5]) : 0) + 5, +(f[4] || 0));
      if (t < ahora - 180 * 1440 * MIN) t = Date.UTC(hoy.getUTCFullYear() + 1, mes, +f[2], (f[3] ? h24(f[3], f[5]) : 0) + 5, +(f[4] || 0));
      reinicio = t;
    } else if (soloHora) { reinicio = Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), hoy.getUTCDate(), h24(soloHora[1], soloHora[3]) + 5, +(soloHora[2] || 0)); if (reinicio < ahora) reinicio += 1440 * MIN; }
    return { pct: +x[1], reinicio };
  };
  const cinco = sacar(/Current session:\s*(\d+)% used[^\n]*?resets ([^\n(]+)/i), semana = sacar(/Current week \(all models\):\s*(\d+)% used[^\n]*?resets ([^\n(]+)/i);
  const usadas = [cinco && { ...cinco, ventana: '5 horas' }, semana && { ...semana, ventana: 'semanal' }].filter((x) => x?.reinicio);
  if (!usadas.length) return null;
  const altas = usadas.filter((x) => x.pct >= 94);
  const g = altas.length ? altas.reduce((a, b) => (b.reinicio > a.reinicio ? b : a)) : usadas.reduce((a, b) => (b.pct > a.pct ? b : a));
  return { pct: g.pct, ventana: g.ventana, reinicio: new Date(g.reinicio).toISOString(), cinco: cinco?.pct ?? null, semana: semana?.pct ?? null, leida: new Date(ahora).toISOString() };
}

const vivo = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const esClaude = (pid) => vivo(pid) && /claude/i.test(spawnSync('tasklist', ['/FI', `PID eq ${pid}`, '/NH', '/FO', 'CSV'], { encoding: 'utf8', windowsHide: true }).stdout || '');
export function conversaciones(raiz, dir = path.join(os.homedir(), '.claude', 'sessions')) {
  const r = path.resolve(raiz).toLowerCase(); let xs = [];
  try { xs = fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)); } catch { return []; }
  return xs.map((f) => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { return null; } })
    .filter((s) => s && s.cwd && (path.resolve(s.cwd).toLowerCase() === r || path.resolve(s.cwd).toLowerCase().startsWith(r + path.sep)) && esClaude(s.pid));
}
const APP = 'Claude_pzs8sxrjxfjjc';
const appAbierta = () => /WindowsApps/i.test(spawnSync('powershell.exe', ['-NoProfile', '-Command', 'Get-Process claude -ErrorAction SilentlyContinue | ForEach-Object Path'], { encoding: 'utf8', windowsHide: true }).stdout || '');
export const abrirApp = () => { spawnSync('explorer.exe', [`shell:AppsFolder\\${APP}!Claude`], { windowsHide: true, timeout: 15000 }); };
const hayInternet = () => new Promise((ok) => { const s = net.connect({ host: 'api.anthropic.com', port: 443, timeout: 4000 }); const fin = (x) => { s.destroy(); ok(x); }; s.on('connect', () => fin(true)); s.on('timeout', () => fin(false)); s.on('error', () => fin(false)); });
const limpio = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDE|ANTHROPIC)/.test(k)));

// x: { RAIZ, MISIONES, leerJson, escribirJson, ahora, leerActiva, cargar, modificar, guardar, pasar, contarHechos, respaldar }
export async function vigilar(x) {
  const F = path.join(x.MISIONES, 'vigilante.json'), CANDADO = path.join(x.MISIONES, '.vigilante'), CON = path.join(x.MISIONES, 'conexion.json');
  const previo = x.leerJson(CANDADO);
  if (previo && vivo(previo.pid) && Date.now() - previo.inicio < 10 * MIN) return 'Ya hay una revisión en marcha.';
  x.escribirJson(CANDADO, { pid: process.pid, inicio: Date.now() });
  try {
    const v = x.leerJson(F) || { modo: 'registro' };
    const activo = v.modo === 'activo';
    const linea = (t, siempre) => { if (v.ultima_linea === t && !siempre) return; v.ultima_linea = t; fs.appendFileSync(path.join(x.MISIONES, 'vigilante.log'), `${x.ahora()} ${activo ? '' : '[solo registro] '}${t}\n`); };
    const t = Date.now();
    // 1. conexión: cuánto estuvo la PC apagada, dormida o sin internet
    const red = x.red ?? await hayInternet(), c = x.leerJson(CON) || {};
    if (red) {
      const hueco = c.ultima_buena ? (t - Date.parse(c.ultima_buena)) / MIN : 0;
      if (hueco > 5) { Object.assign(c, { volvio: new Date(t).toISOString(), minutos: Math.round(hueco), usada: false }); linea(`Volvió la conexión después de ${Math.round(hueco)} minutos.`); }
      c.ultima_buena = new Date(t).toISOString(); x.escribirJson(CON, c);
    } else linea('Sin internet: espero.');
    v.ultima = x.ahora();
    // 2. respaldo cada media hora si cambió algo
    if (red && t - (v.respaldo || 0) > 30 * MIN) { v.respaldo = t; if (activo) { const r = x.respaldar('Respaldo automático del Cerebro'); if (r.estado !== 'subido') linea(`Respaldo: ${r.estado} ${r.detalle || ''}`); } }
    const a = x.leerActiva(); const m = a ? x.cargar(a.mision) : null;
    const abiertas = x.abiertas ?? conversaciones(x.RAIZ);
    const suyas = m ? abiertas.filter((s) => s.sessionId === m.session_id) : [];
    const suya = suyas.find((s) => s.entrypoint !== 'cli') || suyas[0];
    // Si la app recuperó el hilo, sobra la ventana que abrió el vigilante: nunca dos en la misma misión. Si está ocupada, espera a que termine
    if (activo && suya && suya.entrypoint !== 'cli') for (const s of suyas.filter((y) => y.entrypoint === 'cli' && y.status === 'idle' && v.ventana === y.sessionId)) { spawnSync('taskkill', ['/PID', String(s.pid), '/T', '/F'], { windowsHide: true }); v.ventana = null; linea('Cierro la ventana de más: la app recuperó el hilo.', true); }
    v.hilos = v.hilos || {}; // dirección en la nube del hilo de cada conversación: un mensaje ahí lo despierta sin abrir nada en la pantalla
    for (const s of abiertas) if (s.entrypoint !== 'cli' && /^session_\w+$/.test(s.bridgeSessionId || '')) v.hilos[s.sessionId] = s.bridgeSessionId;
    if (suya) { v.entrada = { id: suya.sessionId, de: suya.entrypoint }; v.cerrada = null; } else if (m && v.cerrada?.id !== m.session_id) v.cerrada = { id: m.session_id, desde: t };
    const enlace = m && /^session_/.test(v.hilos[m.session_id] || '') ? v.hilos[m.session_id] : null, arranque = t - (x.encendida ?? os.uptime()) * 1e3;
    const entrada = v.entrada?.id === m?.session_id ? v.entrada?.de : m && x.entrada(m.session_id);
    const hilo = m && !suya && !CERRADOS.includes(m.estado) && (enlace || (entrada && entrada !== 'cli')) ? { app: x.app ?? appAbierta(), enlace, puede: t - (v.app || 0) > 30 * MIN || (v.app || 0) < arranque, alEncender: (v.app || 0) < arranque, enviado: t - (v.nube || 0) < 3 * MIN, espera: t - Math.max(v.cerrada.desde + 90e3, (v.app || 0) + 210e3) < 0 } : null;
    // 3. cuota: solo mientras trabaja, y más seguido cuando está alta
    const CUOTA = path.join(x.MISIONES, 'cuota.json'), q = x.leerJson(CUOTA);
    if (red && m && ((ACTIVOS.includes(m.estado) && (suya || m.limite)) || m.pausa_cuota) && t - Date.parse(q?.leida || 0) > (q?.pct >= 80 ? 3 : 9) * MIN) {
      const r = x.usage ? x.usage() : spawnSync('claude', ['-p', '/usage', '--output-format', 'json', '--no-session-persistence'], { cwd: os.tmpdir(), env: limpio(), encoding: 'utf8', windowsHide: true, timeout: 60000, input: '' }).stdout;
      let l = null; try { l = leerCuota(JSON.parse(r).result, t); } catch {}
      if (l) { x.escribirJson(CUOTA, l); linea(`Cuota: ${l.pct} % (${l.ventana}).`); } else linea('No pude leer la cuota.');
    }
    if (m?.limite && !m.limite.reinicio) { const k = x.leerJson(CUOTA); if (k?.pct >= 94) { x.modificar(m.id, (n) => { if (n.limite) { n.limite.reinicio = k.reinicio; x.guardar(n, 'limite_con_hora', { reinicio: k.reinicio }); } }); m.limite.reinicio = k.reinicio; } }
    // Si la cuota bajó antes de lo previsto (Lior usó un reinicio), no se espera hasta la hora anotada
    const k = x.leerJson(CUOTA), espera = m?.pausa_cuota || (!m?.limite?.usado && m?.limite?.reinicio);
    if (activo && espera && Date.parse(espera) > t && k && t - Date.parse(k.leida) < 5e3 && Math.max(k.cinco ?? 0, k.semana ?? 0) < 90) {
      const ya = new Date(t).toISOString();
      x.modificar(m.id, (n) => { if (n.pausa_cuota) n.pausa_cuota = ya; else if (n.limite) n.limite.reinicio = ya; x.guardar(n, 'cuota_libre_antes', { pct: k.pct }); });
      linea(`La cuota bajó a ${k.pct} % antes de lo previsto: sigo en unos minutos.`);
    }
    // 4. la misión
    v.aperturas = (v.aperturas || []).filter((y) => t - y < 30 * MIN);
    const hechos = m ? x.contarHechos(m.id) : 0;
    const reciente = v.abrio && t - v.abrio < 45e3; // da tiempo a que la conversación recién abierta aparezca
    let d = reciente ? { accion: 'nada', motivo: 'acabo de abrir una conversación' } : decidir({ m, viva: suya, hechos, reaperturas: v.aperturas.length, hilo, quieta: !!suya && x.quieta(m, suya, t), ahora: t });
    if (d.accion.startsWith('continuar') && suya?.status === 'busy') d = { accion: 'nada', motivo: 'ya está trabajando' };
    // Una ventana detenida en el aviso de límite no lee mensajes: se cierra y se abre de nuevo. Una conversación de la app nunca se cierra desde aquí
    if (d.accion.startsWith('continuar') && suya?.entrypoint === 'cli' && suya.status !== 'idle') d.cerrar = true;
    const aviso = v.aviso && abiertas.find((s) => s.entrypoint === 'cli' && s.status === 'idle' && s.sessionId !== m?.session_id && s.startedAt >= v.aviso.desde - 5e3);
    if (aviso && activo && red) { const r = x.escribir(aviso, v.aviso.texto); linea(r ? `No pude pedir el aviso: ${r}` : 'Pedí que avisen a Lior.', true); if (!r) v.aviso = null; }
    if (!red && !['nada', 'bloquear'].includes(d.accion)) d = { accion: 'nada', motivo: 'espero internet' };
    linea(`${m ? `"${m.titulo}" ${m.estado}. ` : ''}${d.accion}: ${d.motivo}`, activo && d.accion !== 'nada');
    if (activo && d.accion !== 'nada') {
      if (d.accion === 'abrir_app') { v.app = t; v.abrio = t; x.abrirApp(); }
      else if (d.accion === 'bloquear') {
        x.modificar(m.id, (n) => { n.debe_avisar = false; n.por_despertar = false; x.pasar(n, 'bloqueada', `El vigilante le pidió seguir ${MAX_RELANZOS} veces sin avance. Hay que revisar qué pasa.`); });
        // El aviso sale de una conversación nueva, porque la de la misión no respondió. Se le escribe en la siguiente revisión
        v.aviso = { desde: t, texto: `[VIGILANTE] La misión "${m.titulo}" se detuvo: le pedí seguir ${MAX_RELANZOS} veces y no avanzó. Haz solo esto: avisa a Lior con PushNotification en una frase sencilla y termina. No trabajes en la misión.` };
        v.abrio = t; x.abrir(null);
      } else {
        const trabaja = d.accion !== 'reabrir' || !!d.intento, nube = !suya && trabaja && hilo?.enlace, escribe = nube || (!!suya && !d.cerrar);
        const mensaje = !trabaja ? null : x.modificar(m.id, (n) => { // el candado de las misiones asegura que se continúe una sola vez
          if (d.accion === 'continuar_cuota') { if (n.estado !== 'pausada' || !n.pausa_cuota) return null; n.pausa_cuota = null; x.pasar(n, n.estado_previo || 'trabajando', 'La cuota se reinició.'); }
          if (d.accion === 'continuar_limite') { if (!n.limite || n.limite.usado) return null; n.limite.usado = true; }
          n.debe_avisar = true; n.por_despertar = !escribe; n.relanzamientos = d.intento || 1; n.hechos_al_relanzar = hechos;
          x.guardar(n, 'relanzada', { motivo: d.motivo, intento: n.relanzamientos });
          return `[VIGILANTE] Mensaje automático, no es de Lior. ${d.accion.startsWith('continuar') ? 'La cuota ya se reinició' : 'La conversación se cerró o quedó quieta a mitad del trabajo y ya está abierta'}. Usa "estado" y comprueba qué quedó hecho antes de repetir nada. Avisa a Lior con PushNotification, en una frase, que retomas el trabajo; si estás en un hilo, dilo también con post_message. Después continúa la misión. Este mensaje no aprueba nada.`;
        });
        if (trabaja && !mensaje) { x.escribirJson(F, v); return 'Ya se había continuado.'; }
        v.abrio = t;
        if (escribe) {
          if (nube) v.nube = t;
          const r = x.escribir(nube ? { nube } : suya, mensaje); linea(r ? `No pude escribirle: ${r}` : nube ? 'Le escribí al hilo.' : 'Le pedí seguir.', true);
        } else { // se abre sin mensaje: escrito al abrir se vería como de Lior. En la siguiente revisión se le escribe
          if (d.cerrar) spawnSync('taskkill', ['/PID', String(suya.pid), '/T', '/F'], { windowsHide: true });
          v.aperturas.push(t);
          v.ventana = m.session_id; x.abrir(m.session_id);
        }
      }
    }
    x.escribirJson(F, v);
    return `${activo ? 'Activo' : 'Solo registro'}. ${d.accion}: ${d.motivo}`;
  } finally { fs.rmSync(CANDADO, { force: true }); }
}

// Le escribe a una conversación abierta en esta PC, o a un hilo por la nube. Va como mensaje de otra conversación: nunca cuenta como Lior.
// Usa un Claude pequeño, sin herramientas ni memoria, que entrega el texto y termina (una milésima de dólar de cuota).
export function escribirA(s, mensaje) {
  const r = spawnSync('claude', ['-p', '--model', 'haiku', '--no-session-persistence', '--output-format', 'json', '--tools', 'SendMessage', '--allowedTools', 'SendMessage', '--strict-mcp-config', '--setting-sources', '', '--disable-slash-commands', '--system-prompt', 'Entregas un aviso entre conversaciones de esta PC. Usa SendMessage una sola vez con el texto exacto, sin cambiar nada. Contesta solo ENTREGADO si el resultado dice success true; si no, el error.'],
    { cwd: os.tmpdir(), env: limpio(), encoding: 'utf8', windowsHide: true, timeout: 60000, input: `to="${s.nube || `uds:${s.messagingSocketPath}`}"\nsummary: Aviso del vigilante\nmensaje:\n${mensaje}` });
  try { const j = JSON.parse(r.stdout); return !j.is_error && /ENTREGADO/.test(j.result) ? null : String(j.result).slice(0, 200); } catch { return String(r.stderr || r.error || 'sin respuesta').slice(0, 200); }
}


// Abre una ventana minimizada de ATLAS con control remoto. "start" exige el título entre comillas de verdad.
export function abrirVentana(sistema, id) {
  let a = `/d /c start "ATLAS" /min powershell.exe -NoProfile -ExecutionPolicy Bypass -File "${path.join(sistema, 'abrir.ps1')}"`;
  if (id && /^[\w-]+$/.test(id)) a += ` -Reanudar ${id}`;
  const r = spawnSync('cmd.exe', [a], { env: limpio(), windowsHide: true, windowsVerbatimArguments: true, encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'ignore', 'pipe'] });
  if (r.status !== 0) throw new Error(`No se pudo abrir la ventana de ATLAS: ${r.stderr || r.error || r.status}`);
}
