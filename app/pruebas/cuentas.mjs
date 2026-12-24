// Sin la firma de Lior, el Claude de la app se abre sin ninguna cuenta, aunque su cuenta de Claude las tenga.
import fs from 'node:fs'; import path from 'node:path'; import { preparar, Aparato, ver, cerrarPrueba } from './cliente.mjs';
const m = preparar('cuentas', 8877, { extra: [], miCorreo: 'lior@ejemplo.test' }); await m.abrir(); const yo = new Aparato(m); await yo.registrar();
await yo.decir('Responde solo: hola'); await m.espera('fin', (e) => e.some((x) => x.tipo === 'fin')); const l = fs.readFileSync(path.join(m.datos, 'claude.log'), 'utf8').split('\n').filter((x) => /"subtype":"init"/.test(x));
const c = JSON.parse(fs.readFileSync(path.join(m.datos, 'conexiones.json'))); ver('Claude abre sin conexiones', l.length > 0 && c.length === 0, JSON.stringify(c.map((x) => x.nombre))); ver('ninguna herramienta de cuentas', !/"mcp__/.test(l[0]));
ver('conectar exige firma', (await yo.api('conectar', { cual: 'gmail' })).s === 400); const f = async (cual, otra = cual) => yo.api('conectar', { cual: otra, ...yo.firma(await yo.api('reto', { uso: 'conectar', cual })) });
const a1 = await f('drive'), a2 = await f('drive', 'gmail'); ver('ni con firma se conecta otra cuenta', /todavía no se puede/.test(a1.error), a1.error); ver('una firma para otra no vale', /para otra conexión/.test(a2.error), a2.error);
m.matar(); cerrarPrueba();
