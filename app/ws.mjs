// WebSocket mínimo para Node, solo texto.
import crypto from 'node:crypto';
export function aceptarWS(req,s,{alTexto=()=>{},alCerrar=()=>{},max=1<<20}={}){
  s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+crypto.createHash('sha1').update(req.headers['sec-websocket-key']+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')+'\r\n\r\n');
  s.setNoDelay(true);let buf=Buffer.alloc(0),partes=[],vivo=true,cerrado=false;
  const marco=(op,d)=>{const n=d.length;let h;if(n<126)h=Buffer.from([0x80|op,n]);else if(n<65536){h=Buffer.alloc(4);h[0]=0x80|op;h[1]=126;h.writeUInt16BE(n,2)}else{h=Buffer.alloc(10);h[0]=0x80|op;h[1]=127;h.writeBigUInt64BE(BigInt(n),2)}if(!s.destroyed)s.write(Buffer.concat([h,d]))};
  const fin=limpio=>{if(cerrado)return;cerrado=true;clearInterval(p);s.destroy();alCerrar(limpio===true)};
  const p=setInterval(()=>{if(!vivo)return fin();vivo=false;marco(9,Buffer.alloc(0))},20000);
  s.on('data',d=>{buf=Buffer.concat([buf,d]);for(;;){if(buf.length<2)return;const op=buf[0]&15,ult=buf[0]&128,m=buf[1]&128;let n=buf[1]&127,o=2;
    if(n===126){if(buf.length<4)return;n=buf.readUInt16BE(2);o=4}else if(n===127){if(buf.length<10)return;n=Number(buf.readBigUInt64BE(2));o=10}
    if(!m||n>max)return fin();if(buf.length<o+4+n)return;const k=buf.subarray(o,o+4),c=Buffer.from(buf.subarray(o+4,o+4+n));for(let i=0;i<n;i++)c[i]^=k[i&3];buf=buf.subarray(o+4+n);vivo=true;
    if(op===8){marco(8,Buffer.alloc(0));return fin(true)}if(op===9){marco(10,c);continue}if(op===10)continue;
    partes.push(c);if(partes.reduce((a,x)=>a+x.length,0)>max)return fin();if(ult){const t=Buffer.concat(partes).toString();partes=[];alTexto(t)}}});
  s.on('close',()=>fin());s.on('error',()=>fin());return{enviar:o=>marco(1,Buffer.from(JSON.stringify(o))),binario:d=>marco(2,d),cerrar:()=>fin(true)};
}
