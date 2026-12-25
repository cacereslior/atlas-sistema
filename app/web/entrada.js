'use strict';
// Entrada de ATLAS. Antes de entrar no se pide nada tuyo: la foto y el nombre salen de este aparato, y solo si ya entró alguna vez y sigue registrado.
const cargadas={},cargaJs=(f)=>cargadas[f]??=new Promise((si,no)=>{const v=document.querySelector('script[src^="app.js"]').getAttribute('src').split('?')[1]||'',s=document.createElement('script');s.src=f+(v?'?'+v:'');s.onload=si;s.onerror=()=>{delete cargadas[f];s.remove();no(Error('No pude cargar el dibujo.'))};document.head.append(s)});
const sueltaMalla=()=>{window.MALLA=null;delete cargadas['malla.js']}; // ya estEntá en la tarjeta gráfica: 800 KB menos en memoria
const guardado=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}return null};
const mio=()=>{try{return JSON.parse(guardado('atlas-yo'))||null}catch{return null}},conocer=(x)=>guardado('atlas-yo',JSON.stringify({...mio(),...x})),olvidame=()=>guardado('atlas-yo',null);
let dibEnt=null,dibujando=0,estEnt='',entMio=null,tFin=0,tBloq=0,entro=false;
const ENTRADAS=[['estrella','Estrella'],['cerebro','Cerebro']],cualEnt=()=>guardado('atlas-entrada')==='cerebro'?'cerebro':'estrella',sinMover=matchMedia('(prefers-reduced-motion:reduce)');
const saludo=()=>{const n=new Date().getHours();return n<5?'Buenas noches':n<12?'Buenos días':n<19?'Buenas tardes':'Buenas noches'},ALTO={bloqueo:'no',nuevo:'reposo'};

// ---------- el dibujo: solo se carga el elegido, y si falla se entra igual ----------
function sueltaDibujo(){dibujando++;try{dibEnt?.quita()}catch{}dibEnt=null}
async function dibuja1(){if(dibEnt)return;const vez=++dibujando,i=cualEnt(),e=$('entrada');e.dataset.i=i;try{for(const f of i==='cerebro'?['malla.js','tejido.js','ent-cerebro.js']:['cielo.js','estrella.js'])await cargaJs(f);if(vez!==dibujando||e.hidden)return;
dibEnt=new(i==='cerebro'?window.Entrada:window.Estrella)($('ent-dib'),{tema:raiz.dataset.tema==='suave'?'oscuro':raiz.dataset.tema,tel:innerWidth<=640,quieto:sinMover.matches,zona:()=>{const y=e.getBoundingClientRect(),z=raiz.currentCSSZoom||1;return[($('ent-sub').getBoundingClientRect().bottom-y.top)/z+22,(y.bottom-$('ent-acc').getBoundingClientRect().top)/z+22]}});
if(i==='cerebro')sueltaMalla();{const d=dibEnt;d.c.addEventListener('webglcontextlost',(x)=>{x.preventDefault();if(dibEnt===d)sueltaDibujo()})};dibEnt.pasa(ALTO[estEnt]||estEnt||'reposo')}catch(x){if(vez===dibujando){sueltaDibujo();console.info('Entrada sin dibujo: '+x.message)}}}
addEventListener('resize',()=>{if(dibEnt&&!$('entrada').hidden){dibEnt.o.tel=innerWidth<=640;dibEnt.dormido=false}});sinMover.addEventListener('change',()=>{if(dibEnt){dibEnt.o.quieto=sinMover.matches;dibEnt.pasa(dibEnt.estado)}});
setInterval(()=>{if(!$('entrada').hidden&&!document.hidden)horaEnt()},10e3);
function horaEnt(){const f=new Date(),t=f.toLocaleDateString('es',{weekday:'long',day:'numeric',month:'long'}).replace(/^./,(c)=>c.toUpperCase())+', '+hora(f);if($('ent-hora').textContent!==t)$('ent-hora').textContent=t}

// ---------- los estados: reposo, espera, si, no, bloqueo, nuevo ----------
function ponEnt(e,tit,sub,o={}){const antes=estEnt;estEnt=e;const s=$('entrada'),q=entMio;s.className=e;const cr=h('span','cara'+(q?'':' logo'));if(!q)cr.append(ico('atlas'));else if(q.foto){const i=h('img');i.alt='';i.onerror=()=>i.replaceWith((q.nombre[0]||'L').toUpperCase());i.src=q.foto;cr.append(i)}else cr.append((q.nombre?.[0]||'L').toUpperCase());
const m=e==='si'?h('i','mk',ico('bien')):e==='no'||e==='bloqueo'?h('i','mk w',ico('alerta')):null;$('ent-aro').replaceChildren(cr,...(m?[m]:[]));$('ent-tit').textContent=tit;$('ent-sub').textContent=sub;
const b=$('ent-boton');b.hidden=!o.boton;b.disabled=false;if(o.boton){b.textContent=o.boton;b.onclick=o.f;b.focus({preventScroll:true})}const w=$('ent-esp');w.hidden=!o.dice;w.className='esp'+(e==='si'?' ok':'');w.replaceChildren(...(o.dice?[e==='si'?ico('bien'):e==='espera'?h('span','gira'):null,h('span','',o.dice)].filter(Boolean):[]));horaEnt();if(dibEnt&&antes!==e)dibEnt.pasa(ALTO[e]||e)}
async function entrada(){
clearTimeout(tFin);clearTimeout(tBloq);entro=false;cerrado=true;Cer.olvida();olvidaTu();cierraMenu();cierraVentana();cierraCajon();ws?.close();ws=null;limpiar();$('app').hidden=true;$('app').inert=false;$('entrada').hidden=false;dibuja1();
try{const y=mio(),p=await api('puerta',y?.cred?{cred:y.cred}:{});if(!cerrado)return;if(y&&!p.conocido)olvidame();entMio=p.conocido&&y?.nombre?y:null;
if(p.bloqueo){const hasta=Date.now()+p.bloqueo;tBloq=setTimeout(()=>cerrado&&entrada(),p.bloqueo+500);return ponEnt('bloqueo','Espera 15 minutos','Hubo cinco intentos fallidos de entrar.',{dice:'Podrás probar a las '+hora(hasta)})}
const reg=p.registrado&&!(p.invita&&!p.conocido);if(!reg)return ponEnt('nuevo',TEL?'Este iPhone es nuevo':'Este aparato es nuevo',TEL&&!p.invita?'En tu PC, abre Configuración y toca «Añadir iPhone». Después vuelve aquí.':'Regístralo una sola vez. Desde ahora solo tú podrás entrar.',{boton:(TEL?'Registrar este iPhone con ':'Registrar esta PC con ')+LLAVE,f:()=>pasar(false)});
ponEnt('reposo',entMio?`${saludo()}, ${entMio.nombre}`:'Entra a ATLAS',entMio?'Qué gusto verte otra vez.':'Solo tú puedes entrar.',{boton:'Entrar con '+LLAVE,f:()=>pasar(true)})}catch(e){if(!(e instanceof Cerrada)&&cerrado){ponEnt('no','No encuentro tu PC',e.message+' Sigo intentando.');tBloq=setTimeout(()=>cerrado&&entrada(),2000)}}}
async function pasar(reg){ponEnt('espera',entMio?`${saludo()}, ${entMio.nombre}`:'Confirma que eres tú',TEL?'Mira tu iPhone.':'Sigue lo que pide la ventana de Windows.',{dice:'Esperando a '+LLAVE});
try{let cred;if(reg){const f=await firmar('entrar');await api('entrar',f);cred=f.credId}else{const r=await api('reto',{uso:'registrar'});let c;try{c=await navigator.credentials.create({publicKey:{challenge:bin(r.challenge),rp:{id:location.hostname,name:'ATLAS'},user:{id:crypto.getRandomValues(new Uint8Array(16)),name:'ATLAS',displayName:'ATLAS'},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'preferred'},timeout:120000}})}catch(e){throw Error(e.name==='NotAllowedError'?LLAVE+' se canceló.':e.message)}
await api('registrar',{id:r.id,credId:c.id,clientData:b64(c.response.clientDataJSON),authData:b64(c.response.getAuthenticatorData()),clave:b64(c.response.getPublicKey()),nombre:TEL?'iPhone':'PC con Windows'});cred=c.id}
conocer({cred});entro=true;ponEnt('si',entMio?`Hola, ${entMio.nombre}`:'Hola','Eres tú. Abriendo ATLAS.',{dice:'Listo'});abrir()}
catch(e){let p={};try{p=await api('puerta')}catch{}if(!cerrado)return;if(p.bloqueo)return entrada();const cancel=/se canceló/.test(e.message);ponEnt('no',reg?'No pude confirmar que eres tú':'No pude registrar este aparato',cancel?(TEL?'Prueba otra vez. También puedes usar el código de tu iPhone.':'Prueba otra vez. En la misma ventana también puedes usar tu PIN.'):e.message,{boton:'Probar otra vez',f:()=>pasar(reg)})}}
// La app se prepara detrás. La animación dura 1,6 segundos y se corta con un toque o una tecla
function abrir(){cerrado=false;const s=$('entrada');$('app').hidden=false;const de=location.hash.match(/^#chat=([\w-]+)$/);if(de){chatAhora=de[1];history.replaceState(null,'','/')}clave=chatAhora;ir('chat');conectar();if(!entro||s.hidden)return finEnt();$('app').inert=true;tFin=setTimeout(vaEnt,sinMover.matches?500:1000)}
function vaEnt(){clearTimeout(tFin);$('entrada').classList.add('fin');$('app').classList.add('llega');tFin=setTimeout(finEnt,sinMover.matches?0:620)}
function finEnt(){clearTimeout(tFin);entro=false;estEnt='';$('entrada').hidden=true;$('app').inert=false;$('app').classList.remove('llega');sueltaDibujo();if(!hayPagina())$('texto').focus()}
for(const n of['pointerdown','keydown'])addEventListener(n,(e)=>{if(entro&&!$('entrada').hidden&&estEnt==='si'){e.preventDefault();e.stopPropagation();finEnt()}},true);

// ---------- lo que este aparato recuerda para saludarte ----------
async function recuerdame(){const y=yo(),a=mio();if(!a?.cred||cerrado||!L.yo)return;if(a.nombre!==y.nombre)conocer({nombre:y.nombre});if((a.v||0)!==(y.foto||0)){if(!y.foto)return conocer({foto:null,v:0});try{const b=await bytes('foto'),u=await new Promise((si,no)=>{const l=new FileReader();l.onload=()=>si(l.result);l.onerror=no;l.readAsDataURL(b)});if(!cerrado&&yo().foto===y.foto)conocer({foto:u,v:y.foto})}catch{}}}
for(const[k,n]of ENTRADAS){const b=h('button','',n);b.type='button';b.dataset.ent=k;b.onclick=()=>{guardado('atlas-entrada',k);pintaEnt()};$('sel-entrada').append(b)}
function pintaEnt(){for(const b of $('sel-entrada').children)b.setAttribute('aria-pressed',b.dataset.ent===cualEnt())}pintaEnt();
