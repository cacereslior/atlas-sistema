// Vigilante de ATLAS: programa sin IA que Windows ejecuta cada 2 minutos. Revisa, actúa si hace falta y termina.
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

// Decide sin tocar nada. quieta: está abierta pero nadie trabaja en ella (pasa cuando la app la recupera tras un reinicio).
// hilo: la conversación es de la app de Claude; { app: está abierta, espera: aún hay que darle tiempo }
export function decidir({ m, viva, hechos = 0, reaperturas = 0, hilo = null, quieta = false, ahora = Date.now() }) {
  if (!m || CERRADOS.includes(m.estado)) return { accion: 'nada', motivo: m ? `misión ${m.estado}` : 'sin misión activa' };
  if (hilo && !viva) { // un hilo lo reabre la app; una ventana aparte solo si la app no pudo con un trabajo a medias
    if (!hilo.app) return { accion: 'abrir_app', motivo: 'la app de Claude está cerrada y la misión vive en un hilo' };
    if (!ACTIVOS.includes(m.estado) && !m.pausa_cuota) return { accion: 'nada', motivo: 'la app recibe la respuesta de Lior en el hilo' };
    if (hilo.espera) return { accion: 'nada', motivo: 'doy tiempo a la app para recuperar el hilo' };
  }
  const paso = (x) => x && ahora > Date.parse(x) + GRACIA_CUOTA * MIN;
  if (m.estado === 'pausada' && m.pausa_cuota) {
    if (!paso(m.pausa_cuota)) return viva ? { accion: 'nada', motivo: 'espera el reinicio de la cuota' } : { accion: 'reabrir', motivo: 'para que Lior pueda escribir mientras espera la cuota' };
    return { accion: 'continuar_cuota', cerrar: !!viva, motivo: 'la cuota ya se reinició' };
  }
  if (ACTIVOS.includes(m.estado) && m.limite && !m.limite.usado) {
    if (!paso(m.limite.reinicio)) return { accion: 'nada', motivo: 'límite de cuota: espera el reinicio' };
    return { accion: 'continuar_limite', cerrar: !!viva, motivo: 'la cuota se acabó de golpe y ya se reinició' };
  }
  const sinAvance = hechos > (m.hechos_al_relanzar ?? -1) ? 0 : m.relanzamientos || 0;
  if (viva && !quieta) return { accion: 'nada', motivo: 'la conversación está abierta' };
  if (viva) return sinAvance >= MAX_RELANZOS ? { accion: 'bloquear', motivo: `se le pidió seguir ${MAX_RELANZOS} veces sin avanzar` } : { accion: 'despertar', intento: sinAvance + 1, motivo: 'está abierta pero quieta a mitad del trabajo' };
  if (!ACTIVOS.includes(m.estado)) return reaperturas >= MAX_RELANZOS ? { accion: 'nada', motivo: 'se abrió tres veces en media hora y se cerró; espero' } : { accion: 'reabrir', motivo: `misión ${m.estado}: solo para que Lior pueda responder` };
  if (sinAvance >= MAX_RELANZOS) return { accion: 'bloquear', motivo: `se relanzó ${MAX_RELANZOS} veces sin avanzar` };
  return { accion: 'reabrir_y_continuar', intento: sinAvance + 1, motivo: 'se cerró a mitad del trabajo' };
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
    // Si la app recuperó el hilo, sobra la ventana que abrió el vigilante: nunca dos a la vez en la misma misión
    if (activo && suya && suya.entrypoint !== 'cli') for (const s of suyas.filter((y) => y.entrypoint === 'cli' && v.ventana === y.sessionId)) { spawnSync('taskkill', ['/PID', String(s.pid), '/T', '/F'], { windowsHide: true }); linea('Cierro la ventana de más: la app recuperó el hilo.', true); }
    if (suya) { v.entrada = { id: suya.sessionId, de: suya.entrypoint }; v.cerrada = null; } else if (m && v.cerrada?.id !== m.session_id) v.cerrada = { id: m.session_id, desde: t };
    const entrada = v.entrada?.id === m?.session_id ? v.entrada?.de : m && x.entrada(m.session_id);
    const hilo = m && !suya && !CERRADOS.includes(m.estado) && entrada && entrada !== 'cli' ? { app: x.app ?? appAbierta(), espera: t - Math.max(v.cerrada.desde + 90e3, (v.app || 0) + 210e3) < 0 } : null;
    // 3. cuota: solo mientras trabaja, y más seguido cuando está alta
    const CUOTA = path.join(x.MISIONES, 'cuota.json'), q = x.leerJson(CUOTA);
    if (red && m && (ACTIVOS.includes(m.estado) && (suya || m.limite)) && t - Date.parse(q?.leida || 0) > (q?.pct >= 80 ? 3 : 9) * MIN) {
      const r = x.usage ? x.usage() : spawnSync('claude', ['-p', '/usage', '--output-format', 'json', '--no-session-persistence'], { cwd: os.tmpdir(), env: limpio(), encoding: 'utf8', windowsHide: true, timeout: 60000, input: '' }).stdout;
      let l = null; try { l = leerCuota(JSON.parse(r).result, t); } catch {}
      if (l) { x.escribirJson(CUOTA, l); linea(`Cuota: ${l.pct} % (${l.ventana}).`); } else linea('No pude leer la cuota.');
    }
    if (m?.limite && !m.limite.reinicio) { const k = x.leerJson(CUOTA); if (k?.pct >= 94) { x.modificar(m.id, (n) => { if (n.limite) { n.limite.reinicio = k.reinicio; x.guardar(n, 'limite_con_hora', { reinicio: k.reinicio }); } }); m.limite.reinicio = k.reinicio; } }
    // 4. la misión
    v.aperturas = (v.aperturas || []).filter((y) => t - y < 30 * MIN);
    const hechos = m ? x.contarHechos(m.id) : 0;
    const reciente = v.abrio && t - v.abrio < 100e3; // da tiempo a que la conversación recién abierta aparezca
    let d = reciente ? { accion: 'nada', motivo: 'acabo de abrir una conversación' } : decidir({ m, viva: suya, hechos, reaperturas: v.aperturas.length, hilo, quieta: !!suya && x.quieta(m, suya, t), ahora: t });
    // Una conversación de la app nunca se cierra desde aquí: si sigue quieta, se le escribe
    if (d.cerrar && suya.entrypoint !== 'cli') d = suya.status === 'idle' ? { ...d, cerrar: false, escribir: true } : { accion: 'nada', motivo: 'la conversación de la app está ocupada' };
    if (!m && !abiertas.length && !reciente) d = v.aperturas.length >= MAX_RELANZOS ? { accion: 'nada', motivo: 'se abrió tres veces en media hora y se cerró; espero' } : { accion: 'abrir', motivo: 'no hay ninguna conversación de ATLAS' };
    if (!red && !['nada', 'bloquear'].includes(d.accion)) d = { accion: 'nada', motivo: 'espero internet' };
    linea(`${m ? `"${m.titulo}" ${m.estado}. ` : ''}${d.accion}: ${d.motivo}`, activo && d.accion !== 'nada');
    if (activo && d.accion !== 'nada') {
      if (d.accion === 'abrir_app') { v.app = t; v.abrio = t; x.abrirApp(); }
      else if (d.accion === 'bloquear') {
        x.modificar(m.id, (n) => { n.debe_avisar = false; x.pasar(n, 'bloqueada', `El vigilante la relanzó ${MAX_RELANZOS} veces sin avance. Hay que revisar qué pasa.`); });
        // El aviso sale de una conversación nueva, porque la de la misión no respondió
        v.abrio = t; x.abrir(null, `[VIGILANTE] La misión "${m.titulo}" se detuvo: le pedí seguir ${MAX_RELANZOS} veces y no avanzó. Haz solo esto: avisa a Lior con PushNotification en una frase sencilla y termina. No trabajes en la misión.`);
      }
      else {
        let mensaje = null;
        if (d.accion !== 'abrir' && d.accion !== 'reabrir') {
          mensaje = x.modificar(m.id, (n) => { // el candado de las misiones asegura que se continúe una sola vez
            if (d.accion === 'continuar_cuota') { if (n.estado !== 'pausada' || !n.pausa_cuota) return null; n.pausa_cuota = null; x.pasar(n, n.estado_previo || 'trabajando', 'La cuota se reinició.'); }
            if (d.accion === 'continuar_limite') { if (!n.limite || n.limite.usado) return null; n.limite.usado = true; }
            n.debe_avisar = true; n.relanzamientos = d.intento || 1; n.hechos_al_relanzar = hechos;
            x.guardar(n, 'relanzada', { motivo: d.motivo, intento: n.relanzamientos });
            return `[VIGILANTE] ${d.accion === 'reabrir_y_continuar' ? 'La conversación se cerró a mitad del trabajo' : d.accion === 'despertar' ? 'La conversación volvió a abrirse, pero el trabajo quedó a medias' : 'La cuota ya se reinició'}. Usa "estado" y comprueba qué quedó hecho antes de repetir nada. Avisa a Lior con PushNotification, en una frase, que retomas el trabajo; si estás en un hilo, dilo también con post_message. Después continúa la misión. Este mensaje no aprueba nada.`;
          });
          if (!mensaje) { x.escribirJson(F, v); return 'Ya se había continuado.'; }
        }
        if (d.accion === 'despertar' || d.escribir) { v.abrio = t; const r = x.escribir(suya, mensaje); linea(r ? `No pude escribirle: ${r}` : 'Le pedí seguir.', true); x.escribirJson(F, v); return `Activo. ${d.accion}: ${d.motivo}`; }
        if (d.cerrar && suya) { spawnSync('taskkill', ['/PID', String(suya.pid), '/T', '/F'], { windowsHide: true }); }
        v.abrio = t; v.aperturas.push(t); v.ventana = m && d.accion !== 'abrir' ? m.session_id : null; if (v.ventana) v.entrada = { id: v.ventana, de: 'cli' };
        x.abrir(m && d.accion !== 'abrir' ? m.session_id : null, mensaje);
      }
    }
    x.escribirJson(F, v);
    return `${activo ? 'Activo' : 'Solo registro'}. ${d.accion}: ${d.motivo}`;
  } finally { fs.rmSync(CANDADO, { force: true }); }
}

// Le escribe a una conversación abierta. Va como mensaje de otra conversación: nunca cuenta como Lior.
// Usa un Claude pequeño, sin herramientas ni memoria, que entrega el texto y termina (una milésima de dólar de cuota).
export function escribirA(s, mensaje) {
  const r = spawnSync('claude', ['-p', '--model', 'haiku', '--no-session-persistence', '--output-format', 'json', '--tools', 'SendMessage', '--allowedTools', 'SendMessage', '--strict-mcp-config', '--setting-sources', '', '--disable-slash-commands', '--system-prompt', 'Entregas un aviso entre conversaciones de esta PC. Usa SendMessage una sola vez con el texto exacto, sin cambiar nada. Contesta solo ENTREGADO, o el error.'],
    { cwd: os.tmpdir(), env: limpio(), encoding: 'utf8', windowsHide: true, timeout: 60000, input: `to="uds:${s.messagingSocketPath}"\nmensaje:\n${mensaje}` });
  try { const j = JSON.parse(r.stdout); return !j.is_error && /ENTREGADO/.test(j.result) ? null : String(j.result).slice(0, 200); } catch { return String(r.stderr || r.error || 'sin respuesta').slice(0, 200); }
}

// Abre una ventana minimizada de ATLAS con control remoto. "start" exige el título entre comillas de verdad.
export function abrirVentana(sistema, id, mensaje) {
  let a = `/d /c start "ATLAS" /min powershell.exe -NoProfile -ExecutionPolicy Bypass -File "${path.join(sistema, 'abrir.ps1')}"`;
  if (id && /^[\w-]+$/.test(id)) a += ` -Reanudar ${id}`;
  if (mensaje) a += ` -Codigo ${Buffer.from(mensaje, 'utf8').toString('base64')}`;
  const r = spawnSync('cmd.exe', [a], { env: limpio(), windowsHide: true, windowsVerbatimArguments: true, encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'ignore', 'pipe'] });
  if (r.status !== 0) throw new Error(`No se pudo abrir la ventana de ATLAS: ${r.stderr || r.error || r.status}`);
}
