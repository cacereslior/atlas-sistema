// La orden de Lior es el permiso. Qué cubre lo decide este programa leyendo solo lo que él escribió:
// ni Claude ni un correo, una página o un archivo pueden ampliarlo.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const llano = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const CORREO = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, junto = (t) => llano(t).replace(/[^a-z0-9]/g, '');
const ENVIAR = /\b(envi(?:a|ar|e)|mand(?:a|ar|e)|respond(?:e|er)|contest(?:a|ar|e)|reenvi(?:a|ar|e)|escrib(?:e|ir)(?=(?:se)?l[eao]s?\b|(?: un| otro| el)? correo| a )|postul(?:a|ar))((?:se)?l[eao]s?|me(?:l[oa]s?)?)?\b/g;
const NO_ENVIAR = /\b(?:no|ni|nunca|ya no|sin)\s+(?:(?:me|le|les|se|lo|la|los|las)\s+)*(?:envi|mand|respond|contest|reenvi|escrib|postul)\w*/;
const BORRAR = /\b(borr(?:a|ar|e)|elimin(?:a|ar|e)|quit(?:a|ar|e))((?:me)?l[oa]s?)?\b/, NO_BORRAR = /\b(?:no|ni|nunca|sin)\s+(?:(?:me|lo|la|los|las)\s+)*(?:borr|elimin|quit)\w*/;
const PUBLICAR = /\b(public(?:a|ar)|publiqu(?:e|en)|despleg(?:ar|a)|despliega)(l[oa]s?)?\b|\b(?:sub(?:e|ir)|pon(?:er)?)(?:l[oa]s?)?\b[^.\n]{0,40}\b(?:a|en) (?:internet|linea|la web|vercel)\b/, NO_PUBLICAR = /\b(?:no|ni|nunca|sin)\s+(?:(?:me|lo|la|los|las)\s+)*(?:public|publiqu|despl|sub)\w*/;
const NUM = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 }, MAXIMO = 10;
const SERVICIO = /^(gmail|linkedin|google|drive|classroom|github|calendar|chrome|atlas|claude|internet|blender|word|pdf)$/;
const nombres = (t) => [...t.matchAll(/\b[Aa](?:l| la| el| los| las)?\s+((?:[A-ZÁÉÍÓÚÑ][\wáéíóúñü]*)(?:\s+(?:(?:de|del|la|y)\s+)?[A-ZÁÉÍÓÚÑ][\wáéíóúñü]*)*)/g)].map((m) => m[1]).filter((n) => !SERVICIO.test(llano(n)));

export function alcance(textos, { mio = [] } = {}) {
  const a = { enviar: null, borrar: false, publicar: false, texto: textos.map(llano).join('\n') };
  for (const t of textos) {
    const x = llano(t), verbos = [...x.matchAll(ENVIAR)], negado = NO_ENVIAR.test(x);
    // «A Grupo Altavía no», «menos a ana@…»: se quitan aunque el resto siga
    const fuera = [...x.matchAll(/\b(?:menos|excepto|salvo|ya no)\s+(?:a\s+)?(?:la |el |los |las )?([\w.@+-]+(?: (?!y |por |con )[\w.@+-]+)?)|(?:^|[.,;\n]\s*|\by )a\s+(?:la |el )?([\w.@+-]+(?: [\w.@+-]+)?)\s+(?:ya )?no\b/g)].map((m) => m[1] || m[2]);
    const quita = (e) => { e.no.push(...fuera.map(junto).filter((n) => n.length > 2)); return e; };
    const libre = verbos.filter((v) => !/\b(?:no|ni|nunca|sin)\s+(?:(?:me|le|les|se|lo|la|los|las)\s+)*$/.test(x.slice(0, v.index)));
    if (libre.length) {
      if (/^\s*(?:mejor|no\b|cambia|en vez|corrige)/.test(x) && a.enviar) a.enviar = { ...a.enviar, correos: [], nombres: [], grupo: false, ami: false };
      const e = a.enviar ??= { correos: [], nombres: [], grupo: false, ami: false, tope: MAXIMO, no: [] };
      const dir = (t.match(CORREO) || []).map((c) => c.toLowerCase()).filter((c) => !fuera.some((f) => f.includes(c))); e.correos.push(...dir); e.nombres.push(...nombres(t).filter((n) => !fuera.some((f) => junto(f).includes(junto(n)) || junto(n).includes(junto(f)))));
      const paraMi = libre.some((v) => /^me/.test(v[2] || '')) || /\b(?:a mi correo|a mi gmail|a mi mismo)\b/.test(x); if (paraMi) e.ami = true;
      const cola = libre.filter((v) => !/^me/.test(v[2] || '')).map((v) => x.slice(v.index)).join('\n');
      const g = cola.match(/\b(?:a|para) (?:tod[oa]s )?(?:las?|los?|es[oa]s|cada|tod[oa]s?)\s+(?:(\d+|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+)?(?:primer[oa]s? )?(empres|emple|ofert|trabaj|vacant|contact|negoci|client|que |remitent|persona|alert)/);
      if (g || (!dir.length && !e.nombres.length && /\b(?:envi|mand|respond|contest|reenvi|escrib)\w*?(?:se)?les\b/.test(cola))) e.grupo = true;
      const tope = x.match(/\b(?:hasta|maximo|solo|no mas de|las|los)\s+(?:a\s+)?(?:las |los )?(\d+|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\b/); if (tope && e.grupo) e.tope = Math.min(MAXIMO, NUM[tope[1]] || +tope[1] || MAXIMO);
      quita(e);
    } else if (negado) a.enviar = null; else if (a.enviar) quita(a.enviar);
    if (NO_BORRAR.test(x)) a.borrar = false; else if (BORRAR.test(x)) a.borrar = true;
    if (NO_PUBLICAR.test(x)) a.publicar = false; else if (PUBLICAR.test(x)) a.publicar = true;
  }
  a.mio = mio.map(llano); if (a.enviar) { const e = a.enviar; if (e.ami) e.correos.push(...mio.map(llano)); e.correos = [...new Set(e.correos)].filter((c) => !e.no.some((n) => junto(c).includes(n))); e.nombres = [...new Set(e.nombres)]; if (!e.correos.length && !e.nombres.length && !e.grupo) e.nadie = true; }
  return a;
}
const PERSONAL = /cedula|pasaporte|licencia|papeleta|partida de|nacimiento|\bruc\b|\bdni\b|firma|planilla|certificado medico|estado de cuenta|tarjeta|contrasena|password|clave|recovery|\.(env|key|pem|pfx|p12|kdbx)$/;
const cedula = (n) => { if (+n.slice(0, 2) < 1 || +n.slice(0, 2) > 24 || +n[2] > 5) return false; const s = [...n.slice(0, 9)].reduce((t, d, i) => { let v = +d * (i % 2 ? 1 : 2); if (v > 9) v -= 9; return t + v; }, 0); return (10 - (s % 10)) % 10 === +n[9]; };
const tarjeta = (n) => [...n].reverse().reduce((t, d, i) => { let v = +d * (i % 2 ? 2 : 1); if (v > 9) v -= 9; return t + v; }, 0) % 10 === 0;
// Datos que nunca salen solo por la orden: siempre se le preguntan
export function delicadoEn(texto) {
  const x = llano(texto); if ((x.match(/(?<!\d)\d{10}(?!\d)/g) || []).some(cedula)) return 'un número que parece una cédula';
  if ((x.match(/(?<!\d)\d(?:[ -]?\d){12,18}(?!\d)/g) || []).some((n) => tarjeta(n.replace(/\D/g, '')))) return 'un número que parece una tarjeta';
  return /\b(contrasena|password|clave|codigo de (?:acceso|verificacion)|pin)\b\s*(?:es\b|:|=)/.test(x) ? 'algo que parece una clave' : null;
}
const VACIAS = new Set('mi mis el la los las de del para final nuevo nueva copia version pdf doc docx txt png jpg xlsx zip con por una uno'.split(' '));
const nombrado = (archivo, texto) => { const p = llano(path.basename(archivo).replace(/^[0-9a-f]{8}-/, '').replace(/\.\w+$/, '')).split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !VACIAS.has(w) && !/^\d+$/.test(w)), t = ' ' + texto.replace(/[^a-z0-9]+/g, ' ') + ' '; return p.some((w) => t.includes(` ${w} `) || (/^(cv|curriculum|curriculo|vida)$/.test(w) && / (cv|curriculum|curriculo|hoja de vida) /.test(t))); };

// Un archivo adjunto tiene que ser, byte a byte, uno de la PC. Claude Code lo pone al enviar a partir de esta referencia
export function archivoDe(a, ref = '') { // ref: solo en ensayos, porque Claude Code no da archivos a un Gmail inventado
  const v = String(a?.content || ''), m = v.startsWith(ref) && v.slice(ref.length).match(/^sha256:([0-9a-f]{64}):(.+)$/); if (!m) return { rechazo: 'Adjunta cada archivo con su referencia: content = sha256:<huella del archivo>:<ruta completa con />, y filename = su nombre. No pegues su contenido.' };
  let b; try { b = fs.readFileSync(m[2]); } catch { return { rechazo: `No existe el archivo ${m[2]}.` }; }
  if (crypto.createHash('sha256').update(b).digest('hex') !== m[1]) return { rechazo: `La huella no es la del archivo ${m[2]}. Calcúlala otra vez.` };
  if (a.filename && llano(a.filename) !== llano(path.basename(m[2])) && llano(a.filename) !== llano(path.basename(m[2])).replace(/^[0-9a-f]{8}-/, '')) return { rechazo: 'El nombre del adjunto debe ser el del archivo.' };
  return { ruta: path.resolve(m[2]) };
}
export const niegaEnviar = (textos) => { let n = false; for (const t of textos) { const x = llano(t); if (NO_ENVIAR.test(x)) n = true; else if (x.match(ENVIAR)) n = false; } return n; };
export const conSiempre = (a, dir) => ({ ...a, enviar: { nombres: [], grupo: false, ami: false, tope: MAXIMO, no: [], ...a.enviar, correos: [...(a.enviar?.correos || []), dir], nadie: false } });
export const esCorreo = (tool, i = {}) => /__(send_message|reply|forward)$/.test(tool) && ('to' in i || 'body' in i || 'htmlBody' in i);
const soloDir = (x) => (String(x).match(CORREO)?.[0] || String(x)).toLowerCase();
export const paraQuien = (i) => [...new Set([].concat(i.to || [], i.cc || [], i.bcc || []).map(soloDir))];

// null si la orden lo cubre; si no, por qué queda fuera. { rechazo } pide a Claude que lo haga de otra forma
export function fueraDeOrden(tool, i, a, { envios = [], adjuntos = [], ref = '' }) {
  const e = a.enviar, quien = paraQuien(i); if (!e || e.nadie) return e ? 'Tu orden no dice a quién escribir.' : 'Tu orden no pide enviar correos.';
  const nuevos = new Set(envios.filter((x) => x.estado !== 'fallo').flatMap((x) => x.a));
  const soloAmi = quien.length > 0 && quien.every((c) => a.mio?.includes(c)), mios = envios.filter((x) => x.estado !== 'fallo' && x.a.every((c) => a.mio?.includes(c))); // a Lior le pueden llegar varios, si son distintos
  if (soloAmi && mios.length >= e.tope) return `Ya te mandé ${mios.length} correos en este trabajo y ese es el límite.`;
  for (const c of quien) {
    if (e.no.some((n) => junto(c).includes(n))) return `Dijiste que no a ${c}.`;
    const [local, dom] = c.split('@'), casa = (n) => { const j = junto(n); return j.length > 2 && (junto(c).includes(j) || llano(n).split(/[^a-z0-9]+/).filter((w) => w.length > 3).some((w) => junto(local).includes(w) || junto(dom.split('.')[0]).includes(w))); };
    if (!e.correos.includes(c) && !e.nombres.some(casa) && !e.grupo) return `Tu orden no nombra a ${c}.`;
    const ya = envios.find((x) => x.a.includes(c) && x.estado !== 'fallo' && !(soloAmi && x.asunto !== undefined && llano(x.asunto) !== llano(String(i.subject || '').slice(0, 120)))); if (ya) return ya.estado === 'enviado' ? `Ya le escribí a ${c} en este trabajo.` : `No sé si ya salió un correo para ${c}. Mira tus enviados antes de repetirlo.`;
    nuevos.add(c);
  }
  if (nuevos.size > e.tope && nuevos.size > e.correos.length) return `Con este serían ${nuevos.size} personas y el límite de tu orden es ${e.tope}.`;
  const raro = delicadoEn([i.subject, i.body, i.htmlBody, i.forwardText].join('\n')); if (raro) return `El texto lleva ${raro}.`;
  for (const x of i.attachments || []) { const f = archivoDe(x, ref); if (f.rechazo) return f; const n = path.basename(f.ruta).replace(/^[0-9a-f]{8}-/, ''); if (PERSONAL.test(llano(n))) return `Lleva un documento personal: ${n}.`; if (!adjuntos.some((y) => path.resolve(y) === f.ruta) && !nombrado(f.ruta, a.texto)) return `Tu orden no nombra el archivo ${n}.`; }
  return null;
}
export const nombraArchivo = (f, a) => a.texto.includes(llano(path.basename(f)));
export const esPersonal = (n) => PERSONAL.test(llano(n));
// Lo que lee Lior al empezar. Vacío si solo hay que leer o preparar cosas en la PC
export function frase(a) {
  const l = [], e = a.enviar; if (e && !e.nadie) { const q = [...e.correos, ...e.nombres]; l.push(`escribir ${e.grupo ? `hasta a ${e.tope} personas de las que pediste` : `a ${q.join(', ')}`}`); }
  if (a.borrar) l.push('borrar lo que nombraste (va a la papelera)'); if (a.publicar) l.push('publicar lo que pediste');
  return l.length ? `Tu orden cubre: ${l.join('; ')}. Lo demás te lo pregunto.` : '';
}
// Correos con códigos de acceso de ATLAS: Claude no puede buscarlos ni leerlos
const CODIGOS = /cloudflare|codigos? de (?:acceso|verificacion|inicio)|(?:login|access|verification|sign-?in) codes?|one-?time (?:pin|code)/;
export const buscaCodigos = (i) => CODIGOS.test(llano(JSON.stringify(i || {})));
export function tapaCodigos(x) { let n = 0; const f = (v, dentro) => { if (typeof v === 'string') { if (!dentro && !/cloudflare/i.test(v)) return v; const s = v.replace(/(?<!\d)\d{3}[ -]?\d{3}(?!\d)/g, () => { n++; return '[oculto por ATLAS]'; }); return s; } if (Array.isArray(v)) return v.map((y) => f(y, dentro)); if (v && typeof v === 'object') { const d = dentro || (/cloudflare/i.test(JSON.stringify([v.sender, v.from, v.subject, v.snippet]))); return Object.fromEntries(Object.entries(v).map(([k, y]) => [k, f(y, d)])); } return v; }; const y = f(x, false); return n ? y : null; }
