// Ver la PC desde el iPhone y tomar el control. Lior lo abre con Face ID cada vez. La imagen va del grabador al teléfono: no se guarda, ni lo que se escribe.
import { spawn } from 'node:child_process'; import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const NIVELES = [{ w: 1920, fps: 60, k: 14000 }, { w: 1920, fps: 60, k: 7000 }, { w: 1280, fps: 60, k: 4000 }, { w: 1280, fps: 30, k: 2000 }, { w: 960, fps: 30, k: 1100 }, { w: 640, fps: 15, k: 450 }];
const CALIDAD = { auto: [2, 5, 0], nitida: [0, 2, 0], ahorro: [4, 5, 4] }; // por cuál empieza, hasta dónde baja si la conexión es lenta y hasta dónde sube si va bien
const TECLAS = new Set(['esc', 'tab', 'ctrl', 'alt', 'win', 'mayus', 'enter', 'borrar', 'supr', 'izq', 'arriba', 'der', 'abajo', 'inicio', 'fin', 'repag', 'avpag', 'espacio', 'impr', 'f5', 'f11']);
const num = (x, t) => { x = Number(x); if (!Number.isFinite(x)) throw Error('orden'); return Math.max(-t, Math.min(t, x)); };
export function orden(o) { // lo que llega del teléfono, a una línea para el mando. Lo que no se reconoce no pasa
  switch (o?.q) {
    case 'm': return `m ${num(o.x, 4000).toFixed(2)} ${num(o.y, 4000).toFixed(2)}`;
    case 'p': return `p ${Math.max(0, num(o.x, 1)).toFixed(5)} ${Math.max(0, num(o.y, 1)).toFixed(5)}`;
    case 'b': if (!['l', 'r'].includes(o.b)) break; return `b ${o.b} ${o.si ? 1 : 0}`;
    case 'r': return `r ${Math.round(num(o.y, 2400))} ${Math.round(num(o.x || 0, 2400))}`;
    case 'k': if (!TECLAS.has(o.k)) break; return `k ${o.k} ${o.si ? 1 : 0}`;
    case 't': if (typeof o.t !== 'string' || !o.t || o.t.length > 2000) break; return 't ' + Buffer.from(o.t).toString('base64');
    case 'suelta': return 'suelta';
  }
  throw Error('orden');
}
// FLV trae cada cuadro con su tamaño: se envía entero en cuanto sale, sin esperar al siguiente
export function lectorFLV(alCuadro) {
  let b = Buffer.alloc(0), cab = false; return (d) => {
    b = b.length ? Buffer.concat([b, d]) : d; if (!cab) { if (b.length < 13) return; b = b.subarray(13); cab = true; }
    while (b.length >= 11) { const n = b.readUIntBE(1, 3); if (b.length < 15 + n) return; if (b[0] === 9 && n > 5 && (b[11] & 15) === 7) { const c = b.subarray(16, 11 + n); if (b[12] === 0) alCuadro(0, c); else if (b[12] === 1) alCuadro(b[11] >> 4 === 1 ? 1 : 2, c); } b = b.subarray(15 + n); }
  };
}
export function argumentos({ w, fps, k }, gpu, prueba) {
  // con la tarjeta gráfica la imagen no pasa por el procesador: es lo que permite 60 cuadros por segundo sin frenar la PC
  const toma = `ddagrab=framerate=${fps}:output_idx=0:draw_mouse=0`, f = prueba ? `testsrc2=size=1920x1080:rate=${fps},realtime,scale=${w}:-2,format=yuv420p` : gpu ? toma + (w < 1920 ? `,hwdownload,format=bgra,format=bgr0,hwupload_cuda,scale_cuda=${w}:-2:format=yuv420p` : '') : `${toma},hwdownload,format=bgra,scale=${w}:-2,format=yuv420p`;
  return ['-hide_banner', '-loglevel', 'error', '-nostdin', '-filter_complex', f, '-fps_mode', 'passthrough', ...(gpu ? ['-c:v', 'h264_nvenc', '-preset', 'p4', '-tune', 'ull', '-rc', 'vbr', '-cq', '20', '-spatial-aq', '1', '-zerolatency', '1', '-delay', '0'] : ['-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'zerolatency', '-threads', '4']), '-profile:v', 'high', '-b:v', gpu ? '0' : k * 0.7 + 'k', '-maxrate', k + 'k', '-bufsize', k * 0.7 + 'k', '-bf', '0', '-g', String(fps), '-an', '-flvflags', 'no_duration_filesize', '-flush_packets', '1', '-f', 'flv', 'pipe:1'];
}
const medio = (l, i) => l.map((x) => x[i]).sort((a, b) => a - b)[l.length >> 1];
export class Pantalla {
  constructor({ datos, registro = () => {}, ffmpeg, mando, prueba = false, cambio = () => {} }) {
    Object.assign(this, { registro, prueba, cambio }); this.f = path.join(datos, 'pantalla.json'); this.mando = mando || [path.join(AQUI, 'ventana', 'Mando.exe')]; this.ffmpeg = ffmpeg || path.join(process.env.LOCALAPPDATA || '', 'Microsoft/WinGet/Links/ffmpeg.exe'); this.pases = new Map(); this.v = null; this.gpu = true; this.l = []; try { this.l = JSON.parse(fs.readFileSync(this.f, 'utf8')); } catch {}
  }
  lista() { return fs.existsSync(this.ffmpeg) && fs.existsSync(this.mando[0]); }
  // La firma de Face ID deja un pase para esta sesión. Vale un minuto para empezar, y dos para volver si se corta
  pase(s) { const t = crypto.randomBytes(24).toString('base64url'); this.pases.clear(); this.pases.set(t, { s, hasta: Date.now() + 60e3 }); return t; }
  ultimas() { return this.l.slice(-5).reverse(); }
  abrir(w, s, x) {
    const p = this.pases.get(String(x.pase)); const ya = !!p && this.v?.p === p; if (!p || p.s !== s || (!ya && Date.now() > p.hasta)) { w.enviar({ fin: 'pase' }); return w.cerrar(); }
    this.cerrar(ya ? 'corte' : 'otra'); const v = this.v = { w, s, p, pase: String(x.pase), calidad: CALIDAD[x.calidad] ? x.calidad : 'auto', control: false, libre: null, enviado: 0, acuse: 0, salta: false, saltos: [], latido: Date.now(), desde: Date.now(), uso: false, n: 0, med: [] }; v.nivel = CALIDAD[v.calidad][0];
    this.registro('pantalla: el iPhone empieza a mirar'); const m = v.m = spawn(this.mando[0], this.mando.slice(1), { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] }); m.on('error', (e) => { this.registro('pantalla', e.message); this.cerrar('fallo', v); }); m.stdin.on('error', () => {}); m.on('exit', () => this.cerrar('fallo', v));
    let r = ''; m.stdout.on('data', (d) => { r += d; let i; while ((i = r.indexOf('\n')) >= 0) { const l = r.slice(0, i).trim(); r = r.slice(i + 1); if (this.v === v) this.dice(v, l); } });
    v.t = setInterval(() => { this.manda(v, 'v'); if (Date.now() - v.latido > 9000) this.cerrar('corte', v); }, 2000); this.cambio();
  }
  manda(v, l) { if (v.m && !v.m.killed) v.m.stdin.write(l + '\n'); }
  dice(v, l) {
    const [q, a, b, c] = l.split(' ');
    if (q === 'abierta') { v.libre = true; v.w.enviar({ libre: true }); this.graba(v); } else if (q === 'bloqueada') { v.libre = false; this.toma(v, false); this.para(v); v.w.enviar({ libre: false, permiso: a === 'permiso' }); }
    else if (q === 'fisico') { v.control = false; v.w.enviar({ control: false, por: 'pc' }); this.cambio(); } else if (q === 'parar') this.cerrar('pc', v); else if (q === 'listo') v.tam = [+a, +b]; else if (q === 'pos') { if (v.tam) v.w.enviar({ pos: [a / v.tam[0], b / v.tam[1], +(c ?? 1)] }); } else if (q === 'alto') v.w.enviar({ alto: +a || 0 });
  }
  toma(v, si) { si = !!si && v.libre === true; if (si) v.uso = true; if (v.control !== si) { v.control = si; this.manda(v, 'mando ' + (si ? 1 : 0)); this.cambio(); } v.w.enviar({ control: si }); }
  para(v) { const g = v.g; v.g = null; if (g) { g.removeAllListeners('exit'); g.kill(); } clearTimeout(v.re); }
  graba(v) {
    this.para(v); if (this.v !== v || !v.libre) return; const nv = NIVELES[v.nivel], g = v.g = spawn(this.ffmpeg, argumentos(nv, this.gpu, this.prueba), { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }), ini = Date.now(); let cuadros = 0, err = ''; v.salta = true;
    g.stderr.on('data', (d) => { err = (err + d).slice(-600); }); g.on('error', (e) => { this.registro('pantalla', e.message); this.cerrar('fallo', v); });
    g.stdout.on('data', lectorFLV((tipo, d) => { if (v.g !== g) return; cuadros++; this.cuadro(v, tipo, d); }));
    g.on('exit', () => { if (v.g !== g) return; v.g = null; if (!cuadros) { this.registro('pantalla: no salió imagen', err.trim().split('\n').pop()); v.n++; if (this.gpu && v.n === 2) { this.gpu = false; v.n = 0; } else if (v.n > 6) return v.w.enviar({ sinImagen: true }), v.re = setTimeout(() => this.graba(v), 5000); } else if (Date.now() - ini > 5000) v.n = 0; v.re = setTimeout(() => this.graba(v), 400 + v.n * 300); }); // Windows corta la captura en sus avisos protegidos: se vuelve a pedir
    v.w.enviar({ nivel: { w: nv.w, fps: nv.fps } });
  }
  cuadro(v, tipo, d) {
    const ahora = Date.now() - v.desde; if (tipo) { const falta = v.enviado - v.acuse; // lo que el teléfono todavía no confirmó, en milisegundos
      if (!v.salta && falta > 900 && v.enviado) { v.salta = true; v.saltos = [...v.saltos.filter((t) => ahora - t < 20000), ahora]; const pronto = ahora < 20000 && v.acuse > 1500; if (v.saltos.length > (pronto ? 0 : 1) && v.nivel < CALIDAD[v.calidad][1]) { v.nivel = Math.min(v.nivel + (pronto ? 2 : 1), CALIDAD[v.calidad][1]); v.fallo = true; v.saltos = []; v.baja = ahora; return this.graba(v); } }
      if (v.salta) { if (tipo !== 1 || (falta > 900 && v.enviado)) return; v.salta = false; }
      if (tipo === 1 && v.nivel > CALIDAD[v.calidad][2] && falta < 250 && ahora - (v.baja || 0) > (v.nivel > CALIDAD[v.calidad][0] || v.fallo ? 45000 : 12000)) { v.nivel--; v.baja = ahora; return this.graba(v); } v.enviado = ahora; }
    const c = Buffer.allocUnsafe(5); c[0] = tipo; c.writeUInt32BE(ahora, 1); v.w.binario(Buffer.concat([c, d]));
  }
  recibe(w, x, s) {
    const v = this.v; if (!v || v.w !== w) return; if (Number.isFinite(x.ac)) { v.acuse = Math.max(v.acuse, Math.min(x.ac, v.enviado)); v.latido = Date.now(); }
    if (x.eco !== undefined) { v.latido = Date.now(); w.enviar({ eco: x.eco }); } if (x.control !== undefined) { this.toma(v, x.control === true); s.uso = Date.now(); }
    if (CALIDAD[x.calidad] && x.calidad !== v.calidad) { v.calidad = x.calidad; v.nivel = CALIDAD[x.calidad][0]; v.saltos = []; this.graba(v); }
    if (Number.isFinite(x.fps) && v.med.length < 5000) { v.med.push([x.fps, Number(x.ms) || 0, NIVELES[v.nivel].w]); v.lento = x.fps < NIVELES[v.nivel].fps / 4 ? (v.lento || 0) + 1 : 0; const a = Date.now() - v.desde; if (v.lento > 1 && a > 5000 && a - (v.baja || 0) > 4000 && v.nivel < CALIDAD[v.calidad][1]) { v.lento = 0; v.nivel = Math.min(v.nivel + 2, CALIDAD[v.calidad][1]); v.fallo = true; v.baja = a; this.graba(v); } } // lo que de verdad se ve en el teléfono
    if (Array.isArray(x.o) && v.control && v.libre) { s.uso = Date.now(); for (const o of x.o.slice(0, 200)) { let l; try { l = orden(o); } catch { continue; } this.manda(v, l); } }
  }
  cerrar(por, v = this.v) {
    if (!v || this.v !== v) return; this.v = null; clearInterval(v.t); this.para(v); if (v.control) this.manda(v, 'suelta'); v.m.removeAllListeners('exit'); v.m.stdin.end(); setTimeout(() => { if (v.m.exitCode === null) v.m.kill(); }, 1500).unref();
    if (por === 'corte') v.p.hasta = Date.now() + 120e3; else this.pases.delete(v.pase); v.w.enviar({ fin: por }); v.w.cerrar();
    this.l = [...this.l, { hora: new Date(v.desde).toISOString(), seg: Math.round((Date.now() - v.desde) / 1000), control: v.uso, por, ...(v.med.length > 2 && { medido: { fps: medio(v.med, 0), peor: Math.min(...v.med.slice(1).map((x) => x[0])), ms: medio(v.med, 1), ancho: medio(v.med, 2) } }) }].slice(-30); try { fs.writeFileSync(this.f, JSON.stringify(this.l)); } catch {} this.registro('pantalla: deja de mirar,', por); this.cambio();
  }
  seFue(w) { if (this.v?.w === w) this.cerrar('corte'); }
  deSesion(s) { for (const [t, p] of this.pases) if (p.s === s) this.pases.delete(t); if (this.v?.s === s) this.cerrar('sesion'); }
}
