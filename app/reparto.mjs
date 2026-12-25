// Cuántos trabajos caben a la vez y quién tiene cada carpeta. Nunca frena el único trabajo que hay: siempre cabe uno.
import os from 'node:os'; import path from 'node:path'; import { rutaReal } from './delicado.mjs';
const MB = 1048576, llave = (f) => rutaReal(path.resolve(f)).toLowerCase().replace(/\\/g, '/').replace(/\/$/, ''), toca = (a, b) => a === b || a.startsWith(b + '/') || b.startsWith(a + '/');
export class Reparto {
  // cada: lo que ocupa un Claude trabajando. reserva: lo que siempre se deja libre para Lior y Windows. Medido en su PC de 8 GB el 24-dic: unos 200 MB cada uno, más lo que abra
  constructor({ maximo = 4, cada = 250, reserva = 600, raiz, libre } = {}) { Object.assign(this, { maximo, cada, reserva, raiz: raiz && llave(raiz), libre: libre ? () => libre : () => os.freemem() / MB }); }
  // nuevos: los que acaban de empezar y todavía no ocuparon su memoria
  tope({ activos = 0, nuevos = 0, revisando = 0, cuota = null } = {}) {
    let n = this.maximo, por = 'maximo'; const baja = (x, q) => { if (x < n) { n = x; por = q; } };
    for (const v of cuota?.ventanas || []) if (v.reinicio > Date.now()) { if (v.pct >= .85) baja(1, 'cuota'); else if (v.pct >= .7) baja(2, 'cuota'); }
    baja(activos + Math.floor((this.libre() - this.reserva - nuevos * this.cada) / this.cada), 'memoria'); if (revisando) baja(this.maximo - revisando, 'maximo');
    return { n: Math.max(1, n), por };
  }
  mismaCarpeta(a, b) { const x = a.proyecto?.carpeta, y = b.proyecto?.carpeta; return !!x && !!y && toca(llave(x), llave(y)); }
  // lo que se protege: en Proyectos, la carpeta entera del proyecto; en otro sitio, el archivo. El Cerebro es de todos y Claude Code ya rechaza una edición vieja
  clave(f) { const k = llave(f), r = this.raiz; if (!r) return k; if (k === r || k === r + '/proyectos' || r.startsWith(k + '/') || k.startsWith(r + '/cerebro') || k.startsWith(r + '/herramientas')) return null; const p = r + '/proyectos/'; return k.startsWith(p) ? p + k.slice(p.length).split('/')[0] : k; }
  dueno(clave, h, activos) { return activos.find((o) => o !== h && [...(o.mios || [])].some((k) => toca(k, clave))); }
  ocupada(clave, h, activos) { return !!clave && !!this.dueno(clave, h, activos); }
  tomarUno(clave, h, activos) { const o = this.dueno(clave, h, activos); if (o) return { de: o, clave }; (h.mios ??= new Set()).add(clave); return null; }
  // antes de cambiar algo: o es suyo desde ahora, o dice quién lo tiene
  tomar(archivos, h, activos) { const ks = [...new Set(archivos.map((f) => this.clave(f)).filter(Boolean))]; for (const k of ks) { const o = this.dueno(k, h, activos); if (o) return { de: o, clave: k }; } h.mios ??= new Set(); for (const k of ks) h.mios.add(k); return null; }
}
// archivos que nombra un comando, también los escritos desde la carpeta donde corre
export const nombrados = (cmd, cwd) => [...cmd.matchAll(/"([^"\n]+)"|'([^'\n]+)'|([^\s"';&|<>()]+)/g)].map((m) => m[1] || m[2] || m[3]).filter((x) => !/^-|:\/\/|[*?$`{}]/.test(x) && x.length < 260 && (/[\\/]/.test(x) || /^[\w ().-]+\.\w{1,5}$/.test(x))).map((x) => x.replace(/^\/([a-z])(?=\/|$)/i, '$1:')).filter((x) => !/^\/|^[a-z]:[\\/](Program Files|Windows)/i.test(x)).map((x) => path.resolve(cwd, x));
