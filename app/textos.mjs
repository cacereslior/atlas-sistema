// Qué quiso decir Lior con un mensaje, y cómo se explica en el chat lo que hace Claude.
import path from 'node:path';
const llano = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[¡!¿?.,;:]+/g, ' ').replace(/\s+/g, ' ').trim();
const RELLENO = '(?: (?:ya|ahora|ahorita|todo|eso|esto|atlas|por favor|porfa|mismo|el trabajo|lo que haces|este|este chat|el chat|este trabajo|este proyecto|un momento|un rato|lo que estas haciendo))*';
const PARAR = new RegExp(`^(?:no )?(?:para|parar|parate|detente|detener|deten|detenlo|alto|stop|cancela|cancelar|cancelalo|pausa|pausalo|pausar|(?:pon|ponte|ponlo|dejalo|deja|queda|quedate)(?: (?:esto|este chat|el chat|este trabajo))?(?: en)? pausa|haz(?: una)? pausa)${RELLENO}$`);
const SEGUIR = new RegExp(`^(?:ya puedes |puedes |ahora )?(?:continua|continuar|continualo|continue|sigue|seguir|siguele|reanuda|reanudar|reanudalo|retoma|retomar|retomalo)(?: (?:con|trabajando|donde (?:te )?quedaste|desde donde (?:te )?quedaste))*${RELLENO}$`);
export const esSeguir = (t) => SEGUIR.test(llano(t).replace(/^(atlas|oye|hey|si|ok|listo|ya|bueno) /, ''));
// «Para» solo detiene. «Para el lunes hazme una lista» no.
export const esParar = (t) => { const x = llano(t).replace(/^(atlas|oye|hey|no|ya) (?=(para|deten|alto|stop|cancela|pausa|pon|haz|deja|queda))/, ''); return PARAR.test(x); };
// Suena a corrección: se entrega ya. Ante la duda se entrega como «next» y Claude decide; el freno protege igual.
// ---------- Lior quiere ver algo, o decir que sí, antes de que se haga ----------
const MUESTRA = '(?:maquetas?|bocetos?|mock ?ups?|bosquejos?|borradores? visual(?:es)?|disenos? de (?:muestra|prueba|ejemplo))', YA = /\b(?:ya|que) (?:(?:te|me|la|las|lo|los|yo) )*(?:aprobe|elegi|aprobamos|vi|mostraste|ensenaste|hiciste)\b|\baprobad[oa]s?\b/;
const DARSI = '(?:(?:yo |lior )?(?:te |me |lo |la |los |las |le )*(?:diga|digo|apruebe|apruebo|confirme|confirmo|autorice|autorizo|acepte|de (?:el |mi |un )?(?:si|ok|visto bueno|permiso|aprobacion|luz verde)|doy (?:el |mi )?(?:si|ok|visto bueno|permiso)|vea|veo|revise|elija|escoja|avise|responda|conteste))';
const ESPERAS = [new RegExp(`\\besper(?:a|ar|es|ame|e|ando)\\b(?: \\w+){0,3} (?:mi |un |el |tu )?(?:si|ok|aprobacion|confirmacion|visto bueno|permiso|respuesta|autorizacion|decision|luz verde)\\b`), new RegExp(`\\besper(?:a|ar|es|ame|e|ate|arte|ese)\\b(?: \\w+){0,2} (?:hasta |a |para )*(?:que|cuando) ${DARSI}\\b`), new RegExp(`\\b(?:hasta que|solo cuando|solo si|cuando|despues de que|una vez que) ${DARSI}\\b`),
  new RegExp(`\\bsin (?:mi |que yo )(?:si|ok|aprobacion|confirmacion|visto bueno|permiso|autorizacion|${DARSI})\\b`), /\b(?:pide|pideme|pidas|pedir|pedirme)(?: \w+){0,2} (?:permiso|aprobacion|confirmacion|autorizacion|visto bueno)\b/, /\b(?:pregunt|consult|ensen|muestr|avis)\w*me\b(?: \w+){0,8} (?:antes|primero)\b/, /\b(?:antes|primero)\b(?: \w+){0,9} (?:me (?:preguntas|consultas|ensenas|muestras|avisas|dices)|(?:pregunta|consulta|ensena|muestra|avisa|di)(?:me|melo|mela|melos|melas))\b/, /\bprimero (?:quiero|quisiera|necesito|dejame|deja que) (?:\w+ )?(?:ver|vea|revisar|elegir|aprobar)\w*/, /\b(?:quiero|dejame|prefiero) (?:ver|revisar|aprobar|elegir)\w*(?: \w+){0,4} (?:antes|primero)\b/, /\bno (?:empieces|construyas|hagas|sigas|avances|comiences|lo hagas|la hagas|cambies|instales)\b(?: \w+){0,5} (?:todavia|aun)\b/];
export function pideEspera(t) {
  const x = llano(t); if (!x) return false; if (ESPERAS.some((r) => r.test(x)) && !/\b(?:no|sin) (?:tienes que |hace falta |necesitas |hay que )?(?:me )?(?:esper\w*|pedir\w*|pidas|preguntar\w*|preguntes|consult\w*)\b(?!.*\b(?:pero|salvo|excepto)\b)/.test(x)) return true;
  const m = [...x.matchAll(new RegExp('\\b' + MUESTRA + '\\b', 'g'))]; return m.some((k) => !/\b(?:sin|no|ni|nada de)(?: \w+){0,3} $/.test(x.slice(0, k.index))) && !YA.test(x);
}
// Un sí claro: solo palabras de aprobar o de elegir una muestra. Cualquier otra cosa («sí, pero en azul», «hazla más grande») es un cambio y se sigue esperando
const DICE_SI = /^(?:si+|sip|claro|dale|adelante|apruebo|aprobad[oa]s?|acuerdo|perfect[oa]|listo|ok|okey|vale|hazl[oa]s?|construye(?:l[oa]s?)?|empieza|empezar|sigue|continua|procede)$/;
const ACOMPANA = /^(?:atlas|oye|hey|bueno|muy|bien|genial|excelente|gracias|por|favor|porfa|de|me|gusta|gustan|gusto|encanta|encanto|la|el|lo|las|los|a|con|y|ya|ahora|asi|esa|ese|eso|esta|este|tal|cual|como|entonces|tod[oa]s?|amb[oa]s|opcion|maqueta|diseno|version|muestra|imagen|numero|juego|pagina|elijo|escojo|prefiero|quiero|\d|un[oa]|dos|tres|cuatro|primer[oa]?|segund[oa]|tercer[oa]?|cuart[oa]|ultim[oa])$/;
export function esSi(t) { const l = llano(t).split(/[^a-z0-9]+/).filter(Boolean); return !/[?¿]/.test(t) && l.length > 0 && l.length <= 25 && l.some((x) => DICE_SI.test(x)) && l.every((x) => DICE_SI.test(x) || ACOMPANA.test(x)); }
export const corrige = (t) => /^(mejor|no |espera|cambia|cancela|corrige|corrijo|en vez|ya no|detente|deten|para de|deja de|a (esa|ese|esos|esas|\S+) no)/.test(llano(t) + ' ');

const corto = (t, n = 90) => { t = String(t ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const SERVICIOS = [[/gmail/i, 'gmail', 'Gmail'], [/claude_ai_Claude_Docs|1a59c906/i, 'cdocs', 'Claude Docs'], [/google_docs|e12d7930/i, 'docs', 'Google Docs'], [/sheets|10073123/i, 'sheets', 'Google Sheets'], [/vercel|48dc0551/i, 'vercel', 'Vercel'], [/supabase|1c3f6bf1/i, 'supabase', 'Supabase'], [/canva|426d4b87/i, 'canva', 'Canva'], [/figma|4464d946/i, 'figma', 'Figma'], [/elevenlabs|116503f7/i, 'eleven', 'ElevenLabs'], [/drive/i, 'drive', 'Google Drive'], [/calendar/i, 'cal', 'Calendar'], [/classroom/i, 'class', 'Classroom'], [/github/i, 'github', 'GitHub'], [/chrome|browser/i, 'nav', 'Chrome'], [/blender/i, 'blender', 'Blender']];
const VERBOS = { Read: 'Lee', Write: 'Escribe', Edit: 'Cambia', NotebookEdit: 'Cambia', Glob: 'Busca archivos', Grep: 'Busca en archivos' };
// Lee, busca o crea archivos con un comando: en el chat sale como «Tus archivos» o «Cerebro», no como «Tu PC»
const DE_ARCHIVOS = /(^|[;&|(\n]\s*)(cat|ls|head|tail|less|grep|rg|find|sed|awk|wc|cp|mv|mkdir|touch|tee|dir|type|Get-Content|Get-ChildItem|Select-String|Set-Content|Out-File|New-Item|Copy-Item)\b/i;
function deComando(c, cerebro, raiz) {
  const sin = c.replace(/(<<-?\s*["']?(\w+)["']?[^\n]*\n)[\s\S]*?\n\s*\2\b/g, '$1'), d = sin.match(/(?:^|[^>&\d])>>?\s*("[^"\n]+"|'[^'\n]+'|[^\s;&|<>"']+)/)?.[1]?.replace(/^["']|["']$/g, '');
  let ruta = d && !/[$`*]|^\/dev\//.test(d) && raiz && !/(^|[\s;&|(])cd\s/.test(sin) ? path.resolve(raiz, d.replace(/^\/([a-z])\//i, '$1:/')) : null;
  if (!ruta && !DE_ARCHIVOS.test(sin) && !(d && !/^\/dev\/|^\$null|^nul$/i.test(d))) return null;
  const c2 = cerebro && (sin.toLowerCase().includes('cerebro')); return { con: c2 ? 'cerebro' : 'archivos', titulo: c2 ? 'Cerebro' : 'Tus archivos', ...(ruta && { ruta }) };
}
export function describir(nombre, e = {}, cerebro, raiz) {
  if (/^(ToolSearch|TodoWrite|Task(Create|Update|List|Get)|Skill|EnterPlanMode|ExitPlanMode|StructuredOutput)$/.test(nombre)) return null;
  if (VERBOS[nombre]) {
    const r = e.file_path || e.notebook_path || e.path || '', c = cerebro && path.resolve(r || '.').toLowerCase().startsWith(path.resolve(cerebro).toLowerCase());
    return { con: c ? 'cerebro' : 'archivos', titulo: c ? 'Cerebro' : 'Tus archivos', que: r && !/^G/.test(nombre) ? `${VERBOS[nombre]} ${path.basename(r)}` : `${VERBOS[nombre]}: ${corto(e.pattern, 50)}`, ...(/Write|Edit/.test(nombre) && r && { ruta: path.resolve(r) }) };
  }
  if (nombre === 'Bash' || nombre === 'PowerShell') {
    if (/mensaje\.mjs|condiciones\.mjs"? (anotar|esperar|plan|hecho|publicar|agenda|ficha|estudio)/.test(e.command)) return null; if (/condiciones\.mjs"? revisar/.test(e.command)) return { con: 'claude', titulo: 'Comprobación', que: 'Comprueba el resultado' };
    const g = /\b(git push|gh )/.test(e.command);
    const b = /\bblender(\.exe)?\b/i.test(e.command), a = !g && !b && deComando(String(e.command || ''), cerebro, raiz);
    return { con: g ? 'github' : b ? 'blender' : 'pc', titulo: g ? 'GitHub' : b ? 'Blender' : 'Tu PC', ...a, que: corto(e.description || e.command) };
  }
  if (nombre === 'WebSearch') return { con: 'web', titulo: 'Internet', que: `Busca: ${corto(e.query, 70)}` };
  if (nombre === 'WebFetch') { let h = ''; try { h = new URL(e.url).host; } catch {} return { con: 'web', titulo: 'Internet', que: `Lee ${h || 'una página'}` }; }
  if (nombre === 'Agent' || nombre === 'Task') return { con: 'claude', titulo: 'Ayudante de Claude', que: corto(e.description) };
  const m = nombre.match(/^mcp__(.+)__([\w-]+)$/);
  if (m) { const s = SERVICIOS.find(([r]) => r.test(m[1])), quien = [].concat(e.to || []).join(', '); return { con: s?.[1] || 'otro', titulo: s?.[2] || m[1].replace(/^claude_ai_/, '').replace(/_/g, ' '), que: /send|reply|forward/.test(m[2]) && quien ? `Escribe a ${quien}` : corto(m[2].replace(/[_-]/g, ' ')), ...(s?.[1] === 'gmail' && /linkedin/i.test(JSON.stringify(e)) && !/send|reply|forward/.test(m[2]) && { tambien: 'linkedin' }) }; }
  return { con: 'claude', titulo: 'Claude', que: nombre };
}
// Lo que lee Lior antes de firmar sale de la acción real, no de lo que cuente Claude
export function explicar(nombre, e = {}, frase) {
  const campos = [];
  const pon = (k, v) => { if (v !== undefined && v !== null && String(v).length) campos.push([k, String(v)]); };
  if (/__(send_message|reply|forward|create_draft)$/.test(nombre)) {
    pon('Para', [].concat(e.to || []).join(', ')); pon('Copia', [].concat(e.cc || []).join(', ')); pon('Copia oculta', [].concat(e.bcc || []).join(', ')); pon('Asunto', e.subject);
    return { titulo: 'ATLAS quiere escribir un correo', campos, texto: e.body || e.forwardText || String(e.htmlBody || '').replace(/<[^>]+>/g, ' ') || '', archivos: (e.attachments || []).map((a) => a.filename || 'archivo sin nombre'), boton: 'Enviar' };
  }
  if (nombre === 'Bash' || nombre === 'PowerShell') return { titulo: frase || 'ATLAS quiere ejecutar esto en tu PC', campos: e.description && !frase ? [['Para qué', e.description]] : [], codigo: e.command, archivos: [], boton: 'Permitir' };
  if (/^(Write|Edit)$/.test(nombre)) return { titulo: frase || `ATLAS quiere ${nombre === 'Write' ? 'escribir' : 'cambiar'} un archivo`, campos: [['Archivo', e.file_path]], codigo: String(e.content ?? e.new_string ?? '').slice(0, 4000), archivos: [], boton: 'Permitir' };
  return { titulo: frase || `ATLAS quiere usar ${nombre.replace(/^mcp__(claude_ai_)?/, '').replace(/__/g, ': ').replace(/_/g, ' ')}`, campos: [], codigo: JSON.stringify(e, null, 2).slice(0, 6000), archivos: [], boton: 'Permitir' };
}
