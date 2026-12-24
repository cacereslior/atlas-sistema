// La aplicación de ATLAS vista desde el sistema: encenderla, apagarla y vigilar que el motor y el túnel sigan vivos. Sin IA ni cuota.
// Misiones/aplicacion.json: { carpeta, encendida }. Si no existe, el vigilante no toca nada.
import fs from 'node:fs'; import net from 'node:net'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process';
const MIN = 60e3, leer = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } }, esp = (ms) => new Promise((r) => setTimeout(r, ms));
export const MAX_ARRANQUES = 3, FALLOS_MOTOR = 2, FALLOS_TUNEL = 3;

export function datosDe(carpeta) {
  const c = leer(path.join(carpeta, 'config.json')); if (!c) return null; const datos = c.datos || path.join(carpeta, 'datos'), nube = leer(path.join(datos, 'cloudflare.json')), prefs = leer(path.join(datos, 'preferencias.json'));
  return { carpeta, puerto: c.puerto || 8790, medidor: c.medidor || (c.puerto || 8790) + 1, datos, marca: path.join(datos, 'apagada'), pid: Number(fs.existsSync(path.join(datos, 'motor.pid')) && fs.readFileSync(path.join(datos, 'motor.pid'), 'utf8')) || null, conTunel: !!nube?.publico && prefs?.fuera !== false && fs.existsSync(path.join(datos, 'tunel.clave')) };
}
const responde = async (url) => { try { const r = await fetch(url, { signal: AbortSignal.timeout(4000) }); await r.arrayBuffer(); return r.ok; } catch { return false; } };
const abierto = (puerto) => new Promise((si) => { const s = net.connect(puerto, '127.0.0.1'); s.setTimeout(2000); s.on('connect', () => { s.destroy(); si(true); }); for (const e of ['error', 'timeout']) s.on(e, () => { s.destroy(); si(false); }); });
export const mira = async (d) => ({ motor: await responde(`http://localhost:${d.puerto}/app.css`), tunel: !d.conTunel || await responde(`http://127.0.0.1:${d.medidor}/ready`) });
// Un número de programa puede haber pasado a otro: antes de cerrar algo se comprueba que es este motor, o el túnel que abrió este motor
function proceso(pid) { if (!pid) return null; const r = spawnSync('powershell.exe', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process -Filter "ProcessId=${+pid} OR ParentProcessId=${+pid}" | Select-Object ProcessId,ParentProcessId,Name,CommandLine | ConvertTo-Json -Compress`], { encoding: 'utf8', windowsHide: true, timeout: 20000 }); try { return [].concat(JSON.parse(r.stdout)); } catch { return null; } }
const llano = (p) => String(p || '').replace(/\\/g, '/').toLowerCase();
function suyo(d) { const l = proceso(d.pid), m = l?.find((p) => p.ProcessId === d.pid); return m && /^node/i.test(m.Name) && llano(m.CommandLine).includes(llano(path.join(d.carpeta, 'motor.mjs'))) ? { hijos: l.filter((p) => p.ParentProcessId === d.pid) } : null; }
const mata = (pid) => spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true });
function abrir(d) { const p = spawn('node', [path.join(d.carpeta, 'motor.mjs'), path.join(d.carpeta, 'config.json')], { cwd: d.carpeta, detached: true, stdio: 'ignore', windowsHide: true, env: Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDE|ANTHROPIC|ATLAS)/i.test(k))) }); p.on('error', () => {}); p.unref(); }

// Una revisión. v guarda la cuenta entre una y otra. Devuelve qué hizo, para el registro
export async function revisarApp(d, v, { red = true, actuar = true, ahora = Date.now() } = {}) {
  const e = await mira(d); v.arranques = (v.arranques || []).filter((t) => ahora - t < 30 * MIN);
  if (e.motor) {
    v.sin_motor = 0; v.rendido = false; if (e.tunel || !red) { v.sin_tunel = 0; return { accion: 'nada', texto: e.tunel ? 'la app funciona' : 'la app funciona; sin internet' }; }
    v.sin_tunel = (v.sin_tunel || 0) + 1; if (v.sin_tunel < FALLOS_TUNEL) return { accion: 'nada', texto: 'el túnel no responde; vuelvo a mirar' }; v.sin_tunel = 0; if (!actuar) return { accion: 'tunel', texto: 'reiniciaría el túnel' };
    const t = suyo(d)?.hijos.find((p) => /^cloudflared/i.test(p.Name)); if (!t) return { accion: 'nada', texto: 'el motor está abriendo el túnel' }; mata(t.ProcessId); return { accion: 'tunel', texto: 'cerré el túnel atascado; el motor lo abre de nuevo' };
  }
  v.sin_motor = (v.sin_motor || 0) + 1; if (v.sin_motor < FALLOS_MOTOR) return { accion: 'nada', texto: 'el motor no responde; vuelvo a mirar' };
  if (v.arranques.length >= MAX_ARRANQUES) { const nuevo = !v.rendido; v.rendido = true; return { accion: nuevo ? 'avisar' : 'nada', texto: `el motor se cayó ${MAX_ARRANQUES} veces en media hora; no lo abro más por ahora` }; }
  if (!actuar) return { accion: 'motor', texto: 'abriría el motor' }; const m = suyo(d); if (m) { for (const h of m.hijos) mata(h.ProcessId); mata(d.pid); await esp(1000); } else if (await abierto(d.puerto)) return { accion: 'nada', texto: `otro programa ocupa el puerto ${d.puerto}` };
  v.arranques.push(ahora); v.sin_motor = 0; abrir(d); return { accion: 'motor', texto: m ? 'el motor estaba atascado: lo cerré y lo abrí' : 'el motor estaba cerrado: lo abrí' };
}
export async function apagar(d) { // corta el acceso desde fuera y detiene el motor. No borra chats, trabajos ni notas
  fs.writeFileSync(d.marca, new Date().toISOString()); const m = suyo(d); if (m) { for (const h of m.hijos) mata(h.ProcessId); mata(d.pid); } for (let i = 0; i < 20; i++) { const e = await mira(d); if (!e.motor && !(await abierto(d.medidor))) return true; await esp(250); } return false;
}
export async function encender(d) { fs.rmSync(d.marca, { force: true }); if ((await mira(d)).motor) return true; abrir(d); for (let i = 0; i < 80; i++) { await esp(250); if ((await mira(d)).motor) return true; } return false; }
