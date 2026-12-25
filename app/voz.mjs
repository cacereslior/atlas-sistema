// Pasa la voz a texto con Whisper en Cloudflare. El audio no se guarda en la PC.
const MODELO = '@cf/openai/whisper-large-v3-turbo';
export async function transcribir(audio, { cuenta, clave, url, medir }) {
  if (audio.length < 800) throw Error('No llegó sonido.');
  let r; try { r = await fetch(url || `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cuenta)}/ai/run/${MODELO}`, { method: 'POST', headers: { authorization: `Bearer ${clave}`, 'content-type': 'application/json' }, body: JSON.stringify({ audio: audio.toString('base64'), language: 'es', vad_filter: true }), signal: AbortSignal.timeout(60000) }); } catch { throw Error('No pude llegar a Cloudflare.'); }
  const j = await r.json().catch(() => ({})), e = j.errors?.[0] || {};
  if (r.status === 429 || /allocation|neurons|limit/i.test(e.message || '')) throw Error('Se acabó la voz gratis de hoy. Mientras tanto, escribe.');
  if (r.status === 401 || r.status === 403) throw Error('Cloudflare no aceptó la clave de la voz.');
  if (!r.ok || typeof j.result?.text !== 'string') throw Error('No pude pasar tu voz a texto.');
  const s = Number(j.result.transcription_info?.duration); if (s > 0 && s < 7200) medir?.(s); return j.result.text.trim();
}
