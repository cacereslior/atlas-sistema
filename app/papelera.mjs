// Papelera de ATLAS: lo borrado se mueve aquí y se puede recuperar durante 30 días.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const DIA = 864e5, DIAS = 30;
export class Papelera {
  constructor(raiz) { this.d = path.join(raiz, 'Papelera'); this.f = path.join(this.d, 'indice.json'); }
  todo() { try { return JSON.parse(fs.readFileSync(this.f, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return []; throw e; } }
  #guarda(l) { fs.mkdirSync(this.d, { recursive: true }); fs.writeFileSync(this.f + '.tmp', JSON.stringify(l, null, 1)); fs.renameSync(this.f + '.tmp', this.f); }
  tirar(ruta) { // primero se anota y después se mueve: un corte a la mitad no pierde la pista
    const id = crypto.randomUUID().slice(0, 8), x = { id, ruta: path.resolve(ruta), nombre: path.basename(ruta), hora: new Date().toISOString() }, dest = path.join(this.d, id, x.nombre), l = this.todo();
    fs.mkdirSync(path.dirname(dest), { recursive: true }); this.#guarda([...l, x]);
    try { fs.renameSync(x.ruta, dest); } catch (e) { this.#guarda(l); fs.rmdirSync(path.dirname(dest)); throw e; } return x;
  }
  recuperar(id) {
    const l = this.todo(), x = l.find((y) => y.id === id), de = x && path.join(this.d, x.id, x.nombre); if (!x || !fs.existsSync(de)) throw Error('Ya no está en la papelera.');
    if (fs.existsSync(x.ruta)) throw Error('Ya hay otro archivo con ese nombre en su sitio. Muévelo primero.');
    fs.mkdirSync(path.dirname(x.ruta), { recursive: true }); fs.renameSync(de, x.ruta); fs.rmdirSync(path.dirname(de)); this.#guarda(l.filter((y) => y !== x)); return x;
  }
  lista() { return this.todo().filter((x) => fs.existsSync(path.join(this.d, x.id, x.nombre))).reverse(); }
  limpiar(ahora = Date.now()) { const l = this.todo(), viejos = l.filter((x) => ahora - Date.parse(x.hora) > DIAS * DIA); for (const x of viejos) if (/^[0-9a-f]{8}$/.test(x.id)) fs.rmSync(path.join(this.d, x.id), { recursive: true, force: true }); if (viejos.length) this.#guarda(l.filter((x) => !viejos.includes(x))); return viejos.length; }
}
