// Comprueba Windows Hello / Face ID (WebAuthn) sin paquetes externos.
import crypto from 'node:crypto';
const b=s=>Buffer.from(s,'base64url'), sha=x=>crypto.createHash('sha256').update(x).digest();
export class Claves{
  constructor({rpId,origen,vence=300000}){Object.assign(this,{rpId,origen,vence});this.retos=new Map()}
  reto(uso,datos=null){const id=crypto.randomUUID(); // el reto resume la acción exacta: si cambia, la firma no sirve
    const challenge=crypto.createHash('sha256').update(crypto.randomBytes(32)).update(JSON.stringify([uso,datos])).digest('base64url');
    this.retos.set(id,{challenge,uso,datos,hasta:Date.now()+this.vence});return{id,challenge}}
  #tomar(id,uso){const r=this.retos.get(id);this.retos.delete(id);if(!r)throw Error('reto usado o desconocido');if(Date.now()>r.hasta)throw Error('reto vencido');if(r.uso!==uso)throw Error('reto de otro uso');return r}
  #comun(r,tipo,cdj,ad){const c=JSON.parse(cdj);if(c.type!==tipo)throw Error('tipo');if(c.challenge!==r.challenge)throw Error('la firma es de otra acción');if(c.origin!==this.origen)throw Error('origen '+c.origin);
    if(!ad.subarray(0,32).equals(sha(this.rpId)))throw Error('dirección');if((ad[32]&5)!==5)throw Error('sin verificación de la persona')}
  registrar(id,x){const r=this.#tomar(id,'registrar'),ad=b(x.authData);this.#comun(r,'webauthn.create',b(x.clientData),ad);
    const n=ad.readUInt16BE(53);if(!ad.subarray(55,55+n).equals(b(x.credId)))throw Error('identificador');
    crypto.createPublicKey({key:b(x.clave),format:'der',type:'spki'});return{credId:x.credId,clave:x.clave,contador:ad.readUInt32BE(33)}}
  comprobar(id,uso,x,ap){const r=this.#tomar(id,uso),ad=b(x.authData),cd=b(x.clientData);if(!ap||ap.credId!==x.credId)throw Error('aparato no registrado');this.#comun(r,'webauthn.get',cd,ad);
    if(!crypto.verify('sha256',Buffer.concat([ad,sha(cd)]),crypto.createPublicKey({key:b(ap.clave),format:'der',type:'spki'}),b(x.firma)))throw Error('firma falsa');
    const n=ad.readUInt32BE(33);if(n&&n<=ap.contador)throw Error('contador repetido');ap.contador=n;return r.datos}
}
