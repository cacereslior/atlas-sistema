// Solo muestra avisos. No guarda páginas ni datos en el teléfono.
self.addEventListener('push',(e)=>{let d={};try{d=e.data.json()}catch{}e.waitUntil(self.registration.showNotification('ATLAS',{body:String(d.texto||'Hay algo nuevo.').slice(0,120),icon:'icono.png',tag:(d.tipo||'atlas')+(d.chat||''),data:{chat:d.chat||''}}))});
self.addEventListener('notificationclick',(e)=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window'}).then((l)=>{const c=e.notification.data?.chat;if(!l[0])return clients.openWindow(c?'/#chat='+c:'/');l[0].postMessage({chat:c});return l[0].focus()}))});
