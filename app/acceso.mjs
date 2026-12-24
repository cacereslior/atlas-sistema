// Comprueba la firma que Cloudflare Access pone en cada petición que llega por el túnel.
import crypto from 'node:crypto';
export class Acceso {
  constructor({ equipo, aud, correo, certs }) { Object.assign(this, { emisor: `https://${equipo}.cloudflareaccess.com`, aud, correo: correo?.toLowerCase() }); this.url = certs || `${this.emisor}/cdn-cgi/access/certs`; this.llaves = new Map(); this.visto = 0; }
  async #llave(kid) {
    if (!this.llaves.has(kid) && Date.now() - this.visto > 30e3) { this.visto = Date.now(); const r = await fetch(this.url, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw Error('certificados ' + r.status); this.llaves = new Map((await r.json()).keys.map((k) => [k.kid, crypto.createPublicKey({ key: k, format: 'jwk' })])); }
    return this.llaves.get(kid);
  }
  async valida(t) {
    try {
      const [a, b, f, sobra] = String(t || '').split('.'); if (!f || sobra !== undefined) return false;
      const cab = JSON.parse(Buffer.from(a, 'base64url')), x = JSON.parse(Buffer.from(b, 'base64url')); if (cab.alg !== 'RS256') return false;
      const k = await this.#llave(cab.kid); if (!k || !crypto.verify('sha256', Buffer.from(`${a}.${b}`), k, Buffer.from(f, 'base64url'))) return false;
      const ya = Date.now() / 1000;
      return x.iss === this.emisor && [].concat(x.aud).includes(this.aud) && x.exp > ya && (!x.nbf || x.nbf <= ya + 5) && !!this.correo && String(x.email).toLowerCase() === this.correo;
    } catch { return false; }
  }
}
