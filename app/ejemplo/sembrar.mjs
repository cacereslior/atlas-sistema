// Deja el proyecto «Prueba en el iPhone» con la imagen y la página de ejemplo. Solo con el motor apagado. Uso: node sembrar.mjs <datos> <raíz de ATLAS>
import fs from 'node:fs'; import path from 'node:path'; import { Chats } from '../chats.mjs';
const [datos, raiz] = process.argv.slice(2), aqui = import.meta.dirname, P = path.join(raiz, 'Proyectos', 'prueba-iphone'), N = 'Prueba en el iPhone';
let pid = 0; try { pid = +fs.readFileSync(path.join(datos, 'motor.pid'), 'utf8'); process.kill(pid, 0); } catch { pid = 0; } if (pid) throw Error('El motor está encendido.');
fs.mkdirSync(P, { recursive: true }); for (const f of ['imagen-de-prueba.svg', 'index.html']) fs.copyFileSync(path.join(aqui, f), path.join(P, f));
const c = new Chats(datos, raiz, [path.dirname(aqui)]); if (c.d.proyectos.some((p) => p.nombre === N && !p.borrado)) throw Error('Ya está.');
const p = c.crearProyecto({ nombre: N, carpeta: P }), h = c.crearChat({ proyecto: p.id, titulo: 'Imagen y página de prueba' }), r = P.replace(/\\/g, '/');
h.poner('texto', { texto: `Aquí tienes dos cosas para probar en tu iPhone.\n\nPrimero, esta imagen. Tócala para verla grande y usa «Ampliar» para leer la letra pequeña.\n\n![Imagen de prueba](${r}/imagen-de-prueba.svg)\n\nDespués, abre esta página. Ella misma intenta salir a internet y leer tus datos de ATLAS, y te dice si quedó bloqueada.\n\n[Prueba de aislamiento](${r}/index.html)` });
console.log('listo', p.id, h.id);
