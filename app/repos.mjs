// GitHub: qué se puede hacer con la orden de Lior. Todo repositorio nuevo es privado, y antes de subir se busca que no vaya ninguna clave.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const llano = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const LLAVE = /-----BEGIN [A-Z ]*PRIVATE KEY|\b(?:sk|rk|gsk|xai|sbp)[-_][\w-]{20,}|\bgh[pousr]_\w{30,}|github_pat_\w{30,}|\bA(?:KIA|SIA)[A-Z0-9]{16}\b|\bAIza[\w-]{35}|\bxox[abprs]-[\w-]{12,}|\beyJ[\w-]{15,}\.eyJ[\w-]{15,}\.[\w-]{10,}|[a-z]:\/\/[^\s/:@"']+:[^\s/@"'${}<]{4,}@(?!localhost|127\.|example)|\b(?:api_?key|token|secret|passw(?:or)?d|contrase[nñ]a|clave)\b["']?\s*[:=]\s*["'](?=[^"']*\d)(?=[^"']*[a-z])[^"'\s${}<]{10,}["']/i;
const ARCHIVO = /(^|\/)(\.env(?!\.(example|sample|template|ejemplo)$)[^/]*|id_(rsa|ed25519|ecdsa)|[^/]*\.(pem|pfx|p12|kdbx|key)|credentials\.json|(?=[^/]*(cedula|pasaporte|planilla|estado de cuenta))[^/]*\.(pdf|jpe?g|png|docx?|heic))$/i;
const PROYECTO = /\b(?:cre(?:a|ar|e|ame)|ha(?:z|cer|zme|ga)|arma(?:r|me)?|constru(?:ye|ir|yeme)|desarroll(?:a|ar|ame)|program(?:a|ar|ame)|empieza|inicia)\b[^.\n]{0,60}\b(?:proyecto|app|aplicacion|pagina|sitio|web|programa|sistema|bot|juego|plataforma|repositorio|repo)\b/;
const SIN = /\b(?:no|ni|nunca|sin)\s+(?:(?:lo|la|los|las|me|le|a|al|en|quiero|vayas a|cre(?:es|ar)|hagas|un|ningun)\s+)*(?:sub\w*|publi\w*|toq\w*|cambi\w*|github|repo\w*|push)/;
export const pideProyecto = (textos) => { let si = false; for (const t of textos) { const x = llano(t); if (SIN.test(x)) si = false; else if (PROYECTO.test(x)) si = true; } return si; };
export const pidePublico = (textos) => { let si = false; for (const t of textos) { const x = llano(t); if (/\b(?:no|nunca|sin)\b[^.\n]{0,25}\bpublic[oa]s?\b|\bprivad[oa]s?\b/.test(x)) si = false; else if (/\b(?:repo\w*|github|proyecto)\b[^.\n]{0,60}\bpublic[oa]s?\b|\bpublic[oa]s?\b[^.\n]{0,40}\b(?:repo\w*|github)\b/.test(x)) si = true; } return si; };
export const dice = (textos, re) => textos.some((t) => re.test(llano(t)));
const sinComillas = (p) => p.replace(/^["']|["']$/g, '');
export function carpetaDeCmd(cmd, cwd) { let d = cwd; for (const m of cmd.matchAll(/(?:^|[;&|\n]\s*)(?:cd|Set-Location|pushd)\s+("[^"]+"|'[^']+'|[^\s;&|]+)|\bgit\s+-C\s+("[^"]+"|'[^']+'|\S+)|--source(?:=|\s+)("[^"]+"|'[^']+'|[^\s;&|]+)/gi)) { let p = sinComillas(m[1] || m[2] || m[3]); if (/[$`%*]/.test(p)) return null; p = p.replace(/^\/([a-z])\//i, '$1:/'); d = path.resolve(d, p); } return d; }
const git = (d, ...x) => { const r = spawnSync('git', ['-C', d, ...x], { encoding: 'utf8', windowsHide: true, timeout: 12e3, maxBuffer: 60e6 }); if (r.status !== 0) throw Error((r.stderr || 'git').slice(0, 200)); return r.stdout; };
export const remotoDe = (d) => { try { return git(d, 'remote', 'get-url', 'origin').trim().replace(/^.*github\.com[:/]/, '').replace(/\.git$/, ''); } catch { return null; } };
// lo que todavía no está en GitHub: también lo que se borró después, porque quedaría en el historial
export function malEnLaSubida(d) {
  try { let f = ''; for (const l of git(d, 'log', '-p', '--no-color', '--no-ext-diff', '-U0', '-m', '--first-parent', '--all', '--not', '--remotes').split('\n')) {
    if (l.startsWith('+++ ')) { f = l.slice(4).replace(/^"?b\//, '').replace(/"$/, ''); if (f !== '/dev/null' && ARCHIVO.test(llano(f))) return `El archivo ${f} parece privado.`; } else if (l.startsWith('Binary files') && ARCHIVO.test(llano(l.replace(/ differ$/, '').replace(/^.* and b\//, '')))) return `Lleva ${l.replace(/ differ$/, '').replace(/^.* and b\//, '')}, que parece privado.`; else if (l[0] === '+' && LLAVE.test(l)) return `Hay algo que parece una clave en ${f}.`; } return null; } catch { return 'No pude revisar qué se subiría.'; }
}
export const malEnArchivos = (l) => { for (const f of l) { if (ARCHIVO.test(llano(f.replace(/\\/g, '/')))) return `El archivo ${path.basename(f)} parece privado.`; try { if (fs.statSync(f).size < 5e6 && LLAVE.test(fs.readFileSync(f, 'utf8'))) return `Hay algo que parece una clave en ${path.basename(f)}.`; } catch { return `No pude revisar ${path.basename(f)}.`; } } return null; };
// null: está permitido. { no }: hay que hacerlo de otra forma. { pregunta }: lo decide Lior
export function reglaGithub(cmd, g, { cwd, textos, pide, propios = [] }) {
  const s = cmd.replace(/\\\n/g, ' '), txt = llano(textos.join('\n')), dir = carpetaDeCmd(s, cwd), proy = pideProyecto(textos), crea = /\bgh(?:\.exe)?\s+repo\s+create\b/.test(s), push = /\bgit\b[^;&|\n]*\bpush\b/.test(s) || (crea && /\s--push\b/.test(s)), api = /\bgh(?:\.exe)?\s+api\b/.test(s);
  if (dice(textos, SIN) && !pide && !proy) return { pregunta: 'Dijiste que no se tocara GitHub.' };
  const abre = /--public\b|--internal\b|--visibility[=\s]+["']?(?:public|internal)|private["']?\s*[=:]\s*["']?false|visibility["']?\s*[=:]\s*["']?(?:public|internal)/i.test(s);
  if (abre && !pidePublico(textos)) return crea ? { no: 'Los repositorios nuevos son privados. Lior no pidió uno público: usa --private.' } : { pregunta: 'Dejaría el repositorio a la vista de todos y tu orden no lo pide.' };
  if (crea) { if ((s.match(/\brepo\s+create\b/g) || []).length > 1) return { no: 'Crea los repositorios de uno en uno.' }; if (!abre && !/--private\b/.test(s)) return { no: 'Añade --private: los repositorios nuevos son siempre privados.' }; if (!pide && !proy) return { pregunta: 'Tu orden no pide un proyecto ni un repositorio.' }; }
  if (api && /user\/repos|orgs\/[\w-]+\/repos|\/generate\b/.test(s)) return { no: 'Para crear un repositorio usa: gh repo create NOMBRE --private' };
  if (api && /\/contents\//.test(s)) return { no: 'Para subir archivos usa git: commit y después push, así se revisa que no vaya ninguna clave.' };
  if (api && /graphql|--input\b/.test(s)) return { pregunta: 'Es una acción de GitHub que no puedo revisar bien.' };
  if (/\bgh\s+repo\s+delete\b|\bgh\s+repo\s+transfer|(?:-X|--method)[\s=]*["']?DELETE|\/transfer\b|--mirror|\bpush\b[^;&|\n]*(?:--force|\s-\w*f\b|--delete|\s-d\b|\s["']?[:+][\w/])|\bgh\s+(?:release|issue|run|cache|label)\s+delete/.test(s)) return { pregunta: 'Borrar, traspasar o reescribir en GitHub siempre te lo pregunto.' };
  if (/\bgh\s+repo\s+(?:un)?archive\b/.test(s) && !dice(textos, /\barchiv/)) return { pregunta: 'Tu orden no pide archivar ese repositorio.' };
  if (/\bgh\s+pr\s+merge\b|\/merges?\b/.test(s) && !dice(textos, /\b(?:mezcl|fusion|merge|une|unir|integr)/)) return { pregunta: 'Tu orden no pide mezclar ese pull request.' };
  if (/\bgh\s+(?:issue|pr)\s+close\b/.test(s) && !dice(textos, /\b(?:cierr|cerr)/)) return { pregunta: 'Tu orden no pide cerrarlo.' };
  const col = [...s.matchAll(/collaborators\/([\w-]+)|\binvitations\b/g)]; for (const c of col) if (!c[1] || !txt.includes(c[1].toLowerCase()) || !dice(textos, /\b(?:colaborador|invit|agreg|anad|acceso|compart)/)) return { pregunta: `Daría acceso a ${c[1] || 'otra persona'} y tu orden no lo dice.` };
  if (push) {
    if (/\bgit\b[^;&|\n]*\b(?:add|commit|merge|rebase|cherry-pick|am|apply|pull|tag|checkout|switch|stash)\b/.test(s) || /[^<]>[^&]|\|\s*tee\b/.test(s.replace(/2>(&1|\/dev\/null|\$null)/g, ''))) return { no: 'Haz el commit en un comando y la subida en otro, sola: antes de subir se revisa que no vaya ninguna clave.' };
    if (!dir) return { no: 'Escribe la carpeta completa, sin variables, para poder revisar qué se sube.' }; const m = malEnLaSubida(dir); if (m) return { pregunta: `${m} No se subió nada.` };
  }
  if (/\bgh\s+(?:gist\s+(?:create|edit)|release\s+(?:create|upload))\b/.test(s)) { const l = [...s.matchAll(/"([^"]+\.\w{1,8})"|'([^']+\.\w{1,8})'|\s([^\s"'-][^\s"']*\.\w{1,8})(?=\s|$)/g)].map((x) => path.resolve(dir || cwd, x[1] || x[2] || x[3])).filter((f) => fs.existsSync(f)), m = malEnArchivos(l); if (m) return { pregunta: m }; }
  // en qué repositorio: el que nombró, el que creó ATLAS para él o el de la carpeta del proyecto
  const repo = (g.repo || (!crea && dir && remotoDe(dir)) || '').toLowerCase(), corto = repo.split('/').pop(), nombrado = corto && (txt.includes(corto) || txt.replace(/[^a-z0-9]+/g, '').includes(corto.replace(/[^a-z0-9]+/g, '')));
  if (crea) return null; if (repo && propios.some((x) => x.toLowerCase().split('/').pop() === corto && (!repo.includes('/') || !x.includes('/') || x.toLowerCase() === repo))) return pide || proy ? null : { pregunta: 'Tu orden no pide cambiar nada en GitHub.' };
  if (!pide) return { pregunta: 'Tu orden no pide cambiar nada en GitHub.' }; if (g.repo && !nombrado) return { pregunta: `Tu orden no nombra el repositorio ${g.repo}.` }; return null;
}
