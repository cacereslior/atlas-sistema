// Entrada «Estrella»: el cielo real alrededor de Atlas, una estrella de las Pléyades. Sin librerías y sin ningún dato privado.
{
const lim=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),sv=x=>(x=lim(x),x*x*(3-2*x)),mez=(a,b,k)=>a+(b-a)*k;
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
class Escena{
 constructor(caja,o){this.o=o;this.claro=o.tema==='blanco';this.caja=caja;this.c=document.createElement('canvas');this.c.setAttribute('aria-hidden','true');this.c.style.pointerEvents='none';caja.prepend(this.c);
  this.gl=this.c.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true,powerPreference:'low-power'});if(!this.gl){this.c.remove();throw Error('sin WebGL2')}
  this.reloj=o.reloj||(()=>performance.now());this.estado='reposo';this.t0=this.ini=this.ult=this.reloj();this.raton=[0,0];this.gx=this.gy=this.fase=0;this.vivo=true;this.capas=[];
  this.mover=e=>{const q=caja.getBoundingClientRect();this.raton=[(e.clientX-q.x)/q.width-.5,(e.clientY-q.y)/q.height-.5];this.ini=this.reloj();this.dormido=false};caja.parentNode.addEventListener('pointermove',this.mover);
  this.crea();this.ro=new ResizeObserver(()=>{this.zonas=null;this.cuadro()});this.ro.observe(this.c);
  // en reposo, 30 cuadros por segundo; el vuelo de entrada va a todos los que dé la pantalla; con «Reducir movimiento» solo se dibuja al cambiar algo
  if(!o.filmar){let u=0;const b=t=>{if(!this.vivo)return;requestAnimationFrame(b);if(document.hidden||this.estado!=='si'&&t-u<32||this.dormido)return;u=t;this.cuadro()};requestAnimationFrame(b)}}
 prog(v,f){const g=this.gl,p=g.createProgram();for(const [t,s] of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){const h=g.createShader(t);g.shaderSource(h,'#version 300 es\nprecision highp float;precision highp int;\n'+s);g.compileShader(h);if(!g.getShaderParameter(h,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(h));g.attachShader(p,h)}
  g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));const U={};return{p,u:n=>U[n]??=g.getUniformLocation(p,n)}}
 // atributos entrelazados de números con coma: [cantidad,…]
 malla(d,A,ix){const g=this.gl,v=g.createVertexArray();g.bindVertexArray(v);g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,d,g.STATIC_DRAW);const p=A.reduce((a,b)=>a+b);let o=0;A.forEach((n,i)=>{g.enableVertexAttribArray(i);g.vertexAttribPointer(i,n,g.FLOAT,false,p*4,o*4);o+=n});
  if(ix){g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ELEMENT_ARRAY_BUFFER,ix,g.STATIC_DRAW)}g.bindVertexArray(null);return{v,n:ix?ix.length:d.length/p}}
 tono(t){this.o.tema=t;this.claro=t==='blanco'}
 pasa(e){this.estado=e;this.t0=this.ini=this.reloj();this.dormido=false;this.va=false;this.zonas=null;this.cambia?.(e);this.cuadro()}
 vuela(){this.t0=this.reloj()-340;this.va=true;this.dormido=false} // la página ya está lista detrás: ahora sí despega
 cuadro(){if(!this.vivo)return;const g=this.gl,q=!!this.o.quieto,ah=this.reloj();if(!this.va||!this.W){this.cw=this.c.clientWidth;this.ch=this.c.clientHeight}const W=this.cw,H=this.ch;if(!W||!H)return;
  const e=Math.min(devicePixelRatio||1,2),w=Math.round(W*e),h=Math.round(H*e);if(this.c.width!==w||this.c.height!==h){this.c.width=w;this.c.height=h}
  const dt=Math.min(.05,(ah-this.ult)/1000);this.ult=ah;const freno=1-sv(((ah-this.ini)/1000-40)/5);if(!q){this.fase+=dt*freno;this.gx+=(this.raton[0]-this.gx)*.06;this.gy+=(this.raton[1]-this.gy)*.06}else this.gx=this.gy=0;
  g.viewport(0,0,w,h);this.W=W;this.H=H;this.esc=e;this.dibuja((ah-this.t0)/1000,dt,q);
  if(!this.o.filmar&&(freno===0&&this.estado==='reposo'||q&&(ah-this.t0)>1200&&this.asentado!==false))this.dormido=true}
 nota(t,c){const d=document.createElement('span');d.className='rot '+(c||'');d.textContent=t;this.caja.append(d);this.capas.push(d);return d}
 pon(d,x,y,a){d.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;d.style.opacity=a.toFixed(3)}
 quita(){this.vivo=false;this.ro.disconnect();this.caja.parentNode?.removeEventListener('pointermove',this.mover);this.capas.forEach(d=>d.remove());this.c.remove();const g=this.gl;setTimeout(()=>g.getExtension('WEBGL_lose_context')?.loseContext(),900)}
}

class Estrella extends Escena{
 crea(){const C=window.CIELO,q=new Int16Array(bytes(C.e)),n=q.length/4,d=new Float32Array(n*6);for(let i=0;i<n;i++){const k=q[i*4+3];d.set([q[i*4]/32767,q[i*4+1]/32767,q[i*4+2]/32767,(k&255)/20-2,(k>>8)/50-.4,i*.618%1],i*6)}
  // el cielo se apaga detrás del texto aquí mismo: una máscara de CSS obligaría a recomponer toda la pantalla en cada cuadro
  const SO=`uniform vec2 res;uniform float tel,ab;float som(){vec2 p=gl_FragCoord.xy/res;p.y=1.-p.y;float a=tel>.5?(p.y<.8?mix(.12,1.,clamp((p.y-.24)/.14,0.,1.)):mix(1.,.2,clamp((p.y-.8)/.14,0.,1.))):mix(.10,1.,clamp((length(p/vec2(.78,.92))-.42)/.36,0.,1.));return mix(a,1.,ab);}`;
  const pro=`uniform vec2 c,s;uniform float gi;vec2 pr(vec3 p){float k=2./(1.+p.z),a=cos(gi),b=sin(gi);vec2 v=p.xy*k;return c+vec2(a*v.x-b*v.y,b*v.x+a*v.y)*s;}`;
  this.E=this.prog(pro+`layout(location=0)in vec3 p;layout(location=1)in vec3 d;uniform float e,z,ti,claro,ap;out vec3 K;out float A,G;
void main(){vec2 v=pr(p);float m=d.x-log(z)*.55,b=max(0.,5.2-m),r=.72+b*.46+max(0.,2.6-m)*.75;A=clamp(1.42-m*.158,.13,1.)*(1.-.16*sin(ti*(1.+d.z*2.)+d.z*40.))*ap;G=step(m,2.9);float w=r*(G>.5?7.:2.6);gl_PointSize=min(w*e+1.,190.);gl_Position=vec4(v,0.,1.);
float t=clamp(d.y,-.3,1.7);vec3 h=t<.45?mix(vec3(.68,.79,1.),vec3(1.,.98,.95),(t+.3)/.75):mix(vec3(1.,.98,.95),vec3(1.,.72,.46),(t-.45)/1.25);K=mix(h,h*h*h*.42*vec3(.75,.7,.9),claro);}`,
`in vec3 K;in float A,G;uniform float claro;out vec4 o;SOMBRA void main(){float r=length(gl_PointCoord-.5)*2.,f=fwidth(r)*1.2,a;if(G>.5){float n=.2;a=smoothstep(n+f,n-f,r)+(claro>.5?.16:.34)*exp(-r*r*7.)*smoothstep(1.,.5,r);}else a=smoothstep(.85,.25,r);a=min(a,1.)*A;o=vec4(K*a,a)*som();}`.replace('SOMBRA',SO));
  this.L=this.prog(pro+`layout(location=0)in vec3 a;layout(location=1)in vec3 b;layout(location=2)in vec2 q;uniform vec2 vp;uniform float g;out float D,S;void main(){vec2 x=pr(a),y=pr(b),d=normalize((y-x)*vp+1e-6);float l=length((y-x)*vp),m=min(.35,7./max(l,1.));x=mix(x,y,m);y=y-(y-x)*m/(1.-m);vec2 p=mix(x,y,q.x);vec3 w=mix(a,b,q.x);D=acos(clamp(w.z,-1.,1.));S=q.y;gl_Position=vec4(p+vec2(-d.y,d.x)*q.y*g/vp,0.,1.);}`,
`in float D,S;uniform float f,base,lle;uniform vec3 co;out vec4 o;SOMBRA void main(){float r=smoothstep(f,f-.10,D),h=exp(-pow((D-f+.05)/.06,2.));float a=(base+lle*r+.55*h*step(.001,f))*smoothstep(1.,.35,abs(S));o=vec4(co*a,a)*som();}`.replace('SOMBRA',SO));
  this.e=this.malla(d,[3,3]);const S=[];for(let i=0;i<C.l.length;i+=6){const A=C.l.slice(i,i+6);for(const v of [[0,-1],[1,-1],[1,1],[0,-1],[1,1],[0,1]])S.push(...A,...v)}this.l=this.malla(new Float32Array(S),[3,3,2]);
  this.no=C.n.map(([t,...p])=>[this.nota(t),p]);this.at=this.nota('Atlas','at');this.lle=0;this.f=0;this.ap=.9}
 dibuja(t,dt,q){const g=this.gl,E=this.estado,W=this.W,H=this.H,o=this.o;
  const si=E==='si',zz=si&&!q&&this.va?sv((t-.34)/.98):0,z=Math.exp(zz*zz*4.3),S=(o.tel?H*.74:Math.max(W*.60,H*.98))*z;
  const cx=W*(o.tel?.5:.655),cy=H*(o.tel?.545:.47),k=1-zz,gi=(o.tel?-.62:-.12)+Math.sin(this.fase*.05)*.10+zz*.35,px=cx-this.gx*22*k,py=cy-this.gy*16*k;
  const c=[px/W*2-1,1-py/H*2],s=[S/W*2,S/H*2],suave=(a,b)=>q||!dt?b:mez(a,b,.1);
  this.lle=suave(this.lle,{reposo:0,espera:.34,si:.72,no:0}[E]);this.ap=suave(this.ap,{reposo:.92,espera:1,si:1,no:.45}[E]);if(E==='espera')this.f=q?2:t*.42%1.75;else if(si)this.f=Math.max(this.f>1.1?0:this.f,0)+ (q?2:dt*3.4);else this.f=q?0:Math.max(0,this.f-dt*2.4);
  const v=P=>P;g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);g.disable(g.DEPTH_TEST);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);
  const uni=(P,u)=>{g.useProgram(P.p);g.uniform2fv(P.u('c'),c);g.uniform2fv(P.u('s'),s);g.uniform1f(P.u('gi'),gi);g.uniform2f(P.u('res'),this.c.width,this.c.height);g.uniform1f(P.u('tel'),+!!o.tel);g.uniform1f(P.u('ab'),sv(zz*2));for(const n in u)Array.isArray(u[n])?g['uniform'+u[n].length+'fv'](P.u(n),u[n]):g.uniform1f(P.u(n),u[n])};
  uni(this.L,{vp:[W/2,H/2],g:si?1.7:1.35,f:this.f,base:(E==='no'?.07:.15)*k,lle:this.lle*k,co:E==='no'?(this.claro?[.54,.35,0]:[.95,.75,.36]):this.claro?[.42,.25,.88]:[.77,.69,1]});g.bindVertexArray(this.l.v);g.drawArrays(g.TRIANGLES,0,this.l.n);
  uni(this.E,{e:this.esc,z,ti:q?0:this.fase*1.6,claro:+this.claro,ap:this.ap});g.bindVertexArray(this.e.v);g.drawArrays(g.POINTS,0,this.e.n);
  const pr=p=>{const h=2/(1+p[2]),a=Math.cos(gi),b=Math.sin(gi),x=p[0]*h,y=p[1]*h;return[px+(a*x-b*y)*S,py-(b*x+a*y)*S]};
  // los nombres no se dibujan encima del texto ni del botón
  if(zz>.2){if(!this.sinN){this.sinN=true;for(const [d] of this.no)d.style.opacity=0}const aw=1-Math.max(0,zz-.55)*4;this.pon(this.at,px-22,py-24,Math.max(0,aw));this.asentado=true;if(zz>=1)this.dormido=true;return}
  if(this.estado!=='si')this.zonas=null;const X=this.zonas??=(()=>{const Z=this.caja.currentCSSZoom||1,C=this.caja.getBoundingClientRect(),X=[...this.caja.parentNode.querySelectorAll('.tx>*,.rel')].map(e=>e.getBoundingClientRect()).map(T=>[(T.x-C.x)/Z-16,(T.y-C.y)/Z-12,(T.right-C.x)/Z+16,(T.bottom-C.y)/Z+12]);return X})();
  for(const [d,p] of this.no){const [x,y]=pr(p),w=d._w??=d.offsetWidth,ok=x-w/2>12&&x+w/2<W-12&&y>20&&y<H-20&&!X.some(q=>x+w/2>q[0]&&x-w/2<q[2]&&y+10>q[1]&&y-10<q[3]);this.pon(d,x-w/2,y-9,ok?(E==='no'?.35:.72)*Math.max(0,1-zz*5):0)}
  const aw=this.at._w??=this.at.offsetWidth,tapa=X.some(q=>px-22+aw>q[0]&&px-22<q[2]&&py-6>q[1]&&py-24<q[3]);this.pon(this.at,px-22,py-24,tapa?0:Math.max(0,1-Math.max(0,zz-.55)*4));this.asentado=true}
}
window.Estrella=Estrella;
}
