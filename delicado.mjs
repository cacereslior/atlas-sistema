// Acciones delicadas: el programa escribe la frase que lee Lior a partir de la acción real.
// revisar() devuelve null (nada delicado), { frase } (preguntar) o { rechazo } (Claude debe pedirlo de forma más simple).
import { codigosDe } from './conexiones.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const norma = (p) => path.resolve(p).replace(/\\/g, '/').toLowerCase();
const dentro = (p, d) => norma(p) === norma(d) || norma(p).startsWith(norma(d) + '/');
export const rutaReal = (p) => { let b = p, resto = ''; while (!fs.existsSync(b)) { const q = path.dirname(b); if (q === b) return p; resto = path.join(path.basename(b), resto); b = q; } return path.join(fs.realpathSync.native(b), resto); };

// Lista lo que borraría un comando, sin contar lo que está de verdad dentro de la carpeta temporal propia
export function borrados(comando, cwd, temporal) {
  const c = String(comando || '');
  const valores = {};
  for (const [, k, v] of c.matchAll(/(?:^|[\s;&(])\$?([A-Za-z_]\w*)\s*=\s*("[^"\n]*"|'[^'\n]*'|[^\s;&|)]*)/g)) (valores[k] ??= []).push(v.replace(/^["']|["']$/g, ''));
  const lista = [];
  for (const [, , verbo, cola] of c.matchAll(/(^|[\s;&|({"'`])(rm|rmdir|rd|del|erase|Remove-Item|ri)(?:\.exe)?\s+([^;&|\n)]*)/gi)) {
    const partes = (cola.match(/(?:"[^"]*"|'[^']*'|[^\s"'])+/g) || []).filter((x) => !/^\d*[<>]/.test(x));
    const v = verbo.toLowerCase();
    const opciones = partes.filter((x) => /^-/.test(x) || /^\/[a-z]$/i.test(x)).join(' ');
    if (v === 'rm' && !/-\w*[rf]|--recursive|--force/i.test(opciones)) continue;
    if (['del', 'erase'].includes(v) && !/\/s|-r|-f/i.test(opciones)) continue;
    for (const x of partes.filter((y) => !/^-/.test(y) && !/^\/[a-z]$/i.test(y))) {
      let p = x.replace(/["']/g, ''), seguro = !x.includes("'") || !x.includes('$');
      p = p.replace(/\$\{?([A-Za-z_]\w*)\}?/g, (todo, k) => (valores[k]?.length === 1 ? valores[k][0] : todo));
      if (/[$`(]/.test(p) || /(^|[\\/])\.\.([\\/]|$)/.test(p) || /^~/.test(p)) seguro = false;
      if (/^\/[a-z]\//i.test(p)) p = `${p[1]}:${p.slice(2)}`;
      const absoluta = /^[a-z]:[\\/]/i.test(p);
      if (!absoluta && /(^|[\s;&|(])(cd|pushd|Set-Location|sl)\s/i.test(c)) seguro = false;
      const f = seguro ? path.resolve(cwd || '.', p) : null;
      if (f && temporal && norma(f) !== norma(temporal)) {
        const t = rutaReal(path.resolve(temporal)), q = rutaReal(f.replace(/[\\/][^\\/]*[*?].*$/, ''));
        if (dentro(q, t) && (norma(q) !== norma(t) || /[*?]/.test(p))) continue;
      }
      lista.push({ texto: p, ruta: /[*?]/.test(p) ? null : f });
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
function hayCopia(ruta) {
  const base = path.dirname(ruta), r = git(base, 'rev-parse', '--show-toplevel');
  if (r.status !== 0 || fs.existsSync(path.join(ruta, '.git'))) return false;
  const s = git(base, 'status', '--porcelain', '--ignored', '--', ruta), l = git(base, 'ls-files', '--', ruta);
  return s.status === 0 && !s.stdout.trim() && !!l.stdout.trim();
}
const cuantos = (n) => (n >= 5000 ? 'Tiene más de 5000 archivos' : n === 0 ? 'Está vacía' : `Tiene ${n} archivo${n === 1 ? '' : 's'}`);

const VERBO_SOLO = /^(rm|rmdir|rd|del|erase|Remove-Item|ri)(\.exe)?\s/i;
const sinComillas = (c) => c.replace(/'[^']*'/g, "''").replace(/"(?:\\.|[^"\\$`])*"/g, '""');
const vaSolo = (c) => !/[;&|<>`\n\r(){}$]/.test(sinComillas(c.trim()));
const SEPARA = 'Una acción delicada va sola: repite solo esa parte, en su propio comando, con la ruta completa y sin variables, comodines ni otros comandos.';

function deBorrar(lista, comando) {
  if (!vaSolo(comando) || !VERBO_SOLO.test(comando.trim())) return { rechazo: `Este comando borra algo y además hace otras cosas. ${SEPARA}` };
  if (lista.some((x) => !x.ruta)) return { rechazo: `No puedo saber con exactitud qué se borraría. ${SEPARA}` };
  if (lista.length > 3) return { rechazo: 'Borra como máximo tres cosas por comando, para que Lior pueda leerlas.' };
  const frases = [];
  for (const { ruta } of lista) {
    if (!fs.existsSync(ruta)) return { rechazo: `No existe ${ruta}: no hay nada que borrar.` };
    const real = rutaReal(ruta), enlace = fs.lstatSync(ruta).isSymbolicLink();
    const esCarpeta = !enlace && fs.statSync(real).isDirectory();
    const copia = !enlace && hayCopia(real);
    frases.push(`${enlace ? 'el acceso' : esCarpeta ? 'la carpeta' : 'el archivo'} "${path.basename(real)}" (${enlace ? ruta : real}). ${esCarpeta ? `${cuantos(contar(real))} y ` : ''}${copia ? 'hay copia en Git' : 'no encontré otra copia: no se podrá recuperar'}`);
  }
  return { frase: `ATLAS quiere BORRAR ${frases.join('. También ')}.` };
}

const OPACO = [
  /\bfind\b[^;|&\n]*\s-(delete\b|exec(dir)?\s+(rm|del)\b)/i, /\bxargs\b[^;|&\n]*\b(rm|rmdir|del|Remove-Item)\b/i, /\bgit\s+(-C\s+\S+\s+)?clean\b[^;|&\n]*-\w*f/i,
  /\brobocopy\b[^;|&\n]*\/(mir|purge)\b/i, /\b(Clear-RecycleBin|Format-Volume|diskpart|sdelete)\b/i, /\[(System\.)?IO\.(File|Directory)\]::Delete/i,
  /\b(node|bun|deno|python3?|py)(\.exe)?\s[^\n]*?(-e|-c|--eval|-p)\s[\s\S]*?(rmSync|rmdirSync|unlinkSync|\.rm\(|\.unlink\(|rmtree|os\.remove|os\.unlink)/i,
];
const palabra = (c, r) => c.match(r)?.slice(1).find(Boolean)?.replace(/^["']|["']$/g, '');

function deTerminal(e, comando, cwd, temporal) {
  const lista = borrados(comando, cwd, temporal);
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

export function revisar(e, { cwd, temporal } = {}) {
  if (e.tool_name === 'Bash' || e.tool_name === 'PowerShell') return deTerminal(e, String(e.tool_input?.command || ''), cwd, temporal);
  return deServicio(e);
}
