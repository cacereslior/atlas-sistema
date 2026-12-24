// Abre el túnel de Cloudflare. La clave va en el entorno, nunca en la orden ni en el registro.
import { spawn } from 'node:child_process';
export function abrirTunel(exe, clave, registro, medidor) {
  let p, fin = false, espera = 2000;
  const abrir = () => { const ini = Date.now(); p = spawn(exe, ['tunnel', '--no-autoupdate', '--metrics', `127.0.0.1:${medidor}`, 'run'], { env: { SystemRoot: process.env.SystemRoot, USERPROFILE: process.env.USERPROFILE, TEMP: process.env.TEMP, TUNNEL_TOKEN: clave }, stdio: 'ignore', windowsHide: true }); registro('túnel abierto', p.pid); p.on('error', (e) => registro('túnel', e.message)); p.on('exit', (c) => { registro('túnel cerrado', c); if (Date.now() - ini > 60e3) espera = 2000; if (!fin) setTimeout(() => fin || abrir(), espera = Math.min(espera * 2, 300e3)).unref(); }); };
  abrir(); return { cerrar: () => { fin = true; try { p.kill(); } catch {} } };
}
