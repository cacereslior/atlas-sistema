// «Oye Atlas»: habla con ventana/Oye.exe, que escucha la frase dentro de la PC. Solo lo dicho después de la frase se pasa a texto, igual que el micrófono de ATLAS.
import { spawn } from 'node:child_process';
const b64 = (t) => Buffer.from(t).toString('base64'), llano = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// «Oye Atlas, …» dicho de corrido: la segunda escucha tiene que oír lo mismo. Si no, fue la tele u otra palabra parecida
export function limpia(t, seguido) { t = String(t || '').trim(); const m = llano(t).match(/^\W*(?:oye|oy|hoy|oiga|oh?e|hey|ey)\W+(?:atlas|atlas?s|adlas|at las|hatlas)\b[\s,.:;!?]*/); if (m) return t.slice(m[0].length).trim(); return seguido ? null : t; }
export const pideVer = (t) => /(?<![a-záéíóúñ])(?:esto|pantalla|aqu[ií]|marca(?:me)?|se[ñn][aá]la(?:me)?|ves|est[eao]s?(?! (?:noche|tarde|mañana|semana|mes|año|fin|d[ií]as?|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|trimestre)))(?![a-záéíóúñ])/i.test(t);
export const corto = (t, n = 230) => { t = String(t || '').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_#`>|]/g, '').replace(/\s+/g, ' ').trim(); if (t.length <= n) return t; const c = t.slice(0, n), i = Math.max(c.lastIndexOf('. '), c.lastIndexOf('? ')); return i > 60 ? c.slice(0, i + 1) : c.replace(/\s\S*$/, '') + '…'; };
export class Oye {
  constructor({ programa, puede, transcribe, orden, registro = () => {}, cambio = () => {} }) { Object.assign(this, { programa, puede, transcribe, orden, registro, cambio }); this.si = false; this.estado = 'apagado'; this.fallos = 0; }
  pon(si) { this.si = !!si; clearTimeout(this.t); if (si) { this.fallos = 0; this.abre(); } else { const p = this.p; this.p = null; p?.kill(); this.es('apagado'); } }
  es(e) { if (this.estado !== e) { this.estado = e; this.cambio(); } }
  abre() {
    if (this.p || !this.si) return; const p = this.p = spawn(this.programa[0], this.programa.slice(1), { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] }); let r = ''; p.stdin.on('error', () => {}); p.on('error', (e) => { this.registro('oye', e.message); });
    p.stdout.on('data', (d) => { r += d; if (r.length > 3e7) return p.kill(); let i; while ((i = r.indexOf('\n')) >= 0) { const l = r.slice(0, i).trim(); r = r.slice(i + 1); if (this.p === p) this.dice1(l).catch((e) => { this.registro('oye', e.message); this.dice(e.message); }); } });
    p.on('close', () => { if (this.p !== p) return; this.p = null; this.fin?.(null); if (!this.si) return; if (this.estado !== 'micro') this.es(++this.fallos > 4 ? 'fallo' : 'abriendo'); this.t = setTimeout(() => this.abre(), this.estado === 'micro' || this.fallos > 4 ? 60e3 : 2000 * this.fallos); });
  }
  manda(l) { try { this.p?.stdin.write(l + '\n'); } catch {} }
  dice(t) { this.manda('dice ' + b64(corto(t))); }
  trabaja() { this.manda('trabaja'); }
  esconde() { this.manda('esconde'); }
  calla(si) { this.manda('calla ' + (si ? 1 : 0)); }
  aro(x, y, w, h, nota = '') { const v = [x, y, w, h].map(Number); if (v.some((n) => !(n >= 0 && n <= 1)) || !v[2] || !v[3]) throw Error('Usa cuatro números de 0 a 1: izquierda, arriba, ancho y alto.'); if (!this.p) throw Error('«Oye Atlas» está apagado.'); this.manda(`aro ${v.map((n) => n.toFixed(4)).join(' ')}${nota ? ' ' + b64(corto(nota, 60)) : ''}`); }
  foto() { return new Promise((si) => { const t = setTimeout(() => this.fin?.(null), 2500); this.fin = (x) => { clearTimeout(t); this.fin = null; si(x); }; this.manda('foto'); }); }
  async dice1(l) {
    const a = l.split(' '); if (a[0] === 'listo') { this.fallos = 0; return this.es('escucha'); } if (a[0] === 'micro') return this.es('micro');
    if (a[0] === 'foto') return this.fin?.(a[3] ? { x: +a[1], y: +a[2], jpg: Buffer.from(a[3], 'base64') } : null);
    if (a[0] !== 'voz') return; const no = this.puede(); if (no) return this.dice(no);
    const t = limpia(await this.transcribe(Buffer.from(a[2], 'base64')), a[1] === '1'); if (!t || t.length < 2) return this.esconde();
    const foto = pideVer(t) ? await this.foto() : null; this.trabaja(); await this.orden(t, foto);
  }
}
