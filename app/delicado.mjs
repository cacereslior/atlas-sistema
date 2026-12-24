// Acciones delicadas: el programa escribe la frase que lee Lior a partir de la acción real.
// revisar() devuelve null (nada delicado), { frase } (preguntar) o { rechazo } (Claude debe pedirlo de forma más simple).
import { codigosDe } from './conexiones.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const norma = (p) => path.resolve(p).replace(/\\/g, '/').toLowerCase();
const dentro = (p, d) => norma(p) === norma(d) || norma(p).startsWith(norma(d) + '/');
export const rutaReal = (p) => { let b = p, resto = ''; while (!fs.existsSync(b)) { const q = path.dirname(b); if (q === b) return p; resto = path.join(path.basename(b), resto); b = q; } return path.join(fs.realpathSync.native(b), resto); };

// Convierte lo escrito en una ruta exacta; null si no se puede saber
export function resolver(x, c, cwd, valores) {
  let p = x.replace(/["']/g, ''), seguro = !x.includes("'") || !x.includes('$');
  p = p.replace(/\$\{?([A-Za-z_]\w*)\}?/g, (todo, k) => (valores[k]?.length === 1 ? valores[k][0] : todo));
  if (/[$`(]/.test(p) || /(^|[\\/])\.\.([\\/]|$)/.test(p) || /^~/.test(p)) seguro = false;
  if (/^\/[a-z]\//i.test(p)) p = `${p[1]}:${p.slice(2)}`;
  if (!/^[a-z]:[\\/]/i.test(p) && /(^|[\s;&|(])(cd|pushd|Set-Location|sl)\s/i.test(c)) seguro = false;
  return { p, f: seguro ? path.resolve(cwd || '.', p) : null };
}
export function esTemporal(f, p, temporal) {
  if (!f || !temporal || norma(f) === norma(temporal)) return false;
  const t = rutaReal(path.resolve(temporal)), q = rutaReal(f.replace(/[\\/][^\\/]*[*?].*$/, ''));
  return dentro(q, t) && (norma(q) !== norma(t) || /[*?]/.test(p));
}
// Tapa lo escrito entre comillas y los textos <<FIN que solo se guardan en un archivo, sin mover las posiciones
export const tapar = (c) => c.replace(/(<<-?\s*["']?(\w+)["']?[^\n]*\n)([\s\S]*?)(?=\n\s*\2\b|$)/g, (todo, a, _, b, sitio, entero) => (/(^|[\s;&|(\/])(bash|sh|zsh|cmd|powershell|pwsh)(\.exe)?(\s|$)/i.test(entero.slice(entero.lastIndexOf('\n', sitio) + 1, sitio)) ? todo : a + '_'.repeat(b.length)))
  .replace(/'[^']*'|"(?:\\.|[^"\\])*"/g, (q) => q[0] + '_'.repeat(q.length - 2) + q[0]);
export const enOrden = (tapado, sitio, verbo) => EN_ORDEN.test(tapado.slice(0, sitio)) && tapado.startsWith(verbo, sitio); // no dentro de un texto
const EN_ORDEN = /(^|[\n;&|({]|\b(?:do|then|else|sudo|env|command|time)\s)\s*$/;

export const trozos = (cola) => (cola.match(/(?:"[^"]*"|'[^']*'|[^\s"'])+/g) || []).filter((x) => !/^\d*[<>]/.test(x));
export function variables(c) {
  const valores = {};
  for (const [, k, v] of c.matchAll(/(?:^|[\s;&(])\$?([A-Za-z_]\w*)\s*=\s*("[^"\n]*"|'[^'\n]*'|[^\s;&|)]*)/g)) (valores[k] ??= []).push(v.replace(/^["']|["']$/g, ''));
  return valores;
}

// Lista lo que un comando borraría o reemplazaría, sin contar lo que está de verdad dentro de la carpeta temporal propia
export function borrados(comando, cwd, temporal) {
  const c = String(comando || ''), tapado = tapar(c);
  const valores = variables(c), lista = [];
  const esOpcion = (x) => /^-/.test(x) || /^\/[a-z]$/i.test(x);
  for (const m of c.matchAll(/(^|[\s;&|({"'`])(rm|rmdir|rd|del|erase|Remove-Item|ri|unlink|shred|truncate|Clear-Content|clc)(?:\.exe)?\s+([^;&|\n)]*)/gi)) {
    const [, antes, verbo, cola] = m, v = verbo.toLowerCase(), partes = trozos(cola), opciones = partes.filter(esOpcion).join(' ');
    const fuerte = (v === 'rm' && /-\w*[rf]|--recursive|--force/i.test(opciones)) || (['del', 'erase'].includes(v) && /\/s|-r|-f/i.test(opciones)) || ['rmdir', 'rd', 'remove-item', 'ri'].includes(v);
    // Sin opciones, la palabra puede ser parte de un texto ("borra del menú"): solo cuenta si es la orden
    if (!fuerte && !enOrden(tapado, m.index + antes.length, verbo)) continue;
    for (const x of partes.filter((y, n) => !esOpcion(y) && !(v === 'truncate' && /^(-s|--size)$/.test(partes[n - 1])))) {
      const { p, f } = resolver(x, c, cwd, valores);
      if (esTemporal(f, p, temporal)) continue;
      const exacta = f && !/[*?]/.test(p) ? f : null;
      if (exacta && !fuerte && !fs.existsSync(exacta) && vaSolo(c)) continue; // no hay nada que perder
      if (exacta && fs.existsSync(exacta) && fs.lstatSync(exacta).isFile() && hayCopia(rutaReal(exacta))) continue; // un archivo que Git puede devolver
      lista.push({ texto: p, ruta: exacta });
    }
  }
  // Mover o copiar encima de algo que ya existe
  for (const m of c.matchAll(/(^|[\s;&|({])(mv|cp|move|copy|Move-Item|Copy-Item|mi|cpi)(?:\.exe)?\s+([^;&|\n)]*)/gi)) {
    if (!enOrden(tapado, m.index + m[1].length, m[2])) continue;
    const partes = trozos(m[3]), nombradas = {}; let sueltas = [];
    if (partes.some((x) => /^(-n|--no-clobber|--help|--version)$/.test(x))) continue;
    for (let n = 0; n < partes.length; n++) {
      const k = partes[n].match(/^-(Path|LiteralPath|Destination|t|-target-directory)$/i);
      if (k) nombradas[/^(d|t|-t)/i.test(k[1]) ? 'a' : 'de'] = partes[++n]; else if (!esOpcion(partes[n])) sueltas.push(partes[n]);
    }
    const a = nombradas.a ?? sueltas.pop(); if (nombradas.de) sueltas = [nombradas.de]; if (!a || !sueltas.length) continue;
    // Un único "cd <ruta>" antes de la orden se entiende; varios, no
    const cds = [...tapado.matchAll(/(^|[\n;&|(]\s*)(cd|pushd|Set-Location|sl)\s+/gi)], cd = cds.length === 1 && cds[0].index < m.index ? c.slice(cds[0].index + cds[0][0].length).match(/^("[^"\n]+"|'[^'\n]+'|[^\s;&|]+)/)?.[1] : null;
    const base = cd ? resolver(cd, '', cwd, valores).f : cwd, ver = (x) => resolver(x, cd && base ? '' : c, base, valores);
    const d = ver(a); if (esTemporal(d.f, d.p, temporal)) continue;
    if (!d.f || /[*?]/.test(d.p)) { lista.push({ texto: d.p, ruta: null, sobre: true }); continue; }
    const carpeta = fs.existsSync(d.f) && fs.statSync(d.f).isDirectory();
    if (!fs.existsSync(d.f)) continue;
    for (const x of sueltas) {
      const o = ver(x); let nombres = [path.basename(o.p)];
      if (carpeta && /[*?]/.test(nombres[0])) {
        const dir = o.f && path.dirname(o.f), r = new RegExp('^' + nombres[0].replace(/[.+^$()|[\]{}\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i');
        nombres = dir && fs.existsSync(dir) ? fs.readdirSync(dir).filter((y) => r.test(y)) : null;
      } else if (carpeta && /[$`]/.test(nombres[0])) nombres = null;
      else if (carpeta && ['.', ''].includes(nombres[0])) nombres = null;
      if (!nombres) { lista.push({ texto: o.p, ruta: null, sobre: true }); continue; }
      for (const y of carpeta ? nombres : ['']) {
        const ruta = path.join(d.f, y);
        if (!fs.existsSync(ruta) || (o.f && norma(o.f) === norma(ruta)) || (fs.statSync(ruta).isFile() && !fs.statSync(ruta).size) || hayCopia(rutaReal(ruta))) continue;
        lista.push({ texto: ruta, ruta, sobre: true });
      }
    }
  }
  return lista;
}

const git = (dir, ...a) => spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8', windowsHide: true, timeout: 8000 });
function contar(d) {
  let n = 0; const pila = [d];
  while (pila.length && n < 5000) for (const x of fs.readdirSync(pila.pop(), { withFileTypes: true })) { if (x.isDirectory()) pila.push(path.join(x.parentPath ?? x.path, x.name)); else n++; }
  return n;
}
// Hay copia si Git ya guardó todo lo que se borra y el propio repositorio queda fuera de lo borrado
export function copiaEnGit(ruta) { return hayCopia(ruta); }
function hayCopia(ruta) {
  const base = path.dirname(ruta), r = git(base, 'rev-parse', '--show-toplevel');
  if (r.status !== 0 || fs.existsSync(path.join(ruta, '.git'))) return false;
  const s = git(base, 'status', '--porcelain', '--ignored', '--', ruta), l = git(base, 'ls-files', '--', ruta);
  return s.status === 0 && !s.stdout.trim() && !!l.stdout.trim();
}
const cuantos = (n) => (n >= 5000 ? 'Tiene más de 5000 archivos' : n === 0 ? 'Está vacía' : `Tiene ${n} archivo${n === 1 ? '' : 's'}`);

const VERBO_SOLO = /^(rm|rmdir|rd|del|erase|Remove-Item|ri|unlink|shred|truncate|Clear-Content|clc|mv|cp|move|copy|Move-Item|Copy-Item|mi|cpi)(\.exe)?\s/i;
const sinComillas = (c) => c.replace(/'[^']*'/g, "''").replace(/"(?:\\.|[^"\\$`])*"/g, '""');
const vaSolo = (c) => !/[;&|<>`\n\r(){}$]/.test(sinComillas(c.trim()));
const SEPARA = 'Una acción delicada va sola: repite solo esa parte, en su propio comando, con la ruta completa y sin variables, comodines ni otros comandos.';

function deBorrar(lista, comando) {
  if (!vaSolo(comando) || !VERBO_SOLO.test(comando.trim())) return { rechazo: `Este comando borra o reemplaza algo sin copia y además hace otras cosas. ${SEPARA}` };
  if (lista.some((x) => !x.ruta)) return { rechazo: `No puedo saber con exactitud qué se borraría o reemplazaría. ${SEPARA}` };
  if (lista.length > 3) return { rechazo: 'Borra o reemplaza como máximo tres cosas por comando, para que Lior pueda leerlas.' };
  const frases = [];
  for (const { ruta } of lista) {
    if (!fs.existsSync(ruta)) return { rechazo: `No existe ${ruta}: no hay nada que borrar.` };
    const real = rutaReal(ruta), enlace = fs.lstatSync(ruta).isSymbolicLink();
    const esCarpeta = !enlace && fs.statSync(real).isDirectory();
    const copia = !enlace && hayCopia(real);
    frases.push(`${enlace ? 'el acceso' : esCarpeta ? 'la carpeta' : 'el archivo'} "${path.basename(real)}" (${enlace ? ruta : real}). ${esCarpeta ? `${cuantos(contar(real))} y ` : ''}${copia ? 'hay copia en Git' : 'no encontré otra copia: no se podrá recuperar'}`);
  }
  const sobre = lista.every((x) => x.sobre);
  return { frase: `ATLAS quiere ${sobre ? 'REEMPLAZAR' : 'BORRAR'} ${frases.join('. También ')}.${sobre ? ' El contenido actual se cambia por otro.' : ''}` };
}

const OPACO = [
  /\bfind\b[^;|&\n]*\s-(delete\b|exec(dir)?\s+(rm|del)\b)/i, /\bxargs\b[^;|&\n]*\b(rm|rmdir|del|Remove-Item)\b/i, /\bgit\s+(-C\s+\S+\s+)?clean\b[^;|&\n]*-\w*f/i,
  /\brobocopy\b[^;|&\n]*\/(mir|purge)\b/i, /\b(Clear-RecycleBin|Format-Volume|diskpart|sdelete)\b/i, /\[(System\.)?IO\.(File|Directory)\]::Delete/i,
  /\b(node|bun|deno|python3?|py)(\.exe)?\s[^\n]*?(-e|-c|--eval|-p|<<-?\s*["']?\w+)[\s\S]*?(rmSync|rmdirSync|unlinkSync|truncateSync|renameSync|\.rm\(|\.unlink\(|\.rename\(|rmtree|os\.(remove|removedirs|rmdir|unlink|replace|rename)\b|shutil\.move)/i,
  /\b(perl|ruby)(\.exe)?\s[^\n]*?-\w*e\s[\s\S]*?(unlink|rmtree|File\.delete|rename)/i, /\b(bash|sh|cmd|powershell|pwsh)(\.exe)?\s+(-\w+\s+|\/)*(-l?c|-Command|\/c|c)(?=[\s"'])[^\n]*?(^|[\s"';&|(])(rm|del|erase|unlink|mv|move|Move-Item|Remove-Item)\s/i,
  /\brsync\b[^;|&\n]*--delete/i,
];
const palabra = (c, r) => c.match(r)?.slice(1).find(Boolean)?.replace(/^["']|["']$/g, '');

function deTerminal(e, comando, cwd, temporal, copias) {
  // Con copias activas, reemplazar un archivo conocido no se pregunta aquí: copias.mjs guarda antes la versión actual
  const lista = borrados(comando, cwd, temporal).filter((x) => !(copias && x.sobre && x.ruta && fs.statSync(x.ruta).isFile()));
  if (lista.length) return deBorrar(lista, comando);
  const s = sinComillas(comando);
  if (/(^|[;&|(]\s*|\s(?:start|Start-Process|call|exec)\s+)["']?(?:\S*[\\/])?claude(\.exe|\.cmd)?["']?(\s+(?!--version|--help|doctor|update)|$)/im.test(s)) return { rechazo: 'ATLAS no abre otras conversaciones de Claude desde un comando: una de ellas podría hacerse pasar por Lior.' };
  if (OPACO.some((r) => r.test(comando))) return { rechazo: `Así no puedo explicarle a Lior qué se borraría. Usa "rm -r <ruta completa>" para cada cosa. ${SEPARA}` };
  const delicada = (r) => r.test(s);
  const sola = (f) => (vaSolo(comando) ? f() : { rechazo: SEPARA });
  if (delicada(/\bgit\b[^;&|\n]*\breset\b[^;&|\n]*--hard/)) return sola(() => {
    const dir = path.resolve(cwd || '.', palabra(comando, /\s-C\s+("[^"]+"|'[^']+'|\S+)/) || '.').replace(/^\\([a-z])\\/i, '$1:\\');
    const st = git(dir, 'status', '--porcelain', '-uno');
    if (st.status !== 0) return { rechazo: 'No pude ver qué cambios se perderían. Usa la ruta completa del proyecto.' };
    const n = st.stdout.split('\n').filter(Boolean).length;
    return { frase: `ATLAS quiere BORRAR los cambios sin guardar del proyecto "${path.basename(dir)}" (${n} archivo${n === 1 ? '' : 's'}) y volver a una versión anterior. Los cambios sin guardar no se podrán recuperar.` };
  });
  if (delicada(/\bgit\b[^;&|\n]*\b(restore\b(?![^;&|\n]*--staged)|checkout\b[^;&|\n]*\s(--|\.)(\s|$)|checkout\b[^;&|\n]*\s(-f|--force)\b)/)) {
    const dir = path.resolve(cwd || '.', palabra(comando, /\s-C\s+("[^"]+"|'[^']+'|\S+)/) || '.').replace(/^\\([a-z])\\/i, '$1:\\');
    const st = /(^|[\s;&|(])cd\s/.test(s) ? null : git(dir, 'status', '--porcelain', '-uno'), n = st?.status === 0 ? st.stdout.split('\n').filter(Boolean).length : -1;
    if (n !== 0) return sola(() => (n < 0 ? { rechazo: 'No pude ver qué cambios se perderían. Usa git -C <ruta completa del proyecto>.' } : { frase: `ATLAS quiere DESCARTAR cambios sin guardar del proyecto "${path.basename(dir)}" (hay ${n} archivo${n === 1 ? '' : 's'} con cambios). No se podrán recuperar.` }));
  }
  if (delicada(/\bgit\b[^;&|\n]*\bstash\s+(drop|clear)\b/)) return sola(() => ({ frase: 'ATLAS quiere BORRAR cambios que tenía apartados en Git (stash). Puede que no se recuperen.' }));
  if (delicada(/\bgit\b[^;&|\n]*\bpush\b[^;&|\n]*(\s-\w*f\b|--force|--mirror|--delete|\s\+\S)/)) return sola(() => ({ frase: 'ATLAS quiere BORRAR versiones guardadas en GitHub y poner otras en su lugar (git push forzado). Lo reemplazado no siempre se puede recuperar.' }));
  if (delicada(/\bgh\s+repo\s+delete\b/)) return sola(() => { const n = palabra(comando, /repo\s+delete\s+([^\s-]\S*)/); return n ? { frase: `ATLAS quiere BORRAR de GitHub el repositorio "${n}". No se puede deshacer.` } : { rechazo: 'Escribe el nombre completo del repositorio.' }; });
  if (delicada(/\bgh\s+repo\s+create\b/)) return sola(() => { const n = palabra(comando, /repo\s+create\s+([^\s-]\S*)/); const pub = /--public\b/.test(s), pri = /--private\b/.test(s); return n && pub !== pri ? { frase: pub ? `ATLAS quiere PUBLICAR en GitHub el repositorio "${n}". Cualquiera podrá verlo. Se puede volver privado después.` : `ATLAS quiere CREAR en GitHub el repositorio privado "${n}". Solo tú podrás verlo.` } : { rechazo: 'Escribe el nombre y --public o --private.' }; });
  if (delicada(/\bgh\s+repo\s+edit\b[^;&|\n]*--visibility/)) return sola(() => { const v = palabra(comando, /--visibility[\s=]+(\S+)/), n = palabra(comando, /repo\s+edit\s+([^\s-]\S*)/); return n ? { frase: v === 'public' ? `ATLAS quiere PUBLICAR el repositorio "${n}". Cualquiera podrá verlo.` : `ATLAS quiere CAMBIAR el repositorio "${n}" a ${v}.` } : { rechazo: 'Escribe el nombre completo del repositorio.' }; });
  if (delicada(/\b(npm|pnpm|yarn|bun)\s+publish\b|\b(vercel|netlify|surge|wrangler|firebase|gh-pages)\b[^;&|\n]*(--prod|\bdeploy\b|\bpublish\b)|\bgh\s+release\s+create\b/)) return sola(() => ({ frase: `ATLAS quiere PUBLICAR en internet el proyecto "${path.basename(cwd || '')}". Cualquiera con la dirección podrá verlo.` }));
  if (delicada(/\bgh\s+(issue|pr)\s+(comment|create|review)\b|\bSend-MailMessage\b/)) return sola(() => { const t = palabra(comando, /(?:--body|-b)[\s=]+("(?:\\.|[^"\\])*"|'[^']*')/); return t ? { frase: `ATLAS quiere ESCRIBIR en GitHub${palabra(comando, /(?:--repo|-R)[\s=]+(\S+)/) ? `, en ${palabra(comando, /(?:--repo|-R)[\s=]+(\S+)/)}` : ''}: "${t}". Otras personas pueden leerlo.` } : { rechazo: 'Pon el texto completo en --body, para que Lior pueda leerlo.' }; });
  return null;
}

// En estas conexiones casi todo cambia páginas o servicios en vivo: solo se deja pasar la lectura
const SOLO_LEER = codigosDe('Vercel', 'Supabase');
const sinHtml = (h) => String(h).replace(/<(br|\/p|\/div|\/li)[^>]*>/gi, '\n').replace(/<[^>]+>/g, '').trim();
function deServicio(e) {
  const m = e.tool_name.match(/^mcp__(.+)__([\w-]+)$/); if (!m) return null;
  const [, servidor, accion] = m, i = e.tool_input || {};
  if (/^(hearthbot|Claude_Browser|claude-in-chrome|computer-use|ccd_|visualize|terminal|claude-code-remote|mcp-registry|scheduled-tasks|claude-artifacts)/.test(servidor)) return null;
  if (['send_message', 'reply', 'forward'].includes(accion) && ('to' in i || 'body' in i || 'htmlBody' in i || 'draftId' in i || 'messageId' in i)) {
    const quien = [...(i.to || []), ...(i.cc || []).map((x) => `${x} (copia)`), ...(i.bcc || []).map((x) => `${x} (copia oculta)`)];
    if (i.draftId) return { rechazo: 'Un borrador no le deja ver a Lior el texto. Envíalo con destinatario, asunto y texto completos.' };
    if (!quien.length || i.replyAll) return { rechazo: 'Escribe en "to" y "cc" a quién va, sin replyAll, para que Lior lo vea.' };
    if (accion === 'forward' && !i.forwardText && !i.htmlBody) return { rechazo: 'Agrega en forwardText qué correo se reenvía y qué contiene.' };
    if (i.body && i.htmlBody && sinHtml(i.htmlBody).replace(/\s+/g, ' ') !== i.body.trim().replace(/\s+/g, ' ')) return { rechazo: 'body y htmlBody dicen cosas distintas. Usa solo uno.' };
    const texto = i.body || i.forwardText || (i.htmlBody && sinHtml(i.htmlBody));
    if (!texto) return { rechazo: 'Falta el texto del mensaje.' };
    const adj = (i.attachments || []).map((a) => a.filename || 'archivo sin nombre');
    return { frase: `ATLAS quiere ESCRIBIR A ${quien.join(', ')}${accion === 'forward' ? ' y reenviarle un correo' : ''}. No se puede deshacer.\n${i.subject ? `Asunto: ${i.subject}\n` : ''}Texto: ${texto}${adj.length ? `\nAdjuntos: ${adj.join(', ')}` : ''}` };
  }
  if (/^((agents|creative|slack|weave|voices|workspace)_)?(get|list|read|search|find|count|query|describe)([_-]|$)/i.test(accion) && !/(^|[_-])(delete|send|share|publish)([_-]|$)/i.test(accion)) return null;
  // Base de datos: leer no molesta; cambiar algo se pregunta con la orden completa a la vista
  if (accion === 'execute_sql' || accion === 'apply_migration') {
    const sql = String(i.query ?? i.sql ?? '').trim();
    if (accion === 'execute_sql' && /^(select|with|show|explain)\b/i.test(sql) && !/;\s*\S|\b(insert|update|delete|drop|truncate|alter|create|grant|revoke|merge|call|do|into|analyze)\b|\w\s*\(/i.test(sql.replace(/\b(count|sum|min|max|avg|coalesce|lower|upper|now|date_trunc|in|as|and|or|where|from|over|exists)\s*\(/gi, ' '))) return null;
    return sql ? { frase: `ATLAS quiere CAMBIAR o consultar la base de datos${i.project_id ? ` del proyecto ${i.project_id}` : ''}. Si borra datos, puede que no se recuperen.\nOrden: ${sql}` } : { rechazo: 'Falta la orden completa para que Lior la vea.' };
  }
  if (/event$/.test(accion) && Object.entries(i).some(([k, x]) => /attendee|guest|invit/i.test(k) && (Array.isArray(x) ? x.length : x))) return { rechazo: 'Con invitados, el calendario les manda un correo. Crea el evento sin invitados y dile a Lior a quién invitar.' };
  if (/(^|[_-])(delete|trash|remove|erase|purge|clear|publish|deploy|share|send|reply|forward|comment|schedule|respond|invite|buy|purchase|pay|transfer|outbound|submit|reset|merge|pause|promote|rollback|revoke)([_-]|$)|create_deployment|assign_alias|add_project_domain|replace_domain_dns|board_(thread|message)$|^request_access$/i.test(accion)
    || (SOLO_LEER.includes(servidor) && !/^(aggregate|filter|generate_typescript|artifact_query|git_namespaces|wait_for|web_fetch)/.test(accion)))
    return { rechazo: `No sé explicarle a Lior en una frase qué haría "${accion}". No lo hagas: dile a Lior qué hace falta y que lo haga él, o que pida agregarlo a ATLAS.` };
  return null;
}

export function revisar(e, { cwd, temporal, copias } = {}) {
  if (e.tool_name === 'Bash' || e.tool_name === 'PowerShell') return deTerminal(e, String(e.tool_input?.command || ''), cwd, temporal, copias);
  return deServicio(e);
}
