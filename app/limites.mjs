// Límites fijos de la aplicación. Los pone este programa: ni la orden de Lior, ni su firma, ni Claude, ni un correo los cambian.
import path from 'node:path'; import { clase, partes, deGithub } from './cuentas.mjs'; import { rutaReal } from './delicado.mjs';
const LEER_GMAIL = /^mcp__(claude_ai_Gmail|510075ff-09cc-482a-b4dd-e5b723b3d817)__(search_threads|get_message|get_thread|list_labels|download_gmail_attachment)$/, ENVIAR_GMAIL = /^mcp__(claude_ai_Gmail|510075ff-09cc-482a-b4dd-e5b723b3d817)__send_message$/;
const CAMPOS = new Set(['to', 'cc', 'bcc', 'subject', 'body', 'htmlBody', 'attachments']);
// abren otra conversación, en la nube o en la PC, que no pasaría por estos límites
const OTRO_CLAUDE = /^(RemoteTrigger|Cron\w+|ScheduleWakeup|SendMessage|SendToProject\w*|TeamCreate|EnterWorktree)$/;
const LANZA_CLAUDE = /(^|[;&|({\n]|\b(?:npx|bunx|start|call|exec|env|timeout \d+|cmd(?:\.exe)? \/[ck]|start-process(?: -filepath)?)\s)\s*(?:\w+=\S*\s+)*["']?(?:[^\s"';&|]*[\\/])?claude(?:\.exe|\.cmd|\.ps1)?["']?(?=\s|$|[;&|)}])|["'][^"'\n]*[\\/]claude(?:\.exe|\.cmd|\.ps1)?["']|@anthropic-ai\/claude|["'`]claude(?:\.exe|\.cmd)?["'`]/i;
const CREDENCIAL = /\.credentials\.json|\.claude\.json|\.git-credentials|[\\/]\.ssh[\\/]|[\\/]\.aws[\\/]|microsoft[\\/]+credentials/i;
const CORREO_POR_CONSOLA = /\bsmtp(?:s|lib)?\b|send-mailmessage|nodemailer|outlook\.application|\bsendmail\b|\bmailto:/i;
const barras = (x) => String(x).replace(/\\+/g, '/').replace(/(^|[\s"'=(:;&|])\/([a-z])(?=\/)/gi, '$1$2:').toLowerCase(), esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const SOLO_LECTURA = ['~/.ssh/**', '~/.aws/**', '~/.config/gh/**', '~/.git-credentials', '~/.claude/.credentials.json', '~/AppData/Local/Google/Chrome/User Data/**', '~/AppData/Local/Microsoft/Edge/User Data/**', '~/AppData/Roaming/Mozilla/Firefox/**', '~/AppData/Local/Microsoft/Credentials/**', '~/AppData/Roaming/Microsoft/Credentials/**'].map((x) => `Read(${x})`);

// un destinatario vale si es exactamente la dirección de Lior: ni dos en una línea, ni un nombre que esconda otra
const esMio = (x, yo) => { const m = String(x).trim().match(/^(?:"?[^"<>@,;]*"?\s*<([^<>\s,;]+)>|([^<>\s,;]+))$/); return !!m && (m[1] || m[2]).toLowerCase() === yo; };
export function correoVedado(i, yo) {
  yo = String(yo || '').toLowerCase(); if (!yo) return 'No sé cuál es el correo de Lior, así que no se envía nada.';
  const raro = Object.keys(i || {}).find((k) => !CAMPOS.has(k)); if (raro) return `El envío lleva un dato que no se permite: ${raro}. Escribe un correo nuevo, no una respuesta ni un reenvío.`;
  const a = [].concat(i.to || [], i.cc || [], i.bcc || []); if (!a.length) return 'El correo no dice para quién es.';
  return a.every((x) => esMio(x, yo)) ? null : 'Por ahora ATLAS solo puede escribirle a Lior. Este correo va a otra persona y no salió.';
}
function guardadas(raiz, cwd, texto) { // ¿nombra una carpeta que protege a ATLAS?
  const r = barras(path.resolve(raiz)), t = barras(texto), cola = '(sistema|\\.claude|misiones|copias)(?=$|[/\\s"\'`;&|)*,])', nucleo = '(cerebro/00-nucleo|claude\\.md)(?=$|[/\\s"\'`;&|)*,])';
  const l = [...t.matchAll(new RegExp(`${esc(r)}/+(?:\\./)*(?:${cola}|${nucleo})`, 'g'))]; if (cwd && barras(path.resolve(cwd)) === r) l.push(...t.matchAll(new RegExp(`(?:^|[\\s"'\`=(])(?:\\./)*(?:${cola}|${nucleo})`, 'g')));
  l.push(...t.matchAll(new RegExp(`\\.\\./(?:[^\\s"']*/)?(?:${cola}|${nucleo})`, 'g')));
  return l.map((m) => m[1] || m[2]);
}
const MIRA = /^\s*(ls|dir|cat|type|head|tail|grep|rg|wc|stat|get-content|get-childitem|select-string|test-path)\b/i;
// varios comandos que solo miran, unidos con ; && o |. Lo escrito entre comillas simples de verdad no cuenta como comando
export function soloMira(cmd) { const s = cmd.replace(/'[^'\n]*'|"[^"$`\\\n]*"/g, ' x ').replace(/\s2>\s*(\/dev\/null|\$null|&1)(?=\s|[;|&)]|$)/g, ' '); return !/[<>`(){}$\\]|(^|[^&])&([^&]|$)|\s--pre\b/.test(s) && s.split(/&&|\|\||[;|\n]/).filter((x) => x.trim()).every((x) => MIRA.test(x)); }
export function vetado(e, { raiz, yo, soloYo = true, cuentas = null }) { // cuentas: las que Lior encendió con su firma. Sin ellas, solo Gmail para leer y escribirle a él
  const t = e.tool_name, i = e.tool_input || {}, cmd = String(i.command || '');
  if (OTRO_CLAUDE.test(t) || i.isolation === 'remote') return 'En la aplicación no se abren otras conversaciones, tareas programadas ni trabajos en la nube.';
  if (/^mcp__/.test(t) && cuentas) {
    const p = partes(t); if (!p?.cuenta) return 'Esa conexión no está en ATLAS.'; if (!cuentas.includes(p.cuenta.id)) return `${p.cuenta.nombre} no está encendido en ATLAS. Lior lo enciende en Conexiones, en su PC.`;
    const c = clase(t, i); if (c.tipo === 'veto') return c.porque; if (c.tipo === 'correo') { const raro = Object.keys(i).find((k) => !CAMPOS.has(k)); if (raro) return `El envío lleva un dato que no se permite: ${raro}. Escribe un correo nuevo.`; if (soloYo) return correoVedado(i, yo); } return null;
  }
  if (/^mcp__/.test(t)) {
    if (LEER_GMAIL.test(t)) return null; if (!ENVIAR_GMAIL.test(t)) return 'Esa conexión no está permitida en la aplicación. Por ahora solo se puede leer Gmail y escribirle a Lior.';
    return soloYo ? correoVedado(i, yo) : null;
  }
  if (CREDENCIAL.test(JSON.stringify(i))) return 'Ahí hay claves o sesiones. ATLAS no las lee ni las toca.';
  const ruta = i.file_path || i.notebook_path;
  if (/^(Write|Edit|MultiEdit|NotebookEdit)$/.test(t) && ruta) { const abs = rutaReal(path.resolve(e.cwd || raiz, ruta)); return guardadas(rutaReal(path.resolve(raiz)), null, abs).length ? 'Esa carpeta tiene las protecciones y las reglas de ATLAS. Desde la aplicación no se cambia. Si Lior quiere cambiarla, dile que lo pida en el proyecto Atlas.' : null; }
  if (t !== 'Bash' && t !== 'PowerShell') return null;
  if (LANZA_CLAUDE.test(cmd)) return 'Desde la aplicación no se abre otro Claude: trabajaría sin estas protecciones.';
  if (CORREO_POR_CONSOLA.test(cmd)) return 'Los correos solo salen por la conexión de Gmail.';
  const gh = deGithub(cmd); if (gh?.veto) return gh.veto;
  const g = guardadas(raiz, e.cwd || raiz, cmd); if (!g.length) return null; const simple = !/[;&|<>`\n]|\$\(/.test(cmd);
  if ((simple && MIRA.test(cmd) && !/\s--pre\b|[(){}]/.test(cmd.replace(/'[^'\n]*'|"[^"\n]*"/g, ''))) || soloMira(cmd)) return null;
  if (simple && /^\s*node(\.exe)?\s+["']?[^"'\s]*\/sistema\/atlas\.mjs["']?\s+(estado\s*$|copias(\s|$))/i.test(barras(cmd))) return null;
  if (simple && /^\s*(cp|copy-item)\s/i.test(cmd) && g.length === 1 && g[0] === 'copias' && !guardadas(raiz, e.cwd || raiz, cmd.trim().match(/("[^"]*"|'[^']*'|\S+)$/)[0]).length) return null;
  return /atlas\.mjs/i.test(cmd) ? 'En la aplicación no se usa el programa de misiones: solo «estado» y «copias». La aplicación ya guarda el trabajo, las pausas y los permisos.' : 'Esa carpeta tiene las protecciones y las reglas de ATLAS. Desde la aplicación solo se puede leer. Si Lior quiere cambiarla, dile que lo pida en el proyecto Atlas.';
}
