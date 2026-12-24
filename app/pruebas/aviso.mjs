// Manda un solo aviso de prueba, sin contenido privado, a los teléfonos registrados. No toca el motor.
import fs from 'node:fs'; import { avisar } from '../avisos.mjs';
const lee = (f) => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url))), N = lee('datos/cloudflare.json').publico;
for (const a of lee('datos/aparatos.json')) if (a.sus) { const r = await avisar(a.sus, { tipo: 'prueba', texto: 'Aviso de prueba. El botón de dictar ya está listo.' }, lee('datos/vapid.json'), 'https://' + N.host); console.log(new Date().toISOString(), a.nombre, r.estado, r.texto); }
