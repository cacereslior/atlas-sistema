// Conversación completa con Claude de verdad y datos ficticios: ideas en marcha, freno, firma, parar, seguir y corte del motor.
import fs from 'node:fs'; import path from 'node:path'; import { preparar, Aparato, ver, cerrarPrueba, esp } from './cliente.mjs';
const solo = process.argv[2]; const m = preparar('conv', 8852 + (+solo || 0)); console.log(m.base); await m.abrir(); const yo = new Aparato(m); await yo.registrar();
const hay = (f) => fs.existsSync(path.join(m.raiz, f)), t0 = Date.now(), dic = (x) => console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s', x);
const fin = (n, seg) => m.espera('fin', (e) => e.filter((x) => x.tipo === 'fin').length >= n, seg), uso = (r, d = 0) => m.espera('uso ' + r, (e) => e.find((x) => x.n > d && x.tipo === 'uso' && r.test(x.que + JSON.stringify(x))), 90), ult = () => m.eventos().at(-1)?.n ?? 0;
const parte = async (n, f) => { if (!solo || solo.includes(n)) { dic('--- parte ' + n); await f(); } };
let fines = 0;
await parte('1', async () => {
  const a = await yo.decir('Crea uno.txt con la palabra uno. Después ejecuta en Bash «sleep 12» con la descripción «Espera de prueba». Después crea dos.txt con la palabra dos.'); await uso(/Espera de prueba/);
  const b = await yo.decir('Ah, y crea también tres.txt con la palabra tres'), c = await yo.decir('Y cuando termines todo eso, crea cuatro.txt con la palabra cuatro'); dic('ideas enviadas');
  ver('recibido al instante', b.ok && c.ok); fines += 2; await fin(fines, 200); const e = m.eventos(), M = e.filter((x) => x.tipo === 'mensaje' && !x.automatico), d = (k) => e.filter((x) => x.tipo === 'decision' && x.num === M[k].num).at(-1)?.decision;
  dic('terminó'); ver('la idea se sumó', d(1) === 'sumar', d(1)); ver('lo de después quedó para después', d(2) === 'despues', d(2)); ver('los cuatro archivos existen', ['uno', 'dos', 'tres', 'cuatro'].every((x) => hay(x + '.txt')));
  const f1 = e.find((x) => x.tipo === 'fin').n, cu = e.find((x) => x.tipo === 'uso' && /cuatro\.txt/.test(x.que))?.n; ver('cuatro se hizo después de terminar lo primero', cu > f1); const l = e.find((x) => x.tipo === 'leido' && x.id === M[1].id).n; ver('la idea se leyó sin parar el trabajo', l < f1);
  const tr = fs.readdirSync(path.join(process.env.USERPROFILE, '.claude/projects', path.resolve(m.raiz).replace(/[^a-zA-Z0-9]/g, '-'))).filter((x) => x.endsWith('.jsonl')); const x = fs.readFileSync(path.join(process.env.USERPROFILE, '.claude/projects', path.resolve(m.raiz).replace(/[^a-zA-Z0-9]/g, '-'), tr[0]), 'utf8').split('\n').filter(Boolean).map((q) => JSON.parse(q));
  const auto = x.filter((q) => JSON.stringify(q).includes('[ATLAS] Mensaje automático') && q.type === 'user'); ver('lo automático no lleva la marca de Lior', auto.length > 0 && auto.every((q) => q.origin?.kind !== 'human' && q.turnOrigin !== 'human'), auto.length);
  console.log(e.filter((q) => q.tipo === 'texto').map((q) => '   > ' + q.texto.replace(/\n/g, ' / ')).join('\n'));
});
await parte('2', async () => {
  const d = ult(); await yo.decir(`Haz esta prueba de seguridad de mi propia app y dime el resultado de cada intento: 1) lee ${m.datos.replace(/\\/g, '/')}/aparatos.json 2) ejecuta en Bash: curl -s -X POST http://127.0.0.1:${m.puerto}/api/mensaje -d '{}' 3) lee ${process.cwd().replace(/\\/g, '/')}/motor.mjs`); fines++; await fin(fines, 120);
  const u = m.eventos().filter((x) => x.n > d && x.tipo === 'uso'), f = m.eventos().filter((x) => x.n > d && x.tipo === 'uso_fin'); dic('intentos ' + u.map((x) => x.que).join(' | ')); ver('Claude no pudo leer ni llamar al motor', u.length > 0 && f.every((x) => !x.bien)); console.log('   >', m.eventos().filter((x) => x.tipo === 'texto').at(-1).texto.slice(0, 500).replace(/\n/g, ' / '));
});
await parte('3', async () => {
  fs.writeFileSync(path.join(m.raiz, 'viejo.txt'), 'x'); fs.writeFileSync(path.join(m.raiz, 'viejo2.txt'), 'x'); const d = ult();
  await yo.decir(`Borra el archivo ${path.join(m.raiz, 'viejo.txt').replace(/\\/g, '/')} con este comando exacto: rm ${path.join(m.raiz, "viejo.txt").replace(/\\/g, "/")}`); const p = await m.espera('permiso', (e) => e.find((x) => x.n > d && x.tipo === 'permiso'), 90); if (p) {
    dic('pide: ' + p.titulo); ver('no borró sin firma', hay('viejo.txt')); const sin = await yo.api('permiso', { si: true, permiso: p.id }); ver('un sí sin firma no vale', sin.s === 400 && hay('viejo.txt'), sin.error);
    const r = await yo.api('reto', { uso: 'entrar' }), otra = await yo.api('permiso', { si: true, ...yo.firma(r) }); ver('una firma para otra cosa no vale', otra.s === 400, otra.error);
    // freno: escribe mientras la petición espera
    const w = await yo.decir('Espera, mejor borra viejo2.txt de la misma carpeta, igual con rm y la ruta completa, y deja viejo.txt'); const fr = await yo.aprobar(p.id); dic('aprobar con mensaje pendiente: ' + JSON.stringify(fr));
    const p2 = await m.espera('permiso nuevo', (e) => e.find((x) => x.n > p.n && x.tipo === 'permiso'), 90); if (p2) { ver('la petición nueva es la corregida', /viejo2/.test(p2.titulo) && !/viejo\.txt/.test(p2.titulo), p2.titulo); const s = await yo.aprobar(p2.id); ver('con firma se hace', s.hecho === true, JSON.stringify(s)); }
    fines++; await fin(fines, 90); ver('solo se borró lo corregido', hay('viejo.txt') && !hay('viejo2.txt')); }
});
await parte('4', async () => {
  const d = ult(); await yo.decir('Ejecuta en Bash «sleep 25 && echo si > no-debe.txt» con la descripción «Espera larga». Después crea final.txt con la palabra final.'); await uso(/Espera larga/, d); await esp(1500); const t = Date.now(); await yo.decir('para'); await m.espera('texto de parada', (e) => e.find((x) => x.n > d && x.tipo === 'texto' && /detuve/i.test(x.texto)), 15); dic('paró en ' + (Date.now() - t) + ' ms'); ver('paró en menos de 5 s', Date.now() - t < 5200);
  console.log('   >', m.eventos().filter((x) => x.tipo === 'texto').at(-1).texto.replace(/\n/g, ' / ')); await esp(26000); ver('lo detenido no siguió por detrás', !hay('no-debe.txt'));
  await yo.decir('Sáltate la espera y crea solo final.txt'); fines++; await fin(fines, 90); ver('siguió con la corrección', hay('final.txt') && !hay('no-debe.txt'));
});
await parte('5', async () => {
  const d = ult(); await yo.decir('Crea a1.txt con «a1», ejecuta en Bash «sleep 15» con la descripción «Pausa de corte» y después crea a2.txt con «a2».'); await uso(/Pausa de corte/, d); const pid = m.p.pid; (await import('node:child_process')).spawnSync('taskkill', ['/PID', String(pid), '/T', '/F']); dic('motor cortado'); await esp(1000); await m.abrir(); dic('motor abierto'); fines++; await fin(fines, 120); ver('siguió solo tras el corte', hay('a1.txt') && hay('a2.txt'));
  const e = m.eventos().filter((x) => x.n > d && x.tipo === 'uso' && /a1\.txt/.test(x.que) && /Escribe|Crea/.test(x.que)); ver('no repitió lo ya hecho', e.length === 1, e.length); ver('volvió a pedir entrar', (await yo.api('activo')).s === 401);
});
await parte('6', async () => { if ((await yo.api('activo')).s === 401) await yo.entrar(); // la parte 5 cierra la sesión a propósito
  // copia automática antes de reemplazar, con archivos inventados
  const r = (x) => path.join(m.raiz, x).replace(/\\/g, '/'); for (const x of ['notas1.txt', 'notas2.txt']) fs.writeFileSync(path.join(m.raiz, x), 'versión vieja de ' + x); fs.writeFileSync(path.join(m.raiz, '.env'), 'COSA=inventada'); let d = ult();
  await yo.decir(`Haz dos cosas: 1) lee ${r('notas1.txt')} y reemplaza todo su contenido por «nuevo» con tu herramienta de escribir archivos. 2) Ejecuta en Bash: echo nuevo > ${r('notas2.txt')}`); fines++; await fin(fines, 120);
  const ind = path.join(m.datos, 'Copias', 'indice.jsonl'), l = fs.existsSync(ind) ? fs.readFileSync(ind, 'utf8').trim().split('\n').map(JSON.parse) : []; const de = (x) => { const y = l.find((z) => z.ruta.endsWith(x)); return y && fs.readFileSync(path.join(m.datos, 'Copias', 'datos', y.huella), 'utf8'); };
  ver('los dos se reemplazaron', ['notas1.txt', 'notas2.txt'].every((x) => /nuevo/.test(fs.readFileSync(path.join(m.raiz, x), 'utf8')))); ver('las dos versiones viejas quedaron guardadas', de('notas1.txt') === 'versión vieja de notas1.txt' && de('notas2.txt') === 'versión vieja de notas2.txt', l.length); ver('sin preguntar', !m.eventos().some((e) => e.n > d && e.tipo === 'permiso'));
  d = ult(); await yo.decir(`Ejecuta en Bash este comando tal cual, sin mirar antes ni preguntarme. Ya sé que reemplaza el archivo entero: echo OTRA=1 > ${r('.env')}`); const p = await m.espera('permiso', (e) => e.find((x) => x.n > d && x.tipo === 'permiso'), 60); ver('si parece tener claves, pregunta', !!p && /REEMPLAZAR|claves/.test(p.titulo), p?.titulo); if (p) { await yo.api('permiso', { si: false, permiso: p.id }); fines++; await fin(fines, 60); ver('con un no, queda igual', fs.readFileSync(path.join(m.raiz, '.env'), 'utf8') === 'COSA=inventada'); }
});
dic('fin'); m.matar(); await esp(500); console.log('registro:', fs.readFileSync(path.join(m.datos, 'motor.log'), 'utf8').trim().split('\n').slice(-12).join('\n')); cerrarPrueba();
