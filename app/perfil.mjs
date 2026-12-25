// Quién es Lior para ATLAS: su nombre, su foto y su plan. La foto se queda en esta PC y solo la ven sus aparatos.
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process';
export class Perfil {
  constructor({ datos, prefs, guardar, avisar, planDe = ['claude', 'auth', 'status'] }) { Object.assign(this, { prefs, guardar, avisar, planDe }); this.f = path.join(datos, 'foto.jpg'); prefs.perfil ??= {}; }
  get nombre() { return this.prefs.perfil.nombre || 'Lior'; }
  ver() { const p = this.prefs.perfil; return { nombre: this.nombre, foto: p.foto || 0, plan: this.plan || p.plan || null, planSolo: !!this.plan }; }
  foto() { try { return fs.readFileSync(this.f); } catch { return null; } }
  cambiar(x) {
    const p = this.prefs.perfil;
    if ('nombre' in x) { const n = String(x.nombre || '').replace(/[\x00-\x1f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24); if (!n) throw Error('Escribe un nombre.'); p.nombre = n; }
    if ('foto' in x) { if (x.foto === null) { fs.rmSync(this.f, { force: true }); p.foto = 0; } else { const b = Buffer.from(String(x.foto), 'base64'); if (b.length < 200 || b.length > 140e3 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) throw Error('No pude guardar esa foto. Prueba con otra.'); fs.writeFileSync(this.f + '.tmp', b); fs.renameSync(this.f + '.tmp', this.f); p.foto = Date.now(); } }
    if ('plan' in x) { if (!['Free', 'Pro', 'Max', null].includes(x.plan)) throw Error('plan'); p.plan = x.plan; }
    this.guardar(); this.avisar(); return { ok: true };
  }
  // El programa oficial dice qué plan es. Solo se guarda esa palabra: ni la cuenta ni ninguna clave
  mirarPlan() { if (!this.planDe) return Promise.resolve(); return new Promise((si) => { const [a, ...b] = this.planDe, p = spawn(a, b, { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }); let s = ''; const t = setTimeout(() => p.kill(), 30e3); p.stdout.setEncoding('utf8').on('data', (d) => { s += d; }); p.on('error', () => si()); p.on('close', () => { clearTimeout(t); let j = {}; try { j = JSON.parse(s); } catch {} s = ''; this.entro = j.loggedIn === true; const q = String(j.subscriptionType || '').toLowerCase(), n = { free: 'Free', pro: 'Pro', max: 'Max', team: 'Team', enterprise: 'Enterprise' }[q] || null; if (n !== this.plan) { this.plan = n; this.avisar(); } si(); }); }); }
}
