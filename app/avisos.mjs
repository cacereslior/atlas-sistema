// Avisos al teléfono (Web Push, VAPID y aes128gcm) sin paquetes externos.
import crypto from 'node:crypto';
export function crearVapid(){const{publicKey,privateKey}=crypto.generateKeyPairSync('ec',{namedCurve:'P-256'});const j=privateKey.export({format:'jwk'});return{jwk:j,publica:Buffer.concat([Buffer.from([4]),Buffer.from(j.x,'base64url'),Buffer.from(j.y,'base64url')]).toString('base64url')}}
const hk=(sal,ikm,info,n)=>Buffer.from(crypto.hkdfSync('sha256',ikm,sal,info,n));
export async function avisar(sus,datos,vapid,contacto){
  const ua=Buffer.from(sus.keys.p256dh,'base64url'),e=crypto.createECDH('prime256v1'),pub=e.generateKeys(),sal=crypto.randomBytes(16);
  const ikm=hk(Buffer.from(sus.keys.auth,'base64url'),e.computeSecret(ua),Buffer.concat([Buffer.from('WebPush: info\0'),ua,pub]),32);
  const c=crypto.createCipheriv('aes-128-gcm',hk(sal,ikm,'Content-Encoding: aes128gcm\0',16),hk(sal,ikm,'Content-Encoding: nonce\0',12));
  const ct=Buffer.concat([c.update(Buffer.concat([Buffer.from(JSON.stringify(datos)),Buffer.from([2])])),c.final(),c.getAuthTag()]);
  const h=Buffer.alloc(5);h.writeUInt32BE(4096,0);h[4]=65;
  const j=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),t=j({typ:'JWT',alg:'ES256'})+'.'+j({aud:new URL(sus.endpoint).origin,exp:Math.floor(Date.now()/1000)+3600*12,sub:contacto});
  const f=crypto.sign('sha256',Buffer.from(t),{key:crypto.createPrivateKey({key:vapid.jwk,format:'jwk'}),dsaEncoding:'ieee-p1363'}).toString('base64url');
  const r=await fetch(sus.endpoint,{method:'POST',headers:{Authorization:`vapid t=${t}.${f}, k=${vapid.publica}`,'Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream',TTL:'600',Urgency:'high'},body:Buffer.concat([sal,h,pub,ct])});
  return{estado:r.status,texto:(await r.text()).slice(0,200)};
}
