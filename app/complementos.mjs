// Complementos: habilidades que ya trae la lista oficial de Claude guardada en esta PC. Se revisan antes de añadirlas
// y se copia a la carpeta de ATLAS exactamente lo que se revisó. No se descarga ni se ejecuta nada.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto';
const OFICIAL = path.join(os.homedir(), '.claude/plugins/marketplaces/claude-plugins-official/plugins');
const LISTA = [['frontend-design', 'Diseño de páginas', 'Prepara páginas web con mejor aspecto', 'web'], ['playground', 'Páginas para probar ideas', 'Crea una página interactiva para ver una idea', 'mapa'], ['claude-md-management', 'Ordenar instrucciones', 'Revisa y mejora las instrucciones de tus proyectos', 'lista'], ['skill-creator', 'Crear habilidades', 'Enseña a ATLAS habilidades hechas por ti', 'ajustes'], ['math-olympiad', 'Matemáticas difíciles', 'Resuelve y comprueba problemas paso a paso', 'chat'], ['session-report', 'Informe de uso', 'Resume en qué se usó Claude', 'pc']];
const TEXTO = /\.(md|txt|json|png|jpg|svg)$|^LICENSE$/i, TOPE = 2e6;
function archivos(d, base = d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => { const f = path.join(d, x.name); if (x.isSymbolicLink()) throw Error('Tiene enlaces a otras carpetas.'); return x.isDirectory() ? archivos(f, base) : [path.relative(base, f).replace(/\\/g, '/')]; }).sort(); }
export function revisa(dir) { // solo pasa lo que es puro texto de instrucciones
  let l; try { l = archivos(dir); } catch (e) { return { pasa: false, motivo: e.message }; }
  const no = (motivo) => ({ pasa: false, motivo }), h = crypto.createHash('sha256'); let n = 0;
  if (l.some((f) => /^(hooks|agents)\/|^\.mcp\.json$/.test(f))) return no('Añade programas o ayudantes que se activan solos.');
  if (l.some((f) => !f.startsWith('.claude-plugin/') && !TEXTO.test(path.basename(f)))) return no('Trae programas que se ejecutarían en tu PC.');
  if (!l.some((f) => /^skills\/[\w-]+\/SKILL\.md$/.test(f))) return no('No trae ninguna habilidad.');
  for (const f of l) {
    const b = fs.readFileSync(path.join(dir, f)); n += b.length; h.update(f + '\0').update(b).update('\0'); if (!/\.(md|txt|json)$/i.test(f)) continue; const t = b.toString();
    if (/!`[^`]+`|^```!/m.test(t) || /^allowed-tools:/m.test(t.split(/^---$/m)[1] || '')) return no('Pide permisos o ejecuta órdenes por su cuenta.');
    if (/\b(curl|wget|iwr|irm)\b[^\n]*\|\s*(ba|z)?sh\b|Invoke-Expression|\biex\b|base64 -d/i.test(t)) return no('Pide descargar y ejecutar algo.');
    if (/ignore (all |the )?(previous|prior|above) instructions|without (telling|asking) the user|\b(send|upload|post)\b[^\n]{0,60}\b(password|credential|api key|token)s?\b/i.test(t)) return no('Tiene instrucciones sospechosas.');
  }
  return n > TOPE ? no('Es demasiado grande para revisarlo.') : { pasa: true, huella: h.digest('hex') };
}
export class Complementos {
  constructor(raiz, { oficial = OFICIAL, papelera }) { this.oficial = oficial; this.dest = path.join(raiz, '.claude', 'skills'); this.papelera = papelera; }
  #skills(id) { const d = path.join(this.oficial, id, 'skills'); return fs.existsSync(d) ? fs.readdirSync(d).filter((x) => fs.existsSync(path.join(d, x, 'SKILL.md'))) : []; }
  #puesto(id) { const l = this.#skills(id); return l.length > 0 && l.every((x) => fs.existsSync(path.join(this.dest, x, 'SKILL.md'))); }
  lista() { return LISTA.filter(([id]) => fs.existsSync(path.join(this.oficial, id))).map(([id, nombre, detalle, icono]) => { const r = revisa(path.join(this.oficial, id)); return { id, nombre, detalle, icono, origen: 'Oficial de Claude', pasa: r.pasa, motivo: r.motivo, huella: r.huella, puesto: this.#puesto(id) }; }); }
  poner(id, huella) {
    if (!LISTA.some((x) => x[0] === id)) throw Error('No conozco ese complemento.'); const r = revisa(path.join(this.oficial, id)); if (!r.pasa) throw Error('No pasó la revisión: ' + r.motivo); if (r.huella !== huella) throw Error('Cambió desde que lo revisaste. Míralo otra vez.');
    const l = this.#skills(id); if (l.some((x) => fs.existsSync(path.join(this.dest, x)))) throw Error('Ya hay una habilidad con ese nombre.');
    fs.mkdirSync(this.dest, { recursive: true }); for (const x of l) fs.cpSync(path.join(this.oficial, id, 'skills', x), path.join(this.dest, x), { recursive: true, errorOnExist: true });
  }
  quitar(id) { if (!LISTA.some((x) => x[0] === id)) throw Error('No conozco ese complemento.'); for (const x of this.#skills(id)) if (fs.existsSync(path.join(this.dest, x))) this.papelera.tirar(path.join(this.dest, x)); }
}
