// Tu biblioteca: lo que ATLAS terminó y entregó. Guarda dónde está cada archivo, nunca una copia, y nunca borra nada de la PC.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import os from 'node:os'; import { spawn } from 'node:child_process'; import { pathToFileURL } from 'node:url';
import { deTexto, pagina, archivo } from './ver.mjs';
const TIPOS = { Páginas: 'html htm', Imágenes: 'png jpg jpeg gif webp avif svg', Videos: 'mp4 webm mov', Audios: 'mp3 wav ogg m4a', Documentos: 'pdf docx xlsx pptx csv txt md' }, DE = Object.fromEntries(Object.entries(TIPOS).flatMap(([t, l]) => l.split(' ').map((x) => [x, t])));
export const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', svg: 'image/svg+xml', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', csv: 'text/csv', txt: 'text/plain', md: 'text/markdown' };
const ext = (f) => path.extname(f).slice(1).toLowerCase(), PIEZA = /(^|[\\/])(assets|img|images|imagenes|sprites|icons?|node_modules|dist|tmp|temp|pruebas?|capturas)[\\/]/i;
const ENLACE = /\[[^\]\n]*\]\(\s*<?(?!https?:|data:|javascript:)([^<>\n]+?\.(\w{2,5}))>?\s*\)/gi, llano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const bonito = (f) => { const s = path.basename(f, path.extname(f)).replace(/[-_]+/g, ' ').trim(); return s.charAt(0).toUpperCase() + s.slice(1); };
function mira(f) { // nombre y tipo salen del propio archivo
  let nombre = bonito(f), tipo = DE[ext(f)]; if (tipo !== 'Páginas') return { nombre, tipo };
  try { const t = fs.readFileSync(f, 'utf8').slice(0, 400000), m = t.match(/<title[^>]*>([^<]{1,90})/i)?.[1].replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); if (m) nombre = m; if (/\bjuego|\bgame\b/.test(llano(nombre + ' ' + path.basename(f))) || (/<canvas/i.test(t) && /requestAnimationFrame/.test(t) && /puntos|score|vidas|nivel/i.test(t))) tipo = 'Juegos'; } catch {} return { nombre, tipo };
}
export class Biblioteca {
  constructor({ datos, avisar = () => {}, registro = () => {}, chrome = null, libre = () => true, raizDe, personal = () => false }) {
    Object.assign(this, { avisar, registro, chrome, libre, raizDe, personal }); this.f = path.join(datos, 'biblioteca.json'); this.minis = path.join(datos, 'miniaturas'); this.cola = [];
    let g = null; try { g = JSON.parse(fs.readFileSync(this.f, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') { registro('biblioteca', e.message); try { fs.renameSync(this.f, this.f + '.mal'); } catch {} } } this.l = g?.piezas || []; this.nueva = !g; this.v = Date.now();
  }
  guarda() { fs.writeFileSync(this.f + '.tmp', JSON.stringify({ piezas: this.l })); fs.renameSync(this.f + '.tmp', this.f); this.v = Math.max(Date.now(), this.v + 1); this.avisar(); }
  // qué entregó un trabajo: las páginas que escribió y lo demás que nombró al terminar
  entrega(h, id) {
    const ev = h.ev, a = ev.findIndex((e) => e.tipo === 'trabajo' && e.id === id), b = ev.findIndex((e, i) => i > a && e.tipo === 'fin' && e.id === id); if (a < 0 || b < 0) return 0; const fin = ev[b]; if (!fin.bien || fin.quitado || fin.dejado) return 0;
    const tramo = ev.slice(a, b), mal = new Set(tramo.filter((e) => e.tipo === 'uso_fin' && (!e.bien || e.ruta === null)).map((e) => e.id)), dicho = tramo.filter((e) => e.tipo === 'texto').slice(-3).map((e) => e.texto).join('\n'), base = h.raiz, x = new Map(), pon = (r, seguro) => { const f = path.resolve(r), k = f.toLowerCase(); if (DE[ext(f)] && !x.has(k)) x.set(k, { f, seguro }); };
    for (const m of dicho.matchAll(ENLACE)) { const f = deTexto(m[1], base); try { if (fs.statSync(f).mtimeMs > Date.parse(ev[a].hora) - 2000) pon(f, true); } catch {} }
    for (const e of tramo) if (e.tipo === 'uso' && e.ruta && !mal.has(e.id)) pon(e.ruta, /^html?$/.test(ext(e.ruta)) || llano(dicho).includes(llano(path.basename(e.ruta))));
    const solas = ![...x.values()].some((y) => y.seguro); let n = 0;
    for (const { f, seguro } of x.values()) { if (!seguro && !solas) continue; let raiz; try { raiz = this.raizDe(f, h); if (!fs.statSync(f).isFile()) continue; } catch { continue; } if (PIEZA.test(path.relative(raiz, f)) || this.personal(path.basename(f)) || /(^|[\\/])(CLAUDE|README|LEEME)\.md$/i.test(f)) continue; this.pon({ ruta: f, raiz, chat: h.id, trabajo: id, hora: fin.hora }); n++; }
    if (n) { this.guarda(); this.dibuja(); } return n;
  }
  pon({ ruta, raiz, chat, trabajo, hora }) { // la versión nueva reemplaza a la anterior en la lista; las fechas viejas quedan en su ficha
    const i = this.l.findIndex((x) => x.ruta.toLowerCase() === ruta.toLowerCase()), v = i >= 0 ? this.l.splice(i, 1)[0] : null, y = { id: v?.id || crypto.randomBytes(8).toString('hex'), ruta, raiz, ...mira(ruta), chat, trabajo, hora, antes: v ? [{ hora: v.hora, chat: v.chat }, ...(v.antes || [])].slice(0, 20) : [] };
    this.l.push(y); this.l.sort((a, b) => (a.hora < b.hora ? 1 : -1)); this.l.splice(500); if (!this.cola.includes(y.id)) this.cola.push(y.id);
  }
  historia(todos) { if (!this.nueva) return; this.nueva = false; for (const h of todos) for (const e of [...h.ev]) if (e.tipo === 'fin') try { this.entrega(h, e.id); } catch (x) { this.registro('biblioteca', x.message); } this.guarda(); }
  dame(id) { const x = this.l.find((y) => y.id === id); if (!x) throw Error('Eso ya no está en tu biblioteca.'); return x; }
  hay(x) { try { return fs.statSync(x.ruta).isFile(); } catch { return false; } }
  lista() { return this.l.map((x) => ({ id: x.id, nombre: x.nombre, tipo: x.tipo, ext: ext(x.ruta), archivo: path.basename(x.ruta), chat: x.chat, hora: x.hora, antes: x.antes, falta: !this.hay(x), mini: fs.existsSync(this.mini(x)) ? x.hora : null })); }
  mini(x) { return path.join(this.minis, x.id + '.png'); }
  lee(id, max = 60e6) { const x = this.dame(id), y = archivo(x.ruta, x.raiz, MIME, max); return y; }
  // Una imagen pequeña por entrega. La hace Chrome sin ventana, con un perfil vacío que se borra, sin internet, y nunca mientras ATLAS trabaja
  dibuja() {
    if (this.haciendo || !this.chrome || !this.cola.length) return; if (!this.libre()) { clearTimeout(this.t); this.t = setTimeout(() => this.dibuja(), 20e3); this.t.unref?.(); return; }
    const x = this.l.find((y) => y.id === this.cola[0]); if (!x || !this.hay(x) || !['Páginas', 'Juegos', 'Imágenes', 'Videos'].includes(x.tipo)) { this.cola.shift(); return this.dibuja(); } this.haciendo = true;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-mini-')), h = path.join(dir, 'p.html'), s = path.join(dir, 's.png'), fin = () => { this.haciendo = false; this.cola.shift(); try { if (fs.statSync(s).size > 500) { fs.mkdirSync(this.minis, { recursive: true }); fs.copyFileSync(s, this.mini(x)); this.v++; this.avisar(); } } catch {} const quita = (n) => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { if (n) setTimeout(() => quita(n - 1), 1500).unref(); } }; quita(4); this.dibuja(); };
    try {
      const u = pathToFileURL(x.ruta).href.replace(/"/g, '%22'), estilo = 'html,body{margin:0;height:100%;background:#242423}img,video{width:100%;height:100%;object-fit:cover;display:block}';
      fs.writeFileSync(h, x.tipo === 'Páginas' || x.tipo === 'Juegos' ? pagina(x.ruta, x.raiz).html : `<!doctype html><meta charset="utf-8"><style>${estilo}</style>${x.tipo === 'Videos' ? `<video muted preload="auto" src="${u}#t=1"></video>` : `<img src="${u}">`}`);
      const p = spawn(this.chrome, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-sync', '--mute-audio', '--hide-scrollbars', '--host-resolver-rules=MAP * ~NOTFOUND', `--user-data-dir=${path.join(dir, 'perfil')}`, '--window-size=1280,800', '--force-device-scale-factor=0.5', '--timeout=4000', '--virtual-time-budget=2500', `--screenshot=${s}`, pathToFileURL(h).href], { windowsHide: true, stdio: 'ignore' }), t = setTimeout(() => p.kill(), 25e3);
      p.on('error', () => { clearTimeout(t); fin(); }); p.on('exit', () => { clearTimeout(t); setTimeout(fin, 200); });
    } catch (e) { this.registro('miniatura', e.message); fin(); }
  }
}
