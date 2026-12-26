// Historial numerado. Cada cambio es una línea; el estado se reconstruye leyéndolas en orden.
import fs from 'node:fs'; import path from 'node:path';
export class Historial {
  constructor(dir) {
    fs.mkdirSync(dir, { recursive: true }); this.f = path.join(dir, 'eventos.jsonl'); this.ev = []; this.oyentes = new Set();
    this.mensajes = new Map(); this.permisos = new Map(); this.trabajo = null; this.sesion = null; this.pausa = null; this.usos = new Map(); this.envios = new Map(); this.negadas = new Map(); this.preg = null; this.rondas = 0; this.preguntado = new Set();
    let b = ''; try { b = fs.readFileSync(this.f, 'utf8'); } catch {}
    const bien = b.slice(0, b.lastIndexOf('\n') + 1); if (bien.length !== b.length) fs.truncateSync(this.f, Buffer.byteLength(bien)); // línea a medias por un corte de luz
    for (const l of bien.split('\n').filter(Boolean)) { const e = JSON.parse(l); this.ev.push(e); this.#aplicar(e); }
    for (const x of this.envios.values()) if (x.estado === 'saliendo') x.estado = 'duda'; // se cortó sin saber si salió
    this.fd = fs.openSync(this.f, 'a');
  }
  poner(tipo, d = {}, { firme = false } = {}) {
    const e = { n: (this.ev.at(-1)?.n ?? 0) + 1, hora: new Date().toISOString(), tipo, ...d };
    fs.writeSync(this.fd, JSON.stringify(e) + '\n'); if (firme) fs.fsyncSync(this.fd);
    this.ev.push(e); this.#aplicar(e); for (const f of this.oyentes) f(e); return e;
  }
  #aplicar(e) {
    const m = this.mensajes.get(e.id);
    if (e.tipo === 'mensaje') this.mensajes.set(e.id, { id: e.id, num: e.num, texto: e.texto, adjuntos: e.adjuntos, trabajo: e.trabajo, estado: 'recibido', respuesta: !!e.respuesta, decision: e.respuesta ? 'responder' : e.parar ? 'parar' : e.seguir ? 'seguir' : e.primero ? 'orden' : null, automatico: !!e.automatico, oculto: !!e.oculto, ...(e.voz && { voz: true, raton: e.raton }), n: e.n, hora: e.hora, espera: !!e.espera });
    else if (e.tipo === 'entregado' && m) m.estado = 'entregado';
    else if (e.tipo === 'quitado' && m) m.estado = 'quitado';
    else if (e.tipo === 'leido' && m) m.estado = 'leido';
    else if (e.tipo === 'devuelto' && m) m.estado = m.automatico ? 'descartado' : 'recibido'; // lo que escribió el programa no se repite
    else if (e.tipo === 'decision') { const x = [...this.mensajes.values()].find((y) => y.num === e.num); if (x) { x.decision = e.decision; x.pendiente = e.decision === 'despues'; } if (['sumar', 'cambiar'].includes(e.decision)) this.tocado = e.n; }
    else if (e.tipo === 'turno_de') { const x = [...this.mensajes.values()].find((y) => y.num === e.num); if (x) { x.pendiente = false; if (this.trabajo) x.trabajo = this.trabajo.id; } }
    else if (e.tipo === 'trabajo') { this.trabajo = { id: e.id, titulo: e.titulo, desde: e.hora }; this.cond = this.comp = this.plan = null; this.tocado = 0; this.retenido = false; this.preg = null; this.rondas = 0; }
    else if (e.tipo === 'preguntas') { this.preg = { id: e.id, lista: e.lista }; this.rondas = (this.rondas || 0) + 1; for (const p of e.lista) this.preguntado.add(p.p); }
    else if (e.tipo === 'respondidas') this.preg = null;
    else if (e.tipo === 'espera_si') this.retenido = { mensaje: e.mensaje };
    else if (e.tipo === 'aprobado') this.retenido = false;
    else if (e.tipo === 'plan') this.plan = e.lista.map((t) => ({ t, hecho: false })); else if (e.tipo === 'plan_paso') { if (this.plan?.[e.i]) this.plan[e.i].hecho = true; }
    else if (e.tipo === 'condiciones') { this.cond = e.lista; this.tocado = e.n; }
    else if (e.tipo === 'comprobacion') this.comp = { estado: e.estado, n: e.n, vueltas: (this.comp?.vueltas || 0) + (e.estado === 'mirando' ? 1 : 0) };
    else if (e.tipo === 'fin') { this.trabajo = null; this.retenido = false; this.preg = null; if (['aprobar', 'preguntas'].includes(this.pausa?.por)) this.pausa = null; for (const u of this.usos.values()) if (!u.fin) u.fin = true; }
    else if (e.tipo === 'sesion') { this.sesion = e.id; this.deSesion = e; }
    else if (e.tipo === 'pausa') this.pausa = { por: e.por, hasta: e.hasta, desde: e.hora, ...(e.de && { de: e.de, clave: e.clave, que: e.que }) };
    else if (e.tipo === 'sigue') this.pausa = null;
    else if (e.tipo === 'uso') { this.usos.set(e.id, { ...e }); if (e.cambia) this.tocado = e.n; }
    else if (e.tipo === 'uso_fin') { const u = this.usos.get(e.id); if (u) { u.fin = true; u.bien = e.bien; } const v = this.envios.get(e.id); if (v) v.estado = e.bien ? 'enviado' : e.duda ? 'duda' : 'fallo'; }
    else if (e.tipo === 'envio') this.envios.set(e.id, { a: e.a, asunto: e.asunto, trabajo: e.trabajo, estado: 'saliendo' });
    else if (e.tipo === 'permiso') this.permisos.set(e.id, { id: e.id, huella: e.huella, siempre: e.siempre, compra: e.compra, rasgos: e.rasgos, ...(e.aparte && { aparte: true, tool: e.tool, input: e.input }) });
    else if (e.tipo === 'permiso_fin') { const p = this.permisos.get(e.id), q = e.tool ? e : p; if (e.resultado === 'no' && q?.tool) this.negadas.set(e.id, { tool: q.tool, input: q.input, n: e.n, rasgos: q.rasgos || p?.rasgos }); this.permisos.delete(e.id); }
  }
  // un trabajo es grande si cambia varias cosas o da muchos pasos; con menos no hace falta comprobarlo
  grande() { const l = [...this.usos.values()].filter((u) => u.trabajo === this.trabajo?.id && u.bien !== false); return l.filter((u) => u.cambia).length >= 4 || l.length >= 12; }
  porComprobar() { return !!this.trabajo && (!!this.cond || this.grande()) && !(['bien', 'falta', 'sin'].includes(this.comp?.estado) && this.comp.n > this.tocado); }
  num() { return Math.max(0, ...[...this.mensajes.values()].map((m) => m.num)) + 1; }
  negados() { return [...this.negadas.values()]; } // lo que Lior no permitió en este chat
  despuesDe(n) { return [...this.mensajes.values()].filter((m) => m.n > n && !m.automatico && !m.oculto && !m.respuesta && m.estado !== 'quitado').map((m) => m.texto); }
  sinLeer() { return [...this.mensajes.values()].filter((m) => ['recibido', 'entregado'].includes(m.estado) && !m.automatico); }
  // lo que todavía no se le entregó a Claude, en orden
  porEntregar() { return [...this.mensajes.values()].filter((m) => m.estado === 'recibido' && (!m.automatico || m.espera)); }
  esperaTurno() { return !this.trabajo ? null : this.pausa ? null : this.porEntregar()[0]?.hora ?? null; }
  sinDecidir() { return [...this.mensajes.values()].filter((m) => m.estado === 'leido' && !m.decision && !m.automatico); }
  paraDespues() { return [...this.mensajes.values()].filter((m) => m.pendiente); }
  // lo que Lior pidió en este trabajo, en orden: con esto se mide qué cubre su orden
  deLaOrden() { return this.trabajo ? [...this.mensajes.values()].filter((m) => m.trabajo === this.trabajo.id && !m.automatico && !m.oculto && ['orden', 'sumar', 'cambiar', 'despues'].includes(m.decision) && !m.pendiente) : []; }
  respuestas() { return this.trabajo ? [...this.mensajes.values()].filter((m) => m.trabajo === this.trabajo.id && m.respuesta) : []; } // aclaran la orden, no la amplían
  sumados() { return this.trabajo ? [...this.mensajes.values()].filter((m) => m.trabajo === this.trabajo.id && ['sumar', 'cambiar'].includes(m.decision)) : []; }
}
