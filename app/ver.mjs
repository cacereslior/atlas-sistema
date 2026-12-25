// Lo que Lior puede ver dentro de ATLAS: las imágenes de un chat y las páginas de su proyecto. Solo lee, y solo dentro de la carpeta de ese proyecto.
import fs from 'node:fs'; import crypto from 'node:crypto'; import path from 'node:path';
const IMAGEN = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', heic: 'image/heic', svg: 'image/svg+xml' };
const PIEZA = { ...IMAGEN, ico: 'image/x-icon', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', m4a: 'audio/mp4', mp4: 'video/mp4', webm: 'video/webm', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf' };
const MAX = 25e6, ext = (f) => path.extname(f).slice(1).toLowerCase(), real = (f) => fs.realpathSync.native(f), bajo = (f) => path.resolve(f).toLowerCase(), dentro = (a, b) => bajo(a).startsWith(bajo(b).replace(/\\$/, '') + '\\');
const NO = 'Ese archivo no está en la carpeta de este proyecto.';
export const esImagen = (f) => ext(f) in IMAGEN, esPagina = (f) => /^html?$/.test(ext(f));

// Una ruta escrita por Claude, sea C:/…, /c/… o relativa a la carpeta del chat
export function deTexto(ruta, base) { let r = String(ruta ?? '').trim().replace(/^file:\/\/\//i, '').replace(/^\/([a-z])\//i, '$1:/'); if (/%[0-9a-f]{2}/i.test(r) && !fs.existsSync(path.resolve(base, r))) try { r = decodeURIComponent(r); } catch {} return path.resolve(base, r); }
// Abre el archivo que hay de verdad detrás de esa ruta. No sirve lo que sale de la carpeta con «..», accesos directos, enlaces o uniones, ni lo oculto
export function archivo(f, raiz, tipos, max = MAX) {
  if (/[\x00-\x1f]/.test(f) || /:/.test(f.slice(2)) || /^\\\\/.test(f) || !dentro(f, raiz)) throw Error(NO);
  let r, R; try { r = real(f); R = real(raiz); } catch { throw Error('Ese archivo ya no está ahí.'); }
  if (!dentro(r, R) || path.relative(R, r).split(path.sep).some((x) => /^\.|[. ]$/.test(x))) throw Error(NO);
  if (!(ext(r) in tipos)) throw Error('Ese tipo de archivo no se abre aquí.');
  const fd = fs.openSync(r, 'r'); try { const s = fs.fstatSync(fd); if (!s.isFile() || s.nlink > 1) throw Error(NO); if (s.size > max) throw Error('Es demasiado grande para abrirlo aquí.'); return { ruta: r, tipo: tipos[ext(r)], datos: fs.readFileSync(fd) }; } finally { fs.closeSync(fd); }
}
// La carpeta que le toca a un archivo de este chat: la del proyecto o, en un chat suelto, la suya dentro de Proyectos. Nunca la de otro proyecto
export function carpetaDe(f, { proyecto, proyectos, raiz }) {
  const suya = proyecto?.carpeta, P = path.join(raiz, 'Proyectos'), una = suya || (dentro(f, P) && path.relative(P, path.resolve(f)).includes(path.sep) ? path.join(P, path.relative(P, path.resolve(f)).split(path.sep)[0]) : null);
  if (!una || proyectos.some((p) => p !== proyecto && p.carpeta && dentro(f, p.carpeta) && !(suya && (dentro(suya, p.carpeta) || bajo(suya) === bajo(p.carpeta))))) throw Error(NO); return una;
}
export const imagen = (f, raiz) => archivo(f, raiz, IMAGEN);

// Una página se entrega entera en una sola respuesta, con sus piezas dentro: así no tiene que pedir nada, ni a internet ni a ATLAS.
// localStorage sí guarda: lo que la página escribe (un récord, una partida) se lo da a ATLAS por mensaje, y al abrirla otra vez vuelve solo a ella.
export const TOPE = 65536;
const ANTES = (datos) => `<script>(()=>{const D=${JSON.stringify(datos || {}).replace(/</g, '\\u003c')},P=window.parent;for(const n of['localStorage','sessionStorage'])try{window[n].length}catch{const L=n[0]==='l',m=new Map(L?Object.entries(D):[]);let ca={},t=0;const av=(k,v)=>{if(!L)return;ca[k]=v;t||=setTimeout(()=>{t=0;const c=ca;ca={};P.postMessage({atlasGuarda:c},'*')},40)},cabe=(k,v)=>{let s=k.length+v.length;for(const[a,b]of m)if(a!==k)s+=a.length+b.length;return s<=${TOPE / 2}},o={getItem:(k)=>m.has(k+'')?m.get(k+''):null,setItem:(k,v)=>{k+='';v+='';if(!cabe(k,v))throw new DOMException('No cabe más','QuotaExceededError');m.set(k,v);av(k,v)},removeItem:(k)=>{if(m.delete(k+''))av(k+'',null)},clear:()=>{for(const k of m.keys())av(k,null);m.clear()},key:(i)=>[...m.keys()][i]??null};const p=new Proxy(o,{get:(_,k)=>k==='length'?m.size:k in o?o[k]:typeof k==='string'&&m.has(k)?m.get(k):undefined,set:(_,k,v)=>{o.setItem(k,v);return true},deleteProperty:(_,k)=>{o.removeItem(k);return true},has:(_,k)=>k in o||m.has(k),ownKeys:()=>[...m.keys()],getOwnPropertyDescriptor:(_,k)=>m.has(k)?{value:m.get(k),enumerable:true,configurable:true,writable:true}:undefined});Object.defineProperty(window,n,{value:p})}for(const n of['RTCPeerConnection','webkitRTCPeerConnection','RTCDataChannel','WebTransport'])try{Object.defineProperty(window,n,{value:undefined})}catch{}})()</script>`;
export function pagina(f, raiz, datos) {
  let piezas = 0; const base = archivo(f, raiz, { html: 1, htm: 1 }, 10e6); let total = base.datos.length; const faltan = new Set();
  const trae = (u, de) => { // null si no es una pieza de esta carpeta
    u = String(u).trim().replace(/&amp;/g, '&'); if (!u || /^([a-z][\w+.-]*:|\/\/|#)/i.test(u)) return null; let r = u.replace(/[?#].*$/, ''); try { r = decodeURIComponent(r); } catch {}
    try { const x = archivo(/^[\\/]/.test(r) ? path.join(raiz, r) : path.resolve(path.dirname(de), r), raiz, PIEZA); total += x.datos.length; if (total > 40e6) throw Error('demasiado'); piezas++; return x; } catch { faltan.add(u.slice(0, 80)); return null; }
  };
  const uri = (x) => `data:${x.tipo};base64,${x.datos.toString('base64')}`, css = (t, de) => t.replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/gi, (todo, _, u) => { const x = trae(u, de); return x ? `url("${uri(x)}")` : todo; });
  const de = base.ruta, final = [], trozos = [], guarda = (t) => `\0${trozos.push(t) - 1}\0`; let t = base.datos.toString('utf8').replace(/^\uFEFF/, '').replace(/\0/g, '');
  t = t.replace(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi, (todo, a, dentroDe) => {
    const s = a.match(/\ssrc\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i); if (!s) return guarda(todo); const x = trae(s[2] ?? s[3] ?? s[4], de); if (!x) return guarda('');
    const resto = a.replace(s[0], ''), listo = `<script${resto}>${x.datos.toString('utf8').replace(/^\uFEFF/, '').replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--')}</script>`;
    if (/\sdefer\b/i.test(resto) && !/type\s*=\s*["']?module/i.test(resto)) { final.push(listo); return ''; } return guarda(listo);
  });
  t = t.replace(/<style\b([^>]*)>([\s\S]*?)<\/style\s*>/gi, (_, a, c) => guarda(`<style${a}>${css(c, de)}</style>`));
  t = t.replace(/<link\b[^>]*>/gi, (l) => { const u = l.match(/\shref\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i), x = /rel\s*=\s*["']?stylesheet/i.test(l) && u && trae(u[2] ?? u[3] ?? u[4], de); return x ? guarda(`<style>${css(x.datos.toString('utf8'), x.ruta).replace(/<\/style/gi, '')}</style>`) : ''; });
  t = t.replace(/(<(?:img|image|source|audio|video|input|use)\b[^>]*?\s(?:src|href|xlink:href|poster)\s*=\s*)("([^"]*)"|'([^']*)')/gi, (todo, a, _, d, s) => { const x = trae(d ?? s, de); return x ? guarda(`${a}"${uri(x)}"`) : todo; }).replace(/(\sstyle\s*=\s*)("([^"]*url\([^"]*)"|'([^']*url\([^']*)')/gi, (_, a, q, d, s) => a + (d != null ? `"${css(d, de).replace(/url\("([^"]*)"\)/g, "url('$1')")}"` : `'${css(s, de)}'`));
  const abre = (y) => { while (/\0\d+\0/.test(y)) y = y.replace(/\0(\d+)\0/g, (_, i) => trozos[i]); return y; }; t = abre(t);
  if (final.length) { const i = t.search(/<\/body\s*>(?![\s\S]*<\/body\s*>)/i), y = final.join('\n'); t = i < 0 ? t + y : t.slice(0, i) + y + t.slice(i); }
  const doc = t.match(/^\s*(<!--[\s\S]*?-->\s*)*<!doctype[^>]*>/i)?.[0] ?? '<!doctype html>'; t = doc + '<meta charset="utf-8">' + ANTES(datos) + (t.startsWith(doc) ? t.slice(doc.length) : t);
  return { html: t, faltan: [...faltan].slice(0, 5), piezas };
}
// Ni red, ni ventanas, ni formularios, ni origen propio: aunque la página quiera, no tiene con qué llegar a ATLAS
export const CABECERAS = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store, no-transform', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-dns-prefetch-control': 'off', 'cross-origin-opener-policy': 'same-origin',
  'content-security-policy': "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' data: blob:; style-src 'unsafe-inline' data:; img-src data: blob:; media-src data: blob:; font-src data:; worker-src blob: data:; connect-src data: blob:; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'self'; webrtc 'block'",
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), clipboard-read=(), clipboard-write=(), display-capture=(), publickey-credentials-get=(), publickey-credentials-create=(), payment=(), usb=(), serial=(), hid=(), bluetooth=(), midi=(), web-share=(), fullscreen=(), screen-wake-lock=()' };
// Lo que hay para ver en la carpeta de un proyecto: páginas e imágenes, las más nuevas primero
export function hay(raiz, max = 12) {
  const l = [], va = (d, n) => { let xs; try { xs = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const x of xs.slice(0, 400)) { const f = path.join(d, x.name); if (/^\.|^node_modules$/.test(x.name) || x.isSymbolicLink()) continue; if (x.isDirectory()) { if (n < 2) va(f, n + 1); } else if (esPagina(f) || esImagen(f)) try { l.push({ ruta: f, nombre: path.relative(raiz, f).replace(/\\/g, '/'), pagina: esPagina(f), hora: fs.statSync(f).mtimeMs }); } catch {} } };
  va(raiz, 0); const p = l.filter((x) => x.pagina).sort((a, b) => /(^|\/)index\.html?$/i.test(b.nombre) - /(^|\/)index\.html?$/i.test(a.nombre) || b.hora - a.hora), i = l.filter((x) => !x.pagina && !/(^|\/)(assets|img|imagenes|sprites|icons?)\//i.test(x.nombre)).sort((a, b) => b.hora - a.hora);
  return [...p.slice(0, 4), ...i.slice(0, max - 4)];
}

// ---------- lo que guarda cada página: un archivo por página, solo texto, y nunca se lo da a otra ----------
export class Guardados {
  constructor(datos) { this.dir = path.join(datos, 'paginas'); }
  de(f) { return path.join(this.dir, crypto.createHash('sha256').update(path.resolve(f).toLowerCase()).digest('hex').slice(0, 32) + '.json'); }
  lee(f) { try { const x = JSON.parse(fs.readFileSync(this.de(f), 'utf8')).datos; return Object.fromEntries(Object.entries(x).filter(([, v]) => typeof v === 'string')); } catch { return {}; } }
  une(f, cambios) {
    if (!cambios || typeof cambios !== 'object' || Array.isArray(cambios)) throw Error('datos'); const m = new Map(Object.entries(this.lee(f)));
    for (const [k, v] of Object.entries(cambios).slice(0, 500)) if (v === null) m.delete(k); else if (typeof v === 'string') m.set(k, v); else throw Error('datos');
    const s = JSON.stringify({ archivo: path.basename(f), datos: Object.fromEntries(m) }); if ([...m].reduce((a, [k, v]) => a + k.length + v.length, 0) > TOPE / 2 || Buffer.byteLength(s) > TOPE * 3) throw Error('Esta página quiere guardar demasiado.');
    fs.mkdirSync(this.dir, { recursive: true }); const g = this.de(f); fs.writeFileSync(g + '.tmp', s); fs.renameSync(g + '.tmp', g); return true;
  }
}
