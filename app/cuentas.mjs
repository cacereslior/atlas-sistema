// Las cuentas de Lior que ATLAS puede usar, qué hace cada acción y si su orden la cubre. Lo decide este programa:
// ni Claude ni el texto de un correo, un documento o una página pueden ampliarlo.
import { codigosDe } from './conexiones.mjs';
const llano = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), CORREO = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
// id de ATLAS, nombre en Claude, cómo la nombra Lior, y la lectura que prueba que funciona
export const CUENTAS = [
  ['gmail', 'Gmail', /gmail|correo/, 'list_labels'], ['drive', 'Google Drive', /\bdrive\b/, 'list_recent_files'], ['docs', 'Google Docs', /google docs?|\bdocs\b|documento de google/, 'read_doc'], ['sheets', 'Google Sheets', /sheets|hojas? de calculo/, 'get_spreadsheet'],
  ['cal', 'Google Calendar', /calendario|calendar|evento|agenda|recordatorio|\bcita\b|reunion/, 'list_calendars'], ['vercel', 'Vercel', /vercel/, 'list_teams'], ['supabase', 'Supabase', /supabase/, 'list_organizations'], ['canva', 'Canva', /canva/, 'search-designs'],
  ['figma', 'Figma', /figma/, 'whoami'], ['eleven', 'ElevenLabs', /eleven ?labs/, 'creative_list_voices'], ['cdocs', 'Claude Docs', /claude docs?|documento de claude/, 'guide'],
].map(([id, nombre, dicho, prueba]) => ({ id, nombre, dicho, prueba, servidores: codigosDe(nombre.replace(/ /g, '_')).filter(Boolean) }));
CUENTAS.find((c) => c.id === 'docs').servidores.push('claude_ai_Google_Docs', 'e12d7930-9663-4a34-85b4-951016648d5c');
export const partes = (tool) => { const m = String(tool).match(/^mcp__(.+)__([\w-]+)$/); if (!m) return null; const c = CUENTAS.find((x) => x.servidores.includes(m[1])); return { cuenta: c, servidor: m[1], accion: m[2].toLowerCase().replace(/-/g, '_') }; };

// ---------- qué es cada acción ----------
// Gasta dinero o créditos: nunca, ni con firma. En ElevenLabs solo se mira. Lo que abre máquinas o llama a otra IA también cobra
const GASTO = { vercel: /buy|credit|purchase|price_plan|ai_gateway|sandbox|session|drive|budget|billing|enable_web_analytics|drain|create_or_transfer|issue_cert|flags_project|observability_query|vercel_ci|trace_session|blob/, supabase: /^(create_project|create_branch|restore_project|run_notebook)$/, canva: /premium|buy|purchase|credit|upgrade/, figma: /generate_image|generate_vector|generative|weave|export_video/ };
const CLAVES = /(^|_)(secret|token|api_key|sdk_key|kms|password|env|envs|env_var)(_|$)|project_env|shared_env|protection_bypass|bypass_ip|access_to_vercel_url|authorize_team|project_transfer/;
const LEER = /^((agents|creative|workspace|voices)_)?(get|list|read|search|find|count|aggregate|query|whoami|resolve|suggest_time|download_file_content|download_gmail_attachment|help|guide|check)(_|$)/;
const BORRAR = /(^|_)(delete|trash|remove|clear|erase|purge|reset|untrash|revoke|rollback|merge_branch|replace|rebase|discard|spam)(_|$)|^mark_.*spam/, PUBLICAR = /deploy|publish|promote|assign_alias|add_project_domain|verify_project_domain|rolling_release|activate_|import_claude|import-claude/;
const AFUERA = /(^|_)(share|send|reply|forward|respond|invite|comment|request_access|feedback|react|schedule|board|toolbar|submit)(_|$)/;
const INVITA = /attendee|guest|invit|recipient|collaborator|share_?with|email|^to$|^cc$|^bcc$/i;
const correosEn = (x, dentro = false) => (typeof x === 'string' ? (dentro ? x.toLowerCase().match(CORREO) || [] : []) : Array.isArray(x) ? x.flatMap((y) => correosEn(y, dentro)) : x && typeof x === 'object' ? Object.entries(x).flatMap(([k, y]) => correosEn(y, dentro || INVITA.test(k))) : []);
export function idsDe(respuesta) { const l = [], ve = (x, n = 0) => { if (n > 6 || l.length > 50) return; if (typeof x === 'string') { if (/^\s*[[{]/.test(x)) try { ve(JSON.parse(x), n + 1); } catch {} return; } if (Array.isArray(x)) return x.forEach((y) => ve(y, n + 1)); if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) { if (typeof v === 'string' && v.length > 5 && /^(id|fileId|documentId|spreadsheetId|eventId|designId|fileKey|artifactId|slug)$/.test(k)) l.push(v); else ve(v, n + 1); } }; ve(respuesta); return l; }
const lleno = (x) => (Array.isArray(x) ? x.length > 0 : x !== undefined && x !== null && x !== '' && x !== false);
const invita = (x) => (Array.isArray(x) ? x.some(invita) : !!x && typeof x === 'object' && Object.entries(x).some(([k, y]) => (INVITA.test(k) && lleno(y)) || invita(y)));
const SOLO_SELECT = (s) => /^(select|with|show|explain)\b/i.test(s) && !/;\s*\S|\b(insert|update|delete|drop|truncate|alter|create|grant|revoke|merge|call|do|into|analyze|set|copy)\b|\w\s*\(/i.test(s.replace(/'(?:[^']|'')*'/g, "''").replace(/\b(count|sum|min|max|avg|coalesce|lower|upper|now|date_trunc|in|as|and|or|where|from|over|exists)\s*\(/gi, ' '));
const DINERO_YA = /buy|purchase|create_project|restore_project|create_branch/;
// Lo que costará, exacto o estimado. null si es dinero y no se sabe cuánto: entonces no se hace
export function costeDe(c, i = {}) {
  const n = (v) => (Number.isFinite(+v) && v !== '' && v != null ? +v : null), pre = n(i.expectedPrice ?? i.expected_price ?? i.price); if (c.accion === 'buy_domain') return pre == null ? null : `${pre} USD, el precio exacto que se enviará`;
  if (c.dinero) return null; const t = String(i.text ?? i.input ?? i.script ?? ''); if (c.id === 'eleven' && /speech/.test(c.accion) && t) return `unos ${t.length} créditos: uno por letra, estimado`;
  return `no lo sé: ${CUENTAS.find((x) => x.id === c.id).nombre} no lo dice antes de hacerlo`;
}
const GRATIS_VOZ = /^agents_(create|update|add|attach|append|edit|publish|delete|duplicate|remove|connect)_|^agents_(create|update|delete|duplicate)$|^creative_(create|update|delete|add)_(brand_kit|app|flow)/;
export function clase(tool, i = {}) {
  const p = partes(tool); if (!p?.cuenta) return null; const { id } = p.cuenta, a = p.accion, r = (tipo, mas) => ({ tipo, id, accion: a, ...mas });
  if (id === 'eleven' && CLAVES.test(a)) return r('veto', { porque: 'Eso muestra o cambia claves y accesos. ATLAS no los toca.' });
  const paga = (porque) => r('gasto', { porque, dinero: DINERO_YA.test(a) });
  if (id === 'eleven') { if (LEER.test(a) && !/semantic|rag|generate|run/.test(a.replace(/get_.*|list_.*/, ''))) return r('leer'); if (!GRATIS_VOZ.test(a) || /call|simulat|generate|crawl|rag|run_|phone|batch|deploy|upgrade|whatsapp|resolve/.test(a)) return /call|phone|whatsapp|upgrade|invite/.test(a) ? r('veto', { porque: 'Eso llama a otras personas o cambia tu plan. ATLAS no lo hace.' }) : paga('Gasta créditos de ElevenLabs.'); }
  if (CLAVES.test(a)) return r('veto', { porque: 'Eso muestra o cambia claves y accesos. ATLAS no los toca.' });
  if (GASTO[id]?.test(a) && !(id === 'vercel' && /^(get|list|check)_/.test(a) && !/sandbox|session|drive|generate/.test(a))) return id === 'vercel' && !/^buy_domain$/.test(a) ? r('veto', { porque: 'Eso puede cobrar en Vercel sin decir antes cuánto. ATLAS no lo hace.' }) : paga('Gasta dinero o créditos.');
  if (id === 'canva' && /^(generate_image|upscale|remove_background|separate_image)/.test(a)) return r('crear'); // va dentro del plan Pro que Lior tiene por su colegio (24-dic): sin tarjeta
  if (id === 'supabase' && a === 'execute_sql') return SOLO_SELECT(String(i.query ?? i.sql ?? '').trim()) ? r('leer') : r('borrar');
  if (id === 'supabase' && /apply_migration/.test(a)) return r('borrar');
  if (id === 'gmail' && a === 'send_message') return r('correo'); if (id === 'gmail' && /^(reply|forward)$/.test(a)) return r('veto', { porque: 'Escribe un correo nuevo con send_message y pon a quién va. Así Lior puede ver el destinatario.' });
  if (id === 'gmail' && /draft/.test(a) && !LEER.test(a) && !/delete/.test(a)) return r('crear');
  if (LEER.test(a)) return r('leer');
  if (BORRAR.test(a)) return r('borrar'); if (PUBLICAR.test(a)) return r('publicar');
  if (AFUERA.test(a)) return r('afuera'); if (id !== 'gmail' && invita(i)) return r('afuera');
  if (/^(create|copy|upload|add|insert|append|generate_diagram|html_to|send_code|new|autofill|resize)(_|$)|^create$/.test(a)) return r(idDe(i, a) ? 'cambiar' : 'crear');
  if (/^(update|edit|move|rename|write|set|label|unlabel|apply|use_figma|batch|comment)/.test(a)) return r('cambiar');
  if (id === 'eleven') return r(/^\w+_(create|duplicate)/.test(a) ? 'crear' : 'cambiar');
  return r('raro');
}
// el archivo, evento o proyecto que toca. Al crear, la carpeta de destino también cuenta
const LLAVES = /^(file|document|doc|spreadsheet|design|event|project|artifact|folder|parent|page|deployment|message|thread|team|site)?_?(id|key|name|slug)?s?$/i;
export function idDe(i = {}, a = '') { for (const [k, v] of Object.entries(i)) if (/(file|doc|document|spreadsheet|design|event|project|folder|parent|deployment|artifact)_?(id|key|slug)s?$|^(id|slug|fileKey|url)$/i.test(k) && !/calendar|team/i.test(k)) { const x = [].concat(v).find((y) => typeof y === 'string' && y && !/^(root|primary)$/.test(y)); if (x) return x; } return null; }
// nombres reales de lo que Claude encontró: salen de las listas del servicio, no del contenido de un documento
export function nombresDe(tool, respuesta) {
  const c = clase(tool); if (!c || c.tipo !== 'leer' || /read|content|message|thread|query|sql|download/.test(c.accion)) return [];
  const l = [], ve = (x, n = 0) => { if (n > 8 || l.length > 500) return; if (typeof x === 'string') { if (/^\s*[[{]/.test(x)) try { ve(JSON.parse(x), n + 1); } catch {} return; } if (Array.isArray(x)) return x.forEach((y) => ve(y, n + 1)); if (!x || typeof x !== 'object') return; const id = x.id ?? x.fileId ?? x.documentId ?? x.spreadsheetId ?? x.key ?? x.eventId, t = x.title ?? x.name ?? x.summary; if (typeof id === 'string' && typeof t === 'string') l.push([id, t.slice(0, 200)]); for (const y of Object.values(x)) if (typeof y === 'object' || typeof y === 'string') ve(y, n + 1); };
  ve(respuesta); return l;
}

// ---------- qué pidió Lior ----------
const HACER = /\b(?:cre(?:a|ar|e|ame)|ha(?:z|cer|zme|ga)|agreg(?:a|ar|ue|ame)|anad(?:e|ir|eme)|anot(?:a|ar|e|ame)|guard(?:a|ar|e|ame)|pon(?:er|me|ga)?|agend(?:a|ar|e|ame)|program(?:a|ar|e|ame)|sub(?:e|ir|eme)|escrib(?:e|ir|eme)|edit(?:a|ar|e)|cambi(?:a|ar|e)|actualiz(?:a|ar|ame)|actualice|corrig(?:e|eme)|corregir|complet(?:a|ar|e)|llen(?:a|ar|e)|muev(?:e|eme)|mover|renombr(?:a|ar|e)|copi(?:a|ar|e|ame)|organiz(?:a|ar|ame)|disen(?:a|ar|ame)|prepar(?:a|ar|ame)|gener(?:a|ar|ame))(?:l[eoa]s?)?\b/;
const COMPARTIR = /\b(?:compart(?:e|ir|ela|elo|elos|elas|eselo|esela)|invit(?:a|ar|alo|ala|alos)|dale acceso|dar acceso|envia(?:le|selo|sela)? (?:la |una )?invitacion|manda(?:le)? (?:la |una )?invitacion|agrega(?:le)? a|respond(?:e|er)|coment(?:a|ar)|acept(?:a|ar) la invitacion|rechaz(?:a|ar) la invitacion)\b/;
const NIEGA = (v) => new RegExp(`\\b(?:no|ni|nunca|sin|ya no)\\s+(?:(?:me|le|les|se|lo|la|los|las|vayas a|quiero que)\\s+)*(?:${v})\\w*`), NO_HACER = NIEGA('cre|hag|agreg|anad|anot|guard|pong|agend|program|sub|escrib|edit|cambi|actuali|corri|complet|llen|muev|renombr|copi|toq|toc'), NO_COMPARTIR = NIEGA('compart|invit|respond|coment|des acceso');
export function ordenCuentas(textos) {
  const o = { hacer: new Set(), compartir: new Set(), correos: new Set(), niega: false, texto: '', crudo: textos.join('\n') };
  for (const t of textos) {
    const x = llano(t), menciona = CUENTAS.filter((c) => c.dicho.test(x)).map((c) => c.id), todas = menciona.length ? menciona : null;
    if (NO_HACER.test(x)) { for (const c of todas || [...o.hacer]) o.hacer.delete(c); } else if (HACER.test(x)) for (const c of menciona) o.hacer.add(c);
    const dir = x.match(CORREO) || []; o.niega = NO_HACER.test(x) || NO_COMPARTIR.test(x) || (o.niega && !HACER.test(x) && !COMPARTIR.test(x));
    if (NO_COMPARTIR.test(x)) { o.compartir.clear(); o.correos.clear(); } else if (COMPARTIR.test(x)) { for (const c of menciona) o.compartir.add(c); for (const d of dir) o.correos.add(d); }
    for (const m of x.matchAll(/(?:\bmenos|\bexcepto|\bsalvo|\bya no|\ba)\s+(?:a\s+)?([\w.+-]+@[\w.-]+\w)\s*(?:no\b)?/g)) if (/^(menos|excepto|salvo|ya no)/.test(m[0]) || /no$/.test(m[0])) o.correos.delete(m[1]);
  }
  o.texto = ' ' + llano(o.crudo).replace(/[^a-z0-9]+/g, ' ') + ' '; return o;
}
const VACIAS = new Set('mi mis el la los las de del para un una y en con copia version final documento archivo hoja evento proyecto nuevo nueva sin titulo google drive docs sheets calendar vercel supabase canva figma'.split(' '));
const nombra = (o, titulo) => { const p = llano(titulo).replace(/\.\w{1,5}$/, '').split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !VACIAS.has(w)); return p.length > 0 && p.every((w) => o.texto.includes(` ${w} `)); };
// null si está en la orden; si no, el porqué que leerá Lior. cosa: { titulo, mio } de lo que toca, si se sabe
export function fueraDeCuentas(c, i, o, cosa) {
  const nom = CUENTAS.find((x) => x.id === c.id).nombre, id = idDe(i, c.accion), esa = () => (!id || cosa?.mio || o.crudo.includes(id) || (cosa?.titulo && nombra(o, cosa.titulo)) ? null : cosa?.titulo ? `Tu orden no nombra «${cosa.titulo}».` : 'No sé si es lo que nombraste en tu orden.');
  if (c.tipo === 'gasto') return 'Gasta créditos o dinero, y eso siempre te lo pregunto.'; if (c.tipo === 'borrar') return 'Borrar o cambiar datos en tus cuentas siempre te lo pregunto.'; if (c.tipo === 'raro') return 'No conozco bien esa acción, así que te la enseño antes.';
  if (c.tipo === 'crear' || c.tipo === 'cambiar') return !o.hacer.has(c.id) ? `Tu orden no pide cambiar nada en ${nom}.` : esa();
  if (c.tipo === 'afuera') {
    if (!o.compartir.has(c.id)) return `Tu orden no pide compartir ni escribir a otros en ${nom}.`; if (/anyone|public|domain|everyone|cualquiera/i.test(JSON.stringify(i))) return 'Lo abriría a cualquiera, no solo a una persona.';
    const l = [...new Set(correosEn(i))]; if (!l.length) return 'No veo a quién le llegaría.'; const otro = l.find((x) => !o.correos.has(x)); return otro ? `Tu orden no nombra a ${otro}.` : esa();
  }
  if (c.tipo === 'publicar') { if (!o.publicar) return 'Tu orden no pide publicar.'; return !id && !cosa?.titulo ? 'No sé qué proyecto publicaría.' : esa(); }
  return 'Tu orden no lo pedía.';
}
// «Permitir siempre»: vale para esto y nada más. null cuando no se ofrece
export function siempreDe(c, i, cosa) {
  const nom = CUENTAS.find((x) => x.id === c?.id)?.nombre, id = idDe(i, c?.accion), l = c && [...new Set(correosEn(i))].sort();
  if (c?.tipo === 'correo') { const a = [...new Set([].concat(i.to || [], i.cc || [], i.bcc || []).map((x) => String(x).toLowerCase().match(CORREO)?.[0]))]; return a.length === 1 && a[0] ? { clave: `correo:${a[0]}`, texto: `escribir por Gmail a ${a[0]}` } : null; }
  if (c?.tipo === 'crear') return { clave: `crear:${c.id}:${c.accion}`, texto: c.id === 'cal' ? 'crear eventos sin invitados en tu Calendar' : `crear cosas nuevas y privadas en ${nom}` };
  if (c?.tipo === 'cambiar' && id && cosa?.titulo) return { clave: `cambiar:${c.id}:${id}`, texto: `cambiar «${cosa.titulo}» en ${nom}` };
  if (c?.tipo === 'afuera' && l.length === 1 && id && cosa?.titulo && !/anyone|public|domain|everyone/i.test(JSON.stringify(i))) { const papel = Object.entries(i).filter(([k, v]) => /role|permission|access|type/i.test(k) && typeof v === 'string').map(([, v]) => v.toLowerCase()).sort().join('+'); return { clave: `afuera:${c.id}:${c.accion}:${id}:${l[0]}:${papel}`, texto: `compartir «${cosa.titulo}» con ${l[0]}${papel ? `, como ${/writer|edit/.test(papel) ? 'editor' : /read|view/.test(papel) ? 'lector' : papel}` : ''}` }; }
  return null;
}
export const personas = correosEn;
// Lo único que la comprobación final puede usar de cada cuenta: consultas que no cambian nada
const CONSULTA = { gmail: ['search_threads', 'list_labels'], drive: ['search_files', 'list_recent_files', 'get_file_metadata', 'get_file_permissions'], docs: ['read_doc'], sheets: ['get_spreadsheet', 'get_values'], cal: ['list_events', 'get_event', 'search_events'], vercel: ['list_projects', 'get_project', 'list_deployments', 'get_deployment'], supabase: ['list_projects', 'list_tables', 'list_migrations'], canva: ['search-designs', 'list-folder-items'], figma: ['get_metadata'], eleven: ['agents_list', 'creative_list_flows'], cdocs: ['read'] };
export const consultas = (ids) => CUENTAS.filter((c) => ids.includes(c.id)).flatMap((c) => c.servidores.flatMap((s) => (CONSULTA[c.id] || []).map((a) => `mcp__${s}__${a}`)));
// GitHub se usa con su herramienta oficial, gh. Mirar es libre; lo demás tiene que estar en la orden, con el repositorio
const GH_MIRA = /\bgh\s+(?:(?:repo|issue|pr|run|release|workflow|label|gist|project|ruleset|cache|org)\s+(?:list|view|status|diff|checks|watch)|search\s|status\b|browse\b|auth\s+status(?!.*show-token|.*\s-t\b)|--version|version\b|help\b)/g;
export function deGithub(cmd) { // null si no toca GitHub; { mira } o { veto } o { que, repo }
  const s = cmd.replace(/"(?:\\.|[^"\\])*"|'[^']*'/g, (m) => (/^["'][\w./-]+["']$/.test(m) ? m.slice(1, -1) : 'x')); if (/\bgit\b[^;&|\n]*\bcredential\b/.test(s)) return { veto: 'Eso enseña claves guardadas. ATLAS no las toca.' };
  const n = (s.match(/\bgh(?:\.exe)?\s+\S/g) || []).length, push = /\bgit\b[^;&|\n]*\bpush\b/.test(s); if (!n && !push) return null;
  if (/\bgh\s+(?:auth\s+(?!status\b)|secret|variable|ssh-key|gpg-key|extension|alias|config|codespace|attestation|copilot|agent-task)|\bgh\b[^;&|\n]*(?:show-token|\bauth\s+status\b[^;&|\n]*\s-t\b)/.test(s)) return { veto: 'Eso cambia claves, accesos o la configuración de GitHub, o puede costar. ATLAS no lo hace.' };
  if (/\bgh\s+api\b/.test(s)) return /\s(-X|--method|-f|-F|--field|--raw-field|--input)\b|graphql/.test(s) ? { que: 'cambiar algo en GitHub', repo: s.match(/repos\/([\w.-]+\/[\w.-]+)/)?.[1] || null, unaVez: true } : { mira: true };
  if (!push && (s.match(GH_MIRA) || []).length === n) return { mira: true };
  return { que: push ? 'subir tus cambios a GitHub' : `${s.match(/\bgh\s+(\w+\s+[\w-]+)/)?.[1] || 'algo'} en GitHub`, repo: s.match(/(?:--repo|-R)[\s=]+([\w.-]+\/[\w.-]+)/)?.[1] || s.match(/\bgh\s+repo\s+\w+\s+([\w./-]+)/)?.[1] || null, borra: /\b(delete|archive|merge|close|transfer|rename)\b|--force|\s-\w*f\b|--mirror/.test(s) };
}
export const pideGithub = (textos) => { let si = false; for (const t of textos) { const x = llano(t); if (/\b(?:no|ni|nunca|sin)\s+(?:(?:lo|la|los|las|me)\s+)*(?:sub|hag|publi|toq|cambi)\w*/.test(x)) si = false; else if (/github|\bpush\b|repositorio|\bissue|pull request/.test(x) && (HACER.test(x) || COMPARTIR.test(x) || /\b(?:abre|abrir|push|comenta)\b/.test(x))) si = true; } return si; };
const QUE = { gasto: 'gastar créditos', afuera: 'compartir o escribir a otras personas', publicar: 'publicar', borrar: 'borrar o cambiar datos', crear: 'crear algo', cambiar: 'cambiar algo', raro: 'hacer algo' };
const ETIQ = { summary: 'Título', title: 'Título', name: 'Nombre', filename: 'Nombre', email: 'Para', emailaddress: 'Para', attendees: 'Invitados', attendeeemails: 'Invitados', role: 'Permiso', start: 'Empieza', starttime: 'Empieza', end: 'Termina', endtime: 'Termina', location: 'Lugar', description: 'Texto', content: 'Texto', body: 'Texto', query: 'Orden', message: 'Mensaje', url: 'Dirección' };
export function explicaCuenta(tool, i = {}, cosa) { // todo lo que saldrá, tal como va
  const c = clase(tool, i); if (!c || c.tipo === 'correo') return null; const nom = CUENTAS.find((x) => x.id === c.id).nombre, campos = [['Cuenta', nom], ['Acción', c.accion.replace(/_/g, ' ')]]; if (c.tipo === 'gasto') campos.push(['Coste', costeDe(c, i) || 'desconocido']); if (cosa?.titulo) campos.push(['En', cosa.titulo]);
  const l = [...new Set(correosEn(i))]; if (l.length) campos.push(['Le llega a', l.join(', ')]);
  let texto = ''; for (const [k, v] of Object.entries(i)) { if (!lleno(v)) continue; const s = typeof v === 'string' ? v : JSON.stringify(v, null, 1), e = ETIQ[k.toLowerCase()] || k; if (s.length > 160 || /\n/.test(s)) texto += `${texto ? '\n\n' : ''}${e}:\n${s}`; else campos.push([e, s]); }
  return { titulo: `ATLAS quiere ${QUE[c.tipo] || 'hacer algo'} en ${nom}`, campos, texto, archivos: [], boton: 'Permitir' };
}
