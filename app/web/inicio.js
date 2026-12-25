'use strict';
if (TEL) $('menos').closest('.linea').querySelector('p').textContent = 'Letras y botones, solo en este iPhone';
let toque=0;for(const n of['keydown','pointerdown'])addEventListener(n,()=>{if(cerrado||Date.now()-toque<60e3)return;toque=Date.now();api('activo').catch(()=>{})});
document.addEventListener('visibilitychange',()=>raiz.classList.toggle('oculta',document.hidden));
$('busca').oninput=()=>pintaCon();$('btn-volver').onclick=()=>raiz.classList.remove('ver');limpiar();puede();tema(raiz.dataset.tema);zoom(z);
api('puerta').then(async()=>{const r=await fetch('/api/activo',{method:'POST',body:JSON.stringify({nueva:!sessionStorage.abierta})});r.ok?abrir():entrada()}).catch(()=>entrada());
// Versión nueva: la página se renueva sola al volver a ella, nunca mientras grabas, escribes o adjuntas algo
const VERSION=document.querySelector('script[src^="app.js"]').getAttribute('src');$('version').textContent='Versión '+(VERSION.split('=')[1]||'').slice(0,4)+'. Se actualiza sola.';let mirando=false;
async function renovar(){if(mirando||document.hidden)return;mirando=true;try{const r=await fetch('/',{redirect:'manual',cache:'no-store'});if(!r.ok)return;const n=(await r.text()).match(/app\.js\?v=[0-9a-f]+/)?.[0];if(!n||n===VERSION||sessionStorage.renovada===n||G||hayPagina()||adj.length||$('texto').value.trim())return;sessionStorage.renovada=n;location.reload()}catch{}finally{mirando=false}}
document.addEventListener('visibilitychange',renovar);addEventListener('pageshow',renovar);setInterval(renovar,60e3);
