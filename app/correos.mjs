// Borrar muchos correos con una sola firma de Lior. Lo que dice la tarjeta sale de lo que enseñó Gmail, no de lo que cuente Claude,
// y el programa solo deja pulsar «Eliminar» sobre esas búsquedas, con todo seleccionado y sin pasar de la cantidad firmada.
const llano = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(), num = (t) => (/\d/.test(t) ? +t.replace(/\D/g, '') : null);
export const esGmail = (u) => /^https:\/\/mail\.google\.com\//.test(u || '');
const HORA = 60 * 60e3;
// En qué lista está la pestaña: una búsqueda, una categoría o la papelera
export function vistaDe(url) {
  const m = String(url).match(/^https:\/\/mail\.google\.com\/mail\/u\/0\/(?:\?[^#]*)?#([^?]*)/); if (!m) return null; let [que, ...r] = m[1].split('/'), pag = 1; if (/^p\d+$/.test(r.at(-1) || '')) pag = +r.pop().slice(1);
  let q; try { q = decodeURIComponent(r.join('/').replace(/\+/g, ' ')); } catch { return null; }
  if (que === 'trash' && !q) return { clave: 'papelera', pag }; if (que === 'search' && q) return { clave: 'busca:' + llano(q), nombre: q, pag }; if (que === 'category' && /^\w+$/.test(q)) return { clave: 'vista:' + llano(q), nombre: 'category:' + q, pag }; return null;
}
// Lo que dice la página: cuántos hay, si todo está seleccionado y de quién son
export function leeGmail(p) {
  const v = esGmail(p.url) && p.hora && vistaDe(p.url); if (!v) return null; const l = p.texto.replace(/^[\s\S]*?\n---\n/, '').split('\n').map((x) => x.replace(/\u00a0/g, ' ').trim()).filter(Boolean);
  const k = l.findIndex((x) => /^[\d.,\s]+[–-][\d.,\s]+ (of|de) \S/.test(x)), c = k < 0 ? null : l[k].match(/^([\d.,\s]+)[–-]([\d.,\s]+) (?:of|de) (.+)$/), antes = l.slice(0, k < 0 ? 12 : k).join('\n');
  const vacia = !c && l.slice(0, 25).some((x) => /^(no exact matches|no conversations in|no messages matched|your .*tab is empty|no hay (conversaciones|mensajes|coincidencias)|ningun mensaje|no se ha\w* encontrado)/.test(llano(x)));
  const aviso = k < 0 ? '' : l.slice(k + 1, k + 4).find((x) => /conversa(tions|ciones)/i.test(x) && /selected|seleccionad/i.test(x) && !/^selec/i.test(x)) || '', pagina = /this page|esta pagina/.test(llano(aviso));
  const de = [], temas = []; if (c) l.forEach((x, j) => { if (x !== '-' || j < k + 3) return; const chip = /^(inbox|recibidos|bandeja de entrada)$/i.test(l[j - 2]); const q = l[j - (chip ? 3 : 2)]; if (q && q.length < 70) { de.push(q); temas.push(`${q}: ${l[j - 1]}`.slice(0, 110)); } });
  return { ...v, vacia, total: c ? num(c[3]) : vacia && v.pag === 1 ? 0 : null, desde: c && num(c[1]), hasta: c && num(c[2]), exacta: vacia || !v.clave.startsWith('busca:') || !/most relevant|mas relevante/.test(llano(antes)), todo: !!aviso && (!pagina || (num(c[3]) != null && num(c[3]) <= num(c[2]) && num(c[1]) === 1)), de, temas };
}
// Junta lo visto en varias páginas de la misma búsqueda. Gmail a veces solo dice «muchos»: entonces la cantidad se acota
export function anotaGmail(mapa, p) {
  const g = leeGmail(p); if (!g || !g.exacta || (!g.vacia && g.hasta == null)) return null; let x = mapa.get(g.clave); if (!x || Date.now() - x.hora > HORA / 2) mapa.set(g.clave, (x = { nombre: g.nombre, min: 0, tope: null, total: null, de: new Map(), temas: [], pags: new Set() }));
  x.hora = Date.now(); if (g.total != null) x.total = g.total; if (g.vacia) { const t = (g.pag - 1) * 50; x.tope = Math.min(x.tope ?? Infinity, t); } else x.min = Math.max(x.min, g.hasta);
  if (!x.pags.has(g.pag)) { x.pags.add(g.pag); for (const d of g.de) x.de.set(d, (x.de.get(d) || 0) + 1); x.temas.push(...g.temas.slice(0, 4)); } return x;
}
const limite = (x) => x.total ?? (x.tope != null && x.tope >= x.min && x.tope - x.min <= 50 ? x.tope : null), cuantos = (x) => (x.total != null ? x.total.toLocaleString('es') : x.min === x.tope ? String(x.min) : `entre ${x.min} y ${x.tope}`);
const VACIA = /\bpapelera\b|definitiv|para siempre|permanente/, NO_VACIA = /\b(no|sin|ni|nunca)\b[^.,;]{0,25}\b(vaci|borr|elimin|toqu)\w*[^.,;]{0,20}papelera|\b(dejal[oa]s?|mandal[oa]s?|muevel[oa]s?|van|solo)\b[^.,;]{0,15}\b(a|en) la papelera/;
export const pideVaciar = (textos) => { let si = false; for (const t of textos) { const x = llano(t); if (NO_VACIA.test(x) && !/no (?:\w+ ){0,3}(?:a|en) la papelera/.test(x)) si = false; else if (VACIA.test(x) && !/\bno\b[^.,;]{0,20}(definitiv|para siempre)/.test(x)) si = true; } return si; };
export const NO_BORRES = (t) => /\b(no|ya no|nunca|deja de|para de)\b[^.,;]{0,20}\b(borr|elimin|vaci)\w*|\b(detente|cancela|para ya)\b/.test(llano(t));
// Prepara la tarjeta. Lanza un error con lo que falta mirar, para que Lior nunca firme a ciegas ni en vano
export function tarjetaBorrado(mapa, lista, papelera, textos) {
  if (!lista.length && !papelera) throw Error('Di qué búsquedas se borran, cada una entre comillas simples.'); const van = [];
  for (const q of lista) {
    const y = llano(q), k = mapa.has('busca:' + y) ? 'busca:' + y : /^category:\w+$/.test(y) && mapa.has('vista:' + y.slice(9)) ? 'vista:' + y.slice(9) : null, x = k && mapa.get(k);
    { const s = q.toLowerCase(), m = [['codigo', 'código'], ['sesion', 'sesión'], ['verificacion', 'verificación'], ['suscripcion', 'suscripción'], ['promocion', 'promoción'], ['notificacion', 'notificación']].find(([x, z]) => new RegExp(`(^|[^a-záéíóú])${x}($|[^a-záéíóú])`).test(s) && !s.includes(z)); if (m) throw Error(`Al borrar todo de una vez, Gmail distingue las tildes. Busca las dos formas: (${m[1]} OR ${m[0]}), léela y vuelve a pedirlo.`); }
    if (/\bin:(anywhere|trash|spam)\b/.test(y)) throw Error('Esa búsqueda mezcla la papelera o el spam. Quita in:.'); if (!x || Date.now() - x.hora > HORA / 2) throw Error(`Primero abre en Chrome, en Gmail, la búsqueda ${q}, ordenada por «Most recent» (más recientes), y léela con get_page_text. Así la tarjeta le dice a Lior cuántos son.`);
    if (x.total === 0) throw Error(`${q} ya no tiene correos. Quítala de la lista.`); const n = limite(x); if (!n) throw Error(`Gmail no dice cuántos hay en ${q}: van al menos ${x.min}${x.tope != null ? ` y no llegan a ${x.tope + 1}` : ''}. ${x.tope != null ? `Abre la misma búsqueda en la página ${Math.max(1, Math.floor((x.min + x.tope) / 100) + 1)}, añadiendo /p${Math.max(1, Math.floor((x.min + x.tope) / 100) + 1)} a la dirección, y léela con get_page_text; repite hasta dar con la última.` : 'Abre la misma búsqueda más adelante, añadiendo /p10, /p20… a la dirección, y léela con get_page_text hasta dar con una página vacía.'}`);
    van.push({ clave: k, q: x.nombre, n, dice: cuantos(x), de: [...x.de].sort((a, b) => b[1] - a[1]), temas: x.temas });
  }
  let habia = 0; if (papelera) { if (!pideVaciar(textos)) throw Error('Lior no pidió vaciar la papelera. Pide el permiso sin «papelera»: irán ahí y se podrán recuperar 30 días.'); const t = mapa.get('papelera'); if (!t || Date.now() - t.hora > HORA / 2 || limite(t) == null) throw Error('Abre la papelera de Gmail en Chrome (#trash) y léela con get_page_text, para decirle a Lior cuántos había ya.'); habia = limite(t); }
  const todos = van.reduce((s, x) => s + x.n, 0), aprox = van.some((x) => !/^[\d.,\s]+$/.test(x.dice)), num2 = todos.toLocaleString('es'), de = new Map(); for (const x of van) for (const [d, n] of x.de) de.set(d, (de.get(d) || 0) + n);
  const quien = [...de].sort((a, b) => b[1] - a[1]), titulo = !van.length ? 'ATLAS quiere vaciar tu papelera de Gmail' : `ATLAS quiere borrar ${aprox ? 'hasta ' : ''}${num2} correos de tu Gmail`;
  return { input: { busquedas: van.map(({ clave, q, n }) => ({ clave, q, n })), papelera: !!papelera, habia },
    tarjeta: { titulo, campos: [['Cuenta', 'Gmail'], ...van.map((x) => [x.q.slice(0, 90), `${x.dice} conversaciones`]), ...(quien.length ? [['De quién son', quien.slice(0, 8).map(([d]) => d).join(', ') + (quien.length > 8 ? ` y ${quien.length - 8} más, en lo que se miró` : '')]] : []), ['Papelera', papelera ? `Se vacía entera. ${habia ? `Ya había ${habia.toLocaleString('es')} dentro y también se borran.` : 'Ahora no tiene nada dentro.'}` : 'No se vacía'], ['¿Se recupera?', papelera ? 'No. Se borra para siempre.' : 'Sí, durante 30 días, desde la papelera de Gmail.']],
      texto: van.length ? `Algunos ejemplos:\n${van.flatMap((x) => x.temas.slice(0, Math.max(3, Math.floor(12 / van.length)))).join('\n')}` : '', archivos: [], boton: papelera ? 'Borrar para siempre' : 'Mandar a la papelera' },
    rasgos: [...van.map((x) => 'gmail:' + x.clave), ...(papelera ? ['gmail:papelera'] : [])] };
}
export const PASOS_BORRADO = (x) => `${x.busquedas.map((b, k) => `${k + 1}. Abre esa búsqueda (${b.q}), por «Most recent». Pulsa la casilla de arriba a la izquierda de la lista, «Select», que marca la página entera, y luego «Select all conversations that match this search» (si caben en una página no sale: basta con la casilla). No marques correos uno por uno. Lee con get_page_text, pulsa «Delete», busca el botón OK del aviso y púlsalo. Sin cerrar la pestaña, vuelve a leer la búsqueda cada 3 segundos hasta que no quede ninguno.`).join('\n')}${x.papelera ? `\n${x.busquedas.length + 1}. Abre #trash, léela con get_page_text, pulsa «Empty Trash now» y el OK del aviso. Vuelve a leerla hasta que diga que está vacía.` : '\nNo vacíes la papelera.'}`;
// null: no es cosa de aquí. { si } o { no }
export function reglaGmail(i, p, borrado, mapa) {
  if (!esGmail(p.url) || i.action !== 'left_click' || !i.ref) return null; const el = p.refs.get(i.ref); if (!el) return null; const n = llano(el.nombre || el.texto.replace(/type="[^"]*"/g, '')), boton = [...el.roles].some((x) => x !== 'checkbox' && x !== 'textbox'), b = borrado && borrado.hasta > Date.now() ? borrado : null; if (!boton) return null;
  const vaciar = /^(empty trash|vaciar (la )?papelera)/.test(n), COMO = 'Para borrar correos hace falta una firma de Lior para todo el grupo: node condiciones.mjs borrar, con las búsquedas. No pulses nada antes.';
  if (/^(ok|aceptar|confirm\w*|si)$/.test(n) && [...el.roles].includes('button')) return b?.aviso > Date.now() ? { si: true } : { no: 'Ese aviso no viene de un borrado que Lior haya firmado.' };
  if (/^(delete forever|eliminar definitivamente)/.test(n)) return { no: b?.papelera ? 'Usa «Empty Trash now» («Vaciar papelera ahora»).' : COMO };
  if (!vaciar && !/^(delete|eliminar|borrar|move to trash|mover a la papelera)\b/.test(n)) return null; if (!b) return { no: COMO };
  const g = p.hora > b.desde && p.hora > (p.tocado || 0) ? leeGmail(p) : null; if (!g) return { no: 'Antes de pulsar, lee esta página con get_page_text: el programa comprueba que es lo que Lior firmó.' };
  if (vaciar) { if (!b.papelera) return { no: 'Lior no firmó vaciar la papelera.' }; if (g.clave !== 'papelera') return { no: 'Eso se hace desde la papelera (#trash).' }; const tope = b.habia + b.busquedas.reduce((s, x) => s + x.n, 0), hay = g.total ?? g.hasta; return hay > tope + 10 ? { no: `En la papelera hay ${hay} y Lior firmó hasta ${tope}. No se vació. Pide otra firma con la cantidad de ahora.` } : { si: true, asunto: 'Papelera de Gmail vaciada', avisa: true }; }
  const x = b.busquedas.find((y) => y.clave === g.clave); if (!x) return { no: 'Esta lista no es una de las que Lior firmó. No se borró nada.' }; if (!g.exacta) return { no: 'Ordena por «Most recent»: con «Most relevant» Gmail mezcla correos que no son.' }; if (!g.todo && !(g.pag === 1 && (g.total ?? 99) <= 50)) return { no: 'Todavía no está todo seleccionado. Pulsa «Select», después «Select all conversations…», y vuelve a leer la página.' };
  if (g.total != null && g.total > x.n + 10) return { no: `Ahora hay ${g.total} y Lior firmó ${x.n}. No se borró nada. Pide otra firma.` }; return { si: true, asunto: `Borrados en Gmail: ${x.q}`, avisa: true };
}
// ---------- grupos por una conexión ----------
// De las búsquedas de Gmail salen el remitente y el asunto de cada correo: así la tarjeta dice de quién es cada uno
export function correosDe(respuesta) { const l = [], ve = (x, n = 0) => { if (n > 8 || l.length > 3000) return; if (typeof x === 'string') { if (/^\s*[[{]/.test(x)) try { ve(JSON.parse(x), n + 1); } catch {} return; } if (Array.isArray(x)) return x.forEach((y) => ve(y, n + 1)); if (!x || typeof x !== 'object') return; const m = Array.isArray(x.messages) ? x.messages[0] : x; if (typeof x.id === 'string' && m && typeof m.sender === 'string') l.push([x.id, { de: m.sender.slice(0, 90), titulo: String(m.subject || 'sin asunto').slice(0, 120), hilo: Array.isArray(x.messages) ? x.messageCount || x.messages.length : 0 }]); for (const [k, y] of Object.entries(x)) if (!/plaintextBody|htmlBody|snippet/.test(k) && y && (typeof y === 'object' || typeof y === 'string')) ve(y, n + 1); }; ve(respuesta); return l; }
export function leeGrupo(texto) {
  let x; try { x = JSON.parse(texto); } catch { throw Error('El archivo del grupo no es un JSON correcto.'); } const { tool, campo, ids, igual = {} } = x || {};
  if (typeof tool !== 'string' || typeof campo !== 'string' || !Array.isArray(ids) || !igual || typeof igual !== 'object') throw Error('El archivo lleva {"tool":"nombre completo de la herramienta","campo":"messageId","ids":["…"],"igual":{}}.'); const l = [...new Set(ids)]; if (l.length < 2 || l.length > 300 || l.some((y) => typeof y !== 'string' || !y)) throw Error('Un grupo lleva de 2 a 300 elementos.');
  return { tool, acciones: l.map((id) => ({ id, input: { ...igual, [campo]: id } })), igual };
}
