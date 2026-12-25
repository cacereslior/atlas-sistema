// Aparato de prueba: firma como Windows Hello con una llave propia, contra un motor aislado con datos ficticios.
import crypto from 'node:crypto'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
export const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), esp = (ms) => new Promise((r) => setTimeout(r, ms));
let mal = 0; export const ver = (t, ok, x = '') => { if (!ok) mal++; console.log(ok ? 'BIEN' : 'MAL ', t, x); }; export const cerrarPrueba = () => { console.log(mal ? `FALLARON ${mal}` : 'TODO BIEN'); process.exit(mal ? 1 : 0); };
export function preparar(nombre, puerto, mas = {}) {
  const base = fs.mkdtempSync(path.join(fs.mkdirSync(path.join(APP, '../ensayos'), { recursive: true }) || path.join(APP, '../ensayos'), `${nombre}-`)), raiz = path.join(base, 'raiz'), datos = path.join(base, 'datos'); fs.mkdirSync(path.join(raiz, 'Cerebro'), { recursive: true }); fs.mkdirSync(datos);
  fs.writeFileSync(path.join(raiz, 'CLAUDE.md'), 'Carpeta de ensayo con datos ficticios. Haz exactamente lo que pida Lior, con pocos pasos.\n');
  const cfg = path.join(base, 'config.json'); fs.writeFileSync(cfg, JSON.stringify({ puerto, raiz, datos, modelo: 'sonnet', depurar: true, cuentasPrueba: ['gmail'], reparto: { maximo: 1, libre: 8000 }, extra: ['--strict-mcp-config', '--mcp-config', '{"mcpServers":{}}'], ...mas }));
  const m = { base, raiz, datos, puerto, cfg, url: `http://localhost:${puerto}` };
  m.abrir = async () => { m.p = spawn('node', [path.join(APP, 'motor.mjs'), cfg], { windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise((r, no) => { m.p.stdout.once('data', r); m.p.once('exit', (c) => no(Error('motor salió ' + c))); }); };
  m.eventos = () => fs.readFileSync(path.join(datos, 'eventos.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  m.espera = async (que, f, seg = 120) => { const t = Date.now(); while (Date.now() - t < seg * 1000) { const e = f(m.eventos()); if (e) return e; await esp(150); } console.log('se agotó el tiempo esperando:', que); mal++; return null; };
  m.matar = () => { try { process.kill(m.p.pid); } catch {} };
  return m;
}
export class Aparato {
  constructor(m, o = {}) { this.m = m; this.origen = o.origen || m.url; const k = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }); this.k = k.privateKey; this.clave = k.publicKey.export({ format: 'der', type: 'spki' }).toString('base64url'); this.id = crypto.randomBytes(16); this.n = 0; }
  async api(n, x = {}, cab = {}) { const r = await fetch(`${this.m.url}/api/${n}`, { method: 'POST', headers: { origin: this.m.url, 'content-type': 'application/json', ...(this.galleta && { cookie: this.galleta }), ...cab }, body: JSON.stringify(x) }); const c = r.headers.get('set-cookie'); if (c) this.galleta = c.split(';')[0]; return { s: r.status, ...(await r.json().catch(() => ({}))) }; }
  auth(crear, flags = 5) { const f = Buffer.alloc(37); crypto.createHash('sha256').update('localhost').digest().copy(f); f[32] = flags | (crear ? 0x40 : 0); f.writeUInt32BE(++this.n, 33); return crear ? Buffer.concat([f, Buffer.alloc(16), Buffer.from([0, 16]), this.id, Buffer.alloc(4)]) : f; }
  async registrar() { const r = await this.api('reto', { uso: 'registrar' }); if (r.error) return r; return this.api('registrar', { id: r.id, credId: this.id.toString('base64url'), clientData: Buffer.from(JSON.stringify({ type: 'webauthn.create', challenge: r.challenge, origin: this.origen })).toString('base64url'), authData: this.auth(true).toString('base64url'), clave: this.clave, nombre: 'Prueba' }); }
  firma(r, flags) { const cd = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge: r.challenge, origin: this.origen })), ad = this.auth(false, flags); return { id: r.id, credId: this.id.toString('base64url'), clientData: cd.toString('base64url'), authData: ad.toString('base64url'), firma: crypto.sign('sha256', Buffer.concat([ad, crypto.createHash('sha256').update(cd).digest()]), this.k).toString('base64url') }; }
  async entrar() { return this.api('entrar', this.firma(await this.api('reto', { uso: 'entrar' }))); }
  async aprobar(permiso) { const r = await this.api('reto', { uso: 'confirmar', permiso }); return r.error ? r : this.api('permiso', { si: true, ...this.firma(r) }); }
  decir(texto, x = {}) { const id = crypto.randomUUID(); return this.api('mensaje', { id, texto, ...x }).then((r) => ({ id, ...r })); }
}
