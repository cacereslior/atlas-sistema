// Copia automática de lo que se va a reemplazar, cuando Git no guarda esa versión. Vive en C:\ATLAS\Copias, fuera de Git y de OneDrive.
// datos/<huella>: contenido, una sola vez aunque se repita. indice.jsonl: qué archivo era y cuándo.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { borrados, copiaEnGit, esTemporal, resolver, rutaReal, tapar, trozos, variables, enOrden } from './delicado.mjs';

const MB = 1024 * 1024, DIA = 864e5, DIAS = 30, MAYOR = 200 * MB, LIBRE = 5 * 1024 * MB;
export const LIMITE = Number(process.env.ATLAS_COPIAS_LIMITE) || 2048 * MB;
const NOMBRE_CLAVE = /^(\.env(\..+)?|\.npmrc|\.netrc|\.pgpass|\.git-credentials|id_(rsa|dsa|ecdsa|ed25519)|.*\.(pem|key|pfx|p12|jks|keystore|kdbx|ppk)|.*(credential|secret|contrase|password|passwd|clave[s]?[-_. ]|token[s]?\.).*)$/i;
const TEXTO_CLAVE = /-----BEGIN [A-Z ]*PRIVATE KEY|\b(AKIA[0-9A-Z]{16}|xox[abprs]-[\w-]{10,}|gh[pousr]_\w{20,}|github_pat_\w{20,}|sk-[\w-]{20,}|AIza[\w-]{30,}|eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.)|\b\w+:\/\/[^\s:/@]+:[^\s:/@]{4,}@|(password|passwd|contrase[nñ]a|secret|api[_-]?key|access[_-]?token|private[_-]?key)["']?\s*[:=]\s*["'][^"'\s$<{]{8,}["']/i;

// En código, "token = leer()" no es una clave: ahí solo cuentan los valores escritos entre comillas
const CODIGO = /\.([cm]?[jt]sx?|py|css|scss|html?|vue|svelte|cs|java|kt|go|rs|php|rb|sh|ps1|svg|sql)$/i;

const carpeta = (raiz) => path.join(raiz, 'Copias'), indice = (raiz) => path.join(carpeta(raiz), 'indice.jsonl');
const leer = (raiz) => { try { return fs.readFileSync(indice(raiz), 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }); } catch { return []; } };
const ocupado = (raiz) => { try { const d = path.join(carpeta(raiz), 'datos'); return fs.readdirSync(d).reduce((s, x) => s + fs.statSync(path.join(d, x)).size, 0); } catch { return 0; } };
const tam = (n) => (n >= 1024 * MB ? `${(n / 1024 / MB).toFixed(1)} GB` : n >= MB ? `${Math.round(n / MB)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

// Archivos que la acción va a reemplazar o cambiar, si se puede saber cuáles son
export function sobrescritos(e, { cwd, temporal } = {}) {
  const i = e.tool_input || {}, sale = [];
  const agrega = (f, p = f) => { if (f && !esTemporal(f, p, temporal)) sale.push(f); };
  if (['Write', 'Edit', 'MultiEdit', 'NotebookEdit'].includes(e.tool_name)) { const r = i.file_path || i.notebook_path; if (r) agrega(path.resolve(cwd || '.', r)); }
  else if (e.tool_name === 'Bash' || e.tool_name === 'PowerShell') {
    const c = String(i.command || ''), tapado = tapar(c), valores = variables(c);
    const cds = [...tapado.matchAll(/(^|[\n;&|(]\s*)(cd|pushd|Set-Location|sl)\s+/gi)];
    const ver = (x, sitio) => { // la carpeta en la que estará el comando al llegar ahí
      const antes = cds.filter((d) => d.index < sitio); if (antes.length > 1) return resolver(x, 'cd x', cwd, valores);
      const cd = antes.length ? c.slice(antes[0].index + antes[0][0].length).match(/^("[^"\n]+"|'[^'\n]+'|[^\s;&|]+)/)?.[1] : null, base = cd ? resolver(cd, '', cwd, valores).f : cwd;
      return base || !antes.length ? resolver(x, '', base, valores) : resolver(x, 'cd x', cwd, valores);
    };
    const toma = (x, sitio) => { if (!x || /^(\/dev\/|nul$|\$null$|&)/i.test(x.replace(/["']/g, ''))) return; const { p, f } = ver(x, sitio); if (f && !/[*?]/.test(p)) return agrega(f, p);
      if (f && fs.existsSync(path.dirname(f))) { const r = new RegExp('^' + path.basename(p).replace(/[.+^$()|[\]{}\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i'); for (const y of fs.readdirSync(path.dirname(f)).filter((z) => r.test(z)).slice(0, 200)) agrega(path.join(path.dirname(f), y)); } };
    const palabraEn = (sitio) => c.slice(sitio).match(/^\s*((?:"[^"\n]*"|'[^'\n]*'|[^\s;&|<>()"'])+)/)?.[1];
    for (const m of tapado.matchAll(/(^|[^>=\-<&])(?:[12*]|&)?>\|?(?![>&=(])/g)) toma(palabraEn(m.index + m[0].length), m.index);
    for (const m of tapado.matchAll(/(^|[\s;&|({])(tee|sed|perl|dd|curl|Set-Content|sc|Out-File|Tee-Object|Export-Csv)(?:\.exe)?\s+([^;&|\n)]*)/gi)) {
      const s = m.index + m[1].length; if (!enOrden(tapado, s, m[2])) continue;
      const v = m[2].toLowerCase(), partes = trozos(c.slice(m.index + m[0].length - m[3].length, m.index + m[0].length)), nombre = partes.findIndex((x) => /^-(Path|FilePath|LiteralPath)$/i.test(x)), sueltas = partes.filter((x) => !/^-/.test(x));
      if (v === 'tee') { if (!partes.some((x) => /^(-a|--append)$/.test(x))) sueltas.forEach((x) => toma(x, s)); }
      else if (v === 'sed' || v === 'perl') { if (!partes.some((x) => (v === 'sed' ? /^(-[a-zA-Z]*i|--in-place)/ : /^-\w*i/).test(x))) continue;
        const guion = partes.findIndex((x) => (v === 'sed' ? /^(-e|-f|--expression|--file)$/ : /^-\w*e$/).test(x)), quita = new Set(partes.flatMap((x, n) => ((v === 'sed' ? /^(-e|-f|--expression|--file)$/ : /^-\w*e$/).test(x) ? [n + 1] : [])));
        let l = partes.filter((x, n) => !/^-/.test(x) && !quita.has(n)); if (v === 'sed' && guion < 0 && !partes.some((x) => /^--expression=/.test(x))) l = l.slice(1); l.forEach((x) => toma(x, s)); }
      else if (v === 'dd') toma(partes.find((x) => /^of=/.test(x))?.slice(3), s);
      else if (v === 'curl') { const n = partes.findIndex((x) => /^(-\w*o|--output)$/.test(x)); if (n >= 0) toma(partes[n + 1], s); }
      else if (!partes.some((x) => /^-(Append|NoClobber)$/i.test(x))) toma(nombre >= 0 ? partes[nombre + 1] : sueltas[0], s);
    }
    for (const x of borrados(c, cwd, temporal)) if (x.sobre && x.ruta) sale.push(x.ruta);
  }
  return [...new Set(sale)].filter((f) => { try { const s = fs.statSync(f); return s.isFile() && s.size; } catch { return false; } });
}

// Guarda lo que haga falta. Devuelve { pregunta } si algo no se puede guardar, { aviso } si queda poco espacio, o {}
export function proteger(e, { raiz, cwd, temporal, tieneClave = () => false }) {
  let aviso;
  for (const f of sobrescritos(e, { cwd, temporal })) {
    const real = rutaReal(f), que = `ATLAS quiere REEMPLAZAR o cambiar el archivo "${path.basename(real)}" (${real})`, fin = ' y Git no tiene esta versión: si sale mal, no se podrá recuperar.';
    if (copiaEnGit(real)) continue;
    try {
      const { size } = fs.statSync(real);
      if (size > MAYOR) return { pregunta: `${que}. Pesa ${tam(size)}, demasiado para guardar una copia,${fin}` };
      if (NOMBRE_CLAVE.test(path.basename(real)) && !/\.(example|sample|template)$/i.test(real)) return { pregunta: `${que}. Puede contener claves, así que no guardo una copia,${fin}` };
      const datos = fs.readFileSync(real), texto = datos.toString('latin1');
      if (TEXTO_CLAVE.test(texto) || (!CODIGO.test(real) && texto.split('\n').some((l) => l.length < 5000 && tieneClave(l)))) return { pregunta: `${que}. Parece contener una clave, así que no guardo una copia,${fin}` };
      const huella = crypto.createHash('sha256').update(datos).digest('hex'), dest = path.join(carpeta(raiz), 'datos', huella);
      if (!fs.existsSync(dest)) {
        const van = ocupado(raiz), libre = fs.statfsSync(raiz);
        if (van + size > LIMITE || libre.bavail * libre.bsize < LIBRE + size) return { pregunta: `${que}. No queda espacio para guardar una copia (las copias ocupan ${tam(van)} de ${tam(LIMITE)}),${fin}` };
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        const tmp = `${dest}.${process.pid}.tmp`; fs.writeFileSync(tmp, datos);
        if (crypto.createHash('sha256').update(fs.readFileSync(tmp)).digest('hex') !== huella) { fs.rmSync(tmp, { force: true }); throw new Error('la copia no salió igual'); }
        fs.renameSync(tmp, dest);
        if (van + size > LIMITE * 0.8) aviso = `Las copias de seguridad ocupan ${tam(van + size)} de ${tam(LIMITE)}.`;
      }
      fs.appendFileSync(indice(raiz), JSON.stringify({ hora: new Date().toISOString(), ruta: real, huella, bytes: size }) + '\n');
    } catch (x) { return { pregunta: `${que}. No pude guardar una copia (${String(x.code || x.message).slice(0, 80)}),${fin}` }; }
  }
  return aviso && unaVezAlDia(raiz, 'aviso') ? { aviso } : {};
}

function unaVezAlDia(raiz, cual) {
  const f = path.join(carpeta(raiz), `${cual}.txt`), hoy = new Date(Date.now() - 5 * 36e5).toISOString().slice(0, 10);
  try { if (fs.readFileSync(f, 'utf8') === hoy) return false; } catch {}
  fs.writeFileSync(f, hoy); return true;
}

// Una vez al día quita las copias de más de 30 días. Las más nuevas no se tocan nunca, ni para hacer sitio
export function limpiar(raiz, ahora = Date.now()) {
  if (!fs.existsSync(indice(raiz)) || !unaVezAlDia(raiz, 'limpieza')) return 0;
  const quedan = leer(raiz).filter((x) => ahora - Date.parse(x.hora) < DIAS * DIA), usadas = new Set(quedan.map((x) => x.huella)), d = path.join(carpeta(raiz), 'datos');
  let n = 0;
  for (const x of fs.readdirSync(d)) if (!usadas.has(x) && ahora - fs.statSync(path.join(d, x)).mtimeMs > DIAS * DIA) { fs.rmSync(path.join(d, x)); n++; }
  fs.writeFileSync(indice(raiz) + '.tmp', quedan.map((x) => JSON.stringify(x) + '\n').join('')); fs.renameSync(indice(raiz) + '.tmp', indice(raiz));
  return n;
}

export function lista(raiz, busca = '') {
  const l = leer(raiz).filter((x) => x.ruta.toLowerCase().includes(busca.toLowerCase())).slice(-20).reverse();
  return `Copias: ${tam(ocupado(raiz))} de ${tam(LIMITE)}. Se guardan ${DIAS} días.\n${l.map((x) => `${new Date(Date.parse(x.hora) - 5 * 36e5).toISOString().slice(0, 16).replace('T', ' ')}  ${x.ruta}  (${tam(x.bytes)})\n    ${path.join(carpeta(raiz), 'datos', x.huella)}`).join('\n') || 'Ninguna.'}\nPara recuperar una: cp "<copia>" "<archivo>".`;
}
