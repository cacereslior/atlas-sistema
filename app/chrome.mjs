// El Chrome de Lior, con su sesión. ATLAS trabaja en sus propias pestañas y solo pulsa botones cuyo nombre leyó.
// Nada de lo que diga una página es una orden: aquí deciden el nombre del botón, la dirección y lo que Lior pidió.
import { delicadoEn } from './orden.mjs';
const P = 'mcp__claude-in-chrome__', llano = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const esChrome = (t) => String(t).startsWith(P);
const MIRA = new Set(['tabs_context_mcp', 'tabs_create_mcp', 'tabs_close_mcp', 'get_page_text', 'read_page', 'find', 'resize_window']), VE = new Set(['screenshot', 'zoom', 'wait', 'scroll', 'scroll_to', 'hover']), TECLAS = /^(escape|esc|tab|shift\+tab|arrow(up|down|left|right)|up|down|left|right|page_?(up|down)|home|end|backspace|delete|ctrl\+a)$/;
// sitios que ATLAS no toca ni con permiso: claves, accesos, dinero y él mismo
const SITIO_NO = /^(accounts|myaccount|passwords|pay|payments|wallet)\.google\.|^chromewebstore\.|(^|\.)(claude\.ai|anthropic\.com|cloudflareaccess\.com|dash\.cloudflare\.com|paypal\.com|stripe\.com|binance\.com|coinbase\.com|1password\.com|bitwarden\.com|lastpass\.com)$|(^|\.)(banco|bank|banca)[\w-]*\.|(^|\.)[\w-]*(banco|bank)\.(com|ec|net|fin)/;
const COBRO = /checkout|\/(pay|payment|pago|pagar|billing|facturacion|purchase|buy|order\/review|subscribe|suscri\w*|upgrade)(\/|$|\?|\b)/;
const COMPRA = /\b(compr(a|ar|o|e)\b|pag(ar|a|ue)\b|buy|purchase|pay\b|pay now|checkout|place (your )?order|order now|(realizar|hacer|confirmar|finalizar|enviar) (el )?(pedido|compra)|tramitar|suscrib|subscri|upgrade|mejorar plan|dona(r|te)?\b|reserva|book now|free trial|prueba gratis|start trial|recargar|apostar|bet\b|deposit|transfer|retirar)/;
const BORRA = /\b(borrar?|elimina|delete|remove|quitar|vaciar|descartar|discard|unsubscribe|darse? de baja|archive\b|report spam|marcar como spam|cancelar (mi |la )?(cuenta|suscripcion|plan)|cerrar (la |mi )?cuenta|archivar)/;
const ACCESO = /\b(iniciar sesion|inicia sesion|log ?in|sign ?in|sign ?up|registr(ar|ate|o)|crear (una )?cuenta|create (an )?account|(continuar|acceder|entrar) con|continue with|cerrar sesion|log ?out|sign ?out|cambiar (la )?contrasena|autoriza|authorize|permitir|allow|conceder|grant|verificar|captcha|no soy un robot|i.?m not a robot|guardar (la )?contrasena)/;
const ACEPTA = /\b(acept|accept|agree|acepto|de acuerdo|entendido y acepto|consent)/, RECHAZA = /\b(rechaz|reject|decline|solo (las )?necesari|necessary only|deny)/;
const PUBLICA = /\b(publi|post\b|postear|tuit|tweet|envi(ar|a|o)\b|send|submit|comentar|comment|respond|reply|compart|share|entregar|entrega\b|turn in|hand in|marcar como (completad|entregad)|seguir\b|follow|me gusta|like\b|invit|reaccion|votar|vote|llamar|call\b|solicitar|apply|postular)/;
const CAMBIA = /\b(guardar|save|crear|create|anadir|agregar|add\b|editar|edit\b|actualizar|update|aplicar|apply|confirmar|confirm|subir|upload|mover|renombrar|configur|cambiar|duplicar|copiar a)/;
const CAMPO_NO = /contrasena|password|\bclave\b|\bpin\b|cvv|cvc|tarjeta|card number|numero de cuenta|iban|codigo de (verificacion|seguridad|acceso)|verification code|one.?time|cedula|pasaporte|passport|ssn|seguro social/, CAMPO = /^(textbox|searchbox|textarea|combobox|input|spinbutton)$/, BUSCA = /\b(busc|search|encuentra|find|consulta)/;
// En sus documentos de Google, crear, subir o guardar es un paso normal del trabajo y se puede deshacer. Dar acceso a otros no entra aquí
const DOCS = /^(docs|drive|sheets|slides)\.google\.com$/, PASO = /\b(crear|create|nuev|new\b|en blanco|blank|subir|upload|anadir|add\b|guardar|save|edit|renombr|rename)/, DA_ACCESO = /acces|permis|propietari|owner|lector|viewer|\beditor\b|invit|persona|people/;
const VERBO = { publica: /\b(publi|post|envi|mand|escrib|coment|respond|contest|compart|entreg|sube|subir|sigue a|invit|postul|solicit|vota|dale)/, cambia: /\b(guard|cre[ao]|cree|crear|anad|agreg|pon\b|poner|edit|actualiz|aplic|sub[ei]|mueve|mover|renombr|configur|cambi|llen|rellen|complet|haz\b|hacer|hag[ao])/ };
export const PIDE_COMPRA = (l) => { let si = false; for (const t of l) { const x = llano(t); if (/\b(?:no|nunca|sin)\s+(?:\w+\s+){0,2}(?:compr|pag|gast|pid)\w*/.test(x)) si = false; else if (/\b(compr|pag(a|ar|ue)\b|pide(me)?\b|pedir\b|suscri|contrat|reserv)/.test(x)) si = true; } return si; };
const NIEGA = /\b(?:no|ni|nunca|sin)\s+(?:(?:lo|la|los|las|me|le|que|nada|vayas a)\s+)*(?:publi|envi|mand|coment|respond|compart|entreg|subas|cambi|toqu|guard|puls|hag)\w*/;
export class Paginas {
  constructor() { this.t = new Map(); }
  de(id) { const k = String(id); if (!this.t.has(k)) this.t.set(k, { url: '', refs: new Map(), foco: null, texto: '', hora: 0 }); return this.t.get(k); }
  // Lee lo que devolvió Chrome. Si un mismo número sale con dos nombres, valen los dos: gana el más delicado
  anota(tool, i, r) {
    const n = tool.slice(P.length), bl = (Array.isArray(r) ? r : r?.content || []).map((x) => (typeof x === 'string' ? x : x?.text || '')); if (typeof r === 'string') bl.push(r);
    for (const b of bl) { if (/^\s*Tab Context:/.test(b)) for (const m of b.matchAll(/^\s*• tabId (\d+): .*\("([^"]*)"\)\s*$/gm)) { const p = this.de(m[1]); if (p.url !== m[2]) Object.assign(p, { tocado: 0, url: m[2], refs: new Map(), foco: null, texto: '', hora: 0 }); } }
    if (n === 'get_page_text' && i.tabId) { const p = this.de(i.tabId); p.texto = bl.filter((b) => !/^\s*Tab Context:/.test(b)).join('\n').slice(0, 60000); p.hora = Date.now(); }
    const ids = n === 'browser_batch' ? [...new Set((i.actions || []).map((a) => a.input?.tabId).filter(Boolean))] : i.tabId ? [i.tabId] : []; if (ids.length !== 1 || !/^(read_page|find|browser_batch)$/.test(n)) return; const p = this.de(ids[0]);
    for (const b of bl) for (const l of b.split('\n')) { const m = l.match(/^\s*(?:\[\w+\]\s*)?(\w+)(?: "(.*?)")? \[(ref_\d+)\](.*)$/) || (l.match(/^\s*(ref_\d+) (\w+)(.*)$/) ? ((x) => [0, x[2], '', x[1], x[3]])(l.match(/^\s*(ref_\d+) (\w+)(.*)$/)) : null); if (!m) continue; const x = p.refs.get(m[3]) || { roles: new Set(), texto: '' }; x.roles.add(m[1].toLowerCase()); x.nombre ||= m[2] || m[4].match(/^ "([^"]*)"/)?.[1] || m[4].match(/label=? ?"([^"]*)"/)?.[1] || ''; const t = `${m[2] || ''} ${m[4].replace(/href="[^"]*"/, '')}`; if (!x.texto.includes(t)) x.texto = (x.texto + ' ' + t).slice(0, 400); const h = m[4].match(/href="([^"]*)"/); if (h) x.href = h[1]; p.refs.set(m[3], x); }
  }
}
// El total exacto, tal como lo dice la página. Si no hay uno solo y claro, no hay tarjeta y no se compra
const DINERO = /(?:(US\$|USD|\$|€|£|EUR|S\/\.?|COP|MXN)\s?(\d[\d.,]*)|(\d[\d.,]*)\s?(USD|EUR|€|dólares|COP|MXN))/g;
export function totalDe(texto) {
  const l = String(texto).split('\n').map((x) => x.trim()).filter(Boolean), v = new Map();
  l.forEach((x, k) => { const y = llano(x); if (!/\b(total|importe a pagar|a pagar|amount due|you pay)\b/.test(y) || /subtotal|sub total|ahorr|save|puntos|total de (articulos|productos)|sin (envio|impuestos)|before tax/.test(y)) return; const m = [...x.matchAll(DINERO)], de = m.length ? m : [...(l[k + 1] || '').matchAll(DINERO)]; if (de.length) { const z = de.at(-1)[0].replace(/[.,]+$/, '').trim(); v.set(z.replace(/\s/g, ''), z); } });
  return v.size === 1 ? [...v.values()][0] : null;
}
export function tarjetaCompra(paginas, i, titulo) { // null si no se sabe el total exacto
  const p = paginas.de(i.tabId), total = p.hora && totalDe(p.texto); if (!total) return null; const l = p.texto.split('\n').map((x) => x.trim()).filter((x) => x && !/^(Title|URL|Source element):|^---$/.test(x)), k = l.findIndex((x) => /\btotal\b/i.test(x)), el = p.refs.get(i.ref);
  return { tienda: sitio(p.url), total, boton: (el?.nombre || '').slice(0, 60), pagina: p.texto.match(/^Title: (.*)$/m)?.[1]?.slice(0, 120) || '', detalle: l.slice(Math.max(0, k - 25), k + 6).join('\n').slice(0, 1800), titulo };
}
const sitio = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
function malaUrl(u, { propios = [], base } = {}) {
  let x; try { x = new URL(/^[a-z][\w+.-]*:/i.test(u) || !base ? (/^[a-z][\w+.-]*:/i.test(u) ? u : 'https://' + u) : u, base || undefined); } catch { return 'Esa dirección no es válida.'; }
  if (!/^https?:$/.test(x.protocol)) return 'En Chrome solo se abren páginas web.'; if (x.username || x.password) return 'Esa dirección lleva una clave.'; if (propios.includes(x.host.toLowerCase()) || propios.includes(x.hostname.toLowerCase())) return 'Esa es la página de ATLAS. No se maneja a sí mismo.';
  if (SITIO_NO.test(x.hostname.toLowerCase())) return 'Es una página de claves, accesos o dinero. ATLAS no entra ahí; lo hace Lior.'; if (delicadoEn(decodeURIComponent(x.search + x.hash).replace(/[&?=#]/g, (c) => (c === '=' ? ': ' : ' ')))) return 'La dirección lleva un dato privado.'; return null;
}
// null: permitido. { no }: hay que hacerlo de otra forma o no se hace. { pregunta, titulo }: decide Lior. { compra }: pide la tarjeta de compra
export function reglaChrome(tool, i, paginas, { textos = [], propios = [], suArchivo = () => false, enLote = false, usado = false } = {}) {
  const n = tool.slice(P.length), txt = llano(textos.join('\n')), pg = i.tabId != null ? paginas.de(i.tabId) : null, donde = pg && sitio(pg.url), op = { propios };
  if (/^(javascript_tool|read_network_requests|read_console_messages|gif_creator|switch_browser|select_browser|list_connected_browsers)$/.test(n)) return { no: 'Eso puede leer claves de la página o cambiar de navegador. ATLAS no lo usa.' };
  if (n === 'browser_batch') { let toco = false; if (!Array.isArray(i.actions) || i.actions.length > 25) return { no: 'Manda menos acciones juntas.' }; for (const a of i.actions) { const t = P + a.name, y = a.input || {}; if (a.name === 'browser_batch') return { no: 'Un lote no puede llevar otro lote dentro.' }; const r = reglaChrome(t, y, paginas, { textos, propios, enLote: true, usado: toco }); if (r) return r.no ? r : { no: `Haz sola esta acción, sin lote: ${r.titulo || a.name}.` }; if (a.name === 'navigate' || (a.name === 'computer' && /click|^key$/.test(y.action))) toco = true; } return null; }
  if (n === 'navigate') { if (/^(back|forward)$/.test(i.url)) return null; const m = malaUrl(String(i.url || ''), op); if (m) return { no: m }; const u = llano(i.url); if (COBRO.test(u)) return { no: 'No abras directamente una página de pago.' }; if (/[?&/](logout|signout|delete|unsubscribe|action=(delete|remove))/.test(u)) return { no: 'Esa dirección cierra sesiones o borra. No se abre.' }; return null; }
  if (pg && /^https?:/.test(pg.url)) { const m = malaUrl(pg.url.split('?')[0], op); if (m && n !== 'tabs_close_mcp') return { no: m }; }
  if (MIRA.has(n)) return null; if (n === 'computer' && VE.has(i.action)) return null; if (!pg) return { no: 'Falta decir en qué pestaña.' };
  const no = textos.some((t, k) => NIEGA.test(llano(t)) && !textos.slice(k + 1).some((y) => VERBO.publica.test(llano(y)) && !NIEGA.test(llano(y))));
  if (n === 'file_upload' && !no && /\b(sub[aei]|subir|carg[au]|adjunt)/.test(txt) && !i.files && Array.isArray(i.paths) && i.paths.length && i.paths.every((x) => suArchivo(x)) && (DOCS.test(donde) || (donde.split('.').at(-2) || '').length > 2 && new RegExp(`\\b${donde.split('.').at(-2).replace(/\W/g, '')}\\b`).test(txt))) return null; // el archivo que nombró, en el sitio que dijo
  if (/^(file_upload|upload_image)$/.test(n)) return { pregunta: `Subiría un archivo a ${donde || 'esa página'}.`, titulo: `Subir un archivo en ${donde || 'una página'}` };
  if (usado) return { no: 'Después de pulsar algo, vuelve a leer la página antes de seguir.' };
  const el = i.ref && pg.refs.get(i.ref), nom = el && llano(el.texto).replace(/\s+/g, ' ').trim(), rol = el && [...el.roles], corto = el && (el.nombre || el.texto.trim()).slice(0, 60), esCampo = el && rol.some((x) => CAMPO.test(x)), escribe = (v) => { if (CAMPO_NO.test(nom) || /type="(password|tel-cc)"/.test(nom)) return { no: 'ATLAS no escribe claves, códigos, tarjetas ni documentos de identidad. Eso lo hace Lior.' }; const d = delicadoEn(String(v)); return d ? { no: `No se escribe ${d} en una página.` } : COBRO.test(llano(pg.url)) ? { no: 'Es una página de pago. No se rellena.' } : null; };
  if (n === 'form_input') { if (!el) return { no: 'Lee antes la página con read_page para saber qué campo es.' }; if (rol.some((x) => /check|radio|switch/.test(x)) && (ACEPTA.test(nom) || /termin|terms|condicion|privac|newsletter|boletin/.test(nom))) return { pregunta: `Aceptaría condiciones en ${donde}.`, titulo: `Marcar «${corto}» en ${donde}` }; return escribe(i.value); }
  if (n !== 'computer') return { no: 'No conozco esa acción de Chrome.' };
  if (i.action === 'type') { const f = pg.foco && pg.refs.get(pg.foco); if (!f || ![...f.roles].some((x) => CAMPO.test(x))) return { no: 'Pulsa antes el campo por su número (ref), o usa form_input.' }; if (/[\r\n]/.test(i.text || '')) return { no: 'Escribe sin saltos de línea y usa el botón de la página para enviar.' }; const t = llano(f.texto); if (CAMPO_NO.test(t) || /type="password"/.test(t)) return { no: 'ATLAS no escribe claves, códigos, tarjetas ni documentos de identidad. Eso lo hace Lior.' }; const d = delicadoEn(String(i.text)); return d ? { no: `No se escribe ${d} en una página.` } : null; }
  if (i.action === 'key') { const k = String(i.text || '').trim().toLowerCase().split(/\s+/); if (k.every((x) => TECLAS.test(x))) { if (k.some((x) => /tab/.test(x))) pg.foco = null; return null; } const f = pg.foco && pg.refs.get(pg.foco); return k.length === 1 && /^(enter|return)$/.test(k[0]) && f && (/type="search"/.test(f.texto) || BUSCA.test(llano(f.texto))) && !COBRO.test(llano(pg.url)) ? null : { no: 'Usa el botón de la página por su número (ref). Intro solo vale en un buscador.' }; }
  if (!/^(left_click|double_click|triple_click)$/.test(i.action)) return { no: 'Esa acción del ratón no se usa. Pulsa el elemento por su número (ref).' }; if (i.modifiers) return { no: 'Pulsa sin teclas añadidas.' };
  if (!i.ref) return { no: 'Pulsa por su número (ref), no por coordenadas: así se sabe qué botón es. Léelo antes con read_page o find.' }; if (!el) return { no: 'Lee antes la página con read_page para saber qué botón es.' };
  if (esCampo) { if (CAMPO_NO.test(nom) || /type="password"/.test(nom)) return { no: 'Ese campo es de una clave o un dato personal. Lo rellena Lior.' }; pg.foco = i.ref; return null; } pg.foco = null;
  if (!nom || nom.replace(/type="[^"]*"/g, '').trim().length < 1) return { no: 'Ese botón no tiene nombre y no se sabe qué hace. Busca otro.' };
  const enlace = rol.every((x) => x === 'link') && el.href; if (enlace) { const m = malaUrl(el.href, { ...op, base: /^https?:/.test(pg.url) ? pg.url : undefined }); if (m) return { no: m }; if (/logout|signout|salir|delete|unsubscribe/.test(llano(el.href))) return { no: 'Ese enlace cierra una sesión o borra algo.' }; }
  const largo = enlace && nom.length > 45, T = (q) => `${q} «${corto}» en ${donde || 'una página'}`; // el título de una noticia no es un botón
  if (!largo) {
    if (COMPRA.test(nom) && !enlace) return { compra: true, titulo: T('Pulsar') }; if (RECHAZA.test(nom)) return null; if (BORRA.test(nom)) return { pregunta: 'Borrar o quitar algo en una página siempre te lo pregunto.', titulo: T('Pulsar') };
    if (ACCESO.test(nom)) return { no: 'Entrar, salir, registrarse o dar permisos en una página lo hace Lior. Díselo y sigue con lo demás.' }; if (ACEPTA.test(nom)) return /cookie/.test(nom) ? { no: 'Rechaza las cookies que no hagan falta, o déjalas.' } : { pregunta: 'Aceptaría algo en tu nombre.', titulo: T('Pulsar') };
  }
  if (enlace) return COBRO.test(llano(el.href)) && !PIDE_COMPRA(textos) ? { pregunta: 'Tu orden no pide comprar nada.', titulo: T('Abrir') } : null; // abrir la página del pago no paga: enseña el total
  if (COBRO.test(llano(pg.url))) return { compra: true, titulo: T('Pulsar') };
  if (PUBLICA.test(nom)) return !no && VERBO.publica.test(txt) ? null : { pregunta: `Tu orden no pide enviar ni publicar nada en ${donde}.`, titulo: T('Pulsar') };
  if (DOCS.test(donde) && !no && PASO.test(nom) && !DA_ACCESO.test(nom)) return null;
  if (CAMBIA.test(nom)) return !no && VERBO.cambia.test(txt) ? null : { pregunta: `Tu orden no pide cambiar nada en ${donde}.`, titulo: T('Pulsar') };
  return null;
}
// ¿es solo mirar? Lo demás espera si Lior escribió algo sin leer
export const miraChrome = (tool, i) => { const n = tool.slice(P.length); return n === 'browser_batch' ? (i.actions || []).every((a) => miraChrome(P + a.name, a.input || {})) : MIRA.has(n) || n === 'navigate' || (n === 'computer' && VE.has(i.action)); };
