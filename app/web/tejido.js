// Motor del Cerebro: dibuja el tejido, las neuronas (notas) y los axones (enlaces) en WebGL2.
// No dibuja nada si nada cambia: cada llamada a pedir() pinta un solo cuadro.
{
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), mix=(a,b,k)=>a+(b-a)*k;
const suave=k=>1-Math.pow(1-clamp(k,0,1),3), vaiven=k=>(k=clamp(k,0,1),k*k*(3-2*k));
const azar=n=>{let s=n*2654435761>>>0;return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);

const V_CAM=`uniform mat3 R;uniform vec3 T;uniform vec4 E;uniform vec2 O;
vec3 aVista(vec3 p){return R*(p-T);}
vec4 aPantalla(vec3 v){float w=E.w-v.z;return vec4(v.xy*E.xy*E.w+O*w,(-v.z*.2)*w,w);}
float hondo(vec3 v){return smoothstep(-.7,.7,v.z);}`;
const TEJIDO=[`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in float s;layout(location=3) in float z;
${V_CAM}uniform float zona;out vec3 vN,vV;out float vS,vZ;
void main(){vec3 v=aVista(p);vN=R*n;vV=vec3(0,0,E.w)-v;vS=s;vZ=zona<0.?0.:abs(z-zona)<.5?1.:0.;gl_Position=aPantalla(v);}`,
`#version 300 es
precision highp float;in vec3 vN,vV;in float vS,vZ;uniform vec3 fondo,tej,zcol;uniform float claro,peso;out vec4 o;
void main(){vec3 n=normalize(vN);float c=abs(dot(n,normalize(vV)));float borde=pow(1.-c,2.4);float cima=1.-smoothstep(.02,.42,vS);
float luz=max(0.,dot(n,normalize(vec3(-.35,.75,.6))));
float k=claro>.5?.03+.50*borde+.17*(1.-cima)+.05*(1.-luz):.015+.60*borde*(.4+.6*cima)+.12*luz*cima;
float a=clamp(k*(1.+vZ*.9)*peso,0.,1.);o=vec4(mix(tej,zcol,vZ*.85)*a,a);}`];
const CURVA=[`#version 300 es
layout(location=0) in vec2 q;layout(location=1) in vec3 a;layout(location=2) in vec3 m;layout(location=3) in vec3 b;
layout(location=4) in vec4 ca;layout(location=5) in vec4 cb;layout(location=6) in vec4 d;layout(location=7) in vec2 g;
${V_CAM}uniform vec2 px;out vec4 vC;out float vT,vL;flat out vec4 vD;
vec3 B(float t){return mix(mix(a,m,t),mix(m,b,t),t);}
void main(){float t=q.x;vec3 v=aVista(B(t));vec4 s=aPantalla(v),s2=aPantalla(aVista(B(t+.01)));
vec2 dir=(s2.xy/s2.w-s.xy/s.w)/px;dir=length(dir)>1e-5?normalize(dir):vec2(1,0);
float an=mix(g.x,g.y,t)*(1.+d.y*.9);float w=max(an,1.);
s.xy+=vec2(-dir.y,dir.x)*q.y*(w*.5+1.)*px*s.w;gl_Position=s;vL=q.y*(w*.5+1.);
vC=mix(ca,cb,t);vC.a*=mix(.24,1.,hondo(v))*min(an,1.)*d.w;vT=t;vD=vec4(d.xyz,w*.5);}`,
`#version 300 es
precision highp float;in vec4 vC;in float vT,vL;flat in vec4 vD;uniform vec3 viva;uniform float claro;out vec4 o;
void main(){if(vT>vD.z)discard;float orilla=clamp(vD.w+.5-abs(vL),0.,1.);
float cola=vD.y*(.42+.95*smoothstep(-.32,0.,vT-vD.x)*(1.-smoothstep(0.,.05,vT-vD.x)));
float a=clamp(max(vC.a,cola),0.,1.)*orilla;vec3 c=mix(vC.rgb,viva,clamp(cola*1.6,0.,1.));
o=vec4(c*a,claro>.5?a:a*.45);}`];
const SOMA=[`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec4 c;layout(location=2) in vec4 e;
${V_CAM}uniform float dpr;out vec4 vC;out vec3 vE;out float vR;
void main(){vec3 v=aVista(p);gl_Position=aPantalla(v);float r=e.x*dpr*E.w/(E.w-v.z);vR=r;gl_PointSize=r*2.*(3.2+e.y*3.4);vC=vec4(c.rgb,c.a*mix(.42,1.,hondo(v)));vE=vec3(e.yz,3.2+e.y*3.4);}`,
`#version 300 es
precision highp float;in vec4 vC;in vec3 vE;in float vR;uniform vec3 viva,fondo;uniform float claro;out vec4 o;
void main(){float r=length(gl_PointCoord-.5)*2.*vE.z;float s=1.3/max(vR,1.);
float cuerpo=1.-smoothstep(1.-s,1.+s,r);float nucleo=1.-smoothstep(.36-s,.36+s,r);
vec3 col=mix(vC.rgb,viva,clamp(vE.x*1.2,0.,1.));
float halo=exp(-r*r*.42)*(claro>.5?.16:.26)+vE.x*exp(-r*1.05)*(claro>.5?.55:.85);
float aro=vE.y*(1.-smoothstep(s,.16+s,abs(r-1.75)));
vec3 dentro=claro>.5?mix(col,vec3(1),nucleo*.75):mix(col*.86,vec3(1),nucleo*(.5+.5*vE.x));
float ah=clamp(max(halo*(1.-cuerpo),aro),0.,1.)*vC.a;float ac=cuerpo*vC.a;
o=vec4(col*ah+dentro*ac,(claro>.5?ah:ah*.35)+ac);}`];

class Motor{
 constructor(lienzo,al){
  this.c=lienzo;this.al=al;const gl=this.gl=lienzo.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'low-power',preserveDrawingBuffer:!!al.filmar});
  if(!gl)throw Error('sin WebGL2');
  this.reloj=al.reloj||(()=>performance.now());
  this.cam={yaw:-1.08,pit:.2,zoom:1,x:0,y:0,z:0};this.meta={...this.cam};this.zona=-1;this.foco=null;this.quieto=false;
  this.N=[];this.E=[];this.D=[];this.cuadros=0;this.margen={i:0,d:0,a:0,b:0};
  const M=window.MALLA,v=new Int16Array(b64(M.v)),t=new(M.big?Uint32Array:Uint16Array)(b64(M.t));
  const nv=v.length/3,V=Float32Array.from(v,x=>x/30000),n=new Float32Array(nv*3);
  for(let i=0;i<t.length;i+=3){const[a,b,c]=[t[i]*3,t[i+1]*3,t[i+2]*3],u=[0,1,2].map(k=>V[b+k]-V[a+k]),w=[0,1,2].map(k=>V[c+k]-V[a+k]);
   const x=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];for(const j of[a,b,c])for(let k=0;k<3;k++)n[j+k]+=x[k]}
  let vol=0;for(let i=0;i<nv*3;i++)vol+=n[i]*V[i];const sg=vol<0?-1:1;
  for(let i=0;i<nv;i++){const l=sg*Math.hypot(n[i*3],n[i*3+1],n[i*3+2])||1;for(let k=0;k<3;k++)n[i*3+k]/=l}
  this.sitios=Float32Array.from(new Int16Array(b64(M.p)),x=>x/30000);
  const P=(f)=>{const p=gl.createProgram();[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].forEach((k,i)=>{const s=gl.createShader(k);gl.shaderSource(s,f[i]);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(p,s)});gl.linkProgram(p);const u={};for(let i=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)-1;i>=0;i--){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name)}return{p,u}};
  this.pt=P(TEJIDO);this.pc=P(CURVA);this.ps=P(SOMA);
  const buf=(d,k=gl.ARRAY_BUFFER,u=gl.STATIC_DRAW)=>{const b=gl.createBuffer();gl.bindBuffer(k,b);gl.bufferData(k,d,u);return b};
  const at=(l,s,k=gl.FLOAT,no=false,st=0,of=0,div=0)=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,k,no,st,of);if(div)gl.vertexAttribDivisor(l,div)};
  this.vt=gl.createVertexArray();gl.bindVertexArray(this.vt);buf(V);at(0,3);buf(n);at(1,3);buf(new Uint8Array(b64(M.s)));at(2,1,gl.UNSIGNED_BYTE,true);buf(new Uint8Array(b64(M.r)));at(3,1,gl.UNSIGNED_BYTE);buf(t,gl.ELEMENT_ARRAY_BUFFER);this.nt=t.length;this.ti=M.big?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT;
  const curva=(seg)=>{const o={seg,n:0,vao:gl.createVertexArray()};gl.bindVertexArray(o.vao);const q=[];for(let i=0;i<=seg;i++)q.push(i/seg,-1,i/seg,1);buf(new Float32Array(q));at(0,2);
   o.b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,o.b);const S=76;at(1,3,gl.FLOAT,false,S,0,1);at(2,3,gl.FLOAT,false,S,12,1);at(3,3,gl.FLOAT,false,S,24,1);at(4,4,gl.FLOAT,false,S,36,1);at(5,4,gl.FLOAT,false,S,52,1);at(7,2,gl.FLOAT,false,S,68,1);
   o.d=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,o.d);at(6,4,gl.FLOAT,false,0,0,1);return o};
  this.ax=curva(22);this.de=curva(6);
  this.vs=gl.createVertexArray();gl.bindVertexArray(this.vs);this.bs=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.bs);at(0,3,gl.FLOAT,false,44,0);at(1,4,gl.FLOAT,false,44,12);at(2,4,gl.FLOAT,false,44,28);
  gl.bindVertexArray(null);
  new ResizeObserver(()=>this.pedir()).observe(lienzo);this.mandos();
 }
 tema(t){this.t=t;this.sucio=true;this.pedir()}
 // ---- datos: cada nota conserva su sitio; una nota nueva toma el siguiente libre de su zona
 datos(notas,enlaces){this.N=[];this.E=[];this.usados=[0,0,0,0,0,0];this.porId=new Map();notas.forEach(n=>this.nota(n,1));enlaces.forEach(([a,b])=>this.enlace(a,b,1));this.sucio=true;this.pedir()}
 nota(n,crece=0){const u=n.s,sem=n.zona*1e4+u,i=(n.zona*500+u%500)*3,r=azar(sem+11),j=u>=500?.03:0;
  const o={...n,i:this.N.length,p:[0,1,2].map(k=>this.sitios[i+k]+(r()-.5)*j),gr:0,luz:0,aro:0,uso:0,crece,vec:[],se:sem+5};this.N.push(o);this.porId.set(n.id,o);this.sucio=true;return o}
 enlace(a,b,crece=0){const x=this.porId.get(a),y=this.porId.get(b);if(!x||!y||x===y||x.vec.some(e=>e.a===y||e.b===y))return;const e={a:x,b:y,crece,cab:-1,luz:0,uso:0};x.vec.push(e);y.vec.push(e);x.gr++;y.gr++;this.E.push(e);this.sucio=true;return e}
 // una nota o un enlace que se va se desvanece antes de salir
 quita(n){const L=[...n.vec];this.anima(this.quieto?200:900,k=>{n.crece=1-k;L.forEach(e=>e.crece=1-k)},()=>{L.forEach(e=>this.corta(e));this.N=this.N.filter(x=>x!==n);this.N.forEach((x,i)=>x.i=i);if(this.porId.get(n.id)===n)this.porId.delete(n.id);this.sucio=true;this.pedir()})}
 corta(e){for(const n of[e.a,e.b]){const i=n.vec.indexOf(e);if(i>=0){n.vec.splice(i,1);n.gr--}}this.E=this.E.filter(x=>x!==e);this.sucio=true}
 desenlaza(a,b){const e=this.porId.get(a)?.vec.find(e=>e.a.id===b||e.b.id===b);if(e){this.corta(e);this.pedir()}}
 radio(n){const N=this.N.length,b=N<40?5.6:N<400?3.7:2.1;return b*(1+Math.min(1.1,Math.sqrt(n.gr)*.2))*(this.c.clientWidth<520?.86:1)*Math.pow(this.cam.zoom,.45)}
 armar(){const gl=this.gl,N=this.N.length,t=this.t,muchas=N>400,F=[],A=[];
  const dim=n=>this.vis?(this.vis.has(n)?1:.1):1;this.dim=dim;
  const base=N<40?1:N<400?.62:.26;
  this.E.forEach(e=>{const a=e.a.p,b=e.b.p,l=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),r=azar(e.a.se*977+e.b.se);
   // los enlaces largos viajan por dentro, como los haces reales del cerebro
   const h=clamp(l*.55,0,.6),m=[0,1,2].map(k=>mix((a[k]+b[k])/2,[0,-.05,.12][k],h)+(r()-.5)*l*.22);
   const v=this.sel&&(e.a===this.sel||e.b===this.sel)?1:Math.min(dim(e.a),dim(e.b))*base*(this.sel?.4:1)*(t.claro?.8:.62);
   F.push(...a,...m,...b,...t.zonas[e.a.zona],v,...t.zonas[e.b.zona],v,this.sel&&v===1?2:muchas?1:1.35,this.sel&&v===1?2:muchas?1:1.35)});
  this.ax.n=this.E.length;this.sube(this.ax.b,F);
  this.D=[];this.N.forEach(n=>{const r=azar(n.se*31),k=muchas?4:6,L=(N<40?.105:N<400?.066:.036)*(1+Math.min(.5,n.gr*.04)),v=dim(n)*(muchas?.42:.75)*(t.claro?.9:1),c=t.zonas[n.zona];
   for(let i=0;i<k;i++){let z=r()*2-1,g=(i+r()*.6)/k*6.283,s=Math.sqrt(1-z*z),d=[s*Math.cos(g),s*Math.sin(g),z],l=L*(.6+r()*.7),b=d.map((x,j)=>n.p[j]+x*l+(r()-.5)*l*.35),m=d.map((x,j)=>n.p[j]+x*l*.5+(r()-.5)*l*.45);
    A.push(...n.p,...m,...b,...c,v,...c,v*.35,muchas?1.2:2.5,.7);this.D.push(n);
    if(!muchas)for(let f=0;f<2;f++){const e=d.map((x,j)=>b[j]*.35+m[j]*.65+(x*.45+(r()-.5)*1.15)*l*.75),q=m.map((x,j)=>(x*1.1+b[j]*.9)/2);A.push(...q,...q.map((x,j)=>(x+e[j])/2+(r()-.5)*l*.12),...e,...c,v*.7,...c,v*.12,1.3,.5);this.D.push(n)}}});
  this.de.n=this.D.length;this.sube(this.de.b,A);this.sucio=false}
 sube(b,a){const gl=this.gl;gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,a instanceof Float32Array?a:new Float32Array(a),gl.DYNAMIC_DRAW)}
 // ---- señales de uso real
 anima(ms,f,fin){const t0=this.reloj();const a={f:t=>{const k=clamp((t-t0)/ms,0,1);f(k);if(k===1){fin&&fin();return false}return true}};(this.an??=[]).push(a);this.pedir();return a}
 leer(n,desde){const q=this.quieto,e=desde&&desde.vec.find(e=>e.a===n||e.b===n);n.uso=1;
  if(e){e.uso=1;if(!q){const ida=e.a===desde;this.anima(850,k=>{const s=vaiven(k);e.cab=ida?s*1.1:1.05-s*1.1;e.rev=!ida;e.luz=.95},()=>this.anima(700,k=>{e.luz=.95*(1-k)}))}}
  const golpe=()=>this.anima(q?250:420,k=>{n.luz=suave(k)},()=>this.anima(q?250:1500,k=>{n.luz=1-.62*vaiven(k)}));
  e&&!q?this.anima(700,()=>{},golpe):golpe()}
 cambiar(n){n.uso=1;this.anima(300,k=>{n.luz=Math.max(n.luz,k)});this.anima(this.quieto?600:2200,k=>{n.aro=this.quieto?1-k:Math.pow(Math.sin(k*Math.PI*3),2)*(1-k*.3)},()=>{n.aro=0;this.anima(700,k=>{n.luz=1-.62*k})})}
 nace(n){n.uso=1;const q=this.quieto;n.luz=q?.6:1;this.anima(q?300:1500,k=>{n.crece=suave(k)},()=>{this.anima(1500,k=>{n.luz=1-.62*vaiven(k)})});
  n.vec.forEach((e,i)=>{e.uso=1;e.crece=0;this.anima(q?300:1300+i*350,k=>{e.crece=e.a===n?vaiven(k):1;e.cab=k*1.1;e.luz=q?0:.9*(1-k*.4)},()=>{e.crece=1;this.anima(900,k=>{e.luz=.54*(1-k)})})})}
 apagar(ms=900){const L=[...this.N.filter(n=>n.uso||n.luz).map(n=>[n,n.luz]),...this.E.filter(e=>e.uso||e.luz).map(e=>[e,e.luz])];this.anima(ms,k=>L.forEach(([o,l])=>{o.luz=l*(1-k)}),()=>L.forEach(([o])=>{o.uso=0;o.luz=0}))}
 // durante un trabajo, lo que ATLAS no usa baja la voz
 foco_(a){const b=this.apaga??1;this.anima(this.quieto?200:800,k=>{this.apaga=mix(b,a,vaiven(k))})}
 // ---- cámara
 ir(m,ms=750){Object.assign(this.meta,m);const a={...this.cam},b=this.meta;this.camA&&(this.camA.f=()=>false);if(this.quieto){Object.assign(this.cam,b);return this.pedir()}
  this.camA=this.anima(ms,k=>{const s=vaiven(k);for(const i in a)this.cam[i]=mix(a[i],b[i],s)})}
 todo(ms){this.ir({yaw:-1.08,pit:.2,zoom:1,x:0,y:0,z:0},ms)}
 aNota(n,z){const s=n.p[0]>.12?1:-1,giro=n.p[1]*.5;this.ir({yaw:s*1.2+(s<0?giro:-giro),pit:clamp(n.p[2]*.45,-.25,.6),x:n.p[0]*.9,y:n.p[1]*.9,z:n.p[2]*.9,zoom:z||(this.N.length<40?1.7:this.N.length<400?2.3:3.4)})}
 aZona(z){const L=this.N.filter(n=>n.zona===z&&n.p[0]<.1);if(!L.length)return;const c=[0,1,2].map(k=>L.reduce((s,n)=>s+n.p[k],0)/L.length);this.ir({yaw:-1.2+c[1]*.35,pit:clamp(c[2]*.4,-.2,.5),x:c[0]*.7,y:c[1]*.7,z:c[2]*.7,zoom:1.45})}
 punto(e){const r=this.c.getBoundingClientRect(),k=this.c.clientWidth/(r.width||1);return[(e.clientX-r.left)*k,(e.clientY-r.top)*k]}
 mandos(){const c=this.c,P=new Map();let mov=0,d0=0,z0=1;
  const para=()=>{this.camA&&(this.camA.f=()=>false);Object.assign(this.meta,this.cam)};
  c.addEventListener('pointerdown',e=>{c.setPointerCapture(e.pointerId);if(!P.size)mov=0;P.set(e.pointerId,this.punto(e));para();if(P.size===2){const[a,b]=[...P.values()];d0=Math.hypot(a[0]-b[0],a[1]-b[1]);z0=this.cam.zoom}});
  c.addEventListener('pointermove',e=>{const u=P.get(e.pointerId),[X,Y]=this.punto(e);if(!u){if(e.pointerType==='mouse'){const n=this.en(X,Y);if(n!==this.enc){this.enc=n;c.style.cursor=n?'pointer':'grab';this.pedir()}}return}
   const dx=X-u[0],dy=Y-u[1];mov+=Math.abs(dx)+Math.abs(dy);
   if(P.size===2){const o=[...P].find(([i])=>i!==e.pointerId)[1],d=Math.hypot(X-o[0],Y-o[1]);this.cam.zoom=clamp(z0*d/d0,.7,9);this.pan(dx/2,dy/2)}
   else if(e.shiftKey||e.buttons===2)this.pan(dx,dy);
   else{this.cam.yaw-=dx*.007;this.cam.pit=clamp(this.cam.pit+dy*.006,-1.35,1.45)}
   P.set(e.pointerId,[X,Y]);this.pedir()});
  const fin=e=>{if(!P.delete(e.pointerId))return;if(e.type==='pointerup'&&mov<8&&!P.size)this.al.toca(this.en(...this.punto(e),e.pointerType==='mouse'?16:30));if(P.size)mov=99};
  c.addEventListener('pointerup',fin);c.addEventListener('pointercancel',fin);c.addEventListener('contextmenu',e=>e.preventDefault());c.addEventListener('pointerleave',()=>{if(this.enc){this.enc=null;this.pedir()}});
  c.addEventListener('wheel',e=>{if(e.ctrlKey)return;e.preventDefault();para();const f=Math.exp(-clamp(e.deltaY,-120,120)*.0022),n=clamp(this.cam.zoom*f,.7,9),W=c.clientWidth,H=c.clientHeight,k=1-this.cam.zoom/n;this.cam.zoom=n;const[cx,cy]=this.centro(W,H),[X,Y]=this.punto(e);this.pan(-(X-cx)*k,-(Y-cy)*k);this.pedir()},{passive:false})}
 acerca(f){this.ir({...this.cam,zoom:clamp(this.meta.zoom*f,.7,9)},260)}
 pan(dx,dy){const s=this.esc,R=this.R,x=dx/s,y=-dy/s;this.cam.x-=R[0]*x+R[1]*y;this.cam.y-=R[3]*x+R[4]*y;this.cam.z-=R[6]*x+R[7]*y;this.pedir()}
 centro(W,H){const m=this.margen;return[(W+m.i-m.d)/2,(H+m.a-m.b)/2]}
 matriz(){const{yaw:y,pit:p,zoom,x:X,y:Y,z:Z}=this.cam,W=this.c.clientWidth,H=this.c.clientHeight,m=this.margen;
  // yaw 0 = de frente; negativo = desde la izquierda del cerebro
  const f=[Math.sin(y)*Math.cos(p),Math.cos(y)*Math.cos(p),Math.sin(p)],r=[-Math.cos(y),Math.sin(y),0],u=[r[1]*0-0*0,0,0];
  u[0]=f[1]*r[2]-f[2]*r[1];u[1]=f[2]*r[0]-f[0]*r[2];u[2]=f[0]*r[1]-f[1]*r[0];
  this.R=new Float32Array([r[0],u[0],f[0],r[1],u[1],f[1],r[2],u[2],f[2]]);this.T=[X,Y,Z];
  this.esc=Math.min((W-m.i-m.d)/2.12,(H-m.a-m.b)/1.95)*zoom;this.dist=4.2;return[W,H]}
 pant(p){const R=this.R,a=p[0]-this.T[0],b=p[1]-this.T[1],c=p[2]-this.T[2],x=R[0]*a+R[3]*b+R[6]*c,y=R[1]*a+R[4]*b+R[7]*c,z=R[2]*a+R[5]*b+R[8]*c,k=this.dist/(this.dist-z);return[this.cx+x*this.esc*k,this.cy-y*this.esc*k,z]}
 en(x,y,r=14){if(!this.R)return null;let m=null,d=1e9;for(const n of this.N){if(this.vis&&!this.vis.has(n))continue;const q=this.pant(n.p),e=Math.hypot(q[0]-x,q[1]-y)-Math.min(this.radio(n),10)*.6-q[2]*3;if(e<r&&e<d){d=e;m=n}}return m}
 pedir(){if(this.ped||this.al.filmar)return;this.ped=true;requestAnimationFrame(()=>{this.ped=false;if(document.hidden||this.gl.isContextLost()||!this.c.clientWidth)return;this.pinta()})}
 pinta(){if(!this.t)return;const t0=performance.now(),gl=this.gl,c=this.c,ah=this.reloj();if(this.an?.length){const L=this.an;this.an=[];const q=L.filter(a=>a.f(ah));this.an.push(...q)}
  const[W,H]=this.matriz();if(!W||!H)return;[this.cx,this.cy]=this.centro(W,H);const dpr=Math.min((devicePixelRatio||1)*c.getBoundingClientRect().width/W,2),w=Math.round(W*dpr),h=Math.round(H*dpr);if(c.width!==w||c.height!==h){c.width=w;c.height=h}
  if(this.sucio)this.armar();const t=this.t;gl.viewport(0,0,w,h);gl.clearColor(...t.fondo,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  // el centro se corre para dejar sitio a los paneles
  const ox=(2*this.cx-W)/W,oy=(H-2*this.cy)/H,ap=this.apaga??1;
  const pon=P=>{gl.useProgram(P.p);const u=P.u;gl.uniformMatrix3fv(u.R,false,this.R);gl.uniform3fv(u.T,this.T);gl.uniform2f(u.O,ox,oy);gl.uniform4f(u.E,2*this.esc/W,2*this.esc/H,0,this.dist);u.viva&&gl.uniform3fv(u.viva,t.viva);u.fondo&&gl.uniform3fv(u.fondo,t.fondo);u.claro&&gl.uniform1f(u.claro,t.claro?1:0);return u};
  let u=pon(this.pt);gl.uniform3fv(u.tej,t.tejido);gl.uniform1f(u.zona,this.zona);gl.uniform3fv(u.zcol,this.zona<0?t.tejido:t.zonas[this.zona]);gl.bindVertexArray(this.vt);
  // vidrio: primero se marca la profundidad y luego se pinta solo esa cara; el fondo del cerebro se ve a través del frente
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  for(const [lejos,peso] of [[1,.34],[0,1]]){gl.clearDepth(lejos?0:1);gl.clear(gl.DEPTH_BUFFER_BIT);gl.uniform1f(u.peso,peso);
   gl.colorMask(false,false,false,false);gl.depthFunc(lejos?gl.GREATER:gl.LESS);gl.drawElements(gl.TRIANGLES,this.nt,this.ti,0);
   gl.colorMask(true,true,true,true);gl.depthFunc(gl.EQUAL);gl.drawElements(gl.TRIANGLES,this.nt,this.ti,0)}
  gl.clearDepth(1);gl.depthFunc(gl.LESS);
  gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  u=pon(this.pc);gl.uniform2f(u.px,2/w*dpr,2/h*dpr);
  const curvas=(o,L,f)=>{if(!o.n)return;const d=new Float32Array(o.n*4);L.forEach((e,i)=>f(e,d,i*4));this.sube(o.d,d);gl.bindVertexArray(o.vao);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,(o.seg+1)*2,o.n)};
  const viejo=this.N.length;curvas(this.ax,this.E,(e,d,i)=>{d[i]=e.cab;d[i+1]=Math.max(e.luz,e.uso*.5);d[i+2]=e.crece;d[i+3]=e.uso?1:ap});
  curvas(this.de,this.D,(n,d,i)=>{d[i]=-1;d[i+1]=n.luz*.9;d[i+2]=n.crece;d[i+3]=n.uso?1:ap});
  const S=new Float32Array(viejo*11);this.N.map(n=>[n,this.pant(n.p)[2]]).sort((a,b)=>a[1]-b[1]).forEach(([n],i)=>{const s=n===this.sel,k=s||n===this.enc||(this.vis&&this.vis.size<25&&this.vis.has(n));S.set([...n.p,...t.zonas[n.zona],Math.min(1,n.crece*2)*(k||n.uso?1:ap*this.dim(n)*(this.sel&&!n.vec.some(e=>e.a===this.sel||e.b===this.sel)?.5:1)),this.radio(n)*Math.max(.01,n.crece)*(k?1.25:1)*(1+n.luz*.25),n.luz,s?Math.max(1,n.aro):n.aro,0],i*11)});
  this.sube(this.bs,S);u=pon(this.ps);gl.uniform1f(u.dpr,dpr);gl.bindVertexArray(this.vs);gl.drawArrays(gl.POINTS,0,viejo);
  this.cuadros++;this.ms=performance.now()-t0;this.al.pintado&&this.al.pintado();if(this.an?.length)this.pedir()}
}
window.Motor=Motor;window.UT={hex,clamp,azar};
}
