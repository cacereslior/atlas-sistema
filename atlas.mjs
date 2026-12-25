// ATLAS: misiones y verificador. Sin dependencias. Ver LEEME.md.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { leerNuevos, tamano, deWake } from './autoria.mjs';
import { revisar } from './delicado.mjs';
import { proteger, limpiar, lista as listaCopias } from './copias.mjs';
import { vigilar, abrirApp, abrirVentana, escribirA } from './vigilante.mjs';
import { datosDe, mira, revisarApp, apagar, encender } from './aplicacion.mjs';

const PROGRAMA = fileURLToPath(import.meta.url);
const RAIZ = path.resolve(path.dirname(PROGRAMA), '..');
const MISIONES = path.join(RAIZ, 'Misiones');
const PROYECTOS = path.join(RAIZ, 'Proyectos');
const CEREBRO = path.join(RAIZ, 'Cerebro');
const ACTIVA = path.join(MISIONES, 'ACTIVA.json');
const SESIONES = path.join(MISIONES, 'sesiones');
const CUOTA = path.join(MISIONES, 'cuota.json');
const CONEXION = path.join(MISIONES, 'conexion.json');
const LIMITE_CUOTA = 94; // decisión de Lior (D3)
const MINUTOS_CIERRE = 6; // margen para terminar el paso antes de pausar
const SEGUNDOS_APERTURA = 5;
const MINUTOS_GUARDADA = 30; // decisión de Lior (D2)
const MAX_FALLOS = 3;
const MAX_CIERRES = 5; // Claude Code corta a las 8 continuaciones seguidas

const TRANSICIONES = {
  borrador: ['disenando', 'trabajando', 'pausada', 'cancelada'],
  disenando: ['trabajando', 'esperando_lior', 'bloqueada', 'pausada', 'cancelada'],
  trabajando: ['esperando_lior', 'por_revisar', 'bloqueada', 'pausada', 'terminada', 'cancelada'],
  esperando_lior: ['disenando', 'trabajando', 'pausada', 'cancelada'],
  por_revisar: ['trabajando', 'terminada', 'pausada', 'cancelada'],
  bloqueada: ['disenando', 'trabajando', 'pausada', 'cancelada'],
  pausada: ['borrador', 'disenando', 'trabajando', 'esperando_lior', 'por_revisar', 'bloqueada', 'cancelada'],
  terminada: [],
  cancelada: [],
};

// ---------- utilidades ----------
class Falla extends Error {}
const exigir = (ok, texto) => { if (!ok) throw new Falla(texto); };
const ahora = () => new Date(Date.now() - 5 * 3600e3).toISOString().replace('Z', '-05:00'); // America/Guayaquil, sin horario de verano
const sha = (x) => crypto.createHash('sha256').update(x).digest('hex');
const dormir = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const leerJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };

function escribir(archivo, texto) {
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  const tmp = `${archivo}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, texto, 'utf8');
  for (let i = 0; ; i++) {
    try { return fs.renameSync(tmp, archivo); } catch (e) { if (i > 40) throw e; dormir(25); } // Windows: archivo abierto por otro
  }
}
const escribirJson = (f, x) => escribir(f, JSON.stringify(x, null, 2) + '\n');

const CLAVES = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(-----END [A-Z ]*PRIVATE KEY-----|$)/g,
  /\b(sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[A-Z0-9]{16}|AIza[A-Za-z0-9_-]{30,}|xox[abprs]-[A-Za-z0-9-]{10,}|eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+)/g,
  /\b(password|passwd|contraseña|clave|secret|token|api[_-]?key)(["']?\s*[:=]\s*["']?)([^\s"',;]{8,})/gi,
];
const ocultar = (t) => CLAVES.reduce((s, r, i) => s.replace(r, i === 2 ? '$1$2[OCULTO]' : '[OCULTO]'), String(t));
const tieneClave = (t) => ocultar(t) !== String(t);

function conCandado(fn) {
  fs.mkdirSync(MISIONES, { recursive: true });
  const c = path.join(MISIONES, '.candado');
  for (let i = 0; ; i++) {
    try { fs.closeSync(fs.openSync(c, 'wx')); break; } catch (e) {
      if (e.code !== 'EEXIST' && e.code !== 'EPERM') throw e;
      try { if (Date.now() - fs.statSync(c).mtimeMs > 10000) fs.rmSync(c, { force: true }); } catch {}
      if (i > 200) throw new Falla('Otro proceso de ATLAS tiene ocupadas las misiones.');
      dormir(25);
    }
  }
  try { return fn(); } finally { fs.rmSync(c, { force: true }); }
}

// ---------- misiones ----------
const carpeta = (id) => path.join(MISIONES, id);
const leerActiva = () => leerJson(ACTIVA);
const leerEventos = (id) => {
  try { return fs.readFileSync(path.join(carpeta(id), 'eventos.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); }
  catch (e) { if (e.code === 'ENOENT') return []; throw e; }
};

function cargar(id) {
  exigir(/^[\w-]+$/.test(id || ''), 'Id de misión no válido.');
  const m = leerJson(path.join(carpeta(id), 'mision.json'));
  exigir(m, `No existe la misión ${id}.`);
  return m;
}

function integra(m) {
  let previo = null;
  for (const e of leerEventos(m.id)) {
    const { hash, ...resto } = e;
    if (resto.previo !== previo || sha(JSON.stringify(resto)) !== hash) return false;
    previo = hash;
  }
  return previo === m.hash_ultimo_evento && m.sello === sello(m);
}
const sello = ({ sello: _, ...m }) => sha(JSON.stringify(m));

// Siempre dentro de conCandado: agrega el evento y guarda la misión
function guardar(m, tipo, datos = {}) {
  const e = { hora: ahora(), n: leerEventos(m.id).length + 1, tipo, ...datos, previo: m.hash_ultimo_evento };
  e.hash = sha(JSON.stringify(e));
  fs.mkdirSync(carpeta(m.id), { recursive: true });
  fs.appendFileSync(path.join(carpeta(m.id), 'eventos.jsonl'), JSON.stringify(e) + '\n', 'utf8');
  m.hash_ultimo_evento = e.hash;
  m.sello = sello(m);
  escribirJson(path.join(carpeta(m.id), 'mision.json'), m);
  return e;
}

function pasar(m, estado, motivo = null) {
  exigir(TRANSICIONES[m.estado]?.includes(estado), `Una misión "${m.estado}" no puede pasar a "${estado}".`);
  const desde = m.estado;
  if (['esperando_lior', 'pausada', 'bloqueada'].includes(estado) && !['esperando_lior', 'bloqueada'].includes(desde)) m.estado_previo = desde;
  m.estado = estado;
  m.motivo = motivo;
  m.aviso = null;
  m.cierres_negados = 0;
  m.cuota_aviso = null;
  guardar(m, 'estado', { desde, a: estado, motivo });
}

function modificar(id, fn) {
  return conCandado(() => {
    const m = cargar(id);
    exigir(integra(m), `El historial de ${id} no coincide con su estado: alguien cambió los archivos por fuera. No sigo; díselo a Lior.`);
    return fn(m);
  });
}

const idSesion = () => process.env.CLAUDE_CODE_SESSION_ID || null;
function misionActiva(op) {
  const id = op?.mision || leerActiva()?.mision;
  exigir(id, 'No hay ninguna misión activa.');
  return id;
}
const ultimo = (ev, ...tipos) => ev.findLast((e) => tipos.includes(e.tipo))?.n ?? 0;
const nuevo = (e) => !e.guardada; // una orden guardada no aprueba nada hasta que Lior la confirme
function exigirMensajeTras(m, tipos, { copia = false } = {}) {
  const ev = leerEventos(m.id);
  const corte = ev.findLast((e) => tipos.includes(e.tipo));
  const directo = ev.some((e) => e.tipo === 'mensaje_lior' && nuevo(e) && e.n > (corte?.n ?? 0));
  const porCopia = copia && ev.some((e) => e.tipo === 'copia_lior' && Date.parse(e.escrito) > Date.parse(corte?.hora ?? 0));
  exigir(directo || porCopia, 'Falta la respuesta de Lior. Muéstraselo, termina el turno y espera su mensaje.');
}

// ---------- mensajes de Lior ----------
const archivoSesion = (ses) => path.join(SESIONES, `${ses}.json`);
const leerSesion = (ses) => leerJson(archivoSesion(ses)) || {};
const OBEDECER_YA = /^\s*(cancel|deten|par[ae]\b|alto|stop|no\b|pausa)/i; // frenar se obedece sin confirmar

function aplicarMensaje(m, x) {
  if (leerEventos(m.id).some((e) => e.uuid === x.uuid)) return;
  const texto = ocultar(x.texto);
  if (x.tipo === 'ajeno') { guardar(m, 'mensaje_ajeno', { texto: texto.slice(0, 300), uuid: x.uuid }); return; }
  if (x.tipo === 'copia') { guardar(m, 'copia_lior', { texto, escrito: x.escrito, uuid: x.uuid }); return; }
  if (m.estado === 'terminada') return;
  const antes = m.estado;
  const ev = guardar(m, 'mensaje_lior', { texto, uuid: x.uuid, ...(x.guardada && { guardada: true }) });
  if (['trabajando', 'disenando', 'esperando_lior', 'bloqueada'].includes(antes)) { m.mensajes_pendientes.push({ n: ev.n, texto }); guardar(m, 'mensaje_pendiente', { mensaje: ev.n }); }
  if (x.guardada) return;
  if (antes === 'esperando_lior' || antes === 'bloqueada') {
    m.fallos_sin_avance = 0; m.ultimo_fallo = null; m.relanzamientos = 0;
    pasar(m, m.estado_previo || 'trabajando');
  }
}

// ¿Este mensaje quedó guardado mientras la PC estaba desconectada? En un hilo se sabe la hora de envío; si no, se estima.
function esGuardada(x) {
  if (OBEDECER_YA.test(x.texto)) return false;
  const llego = Date.parse(x.hora) || Date.now();
  if (x.enviado) return llego - Date.parse(x.enviado) > MINUTOS_GUARDADA * 60e3;
  const c = leerJson(CONEXION);
  if (c?.ultima_buena && llego - Date.parse(c.ultima_buena) > MINUTOS_GUARDADA * 60e3) return true;
  return !!c?.volvio && c.minutos > MINUTOS_GUARDADA && !c.usada && llego >= Date.parse(c.volvio) - 60e3 && llego - Date.parse(c.volvio) < 10 * 60e3;
}

// Lee lo nuevo de la transcripción y anota solo lo que Claude Code marca como escrito por Lior
function sincronizar(ses, ruta, esperar = false) {
  if (!ses) return;
  const f = archivoSesion(ses);
  if (!ruta) ruta = leerSesion(ses).transcripcion;
  if (!ruta) return;
  if (esperar) { // el mensaje que abrió el turno puede tardar un instante en guardarse
    const s = leerSesion(ses);
    for (let i = 0; s.por_ver && i < 30 && !leerNuevos(ruta, s.leido || 0).filas.some((x) => x.visto === s.por_ver); i++) dormir(50);
  }
  conCandado(() => {
    const s = leerSesion(ses);
    s.transcripcion = ruta;
    if (s.leido === undefined) { s.leido = tamano(ruta); return escribirJson(f, s); }
    const { filas, hasta } = leerNuevos(ruta, s.leido);
    if (hasta === s.leido) return;
    const a = leerActiva(), m = a && a.session_id === ses ? cargar(a.mision) : null;
    if (m) exigir(integra(m), `El historial de ${m.id} no coincide con su estado: alguien cambió los archivos por fuera. No sigo; díselo a Lior.`);
    for (const x of filas) {
      if (x.visto && x.visto === s.por_ver) s.por_ver = null;
      if (!x.tipo) continue;
      // Texto que ya venía al abrir la terminal: lo pudo poner un programa, así que no cuenta como respuesta de Lior
      if (x.terminal && Math.abs(Date.parse(x.hora) - (s.abierta || 0)) < SEGUNDOS_APERTURA * 1e3) x.tipo = 'ajeno';
      if (x.tipo === 'lior') {
        x.guardada = esGuardada(x);
        const t = ocultar(x.texto);
        if (x.guardada) { s.confirmar = t; const c = leerJson(CONEXION); if (c && !x.enviado) escribirJson(CONEXION, { ...c, usada: true, ultima_buena: new Date().toISOString() }); }
        else { s.ultimo_mensaje = s.confirmar ? `${s.confirmar}\n(Lior lo confirmó después: ${t})` : t; s.confirmar = null; }
        s.hora = ahora();
      }
      if (m) aplicarMensaje(m, x);
    }
    s.leido = hasta;
    escribirJson(f, s);
  });
}

// Pausa por cuota: la pone y la quita el programa, no Lior
const cuotaAlta = () => { const c = leerJson(CUOTA); return c && c.pct >= LIMITE_CUOTA && Date.parse(c.reinicio) > Date.now() ? c : null; };
const horaCorta = (x) => new Date(Date.parse(x) - 5 * 3600e3).toISOString().slice(5, 16).replace('T', ' a las ');

// Huella de los archivos del proyecto: si cambia, lo verificado caduca
function huella(dir) {
  const h = crypto.createHash('sha256');
  const ver = (d) => {
    let xs; try { xs = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const x of xs.sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (x.name === '.git' || x.name === 'node_modules') continue;
      const p = path.join(d, x.name);
      if (x.isDirectory()) ver(p);
      else if (x.isFile()) { const s = fs.statSync(p); h.update(`${path.relative(dir, p)}|${s.size}|${s.size < 5e6 ? sha(fs.readFileSync(p)) : s.mtimeMs}\n`); }
    }
  };
  ver(dir);
  return h.digest('hex');
}
const commitDe = (dir) => {
  if (!fs.existsSync(path.join(dir, '.git'))) return null;
  const r = spawnSync('git', ['-C', dir, 'rev-parse', 'HEAD'], { encoding: 'utf8', windowsHide: true });
  return r.status === 0 ? r.stdout.trim() : null;
};

function faltantes(m) {
  const h = huella(m.proyecto);
  return m.condiciones.filter((c) => c.tipo !== 'lior').flatMap((c) =>
    c.resultado !== 'pasa' ? [`${c.id} (${c.resultado}): ${c.texto}`]
      : c.huella !== h ? [`${c.id} (caducada, el proyecto cambió después de verificar): ${c.texto}`] : []);
}

// ---------- verificador ----------
function ejecutar(comando, cwd, segundos) {
  return new Promise((listo) => {
    const p = spawn(comando, { cwd, shell: true, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let salida = '', vencio = false;
    const sumar = (d) => { if (salida.length < 1e6) salida += d; };
    p.stdout.on('data', sumar); p.stderr.on('data', sumar);
    const t = setTimeout(() => {
      vencio = true;
      if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(p.pid), '/T', '/F'], { windowsHide: true }); else p.kill('SIGKILL');
    }, segundos * 1000);
    p.on('error', (e) => { clearTimeout(t); listo({ codigo: -1, salida: String(e), vencio }); });
    p.on('close', (codigo) => { clearTimeout(t); listo({ codigo, salida, vencio }); });
  });
}

async function comprobar(m) {
  const sello = ahora().slice(0, 19).replace(/:/g, '-');
  const res = {};
  for (const c of m.condiciones) {
    if (c.tipo === 'lior') continue;
    let r;
    if (c.tipo === 'archivo') {
      const f = path.resolve(m.proyecto, c.comprobacion);
      const existe = fs.existsSync(f) && fs.statSync(f).isFile() && fs.statSync(f).size > 0;
      const suma = existe ? sha(fs.readFileSync(f)) : null;
      const bien = existe && (!c.sha256 || c.sha256 === suma);
      r = { codigo: bien ? 0 : 1, vencio: false, salida: existe ? `${f}\nsha256 ${suma}${bien ? '' : `\nse esperaba ${c.sha256}`}` : `No existe o está vacío: ${f}` };
    } else {
      r = fs.existsSync(m.proyecto) ? await ejecutar(c.comprobacion, m.proyecto, c.limite_segundos) : { codigo: 1, vencio: false, salida: 'La carpeta del proyecto todavía no existe.' };
    }
    const pasa = r.codigo === 0 && !r.vencio;
    const nombre = `${sello}-${c.id}.txt`;
    escribir(path.join(carpeta(m.id), 'evidencia', nombre), ocultar(`hora: ${ahora()}\ncondición: ${c.id} ${c.texto}\ntipo: ${c.tipo}\ncomprobación: ${c.comprobacion}\ncódigo de salida: ${r.codigo}${r.vencio ? ` (pasó el límite de ${c.limite_segundos} s)` : ''}\nresultado: ${pasa ? 'pasa' : 'falla'}\n\n${r.salida}`));
    res[c.id] = { pasa, evidencia: nombre, salida: ocultar(r.salida).trim().slice(-600) };
  }
  return { res, h: huella(m.proyecto), commit: commitDe(m.proyecto) };
}

function anotarResultados(m, { res, h, commit }) {
  for (const c of m.condiciones) if (res[c.id]) Object.assign(c, { resultado: res[c.id].pasa ? 'pasa' : 'falla', evidencia: res[c.id].evidencia, huella: h, commit, hora: ahora() });
}

// ---------- respaldo del Cerebro ----------
function respaldar(mensaje) {
  if (!fs.existsSync(path.join(CEREBRO, '.git'))) return { estado: 'sin_repositorio' };
  const g = (...a) => spawnSync('git', ['-C', CEREBRO, ...a], { encoding: 'utf8', windowsHide: true, timeout: 60000, maxBuffer: 5e7, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' } });
  g('add', '-A');
  const nuevo = g('diff', '--cached', '-U0').stdout.split('\n').filter((l) => l.startsWith('+') && tieneClave(l));
  if (nuevo.length) { g('reset', '-q'); return { estado: 'sospechoso', detalle: `${nuevo.length} línea(s) parecen contener una clave. No se subió nada.` }; }
  if (g('diff', '--cached', '--quiet').status !== 0) {
    const c = g('commit', '-q', '-m', mensaje);
    if (c.status !== 0) return { estado: 'error', detalle: ocultar(c.stderr).slice(0, 300) };
  }
  const p = g('push', '-q', 'origin', 'HEAD');
  return p.status === 0 ? { estado: 'subido', commit: g('rev-parse', '--short', 'HEAD').stdout.trim() } : { estado: 'pendiente', detalle: ocultar(p.stderr || 'sin respuesta').slice(0, 300) };
}

// ---------- maquetas ----------
async function capturar(destino, url, { ancho, alto, movil }) {
  const chrome = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean).map((b) => path.join(b, 'Google/Chrome/Application/chrome.exe')).find((f) => fs.existsSync(f));
  exigir(chrome, 'No encuentro Google Chrome.');
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-chrome-'));
  const p = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  try {
    const f = path.join(perfil, 'DevToolsActivePort');
    let puerto;
    for (let i = 0; i < 200 && !puerto; i++) { await new Promise((r) => setTimeout(r, 100)); try { puerto = fs.readFileSync(f, 'utf8').split('\n')[0]; } catch {} }
    exigir(puerto, 'Chrome no arrancó.');
    const pag = (await (await fetch(`http://127.0.0.1:${puerto}/json`)).json()).find((x) => x.type === 'page');
    const ws = new WebSocket(pag.webSocketDebuggerUrl);
    await new Promise((ok, mal) => { ws.onopen = ok; ws.onerror = () => mal(new Falla('No pude hablar con Chrome.')); });
    let n = 0; const espera = new Map(); let cargada; const carga = new Promise((r) => { cargada = r; });
    ws.onmessage = (e) => { const d = JSON.parse(e.data); if (d.id) { const q = espera.get(d.id); espera.delete(d.id); d.error ? q.mal(new Falla(d.error.message)) : q.ok(d.result); } else if (d.method === 'Page.loadEventFired') cargada(); };
    const cdp = (method, params = {}) => new Promise((ok, mal) => { espera.set(++n, { ok, mal }); ws.send(JSON.stringify({ id: n, method, params })); });
    await cdp('Page.enable');
    await cdp('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: movil ? 3 : 1.5, mobile: movil });
    const nav = await cdp('Page.navigate', { url });
    exigir(!nav.errorText, `No se pudo abrir ${url}: ${nav.errorText}`);
    let limite;
    await Promise.race([carga, new Promise((r) => { limite = setTimeout(r, 20000); })]);
    clearTimeout(limite); // si queda vivo, el programa tarda 20 s en salir
    await cdp('Runtime.evaluate', { expression: 'document.fonts.ready.then(()=>1)', awaitPromise: true });
    await new Promise((r) => setTimeout(r, 800));
    const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(destino, Buffer.from(data, 'base64'));
    await cdp('Browser.close').catch(() => {});
    ws.close();
  } finally {
    if (p.exitCode === null) spawnSync('taskkill', ['/PID', String(p.pid), '/T', '/F'], { windowsHide: true });
    for (let i = 0; i < 20; i++) { try { fs.rmSync(perfil, { recursive: true, force: true }); break; } catch { dormir(100); } }
  }
}

// ---------- texto para Lior y para Claude ----------
const MARCA = { pasa: '✓', falla: '✗', pendiente: '○' };
function resumen(m, corto = false) {
  const l = [`Misión: ${m.titulo} (${m.id})`, `Estado: ${m.estado}${m.motivo ? `. ${m.motivo}` : ''}`, `Proyecto: ${m.proyecto}`];
  if (!corto) l.push(`Pedido: ${m.orden_original.slice(0, 600)}`);
  for (const c of m.condiciones) l.push(`${MARCA[c.resultado]} ${c.id} [${c.tipo}] ${c.texto}`);
  if (m.visual) l.push(m.diseno.aprobada ? `Diseño aprobado: versión ${m.diseno.aprobada.version}` : `Maquetas: ${m.diseno.maquetas.length ? `versión ${m.diseno.version}, sin aprobar` : 'ninguna todavía'}`);
  for (const x of m.mensajes_pendientes) l.push(`Mensaje de Lior sin atender (${x.n}): ${x.texto.slice(0, 300)}`);
  return l.join('\n');
}
const cola = () => { try { return fs.readdirSync(MISIONES).filter((d) => /^\d{4}-/.test(d)).map((d) => leerJson(path.join(carpeta(d), 'mision.json'))).filter((m) => m && m.en_cola); } catch { return []; } };

// ---------- órdenes ----------
const ORDENES = {
  nueva(op) {
    const ses = idSesion();
    const guardado = ses && leerJson(path.join(SESIONES, `${ses}.json`));
    const orden = op.orden || guardado?.ultimo_mensaje;
    exigir(op.titulo, 'Falta --titulo.');
    exigir(orden, 'No tengo el mensaje original de Lior. Pásalo completo con --orden.');
    return conCandado(() => {
      const act = leerActiva();
      const otra = act && cargar(act.mision);
      const enCola = !!otra && !['terminada', 'cancelada'].includes(otra.estado);
      const corto = op.titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/^-|-$/g, '') || 'mision';
      let id = `${ahora().slice(0, 10)}-${corto}`;
      for (let i = 2; fs.existsSync(carpeta(id)); i++) id = `${ahora().slice(0, 10)}-${corto}-${i}`;
      const m = {
        id, titulo: op.titulo, orden_original: orden, orden_literal: !op.orden, estado: 'borrador', estado_previo: null, revision: 1, session_id: ses, modelo: 'claude-opus-5-6',
        proyecto: path.resolve(PROYECTOS, op.proyecto || corto), visual: !!op.visual, enlazada_con: op.enlaza || null, en_cola: enCola,
        diseno: { version: 0, maquetas: [], aprobada: null }, condiciones: [], mensajes_pendientes: [], fallos_sin_avance: 0, ultimo_fallo: null, cierres_negados: 0, relanzamientos: 0, limite: null, pausa_cuota: null, cuota_aviso: null,
        respaldo: null, aviso: null, motivo: null, creada: ahora(), hash_ultimo_evento: null,
      };
      exigir(m.proyecto.startsWith(PROYECTOS + path.sep), 'El proyecto debe estar dentro de Proyectos.');
      if (m.visual) m.condiciones.push(nuevaCondicion(m, { texto: 'Lior da el visto bueno al resultado, comparado con la maqueta aprobada', tipo: 'lior' }));
      guardar(m, 'creada', { orden });
      if (enCola) return `Ya hay una misión activa (${act.mision}). Esta quedó en la cola: ${id}. Díselo a Lior.`;
      escribirJson(ACTIVA, { mision: id, session_id: ses });
      return `Creada ${id}, en borrador. Proyecto: ${m.proyecto}\nAhora agrega las condiciones con "condicion", muéstraselas a Lior en palabras sencillas y termina el turno para esperar su sí. Todavía no puedes trabajar.`;
    });
  },

  condicion(op) {
    return modificar(misionActiva(op), (m) => {
      exigir(!['terminada', 'cancelada', 'esperando_lior', 'pausada'].includes(m.estado), `La misión está ${m.estado}.`);
      const c = nuevaCondicion(m, op);
      m.condiciones.push(c);
      if (m.estado !== 'borrador') m.revision++;
      guardar(m, 'condicion', { condicion: c, revision: m.revision });
      return `Agregada ${c.id} [${c.tipo}]: ${c.texto}${m.estado === 'por_revisar' ? '\nUsa "cambios" para volver a trabajar.' : ''}`;
    });
  },

  quitar(op) {
    return modificar(misionActiva(op), (m) => {
      const c = m.condiciones.find((x) => x.id === op._[0]);
      exigir(c, 'No existe esa condición.');
      exigir(['borrador', 'disenando', 'trabajando'].includes(m.estado), `La misión está ${m.estado}.`);
      if (m.estado !== 'borrador') { m.revision++; exigir(op.motivo, 'Falta --motivo.'); }
      m.condiciones = m.condiciones.filter((x) => x !== c);
      guardar(m, 'condicion_quitada', { condicion: c, motivo: op.motivo || null, revision: m.revision });
      return `Quitada ${c.id}.`;
    });
  },

  async iniciar(op) {
    const id = misionActiva(op);
    const m0 = cargar(id);
    exigir(m0.estado === 'borrador', `La misión está ${m0.estado}, no en borrador.`);
    exigir(m0.condiciones.some((c) => c.tipo !== 'lior'), 'Falta al menos una condición que se pueda comprobar.');
    exigirMensajeTras(m0, ['creada', 'condicion', 'condicion_quitada'], { copia: true });
    const r = await comprobar(m0);
    return modificar(id, (m) => {
      exigir(m.estado === 'borrador', `La misión está ${m.estado}.`);
      anotarResultados(m, r);
      const ya = m.condiciones.filter((c) => c.resultado === 'pasa').map((c) => c.id);
      m.session_id = idSesion() || m.session_id;
      m.mensajes_pendientes = [];
      escribirJson(ACTIVA, { mision: id, session_id: m.session_id });
      fs.mkdirSync(m.proyecto, { recursive: true });
      guardar(m, 'comprobacion_previa', { ya_pasaban: ya });
      pasar(m, m.visual ? 'disenando' : 'trabajando');
      const aviso = ya.length ? `\nATENCIÓN: ${ya.join(', ')} ya pasaba antes de empezar. Puede que no compruebe nada: cámbiala, salvo que proteja algo que ya funcionaba.` : '';
      return (m.visual
        ? `Empieza el diseño. Lee Visual, Estándar de diseño e Ideas de diseño en el Cerebro. Escribe la maqueta en ${path.join(carpeta(id), 'diseno', 'boceto')} y captúrala con "maqueta". No puedes tocar el proyecto hasta que Lior apruebe.`
        : 'Ya puedes trabajar. Cuando termines, usa "verificar".') + aviso;
    });
  },

  async maqueta(op) {
    const id = misionActiva(op);
    const m0 = cargar(id);
    exigir(m0.estado === 'disenando', `Las maquetas se hacen en diseño; la misión está ${m0.estado}.`);
    const base = path.join(carpeta(id), 'diseno');
    const html = path.resolve(base, 'boceto', op._[0] || '');
    exigir(html.startsWith(path.join(base, 'boceto') + path.sep) && fs.existsSync(html), `Pasa un archivo HTML que esté en ${path.join(base, 'boceto')}.`);
    const nombre = (op.nombre || 'inicio').replace(/[^\w-]/g, '');
    const ev = leerEventos(id);
    const version = m0.diseno.version === 0 || ultimo(ev, 'mensaje_lior', 'copia_lior') > ultimo(ev, 'maqueta') ? m0.diseno.version + 1 : m0.diseno.version;
    const archivo = `v${version}-${nombre}-${op.movil ? 'celular' : 'pc'}.png`;
    await capturar(path.join(base, archivo), pathToFileURL(html).href, op.movil ? { ancho: 393, alto: 852, movil: true } : { ancho: 1440, alto: 900, movil: false });
    fs.cpSync(path.join(base, 'boceto'), path.join(base, `v${version}-fuente`), { recursive: true });
    return modificar(id, (m) => {
      m.diseno.version = version;
      m.diseno.maquetas = m.diseno.maquetas.filter((x) => x.archivo !== archivo).concat({ version, archivo, sha256: sha(fs.readFileSync(path.join(base, archivo))) });
      m.aviso = null;
      m.mensajes_pendientes = [];
      guardar(m, 'maqueta', { version, archivo });
      return `Guardada ${path.join(base, archivo)}\nMírala tú primero. Cuando estén todas, envíalas con SendUserFile, avisa con PushNotification y termina el turno.`;
    });
  },

  'aprobar-diseno'(op) {
    return modificar(misionActiva(op), (m) => {
      exigir(m.estado === 'disenando', `La misión está ${m.estado}.`);
      const version = Number(op._[0] || m.diseno.version);
      const maquetas = m.diseno.maquetas.filter((x) => x.version === version);
      exigir(maquetas.length, 'No hay maquetas de esa versión.');
      exigirMensajeTras(m, ['maqueta'], { copia: true });
      for (const x of maquetas) exigir(sha(fs.readFileSync(path.join(carpeta(m.id), 'diseno', x.archivo))) === x.sha256, `${x.archivo} cambió después de mostrarse.`);
      m.diseno.aprobada = { version, maquetas, hora: ahora() };
      m.mensajes_pendientes = [];
      guardar(m, 'diseno_aprobado', { version });
      pasar(m, 'trabajando');
      return `Diseño ${version} aprobado. Constrúyelo igual a la maqueta. Al terminar, saca la captura con "captura" y usa "verificar".`;
    });
  },

  async captura(op) {
    const id = misionActiva(op);
    const m = cargar(id);
    exigir(m.estado === 'trabajando', `La misión está ${m.estado}.`);
    const x = op._[0] || '';
    const local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(x);
    const f = path.resolve(m.proyecto, x);
    exigir(local || (f.startsWith(m.proyecto + path.sep) && fs.existsSync(f)), 'Pasa un archivo del proyecto o una dirección de localhost.');
    const destino = path.join(carpeta(id), 'evidencia', `final-${(op.nombre || 'inicio').replace(/[^\w-]/g, '')}-${op.movil ? 'celular' : 'pc'}.png`);
    await capturar(destino, local ? x : pathToFileURL(f).href, op.movil ? { ancho: 393, alto: 852, movil: true } : { ancho: 1440, alto: 900, movil: false });
    modificar(id, (n) => { guardar(n, 'captura_final', { archivo: path.basename(destino) }); });
    return `Guardada ${destino}`;
  },

  async verificar(op) {
    const id = misionActiva(op);
    const m0 = cargar(id);
    exigir(m0.estado === 'trabajando', `Solo se verifica trabajando; la misión está ${m0.estado}.`);
    const r = await comprobar(m0);
    return modificar(id, (m) => {
      exigir(m.estado === 'trabajando' && m.revision === m0.revision, 'La misión cambió mientras se verificaba. Verifica otra vez.');
      anotarResultados(m, r);
      const mal = m.condiciones.filter((c) => c.resultado === 'falla' && c.tipo !== 'lior').map((c) => c.id);
      const firma = mal.join(',');
      m.fallos_sin_avance = !mal.length ? 0 : firma === m.ultimo_fallo ? m.fallos_sin_avance + 1 : 1;
      m.ultimo_fallo = firma || null;
      m.aviso = null; m.respaldo = null;
      guardar(m, 'verificacion', { fallan: mal, huella: r.h, commit: r.commit });
      const detalle = m.condiciones.filter((c) => r.res[c.id]).map((c) => `${MARCA[c.resultado]} ${c.id} ${c.texto}${c.resultado === 'falla' ? `\n   ${r.res[c.id].salida.replace(/\n/g, '\n   ')}` : ''}`).join('\n');
      if (m.fallos_sin_avance >= MAX_FALLOS) {
        pasar(m, 'bloqueada', `Fallaron tres veces seguidas las mismas condiciones: ${firma}.`);
        return `${detalle}\n\nBLOQUEADA tras tres fallos iguales. No sigas intentando. Avisa con PushNotification y explica a Lior qué pasa y qué opciones hay.`;
      }
      return `${detalle}\n\n${mal.length ? `Faltan ${mal.join(', ')}. Fallo ${m.fallos_sin_avance} de ${MAX_FALLOS} sin avanzar.` : 'Todo lo comprobable pasa. Escribe la nota del proyecto en el Cerebro y usa "cerrar".'}`;
    });
  },

  cerrar(op) {
    const id = misionActiva(op);
    const m0 = cargar(id);
    exigir(m0.estado === 'trabajando', `La misión está ${m0.estado}.`);
    const f = faltantes(m0);
    exigir(!f.length, `Todavía no se puede cerrar:\n${f.join('\n')}`);
    exigir(!m0.mensajes_pendientes.length, `Quedan mensajes de Lior sin atender: ${m0.mensajes_pendientes.map((x) => x.n).join(', ')}. Cúmplelos y usa "atender <n> --nota".`);
    if (m0.visual) exigir(ultimo(leerEventos(id), 'captura_final') > ultimo(leerEventos(id), 'diseno_aprobado'), 'Falta la captura del resultado: usa "captura".');
    const nota = path.join(CEREBRO, '02-Proyectos', `${path.basename(m0.proyecto)}.md`);
    exigir(fs.existsSync(nota) && fs.statSync(nota).mtimeMs > Date.parse(m0.creada), `Falta la nota ${nota}: qué pidió Lior, qué se entregó, dónde está, qué se comprobó y qué quedó limitado.`);
    const r = respaldar(`Cierra la misión: ${m0.titulo}`);
    return modificar(id, (m) => {
      m.respaldo = { ...r, hora: ahora() };
      m.aviso = null;
      guardar(m, 'respaldo', r);
      return `Respaldo del Cerebro: ${r.estado}${r.detalle ? `. ${r.detalle}` : ''}\n${r.estado === 'subido' ? '' : 'Díselo a Lior. '}Ahora envía PushNotification con el resultado${m.visual ? ', manda la captura final junto a la maqueta aprobada' : ''} y termina con un resumen corto.`;
    });
  },

  atender(op) {
    return modificar(misionActiva(op), (m) => {
      const n = Number(op._[0]);
      exigir(m.mensajes_pendientes.some((x) => x.n === n), 'No hay un mensaje pendiente con ese número.');
      exigir(op.nota, 'Falta --nota: qué hiciste con ese mensaje.');
      m.mensajes_pendientes = m.mensajes_pendientes.filter((x) => x.n !== n);
      guardar(m, 'mensaje_atendido', { mensaje: n, nota: op.nota });
      return `Mensaje ${n} atendido.`;
    });
  },

  preguntar(op) { return detener(op, 'esperando_lior'); },
  bloquear(op) { return detener(op, 'bloqueada'); },

  aprobar(op) {
    const id = misionActiva(op);
    const salida = modificar(id, (m) => {
      exigir(m.estado === 'por_revisar', `La misión está ${m.estado}, no por revisar.`);
      exigirMensajeTras(m, ['estado'], { copia: true });
      const f = faltantes(m);
      exigir(!f.length, `Algo cambió después de verificar:\n${f.join('\n')}`);
      for (const c of m.condiciones) if (c.tipo === 'lior') Object.assign(c, { resultado: 'pasa', hora: ahora() });
      pasar(m, 'terminada', 'Aprobada por Lior.');
      soltar(id);
      return 'Aprobada por Lior y terminada.';
    });
    return `${salida}\nRespaldo del Cerebro: ${respaldar('Registra una misión aprobada').estado}`;
  },

  cambios(op) {
    return modificar(misionActiva(op), (m) => {
      exigir(m.estado === 'por_revisar', `La misión está ${m.estado}.`);
      exigirMensajeTras(m, ['estado'], { copia: true });
      pasar(m, 'trabajando', 'Lior pidió cambios.');
      return 'De vuelta a trabajar. Agrega una condición por cada cambio pedido.';
    });
  },

  pausar(op) {
    return modificar(misionActiva(op), (m) => { pasar(m, 'pausada', 'Lior la pausó.'); return 'Pausada. No hagas nada hasta que Lior la reanude.'; });
  },
  reanudar(op) {
    return modificar(misionActiva(op), (m) => {
      exigir(m.estado === 'pausada', m.estado === 'cancelada' ? 'Una misión cancelada no se reanuda. Ofrécele a Lior crear otra.' : `La misión está ${m.estado}, no pausada.`);
      exigirMensajeTras(m, ['estado']);
      pasar(m, m.estado_previo || 'borrador');
      m.pausa_cuota = null;
      m.mensajes_pendientes = [];
      guardar(m, 'reanudada');
      return `Reanudada: ${m.estado}.`;
    });
  },
  cancelar(op) {
    return modificar(misionActiva(op), (m) => {
      pasar(m, 'cancelada', 'Lior la canceló.');
      return 'Cancelada. No se reanuda nunca; los archivos quedan en disco. Si Lior quiere retomarlo, ofrécele crear otra misión.';
    });
  },

  // Quita una espera con el botón Permitir, cuando el mensaje no trae una marca de origen reconocida
  seguir(op) {
    return modificar(misionActiva(op), (m) => {
      exigir(['esperando_lior', 'bloqueada'].includes(m.estado), `La misión está ${m.estado}.`);
      guardar(m, 'permitido_con_boton', { orden: 'seguir' });
      m.fallos_sin_avance = 0; m.ultimo_fallo = null; m.relanzamientos = 0;
      pasar(m, m.estado_previo || 'trabajando');
      return `Sigue: ${m.estado}. Lo que Lior negó sigue negado.`;
    });
  },

  'pausa-cuota'(op) {
    return modificar(misionActiva(op), (m) => {
      const c = cuotaAlta();
      exigir(c, 'La cuota no ha llegado al límite: no hace falta pausar.');
      exigir(['trabajando', 'disenando'].includes(m.estado), `La misión está ${m.estado}.`);
      const aviso = m.aviso;
      pasar(m, 'pausada', `Cuota al ${c.pct} %. Sigue sola después de las ${horaCorta(c.reinicio)}.`);
      m.aviso = aviso; m.pausa_cuota = c.reinicio;
      guardar(m, 'pausa_cuota', { pct: c.pct, reinicio: c.reinicio, ventana: c.ventana });
      return `Pausada por cuota hasta ${horaCorta(c.reinicio)}. Avisa a Lior con PushNotification si aún no lo hiciste. Después corre en segundo plano (run_in_background) la orden "esperar-cuota" y termina el turno: te despertará cuando se reinicie. No uses nada más.`;
    });
  },

  // Espera el reinicio dentro de la misma conversación, en segundo plano. Al terminar, Claude Code la despierta.
  async 'esperar-cuota'(op) {
    const id = misionActiva(op), fin = () => Date.parse(cargar(id).pausa_cuota || 0) + 3 * 60e3;
    exigir(cargar(id).pausa_cuota, 'La misión no está pausada por la cuota.');
    while (Date.now() < fin()) { await new Promise((ok) => setTimeout(ok, Math.min(30000, Math.max(0, fin() - Date.now())))); if (!cargar(id).pausa_cuota) return 'La pausa ya terminó por otra vía. No hagas nada.'; }
    return modificar(id, (m) => {
      if (m.estado !== 'pausada' || !m.pausa_cuota) return 'La pausa ya terminó por otra vía. No hagas nada.';
      m.pausa_cuota = null;
      pasar(m, m.estado_previo || 'trabajando', 'La cuota se reinició.');
      return 'La cuota se reinició. Usa "estado", comprueba qué quedó hecho y continúa la misión sin repetir.';
    });
  },

  copias(op) { return listaCopias(RAIZ, op._[0] || ''); },

  // --ensayo <archivo>: usa conversaciones y cuota de mentira y anota qué abriría, para las pruebas
  async vigilar(op) {
    const e = op.ensayo && leerJson(op.ensayo);
    try { limpiar(RAIZ); } catch {}
    // la aplicación, si Lior la encendió. Un fallo aquí no puede dejar sin revisar las misiones
    if (!e) try { const f = path.join(MISIONES, 'aplicacion.json'), a = leerJson(f), d = a?.encendida && datosDe(a.carpeta), w = leerJson(path.join(MISIONES, 'vigilante.json')); if (d) { const r = await revisarApp(d, a.vigilancia ??= {}, { actuar: w?.modo === 'activo' }); const ya = leerJson(f); if (ya?.encendida) { ya.vigilancia = a.vigilancia; if (r.accion !== 'nada' || ya.ultima !== r.texto) fs.appendFileSync(path.join(MISIONES, 'vigilante.log'), `${ahora()} Aplicación: ${r.texto}.\n`); ya.ultima = r.texto; escribirJson(f, ya); } } } catch (x) { try { fs.appendFileSync(path.join(MISIONES, 'errores.log'), ocultar(`${ahora()} aplicación: ${x.stack}\n`)); } catch {} }
    return vigilar({ ...(e && { red: e.red ?? true, abiertas: e.abiertas || [], app: e.app ?? true, encendida: e.encendida ?? 9e6, usage: () => JSON.stringify({ result: e.usage || '' }) }), RAIZ, MISIONES, leerJson, escribirJson, ahora, leerActiva, cargar, modificar, guardar, pasar, respaldar, contarHechos, entrada: (s) => leerSesion(s).entrada, quieta, escribir: (s, t) => (e ? (escribirJson(op.ensayo, { ...e, escribio: t, hilo: s.nube }), null) : escribirA(s, t)), abrirApp: () => (e ? escribirJson(op.ensayo, { ...e, app_abierta: true }) : abrirApp()), abrir: (id) => (e ? escribirJson(op.ensayo, { ...e, abrio: [...(e.abrio || []), { id }] }) : abrirVentana(path.dirname(PROGRAMA), id)) });
  },
  // aplicacion estado | encender [carpeta] | apagar
  async aplicacion(op) {
    const f = path.join(MISIONES, 'aplicacion.json'), que = op._[0] || 'estado', a = leerJson(f) || {}, carpeta = op._[1] ? path.resolve(op._[1]) : a.carpeta; if (que === 'estado' && !carpeta) return 'La aplicación todavía no está unida a ATLAS.';
    exigir(['estado', 'encender', 'apagar'].includes(que), 'Usa: aplicacion estado, encender o apagar.'); exigir(carpeta, 'Di en qué carpeta está la aplicación.'); const d = datosDe(carpeta); exigir(d && fs.existsSync(path.join(carpeta, 'motor.mjs')), `No encuentro la aplicación en ${carpeta}.`);
    if (que === 'estado') { const e = await mira(d); return `Aplicación ${a.encendida ? 'encendida' : 'apagada'}. Motor: ${e.motor ? 'funciona' : 'cerrado'}. Entrada desde el iPhone: ${!d.conTunel ? 'apagada' : e.motor && e.tunel ? 'funciona' : 'cerrada'}.${a.ultima ? ` Última revisión: ${a.ultima}.` : ''}`; }
    escribirJson(f, { ...a, carpeta, encendida: que === 'encender', vigilancia: {}, ultima: null }); // primero se anota: así el vigilante no la vuelve a abrir mientras se apaga
    if (que === 'encender') return (await encender(d)) ? 'Aplicación encendida.' : 'La encendí, pero el motor no responde todavía. Mira datos/motor.log.';
    return (await apagar(d)) ? 'Aplicación apagada: el motor y la entrada desde el iPhone están cerrados. No borré chats, trabajos ni notas, y no volverá a abrirse sola.' : 'La marqué como apagada, pero algo sigue abierto. Cierra la ventana de ATLAS y repite.';
  },
  vigilante(op) {
    const f = path.join(MISIONES, 'vigilante.json'), que = op._[0] || 'estado', v = leerJson(f) || { modo: 'registro' };
    const tarea = (c) => spawnSync('powershell.exe', ['-NoProfile', '-Command', c], { encoding: 'utf8', windowsHide: true });
    if (que === 'apagar') { const t = tarea("Disable-ScheduledTask -TaskName 'ATLAS Vigilante' -ErrorAction Stop | Out-Null"); escribirJson(f, { ...v, modo: 'registro' }); fs.rmSync(CONEXION, { force: true }); return t.status === 0 ? 'Vigilante apagado.' : `No pude desactivar la tarea de Windows, pero ya no actúa: ${ocultar(t.stderr).slice(0, 200)}`; }
    if (que === 'registro' || que === 'activar') { const t = tarea("Enable-ScheduledTask -TaskName 'ATLAS Vigilante' -ErrorAction Stop | Out-Null"); escribirJson(f, { ...v, modo: que === 'activar' ? 'activo' : 'registro', ultima_linea: null }); return `Vigilante en modo ${que === 'activar' ? 'activo' : 'solo registro'}.${t.status ? ' OJO: la tarea de Windows no existe; usa instalar.mjs --vigilante.' : ''}`; }
    exigir(que === 'estado', 'Usa: vigilante estado, registro, activar o apagar.');
    return `Modo: ${v.modo}. Última revisión: ${v.ultima || 'ninguna'}. ${v.ultima_linea || ''}`;
  },

  // Une la misión a esta conversación, o activa una de la cola
  tomar(op) {
    const id = op._[0] || misionActiva(op);
    const ses = idSesion();
    exigir(ses, 'No sé qué conversación es esta.');
    const act = leerActiva();
    if (act && act.mision !== id) exigir(['terminada', 'cancelada'].includes(cargar(act.mision).estado), `Primero hay que cerrar ${act.mision}.`);
    return modificar(id, (m) => {
      exigir(!['terminada', 'cancelada'].includes(m.estado), `La misión está ${m.estado}.`);
      Object.assign(m, { session_id: ses, en_cola: false });
      guardar(m, 'tomada', { session_id: ses });
      escribirJson(ACTIVA, { mision: id, session_id: ses });
      return resumen(m);
    });
  },

  estado(op) {
    const l = [];
    const id = op._[0] || leerActiva()?.mision;
    if (!id) l.push('No hay ninguna misión activa.');
    else { const m = cargar(id); l.push(resumen(m)); if (!integra(m)) l.push('ALERTA: el historial no coincide con el estado. Alguien cambió los archivos por fuera.'); }
    for (const m of cola()) l.push(`En cola: ${m.titulo} (${m.id})`);
    return l.join('\n');
  },

  respaldar() { const r = respaldar('Respaldo del Cerebro'); return `Respaldo del Cerebro: ${r.estado}${r.detalle ? `. ${r.detalle}` : ''}`; },
};

function nuevaCondicion(m, op) {
  const tipo = op.tipo || 'comando';
  exigir(['comando', 'archivo', 'lior'].includes(tipo), 'El tipo es comando, archivo o lior.');
  exigir(op.texto, 'Falta --texto.');
  exigir(tipo === 'lior' || op.comprobacion, 'Falta --comprobacion.');
  const n = Math.max(0, ...m.condiciones.map((c) => +c.id.slice(1)), m.ultima_condicion || 0) + 1;
  m.ultima_condicion = n;
  return { id: `C${n}`, texto: op.texto, tipo, comprobacion: op.comprobacion || null, ...(op.sha256 && { sha256: op.sha256.toLowerCase() }), limite_segundos: Math.min(Number(op.limite) || 60, 540), resultado: 'pendiente', evidencia: null };
}
function detener(op, estado) {
  exigir(op._[0], 'Falta el motivo, entre comillas.');
  return modificar(misionActiva(op), (m) => { pasar(m, estado, op._[0]); return `La misión quedó en ${estado}. Avisa con PushNotification, explícaselo a Lior y termina el turno.`; });
}
function soltar(id) { if (leerActiva()?.mision === id) fs.rmSync(ACTIVA, { force: true }); }

// ---------- hooks ----------
const LECTURA = new Set(['Read', 'Glob', 'Grep', 'WebSearch', 'WebFetch', 'Skill', 'AskUserQuestion', 'ToolSearch', 'PushNotification', 'SendUserFile']);
const ESCRITURA = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit']);
const TERMINAL = new Set(['Bash', 'PowerShell']);
const PROHIBIDAS = new Set(['CronCreate', 'ScheduleWakeup', 'RemoteTrigger', 'Agent', 'Task']);
const PIDE_PERMISO = {
  reanudar: (m) => `REANUDAR la misión "${m.titulo}", que está pausada`,
  cancelar: (m) => `CANCELAR la misión "${m.titulo}". No se puede reanudar; los archivos quedan en la PC`,
  quitar: (m, c) => `QUITAR una comprobación de "${m.titulo}": ${m.condiciones.find((x) => new RegExp(`\\b${x.id}\\b`).test(c))?.texto || 'no reconocida'}`,
  vigilante: () => 'CAMBIAR el vigilante, que mantiene ATLAS abierto',
  aplicacion: (m, c) => (/apagar/.test(c) ? 'APAGAR la aplicación: se cierran la ventana de trabajo y la entrada desde el iPhone' : 'ENCENDER la aplicación, con su entrada desde el iPhone'),
  tomar: (m) => `SEGUIR en esta conversación la misión "${m.titulo}"`,
  seguir: (m) => `SEGUIR con la misión "${m.titulo}", que está detenida: ${m.motivo || 'espera tu respuesta'}`,
  condicion: (m) => `AGREGAR una comprobación a la misión "${m.titulo}"`,
};
// Hablar con Lior siempre se puede, también en espera
const COMUNICAR = /^(PushNotification|ToolSearch|SendUserFile|mcp__hearthbot__(post_message|post_widget|edit_message|react|unreact|update_progress_checklist|no_reply_needed|rename_thread|read_\w+|list_\w+|get_\w+))$/;
const norma = (p) => path.resolve(p).replace(/\\/g, '/').toLowerCase();
const dentro = (p, d) => norma(p) === norma(d) || norma(p).startsWith(norma(d) + '/');

// Devuelve la orden si el comando es solo una llamada a este programa; si no, null
// Un comando toca las copias de seguridad, salvo si solo las lee o recupera una
function tocaCopias(comando) {
  const c = comando.replace(/\\/g, '/').replace(/(^|[\s"'=])\/([a-z])\//gi, '$1$2:/').toLowerCase(), d = norma(path.join(RAIZ, 'Copias'));
  if (!c.split(d).slice(1).some((x) => !x || /^[/"'\s;*]/.test(x))) return false;
  if (/[;&|<>`\n]/.test(c)) return true;
  return !(/^\s*(ls|dir|cat|get-content|get-childitem)\s/.test(c) || (/^\s*(cp|copy-item)\s/.test(c) && c.split(d).length === 2 && c.trim().match(/("[^"]*"|'[^']*'|\S+)$/)[0].indexOf(d) < 0));
}
function ordenAtlas(comando) {
  const c = String(comando || '').trim();
  const sinSimples = c.replace(/'[^']*'/g, "''");
  if (/[`\n\r]|\$[({]/.test(sinSimples)) return null;
  if (/[;&|<>]/.test(sinSimples.replace(/"(?:\\.|[^"\\])*"/g, '""'))) return null;
  const m = c.match(/^node(?:\.exe)?\s+(?:"([^"]+)"|'([^']+)'|(\S+))\s+([a-z-]+)(?:\s|$)/);
  if (!m) return null;
  let p = m[1] || m[2] || m[3];
  if (/^\/[a-z]\//i.test(p)) p = `${p[1]}:${p.slice(2)}`;
  return norma(p) === norma(PROGRAMA) ? m[4] : null;
}

const senalesDe = (id) => path.join(carpeta(id), 'senales.jsonl');
const senal = (id, x) => fs.appendFileSync(senalesDe(id), JSON.stringify(x) + '\n', 'utf8');
const leerSenales = (id) => { try { return fs.readFileSync(senalesDe(id), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; } };
const breve = (e) => ocultar(`${e.tool_name}: ${e.tool_input?.command || e.tool_input?.file_path || JSON.stringify(e.tool_input ?? {})}`).slice(0, 200);

function esperarPorNo(id, que) {
  return modificar(id, (m) => {
    if (!['trabajando', 'disenando'].includes(m.estado)) return;
    guardar(m, 'negativa', { que });
    pasar(m, 'esperando_lior', `Lior dijo que no a: ${que}`);
  });
}

const VENCE = '2027-01-22'; // inicio de sesión de Claude Code en esta PC
function avisoVencimiento() {
  const dias = Math.ceil((Date.parse(VENCE) - Date.now()) / 864e5), f = path.join(MISIONES, 'avisos.json'), hoy = ahora().slice(0, 10), v = leerJson(f) || {};
  if (dias > 7 || dias < 0 || v.vence === hoy) return '';
  escribirJson(f, { ...v, vence: hoy });
  return `\nATLAS: avisa hoy a Lior con PushNotification: el inicio de sesión de Claude Code en la PC vence el ${VENCE} (faltan ${dias} días). Tiene que abrir ATLAS en la PC y usar /login.`;
}

const esAutomatico = (t) => /^\s*(\[VIGILANTE\]|<(?!pasted_content)|Another Claude session sent|A message from this project)/.test(t);

const HOOKS = {
  SessionStart(e, mia, activa) {
    if (['startup', 'resume'].includes(e.source)) conCandado(() => escribirJson(archivoSesion(e.session_id), { ...leerSesion(e.session_id), abierta: Date.now(), entrada: process.env.CLAUDE_CODE_ENTRYPOINT || null }));
    if (!activa) { const c = cola(); return c.length ? `ATLAS: no hay misión activa. En cola: ${c.map((m) => m.titulo).join('; ')}.` : ''; }
    if (!mia) return `ATLAS: hay una misión activa en otra conversación ("${activa.titulo}", ${activa.estado}). Aquí puedes contestar preguntas. No trabajes en ella salvo que Lior pida continuarla aquí; entonces usa "tomar".`;
    const texto = `MISIÓN ACTIVA\n${resumen(activa)}`;
    if (!['resume', 'startup'].includes(e.source) || !['trabajando', 'disenando'].includes(activa.estado)) return texto.slice(0, 2500);
    const sueltas = sinResultado(activa.id);
    const aviso = `\nRETOMAR SIN REPETIR: ${sueltas.length ? `estas acciones empezaron y no se registró si terminaron: ${sueltas.map((x) => x.que).join(' | ')}. Antes de seguir comprueba si ocurrieron (por ejemplo, mira si el commit o el archivo ya existe) y no las repitas. Si salían de la PC, como publicar o escribir a alguien, y no puedes comprobarlo, usa "preguntar".` : 'no quedó ninguna acción a medias.'} ${ultimoCommit(activa.proyecto)}Después usa "verificar" y dile a Lior en una frase qué pasó y por dónde sigues.`;
    return texto.slice(0, 2500 - Math.min(aviso.length, 1500)) + aviso.slice(0, 1500);
  },

  // Aquí todavía no se sabe quién escribió: la marca de origen aparece después en la transcripción.
  // Por eso este hook no cambia nada; el mensaje cuenta cuando sincronizar() confirma que es de Lior.
  UserPromptSubmit(e, mia, activa) {
    const p = e.prompt || '', w = deWake(p);
    if (!w || (w.texto === p && esAutomatico(p))) return '';
    const f = archivoSesion(e.session_id);
    conCandado(() => escribirJson(f, { ...leerSesion(e.session_id), por_ver: e.prompt_id || null }));
    if (esGuardada({ texto: w.texto, enviado: w.enviado, hora: new Date().toISOString() }))
      return 'ATLAS: la PC estuvo desconectada y esta orden pudo quedar guardada. No la hagas todavía: repítesela a Lior en una frase, pregúntale si sigue vigente y termina el turno.';
    if (!mia) return '';
    if (activa.estado === 'esperando_lior' || activa.estado === 'bloqueada')
      return `ATLAS: la misión está detenida (${activa.motivo}). Si este mensaje es de Lior, el programa lo comprobará con tu primera acción y quitará la espera. Empieza por "estado". Haz lo que diga aquí. Lo que negó sigue negado, salvo que ahora lo autorice. Si no queda claro qué quiere, usa "preguntar". Al cumplirlo, usa "atender <n> --nota".`;
    return {
      borrador: 'ATLAS: la misión está en borrador. Si Lior acepta las condiciones, usa "iniciar". Si pide cambios, ajústalas y muéstralas otra vez. No trabajes antes.',
      disenando: 'ATLAS: misión en diseño. Si Lior aprueba la maqueta, usa "aprobar-diseno". Si pide cambios, haz otra versión. No construyas todavía.',
      trabajando: 'ATLAS: el mensaje de Lior queda guardado en la misión; "estado" muestra su número. Si es una corrección, agrégala como condición, cúmplela y usa "atender <n> --nota". Si es una pregunta, contéstala y atiéndela. Si es otra tarea, créala con "nueva" para que quede en la cola.',
      por_revisar: 'ATLAS: misión por revisar. Si Lior la aprueba, usa "aprobar". Si pide cambios, usa "cambios".',
      pausada: activa.pausa_cuota ? `ATLAS: misión pausada por la cuota hasta ${horaCorta(activa.pausa_cuota)}. Contesta corto. Solo se sigue antes si Lior lo pide, con "reanudar".` : 'ATLAS: misión pausada. Solo se sigue si Lior pide reanudarla ahora, con "reanudar".',
      cancelada: 'ATLAS: esta misión está cancelada y no se reanuda. Si Lior pide seguir, explícaselo y ofrécele crear otra misión. No la crees hasta que diga que sí.',
    }[activa.estado] || '';
  },

  PreToolUse(e, mia, activa) {
    const orden = TERMINAL.has(e.tool_name) ? ordenAtlas(e.tool_input?.command) : null;
    const decidir = (d, r) => ({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: d, permissionDecisionReason: r } });
    const ruta = e.tool_input?.file_path || e.tool_input?.notebook_path;
    const abs = ruta && path.resolve(e.cwd || RAIZ, ruta);
    const enDiseno = (id) => dentro(abs, path.join(carpeta(id), 'diseno', 'boceto'));
    // Protección de los archivos de estado, para cualquier conversación abierta en ATLAS
    if (ESCRITURA.has(e.tool_name) && abs && dentro(abs, MISIONES) && !(mia && activa.estado === 'disenando' && enDiseno(activa.id)))
      return decidir('deny', 'Los archivos de Misiones solo los cambia el programa de ATLAS.');
    if (TERMINAL.has(e.tool_name) && !orden && /mision\.json|eventos\.jsonl|senales\.jsonl|ACTIVA\.json/i.test(e.tool_input?.command || ''))
      return decidir('deny', 'Los archivos de estado solo los toca el programa. Para verlos usa "estado".');
    if (orden === 'hook') return decidir('deny', '"hook" solo lo llama Claude Code.');
    const ses = leerSesion(e.session_id);
    if (ses.confirmar && !LECTURA.has(e.tool_name) && !COMUNICAR.test(e.tool_name) && !['estado', 'cancelar', 'pausar'].includes(orden))
      return decidir('deny', `Esta orden pudo quedar guardada mientras la PC estaba desconectada: "${ses.confirmar.slice(0, 200)}". Repítesela a Lior, pregúntale si sigue vigente y termina el turno.`);
    const comando = e.tool_input?.command || '';
    const frase = PIDE_PERMISO[orden] && (orden !== 'condicion' || (mia && activa.estado !== 'borrador' && !activa.mensajes_pendientes.length)) && (orden === 'vigilante' || orden === 'aplicacion' ? !/(vigilante|aplicacion)( estado)?\s*$/.test(comando) : activa) ? `ATLAS quiere ${PIDE_PERMISO[orden](activa, comando)}.` : null;
    const delicado = orden || e.decide_la_app ? null : revisar(e, { cwd: e.cwd || RAIZ, temporal: e.scratchpad_dir, copias: true });
    // Justo antes de dejar pasar: guarda copia de lo que se va a reemplazar; si no se puede, pregunta
    const conCopia = (preguntar) => {
      if (orden || !(ESCRITURA.has(e.tool_name) || TERMINAL.has(e.tool_name))) return '';
      const r = proteger(e, { raiz: RAIZ, cwd: e.cwd || RAIZ, temporal: e.scratchpad_dir, tieneClave });
      if (r.pregunta) return preguntar(r.pregunta);
      return r.aviso ? { hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: `ATLAS: ${r.aviso} Avísale a Lior en una frase con PushNotification: cuando se llenen, preguntaré antes de cada cambio sin copia. No borres copias.` } } : '';
    };
    if (TERMINAL.has(e.tool_name) ? tocaCopias(comando) : ESCRITURA.has(e.tool_name) && abs && dentro(abs, path.join(RAIZ, 'Copias')))
      return decidir('deny', 'Las copias de seguridad solo las cambia el programa. Para recuperar una: cp "<copia>" "<archivo>", en un comando solo.');
    if (!mia) return frase ? decidir('ask', frase) : delicado ? (delicado.frase ? decidir('ask', delicado.frase) : decidir('deny', delicado.rechazo)) : conCopia((t) => decidir('ask', t));

    const id = activa.id;
    const negar = (r) => { senal(id, { t: 'ATLAS_NEGO', id: e.tool_use_id }); return decidir('deny', r); };
    if (activa.debe_avisar) { // tras un cierre o un reinicio, Lior se entera antes de que siga el trabajo
      if (e.tool_name === 'PushNotification' || !['trabajando', 'disenando'].includes(activa.estado)) modificar(id, (m) => { m.debe_avisar = false; m.por_despertar = false; guardar(m, 'aviso_de_retomo'); });
      else if (!COMUNICAR.test(e.tool_name) && !LECTURA.has(e.tool_name) && e.tool_name !== 'ToolSearch' && orden !== 'estado') return negar('Primero avisa a Lior, con PushNotification y en una frase, que retomas el trabajo. Si no la ves, cárgala con ToolSearch "select:PushNotification".');
    }
    senal(id, { t: 'PRE', id: e.tool_use_id, tool: e.tool_name, que: breve(e) });
    const preguntar = (texto) => { senal(id, { t: 'PERMISO', id: e.tool_use_id, tool: e.tool_name, que: texto.replace(/^ATLAS quiere /, '').slice(0, 300) }); return decidir('ask', texto); }; // un "ask" del hook no siempre genera PermissionRequest
    if (!['terminada', 'cancelada'].includes(activa.estado) && PROHIBIDAS.has(e.tool_name)) return negar('En una misión trabaja un solo Claude y sin tareas programadas.');
    if (orden) return frase ? preguntar(frase) : '';
    if (['esperando_lior', 'pausada', 'cancelada'].includes(activa.estado)) {
      if (COMUNICAR.test(e.tool_name)) return '';
      return negar(`Misión ${activa.estado}: ${activa.motivo || ''} No hagas nada más. Termina el turno y espera a Lior.`);
    }
    if (COMUNICAR.test(e.tool_name)) return '';
    if (cuotaAlta() && activa.cuota_aviso && Date.now() - Date.parse(activa.cuota_aviso) > MINUTOS_CIERRE * 60e3)
      return negar('Se acabó el margen de cuota. Usa "pausa-cuota" ahora y termina el turno; ATLAS sigue solo después del reinicio.');
    if (activa.estado === 'trabajando' && delicado) return delicado.frase ? preguntar(delicado.frase) : negar(delicado.rechazo);
    if (activa.estado === 'trabajando') return conCopia(preguntar);
    if (LECTURA.has(e.tool_name)) return '';
    if (activa.estado === 'disenando') {
      if (ESCRITURA.has(e.tool_name) && abs && enDiseno(id)) return conCopia(preguntar);
      return negar(`Todavía se está diseñando. Solo puedes escribir en ${path.join(carpeta(id), 'diseno', 'boceto')} y usar el programa de ATLAS. El proyecto se construye cuando Lior apruebe la maqueta.`);
    }
    return negar(`La misión está en "${activa.estado}". Ahora solo puedes leer y usar el programa de ATLAS.`);
  },

  PermissionRequest(e, mia, activa) {
    if (mia && e.tool_name !== 'AskUserQuestion') senal(activa.id, { t: 'PERMISO', tool: e.tool_name, que: breve(e) });
    return '';
  },
  PermissionDenied(e, mia, activa) { if (mia) senal(activa.id, { t: 'CLASIFICADOR', id: e.tool_use_id, que: breve(e) }); return ''; },
  PostToolUseFailure(e, mia, activa) { if (mia) senal(activa.id, { t: 'HECHO', id: e.tool_use_id }); return ''; },
  PostToolUse(e, mia, activa) {
    if (!mia) return '';
    senal(activa.id, { t: 'HECHO', id: e.tool_use_id });
    if (e.tool_name === 'PushNotification' || e.tool_name === 'SendUserFile') modificar(activa.id, (m) => {
      const r = ocultar(typeof e.tool_response === 'string' ? e.tool_response : JSON.stringify(e.tool_response ?? null)).slice(0, 500);
      if (e.tool_name === 'PushNotification') m.aviso = { mensaje: ocultar(e.tool_input?.message || ''), respuesta: r, hora: ahora() };
      guardar(m, e.tool_name === 'PushNotification' ? 'aviso' : 'archivos_enviados', { entrada: ocultar(JSON.stringify(e.tool_input)).slice(0, 500), respuesta: r });
    });
    return '';
  },

  PostToolBatch(e, mia, activa) {
    if (!mia) return '';
    const s = leerSenales(activa.id);
    const lote = s.slice(s.findLastIndex((x) => x.t === 'LOTE') + 1);
    senal(activa.id, { t: 'LOTE' });
    const con = (t) => new Set(lote.filter((x) => x.t === t).map((x) => x.id));
    const hecho = con('HECHO'), otros = new Set([...con('CLASIFICADOR'), ...con('ATLAS_NEGO')]);
    const pedidos = lote.filter((x) => x.t === 'PERMISO');
    const no = (e.tool_calls || []).filter((c) => !hecho.has(c.tool_use_id) && !otros.has(c.tool_use_id) && c.tool_name !== 'AskUserQuestion' && pedidos.some((p) => (p.id ? p.id === c.tool_use_id : p.tool === c.tool_name)));
    if (!no.length) {
      const c = cuotaAlta();
      if (!c || !['trabajando', 'disenando'].includes(activa.estado) || activa.cuota_aviso) return '';
      modificar(activa.id, (m) => { m.cuota_aviso = ahora(); guardar(m, 'cuota_alta', { pct: c.pct, reinicio: c.reinicio }); });
      return { hookSpecificOutput: { hookEventName: 'PostToolBatch', additionalContext: `ATLAS: la cuota va por ${c.pct} %. Termina solo el paso actual, guarda el avance con un commit, avisa a Lior con PushNotification que pausas y que sigues solo después de las ${horaCorta(c.reinicio)}, usa "pausa-cuota" y termina el turno.` } };
    }
    const que = no.map((c) => pedidos.find((p) => p.id === c.tool_use_id)?.que || breve(c)).join(' | ').slice(0, 400);
    esperarPorNo(activa.id, que);
    return { continue: false, stopReason: `ATLAS se detuvo: Lior dijo que no a "${que}". Espero tu mensaje para seguir.` };
  },

  Interrupt(e, mia, activa) {
    if (!mia || !['trabajando', 'disenando'].includes(activa.estado)) return '';
    const s = leerSenales(activa.id);
    const p = s.slice(s.findLastIndex((x) => x.t === 'LOTE') + 1).findLast((x) => x.t === 'PERMISO');
    senal(activa.id, { t: 'LOTE' });
    if (e.reason === 'permission_denied') esperarPorNo(activa.id, p?.que || 'un permiso');
    else if (e.source === 'user') modificar(activa.id, (m) => { if (['trabajando', 'disenando'].includes(m.estado)) pasar(m, 'esperando_lior', 'Lior interrumpió el trabajo.'); });
    return '';
  },

  Stop(e, mia, activa) {
    if (!mia) return '';
    if ((e.background_tasks || []).some((t) => t.status === 'running')) return '';
    return modificar(activa.id, (m) => {
      const ev = leerEventos(m.id);
      const seguir = (reason) => {
        m.cierres_negados = (m.cierres_negados || 0) + 1;
        if (m.cierres_negados > MAX_CIERRES) {
          if (['trabajando', 'disenando'].includes(m.estado)) pasar(m, 'bloqueada', 'Claude intentó terminar varias veces sin cumplir lo que falta.');
          else guardar(m, 'cierre_sin_aviso');
          return { systemMessage: `ATLAS: ${m.titulo} quedó ${m.estado}. ${reason}` };
        }
        guardar(m, 'cierre_negado', { motivo: reason });
        return { decision: 'block', reason };
      };
      const pedirAviso = 'Falta avisar a Lior: usa PushNotification (si no la ves, cárgala con ToolSearch "select:PushNotification") y termina.';
      const lioRespondio = ultimo(ev, 'mensaje_lior') > ultimo(ev, 'estado');
      if (['borrador', 'pausada', 'cancelada', 'terminada'].includes(m.estado)) return '';
      if (['esperando_lior', 'bloqueada', 'por_revisar'].includes(m.estado)) return m.aviso || lioRespondio || ultimo(ev, 'negativa') === ultimo(ev, 'estado') - 1 ? '' : seguir(pedirAviso);
      if (m.estado === 'disenando') {
        if (!m.diseno.maquetas.length || ultimo(ev, 'mensaje_lior') > ultimo(ev, 'maqueta')) return m.diseno.maquetas.length && ultimo(ev, 'mensaje_lior') > ultimo(ev, 'mensaje_atendido', 'cierre_negado') && !m.cierres_negados ? seguir('Lior respondió sobre la maqueta. Si aprobó, usa "aprobar-diseno"; si pidió cambios, haz otra versión; si solo preguntó algo y ya contestaste, termina.') : m.diseno.maquetas.length ? '' : seguir('Falta hacer las maquetas.');
        return m.aviso ? '' : seguir(`Envía las maquetas con SendUserFile. ${pedirAviso}`);
      }
      // trabajando
      if (m.cuota_aviso && cuotaAlta()) return seguir('La cuota está por acabarse. Usa "pausa-cuota" y termina.');
      const f = faltantes(m);
      if (f.length) return seguir(`La misión no está terminada. Falta:\n${f.join('\n')}\nTrabaja y usa "verificar". Si no puedes seguir, usa "bloquear" o "preguntar" con el motivo.`);
      if (m.mensajes_pendientes.length) return seguir(`Quedan mensajes de Lior sin atender:\n${m.mensajes_pendientes.map((x) => `${x.n}: ${x.texto.slice(0, 300)}`).join('\n')}`);
      if (!m.respaldo) return seguir('Todo pasa. Falta escribir la nota del proyecto en el Cerebro y usar "cerrar".');
      if (!m.aviso) return seguir(pedirAviso);
      const revisar = m.condiciones.some((c) => c.tipo === 'lior' && c.resultado !== 'pasa');
      const aviso = m.aviso;
      pasar(m, revisar ? 'por_revisar' : 'terminada');
      m.aviso = aviso;
      guardar(m, revisar ? 'por_revisar' : 'cierre');
      if (!revisar) soltar(m.id);
      return { systemMessage: revisar ? `ATLAS: "${m.titulo}" pasó las comprobaciones. Falta tu visto bueno.` : `ATLAS: "${m.titulo}" terminada y comprobada.` };
    });
  },
};

// Acciones que empezaron y de las que no quedó resultado: pudo cortarse la luz en medio
function sinResultado(id) {
  const s = leerSenales(id), fin = new Set(s.filter((x) => ['HECHO', 'CLASIFICADOR', 'ATLAS_NEGO'].includes(x.t)).map((x) => x.id));
  return s.slice(s.findLastIndex((x) => x.t === 'LOTE') + 1).filter((x) => x.t === 'PRE' && !fin.has(x.id) && !LECTURA.has(x.tool)).slice(-4);
}
// Avance de verdad: acciones terminadas que cambian algo, sin contar lecturas ni consultas al programa
// Abierta, sin nadie trabajando y sin que le toque hablar a Lior
function quieta(m, s, t = Date.now()) {
  if (s.status !== 'idle' || !['trabajando', 'disenando'].includes(m.estado)) return false;
  if (m.estado === 'disenando' && m.diseno.maquetas.length && m.aviso) return false;
  let senal = 0; try { senal = fs.statSync(senalesDe(m.id)).mtimeMs; } catch {}
  const desde = Math.max(s.statusUpdatedAt || 0, s.startedAt || 0, senal);
  const fondo = leerSesion(s.sessionId).fondo; // un comando en segundo plano que empezó en este mismo proceso sigue corriendo
  if ((s.startedAt || 0) > senal) return t - desde > 15e3; // proceso nuevo que no ha hecho nada: acaba de volver
  return t - desde > (fondo > (s.startedAt || 0) ? 20 : 1.25) * 60e3;
}
function contarHechos(id) {
  const s = leerSenales(id), fin = new Set(s.filter((x) => x.t === 'HECHO').map((x) => x.id));
  return s.filter((x) => x.t === 'PRE' && fin.has(x.id) && !LECTURA.has(x.tool) && !COMUNICAR.test(x.tool) && !/atlas\.mjs"? +estado/.test(x.que || '')).length;
}
function ultimoCommit(dir) {
  const r = fs.existsSync(path.join(dir, '.git')) && spawnSync('git', ['-C', dir, 'log', '-1', '--format=%h %cI %s'], { encoding: 'utf8', windowsHide: true });
  return r?.status === 0 ? `Último commit del proyecto: ${r.stdout.trim().slice(0, 150)}. ` : '';
}

// La cuota se acabó de golpe: se anota para que el vigilante continúe una sola vez
HOOKS.StopFailure = (e, mia, activa) => {
  if (!mia || e.error !== 'rate_limit' || !['trabajando', 'disenando'].includes(activa.estado)) return '';
  modificar(activa.id, (m) => { m.limite = { hora: ahora(), texto: ocultar(e.last_assistant_message || e.error_details || '').slice(0, 300), usado: false }; guardar(m, 'limite_de_cuota', { texto: m.limite.texto }); });
  return '';
};

// Dentro de la aplicación, las acciones en las cuentas de Lior las decide su motor, con su orden y su firma. Esta segunda protección las frenaba
// después de que Lior firmara. Solo se aparta si el motor reconoce la ficha de este Claude; si no contesta, todo sigue como antes.
async function decideLaApp(e) {
  const { ATLAS_PUERTO: p, ATLAS_FICHA: f } = process.env; if (!/^mcp__/.test(e.tool_name || '') || !/^\d+$/.test(p || '') || !f) return false;
  try { const r = await fetch(`http://127.0.0.1:${p}/interno/vigila`, { method: 'POST', headers: { 'x-ficha': f, 'content-type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(3000) }); return r.ok && (await r.json()).si === true; } catch { return false; }
}
async function correrHook(nombre) {
  let d = ''; for await (const c of process.stdin) d += c;
  const e = JSON.parse(d); delete e.decide_la_app; if (nombre === 'PreToolUse' && await decideLaApp(e)) e.decide_la_app = true;
  exigir(HOOKS[nombre], `Hook desconocido: ${nombre}`);
  if (['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolBatch', 'Stop'].includes(nombre)) sincronizar(e.session_id, e.transcript_path, ['PreToolUse', 'Stop'].includes(nombre));
  const a = leerActiva();
  let activa = a ? cargar(a.mision) : null;
  const mia = !!activa && a.session_id === e.session_id;
  if (nombre === 'PostToolUse' && mia && activa.cierres_negados && activa.estado !== 'terminada') conCandado(() => { const m = cargar(activa.id); if (integra(m)) { m.cierres_negados = 0; guardar(m, 'sigue_trabajando'); } });
  if (nombre === 'PreToolUse' && mia && activa.limite) activa = modificar(activa.id, (m) => { m.limite = null; guardar(m, 'siguio_tras_limite'); return m; });
  if (nombre === 'Stop' && mia) conCandado(() => escribirJson(archivoSesion(e.session_id), { ...leerSesion(e.session_id), fondo: (e.background_tasks || []).some((t) => t.status === 'running') ? Date.now() : 0 }));
  let r = HOOKS[nombre](e, mia, activa);
  if (['SessionStart', 'UserPromptSubmit'].includes(nombre)) r = (r || '') + avisoVencimiento();
  if (!r) return;
  if (typeof r === 'object') return process.stdout.write(JSON.stringify(r));
  process.stdout.write(nombre === 'SessionStart' || nombre === 'UserPromptSubmit' ? r : '');
}

// ---------- entrada ----------
function opciones(args) {
  const op = { _: [] };
  for (let i = 0; i < args.length; i++) {
    if (!args[i].startsWith('--')) { op._.push(args[i]); continue; }
    const k = args[i].slice(2);
    if (['visual', 'movil'].includes(k)) op[k] = true;
    else { exigir(args[i + 1] !== undefined, `Falta el valor de --${k}.`); op[k] = args[++i]; }
  }
  return op;
}

const [orden, ...args] = process.argv.slice(2);
try {
  if (orden === 'hook') await correrHook(args[0]);
  else {
    exigir(Object.hasOwn(ORDENES, orden || ''), `Órdenes: ${Object.keys(ORDENES).join(', ')}.`);
    sincronizar(idSesion());
    console.log(await ORDENES[orden](opciones(args)));
  }
} catch (e) {
  const texto = e instanceof Falla ? e.message : e.stack;
  try { fs.mkdirSync(MISIONES, { recursive: true }); fs.appendFileSync(path.join(MISIONES, 'errores.log'), ocultar(`${ahora()} ${orden} ${args[0] || ''}: ${texto}\n`)); } catch {}
  console.error(`ATLAS: ${texto}`);
  process.exitCode = 1;
}
