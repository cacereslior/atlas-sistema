// Entrada «Viaje»: un vuelo por el espacio hasta el mundo de ATLAS. Sin librerías y sin ningún dato privado.
// Pensado para ir fluido en el iPhone: lo pesado se dibuja una vez en texturas; cada cuadro son 3 pasadas simples.
{
const lim=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),sv=x=>(x=lim(x),x*x*(3-2*x)),mez=(a,b,k)=>a+(b-a)*k;
const RUIDO=`float ha(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float no(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(ha(i),ha(i+vec3(1,0,0)),f.x),mix(ha(i+vec3(0,1,0)),ha(i+vec3(1,1,0)),f.x),f.y),mix(mix(ha(i+vec3(0,0,1)),ha(i+vec3(1,0,1)),f.x),mix(ha(i+vec3(0,1,1)),ha(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*no(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}`;
class Viaje{
 constructor(caja,o){this.o=o;this.caja=caja;const c=this.c=document.createElement('canvas');c.setAttribute('aria-hidden','true');caja.prepend(c);
  const g=this.gl=c.getContext('webgl2',{antialias:false,alpha:false,depth:false,powerPreference:'high-performance'});if(!g){c.remove();throw Error('sin WebGL2')}
  this.reloj=o.reloj||(()=>performance.now());this.estado='reposo';this.t0=this.ini=this.ult=this.reloj();this.raton=[0,0];this.gx=this.gy=this.fase=0;this.vivo=true;
  Object.assign(this,{D:0,vel:.10,R:1,luz:.75,ecl:0,amb:0,giro:0,z:0,lun:0});
  this.mover=e=>{this.ini=this.reloj();this.dormido=false;this.raton=[e.clientX/innerWidth-.5,e.clientY/innerHeight-.5]};addEventListener('pointermove',this.mover,{passive:true});
  this.crea();this.mide();this.ro=new ResizeObserver(()=>this.mide());this.ro.observe(c);
  // se detiene tras 45 s sin tocar nada, con la ventana oculta y, con «Reducir movimiento», en cuanto se asienta
  this.despierta=()=>{this.ini=this.reloj();this.dormido=false};for(const e of ['pointerdown','keydown'])addEventListener(e,this.despierta,{passive:true});
  if(!o.filmar){let u=0,n=0,su=0;const b=t=>{if(!this.vivo)return;requestAnimationFrame(b);if(document.hidden||this.dormido){u=0;return}
   // si el aparato no llega a 50 cuadros por segundo, baja la resolución por pasos
   if(u&&t-u<200){su+=t-u;if(++n===45){if(su/n>20&&this.tope>.8){this.tope=Math.max(.75,this.tope*.82);this.mide()}n=su=0}}u=t;this.cuadro()};requestAnimationFrame(b)}}
 mide(){this.cy=null;const e=Math.min(devicePixelRatio||1,this.tope??=this.o.dpr||1.5);this.zo=null;this.dormido=false;this.W=this.c.clientWidth;this.H=this.c.clientHeight;this.c.width=Math.round(this.W*e);this.c.height=Math.round(this.H*e);this.e=e}
 prog(v,f){const g=this.gl,p=g.createProgram();for(const [t,s] of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){const h=g.createShader(t);g.shaderSource(h,'#version 300 es\nprecision highp float;\n'+s);g.compileShader(h);if(!g.getShaderParameter(h,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(h));g.attachShader(p,h)}g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));const U={};return{p,u:n=>U[n]??=g.getUniformLocation(p,n)}}
 tex(w,h,d,rx){const g=this.gl,t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,w,h,0,g.RGBA,g.UNSIGNED_BYTE,d||null);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,rx?g.REPEAT:g.MIRRORED_REPEAT);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,rx?g.CLAMP_TO_EDGE:g.MIRRORED_REPEAT);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);const x=g.getExtension('EXT_texture_filter_anisotropic');x&&g.texParameterf(g.TEXTURE_2D,x.TEXTURE_MAX_ANISOTROPY_EXT,4);return t}
 hornea(w,h,f,rx){const g=this.gl,t=this.tex(w,h,null,rx),b=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,b);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0);g.viewport(0,0,w,h);const P=this.prog(this.PV,'in vec2 q;out vec4 o;'+RUIDO+f);g.useProgram(P.p);g.bindVertexArray(this.cu);g.drawArrays(g.TRIANGLES,0,3);g.bindFramebuffer(g.FRAMEBUFFER,null);g.deleteFramebuffer(b);g.bindTexture(g.TEXTURE_2D,t);g.generateMipmap(g.TEXTURE_2D);g.deleteProgram(P.p);return t}
 crea(){const g=this.gl;this.PV='const vec2 V[3]=vec2[](vec2(-1,-1),vec2(3,-1),vec2(-1,3));out vec2 q;void main(){q=V[gl_VertexID]*.5+.5;gl_Position=vec4(V[gl_VertexID],0.,1.);}';this.cu=g.createVertexArray();
  // mundo: r=relieve, g=nubes, b=tierra. Se hornea una sola vez
  this.tM=this.hornea(1024,512,`void main(){float a=q.x*6.28318,b=(q.y-.5)*3.14159;vec3 n=vec3(cos(b)*cos(a),sin(b),cos(b)*sin(a));float w=fb(n*2.1+4.),h=fb(n*2.3+w*1.3);float t=smoothstep(.47,.56,h);
float c=fb(vec3(n.x*3.,n.y*6.,n.z*3.)+fb(n*4.+7.)*1.9);o=vec4(h*.7+fb(n*14.)*.3,smoothstep(.46,.78,c),t,fb(n*22.+3.));}`,true);
  // nebulosa azul: la de verdad rodea a las Pléyades
  this.tN=this.hornea(1024,1024,`void main(){vec3 p=vec3(q*3.2,.3);float a=fb(p+vec3(0,0,2.)),b=fb(p*vec3(1.1,2.3,1.)+a*2.4),c=fb(p*2.2+b*1.6+8.),f=1.-abs(2.*fb(vec3(q.x*3.+a*2.,q.y*9.+q.x*5.,4.))-1.);o=vec4(smoothstep(.34,.82,b),smoothstep(.42,.80,c),pow(f,5.),a);}`,false);
  // luces del mundo: puntos unidos entre sí, como todo lo que ATLAS conecta. Son de adorno
  const w=2048,h=1024,lc=document.createElement('canvas');lc.width=w;lc.height=h;const x=lc.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,w,h);x.globalCompositeOperation='lighter';let s=77;const r=()=>(s=Math.imul(s^s>>>15,s|1),s^=s+Math.imul(s^s>>>7,s|61),((s^s>>>14)>>>0)/4294967296);
  const L=[];for(let k=0;k<4000&&L.length<210;k++){const v=Math.asin(r()*1.7-.85),u=r()*Math.PI*2,n=[Math.cos(v)*Math.cos(u),Math.sin(v),Math.cos(v)*Math.sin(u)];if(L.every(m=>Math.hypot(...m.n.map((q,i)=>q-n[i]))>.13))L.push({n,g:Math.pow(r(),2.6)})}
  this.F=L.reduce((a,b)=>b.n[1]>-.25&&b.n[1]<.15&&(!a||b.g>a.g)?b:a,null);this.F.g=1.3;const P=n=>[(Math.atan2(n[2],n[0])/(2*Math.PI)+1)%1*w,(.5-Math.asin(lim(n[1],-1,1))/Math.PI)*h];
  const punto=(X,Y,R,c,a)=>{for(const d of [-w,0,w]){if(X+d<-R||X+d>w+R)continue;const G=x.createRadialGradient(X+d,Y,0,X+d,Y,R);G.addColorStop(0,c);G.addColorStop(.25,c.replace('1)','.35)'));G.addColorStop(1,'rgba(0,0,0,0)');x.globalAlpha=a;x.fillStyle=G;x.beginPath();x.arc(X+d,Y,R,0,7);x.fill()}};
  for(const a of L){const V=L.filter(b=>b!==a).map(b=>[Math.hypot(...a.n.map((q,i)=>q-b.n[i])),b]).sort((p,q)=>p[0]-q[0]).slice(0,a.g>.5?6:2);for(const [d,b] of V){if(d>.62)continue;const N=Math.ceil(d*260);for(let k=0;k<=N;k++){const t=k/N,m=a.n.map((q,i)=>mez(q,b.n[i],t)+Math.sin(t*3.14)*.012*(i-1)),l=Math.hypot(...m),[X,Y]=P(m.map(q=>q/l)),on=r()<.62;x.globalAlpha=on?.30+.35*r():.12;x.fillStyle=on?'#ffd9a8':'#b9a4ff';x.beginPath();x.arc(X,Y,on?.9:.7,0,7);x.fill()}}}
  for(const a of L){const [X,Y]=P(a.n);punto(X,Y,7+a.g*20,'rgba(255,206,150,1)',.55+a.g*.4);for(let k=0;k<14+a.g*110;k++){const u=r()*6.28,d=Math.pow(r(),1.7)*(6+a.g*30);x.globalAlpha=.35+.6*r();x.fillStyle=r()<.8?'#ffe2ba':'#cdbcff';x.beginPath();x.arc(X+Math.cos(u)*d,Y+Math.sin(u)*d*.8,.5+r()*.8,0,7);x.fill()}}
  this.tL=this.tex(w,h,null,true);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,true);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,g.RGBA,g.UNSIGNED_BYTE,lc);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);g.generateMipmap(g.TEXTURE_2D);
  this.A=this.prog(this.PV,`in vec2 q;out vec4 o;uniform sampler2D M,N,L;uniform vec2 res,c,sol,som;uniform float R,ti,luz,ecl,amb,gi,za,tel,fin;uniform vec3 LD,lu;uniform mat3 G;
vec3 atm(){return mix(vec3(.36,.56,1.),vec3(1.,.62,.22),amb);}
void main(){vec2 f=q*res,p=(f-c)/R;float H=res.y,d=length(p);vec2 s=(f-c)/H;
// cielo
vec2 v=(f-sol)/H;float ds=length(v);vec2 nq=s*(.62-.24*za)+vec2(.31,.44);vec4 n=texture(N,nq),n2=texture(N,nq*2.3+n.xy*.05+.2);
float cer=exp(-ds*2.1),iz=mix(smoothstep(-.75,.15,s.x+s.y*-.25),smoothstep(.52,.10,s.y),tel);vec3 k=mix(vec3(.020,.022,.040),vec3(.036,.036,.052),1.-q.y);
vec3 azul=mix(vec3(.10,.20,.52),vec3(.30,.50,.95),n2.x);k+=.60*azul*(n.x*.55+n.z*.55+n2.y*.16)*(cer*1.25+.10)*(.25+.75*iz);
k+=vec3(.34,.16,.36)*n.y*n2.x*.20*(1.-cer)*iz;k*=1.-.55*smoothstep(.45,.75,n2.w)*n.y*.8;
k*=1.-.45*ecl;
// la estrella Atlas
float vis=1.-ecl;vec3 so=vec3(.80,.89,1.);k+=so*vis*(.0011/(ds*ds+.00035)+.055*exp(-ds*9.)+.10*exp(-ds*26.));
float dentro=step(d,1.);
// halo de la atmósfera, por fuera
float lado=dot(normalize(p+1e-5),normalize(LD.xy));if(d>.95){float D=max(0.,d-1.),a=exp(-D*26.)*.85+exp(-D*7.)*.20;k+=atm()*a*pow(clamp(lado*.5+.5,0.,1.),2.6)*(1.-.75*ecl+amb*.35);}
// anillos
vec3 NN=normalize(vec3(-.30,.90,.33));float z=-dot(p,NN.xy)/NN.z;vec3 h=vec3(p,z);float rr=length(h);vec4 an=vec4(0.);
if(rr>1.36&&rr<2.42){float u=(rr-1.36)/1.06,w=fwidth(rr)*1.2,b1=texture(N,vec2(rr*1.7,.13)).x,b2=texture(N,vec2(rr*6.1,.57)).y,b3=texture(N,vec2(rr*17.,.77)).x;
float de=(.30+.75*b1)*(.55+.6*b2)*(.78+.4*b3)*smoothstep(0.,.05,u)*smoothstep(1.,.93,u);de*=1.-.92*smoothstep(.030+w,.018,abs(u-.60));de*=1.-.6*smoothstep(.014+w,.006,abs(u-.86));de*=mix(.55,1.,smoothstep(.0,.35,u));
float al=dot(h,LD),so2=1.;if(al<0.){float e=length(h-LD*al);so2=smoothstep(.96,1.04,e);}
float fw=pow(clamp(dot(normalize(h.xy),normalize(LD.xy))*.5+.5,0.,1.),2.);vec3 co=mix(vec3(.62,.56,.50),vec3(.86,.84,.88),b1);an=vec4(co*(.10+so2*(.42+1.0*fw))*(1.-.68*ecl),clamp(de,0.,1.)*.92);}
if(z<=0.||d>1.)k=mix(k,an.rgb,an.a*(1.-dentro));
// el mundo
if(d<1.){float zz=sqrt(1.-d*d);vec3 nn=vec3(p,zz),m=G*nn;float la=asin(clamp(m.y,-1.,1.)),lo=atan(m.z,m.x);vec2 uv=vec2(lo/6.28318+.5*0.,la/3.14159+.5);vec2 dx=dFdx(uv),dy=dFdy(uv);dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
vec4 t=textureGrad(M,uv,dx,dy);float nu=textureGrad(M,uv+vec2(ti*.0012,0.),dx,dy).g;vec3 lg=textureGrad(L,uv,dx,dy).rgb;
float ln=dot(nn,LD),dia=smoothstep(-.10,.30,ln+(t.r-.5)*.10);vec3 mar=vec3(.035,.085,.17),ti2=mix(vec3(.17,.20,.24),vec3(.40,.38,.40),t.r);vec3 su=mix(mar,ti2,t.b);su=mix(su,vec3(.82,.87,.95),nu*.85);
vec3 e=su*dia*(1.45-.95*ecl);float hz=max(0.,dot(reflect(-LD,nn),vec3(0,0,1)));e+=vec3(.7,.8,1.)*pow(hz,28.)*(1.-t.b)*(1.-nu)*.6*dia;
vec3 no2=vec3(.011,.014,.026)+vec3(.022,.028,.052)*nu;e+=no2;float tw=.92+.08*sin(ti*1.3+uv.x*90.);e+=lg*lg*vec3(1.35,1.12,.98)*luz*2.1*(1.-dia)*(1.-nu*.55)*tw;
float fl=pow(1.-zz,3.2),li=clamp(ln*.5+.62,0.,1.);e+=atm()*fl*(.20+1.5*li*li)*(1.-.70*ecl+amb*.25);e+=vec3(1.,.55,.30)*exp(-pow((ln-.02)/.10,2.))*.10*(1.-ecl);
// sombra de los anillos sobre el mundo
float ts=-dot(nn,NN)/dot(LD,NN);if(ts>0.){float r2=length(nn+LD*ts);float b1=texture(N,vec2(r2*1.7,.13)).x;e*=1.-.55*dia*smoothstep(1.36,1.42,r2)*smoothstep(2.42,2.36,r2)*(.4+.6*b1);}
float ap=fwidth(d);k=mix(k,e,smoothstep(1.,1.-ap*1.5,d));if(z>0.)k=mix(k,an.rgb,an.a);}
// luna que se cruza en el camino
vec2 l=(f-lu.xy)/max(lu.z,1.);float dl=length(l);if(dl<1.&&lu.z>1.){float zz=sqrt(1.-dl*dl);vec3 nn=vec3(l,zz);vec2 u=nn.xy*.21+.4;float a=texture(M,u).a,b=texture(M,u*2.7).r,c1=texture(M,u+vec2(.004,-.004)).a;float ln=dot(normalize(nn+vec3((c1-a)*5.,(a-c1)*5.,0.)),normalize(vec3(LD.xy,.12)));vec3 e=mix(vec3(.30,.29,.31),vec3(.60,.58,.58),a*.6+b*.4)*smoothstep(-.04,.75,ln)*1.25+vec3(.010,.012,.02)+vec3(.05,.08,.16)*pow(1.-zz,3.)*.6;k=mix(k,e,smoothstep(1.,1.-fwidth(dl)*1.6,dl));}
// la luz queda más baja detrás del texto
float te=mix(smoothstep(.62,.10,length((q-vec2(.10,.80))*vec2(1.,1.15))),smoothstep(.60,.80,q.y)+smoothstep(.16,.04,q.y)*.8,tel);k*=1.-.62*te*(1.-fin);
k=1.-exp(-k*1.45);k=pow(k,vec3(.88));k+=(fract(sin(dot(f,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;o=vec4(k,1.);}`);
  // estrellas de fondo: el cielo real alrededor de Atlas, el mismo de «Estrella»
  const Q=new Int16Array(Uint8Array.from(atob(CIELO.e),c=>c.charCodeAt(0)).buffer),n=Math.min(this.o.estrellas||11000,Q.length/4),d=new Float32Array(n*4);for(let i=0;i<n;i++){const k=Q[i*4+3],z=Q[i*4+2]/32767;d.set([Q[i*4]/32767*2/(1+z),Q[i*4+1]/32767*2/(1+z),(k&255)/20-2,(k>>8)/50-.4],i*4)}
  const buf=(d,A,div)=>{const v=g.createVertexArray();g.bindVertexArray(v);g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,d,g.STATIC_DRAW);const p=A.reduce((a,b)=>a+b);let o=0;A.forEach((n,i)=>{g.enableVertexAttribArray(i);g.vertexAttribPointer(i,n,g.FLOAT,false,p*4,o*4);if(div)g.vertexAttribDivisor(i,1);o+=n});return v};
  this.nE=n;this.vE=buf(d,[4]);const oc=`uniform vec2 res,c,sol;uniform float R,ti,e,za,tel,fin,ecl;float tapa(vec2 f){vec2 q=f/res;float te=mix(smoothstep(.62,.10,length((q-vec2(.10,.80))*vec2(1.,1.15))),smoothstep(.60,.80,q.y)+smoothstep(.16,.04,q.y)*.8,tel);return 1.-.80*te*(1.-fin);}`;
  this.E=this.prog(oc+`layout(location=0)in vec4 p;out vec3 K;void main(){vec2 f=sol+p.xy*res.y*(1.15+.5*za);float d=length(f-c)/R;float b=max(0.,5.6-p.z);gl_PointSize=(1.7+b*1.02)*e*1.4;float A=clamp(2.05-p.z*.180,.34,1.25)*(1.-.18*sin(ti*(1.+fract(p.x*91.)*2.)+p.y*70.))*smoothstep(.995,1.01,d)*tapa(f)*(1.-.35*ecl);A*=smoothstep(.012,.03,length(f-sol)/res.y);
float t=clamp(p.w,-.3,1.7);K=(t<.45?mix(vec3(.66,.78,1.),vec3(1.,.98,.95),(t+.3)/.75):mix(vec3(1.,.98,.95),vec3(1.,.72,.46),(t-.45)/1.25))*A;gl_Position=vec4(f/res*2.-1.,0.,1.);}`,
`in vec3 K;out vec4 o;void main(){float r=length(gl_PointCoord-.5)*2.;o=vec4(K*(smoothstep(.55,.12,r)+.30*pow(max(0.,1.-r),2.)),1.);}`);
  // polvo cercano: es lo que hace sentir la velocidad
  const S=[];let j=5;const r2=()=>(j=(j*16807)%2147483647)/2147483647;this.nP=900;for(let i=0;i<this.nP;i++){const a=r2()*6.283,q=.10+Math.pow(r2(),.6)*1.7;S.push(Math.cos(a)*q,Math.sin(a)*q,r2(),r2())}this.vP=buf(new Float32Array(S),[4],1);
  this.P=this.prog(oc+`layout(location=0)in vec4 p;uniform float D,lar,br;out vec2 u;out vec4 K;const vec2 V[6]=vec2[](vec2(0,-1),vec2(1,-1),vec2(1,1),vec2(0,-1),vec2(1,1),vec2(0,1));void main(){vec2 v=V[gl_VertexID];float z=1.-fract(p.z+D);float zc=.035+z*1.9,zl=zc+lar*(.25+.75*p.w);vec2 a=c+p.xy/zc*res.y*.33,b=c+p.xy/zl*res.y*.33,d=a-b;float l=max(length(d),.001);d/=l;float g=(.55+1.05/(.35+zc*2.2)*(.4+.6*p.w))*e;vec2 m=mix(b,a,v.x)+d*(v.x*2.-1.)*g+vec2(-d.y,d.x)*v.y*g;u=vec2(v.x,v.y);
float ap=smoothstep(0.,.16,1.-z)*smoothstep(0.,.05,z);float di=length(a-c)/R;ap*=mix(1.,smoothstep(.55,.25,z),step(di,1.));float t=l/(res.y*.02);K=vec4(mix(vec3(.72,.82,1.),vec3(1.,.90,.80),step(.8,p.w)),ap*br*(.30+.70*p.w)*tapa(mix(a,b,.5))/(1.+t*.10));gl_Position=vec4(m/res*2.-1.,0.,1.);}`,
`in vec2 u;in vec4 K;out vec4 o;void main(){float a=(1.-u.y*u.y)*mix(.10,1.,u.x*u.x)*K.a;o=vec4(K.rgb*a,1.);}`);
  this.X=[1,0,0,0,1,0,0,0,1]}
 tono(){}
 // al confirmar no despega todavía: primero se arma la app detrás y luego la página llama a vuela()
 pasa(e){if(e==='si'&&!this.o.quieto&&!this.o.filmar){this.despierta();if(this.estado!=='espera')this.pasa('espera');return}this.ya(e)}
 vuela(){this.ya('si')}
 ya(e){this.zo=null;this.dormido=false;this.ini=this.reloj();this.estado=e;this.t0=this.reloj();this.Ri=this.R;if(e==='espera'){this.lun=0;this.lv=1}this.cuadro()}
 cuadro(sin){const g=this.gl,q=!!this.o.quieto,ah=this.reloj(),t=(ah-this.t0)/1000,dt=Math.min(.05,(ah-this.ult)/1000),E=this.estado,W=this.W,H=this.H,tel=this.o.tel;this.ult=ah;if(!W)return;if(tel&&!this.zo&&this.o.zona)this.zo=this.o.zona();const zo=tel&&this.zo||[H*.25,H*.14],hl=H-zo[0]-zo[1];if(!this.o.filmar&&(E==='reposo'||E==='no')&&(ah-this.ini>45e3||q&&ah-this.ini>1500))this.dormido=true;if(!q)this.fase+=dt;
  const a=(k,v,s)=>{this[k]=q?v:mez(this[k],v,1-Math.exp(-dt*s))};this.gx+=((q?0:this.raton[0])-this.gx)*Math.min(1,dt*3);this.gy+=((q?0:this.raton[1])-this.gy)*Math.min(1,dt*3);
  const si=E==='si',no=E==='no';a('vel',q?0:si?3.4:E==='espera'?.62:no?.015:.055,si?3.2:no?4.5:1.5);this.D=(this.D+this.vel*dt*.55)%1e4;a('luz',no?.10:si?1.25:E==='espera'?1:.80,no?3.5:2);a('ecl',no?1:0,no?1.5:1.4);a('amb',no?1:0,no?2.2:3);
  const z=si&&!q?lim((t-.10)/1.42):0,zz=Math.pow(z,2.4);if(!si)a('R',E==='espera'?1.34:no?1.10:1,E==='espera'?.55:.8);const R0=tel?Math.min(W*.205,hl*.19):H*.165,Rk=si?this.Ri*Math.exp(zz*3.25):this.R;
  if(!q)this.giro+=dt*.014;
  // punto de llegada: la ciudad más luminosa, del lado de noche
  const F=this.F.n,obj=[.30,-.16],oz=Math.sqrt(1-obj[0]**2-obj[1]**2),fl=Math.atan2(F[2],F[0]),fi=Math.asin(F[1]),gi=Math.sin(this.giro)*.16;
  // columnas de G: gira el mundo para que esa ciudad mire hacia aquí
  const tgt=[obj[0]+gi*.5*(1-zz),obj[1],oz],base=(f,u)=>{const n=x=>{const l=Math.hypot(...x);return x.map(y=>y/l)},cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];f=n(f);const s=n(cr(u,f));return[s,cr(f,s),f]},A=base(tgt,[0,1,0]),B=base(F,[0,1,0]);
  const G=[];for(let c=0;c<3;c++)for(let r=0;r<3;r++)G.push(A[0][c]*-1*B[0][r]*-1+A[1][c]*B[1][r]+A[2][c]*B[2][r]);
  const cx0=W*(tel?.53:.675)-this.gx*W*.02,cy0=(this.cy=this.cy==null||q?(tel?zo[1]+hl*.47:H*.5):mez(this.cy,tel?zo[1]+hl*.47:H*.5,1-Math.exp(-dt*3)))+this.gy*H*.02+Math.sin(this.fase*.23)*H*.004,R=R0*Rk,k=sv(z*1.25),fx=mez(cx0+obj[0]*R0*this.R,W*(tel?.5:.56),k),fy=mez(cy0+obj[1]*R0*this.R,H*.5,k);
  const c=si?[fx-obj[0]*R*.985,fy-obj[1]*R*.985]:[cx0,cy0];
  if(this.lv){this.lun+=dt*(si?1.9:.40)*(no?2.5:1);if(this.lun>1.25)this.lv=0}const lu=this.lv&&!q?(()=>{const p=1/(1.18-Math.min(this.lun,1.13)),b=tel?[.022,-.046]:[.030,-.058];return[c[0]*(1-k)+cx0*k+b[0]*H*p,cy0+b[1]*H*p,H*.0135*p]})():[0,0,0];
  if(sin)return;const e=this.e,res=[this.c.width,this.c.height],C=[c[0]*e,c[1]*e],Rp=R*e,ec=this.ecl,Lx=mez(-.70,-.30,ec),Ly=mez(.50,.20,ec),Lz=mez(-.34,-1.1,ec),ll=Math.hypot(Lx,Ly,Lz),LD=[Lx/ll,Ly/ll,Lz/ll],sol=[C[0]+mez(-.98,-.34,ec)*Rp*(tel?1.05:1.15),C[1]+mez(.80,.24,ec)*Rp*(tel?1.2:1.15)],za=lim(Math.log(Rk)/3.5),ju=(P,x)=>{g.useProgram(P.p);const u={res,c:C,sol,R:Rp,ti:this.fase,e,za,tel:tel?1:0,fin:si?sv(t/.8):0,ecl:ec,amb:this.amb,...x};for(const n in u){const l=P.u(n);if(l==null)continue;Array.isArray(u[n])?g['uniform'+u[n].length+'fv'](l,u[n]):g.uniform1f(l,u[n])}};
  g.viewport(0,0,...res);g.disable(g.BLEND);ju(this.A,{luz:this.luz*(q?1:1+.0*t),LD,lu:lu.map(x=>x*e)});g.uniformMatrix3fv(this.A.u('G'),false,G);[['M',this.tM],['N',this.tN],['L',this.tL]].forEach(([n,x],i)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,x);g.uniform1i(this.A.u(n),i)});g.bindVertexArray(this.cu);g.drawArrays(g.TRIANGLES,0,3);
  g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);ju(this.E,{});g.bindVertexArray(this.vE);g.drawArrays(g.POINTS,0,this.nE);
  if(!q){ju(this.P,{D:this.D,lar:Math.max(.0,this.vel*.11),br:(.50+.55*lim(this.vel))*(1-sv((z-.72)/.28)*.8)});g.bindVertexArray(this.vP);g.drawArraysInstanced(g.TRIANGLES,0,6,this.nP)}}
 quita(){this.vivo=false;this.ro.disconnect();removeEventListener('pointermove',this.mover);for(const e of ['pointerdown','keydown'])removeEventListener(e,this.despierta);this.c.remove();const g=this.gl;setTimeout(()=>g.getExtension('WEBGL_lose_context')?.loseContext(),900)}
}
window.Viaje=Viaje;
}
