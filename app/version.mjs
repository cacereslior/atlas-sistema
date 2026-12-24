// Pone en index.html la huella de los archivos de la página. La llama publicar.mjs y hace que ningún aparato use una copia vieja.
// Uso: node version.mjs [ver]   Con «ver» solo comprueba.
import fs from 'node:fs'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
const W = new URL(process.env.ATLAS_BORRADOR ? './web-borrador/' : './web/', import.meta.url), i = new URL('index.html', W), h = fs.readFileSync(i, 'utf8'), limpio = h.replace(/\?v=[0-9a-f]+/g, '');
const c = crypto.createHash('sha256').update(limpio.replace(/\r/g, '')); for (const f of fs.readdirSync(W).filter((f) => /\.(js|css)$/.test(f)).sort()) c.update(f + fs.readFileSync(new URL(f, W), 'utf8').replace(/\r/g, ''));
export const v = c.digest('hex').slice(0, 10), nuevo = limpio.replace(/((?:src|href)="[\w-]+\.(?:js|css))"/g, (_, a) => `${a}?v=${v}"`), alDia = nuevo === h;
if (process.argv[1] === fileURLToPath(import.meta.url)) { if (process.argv[2] === 'ver') { console.log(alDia ? 'al día' : 'FALTA correr version.mjs'); process.exitCode = alDia ? 0 : 1; } else { if (!alDia) { fs.writeFileSync(new URL('index.tmp', W), nuevo); fs.renameSync(new URL('index.tmp', W), i); } console.log('versión', v); } }
