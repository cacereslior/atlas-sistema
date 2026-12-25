// Las skills de diseño de Lior, puestas donde el Claude de ATLAS las carga. Aquí no va su contenido (transitions.dev no se puede redistribuir): se copian de su cuenta y de su cerebro de Caceres.dev.
// node habilidades.mjs <raíz de ATLAS>
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { revisa } from './complementos.mjs';
export const TODAS = ['web-maestra-caceres', 'ux-designer', 'design-taste-frontend', 'impeccable', 'emil-design-eng', 'better-ui', 'transitions-dev', 'gsap', 'grill-me', 'caveman'];
const BASE = ['web-maestra-caceres', 'ux-designer', 'impeccable', 'emil-design-eng', 'better-ui', 'transitions-dev'];
const DISENO = /\.(html?|css|scss|jsx|tsx|vue|svelte|astro)$/i;
// Qué hay que haber leído para escribir esto. Un cambio pequeño no pide nada; un juego no usa las reglas de páginas que venden
export function faltan({ herramienta, archivo, texto = '', orden = '', leidas = new Set(), raiz }) {
  if (herramienta !== 'Write' || !DISENO.test(archivo || '') || texto.length < 1500) return [];
  const l = /\b(mini)?jueg(o|os|uito)\b/i.test(orden) ? BASE : [...BASE, 'design-taste-frontend', 'gsap'];
  return l.filter((x) => !leidas.has(x) && fs.existsSync(path.join(raiz, '.claude', 'skills', x, 'SKILL.md')));
}
export const nombreDe = (s) => String(s || '').replace(/^\//, '').split(':').at(-1);

const EN_ATLAS = {
  'web-maestra-caceres': `
## En ATLAS (esto manda sobre lo de arriba)
- Sirve también para juegos y aplicaciones. Lo de negocios (WhatsApp, Google Maps, reseñas, pie de «Muestra», zip, CRM) vale solo para páginas de clientes de Caceres.dev.
- Carga todas las skills en un solo paso, a la vez. En una página: ux-designer, design-taste-frontend, impeccable, emil-design-eng, better-ui, transitions-dev y gsap. En un juego: las mismas menos design-taste-frontend y gsap. No le cuentes a Lior que las cargas.
- Las dudas se preguntan con la tarjeta del programa, no con texto (mira tus instrucciones).
- Todo funciona sin internet. GSAP y Lenis solo si sus archivos están en la PC: cópialos junto a la página. Si no están, haz lo mismo con CSS y la Web Animations API. No los pidas a un CDN ni los instales. Lenis, solo en páginas de venta largas; nunca en juegos ni en aplicaciones.
- React Bits es un catálogo de efectos: porta la idea a CSS o JavaScript, uno o dos por página.
- Los gustos de Lior están en Cerebro/01-Preferencias (Visual, y Juegos si es un juego). Si chocan con una skill, ganan los suyos. Aspecto profesional: nada de caritas en objetos ni emojis como iconos.
- Verifica con el probador, una vez al final y otra solo si arreglaste algo.
`,
  'grill-me': `
## En ATLAS (esto manda sobre lo de arriba)
Las rondas salen en una sola tarjeta del programa, no como texto: usa el comando \`preguntar\` de tus instrucciones, con la respuesta recomendada primero. Hasta 4 preguntas por ronda y 3 rondas por trabajo. Solo preguntas cuya respuesta cambie el resultado: nada que ya diga la orden, que esté en el Cerebro, que puedas averiguar tú o que sea obvio. Si no hay dudas, no preguntes y empieza. Las respuestas aclaran la orden; no autorizan nada nuevo.
`,
  caveman: `
## En ATLAS
Lior la pidió para todo lo que le escribes: úsala siempre en el chat, no solo por dentro. Corto y directo, en español correcto y con palabras simples. Las tarjetas de firma, las advertencias, los pasos que él deba hacer y lo que no salió van completos.
`,
};
const REFS = { 'ux-designer': [['ux-designer/references', 'references']], gsap: [['gsap', 'referencias']], 'transitions-dev': [['transitions-dev/transitions-dev', 'recetas']] };
function arregla(n, t) {
  if (n === 'emil-design-eng') t = t.replace(/## Initial Response[\s\S]*?(?=\nYou are a design engineer)/, '');
  if (n === 'ux-designer') t = t.replace(/`cerebro\/Skills\/ux-designer\/references\/` \(repo [^)]*\)/, '`references/`, junto a este archivo');
  if (n === 'gsap') t = t.replace(/`cerebro\/Skills\/gsap\/` \(repo [^)]*\)/, '`referencias/`, junto a este archivo');
  if (n === 'transitions-dev') t = t.replace(/`cerebro\/Skills\/transitions-dev\/transitions-dev\/` \(repo [^)]*\)/, '`recetas/`, junto a este archivo');
  return t.trimEnd() + '\n' + (EN_ATLAS[n] || '');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const raiz = process.argv[2], casa = process.env.USERPROFILE, sinc = path.join(casa, '.claude', 'plugins', 'synced'), cerebro = process.argv[3] || path.join(casa, 'OneDrive', 'Escritorio', 'Cerebro Caceres.dev', 'Skills'); if (!raiz || !fs.existsSync(raiz)) throw Error('Falta la carpeta de ATLAS.');
  const cuenta = fs.readdirSync(sinc).map((x) => path.join(sinc, x)).find((x) => fs.existsSync(path.join(x, 'web-maestra-caceres'))), dest = path.join(raiz, '.claude', 'skills');
  { const p = path.join(path.dirname(fileURLToPath(import.meta.url)), 'propias'); for (const n of fs.readdirSync(p)) { const d = path.join(dest, n); fs.mkdirSync(d, { recursive: true }); fs.cpSync(path.join(p, n), d, { recursive: true }); console.log('lista', n, 'propia de ATLAS'); } }
  for (const n of TODAS) {
    const d = path.join(dest, n), nuevo = d + '.nuevo'; fs.rmSync(nuevo, { recursive: true, force: true }); fs.mkdirSync(nuevo, { recursive: true });
    fs.writeFileSync(path.join(nuevo, 'SKILL.md'), arregla(n, fs.readFileSync(path.join(cuenta, n, 'skills', n, 'SKILL.md'), 'utf8')));
    for (const [de, a] of REFS[n] || []) if (n === 'gsap') for (const x of fs.readdirSync(path.join(cerebro, de))) { fs.mkdirSync(path.join(nuevo, a), { recursive: true }); fs.copyFileSync(path.join(cerebro, de, x, 'SKILL.md'), path.join(nuevo, a, `${x}.md`)); } else fs.cpSync(path.join(cerebro, de), path.join(nuevo, a), { recursive: true, filter: (f) => path.basename(f) !== 'SKILL.md' });
    // misma revisión que un complemento: solo texto, sin órdenes escondidas
    const mira = fs.mkdtempSync(path.join(process.env.TEMP, 'hab-')); fs.cpSync(nuevo, path.join(mira, 'skills', n), { recursive: true }); const r = revisa(mira); fs.rmSync(mira, { recursive: true, force: true });
    if (!r.pasa) { fs.rmSync(nuevo, { recursive: true, force: true }); console.log('NO PASA', n, r.motivo); process.exitCode = 1; continue; }
    fs.rmSync(d, { recursive: true, force: true }); fs.renameSync(nuevo, d); console.log('lista', n, fs.readdirSync(d, { recursive: true }).length, 'archivos');
  }
}
