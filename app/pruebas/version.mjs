// Un cambio real de la página debe llegar solo a una página abierta y a una reabierta, aunque lo que hay en medio guarde los archivos 4 horas (como hace Cloudflare por defecto).
// Trabaja sobre una copia de la aplicación: no toca la página que usa Lior.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url';
const AQUI = path.dirname(fileURLToPath(import.meta.url));
if (!process.argv[2]) { const base = fs.mkdtempSync(path.join(AQUI, '../../ensayos/version-')), d = path.join(base, 'app'); for (const f of fs.readdirSync(path.join(AQUI, '..')).filter((f) => /\.mjs$/.test(f) || ['web', 'web-borrador', 'pruebas'].includes(f))) fs.cpSync(path.join(AQUI, '..', f), path.join(d, f), { recursive: true });
  const m = path.join(d, 'motor.mjs'), s = fs.readFileSync(m, 'utf8'), n = s.replace("'cache-control': 'no-cache'", "'cache-control': /\\.(js|css)$/.test(f) ? 'max-age=14400' : 'no-cache'"); if (n === s) throw Error('no encuentro la cabecera'); fs.writeFileSync(m, n);
  try { execFileSync('node', [path.join(d, 'pruebas/version.mjs'), 'copia'], { stdio: 'inherit' }); } catch { process.exitCode = 1; } process.exit(); }
const { preparar, esp, ver, cerrarPrueba, APP } = await import('./cliente.mjs'), { navegador } = await import('./navegador.mjs');
const m = preparar('ver', 8876, { ensayo: true }); await m.abrir(); const N = await navegador(m.base, 9340), { ev, tam } = N, W = path.join(APP, process.env.ATLAS_BORRADOR ? 'web-borrador' : 'web'), VOZ = path.join(W, 'voz.js');
const cambia = (t, sello) => { fs.appendFileSync(VOZ, `\nwindow.PRUEBA='${t}';`); if (sello) execFileSync('node', [path.join(APP, 'version.mjs')]); }, abre = async () => { await N.c('Page.navigate', { url: 'about:blank' }); await esp(300); await N.c('Page.navigate', { url: m.url }); await esp(1500); };
await N.c('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1' }); await tam(390, 844, 1, true);
await N.c('Page.navigate', { url: m.url }); await esp(1200); await ev(`$('ent-boton').click()`); await esp(1000); ver('entra', await ev('enLinea'));
cambia('sin sello', false); await abre(); ver('se reproduce el fallo: sin versión, cerrar y abrir muestra lo viejo', await ev('window.PRUEBA===undefined'));
cambia('uno', true); await abre(); ver('con versión, abrir trae lo nuevo', await ev(`window.PRUEBA==='uno'`), await ev('window.PRUEBA'));
cambia('dos', true); await ev(`$('texto').value='algo a medias';alto();puede();document.dispatchEvent(new Event('visibilitychange'))`); await esp(1500); ver('no se actualiza ni pierde el texto mientras escribe', await ev(`window.PRUEBA==='uno'&&$('texto').value==='algo a medias'`));
await ev(`$('texto').value='';document.dispatchEvent(new Event('visibilitychange'))`); await esp(2000); ver('al quedar libre se actualiza sola y sigue dentro', await ev(`window.PRUEBA==='dos'&&!$('app').hidden&&enLinea`), await ev('window.PRUEBA'));
cambia('tres', true); await esp(63000); ver('abierta y sin tocarla, también se actualiza en un minuto', await ev(`window.PRUEBA==='tres'&&enLinea`), await ev('window.PRUEBA'));
N.cerrar(); m.matar(); cerrarPrueba();
