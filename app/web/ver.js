'use strict';
// Ver imágenes en el chat y abrir las páginas de un proyecto. Las páginas van en un marco aislado: sin red, sin sesión y sin nada de ATLAS.
const IMG=/\.(png|jpe?g|gif|webp|avif|heic|svg)$/i,PAG=/\.html?$/i,LOCAL=/(!?)\[([^\]\n]*)\]\(\s*<?(?!https?:|data:|javascript:)([^<>\n]+?\.(?:png|jpe?g|gif|webp|avif|heic|svg|html?))>?\s*\)/i;
let deN=null; // de qué mensaje es lo que se dibuja; vacío mientras Claude todavía escribe
const nombreDe=(r)=>{let n=r.split(/[\\/]/).pop();try{n=decodeURIComponent(n)}catch{}return n};
function conArchivos(t){const f=document.createDocumentFragment();let m;while((m=t.match(LOCAL))){const a=t.slice(0,m.index).replace(/[ \t]*\n$/,'');if(a.trim())f.append(linea(a));const n=m[2].trim()||nombreDe(m[3]);f.append(deN===null?h('span','gris',n):PAG.test(m[3])?tarjetaPag(m[3],n):IMG.test(m[3])&&m[1]?foto(m[3],n,deN):h('span','ver-l',n+' ',botonVer(m[3],{chat:chatAhora},n)));t=t.slice(m.index+m[0].length).replace(/^\n/,'')}if(t.trim())f.append(linea(t));return f}

// ---------- imágenes ----------
const fotos=new Map();
function trae(ruta,de,n){const k=JSON.stringify([ruta,de,n]);if(!fotos.has(k)){const p=(async()=>{let r;try{r=await fetch('/api/imagen',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({ruta,...de})})}catch{throw Error('No hay conexión con ATLAS.')}if(r.status===401){entrada();throw new Cerrada('Vuelve a entrar.')}if(!r.ok)throw Error((await r.json()).error||'No pude mostrarla.');return URL.createObjectURL(await r.blob())})();fotos.set(k,p);p.catch(()=>fotos.delete(k));if(fotos.size>60){const[v,q]=fotos.entries().next().value;fotos.delete(v);q.then((u)=>URL.revokeObjectURL(u)).catch(()=>{})}}return fotos.get(k)}
const cerca=new IntersectionObserver((l)=>{for(const x of l)if(x.isIntersecting){cerca.unobserve(x.target);x.target.carga?.()}},{root:$('rollo'),rootMargin:'900px'});
function foto(ruta,nombre,n){const de={chat:chatAhora},i=h('img'),b=h('button','foto',i,h('span','fo-n',ico('imagen'),h('span','',nombre)));b.type='button';b.title='Ampliar '+nombre;b.setAttribute('aria-label','Ampliar '+nombre);i.alt=nombre;i.hidden=true;b.disabled=true;
const mal=(t)=>{b.classList.add('rota');b.lastChild.lastChild.textContent=nombre+'. '+t;i.remove()};i.onerror=()=>mal('No pude mostrarla.');i.onload=()=>{b.disabled=false;b.classList.add('lista-f')};b.carga=async()=>{try{i.src=await trae(ruta,de,n);i.hidden=false}catch(e){mal(e.message)}};b.onclick=()=>verImagen(ruta,nombre,de,n);cerca.observe(b);return b}
let antesV=null;const tapa=(si)=>{$('app').inert=si;if(si)antesV??=document.activeElement;else{antesV?.focus?.({preventScroll:true});antesV=null}};
async function verImagen(ruta,nombre,de,n){const u=await trae(ruta,de,n??Date.now()),i=h('img');i.alt=nombre;i.src=u;$('v-tit').textContent=nombre;$('v-area').replaceChildren(i);$('v-area').classList.remove('grande');$('visor').hidden=false;tapa(true);$('v-cerrar').focus({preventScroll:true});i.onerror=()=>{cierraVisor();avisar('No pude mostrar esa imagen.')}}
function ampliar(e){const a=$('v-area'),i=a.querySelector('img');if(!i)return;const r=i.getBoundingClientRect(),x=e?.clientX!=null?(e.clientX-r.left)/r.width:.5,y=e?.clientX!=null?(e.clientY-r.top)/r.height:.5,g=a.classList.toggle('grande');$('v-mas').setAttribute('aria-pressed',g);$('v-mas').lastChild.textContent=g?'Reducir':'Ampliar';if(g){a.scrollLeft=x*a.scrollWidth-a.clientWidth/2;a.scrollTop=y*a.scrollHeight-a.clientHeight/2}}
function cierraVisor(){if($('visor').hidden)return;$('visor').hidden=true;$('v-area').replaceChildren();$('v-mas').lastChild.textContent='Ampliar';$('v-mas').setAttribute('aria-pressed',false);tapa(false)}
$('v-area').onclick=(e)=>{if(e.target.tagName==='IMG')ampliar(e);else cierraVisor()};$('v-mas').onclick=()=>ampliar();$('v-cerrar').onclick=cierraVisor;

// ---------- páginas ----------
let pag=null;const hayPagina=()=>!!pag;
const botonVer=(ruta,de,n)=>PAG.test(ruta)?boton('Abrir',()=>abrirPagina(ruta,de,n)):IMG.test(ruta)?boton('Ver',()=>verImagen(ruta,n||nombreDe(ruta),de)):null;
const tarjetaPag=(ruta,n)=>h('div','t pagina',ico('abrir'),h('div','',h('b','',n),h('p','gris','Se abre aquí, sin internet')),boton('Abrir',()=>abrirPagina(ruta,{chat:chatAhora},n),'principal'));
async function abrirPagina(ruta,de,nombre){const r=await api('abrir',{ruta,...de}),f=h('iframe');f.setAttribute('sandbox','allow-scripts');f.setAttribute('allow','');f.referrerPolicy='no-referrer';f.title=nombre||r.nombre;f.src=r.url;pag={ruta,de,nombre:nombre||r.nombre,tocada:false};$('j-tit').textContent=pag.nombre;$('j-area').replaceChildren(f);pregunta();$('juego').hidden=false;tapa(true);f.onload=()=>f.focus();if(r.faltan.length)avisar('A esta página le faltan piezas: '+r.faltan.join(', '))}
function cierraPagina(){if(!pag)return;pag=null;$('juego').hidden=true;$('j-area').replaceChildren();tapa(false)}
// cerrar o volver a empezar borra lo que llevas en la página: si ya la tocaste, primero se pregunta
function pregunta(que,f){const q=$('j-preg');q.hidden=!f;if(!f)return q.replaceChildren();q.replaceChildren(h('span','','Se pierde lo que llevas en esta página.'),h('div','bs',boton(que,()=>{pregunta();return f()},'principal'),boton('Seguir aquí',()=>{pregunta();$('j-area').firstChild?.focus()})))}
const conAviso=(que,f)=>()=>pag?.tocada?pregunta(que,f):f();
$('j-cerrar').onclick=conAviso('Cerrar',cierraPagina);$('j-otra').onclick=conAviso('Empezar de nuevo',()=>abrirPagina(pag.ruta,pag.de,pag.nombre).catch((e)=>avisar(e.message)));
// Jugar es usar ATLAS: un toque real dentro del marco cuenta para no cerrar la sesión. Lo dice el navegador, no la página
setInterval(()=>{if(!pag||cerrado||document.hidden||!navigator.userActivation?.isActive||document.activeElement?.tagName!=='IFRAME')return;pag.tocada=true;if(Date.now()-toque>60e3){toque=Date.now();api('activo').catch(()=>{})}},1000);
addEventListener('keydown',(e)=>{if(e.key==='Escape')cierraVisor()});
async function paraVer(p){const c=$('pr-ver');if(c.dataset.p!==p.id){c.replaceChildren();c.dataset.p=p.id}if(!p.carpeta||p.falta)return c.replaceChildren();let l;try{l=(await api('paraVer',{id:p.id})).lista}catch{return}if(proyV!==p.id)return;const de={proyecto:p.id};c.replaceChildren(...(l.length?[h('h2','','Para ver'),...l.slice(0,innerWidth<=640?3:6).map((x)=>{const b=h('button','pc',ico(x.pagina?'abrir':'imagen'),h('div','',h('b','',x.nombre),h('p','',x.pagina?'Se abre aquí, sin internet':'Imagen')),h('span','es gris',x.pagina?'Abrir':'Ver'));b.type='button';b.onclick=()=>prueba(()=>x.pagina?abrirPagina(x.ruta,de,x.nombre):verImagen(x.ruta,x.nombre,de));return b})]:[]))}

// ---------- esperar el sí de Lior ----------
function pausaSi(i){if(i.ya||!pausa||i.p!==pausa)return i.el.replaceChildren(h('div','nota',i.dijo?'Dijiste que sí.':i.dejado?'No seguí con este trabajo.':'Me escribiste antes de decir que sí.'));i.el.replaceChildren(h('div','t',h('div','',h('b','','Espero tu sí.'),' No hago nada más hasta que me lo digas. Si quieres cambios, escríbelos.'),h('div','dec',h('div','bs',boton('Sí, adelante',()=>decir('Sí, adelante'),'principal'),boton('No seguir',()=>api('noSeguir',{chat:chatAhora}))))))}
function decir(texto){const c={chat:chatAhora,id:crypto.randomUUID(),texto,adjuntos:[]};cola.push(c);guardaCola();dibujaCola(c);pintarVivo();alFinal(true);return pendientes()}
