// Lo que ATLAS crea en Proyectos: se guarda en un repositorio privado de GitHub, se publica en Vercel si es una página y se puede volver a una versión anterior.
// Lior lo pidió para siempre el 25-dic-2026: sin preguntar, salvo que diga que no. Nada con claves, datos personales o del colegio sale a una dirección pública.
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { malEnLaSubida, malEnArchivos, remotoDe } from './repos.mjs';
const llano = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const NO = /\b(?:no|ni|nunca|sin)\s+(?:(?:me|lo|la|los|las|quiero|quieras|que|vayas a|a|al|en)\s+)*(?:public\w*|publiqu\w*|despl\w*|sub(?:as|ir|irl\w*|e|an)\b|github|vercel|internet)/, SI = /\b(?:public(?:a|al[oa]|ar)|publiqu\w*|despliega\w*|sube(?:l[oa])?|subir(?:l[oa])?)\b/;
const COLEGIO = /\b(?:tareas?|deber(?:es)?|colegio|profe(?:sor|sora)?|examen(?:es)?|ensayo|monografia|leccionario|cedula|curriculum|hoja de vida|cv)\b/;
export const niega = (textos) => { let n = false; for (const t of textos) { const x = llano(t); if (NO.test(x)) n = true; else if (SI.test(x)) n = false; } return n; };
export const delColegio = (textos) => textos.some((t) => COLEGIO.test(llano(t)));
const corre = (cmd, args, cwd, seg = 90) => new Promise((si, no) => { const p = spawn(cmd, args, { cwd, windowsHide: true, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GH_PROMPT_DISABLED: '1' } }); let o = '', e = ''; const t = setTimeout(() => p.kill(), seg * 1e3); p.stdout.on('data', (d) => { o += d; }); p.stderr.on('data', (d) => { e += d; }); p.on('error', no); p.on('close', (c) => { clearTimeout(t); c === 0 ? si(o) : no(Error((e || o || 'No respondió a tiempo.').trim().slice(0, 300))); }); });
const git = (d, ...a) => corre('git', ['-C', d, '-c', 'core.autocrlf=false', '-c', 'core.safecrlf=false', ...a], d);
const PESO = 2.6e6, IGNORA = 'node_modules/\n.env\n.env.*\n!.env.example\n*.log\n.vercel/\ndist-prueba/\n';
export class Obras {
  constructor({ datos, raiz, gh, propios, anota }) { Object.assign(this, { base: path.join(raiz, 'Proyectos'), gh, propios, anota, f: path.join(datos, 'obras.json') }); try { this.d = JSON.parse(fs.readFileSync(this.f, 'utf8')); } catch { this.d = {}; } }
  guarda() { fs.writeFileSync(this.f + '.tmp', JSON.stringify(this.d, null, 1)); fs.renameSync(this.f + '.tmp', this.f); }
  // la carpeta de la obra: siempre una de primer nivel dentro de Proyectos, nunca otra de la PC
  dir(ruta) { const r = path.relative(this.base, path.resolve(this.base, String(ruta || ''))); if (!r || r.startsWith('..') || path.isAbsolute(r)) return null; const d = path.join(this.base, r.split(path.sep)[0]); try { return fs.statSync(d).isDirectory() && !fs.lstatSync(d).isSymbolicLink() ? d : null; } catch { return null; } }
  de(ruta) { const d = this.dir(ruta); return d ? this.d[path.basename(d).toLowerCase()] || null : null; }
  pon(d, x) { const k = path.basename(d).toLowerCase(); this.d[k] = { ...this.d[k], ...x }; this.guarda(); return this.d[k]; }
  async propia(d) { try { return path.resolve((await git(d, 'rev-parse', '--show-toplevel')).trim()).toLowerCase() === path.resolve(d).toLowerCase(); } catch { return false; } }
  // guarda lo que hay en la carpeta como una versión nueva. Sin cambios no hace nada
  async version(d, nota) {
    if (!(await this.propia(d))) await git(d, 'init', '-q', '-b', 'main'); const g = path.join(d, '.gitignore'); if (!fs.existsSync(g)) fs.writeFileSync(g, IGNORA); await git(d, 'add', '-A'); if (!(await git(d, 'status', '--porcelain')).trim()) return false;
    await git(d, 'commit', '-q', '-m', String(nota || 'Versión nueva').replace(/\s+/g, ' ').slice(0, 100)); return true;
  }
  async sube(d) { // a un repositorio privado que creó ATLAS; a otro, nunca
    const m = malEnLaSubida(d); if (m) throw Error(`${m} No se subió nada.`); let repo = remotoDe(d); const [cmd, ...pre] = this.gh;
    if (repo) { if (!this.propios().some((x) => x.toLowerCase().split('/').pop() === repo.toLowerCase().split(/[\\/]/).pop())) throw Error(`Esa carpeta apunta a ${repo}, que ATLAS no creó. No se subió nada.`); await git(d, 'push', '-q', 'origin', 'HEAD'); return repo; }
    const n = llano(path.basename(d)).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'proyecto';
    for (const nombre of [n, `${n}-atlas`, `${n}-${Date.now().toString(36).slice(-4)}`]) try { await corre(cmd, [...pre, 'repo', 'create', nombre, '--private', '--source', d, '--push'], d); this.anota(nombre); return remotoDe(d) || nombre; } catch (e) { if (!/already exists/i.test(e.message)) throw Error(`GitHub no aceptó la subida: ${e.message.slice(0, 160)}`); }
    throw Error('Ya hay repositorios con ese nombre. Cambia el nombre de la carpeta.');
  }
  // lo que se publica es exactamente lo que está en la versión guardada
  async archivos(d) { const l = (await git(d, 'ls-files', '-z')).split('\0').filter((x) => x && !/^(\.git|\.github)|(^|\/)(README|CLAUDE|LEEME)\.md$/i.test(x)), m = malEnArchivos(l.map((x) => path.join(d, x))); if (m) throw Error(m); let p = 0; const s = l.map((x) => { const b = fs.readFileSync(path.join(d, x)); p += b.length; if (p > PESO) throw Error('Pesa demasiado para publicarlo así. Reduce las imágenes o los videos y repite.'); return { file: x, data: b.toString('base64'), encoding: 'base64' }; }); return s; }
  esWeb(d) { return fs.existsSync(path.join(d, 'index.html')) || fs.existsSync(path.join(d, 'package.json')); }
  async versiones(ruta) { const d = this.dir(ruta); if (!d || !(await this.propia(d))) return []; return (await git(d, 'log', '-n', '30', '--format=%H%x09%cI%x09%s')).trim().split('\n').filter(Boolean).map((l) => { const [id, hora, ...t] = l.split('\t'); return { id, hora, nota: t.join(' ') }; }); }
  // deja la carpeta como estaba en esa versión. Es otra versión más: nada se pierde y se puede deshacer igual
  async vuelve(ruta, id) { const d = this.dir(ruta), v = (await this.versiones(ruta)).find((x) => x.id === id); if (!d || !v) throw Error('Esa versión ya no está.'); await this.version(d, 'Lo que había antes de volver'); await git(d, 'read-tree', '-u', '--reset', id); const cambio = (await git(d, 'status', '--porcelain')).trim(); if (cambio) await git(d, 'commit', '-q', '-m', `Vuelve a: ${v.nota}`.slice(0, 100)); let subida = false; if (remotoDe(d)) try { await this.sube(d); subida = true; } catch {} return { hora: v.hora, nota: v.nota, cambio: !!cambio, subida, url: this.de(ruta)?.url || null }; }
}
export const direccion = (r) => { const l = [...JSON.stringify(r ?? '').matchAll(/\b([a-z0-9][a-z0-9-]*\.vercel\.app)\b/gi)].map((m) => m[1].toLowerCase()); return l.sort((a, b) => a.length - b.length)[0] || null; };
