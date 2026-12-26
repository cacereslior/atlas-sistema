// Un documento convertido en imágenes, una por hoja, para leerlo dentro de ATLAS en el iPhone. De uno en uno y guardado, así abrirlo otra vez es inmediato.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { execFile, spawnSync } from 'node:child_process';
export const DOC = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' };
export class Hojas {
  constructor(datos, guion, prueba) { this.d = path.join(datos, 'hojas'); this.guion = guion; this.prueba = prueba; this.cola = Promise.resolve(); }
  async de(f) {
    const s = fs.statSync(f), clave = crypto.createHash('sha1').update([f.toLowerCase(), s.size, s.mtimeMs].join('|')).digest('hex').slice(0, 20), dir = path.join(this.d, clave), ya = () => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'listo.json'), 'utf8')); } catch { return null; } };
    if (!ya()) { const mia = this.cola.then(() => ya() || this.haz(f, dir)); this.cola = mia.catch(() => {}); await mia; } this.limpia(clave); return { clave, ...ya() };
  }
  haz(f, dir) {
    fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); const [p, ...a] = this.prueba || ['powershell.exe', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', this.guion, '-Entrada', f, '-Salida', dir];
    return new Promise((si, no) => execFile(p, this.prueba ? [...a, f, dir] : a, { windowsHide: true, timeout: 90e3 }, (e, sale) => { const total = +(/TOTAL (\d+)/.exec(sale || '') || [])[1], n = fs.readdirSync(dir).filter((x) => /^\d+\.png$/.test(x)).length; for (const x of fs.readdirSync(dir)) if (/^(original|hojas)\./.test(x)) try { fs.rmSync(path.join(dir, x)); } catch {}
      try { if (e) spawnSync('taskkill', ['/PID', fs.readFileSync(path.join(dir, 'word.pid'), 'utf8'), '/T', '/F'], { windowsHide: true }); } catch {}
      if (e || !n) return no(Error('No pude mostrarlo aquí. Ábrelo desde tu PC.')); fs.writeFileSync(path.join(dir, 'listo.json'), JSON.stringify({ n, total })); si(); }));
  }
  hoja(clave, i) { if (!/^[0-9a-f]{20}$/.test(clave) || !Number.isInteger(i) || i < 1 || i > 40) throw Error('Esa hoja no existe.'); try { return fs.readFileSync(path.join(this.d, clave, i + '.png')); } catch { throw Error('Vuelve a abrir el documento.'); } }
  limpia(deja) { try { const l = fs.readdirSync(this.d).map((x) => ({ x, t: fs.statSync(path.join(this.d, x)).mtimeMs })).sort((a, b) => b.t - a.t).slice(30); for (const { x } of l) if (x !== deja) fs.rmSync(path.join(this.d, x), { recursive: true, force: true }); } catch {} }
}
