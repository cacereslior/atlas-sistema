// Quién escribió cada mensaje. Se lee de la transcripción: Claude Code marca ahí el origen fuera del texto,
// así que ninguna etiqueta escrita dentro de un mensaje puede imitarlo. Sin marca reconocida, no es de Lior.
import fs from 'node:fs';

const plano = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.filter((x) => x.type === 'text').map((x) => x.text).join('\n') : '');
const sinXml = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');

// En un hilo del proyecto el mensaje de Lior viene dentro de <wake>. Solo se usa si el origen ya es humano.
export function deWake(t) {
  if (!/^\s*<wake\b/.test(t)) return { texto: t };
  const m = [...t.matchAll(/<message\b([^>]*)>([\s\S]*?)<\/message>/g)].find(([, a]) => /\btrigger="true"/.test(a) && /\bfrom="human"/.test(a) && /\btrust="principal"/.test(a));
  return m ? { texto: sinXml(m[2]).trim(), enviado: m[1].match(/\bsent-at="([^"]+)"/)?.[1] } : null;
}

export function clasificar(j) {
  const cola = j.type === 'attachment' && j.attachment?.type === 'queued_command' ? j.attachment : null;
  if ((j.type !== 'user' && !cola) || j.isSidechain || j.isCompactSummary) return [];
  const f = cola || j;
  const base = { uuid: j.uuid, hora: j.timestamp, prompt_id: j.promptId };
  if (Array.isArray(f.hearthRelayRows)) // copias que adjunta el servidor: campo aparte del texto
    return f.hearthRelayRows.filter((r) => r.author_kind === 'owner' && r.author_live === true && r.text).map((r) => ({ ...base, tipo: 'copia', texto: r.text, escrito: r.written_at, uuid: `${j.uuid}:${r.id}` }));
  const texto = plano(cola ? cola.prompt : j.message?.content);
  if (!cola && (j.isMeta || (Array.isArray(j.message?.content) && j.message.content.some((x) => x.type === 'tool_result')))) return j.origin?.kind === 'peer' ? [{ ...base, tipo: 'ajeno', texto }] : [];
  const humano = f.origin?.kind === 'human' && (cola ? cola.humanTurn === true : j.turnOrigin === 'human');
  if (!humano) return cola || j.promptSource ? [{ ...base, tipo: 'ajeno', texto }] : [];
  if (/^\s*<(command-name|local-command)/.test(texto)) return [];
  // Un programa puede abrir una conversación con un mensaje ya escrito y Claude Code lo marca como de una persona.
  if (/^\s*\[VIGILANTE\]/.test(texto)) return [{ ...base, tipo: 'ajeno', texto }];
  const w = deWake(texto);
  return w ? [{ ...base, tipo: 'lior', ...w, ...(j.promptSource === 'typed' && j.entrypoint === 'cli' && { terminal: true }) }] : [];
}

// Lee desde un punto hasta la última línea completa
export function leerNuevos(ruta, desde) {
  let fd; try { fd = fs.openSync(ruta, 'r'); } catch { return { filas: [], hasta: desde }; }
  try {
    const n = fs.fstatSync(fd).size;
    if (n <= desde) return { filas: [], hasta: n < desde ? n : desde };
    const b = Buffer.alloc(n - desde);
    fs.readSync(fd, b, 0, b.length, desde);
    const fin = b.lastIndexOf(10) + 1;
    const filas = b.subarray(0, fin).toString('utf8').split('\n').filter((l) => l.includes('"type":"user"') || l.includes('"queued_command"')).flatMap((l) => { try { const j = JSON.parse(l); return [{ visto: j.promptId }, ...clasificar(j)]; } catch { return []; } });
    return { filas, hasta: desde + fin };
  } finally { fs.closeSync(fd); }
}
export const tamano = (ruta) => { try { return fs.statSync(ruta).size; } catch { return 0; } };
