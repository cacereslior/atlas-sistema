// Entrada de ATLAS. El cerebro es el de la app, pero con neuronas de adorno: antes de entrar no se carga ninguna nota.
{
const F={oscuro:'#242423',negro:'#101010',blanco:'#FFFFFF'},TE={oscuro:'#A9A6B6',negro:'#A09DB0',blanco:'#8E8A9C'},SU={oscuro:'#C9C3DA',negro:'#C9C3DA',blanco:'#6E6787'},VI={oscuro:'#D9CCFF',negro:'#D9CCFF',blanco:'#6A3FE0'};
const CO={oscuro:['#F0A070','#6CCBC2','#EC93BA','#82B4F5','#BDB9AC','#F6F1E2'],blanco:['#C2560F','#0C7F76','#B8326F','#1A62C5','#77736A','#2B2A33']};CO.negro=CO.oscuro;
class Entrada{
 // cuadro: segundos por cuadro. 30 por segundo basta para un giro lento y cuida la PC
 constructor(caja,o){this.o=o;this.caja=caja;this.c=document.createElement('canvas');this.c.setAttribute('aria-hidden','true');caja.prepend(this.c);this.reloj=o.reloj||(()=>performance.now());
  this.m=new Motor(this.c,{toca(){},reloj:this.reloj,filmar:true});this.c.style.pointerEvents='none';
  const r=UT.azar(21),N=[],E=[];for(let i=0;i<170;i++)N.push({id:i,zona:i%6,ti:'',tx:[],s:i});
  this.color=0;this.tono(o.tema,false);this.m.datos(N,[]);
  // cada neurona de adorno se une a sus vecinas más cercanas
  const M=this.m.N;M.forEach(a=>M.filter(b=>b!==a).map(b=>[Math.hypot(...a.p.map((x,k)=>x-b.p[k])),b]).sort((x,y)=>x[0]-y[0]).slice(0,2+(r()*2|0)).forEach(([,b],i)=>this.m.enlace(a.id,i===2?M[r()*170|0].id:b.id,1)));
  M.forEach(n=>{n.d=Math.min(1,Math.hypot(n.p[0]*.8,n.p[1]+.15,n.p[2]+.62)/1.45)});
  this.estado='reposo';this.t0=this.reloj();this.ini=this.t0;this.raton=[0,0];this.gx=0;this.gy=0;this.vivo=true;this.ap=o.quieto?.5:0;
  this.mover=e=>{const q=caja.getBoundingClientRect();this.raton=[(e.clientX-q.x)/q.width-.5,(e.clientY-q.y)/q.height-.5];this.ini=this.reloj();this.dormido=false};caja.parentNode.addEventListener('pointermove',this.mover);
  this.ro=new ResizeObserver(()=>this.cuadro());this.ro.observe(this.c);
  if(!o.filmar){let u=0;const bucle=t=>{if(!this.vivo)return;requestAnimationFrame(bucle);if(document.hidden||this.estado!=='si'&&t-u<32||this.dormido)return;u=t;this.cuadro()};requestAnimationFrame(bucle)}}
 tono(t,color){this.o.tema=t;this.color=color;this.m.tema({fondo:UT.hex(F[t]),tejido:UT.hex(TE[t]),viva:UT.hex(VI[t]),zonas:color?CO[t].map(UT.hex):Array(6).fill(UT.hex(SU[t])),claro:t==='blanco'})}
 vuela(){this.tv=this.reloj();this.zf=this.o.zona?.();this.dormido=false}
 pasa(e){this.tv=0;this.zf=null;this.estado=e;this.t0=this.reloj();this.ini=this.t0;this.dormido=false;this.z0=this.m.cam.zoom;if(e==='si')this.tono(this.o.tema,true);else if(this.color)this.tono(this.o.tema,false);this.cuadro()}
 cuadro(){const m=this.m,o=this.o,ah=this.reloj(),t=(ah-this.t0)/1000,s=(ah-this.ini)/1000,W=this.c.clientWidth,H=this.c.clientHeight,q=o.quieto;if(!W)return;
  m.margen=o.tel?{i:W*.02,d:W*.02,a:(this.zf||o.zona?.())?.[0]??H*.3,b:(this.zf||o.zona?.())?.[1]??H*.15}:{i:W*.36,d:-W*.03,a:H*.02,b:H*.02};
  const k=x=>UT.clamp(x,0,1),sv=x=>(x=k(x),x*x*(3-2*x));
  // giro lento; si nadie toca nada durante 45 s se detiene del todo
  const freno=1-sv((s-40)/5);if(!q){this.fase=(this.fase||0)+.033*freno;this.gx+=(this.raton[0]*.34-this.gx)*.06;this.gy+=(this.raton[1]*.16-this.gy)*.06}
  m.cam.yaw=-1.0+(q?0:Math.sin(this.fase*.28)*.3+this.gx);m.cam.pit=.17+(q?0:Math.sin(this.fase*.19)*.05+this.gy);
  const meta={reposo:.55,espera:.5,si:1,no:.22}[this.estado];this.ap+=(meta-this.ap)*(q?1:.09);m.apaga=this.ap;m.cam.zoom=1;
  const luz=n=>{if(this.estado==='espera'){if(q)return .3;const f=(t*.62)%1.35;return Math.exp(-Math.pow((n.d-f+.1)/.13,2))*.95}
   if(this.estado==='si'){const f=sv((t*1.5-n.d*.75)/.35);return q?.3:f*(1-.5*sv((t-.7)/.5))}return (n.luz||0)*.86};
  m.N.forEach(n=>{n.luz=luz(n);n.crece=1});m.E.forEach(e=>{e.luz=(e.a.luz+e.b.luz)*.42});
  if(this.estado==='si'&&!q){const z=this.tv?sv((ah-this.tv)/900):0;m.cam.zoom=1+z*z*3.2;const g=m.margen;for(const x in g)g[x]*=1-z;}
  m.pinta();if(freno===0&&this.estado==='reposo'&&!o.filmar)this.dormido=true}
 quita(){this.vivo=false;this.caja.parentNode?.removeEventListener('pointermove',this.mover);this.ro.disconnect();this.c.remove();const g=this.m.gl;setTimeout(()=>g.getExtension('WEBGL_lose_context')?.loseContext(),900)}
}
window.Entrada=Entrada;
}
