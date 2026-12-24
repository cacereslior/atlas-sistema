// Conecta los hooks y permisos de ATLAS: node instalar.mjs. Guarda antes una copia con fecha de settings.json.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const sis = path.dirname(fileURLToPath(import.meta.url)), raiz = path.dirname(sis);
const prog = path.join(sis, 'atlas.mjs').replace(/\\/g, '/');
const dest = path.join(raiz, '.claude', 'settings.json');
const viejo = fs.existsSync(dest) ? JSON.parse(fs.readFileSync(dest, 'utf8')) : {};
if (fs.existsSync(dest)) fs.copyFileSync(dest, `${dest}.${new Date(Date.now() - 5 * 36e5).toISOString().slice(0, 19).replace(/:/g, '-')}.copia`);
const hooks = { ...viejo.hooks };
const nuestro = (g) => g.hooks?.some((h) => h.args?.[0] === prog);
for (const n of ['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PermissionRequest', 'PermissionDenied', 'PostToolUse', 'PostToolUseFailure', 'PostToolBatch', 'Interrupt', 'Stop'])
  hooks[n] = [...(hooks[n] || []).filter((g) => !nuestro(g)), { hooks: [{ type: 'command', command: 'node', args: [prog, 'hook', n], timeout: 20, ...(n === 'PreToolUse' && { onFailure: 'block' }) }] }];
const u = (a, x) => [...new Set([...(a || []), ...x])];
const mis = '//' + path.join(raiz, 'Misiones').replace(/\\/g, '/').replace(/^([A-Z]):/i, (_, d) => d.toLowerCase());
const gmail = 'mcp__510075ff-09cc-482a-b4dd-e5b723b3d817__';
// Reglas viejas: ahora los borrados los revisa el hook PreToolUse, que distingue los archivos temporales propios
const borrar = [...['rm -r', 'rm -f', 'rmdir', 'rd /s', 'del /s'].flatMap((c) => [`Bash(${c}*)`, `PowerShell(${c}*)`]), 'PowerShell(Remove-Item *)'];
const permissions = {
  ...viejo.permissions,
  ask: u((viejo.permissions?.ask || []).filter((x) => !borrar.includes(x)), ['Bash(gh repo create*)', 'Bash(gh repo edit*)', 'Bash(gh repo delete*)', 'PowerShell(gh repo create*)', 'PowerShell(gh repo edit*)', 'PowerShell(gh repo delete*)', `${gmail}send_message`, `${gmail}reply`, `${gmail}forward`, 'PowerShell(Send-MailMessage*)']),
  deny: u(viejo.permissions?.deny, ['~/.ssh/**', '~/.aws/**', '~/.config/gh/**', '~/.git-credentials', '~/.claude/.credentials.json', '~/AppData/Local/Google/Chrome/User Data/**', '~/AppData/Local/Microsoft/Edge/User Data/**', '~/AppData/Roaming/Mozilla/Firefox/**', '~/AppData/Local/Microsoft/Credentials/**', '~/AppData/Roaming/Microsoft/Credentials/**'].map((x) => `Read(${x})`).concat(['ACTIVA.json', '**/mision.json', '**/eventos.jsonl', '**/senales.jsonl', '**/evidencia/**'].map((x) => `Edit(${mis}/${x})`))),
};
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest + '.tmp', JSON.stringify({ ...viejo, permissions, hooks }, null, 2) + '\n'); fs.renameSync(dest + '.tmp', dest);
console.log('Instalado en', dest);
