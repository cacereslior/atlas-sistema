// Mando simulado: anota lo que haría y dice lo que se le deja escrito en un archivo. No mueve el mouse de verdad.
import fs from 'node:fs'; const [, , reg, voz] = process.argv, di = (s) => process.stdout.write(s + '\n'); let visto = 0, r = '';
fs.appendFileSync(reg, 'NACE\n'); di('abierta'); di('listo 1920 1080'); process.stdin.on('data', (d) => { r += d; let i; while ((i = r.indexOf('\n')) >= 0) { const l = r.slice(0, i); r = r.slice(i + 1); if (l !== 'v') fs.appendFileSync(reg, l + '\n'); } }); process.stdin.on('end', () => { fs.appendFileSync(reg, 'MUERE\n'); process.exit(0); });
setInterval(() => { let t = ''; try { t = fs.readFileSync(voz, 'utf8'); } catch {} const l = t.split('\n').filter(Boolean); for (; visto < l.length; visto++) di(l[visto]); }, 40);
