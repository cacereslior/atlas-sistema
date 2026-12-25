// La Agenda de Lior: sus tareas de Aula+, Classroom y las que él dicta, ordenadas por urgencia, con aviso al teléfono antes de que venzan. Y su ficha de datos para formularios.
// Todo se queda en esta PC: ni la agenda ni la ficha van al Cerebro, a Git ni a los registros.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const H = 3600e3, limpio = (t, n) => String(t ?? '').replace(/[\x00-\x1f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n), llano = (t) => limpio(t, 200).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const FUENTES = ['Aula+', 'Classroom', 'Lior'];
// «2027-02-05» vale hasta el final de ese día, en la hora de esta PC
export const vence = (f) => { const t = limpio(f, 40); if (!t) return null; const d = /^\d{4}-\d\d-\d\d$/.test(t) ? new Date(`${t}T23:59:00`) : /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(t) ? new Date(t) : null; if (!d || Number.isNaN(+d)) throw Error(`No entiendo la fecha «${t}». Escríbela como 2027-02-05 o 2027-02-05T18:00.`); return d.toISOString(); };
const clave = (x) => crypto.createHash('sha256').update([x.fuente, llano(x.materia), llano(x.titulo)].join('|')).digest('hex').slice(0, 12);
export const FICHA = [['nombre', 'Nombre completo'], ['nacimiento', 'Fecha de nacimiento'], ['telefono', 'Teléfono'], ['correo', 'Correo para formularios'], ['direccion', 'Dirección'], ['ciudad', 'Ciudad y provincia'], ['colegio', 'Colegio'], ['curso', 'Curso y paralelo'], ['representante', 'Nombre de tu representante'], ['telrep', 'Teléfono de tu representante'], ['talla', 'Tallas de ropa y zapatos'], ['otros', 'Otra cosa que siempre te piden']];
const SECRETO = /\b(?:\d[ -]?){13,19}\b|\b(?:contrase\S*|password|clave|pin|cvv|cvc)\b/i;
export class Agenda {
  constructor(datos, ahora = Date.now) { this.f = path.join(datos, 'agenda.json'); this.ff = path.join(datos, 'ficha.json'); this.ahora = ahora; this.d = { l: [], visto: {} }; try { this.d = { ...this.d, ...JSON.parse(fs.readFileSync(this.f, 'utf8')) }; } catch {} this.v = 1; }
  guarda() { this.v++; fs.writeFileSync(this.f + '.tmp', JSON.stringify(this.d)); fs.renameSync(this.f + '.tmp', this.f); }
  // lo que Claude leyó de una página. De cada fuente leída queda lo que está ahora; lo que Lior marcó como hecho se respeta
  pon({ fuente, completa, tareas }) {
    if (!FUENTES.includes(fuente)) throw Error(`La fuente es una de estas: ${FUENTES.join(', ')}.`); if (!Array.isArray(tareas) || tareas.length > 200) throw Error('Falta la lista de tareas.'); const nuevas = tareas.map((t) => { const x = { fuente, titulo: limpio(t.titulo, 160), materia: limpio(t.materia, 60), tipo: ['tarea', 'examen', 'evento'].includes(t.tipo) ? t.tipo : 'tarea', vence: vence(t.vence), entregada: t.entregada === true, nota: limpio(t.nota, 12) || null, detalle: limpio(t.detalle, 400), enlace: /^https:\/\/[^\s"'<>]{4,300}$/.test(t.enlace || '') ? t.enlace : null }; if (!x.titulo) throw Error('Hay una tarea sin título.'); return { id: clave(x), ...x }; });
    const antes = new Map(this.d.l.map((x) => [x.id, x])), ids = new Set(nuevas.map((x) => x.id)); let n = 0; for (const x of nuevas) { const a = antes.get(x.id); if (!a) n++; antes.set(x.id, { ...x, hecha: a?.hecha || false, avisos: a?.vence === x.vence ? a.avisos || [] : [], desde: a?.desde || new Date(this.ahora()).toISOString() }); }
    if (completa === true && fuente !== 'Lior') for (const [id, x] of antes) if (x.fuente === fuente && !ids.has(id)) antes.delete(id);
    this.d.l = [...antes.values()]; if (completa === true) this.d.visto[fuente] = new Date(this.ahora()).toISOString(); this.guarda(); return { n, total: nuevas.length, porHacer: this.pendientes().length };
  }
  pendientes() { return this.d.l.filter((x) => !x.hecha && !x.entregada).sort((a, b) => (a.vence || '9') < (b.vence || '9') ? -1 : 1); }
  ver() { return { l: this.d.l.map(({ avisos, ...x }) => x).sort((a, b) => (a.vence || '9') < (b.vence || '9') ? -1 : 1), visto: this.d.visto, v: this.v }; }
  marca(id, hecha) { const x = this.d.l.find((y) => y.id === id); if (!x) throw Error('Esa tarea ya no está.'); x.hecha = !!hecha; this.guarda(); return { ok: true }; }
  quita(id) { const x = this.d.l.find((y) => y.id === id); if (x?.fuente !== 'Lior') throw Error('Solo se quitan las que anotaste tú.'); this.d.l = this.d.l.filter((y) => y !== x); this.guarda(); return { ok: true }; }
  // un aviso el día antes y otro tres horas antes, una sola vez cada uno y nunca de noche
  toca() { const t = this.ahora(), h = new Date(t).getHours(); if (h < 7 || h >= 22) return []; const s = []; for (const x of this.pendientes()) { if (!x.vence) continue; const f = Date.parse(x.vence) - t, c = f <= 0 ? null : f <= 3 * H ? '3h' : f <= 30 * H ? '1d' : null; if (!c || x.avisos?.includes(c)) continue; x.avisos = [...(x.avisos || []), c, ...(c === '3h' ? ['1d'] : [])]; s.push({ titulo: x.titulo, vence: x.vence, c }); } if (s.length) this.guarda(); return s; }
  // la ficha la llena Lior. Nada de contraseñas, tarjetas ni cédula
  ficha() { let v = {}; try { v = JSON.parse(fs.readFileSync(this.ff, 'utf8')); } catch {} return { campos: FICHA.map(([id, n]) => ({ id, n, v: v[id] || '' })) }; }
  ponFicha(x) { const v = {}; for (const [id, n] of FICHA) { const t = limpio(x?.[id], 200); if (SECRETO.test(t)) throw Error(`En «${n}» parece haber una clave o una tarjeta. Eso no se guarda aquí.`); if (t) v[id] = t; } fs.writeFileSync(this.ff + '.tmp', JSON.stringify(v)); fs.renameSync(this.ff + '.tmp', this.ff); return { ok: true, llenos: Object.keys(v).length }; }
}
