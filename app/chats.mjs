// Chats y proyectos. Cada chat tiene su historial, su conversación de Claude y sus permisos; el General es el chat de siempre, en su mismo archivo.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto'; import { Historial } from './estado.mjs'; import { rutaReal } from './delicado.mjs';
const COLORES = 6, DIA = 864e5, DIAS = 30, ID = /^[0-9a-f-]{36}$/, bajo = (p) => path.resolve(p).toLowerCase(), dentro = (a, b) => a === b || a.startsWith(b.endsWith(path.sep) ? b : b + path.sep);
const corto = (t, n) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
export class Chats {
  constructor(datos, raiz, vedadas = [], porTema = false) {
    this.notas = path.join(raiz, 'Cerebro', '02-Proyectos');
    this.datos = datos; this.raiz = raiz; this.f = path.join(datos, 'chats.json'); this.vedadas = [datos, path.join(os.homedir(), '.claude'), path.join(os.homedir(), 'AppData'), process.env.SystemRoot || 'C:/Windows', process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.ProgramData, ...vedadas].filter(Boolean).map((x) => bajo(rutaReal(path.resolve(x))));
    try { this.d = JSON.parse(fs.readFileSync(this.f, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; this.d = { proyectos: [], chats: [] }; }
    if (porTema) this.#mudaGeneral(); this.abiertos = new Map(); this.general = this.#abre({ id: 'general', titulo: 'General' }, datos); for (const c of this.d.chats) if (!c.borrado) this.#abre(c);
  }
  // Cada tema tiene su chat. Lo que se habló en el General pasa entero a un chat normal, y el General queda como la hoja en blanco de «Chat nuevo»
  #mudaGeneral() {
    const f = path.join(this.datos, 'eventos.jsonl'); let l; try { l = fs.readFileSync(f, 'utf8'); } catch { return; } const m = l.split('\n').filter((x) => x.includes('"tipo":"mensaje"')); if (!m.length) return;
    const c = { id: crypto.randomUUID(), titulo: 'General (anterior)', proyecto: null, fijado: false, creado: JSON.parse(m[0]).hora }, d = this.#carpetaDe(c); fs.mkdirSync(d, { recursive: true }); fs.copyFileSync(f, path.join(d, 'eventos.jsonl'));
    const b = path.join(this.datos, 'biblioteca.json'); let y; try { y = JSON.parse(fs.readFileSync(b, 'utf8')); } catch {} if (y?.piezas?.some((x) => x.chat === 'general')) { for (const x of y.piezas) if (x.chat === 'general') x.chat = c.id; fs.writeFileSync(b + '.tmp', JSON.stringify(y)); fs.renameSync(b + '.tmp', b); }
    this.d.chats.push(c); this.guarda(); fs.renameSync(f, path.join(this.datos, `eventos-general-${Date.now()}.jsonl`)); // la copia original se queda por si hace falta volver
  }
  #carpetaDe(c) { return path.join(this.datos, 'chats', c.id); }
  #abre(info, dir = this.#carpetaDe(info)) {
    const h = new Historial(dir), yo = this; h.id = info.id; h.info = info;
    Object.defineProperty(h, 'proyecto', { get: () => yo.d.proyectos.find((p) => p.id === info.proyecto) || null });
    Object.defineProperty(h, 'raiz', { get: () => h.proyecto?.carpeta || yo.raiz });
    this.abiertos.set(info.id, h); return h;
  }
  guarda() { fs.writeFileSync(this.f + '.tmp', JSON.stringify(this.d, null, 1)); fs.renameSync(this.f + '.tmp', this.f); }
  todos() { return [...this.abiertos.values()]; }
  dame(id) { const h = this.abiertos.get(id ?? 'general'); if (!h) throw Error('Ese chat ya no existe.'); return h; }
  color() { const usados = this.d.proyectos.filter((p) => !p.borrado).map((p) => p.color); return [...Array(COLORES).keys()].sort((a, b) => usados.filter((x) => x === a).length - usados.filter((x) => x === b).length || a - b)[0]; }
  // la nota del proyecto en el Cerebro. Al borrar el proyecto pasa a Archivados y al recuperarlo vuelve
  nota(p) { return path.join(this.notas, p.nota); }
  #nombreNota(n) { const b = n.replace(/[<>:"/\\|?*#^[\]\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').replace(/[. ]+$/, '').trim() || 'Proyecto'; let x = b + '.md'; for (let i = 2; fs.existsSync(path.join(this.notas, x)) || fs.existsSync(path.join(this.notas, 'Archivados', x)) || this.d.proyectos.some((p) => p.nota?.toLowerCase() === x.toLowerCase()); i++) x = `${b} ${i}.md`; return x; }
  #mueveNota(p, archivar) { const a = this.nota(p), b = path.join(this.notas, 'Archivados', p.nota), [de, aa] = archivar ? [a, b] : [b, a]; if (!fs.existsSync(de) || fs.existsSync(aa)) return; fs.mkdirSync(path.dirname(aa), { recursive: true }); fs.renameSync(de, aa); }
  // archivos de contexto: copias que guarda ATLAS; las de Lior no se tocan
  dirArchivos(id) { return path.join(this.datos, 'proyectos', id); }
  archivos(id) { try { return fs.readdirSync(this.dirArchivos(id)).sort(); } catch { return []; } }
  ponerArchivo(id, ruta, nombre) { this.proyecto(id); if (this.archivos(id).length >= 30) throw Error('Este proyecto ya tiene 30 archivos. Quita alguno primero.'); const { name, ext } = path.parse(nombre), d = this.dirArchivos(id); let n = nombre; for (let i = 2; fs.existsSync(path.join(d, n)); i++) n = `${name} (${i})${ext}`; fs.mkdirSync(d, { recursive: true }); fs.copyFileSync(ruta, path.join(d, n)); return n; }
  quitarArchivo(id, nombre) { this.proyecto(id); if (!this.archivos(id).includes(nombre)) throw Error('Ese archivo ya no está.'); return path.join(this.dirArchivos(id), nombre); }
  // la fila: primero lo que Lior ordenó a mano; después, por hora de llegada
  fila() { const o = this.d.fila || [], i = (h) => (o.includes(h.id) ? o.indexOf(h.id) : 1e6); return this.todos().filter((h) => h.esperaTurno()).sort((a, b) => i(a) - i(b) || (a.esperaTurno() < b.esperaTurno() ? -1 : 1)); }
  ordenar(ids) { this.d.fila = ids.filter((x) => this.abiertos.has(x)); this.guarda(); }
  salioDeFila(id) { if (this.d.fila?.includes(id)) this.ordenar(this.d.fila.filter((x) => x !== id)); }
  proyecto(id) { const p = this.d.proyectos.find((x) => x.id === id && !x.borrado); if (!p) throw Error('Ese proyecto ya no existe.'); return p; }
  delProyecto(id) { return this.todos().filter((h) => h.info.proyecto === id); }
  // Una carpeta de Lior sirve si es suya y concreta: no todo el disco, ni Windows, ni nada del propio ATLAS
  carpeta(ruta) {
    if (ruta == null || ruta === '') return null; const f = path.resolve(String(ruta)); if (!path.isAbsolute(String(ruta)) || !fs.existsSync(f) || !fs.statSync(f).isDirectory()) throw Error('No encuentro esa carpeta.');
    const r = rutaReal(f), b = bajo(r); if (/^\\\\/.test(r)) throw Error('Usa una carpeta de esta PC, no de la red.');
    if (path.parse(r).root.toLowerCase() === b || dentro(bajo(os.homedir()), b) || dentro(bajo(this.raiz), b)) throw Error('Esa carpeta es demasiado grande. Elige una concreta, solo para este proyecto.');
    if (this.vedadas.some((v) => dentro(b, v) || dentro(v, b))) throw Error('Esa carpeta es de Windows o del propio ATLAS. Elige otra.'); return r;
  }
  crearProyecto({ nombre, instrucciones, carpeta }) { nombre = corto(nombre, 60); if (!nombre) throw Error('Ponle un nombre al proyecto.'); const p = { id: crypto.randomUUID(), color: this.color(), nota: this.#nombreNota(nombre), nombre, instrucciones: String(instrucciones ?? '').trim().slice(0, 8000), carpeta: this.carpeta(carpeta), fijado: false, creado: new Date().toISOString() }; this.d.proyectos.push(p); this.guarda(); return p; }
  cambiarProyecto(id, x) {
    const p = this.proyecto(id), n = {}; if ('nombre' in x) { n.nombre = corto(x.nombre, 60); if (!n.nombre) throw Error('Ponle un nombre al proyecto.'); } if ('instrucciones' in x) n.instrucciones = String(x.instrucciones ?? '').trim().slice(0, 8000); if ('fijado' in x) n.fijado = !!x.fijado; if ('archivado' in x) n.archivado = !!x.archivado; if (Number.isInteger(x.color) && x.color >= 0 && x.color < COLORES) n.color = x.color;
    if ('carpeta' in x) { n.carpeta = this.carpeta(x.carpeta); if (n.carpeta !== p.carpeta && this.delProyecto(id).some((h) => h.trabajo)) throw Error('Este proyecto tiene un trabajo sin terminar. Cambia la carpeta cuando acabe.'); } Object.assign(p, n); this.guarda(); return p;
  }
  crearChat({ proyecto = null, titulo } = {}) { if (proyecto) this.proyecto(proyecto); const c = { id: crypto.randomUUID(), titulo: corto(titulo, 80) || null, proyecto: proyecto || null, fijado: false, creado: new Date().toISOString() }; const h = this.#abre(c); this.d.chats.push(c); this.guarda(); return h; }
  cambiarChat(id, x) {
    const h = this.dame(id), c = h.info; if (id === 'general') throw Error('El chat General no se cambia.'); const n = {};
    if ('titulo' in x) { n.titulo = corto(x.titulo, 80); if (!n.titulo) throw Error('Ponle un nombre al chat.'); } if ('fijado' in x) n.fijado = !!x.fijado; if ('archivado' in x) n.archivado = !!x.archivado;
    if ('proyecto' in x) { n.proyecto = x.proyecto ? this.proyecto(x.proyecto).id : null; if (n.proyecto !== c.proyecto && h.trabajo) throw Error('Este chat tiene un trabajo sin terminar. Muévelo cuando acabe.'); } Object.assign(c, n); this.guarda(); return h;
  }
  borrarChat(id) { // se guarda 30 días. La carpeta de la PC no se toca nunca
    if (id === 'general') throw Error('El chat General no se borra.'); const h = this.dame(id); if (h.trabajo) throw Error('Este chat tiene un trabajo sin terminar. Detenlo o espera a que acabe.'); h.info.borrado = new Date().toISOString(); this.guarda(); this.#cierra(h); return h;
  }
  borrarProyecto(id) { const p = this.proyecto(id), l = this.delProyecto(id); if (l.some((h) => h.trabajo)) throw Error('Este proyecto tiene un trabajo sin terminar. Detenlo o espera a que acabe.'); p.borrado = new Date().toISOString(); for (const h of l) h.info.borrado = p.borrado; this.guarda(); this.#mueveNota(p, true); for (const h of l) this.#cierra(h); return l; }
  #cierra(h) { this.abiertos.delete(h.id); fs.closeSync(h.fd); }
  borrados() { return [...this.d.proyectos.filter((p) => p.borrado).map((p) => ({ tipo: 'proyecto', id: p.id, nombre: p.nombre, hora: p.borrado })), ...this.d.chats.filter((c) => c.borrado && !this.d.proyectos.some((p) => p.id === c.proyecto && p.borrado === c.borrado)).map((c) => ({ tipo: 'chat', id: c.id, nombre: c.titulo || 'Chat nuevo', hora: c.borrado }))].sort((a, b) => (a.hora < b.hora ? 1 : -1)); }
  recuperar(id) { // un proyecto vuelve con los chats que se fueron con él
    const p = this.d.proyectos.find((x) => x.id === id && x.borrado), l = p ? this.d.chats.filter((c) => c.proyecto === id && c.borrado === p.borrado) : this.d.chats.filter((c) => c.id === id && c.borrado); if (!p && !l.length) throw Error('Ya no se puede recuperar.');
    if (p) { delete p.borrado; this.#mueveNota(p, false); } const hs = l.map((c) => { delete c.borrado; if (c.proyecto && this.d.proyectos.find((x) => x.id === c.proyecto)?.borrado !== undefined) c.proyecto = null; return this.#abre(c); }); this.guarda(); return hs;
  }
  limpiar(ahora = Date.now(), todo = false) { const viejo = (x) => x.borrado && (todo || ahora - Date.parse(x.borrado) > DIAS * DIA), l = this.d.chats.filter(viejo); if (!l.length && !this.d.proyectos.some(viejo)) return 0; for (const c of l) if (ID.test(c.id)) fs.rmSync(this.#carpetaDe(c), { recursive: true, force: true }); for (const p of this.d.proyectos.filter(viejo)) if (ID.test(p.id)) fs.rmSync(this.dirArchivos(p.id), { recursive: true, force: true }); this.d.chats = this.d.chats.filter((c) => !viejo(c)); this.d.proyectos = this.d.proyectos.filter((p) => !viejo(p)); this.guarda(); return l.length; }
}
