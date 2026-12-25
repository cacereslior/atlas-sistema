// El Cerebro de Obsidian en vivo: lee las notas de verdad, sus enlaces y lo que les pasa. Nunca escribe en ellas.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { delicadoEn } from './orden.mjs';
const ZONA = { proyectos: 0, preferencias: 1, lecciones: 2, referencias: 3, bandeja: 4, nucleo: 5 }, SITIOS = 500;
const llano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(), barra = (s) => String(s).replace(/\\/g, '/');
// Claves con forma conocida: la línea entera se tapa. Las huellas de archivos, que son solo números y letras a-f, no son claves
const LLAVE = /-----BEGIN|\b(?:sk|pk|rk|re|gsk|xai|sbp)[-_][\w-]{16,}|\bgh[pousr]_\w{20,}|github_pat_\w{20,}|\bA(?:KIA|SIA)[A-Z0-9]{16}\b|\bAIza[\w-]{30,}|\bxox[abprs]-[\w-]{10,}|\beyJ[\w-]{10,}\.[\w-]{10,}|:\/\/[^\s/:@]+:[^\s/@]+@|\b(?:api[ _-]?key|token|secret|secreto|bearer|passwd|contraseñas?)\b["'`]?\s*[:=]\s*["'`]?(?=[^\s"'`]*\d)[^\s"'`(]{6,}/i, FALSA = /\bpin\**["'`]?\s*[:=]\s*(?!\**\s*\d)/gi;
const larga = (l) => (l.match(/[A-Za-z0-9+_-]{32,}={0,2}/g) || []).some((x) => !/^[0-9a-f-]+$/i.test(x) && /\d/.test(x) && /[a-z]/.test(x) && /[A-Z]/.test(x) && !/[/_-][a-z]+[/_-]/.test(x));
const PIDE = /(contrase[nñ]a|password|clave|token|secreto|codigo de (acceso|verificacion)|\bpin)\**\s*[:=]?\**\s*$/i;
export function tapar(texto) { // línea a línea, para que se lea todo menos lo delicado
  let n = 0, pem = false, antes = ''; const s = texto.split('\n').map((l) => {
    const d = pem || LLAVE.test(l) || larga(l) || delicadoEn(l.replace(FALSA, 'pin ')) || (PIDE.test(antes) && /^\s*(?:[-*>]\s*)?[`"']?\S{4,}[`"']?\s*$/.test(l) && /\d|[^\w\s]/.test(l.replace(/^\s*[-*>]/, '')));
    if (/-----BEGIN/.test(l)) pem = true; if (/-----END/.test(l)) pem = false; if (l.trim()) antes = llano(l); if (d) n++; return d ? '▪▪▪ Línea oculta: parece un dato delicado' : l; }).join('\n');
  return { texto: s, ocultas: n };
}
export class Cerebro {
  constructor({ dir, datos, avisar, registro = () => {}, externo = 1200 }) {
    Object.assign(this, { dir, avisar, registro, externo }); this.f = path.join(datos, 'cerebro.json'); this.n = new Map(); this.enl = new Set(); this.vez = crypto.randomBytes(4).toString('hex'); this.num = 0; this.intento = new Map(); this.mano = 0; this.uso = new Set(); this.activas = [];
    let g = {}; try { g = JSON.parse(fs.readFileSync(this.f, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') { registro('cerebro', e.message); try { fs.renameSync(this.f, this.f + '.mal'); } catch {} } }
    this.r = g.notas || {}; this.carpetas = g.carpetas || {}; this.hoy = g.hoy || []; this.primera = true; this.mirar(); this.primera = false; this.vigila();
  }
  guarda() { this.tg ??= setTimeout(() => { this.tg = null; this.escribe(); }, 400); }
  escribe() { try { fs.writeFileSync(this.f + '.tmp', JSON.stringify({ notas: this.r, carpetas: this.carpetas, hoy: this.hoy })); fs.renameSync(this.f + '.tmp', this.f); } catch (e) { this.registro('cerebro', e.message); } }
  vigila() {
    try { this.w = fs.watch(this.dir, { recursive: true }, (_, f) => { if (f && (/(^|[\\/])\./.test(f) || !/\.md$/i.test(f) && path.extname(f))) return; this.pronto(); }); this.w.on('error', () => { this.w?.close(); this.w = null; }); this.w.unref?.(); } catch { this.w = null; }
    this.rep ??= setInterval(() => { if (!this.w && fs.existsSync(this.dir)) this.vigila(); this.mirar(); }, 60e3); this.rep.unref?.();
  }
  pronto(ms = 200) { clearTimeout(this.t); this.t = setTimeout(() => this.mirar(), ms); }
  cerrar() { this.w?.close(); clearInterval(this.rep); clearTimeout(this.t); if (this.tg) { clearTimeout(this.tg); this.escribe(); } }
  archivos() { const l = [], ve = (d) => { let x; try { x = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of x) { if (e.name.startsWith('.') || e.isSymbolicLink()) continue; const f = path.join(d, e.name); if (e.isDirectory()) ve(f); else if (/\.md$/i.test(e.name)) l.push(f); } }; ve(this.dir); return l; }
  zonaDe(rel) { // una carpeta principal nueva comparte zona con la que menos notas tenga
    const top = rel.includes('/') ? rel.split('/')[0] : null; if (!top) return 5; const k = llano(top).replace(/^\d+[\s_-]*/, ''); if (k in ZONA) return ZONA[k];
    if (this.carpetas[top] == null) { const c = [0, 0, 0, 0, 0, 0]; for (const x of Object.values(this.r)) if (!x.fin) c[x.z]++; this.carpetas[top] = c.indexOf(Math.min(...c)); } return this.carpetas[top];
  }
  sitio(z) { const u = new Set(); let s = 0; for (const x of Object.values(this.r)) if (x.z === z) u.add(x.s); while (u.has(s)) s++; return s; } // el de una nota borrada no se reutiliza: si vuelve, vuelve a su sitio
  lee(f, rel, st) {
    const crudo = fs.readFileSync(f, 'utf8').slice(0, 400000).replace(/\r/g, ''), m = crudo.match(/^---\n([\s\S]*?)\n---\n?/), cuerpo = m ? crudo.slice(m[0].length) : crudo;
    let ti = (m?.[1].match(/^(?:titulo|title):\s*["']?(.+?)["']?\s*$/m)?.[1] || cuerpo.match(/^#\s+(.+)$/m)?.[1] || path.basename(rel, path.extname(rel))).replace(/[*_`]|\[\[|\]\]/g, '').trim().slice(0, 120);
    if (delicadoEn(ti) || LLAVE.test(ti) || larga(ti)) ti = 'Nota con un dato delicado';
    const alias = [], a = m?.[1].match(/^aliases?:\s*(\[.*\]|.+)?\s*((?:\n\s*-\s*.+)*)/m); if (a) for (const x of `${a[1] || ''},${a[2] || ''}`.replace(/[[\]]/g, '').split(/,|\n\s*-/)) if (x.trim()) alias.push(llano(x.replace(/["']/g, '')));
    const van = []; for (const x of crudo.replace(/```[\s\S]*?```/g, '').matchAll(/\[\[([^\]|#^\n]+)[^\]\n]*\]\]|\]\((?!\w+:)([^)#\s]+\.md)[^)]*\)/gi)) { let y = x[1] || x[2]; try { if (x[2]) y = decodeURIComponent(y); } catch {} van.push(barra(y.replace(/\\$/, '')).trim()); }
    return { rel, mt: st.mtimeMs, tam: st.size, h: crypto.createHash('sha1').update(crudo).digest('hex'), ti, alias, van };
  }
  mirar() {
    if (this.dentro) return; this.dentro = true; try { this.repasa(); } catch (e) { this.registro('cerebro', e.message); } finally { this.dentro = false; }
  }
  repasa() {
    if (!fs.existsSync(this.dir)) { if (this.n.size) this.registro('cerebro', 'no encuentro la carpeta'); return; } // una carpeta que falta un momento no borra nada
    const hay = new Map(), viejas = this.n, de = new Map(); for (const x of viejas.values()) de.set(x.rel, x);
    for (const f of this.archivos()) { const rel = barra(path.relative(this.dir, f)); try { const st = fs.statSync(f, { bigint: true }), s = { mtimeMs: Number(st.mtimeMs), size: Number(st.size), ino: String(st.ino) }, a = de.get(rel); hay.set(rel, a && a.mt === s.mtimeMs && a.tam === s.size ? { ...a, ino: s.ino, igual: true } : { ...this.lee(f, rel, s), ino: s.ino, fecha: s.mtimeMs }); } catch (e) { if (de.has(rel) && e.code !== 'ENOENT') hay.set(rel, { ...de.get(rel), igual: true }); } }
    const pasa = [], perdidas = Object.entries(this.r).filter(([rel, x]) => !x.fin && !hay.has(rel)), nuevas = new Map(); let toca = false;
    for (const [rel, x] of hay) {
      let g = this.r[rel], v = null;
      if (!g) { const i = perdidas.findIndex(([, p]) => p.ino && p.ino === x.ino), p = i >= 0 ? perdidas.splice(i, 1)[0] : null; // cambió de nombre o de carpeta: es la misma nota
        if (p) { delete this.r[p[0]]; g = p[1]; const z = this.zonaDe(rel); if (z !== g.z) { g.z = z; g.s = this.sitio(z); } v = 'cambiar'; } else { const z = this.zonaDe(rel); g = { id: crypto.randomBytes(5).toString('hex'), z, s: this.sitio(z) }; v = 'nacer'; } this.r[rel] = g; toca = true; }
      else if (g.fin) { delete g.fin; v = 'nacer'; toca = true; } else if (g.h && g.h !== x.h) v = 'cambiar'; // también lo que cambió con ATLAS cerrada queda al día, sin señal
      if (g.ino !== x.ino || g.h !== x.h) { g.ino = x.ino; g.h = x.h; toca = true; } nuevas.set(g.id, { ...x, igual: undefined, id: g.id, z: g.z, s: g.s }); if (v && !this.primera) pasa.push({ v, id: g.id, rel });
    }
    for (const [rel, x] of perdidas) { x.fin = Date.now(); toca = true; if (!this.primera) pasa.push({ v: 'borrar', id: x.id, rel, ti: viejas.get(x.id)?.ti }); }
    this.n = nuevas; const enl = this.enlaza(), antes = this.enl; this.enl = enl; if (toca) this.guarda(); if (this.primera) return;
    const pub = (x) => this.publica(x), dif = { mas: [], menos: [...viejas.keys()].filter((i) => !nuevas.has(i)), e: [...enl].filter((x) => !antes.has(x)).map((x) => x.split('|')), q: [...antes].filter((x) => !enl.has(x)).map((x) => x.split('|')) };
    for (const [id, x] of nuevas) { const a = viejas.get(id); if (!a || a.ti !== x.ti || a.z !== x.z || a.s !== x.s || a.fecha !== x.fecha) dif.mas.push(pub(x)); }
    if (!pasa.length && !dif.mas.length && !dif.menos.length && !dif.e.length && !dif.q.length) return;
    const sen = pasa.map((p) => ({ v: p.v, id: p.id, ti: nuevas.get(p.id)?.ti || p.ti || path.basename(p.rel, '.md'), mia: !this.esMio(p.rel) })); for (const s of sen) this.anota(s); this.manda({ dif, sen });
  }
  enlaza() { const por = new Map(), pon = (k, id) => { if (k && !por.has(k)) por.set(k, id); }, e = new Set(); // como Obsidian: por ruta, por nombre y por alias; el título queda de último
    const l = [...this.n.values()]; for (const x of l) pon(llano(x.rel.replace(/\.md$/i, '')), x.id); for (const x of l) pon(llano(path.basename(x.rel).replace(/\.md$/i, '')), x.id); for (const x of l) { const p = llano(x.rel.replace(/\.md$/i, '')).split('/'); for (let i = 1; i < p.length - 1; i++) pon(p.slice(i).join('/'), x.id); } // «carpeta/nota» también vale, aunque no empiece en la raíz
    for (const x of l) for (const a of x.alias) pon(a, x.id); for (const x of l) pon(llano(x.ti), x.id);
    for (const x of l) for (const v of x.van) { const k = llano(v.replace(/\.md$/i, '').replace(/^(\.\.?\/)+/, '')), id = por.get(llano(path.posix.join(path.posix.dirname(x.rel), v.replace(/\.md$/i, '')))) || por.get(k) || por.get(k.split('/').pop()); if (id && id !== x.id) e.add(x.id < id ? `${x.id}|${id}` : `${id}|${x.id}`); } return e; }
  publica(x) { return { id: x.id, ti: x.ti, z: x.z, s: x.s, f: Math.round(x.mt), c: x.rel.includes('/') ? x.rel.split('/')[0].replace(/^\d+[\s_-]*/, '') : '' }; }
  // ---- quién fue: lo que escribe ATLAS se anuncia antes de escribir; lo demás es de Lior
  rel(f) { try { const r = barra(path.relative(this.dir, path.resolve(String(f)))); return r.startsWith('..') || path.isAbsolute(r) ? null : r; } catch { return null; } }
  esMio(rel) { return Date.now() < this.mano || Date.now() < (this.intento.get(rel.toLowerCase()) || 0); }
  voy(f) { const r = this.rel(f); if (r) this.intento.set(r.toLowerCase(), Date.now() + 15e3); if (this.intento.size > 200) for (const [k, t] of this.intento) if (t < Date.now()) this.intento.delete(k); }
  aMano(ms) { this.mano = Math.max(this.mano, Date.now() + ms); }
  leida(f, chat) { const r = this.rel(f); if (!r) return false; const x = [...this.n.values()].find((y) => y.rel.toLowerCase() === r.toLowerCase()); if (!x) return false; const s = { v: 'leer', id: x.id, ti: x.ti, chat }; this.anota(s); this.manda({ sen: [s] }); return true; }
  // las notas que nombra un comando o el resultado de una búsqueda
  nombradas(t) { t = ' ' + barra(String(t)).replace(/\/+/g, '/').toLowerCase() + ' '; if (!t.includes('.md')) return []; return [...this.n.values()].filter((x) => { const r = x.rel.toLowerCase(), i = t.indexOf(r); return i > 0 && /[\s"'`/=:(\n]/.test(t[i - 1]); }).map((x) => path.join(this.dir, x.rel)); }
  anota(s) { const t = Date.now(); s.h = t; if (!s.mia) this.uso.add(s.id); if (this.trabajo == null) this.uso.clear(); this.activas = [...this.activas.filter((x) => t - x.h < 3000), s]; this.hoy = [{ id: s.id, ti: s.ti, v: s.v, h: t, ...(s.mia && { mia: true }) }, ...this.hoy.filter((x) => !(x.id === s.id && x.v === s.v && !!x.mia === !!s.mia))].slice(0, 40); this.guarda(); }
  trabaja(titulo) { const t = titulo || null; if (t === (this.trabajo ?? null)) return; this.trabajo = t; if (!t) this.uso.clear(); this.manda({ tr: t }); }
  manda(x) { this.avisar({ vez: this.vez, num: ++this.num, h: Date.now(), ...x }); }
  todo() { return { vez: this.vez, num: this.num, hay: fs.existsSync(this.dir), notas: [...this.n.values()].map((x) => this.publica(x)), enlaces: [...this.enl].map((x) => x.split('|')), hoy: this.hoy, uso: [...this.uso], tr: this.trabajo ?? null, act: this.activas.filter((x) => Date.now() - x.h < 3000) }; }
  dame(id) { const x = this.n.get(String(id)); if (!x) throw Error('Esa nota ya no está.'); return { ...x, ruta: path.join(this.dir, x.rel) }; }
  texto(id) { const x = this.dame(id), t = fs.readFileSync(x.ruta, 'utf8').replace(/\r/g, '').replace(/^\uFEFF?---\n[\s\S]*?\n---\n?/, ''), y = tapar(t); return { id: x.id, ti: x.ti, texto: y.texto.slice(0, 40000), sigue: y.texto.length > 40000, ocultas: y.ocultas }; }
  busca(q) { q = llano(String(q)).slice(0, 80); if (q.length < 2) return []; const l = []; for (const x of this.n.values()) { if (llano(x.ti).includes(q)) l.push([0, x.id]); else try { if (llano(tapar(fs.readFileSync(path.join(this.dir, x.rel), 'utf8').slice(0, 200000)).texto).includes(q)) l.push([1, x.id]); } catch {} } return l.sort((a, b) => a[0] - b[0]).map((x) => x[1]); }
}
