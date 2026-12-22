import * as THREE from 'three';
import {uni,skyMat,water,wakeMat,boilMat,chop,newSea,wave,waveAt,backEdge,size,height,slope,FACE,BACK} from './water.js';
import {loadSurfer} from './surfer.js';
import {Others,Birds} from './life.js';
import {Sound} from './audio.js';
import {Shark} from './shark.js';
const $=id=>document.getElementById(id),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),{clamp,lerp,smoothstep}=THREE.MathUtils;
const ease=(rate,dt)=>1-Math.exp(-rate*dt),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

// ---------- scene ----------
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.8;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
document.body.prepend(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(50,1,.08,3000);
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.fov=camera.aspect<1?68:48;camera.updateProjectionMatrix()}
addEventListener('resize',resize);resize();
const sky=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),skyMat);sky.frustumCulled=false;sky.renderOrder=5;scene.add(sky);
const envs={},envScene=new THREE.Scene();
{const s=envScene;s.add(new THREE.Mesh(new THREE.SphereGeometry(5,48,32),new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:skyMat.uniforms,
  vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:skyMat.fragmentShader.replace('vec4(skyFull(normalize(d),time),1.)','vec4(min(skyFull(normalize(d.y<0.?vec3(d.x,-d.y*.3,d.z):d),time),vec3(5.))*(d.y<0.?vec3(.25,.42,.45):vec3(1.)),1.)').replace(/#include <(tonemapping|colorspace)_fragment>/g,'')})));
}
const sun=new THREE.DirectionalLight(0xffa45c,4.2);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-2,right:2,top:2,bottom:-2,near:.1,far:14});sun.shadow.bias=-.002;sun.shadow.normalBias=.03;
const fill=new THREE.DirectionalLight(0xffd2b8,1.7);scene.add(sun,sun.target,fill,fill.target);
// the sky sets the light: a warm sunset, or a galaxy over a dark sea with glowing foam
function setSky(name){const n=name==='galaxy';uni.night.value=n?1:0;
  if(!envs[name]){const pm=new THREE.PMREMGenerator(renderer);envs[name]=pm.fromScene(envScene,.02).texture}
  scene.environment=envs[name];scene.environmentIntensity=n?1.9:1.15;sun.color.set(n?0x86a8ff:0xffa45c);sun.intensity=n?3.2:4.2;fill.color.set(n?0xb9b4ff:0xffd2b8);fill.intensity=n?1.9:1.7}

// ---------- water ----------
function sheet(xs,rows,mat){                                 // rows(i,x) -> [z,y,uvx,uvy]
  const g=new THREE.BufferGeometry(),pos=[],uv=[],idx=[];let ny=0;
  for(const x of xs){const r=rows(x);ny=r.length;for(const[z,y,a,b]of r){pos.push(x,y,z);uv.push(a,b)}}
  for(let i=0;i<xs.length-1;i++)for(let j=0;j<ny-1;j++){const a=i*ny+j,c=a+ny;idx.push(a,c,a+1,a+1,c,c+1)}
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  const m=new THREE.Mesh(g,mat);m.frustumCulled=false;scene.add(m);return m}
// one grid per wave; the vertex shader bends it into shape
function grid(nx,rows){const pos=[],idx=[],xs=[];for(let i=-nx;i<=nx;i++){const t=i/nx;xs.push(Math.sign(t)*(Math.abs(t)*60+Math.pow(Math.abs(t),9)*1800))}
  const col=[];rows.forEach((n,part)=>{for(let j=part?1:0;j<=n;j++)col.push([part,j/n])});const ny=col.length;
  for(const x of xs)for(const[a,b]of col)pos.push(x,a,b);
  for(let i=0;i<xs.length-1;i++)for(let j=0;j<ny-1;j++){const a=i*ny+j,c=a+ny;idx.push(a,c,a+1,a+1,c,c+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);return g}
const fine=grid(90,[5,26,14,16]),coarse=grid(40,[1,10,8,4]),AHEAD=5,BEHIND=2,sheets=[];
for(let i=0;i<AHEAD+BEHIND+3;i++){const m=new THREE.Mesh(coarse,water(false));m.frustumCulled=false;scene.add(m);sheets.push(m)}
function placeSea(){const c=s.w.i;let k=0;
  const put=(z,h,ph,zf,zb,g,vary=1)=>{const m=sheets[k++],u=m.material.uniforms;m.geometry=g;m.position.set(s.x,0,z);u.wv.value.set(z,h,ph,zf);u.zb.value=zb;u.vary.value=vary};
  for(let i=c-BEHIND;i<=c+AHEAD;i++){const w=wave(i);put(w.z,w.h,w.ph,w.zf,backEdge(w),Math.abs(i-c)<=1?fine:coarse,w.vary)}
  const f=wave(c-BEHIND).zf,b=backEdge(wave(c+AHEAD));put(f+450,.01,0,f+900,f,coarse);put(b-1200,.01,0,b,b-2600,coarse)}
// The breaking part of a wave: its whole back rises, rolls over the top and comes down in front. Drawn for a wave 5 high with its crest at z -2.
const TUBE=96,TAPER=26,curve=a=>new THREE.CatmullRomCurve3(a.map(([z,y])=>V(0,y,z))),
  under=curve([[-2.02,4.98],[-1.75,5.75],[-.8,6.3],[.5,6.2],[1.7,5.3],[2.45,3.7],[2.75,1.9],[2.85,-.1]]),      // roof of the barrel
  over=curve([[-11,1.25],[-9,2.7],[-7,4.7],[-4.9,6.8],[-2.4,8.5],[.4,9.1],[3,8.4],[4.9,6.6],[5.9,4.2],[6.3,1.9],[6.4,-.1]]);   // outside of the mass
const txs=[];for(let i=0;i<=200;i++)txs.push(-TUBE/2+i*TUBE/200);
const tube=sheet(txs,x=>{const k=smoothstep(TUBE/2-Math.abs(x),0,TAPER),g=Math.min(1,k*1.5)*(2-Math.min(1,k*1.5)),e=lerp(.2,1,k),o=lerp(.42,1,k),r=[],lump=v=>(.22*Math.sin(x*.33+v*4)+.13*Math.sin(x*.81-v*6))*k*Math.sin(Math.PI*Math.min(1,v*1.1));
  const inn=v=>{const p=under.getPoint(v*e);return[lerp(-2.02,p.z,g),lerp(4.9,p.y,g)]},
    out=v=>{const p=over.getPoint(v*o),z=lerp(-11,-2.02,v),b=2.5+2.5*Math.cos(Math.PI*(-2-z)/13)-.12;return[lerp(z,p.z+lump(v),g),lerp(b,p.y+lump(v+.3),g)]};
  for(let j=0;j<=34;j++){const v=j/34,[z,y]=inn(v);r.push([z,y,v*9*e,v*e])}
  const A=inn(1),B=out(1),A0=inn(.96),dz=A[0]-A0[0],dy=A[1]-A0[1],L=Math.hypot(dz,dy)||1,w=Math.hypot(B[0]-A[0],B[1]-A[1])*.42;       // blunt, rounded nose
  for(let j=1;j<9;j++){const f=j/9,b=Math.sin(Math.PI*f)*w;r.push([lerp(A[0],B[0],.5-.5*Math.cos(Math.PI*f))+dz/L*b,lerp(A[1],B[1],.5-.5*Math.cos(Math.PI*f))+dy/L*b,9*e+f*3,e])}
  for(let j=40;j>=0;j--){const v=j/40,[z,y]=out(v);r.push([z,y,9*e+3+(1-v)*16*o,v*e])}
  return r},water(true));
{const n=tube.geometry.attributes.position.count,ny=n/txs.length,h=new Float32Array(n);for(let i=0;i<n;i++){const j=i%ny;h[i]=j<=34?0:j<43?(j-34)/9:1}tube.geometry.setAttribute('heavy',new THREE.BufferAttribute(h,1))}
const spanX=()=>tube.scale.x,fold=x=>smoothstep(TUBE/2-Math.abs(x-s.tubeX)/spanX(),0,TAPER)*s.grow;                      // 0 open face, 1 fully folded over
const LAND=TUBE/2-14;                                       // half the length that reaches the water
const boil=(()=>{const g=new THREE.BufferGeometry(),pos=[],uv=[],idx=[],nx=360,ny=22;for(let i=0;i<=nx;i++){const x=-LAND-6+i*(LAND*2+12)/nx,e=smoothstep(LAND+6-Math.abs(x),0,16);
    for(let j=0;j<=ny;j++){const a=j/ny,z=a<.3?-(1-a/.3)*.85:(a-.3)/.7*7.4;pos.push(x,Math.pow(Math.sin(Math.PI*Math.pow(a,.72)),.8)*2.1,z);uv.push(a,e)}}
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const a=i*(ny+1)+j,c=a+ny+1;idx.push(a,c,a+1,a+1,c,c+1)}
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);
  const m=new THREE.Mesh(g,boilMat);m.frustumCulled=false;m.visible=false;m.renderOrder=2.5;scene.add(m);return m})();
tube.visible=false;tube.renderOrder=2;

// ---------- spray ----------
const PN=3600,pp=new Float32Array(PN*3),pv=new Float32Array(PN*3),pl=new Float32Array(PN),ps=new Float32Array(PN);let pi=0;
const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pp,3));pg.setAttribute('life',new THREE.BufferAttribute(pl,1));pg.setAttribute('size',new THREE.BufferAttribute(ps,1));
const points=new THREE.Points(pg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{h:{value:1},night:uni.night},
  vertexShader:'attribute float life,size;uniform float h;varying float l,s;void main(){l=life;s=size;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=life>0.?clamp(size*(1.+(1.-life)*1.6)*h/-m.z,1.,h*.16):0.;}',
  fragmentShader:`uniform float night;varying float l,s;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.1,r)*min(1.,l*2.)*(s>.12?.16:.7);gl_FragColor=vec4(mix(vec3(1.,.78,.62),vec3(.5,.85,1.2),night),a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`}));points.frustumCulled=false;points.renderOrder=3;scene.add(points);
const R=(a=1)=>(Math.random()*2-1)*a;
function drop(x,y,z,vx,vy,vz,size=.05,life=1){const i=pi*3;pp[i]=x;pp[i+1]=y;pp[i+2]=z;pv[i]=vx;pv[i+1]=vy;pv[i+2]=vz;pl[pi]=life;ps[pi]=size;pi=(pi+1)%PN}
function burst(p,n,power,dir=V()){for(let i=0;i<n;i++)drop(p.x+R(.4),p.y,p.z+R(.3),dir.x+R(power*.6),Math.random()*power,dir.z+R(power*.6),i%5?.03+Math.random()*.05:.35,.6+Math.random()*.6)}
// a ring of water thrown up and out, a column of droplets behind it, and mist that hangs
function crown(p,k){for(let i=0;i<130*k;i++){const a=Math.random()*6.283,r=.3+Math.random()*.4,o=2+Math.random()*2.6;drop(p.x+Math.cos(a)*r,p.y,p.z+Math.sin(a)*r,Math.cos(a)*o*k,(2.5+Math.random()*3.6)*k,Math.sin(a)*o*k,.03+Math.random()*.06,.8+Math.random()*.5)}
  for(let i=0;i<60*k;i++)drop(p.x+R(.3),p.y,p.z+R(.3),R(1.3),(3+Math.random()*5)*k,R(1.3),.03+Math.random()*.07,1);for(let i=0;i<20*k;i++)drop(p.x+R(.6),p.y+.2,p.z+R(.6),R(2.4),1+Math.random()*2.4,R(2.4),.45,1.1)}
function splash(x,z,k){uni.splash.value.set(x,z,0,k)}
function moveSpray(dt){for(let i=0;i<PN;i++)if(pl[i]>0){const j=i*3,mist=ps[i]>.12;pl[i]-=dt*(mist?.9:.8);pv[j+1]-=(mist?2.5:9.8)*dt;if(mist){const d=Math.exp(-2*dt);pv[j]*=d;pv[j+2]*=d}
    pp[j]+=pv[j]*dt;pp[j+1]+=pv[j+1]*dt;pp[j+2]+=pv[j+2]*dt}
  pg.attributes.position.needsUpdate=pg.attributes.life.needsUpdate=pg.attributes.size.needsUpdate=true}

// ---------- wake ----------
const WN=70,trail=[],wg=new THREE.BufferGeometry(),wp=new Float32Array(WN*15),wa=new Float32Array(WN*10);
wg.setAttribute('position',new THREE.BufferAttribute(wp,3));wg.setAttribute('a',new THREE.BufferAttribute(wa,2));
{const idx=[];for(let i=0;i<WN-1;i++)for(let j=0;j<4;j++){const a=i*5+j;idx.push(a,a+5,a+1,a+1,a+5,a+6)}wg.setIndex(idx)}
const wake=new THREE.Mesh(wg,wakeMat);wake.frustumCulled=false;wake.renderOrder=1;scene.add(wake);
const surf=(x,z)=>height(waveAt(z,s.w.i),x,z)+chop(x,z,uni.time.value),tiltAt=(x,z)=>slope(waveAt(z,s.w.i),x,z);
function drawWake(dt){
  for(const t of trail){t.age+=dt;if(!t.gap)t.z=Math.max(t.lim,t.z-dt*2)}
  while(trail.length&&trail[0].age>2.4)trail.shift();
  const down=(s.mode==='ride'&&!s.paddle||s.mode==='slide'),last=trail[trail.length-1],prev=trail[trail.length-2]||last;
  const tail={x:s.x-Math.cos(s.h)*.75,z:s.z-Math.sin(s.h)*Math.cos(tiltAt(s.x,s.z))*.75,h:s.h,age:0,gap:!down,lim:s.z>s.w.z?s.w.z+.05:-1e9};
  if(!last||trail.length<2||last.gap!==tail.gap||Math.hypot(prev.x-tail.x,prev.z-tail.z)>.35){trail.push(tail);if(trail.length>WN)trail.shift()}
  else if(down&&!last.gap){last.x=tail.x;last.z=tail.z;last.h=tail.h}
  for(let i=0;i<WN;i++){const t=trail[Math.min(i,trail.length-1)],f=t.gap||trail[Math.min(i+1,trail.length-1)].gap?0:1-t.age/2.4,w=.14+t.age*.62,nx=-Math.sin(t.h),nz=Math.cos(t.h)*Math.cos(tiltAt(t.x,t.z));
    for(let j=0;j<5;j++){const q=(j-2)/2,x=t.x+nx*q*w,z=Math.max(t.lim,t.z+nz*q*w),k=i*5+j;wp[k*3]=x;wp[k*3+1]=surf(x,z)+.035;wp[k*3+2]=z;wa[k*2]=f;wa[k*2+1]=q}}
  wg.attributes.position.needsUpdate=wg.attributes.a.needsUpdate=true}

const others=new Others(scene),birds=new Birds(scene);

const snd=new Sound();
function labels(){for(const[k,n]of[['music','Music'],['sfx','Sound']]){const b=$(k);b.textContent=n+(snd[k+'On']?' on':' off');b.setAttribute('aria-pressed',snd[k+'On'])}}labels();
for(const k of['music','sfx'])$(k).onclick=()=>{snd.start();snd.toggle(k);labels();$(k).blur()};
document.addEventListener('visibilitychange',()=>{if(snd.ctx)document.hidden?snd.ctx.suspend():snd.ctx.resume()});

// ---------- input ----------
const map={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',KeyA:'left',KeyD:'right',KeyW:'up',KeyS:'down',KeyZ:'grab',KeyX:'kick',KeyF:'boost',Space:'hop',KeyQ:'camL',KeyE:'camR',ShiftLeft:'paddle',ShiftRight:'paddle'};
const keys={},fresh={};
function press(k,d){if(d&&!keys[k]){fresh[k]=true;if(k==='boost'&&s.on)s.taps++}if(!d)fresh[k]=false;keys[k]=d}
const letGo=()=>{for(const k in keys)press(k,false)};
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;if(e.code==='KeyC')resetCam();if(!e.repeat&&(e.code==='KeyM'||e.code==='KeyN'))$(e.code==='KeyM'?'music':'sfx').click();const k=map[e.code];if(k&&s.on){e.preventDefault();press(k,true)}});
addEventListener('keyup',e=>{const k=map[e.code];if(k)press(k,false)});addEventListener('blur',letGo);
for(const b of document.querySelectorAll('#pad button')){b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);b.classList.add('down');press(b.dataset.k,true)};b.onpointerup=b.onpointercancel=()=>{b.classList.remove('down');press(b.dataset.k,false)};b.oncontextmenu=e=>e.preventDefault()}
const shark=new Shark(scene);
const cam={yaw:0,pitch:.17,dist:6.6,lift:0,big:0,shake:0,side:-.5,tube:0,air:0,y:2,off:V(-3,2,6)};
function resetCam(){cam.yaw=0;cam.pitch=.17;cam.dist=6.6}
const cv=renderer.domElement;let drag=null;
let px=0,py=0;
cv.onpointerdown=e=>{if(drag===null){drag=e.pointerId;px=e.clientX;py=e.clientY;cv.setPointerCapture(drag)}};
cv.onpointermove=e=>{if(e.pointerId!==drag)return;cam.yaw=wrap(cam.yaw-(e.clientX-px)*.006);cam.pitch=clamp(cam.pitch+(e.clientY-py)*.004,-.12,1.2);px=e.clientX;py=e.clientY};
cv.onpointerup=cv.onpointercancel=e=>{if(e.pointerId===drag)drag=null};
cv.addEventListener('wheel',e=>{e.preventDefault();cam.dist=clamp(cam.dist*Math.exp(e.deltaY*.001),3,16)},{passive:false});

// ---------- game ----------
let best=0;try{best=+localStorage.lipBest||0}catch(e){}
let s,msgT=0;
const touch=matchMedia('(pointer:coarse)').matches;
function say(t,d=1.6){$('msg').textContent=t;msgT=d}
// x along the wave, z out toward the beach (LIP..TROUGH is the face), h heading, v speed over the water
function reset(){newSea();s={on:false,t:120,score:0,w:wave(0),H:4.6,top:0,ridden:0,paddle:false,x:0,z:2.4,y:0,h:0,v:12,turn:0,mode:'ride',vx:0,vy:0,vz:0,spin:0,flip:0,spinV:0,flipV:0,grab:0,kick:0,kicks:0,air:0,fromLip:false,
  combo:0,comboT:0,tubeW:0,seen:{},bal:0,slide:0,wipe:0,safe:0,yawOff:0,rollOff:0,squash:0,squashV:0,tubeX:130,tubeV:3,grow:0,rv:0,rs:0,ceil:0,laps:0,lapT:0,slip:V(),drop:'',grabKind:'',ten:0,shuv:0,boost:0,kickV:0,taps:0,inTube:0,warned:false,dir:1,eaten:false,bite:0}}
reset();
function award(names,pts,sketchy){
  const key=names.join(' + '),kind=key.replace(/^\d+x /,''),n=s.seen[kind]||0;s.seen[kind]=n+1;
  s.combo=s.comboT>0?s.combo+1:1;s.comboT=6;const m=Math.min(s.combo,8);snd.play(sketchy?'sketchy':'trick',1,m);shark.shake(sketchy?1:2.5);const total=Math.round(pts/(1+n)*(sketchy?.5:1)*(.5+s.H/9))*m;   // bigger waves pay more
  s.score+=total;
  say((sketchy?'Sketchy ':'')+key+'\n+'+total+(m>1?'  (x'+m+')':''))}
function wipe(why){if(s.mode==='air'){s.yawOff=wrap(s.spin*Math.PI/180);s.rollOff=wrap(s.flip*Math.PI/180)}snd.play('wipe');
  {const air=s.mode==='air',c=Math.cos(s.h),n=Math.sin(s.h),vel=air?V(s.vx*.8,Math.min(s.vy*.75,1),s.vz+.5):V(s.v*c*.85,2.2,s.v*n*.7+(why.includes('lip')?4:1));
   s.crash={vel,spin:V(n*3+R(2)+(air?-s.flipV*.012:0),R(3)+(air?s.spinV*.012:0),-c*(5+Math.random()*3))};cam.shake=1}
  s.mode='wipe';s.wipe=WIPE;s.ceil=s.laps=s.ten=s.shuv=s.boost=0;s.drop='';s.combo=0;s.comboT=0;s.inTube=0;say('Wipeout\n'+why);splash(s.x,s.z,1);crown(V(s.x,surf(s.x,s.z),s.z),1)}
const MPH=2.237,topSpeed=()=>(40+10*clamp(s.H/14.4,0,1))/MPH;                       // the bigger the wave, the faster it lets you go
const feet=h=>Math.round(h*3.281);
const WIPE=2.9;
const near=(a,step)=>Math.round(a/step)*step;
// the inside of the fold as a surface to ride. v: 0 the crest, 1 where the lip meets the sea. Mirrors the TUBE vertex shader.
function roofAt(w,x,v){const H=size(w,x)/5,b=w.giant?1:0,p=under.getPoint(clamp(v,0,1)),kk=Math.max(0,v-.2)*1.25,T=uni.time.value;
  return V(x,(p.y+.55*b*Math.sin(Math.PI*Math.min(1,kk*1.15)))*H+.22*v*v*Math.sin(x*1.3-T*2.1),w.z+(p.z+2+1.45*b*smoothstep(kk,0,.7))*H+.16*v*Math.sin(x*.8+T*1.7))}
function roofFrame(w,x,v){const a=roofAt(w,x,Math.max(0,v-.02)),b=roofAt(w,x,Math.min(1,v+.02)),t=b.sub(a),len=t.length()/(Math.min(1,v+.02)-Math.max(0,v-.02));t.normalize();return{t,n:V(0,-t.z,t.y),len}}     // t onward round the barrel, n into its middle
const roofReach=x=>lerp(.2,1,fold(x));
function toRoof(v=.015){s.mode='roof';s.rv=v;s.rs=Math.max(7,s.v*.75);s.ceil=s.ceil||0;s.laps=s.laps||0;s.turn=0;const p=roofAt(s.w,s.x,v);s.slip.add(V(0,s.y-p.y,s.z-p.z));s.y=p.y;s.z=p.z;snd.play('launch',.6)}
function offRoof(how){const f=roofFrame(s.w,s.x,s.rv),p=roofAt(s.w,s.x,s.rv),names=[];let pts=0;
  if(how==='round'){s.laps++;s.mode='ride';s.z=s.w.z+s.H*(s.w.giant?1.02:.84);s.y=surf(s.x,s.z)+.04;s.slip.add(p.sub(V(s.x,s.y,s.z)));s.h=s.dir>0?-1.0:-Math.PI+1.0;s.v=clamp(s.v+3,14,26);s.safe=.5;s.lapT=1.6;s.squashV+=4;splash(s.x,s.z,.5);burst(V(s.x,s.y,s.z),40,3.5,V(s.v*s.dir*.4,0,0));snd.play('land',.8);
    award([(s.laps>1?s.laps+'x ':'')+'Full Loop'],500+100*Math.min(s.laps,5)+Math.round(s.ceil*250));s.ceil=0;return}
  // let go of the ceiling: fall, rolling back upright
  s.mode='air';s.fromLip=false;s.air=.13;s.y=p.y+f.n.y*.85-.8;s.z=p.z+f.n.z*.85;s.vx=s.v*s.dir;s.vy=how==='spat'?2.5:f.n.y*2.2;s.vz=how==='spat'?1:clamp((s.w.z+s.H*.55-p.z)*1.1,-4,4);s.h=s.dir>0?0:Math.PI;s.lipH=s.h;
  const over=-Math.atan2(f.n.z,f.n.y)*180/Math.PI*s.dir;s.flip=over;s.flip0=near(over,360);s.flipV=0;s.spin=s.spinV=s.grab=s.kick=s.kicks=0;s.grabKind='';s.drop=how;s.laps=0;for(const k of['up','down','left','right','hop'])fresh[k]=false;snd.play('hop',1)}
const wish=()=>{                                              // direction pushed, relative to the camera
  const r=(keys.right?1:0)-(keys.left?1:0),f=(keys.up?1:0)-(keys.down?1:0);if(!r&&!f)return null;
  const c=Math.cos(cam.yaw),n=Math.sin(cam.yaw);return Math.atan2(-n*r-c*f,c*r-n*f)};
function takeoff(vy,lip){const sl=slope(s.w,s.x,s.z);snd.play(lip?'launch':'hop',clamp(vy/12,.5,1.2));s.mode='air';s.fromLip=lip;s.vx=s.v*Math.cos(s.h);s.vz=lip?(keys.paddle?-7:.95):s.v*Math.sin(s.h)*Math.cos(sl);s.vy=vy;s.air=0;
  s.spin=s.flip=s.spinV=s.flipV=s.grab=s.kick=s.kicks=0;s.lipH=s.h;for(const k of['up','down','left','right'])fresh[k]=false;burst(V(s.x,s.y,s.z),lip?60:22,lip?5:3,V(s.vx*.5,0,0))}
// The solid part of a folding wave at one x: the same outline the TUBE vertex shader draws, as [z,y,v] going up the inside and back down the outside
const INNER=39,secPos=tube.geometry.attributes.position.array,secUv=tube.geometry.attributes.uv.array,secHeavy=tube.geometry.attributes.heavy.array,secN=secPos.length/3/txs.length;
function section(x){const f=((x-s.tubeX)/spanX()+TUBE/2)/TUBE*200;if(s.tubeW!==s.w.i||f<0||f>=200||fold(x)<.06)return null;
  const i=f|0,t=f-i,w=s.w,H=size(w,x)/5,big=w.giant?1:0,g=s.grow*s.grow*(3-2*s.grow),T=uni.time.value,out=[];
  for(let j=0;j<secN;j++){const a=i*secN+j,b=a+secN,pz=lerp(secPos[a*3+2],secPos[b*3+2],t),py=lerp(secPos[a*3+1],secPos[b*3+1],t),k=lerp(secUv[a*2+1],secUv[b*2+1],t),hv=secHeavy[a],kk=Math.max(0,k-.2)*1.25;
    let cz=pz+2+1.45*big*smoothstep(kk,0,.7),cy=py+.55*big*Math.sin(Math.PI*Math.min(1,kk*1.15));cz+=big*hv*1.15*smoothstep(k,.25,1);cy+=big*hv*1.9*Math.sin(Math.PI*Math.min(1,k*1.02));
    out.push([w.z+cz*g*H+.16*k*Math.sin(x*.8+T*1.7),lerp(4.9,cy,g)*H+.22*k*k*Math.sin(x*1.3-T*2.1),k])}
  return out}
// how deep a ball at (z,y) is in that outline, which way is out, and where it touches
function touching(P,z,y,r){let best=1e9,bz=0,by=0,bj=0,bt=0,inside=false;
  for(let j=0,n=P.length;j<n;j++){const a=P[j],b=P[(j+1)%n],dz=b[0]-a[0],dy=b[1]-a[1];if((a[1]>y)!==(b[1]>y)&&z<a[0]+(y-a[1])/dy*dz)inside=!inside;
    if(j===n-1)continue;const t=clamp(((z-a[0])*dz+(y-a[1])*dy)/(dz*dz+dy*dy||1),0,1),qz=a[0]+dz*t,qy=a[1]+dy*t,d=(z-qz)**2+(y-qy)**2;if(d<best){best=d;bz=qz;by=qy;bj=j;bt=t}}
  const d=Math.sqrt(best),pen=inside?r+d:r-d,k=(inside?-1:1)/(d||1);return{pen,nz:(z-bz)*k,ny:(y-by)*k,z:bz,y:by,inner:bj<INNER,v:P[bj][2]}}
const girth=x=>smoothstep(fold(x),.08,.35);                 // the lip hardens as it starts to throw
// Keep the player out of the wave: slide along it, throw spray, never pass through.
function collide(dt){s.duck=Math.max(0,(s.duck||0)-dt*2.5);s.scrape=Math.max(0,(s.scrape||0)-dt*5);
  if(s.mode!=='ride'&&s.mode!=='air')return;const P=section(s.x);if(!P)return;const H=s.H,LIP=s.w.z,r=girth(s.x),mid=LIP+H*(s.w.giant?.62:.47),z0=s.z,y0=s.y;let hit=null,lid=null,beach=false;
  if(s.mode==='ride'){const lk=V(0,1,0).applyQuaternion(look.q).add(V(0,1,0)).normalize();
    for(let it=0;it<10;it++){let c=null;const y=surf(s.x,s.z)+.04,out=s.z>mid&&!touching(P,s.z+lk.z*.85,y+lk.y*.85,0).inner;        // which side of the falling lip the body is on
      beach=out;
      for(const h of s.paddle?[.3]:[.4,.85,lerp(1.3,.95,Math.max(s.duck,s.inTube>0?.6:0))]){const q=touching(P,s.z+lk.z*h,y+lk.y*h,Math.min(.5,H*.16)*r);if(q.pen>.004&&(!c||q.pen>c.pen))c=q}
      for(const e of[.9,-.9]){const Z=s.z+Math.sin(s.h)*e,q=touching(P,Z,surf(s.x,Z)+.2,.16*r);if(q.pen>.004&&(!c||q.pen>c.pen))c=q}                            // both ends of the board
      if(!c)break;hit=hit||c;if(c.inner&&c.v<.5&&!out)lid=lid||c;const side=s.z<LIP-.2?-1:out?1:c.inner?(Math.abs(c.nz)>.25?Math.sign(c.nz):Math.sign(mid-s.z)):1;
      s.z+=side*Math.min(c.pen/Math.max(.45,Math.abs(c.nz)),.6)}
    if(beach){const X=Math.abs(s.x-s.tubeX)/spanX(),e=smoothstep(LAND+6-X,0,16)*smoothstep(s.grow,.75,1),edge=LIP+H*(s.w.giant?1.26:.98)+1.12*H*e;      // the whitewater piled in front of the lip shoves the player along too
      if(e>.05&&s.z<edge){s.z=Math.min(edge,s.z+14*dt);hit=hit||{y:s.y+.35,z:s.z-.5,nz:1,ny:.3,inner:false,v:1}}}
    if(!hit)return;s.y=surf(s.x,s.z)+.04;const w=wish();
    if(lid&&fold(s.x)>.72&&s.z>LIP-.5&&!s.paddle&&w!==null&&Math.sin(w)<-.3){s.z=z0;s.y=y0;toRoof(Math.max(.015,lid.v));return}   // pushed up into the ceiling: ride onto it
    if(hit.inner&&hit.ny<-.4)s.duck=1;
    const dz=s.z-z0;if(dz*Math.sin(s.h)<0){const along=Math.cos(s.h)>=0?0:Math.PI;s.h=wrap(s.h+wrap(along-s.h)*ease(9,dt));s.turn*=Math.exp(-8*dt)}       // turned along the wall
    s.v=Math.max(8,s.v-s.v*.22*dt)}
  else{const up=V(0,.8,0).applyQuaternion(look.q);
    for(let it=0;it<8;it++){const c=touching(P,s.z+up.z,s.y+up.y,.78*r);if(c.pen<=.004)break;hit=c;const m=Math.min(c.pen,.6);s.z+=c.nz*m;s.y+=c.ny*m;
      const into=s.vz*c.nz+s.vy*c.ny;if(into<0){s.vz-=into*c.nz;s.vy-=into*c.ny}}
    if(!hit)return;s.vx*=1-.15*dt;const g=surf(s.x,s.z)+.04;if(s.y<g)s.y=g+.01}
  const jz=z0-s.z,jy=y0-s.y;if(Math.hypot(jz,jy)>.3)s.slip.add(V(0,jy,jz));                                 // a big correction glides, it does not jump
  if(!s.scrape)cam.shake=Math.max(cam.shake,.35);s.scrape=1;
  for(let i=0;i<4;i++)drop(s.x-s.dir*Math.random()*.7,hit.y+R(.25),hit.z+hit.nz*.08,s.v*s.dir*.45+R(1.2),hit.ny*1.5+1+Math.random()*2.2,hit.nz*(1.5+Math.random()*2)+R(.6),i?.045:.32,.6)}
function clearZ(x,z){const P=section(x);if(!P)return z;for(let i=0;i<8;i++){const c=touching(P,z,surf(x,z)+.9,.75*girth(x));if(c.pen<=.01)break;z+=(c.inner?(Math.abs(c.nz)>.25?Math.sign(c.nz):Math.sign(s.w.z+s.H*.5-z)):1)*Math.min(.5,c.pen)}return z}   // the other surfers keep out of it too
function step(dt){
  s.t-=dt;
  if(s.bite>0){s.bite-=dt;s.wipe=Math.max(s.wipe,1.5);if(s.bite<=0)s.t=0}
  if(s.t<=0&&(s.mode!=='air'||s.eaten)){s.on=false;s.t=0;shark.on=false;shark.bite=0;snd.finish();snd.play('end');best=Math.max(best,s.score);try{localStorage.lipBest=best}catch(e){}
    $('info').innerHTML=(s.eaten?'<p>The shark got you.</p>':'')+'<dl><div><dt>Score</dt><dd>'+s.score+'</dd></div><div><dt>Best</dt><dd>'+best+'</dd></div><div><dt>Top wave</dt><dd>'+feet(s.top)+' ft</dd></div></dl>';$('go').textContent='Again';$('menu').style.display='flex';$('pad').className='';$('msg').textContent='';letGo();if(s.eaten){s.mode='ride';s.z=wave(0).z+4.4;s.h=0;s.wipe=0}return}
  if(Math.abs(Math.cos(s.h))>.25&&s.mode==='ride')s.dir=Math.sign(Math.cos(s.h));
  if(s.safe>0)s.safe-=dt;
  // boost: every tap adds to the stack, and the stack is always draining
  if(s.taps>0){const taps=Math.min(s.taps,4);s.taps=0;if(s.mode!=='wipe'){       // counted as they land, so even the quickest tap between two frames registers
    s.boost=Math.min(1,s.boost+.13*taps);s.kickV=1;snd.play('boost',.6+s.boost*.6,s.boost);const c=Math.cos(s.h),n=Math.sin(s.h);if(s.mode==='ride')for(let i=0;i<14+s.boost*26;i++)drop(s.x-c*.9+R(.2),s.y+.05,s.z-n*.7+R(.2),-c*(2+Math.random()*5)+R(1.5),1.5+Math.random()*(2.5+s.boost*3),-n*(2+Math.random()*4)+R(1.5),i%5?.05:.35,.8)}}
  s.kickV*=Math.exp(-6*dt);s.boost=Math.max(0,s.boost-dt*.22);
  if(s.boost>0&&s.mode!=='wipe'){const go=lerp(12.5,topSpeed(),s.boost);if(s.mode==='air'){const v=Math.abs(s.vx);if(v>2&&v<go)s.vx+=Math.sign(s.vx)*(go-v)*ease(3,dt)}else if(s.v<go)s.v+=(go-s.v)*ease(7,dt)}
  if(!s.eaten){const e=shark.step(dt,s);if(e==='warn'){say(touch?'Shark behind you\nKeep tapping Boost':'Shark behind you\nKeep tapping F to boost',2.6);snd.play('giant')}
    else if(e==='bite'){shark.prey=V(s.x,s.y,s.z);wipe('');s.eaten=true;s.bite=1.0;say('The shark got you',2);snd.play('bite');crown(V(s.x,surf(s.x,s.z),s.z),2)}}
  const before=s.w;if(!(s.tubeW===s.w.i&&s.grow>.02&&fold(s.x)>.02&&s.z>s.w.z&&s.z<s.w.z+s.H*2.9))s.w=waveAt(s.z,s.w.i);let H=s.H=size(s.w,s.x),W=FACE*H,LIP=s.w.z;
  if(s.w!==before&&s.mode!=='wipe'){s.fresh=true}
  if(s.fresh&&s.z>LIP&&s.z<LIP+W+3&&s.mode==='ride'){s.fresh=false;say((s.w.mega?'Super wave: ':'')+feet(H)+' ft wave'+(s.w.giant?'\nGet up on the face, it is going to barrel':''),s.w.giant?2.2:1.2)}
  if(s.on&&wave(s.w.i+1).giant&&s.told!==s.w.i&&s.mode==='ride'&&s.t<117&&msgT<=0){s.told=s.w.i;say((wave(s.w.i+1).mega?'Super wave':'Giant wave')+' next out: '+feet(size(wave(s.w.i+1),s.x))+' ft\n'+(touch?'Hold Paddle to reach it':'Hold Shift to paddle out to it'),2.6);snd.play('giant')}
  if(s.z>LIP&&s.z<LIP+W&&s.mode==='ride'&&!s.paddle)s.top=Math.max(s.top,H);
  // barrels roll in from ahead, whichever way she is riding
  s.tubeX+=s.tubeV*dt;let gap=(s.tubeX-s.x)*s.dir;
  const long=s.w.mega?1.9:s.w.giant?1.4:1,half=TUBE/2*long;tube.scale.x=long;s.grow=Math.min(1,s.grow+dt/2.2);
  if(s.mode==='air'&&gap>0&&gap<half+22)s.tubeX+=(s.vx-s.tubeV)*dt;                                     // it holds off while she is in the air
  if(gap<-half-14||gap>half+150||s.tubeW!==s.w.i){s.tubeW=s.w.i;s.tubeX=s.x+s.dir*(half+(s.w.giant?26+Math.random()*14:34+Math.random()*50));s.tubeV=s.dir*3;s.grow=0;s.warned=false;gap=(s.tubeX-s.x)*s.dir}
  if(!s.warned&&gap>0&&gap<half+20&&s.z>LIP&&s.z<LIP+W+2){s.warned=true;say('Barrel coming\nHold the middle of the face')}
  const inside=s.z>=LIP-.5&&fold(s.x)>.72,roof=fold(s.x)>.12,shelter=s.w.giant?.02:.2,u=1-(s.z-LIP)/W;
  if(s.mode==='ride'){
    s.comboT-=dt;const w=wish(),sl=slope(s.w,s.x,s.z),onFace=s.z>LIP&&s.z<LIP+W;let rate=0;s.paddle=!!keys.paddle;
    if(w!==null){const d=wrap(w-s.h);rate=clamp(d*6,-3.8,3.8)}
    else if(onFace&&!s.paddle){const along=Math.cos(s.h)>=0?0:Math.PI;rate=clamp(wrap(along-s.h)*2.4,-1.5,1.5)}   // hands off: settle along the wave
    s.turn+=(rate-s.turn)*ease(11,dt);s.h=wrap(s.h+s.turn*dt);
    const sn=Math.sin(s.h),push=w===null?.5:Math.max(0,Math.cos(wrap(w-s.h))),fall=Math.sin(sl)*sn;
    if(s.paddle)s.v+=((w===null?7:15)-s.v)*3*dt;                                                       // paddling pulls steadily, uphill too
    else s.v+=(fall*(fall>0?11:6.5)+(14*(.75+.25*push)-s.v)*.4-Math.abs(s.turn)*.4)*dt;
    s.v=clamp(s.v,5,30);
    const was=s.z;s.x+=s.v*Math.cos(s.h)*dt;s.z+=s.v*sn*Math.cos(sl)*dt;
    if(!onFace)s.z-=3.4*dt;                                                                            // the next wave keeps coming in
    if(Math.abs(s.turn)>1.4&&Math.random()<dt*70){const sd=-Math.sign(s.turn);drop(s.x-Math.cos(s.h)*.7,s.y+.08,s.z-sn*.6,s.v*Math.cos(s.h)*.35-sn*sd*2.6+R(),1.6+Math.random()*2.4,s.v*sn*.35+Math.cos(s.h)*sd*2.6+R(),Math.random()<.25?.3:.05,.8)}
    if(inside&&!s.paddle&&s.z<=LIP+W*.05&&sn<-.1&&(w!==null&&Math.sin(w)<-.3)){toRoof()}
    else if(was>LIP&&s.z<=LIP&&!s.paddle){s.z=LIP+.01;const vy=-Math.sin(s.h)*s.v*1.05*(.3+.14*H)+.7,turnBack=()=>s.h=wrap(s.dir>0?.5:Math.PI-.5);
      if(inside)toRoof();else if(roof)turnBack();
      else if(vy>4.4)takeoff(Math.min(vy,17),true);
      else if(w!==null&&Math.sin(w)<-.3){s.mode='slide';s.slide=0;s.bal=R()<0?-.12:.12}
      else turnBack()}
    else if(was<=LIP&&s.z>LIP&&!s.paddle){say('Drop in',.9);s.v=Math.min(30,s.v+3);s.safe=.6}
    else if(keys.hop&&fresh.hop&&!s.paddle){fresh.hop=false;takeoff(6.2+s.v*.12,false)}
    if(s.mode==='ride'&&inside&&s.safe<=0){
      if(u>.93&&Math.sin(s.h)<.1&&!s.paddle&&w===null)wipe('The lip got you');
      else if(u>shelter){if(!s.inTube)snd.play('barrel');s.inTube+=dt;s.comboT=Math.max(s.comboT,3);say('In the barrel '+s.inTube.toFixed(1)+'s',.15)}}
    if(!(inside&&u>shelter)&&s.inTube>0){if(s.inTube>.4)award(['Barrel Ride'],200+Math.round(s.inTube*300));s.inTube=0}
    // tricks on the water: nose riding and board spins
    s.lapT=Math.max(0,s.lapT-dt);if(!s.lapT)s.laps=0;
    const ten=s.mode==='ride'&&keys.grab&&!s.paddle&&s.z>LIP-.5;
    if(ten){s.ten+=dt;s.v=Math.max(9,s.v-2.2*dt);s.comboT=Math.max(s.comboT,1.5);if(s.ten>.35)say('Hang Ten '+s.ten.toFixed(1)+'s',.15);if(s.ten>6)wipe('Too long on the nose')}
    else if(s.ten>0){if(s.ten>.6&&s.mode==='ride')award(['Hang Ten'],100+Math.round(s.ten*260));s.ten=0}
    if(s.mode==='ride'&&keys.kick&&fresh.kick&&!s.paddle&&s.shuv<=0){fresh.kick=false;s.shuv=.75;snd.play('kick')}
    if(s.shuv>0){s.shuv-=dt;if(s.shuv<=0){s.shuv=0;if(s.mode==='ride')award(['Surface 360'],180)}}
  }else if(s.mode==='roof'){
    // gravity off: up carries on round the barrel, down comes back, nothing holds the line along the ceiling
    const go=(keys.up?1:0)-(keys.down?1:0),f=roofFrame(s.w,s.x,s.rv);s.rs+=(go*clamp(3.5+1.45*H,6.5,25)-s.rs)*ease(go?3.2:2.2,dt);s.v+=(14-s.v)*.6*dt;s.rv+=s.rs/f.len*dt;s.x+=s.v*s.dir*dt;
    s.inTube+=dt;s.comboT=Math.max(s.comboT,3);if(f.n.y<-.35)s.ceil+=dt;const p=roofAt(s.w,s.x,s.rv);s.y=p.y;s.z=p.z;s.h=Math.atan2(s.rs,s.v*s.dir);
    say(f.n.y<-.35?'Upside down '+s.ceil.toFixed(1)+'s':'In the barrel '+s.inTube.toFixed(1)+'s',.15);
    if(Math.random()<dt*60)drop(s.x-s.dir*.8,s.y+f.n.y*.05,s.z+f.n.z*.05,s.v*s.dir*.5+R(),f.n.y*(1+Math.random()*2)+R(),f.n.z*2+R(),Math.random()<.2?.3:.05,.7);
    if(keys.hop&&fresh.hop){fresh.hop=false;offRoof('drop')}
    else if(fold(s.x)<.45)offRoof('spat');
    else if(s.rv>=Math.min(.93,roofReach(s.x)-.02)&&s.rs>0){if(s.rv>.6)offRoof('round');else{s.rv=roofReach(s.x)-.02;s.rs=0}}
    else if(s.rv<=0&&s.rs<0){s.mode='ride';s.z=LIP+W*.08;s.h=s.dir>0?.9:Math.PI-.9;const y=surf(s.x,s.z);s.slip.add(V(0,p.y-y,p.z-s.z));s.y=y;s.safe=.6;s.laps=0}
    if(s.mode!=='roof'&&s.ceil>.4&&s.mode!=='air'){award(['Ceiling Ride'],150+Math.round(s.ceil*350));s.ceil=0}
  }else if(s.mode==='slide'){
    const lr=(keys.right?1:0)-(keys.left?1:0),w=wish();s.slide+=dt;s.bal+=(s.bal*1.5+(s.bal<0?-.1:.1))*dt+lr*1.6*dt;
    s.h=wrap(s.h+wrap((s.dir>0?0:Math.PI)-s.h)*ease(8,dt));s.x+=s.dir*s.v*dt;s.v+=(13-s.v)*.5*dt;s.z=LIP+.01;if(Math.random()<.7)drop(s.x-s.dir*.6,s.y,s.z,-s.dir*2,2+Math.random()*2,R(1.5),.06);
    const done=()=>{award(['Lip Slide'],100+Math.round(s.slide*350));s.mode='ride';s.z=LIP+.2;s.h=s.dir>0?.7:Math.PI-.7;s.safe=.8};
    if(roof)done();else if(Math.abs(s.bal)>1)wipe('Lost your balance');else if(!keys.up&&!(w!==null&&Math.sin(w)<-.3))done();
  }else if(s.mode==='air'){
    s.air+=dt;const d=k=>fresh[k]&&keys[k]&&!(keys.grab&&(k==='up'||k==='down')&&Math.abs(s.flipV)<60)?1:0,sp=d('left')-d('right'),fl=d('down')-d('up');
    s.spinV+=(sp*430-s.spinV)*ease(sp?9:7,dt);s.flipV+=(fl*390-s.flipV)*ease(fl?9:7,dt);s.spin+=s.spinV*dt;s.flip+=s.flipV*dt;
    if(!sp&&(s.vy<2))s.spin+=clamp((near(s.spin,180)-s.spin)*9,-300,300)*dt;                            // she straightens out by herself
    if(!fl&&(s.vy<2))s.flip+=clamp((near(s.flip,360)-s.flip)*9,-330,330)*dt;
    if(keys.grab){if(!s.grab)s.grabKind='Rail Grab';s.grab+=dt;                                           // hold the grab, then tap a direction to change it
      for(const[k,n]of[['up','Nose Grab'],['down','Tail Grab'],['kick','Superman']])if(keys[k]&&fresh[k]&&s.grab>.03){fresh[k]=false;s.grabKind=n}}
    if(keys.kick&&fresh.kick&&s.kick<=0){s.kick=.5;fresh.kick=false;snd.play('kick')}
    if(s.kick>0){s.kick-=dt;if(s.kick<=0){s.kick=0;s.kicks++}}
    s.vy-=13*dt;s.y+=s.vy*dt;s.x+=s.vx*dt;s.z+=s.vz*dt;
    const g=surf(s.x,s.z)+.04;
    if(s.y<=g&&s.vy<0&&s.air>.12){s.y=g;
      const so=Math.abs(s.spin-near(s.spin,180)),fo=Math.abs(s.flip-near(s.flip,360));
      if(fo>110)wipe('Landed upside down');
      else if(s.kick>.38)wipe('Board was still flipping');
      else{
        if(s.kick>0){s.kick=0;s.kicks++}
        const names=[],a=near(Math.abs(s.spin),180),f=Math.round((s.flip-(s.drop?s.flip0:0))/360),sketchy=fo>55||so>60;let pts=100;
        if(a){names.push(a+' Spin');pts+=a/180*300}
        if(f){names.push((Math.abs(f)>1?Math.abs(f)+'x ':'')+(f>0?'Backflip':'Frontflip'));pts+=1000*f*f}
        if(s.grab>.15){names.push(s.grabKind);pts+=({'Rail Grab':200,'Nose Grab':300,'Tail Grab':300,Superman:550})[s.grabKind]+Math.round(s.grab*400)}
        if(s.kicks){names.push((s.kicks>1?s.kicks+'x ':'')+'Board Flip');pts+=400*s.kicks}
        if(a>=180&&f&&!s.drop){names.splice(0,2,'Rodeo '+(a+180*Math.abs(f)*2));pts+=400}                    // a spin and a flip together
        if(s.drop){if(s.drop==='spat'){names.unshift('Spat Out');pts+=600}else{names.unshift('Ceiling Drop');pts+=500}if(s.ceil>.4){names.push('Ceiling Ride');pts+=Math.round(s.ceil*350)}s.ceil=0;s.drop=''}
        if(names.length)award(names,pts,sketchy);else if(s.fromLip){s.score+=100;say('Clean air +100')}
        const old=s.h;if(s.fromLip&&s.vz>0){const ch=Math.cos(s.h);s.h=ch>=0?.75:Math.PI-.75;s.v=clamp(Math.hypot(s.vx,s.vy*.6),12,24)}
        s.yawOff=wrap(s.spin*Math.PI/180);s.rollOff=wrap(s.flip*Math.PI/180);snd.play('land',clamp(-s.vy/11,.35,1.1));s.mode='ride';s.safe=.9;s.squashV+=clamp(-s.vy*.55,2,7);burst(V(s.x,s.y,s.z),50,4,V(s.vx*.4,0,1));splash(s.x,s.z,clamp(-s.vy/13,.2,.7));
        if(s.t<=0)s.t=.01}}
  }else{s.wipe-=dt;s.y+=(surf(s.x,s.z)-s.y)*ease(5,dt);s.x+=s.v*Math.cos(s.h)*dt;s.v*=Math.exp(-1.6*dt);s.z+=(LIP+W*.9-s.z)*ease(1.2,dt);
    if(s.wipe<=0){s.mode='ride';s.z=Math.min(s.z,LIP+W+1);s.h=s.dir>0?0:Math.PI;s.v=12;s.safe=1.5;s.spin=s.flip=s.yawOff=s.rollOff=0;burst(V(s.x,surf(s.x,s.z),s.z),40,3)}}
  if(s.mode==='ride'||s.mode==='slide')s.y=surf(s.x,s.z)+.04;
  collide(dt);
  const met=s.mode==='roof'?null:others.step(dt,s,s.inTube>0,clearZ);
  if(met==='hit')snd.play('hit'),wipe('You hit another surfer');
  else if(met==='jump')award(['Surfer Jump'],600);
  else if(met==='close'){s.score+=100;say('Close call +100',1.1)}
  else if(met==='warn')say('Surfer ahead',1.1),snd.play('warn');
}

// ---------- drawing ----------
let strokeN=0;const S0=()=>sf?-sf.S.stroke:0;
let sf;const Q=()=>new THREE.Quaternion();
const rider=new THREE.Group(),pivot=new THREE.Group();rider.add(pivot);scene.add(rider);
const look={bp:V(),bv:V(),bw:V(),bq:new THREE.Quaternion(),brace:0,curl:0,reach:0,prone:0,roof:0,ten:0,nose:0,tail:0,sup:0,carve:0,tuck:0,grab:0,slide:0,barrel:0,wipe:0,air:0,open:0,q:Q(),sink:0};
function onWater(h,z){const a=tiltAt(s.x,z),n=V(0,Math.cos(a),Math.sin(a)),f=V(Math.cos(h),-Math.sin(a)*Math.sin(h),Math.cos(a)*Math.sin(h));
  return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f,n,f.clone().cross(n)))}
function pose(dt){
  const T=uni.time.value,k=(n,v,r)=>look[n]+=(v-look[n])*ease(r,dt),air=s.mode==='air',wp=s.mode==='wipe',D=Math.PI/180;
  const a=WIPE-s.wipe;                                      // time since the fall
  const tti=air&&s.vy<0?(s.y-surf(s.x,s.z))/-s.vy:9,off=Math.max(Math.abs(s.flip-near(s.flip,360))/110,Math.abs(s.spin-near(s.spin,180))/90);
  k('brace',tti<.5?clamp(.65+off*.5,0,1):0,11);k('reach',0,20);k('curl',0,13);
  k('prone',s.mode==='ride'&&s.paddle||wp&&a>1.7?1:0,8);k('carve',s.mode==='ride'?clamp(s.turn/3,-1,1):0,8);k('air',air?1:0,10);k('grab',air&&keys.grab&&s.grabKind==='Rail Grab'?1:0,12);k('slide',s.mode==='slide'?1:0,9);k('barrel',s.inTube>0?1:0,5);k('wipe',wp?1:0,14);
  k('roof',s.mode==='roof'?1:0,9);k('ten',s.ten>0?1:0,6);const gk=n=>air&&keys.grab&&s.grabKind===n?1:0;k('nose',gk('Nose Grab'),12);k('tail',gk('Tail Grab'),12);k('sup',gk('Superman'),9);s.slip.multiplyScalar(Math.exp(-9*dt));
  k('tuck',air?clamp((Math.abs(s.spinV)/430*.7+Math.abs(s.flipV)/390),0,1):0,9);
  s.squashV+=(-s.squash*130-s.squashV*13)*dt;s.squash+=s.squashV*dt;
  s.yawOff*=Math.exp(-5*dt);s.rollOff*=Math.exp(-7*dt);
  // board follows the water; in the air it floats level and turns to come down nose first
  let q;if(s.mode==='roof'){const f=roofFrame(s.w,s.x,s.rv),e=Math.atan2(s.rs,s.v),d=V(s.dir*Math.cos(e),0,0).addScaledVector(f.t,Math.sin(e));q=Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(d,f.n,d.clone().cross(f.n)))}
  else if(air){const down=s.fromLip&&s.vy<1?(Math.cos(s.h)>=0?.75:Math.PI-.75):s.h;q=onWater(down,s.vy<-1||!s.fromLip?s.z:s.w.z+s.H*.36)}else q=onWater(s.h,s.z);
  look.q.slerp(q,wp?ease(4,dt):ease(air?3.2:s.mode==='roof'||s.lapT>1.2?13:16,dt));
  if(air&&s.drop&&s.air<.2)look.q.copy(q);                 // the roll is carried by her flip from here
  rider.quaternion.copy(look.q);
  const roll=-look.carve*.42*Math.min(1,s.v/9)*(1-look.prone*.7);
  k('sink',wp?.04:0,5);
  const bob=wp?0:0;rider.position.set(s.x,(wp?surf(s.x,s.z):s.y)+bob-look.sink,s.z).add(s.slip);
  if(s.mode==='roof')rider.position.addScaledVector(roofFrame(s.w,s.x,s.rv).n,.05);
  pivot.position.set(0,.8,0);
  pivot.quaternion.copy(Q().setFromAxisAngle(V(0,1,0),(air?s.spin*D:s.yawOff+(s.shuv>0?smoothstep(1-s.shuv/.75,0,1)*Math.PI*2*s.dir:0)))).multiply(Q().setFromAxisAngle(V(1,0,0),(air?-s.flip*D:-s.rollOff)+roll+look.slide*s.bal*.35));
  if(!sf)return;
  const S=sf.S,root=sf.root;root.position.set(0,-.8,0);
  // body leans to stay near upright on the slope, and into turns
  rider.updateMatrixWorld(true);
  const worldUp=V(0,1,0).applyQuaternion(pivot.getWorldQuaternion(Q()).invert());
  const lean=V(0,1,0).lerp(worldUp,(1-look.air)*(1-look.wipe)*(1-look.roof)*.5);lean.z+=look.carve*.22;lean.x+=clamp((s.v-9)*-.004,-.05,.05);lean.y=Math.max(lean.y,.5);S.up.copy(lean);
  const pump=s.mode==='ride'?.1*Math.sin(T*2.1)+.05*Math.sin(T*5.3):0;
  S.crouch=clamp(.42+pump+Math.abs(look.carve)*.3+look.barrel*.38+look.tuck*.42+look.grab*.75+look.slide*.12+s.squash*1.1+(look.nose+look.tail)*.5+look.roof*.28-look.ten*.30-look.air*.08-look.brace*.12*(1-look.grab)+look.curl*.7+(s.duck||0)*.45,.05,1.25);
  S.grip=look.grab;S.lunge=look.nose*.34-look.tail*.30; S.sink=(look.nose+look.tail)*.10;S.shut=look.wipe*(1-look.prone);S.prone=look.prone*look.prone*(3-2*look.prone);S.stroke-=dt*(wish()===null?3:8.5);
  S.twist=.75-look.carve*.45+look.tuck*Math.sign(s.spinV||1)*.35;S.tilt=look.grab*.16+look.carve*.1+.04*Math.sin(T*1.7);S.pitch=look.nose*.35+look.tail*.1+look.barrel*.1+look.grab*.30+look.curl*.45+look.reach*.3;
  const lift=s.kick>0?.3*Math.sin(Math.PI*(1-s.kick/.5)):0,fl=0;
  const w=(a,b,p=0)=>Math.sin(T*a+p)*b;
  S.footL.set(.40,.045+lift+.012,.0).add(V(w(9,.25),Math.abs(w(7,.3)),w(8,.25,1)).multiplyScalar(fl));
  S.footR.set(-.45,.04+lift+.012,.0).add(V(w(8,.25,2),Math.abs(w(6,.35,1)),w(9,.25,3)).multiplyScalar(fl));
  // toes over the nose; or legs thrown out behind for a superman
  if(look.ten>.01){const nx=sf.long?1.12:.74,ny=sf.long?.085:.075;S.footL.lerp(V(nx,ny+.012,.05),look.ten);S.footR.lerp(V(nx-.20,ny-.012,-.06),look.ten)}
  S.fly=look.sup*look.sup*(3-2*look.sup);
  const hip=sf.wpos.chest||V(0,1.2,0),c=look.carve;
  const L=V(.50+.03*Math.sin(T*1.9),-.10+.07*Math.sin(T*2.3)-c*.18+look.slide*(.22-s.bal*.4),.22+c*.25),Rr=V(-.47,-.04+.07*Math.sin(T*2.1+1)+c*.22+look.slide*(.22+s.bal*.4),.02-c*.2);
  L.lerp(V(.5,.42,.05),look.air*.55);Rr.lerp(V(-.58,.38,-.05),look.air*.55);
  L.lerp(V(.16,-.12,.30),look.tuck);Rr.lerp(V(-.14,-.12,.30),look.tuck);
  L.lerp(V(.42,-.08,.32),look.barrel);Rr.lerp(V(-.36,.10,-.38*s.dir),look.barrel);
  L.lerp(V(.46,.02,.34),look.brace);Rr.lerp(V(-.46,.04,.26),look.brace);L.lerp(V(.36,.42,-.28),look.grab);
  L.lerp(V(.24,.12,.50),look.reach);Rr.lerp(V(-.24,.12,.50),look.reach);
  L.add(V(w(11,.3),w(9,.4,1),w(10,.3,2)).multiplyScalar(fl));Rr.add(V(w(10,.3,3),w(12,.4),w(9,.3,1)).multiplyScalar(fl));
  S.handL.copy(L).add(hip);S.handR.copy(Rr).add(hip);
  const br=(x,y,z)=>V(x,y,z);
  if(look.ten>.01){S.handL.lerp(V(.44,.10,.10).add(hip),look.ten*.9);S.handR.lerp(V(-.52,.16,-.05).add(hip),look.ten*.9)}
  if(look.nose>.01){S.handL.lerp(br(.92,.16,.10),look.nose);S.handR.lerp(V(-.40,.48,-.15).add(hip),look.nose)}
  if(look.tail>.01){S.handR.lerp(br(-.86,.10,.12),look.tail);S.handL.lerp(V(.40,.50,.10).add(hip),look.tail)}
  if(look.sup>.01){S.handL.lerp(br(.50,.14,-.25),look.sup);S.handR.lerp(br(.50,.14,.25),look.sup)}
  if(look.curl>.01&&sf.wpos.head){const hd=sf.wpos.head,hq=hd.q;for(const[h,sd]of[[S.handL,1],[S.handR,-1]])h.lerp(V(sd*.07,.20,.07).applyQuaternion(hq).add(hd),look.curl)
    S.footL.lerp(V(.16,.30,.16),look.curl);S.footR.lerp(V(-.14,.30,.12),look.curl)}
  S.look.set(4,look.prone>.5?.75:air?-.2+1.2*(1-look.air):1.2,(1.2-c*3)*(1-look.prone));
  if(!wp)sf.board.rotation.x=s.kick>0?smoothstep(1-s.kick/.5,0,1)*Math.PI*2:0;
  if(!wp){sf.board.position.set(0,0,0);sf.board.quaternion.identity();sf.board.rotation.set(s.kick>0?smoothstep(1-s.kick/.5,0,1)*Math.PI*2:0,0,0)}
  rider.updateMatrixWorld(true);
  if(s.crash){sf.fall(look.lastRoot||root.matrixWorld,s.crash.vel,s.crash.spin);look.bp.copy(sf.board.getWorldPosition(V()));sf.board.getWorldQuaternion(look.bq);look.bv.copy(s.crash.vel).multiplyScalar(.7).add(V(R(1.5),2.6+Math.random()*1.5,-1.2+R(1)));look.bw.set(R(5),R(3),R(6));s.crash=null}
  if(wp){const roll=6.5*Math.exp(-a*1.7),pl=sf.doll.p.pelvis;
    if(a<2.4)sf.tumble(dt,{surface:surf,brace:clamp((a-.05)*4,0,1)*(1-smoothstep(a,1.2,1.7)),
      flow:q=>{const y=q.y-pl.y,z=q.z-pl.z,x=q.x-pl.x;return V(clamp((s.x-pl.x)*3,-9,9)+Math.sin(q.y*5+T*7)*roll*.35+y*roll*.35,-z*roll*.9-2.2*Math.exp(-a*5)-x*roll*.3+Math.sin(q.x*4+T*6)*roll*.2,clamp((s.z-pl.z)*2.5,-6,6)+y*roll*.9+Math.sin(q.x*5-T*8)*roll*.3)},
      onSplash:(q,v,name)=>{burst(q,Math.min(14,v*2|0),Math.min(4,v*.5));if(name==='pelvis'||name==='neck'){crown(V(q.x,surf(q.x,q.z),q.z),clamp(v/9,.35,1.2));splash(q.x,q.z,1);if(v>4)snd.play('land',clamp(v/9,.4,1.1))}}});
    if(a>.25&&a<1.5){const w=uni.splash.value;w.x=lerp(w.x,pl.x,ease(8,dt));w.y=lerp(w.y,pl.z,ease(8,dt));w.z=Math.min(w.z,.7)}                // whitewater keeps boiling where she is
    if(a<1.4&&Math.random()<dt*50*(1.4-a))drop(pl.x+R(.6),surf(pl.x,pl.z)+.05,pl.z+R(.6),R(1.5),1+Math.random()*2,R(1.5),Math.random()<.3?.35:.05,.8);
    // the board is flung clear, slaps down and bobs until she climbs back on
    const b=look.bp,g=surf(b.x,b.z)+.03,wet=b.y<g;if(!wet)look.bv.y-=9.8*dt;if(wet){look.bv.y+=(g-b.y)*90*dt;look.bv.multiplyScalar(Math.exp(-4*dt));look.bw.multiplyScalar(Math.exp(-5*dt))}
    look.bv.x+=(s.x-1-b.x)*2.2*dt;look.bv.z+=(s.z-.9-b.z)*2.2*dt;b.addScaledVector(look.bv,dt);const w=look.bw,an=w.length()*dt;if(an>1e-5)look.bq.premultiply(Q().setFromAxisAngle(w.clone().normalize(),an));
    if(wet)look.bq.slerp(onWater(s.h+.6,b.z),ease(5,dt));
    const home=smoothstep(a,1.45,1.95),inv=root.matrixWorld.clone().invert(),rq=root.getWorldQuaternion(Q()).invert();
    sf.board.position.copy(b).applyMatrix4(inv).lerp(V(),home);sf.board.quaternion.copy(rq.multiply(look.bq)).slerp(Q(),home);S.rag=1-smoothstep(a,1.65,2.25)}else S.rag=0;
  sf.apply(dt,root.matrixWorld);look.lastRoot=(look.lastRoot||new THREE.Matrix4()).copy(root.matrixWorld);
}
function shoot(dt){
  const g=sf&&sf.S.rag||0,pl=g?sf.doll.p.pelvis:null,fx=g?lerp(s.x,pl.x,g):s.x,sy=s.y+s.slip.y,sz=s.z+s.slip.z,fz=g?lerp(s.z,pl.z,g):sz;   // follow her body, not the board, in a wipeout
  const pr=(keys.camR?1:0)-(keys.camL?1:0);if(s.on)cam.yaw=wrap(cam.yaw+pr*1.9*dt);
  cam.side+=(lerp(-.5,.28,shark.near)*s.dir-cam.side)*ease(1.6,dt);{const u=(s.z-s.w.z)/s.H;cam.tube+=((s.inTube>0||s.on&&s.mode!=='air'&&u>-.1&&u<1.3&&fold(s.x)>.3?1:0)-cam.tube)*ease(3,dt)};cam.big+=((s.H-4.6)*.45-cam.big)*ease(1.5,dt);cam.air+=((s.mode==='air'?Math.max(0,s.y-surf(s.x,s.z)):0)-cam.air)*ease(4,dt);
  cam.y+=(sy-cam.y)*ease(s.mode==='air'?9:7,dt);
  const yaw=cam.yaw+cam.side*(1-Math.min(1,Math.abs(cam.yaw))),d=cam.dist*(camera.aspect<1?1.15:1)+cam.air*.45+Math.max(-1,cam.big)+clamp((s.v-14)*.09,0,1.4)+shark.near*(camera.aspect<1?5:3)*(1-cam.tube),cp=Math.cos(cam.pitch);
  const off=V(Math.sin(yaw)*cp*d,Math.sin(cam.pitch)*d+.9,Math.cos(yaw)*cp*d);
  // inside a barrel: tuck in behind her and look down the line
  {const t=V(-s.dir*3.7,.75,1.0).multiplyScalar(clamp(s.H/5.5,1,1.45));t.z=Math.min(t.z,s.w.z+s.H*(s.w.giant?.8:.62)-s.z);off.lerp(t,cam.tube)}cam.off.lerp(off,ease(10,dt));
  camera.position.set(fx,cam.y,fz).add(cam.off);
  // stay above the water and keep any crest from coming between her and the camera
  const c=camera.position,ry=cam.y+1.2;let need=surf(c.x,c.z)+.5;
  if(cam.tube<.3)for(let i=2;i<=9;i++){const f=i/10,g=surf(lerp(fx,c.x,f),lerp(fz,c.z,f))+.35;need=Math.max(need,ry+(g-ry)/f)}
  const lift=clamp(need-c.y,0,26);cam.lift=lift>cam.lift?lerp(cam.lift,lift,ease(14,dt)):lerp(cam.lift,lift,ease(4,dt));c.y=Math.max(c.y+cam.lift,surf(c.x,c.z)+.4);
  {const f=clamp((s.v*MPH-30)/20,0,1)*(s.on&&s.mode!=='wipe'?1:0),want=(camera.aspect<1?68:48)+f*20+s.kickV*4;cam.fov=(cam.fov||want)+(want-(cam.fov||want))*ease(5,dt);if(Math.abs(camera.fov-cam.fov)>.02){camera.fov=cam.fov;camera.updateProjectionMatrix()}cam.shake=Math.max(cam.shake,f*.16)}      // speed widens the view
  cam.shake*=Math.exp(-5*dt);if(cam.shake>.01){const k=cam.shake*.13;c.x+=Math.sin(uni.time.value*51)*k;c.y+=Math.sin(uni.time.value*63+1)*k}
  cam.roof=(cam.roof||0)+((s.mode==='roof'||s.lapT>1.3?1:0)-(cam.roof||0))*ease(4,dt);const at=V(fx+s.dir*(lerp(.6,3,cam.tube)-shark.near*(camera.aspect<1?3.6:2.8)*(1-cam.tube)),cam.y+lerp(1.05,.9,cam.tube)-g*.75,fz);
  if(cam.roof>.002){const g2=s.w.giant?1.25:1,mid=V(s.x-s.dir*clamp(s.H*.95,4.2,7.5),s.H*.66*g2,s.w.z+s.H*.47*g2),up=V(0,1,0).applyQuaternion(look.q);if(s.H>9){const y=sy+up.y*2.6,z=sz+up.z*2.6,far=Math.hypot(y-mid.y,z-mid.z),k=Math.max(0,1-5/Math.max(far,.1));mid.y=lerp(mid.y,y,k);mid.z=lerp(mid.z,z,k)}c.lerp(mid,cam.roof);at.lerp(V(s.x+s.dir*1.5,lerp(sy+up.y*.9,mid.y,.30),lerp(sz+up.z*.9,mid.z,.30)),cam.roof);camera.up.set(0,1,up.z*.30*cam.roof*(up.y<0?1:.6)).normalize()}else camera.up.set(0,1,0);
  camera.lookAt(at);
}
function draw(dt){
  uni.time.value+=dt;uni.splash.value.z+=dt;uni.splash.value.y-=dt*1.5;pose(dt);others.draw(dt);birds.update(dt,s);if(s.eaten&&sf&&sf.doll&&sf.S.rag>.3){const q=sf.doll.p.pelvis;shark.prey.lerp(V(q.x,q.y,q.z),ease(14,dt))}shark.draw(dt,s,surf,tiltAt,drop);
  if(shark.on&&s.on&&!s.eaten&&shark.gap<20&&(shark.beat-=dt)<0){shark.beat=lerp(.34,1.15,clamp(shark.gap/20,0,1));snd.play('heart',1-shark.gap/26)}
  {const e=$('shark'),near=shark.on&&s.on&&!s.eaten;e.textContent=near?'Shark '+Math.max(1,Math.round(shark.gap))+' m':'';e.classList.toggle('close',near&&shark.gap<8)}
  if(birds.on&&(birds.cry=(birds.cry||0)-dt)<0){const dx=birds.p.x-s.x,d=Math.hypot(dx,birds.p.z-s.z);birds.cry=1.1+Math.random()*2;if(d<55)snd.play('gull',clamp(1.3-d/50,.2,1),clamp(dx/25*Math.cos(cam.yaw),-.8,.8))}
  {const st=Math.floor(s.on&&look.prone>.8&&s.mode==='ride'&&wish()!==null?S0()/Math.PI:0);if(st!==strokeN&&st)snd.play('stroke',st%2?.35:-.35);strokeN=st}
  snd.update({on:s.on,v:s.v,H:s.H,turn:s.turn,ride:s.on&&(s.mode==='ride'||s.mode==='roof')&&!s.paddle,slide:s.mode==='slide',air:s.mode==='air',barrel:s.inTube>0,under:s.mode==='wipe'&&s.wipe>1.1&&s.wipe<WIPE-.15,combo:s.comboT>0?s.combo:0,
    scrape:s.scrape||0,near:clamp(1.15-Math.abs(s.z-s.w.z)/(s.H*2.6+6),.12,1)});
  placeSea();tube.position.x=s.tubeX;tube.visible=s.on&&s.tubeW===s.w.i&&Math.abs(s.tubeX-s.x)<320;
  {const w=s.w;const u=tube.material.uniforms;u.wv.value.set(w.z,w.h,w.ph,0);u.vary.value=w.vary;u.big.value=w.giant?1:0;u.grow.value=s.grow*s.grow*(3-2*s.grow);boilMat.uniforms.k.value=smoothstep(s.grow,.75,1);
   const reach=w.giant?1.26:.98,b=boilMat.uniforms;boil.visible=tube.visible;boil.position.x=s.tubeX;boil.scale.x=tube.scale.x;b.wv.value.copy(u.wv.value);b.vary.value=w.vary;b.z0.value=w.z;b.reach.value=reach;
   uni.folded.value.set(s.tubeX,TUBE/2*tube.scale.x,w.z,tube.visible?smoothstep(s.grow,.1,.7):0);
   uni.crash.value.set(s.tubeX,LAND*tube.scale.x,w.z+size(w,s.x)*reach,tube.visible?smoothstep(s.grow,.75,1):0)}
  uni.rider.value.set(s.x,s.y,s.z,s.mode==='wipe'?9:Math.max(0,s.y-surf(s.x,s.z)));
  if(tube.visible&&s.grow>.8&&Math.abs(s.tubeX-s.x)<LAND*tube.scale.x+26){const g=s.w.giant,k=s.H/5,n=(g?34:20)*Math.min(1.5,dt*60);                 // the lip detonates: jets, droplets, and rolling mist
    for(let i=0;i<n;i++){const x=clamp(s.x+R(26),s.tubeX-LAND*tube.scale.x,s.tubeX+LAND*tube.scale.x),z=s.w.z+size(s.w,x)*(g?1.26:.98)+(i%2?0:3.6*k),t=i%8;
      if(t===0)drop(x,.5,z+.6+R(.5),R(1.2),1.8+Math.random()*2.6*k,1+Math.random()*2.6,.65+Math.random()*.5*k,1.2);
      else if(t<4)drop(x+R(.2),.4+Math.random()*1.1*k,z+.4+Math.random()*2*k,R(1.6),(2+Math.random()*4.5)*Math.sqrt(k),1.2+Math.random()*3.4,.05+Math.random()*.07,1.1);
      else drop(x,.3,z+R(.6),R(2),1+Math.random()*3,Math.random()<.2?-Math.random()*1.4:Math.random()*3.6,.04+Math.random()*.05,.8)}}
  for(let i=0;i<3;i++){const w=wave(s.w.i+(i>1?1:0)),x=s.x+R(30);drop(x,size(w,x)+.15,w.z-.3,R(.5),.8+Math.random()*1.6,-1.5-Math.random()*2,Math.random()<.5?.4:.05,.9)}
  if(s.on&&s.mode==='ride'&&Math.random()<s.v/16)drop(s.x-Math.cos(s.h)*.85,s.y+.03,s.z-Math.sin(s.h)*.6,s.v*Math.cos(s.h)*.4+R(.8),.7+Math.random()*1.3,R(.9),.045,.6);
  if(s.on&&s.boost>.3&&s.mode==='ride')for(let i=0;i<s.boost*4;i++){const c=Math.cos(s.h),n=Math.sin(s.h),q=Math.random()<.5?-1:1;drop(s.x-c*.6-n*q*.25,s.y+.05,s.z-n*.6+c*q*.25,s.v*c*.25-n*q*(2+Math.random()*2),1.5+Math.random()*3*s.boost,s.v*n*.25+c*q*(2+Math.random()*2),Math.random()<.12?.35:.05,.75)}   // rooster tail
  if(s.on&&look.prone>.8&&wish()!==null&&Math.random()<dt*40){const sd=Math.sin(s.stroke)>0?1:-1,c=Math.cos(s.h),n=Math.sin(s.h);drop(s.x+c*.5-n*sd*.36,s.y+.05,s.z+n*.5+c*sd*.36,-c*1.5+R(.6),1+Math.random()*1.2,-n*1.5+R(.6),.04,.6)}
  moveSpray(dt);drawWake(dt);shoot(dt);
  const at=V(s.x,s.y+.8,s.z);sun.target.position.copy(at);sun.position.copy(at).addScaledVector(uni.sun.value,7).add(V(0,1.2,0));fill.target.position.copy(at);fill.position.copy(camera.position).add(V(0,3,0));
  points.material.uniforms.h.value=renderer.domElement.height/(2*Math.tan(camera.fov*Math.PI/360));
  $('score').textContent=s.score;$('time').textContent=Math.ceil(Math.max(0,s.t));
  $('combo').textContent=s.on?Math.round((s.mode==='air'?Math.abs(s.vx):s.v)*MPH)+' mph'+(s.boost>.02?', boost '+Math.round(s.boost*100)+'%':'')+'\nWave '+feet(s.H)+' ft, next '+feet(size(wave(s.w.i+1),s.x))+' ft'+(s.combo>1&&s.comboT>0?'\nCombo x'+Math.min(s.combo,8):''):'';
  $('bal').style.display=s.mode==='slide'?'block':'none';$('dot').style.left=(50+s.bal*50)+'%';
  if(msgT>0){msgT-=dt;if(msgT<=0)$('msg').textContent=''}
}
function tick(dt){for(let left=dt;left>1e-6;left-=1/60)if(s.on)step(Math.min(left,1/60));
  if(!s.on){s.x+=6*dt;s.w=wave(0);s.H=size(s.w,s.x);s.y=surf(s.x,s.z)+.04}draw(dt)}
$('go').onclick=()=>{reset();others.reset();birds.reset();shark.reset();say('',0);trail.length=0;s.on=true;snd.start();snd.begin();snd.play('go');$('menu').style.display='none';$('pad').className='on';$('go').blur();letGo()};
const crew={},pick={who:'her',board:'short',sky:'sunset'};try{Object.assign(pick,JSON.parse(localStorage.lipPick||'{}'))}catch(e){}
function marks(){for(const b of document.querySelectorAll('[data-pick]')){const[k,v]=b.dataset.pick.split(':');b.setAttribute('aria-pressed',pick[k]===v)}}
async function choose(k,v){if(k)pick[k]=v;marks();setSky(pick.sky==='galaxy'?'galaxy':'sunset');try{localStorage.lipPick=JSON.stringify(pick)}catch(e){}
  const who=pick.who==='him'?'him':'her',go=$('go');if(!crew[who]){go.disabled=true;const was=go.textContent;go.textContent='Loading…';crew[who]=loadSurfer({},who);crew[who].was=was}
  try{const o=await crew[who];if(who!==(pick.who==='him'?'him':'her'))return;if(sf&&sf!==o)pivot.remove(sf.root);sf=o;look.lastRoot=null;pivot.add(o.root);o.long=pick.board==='long';o.useBoard(pick.board);go.disabled=false;if(go.textContent==='Loading…')go.textContent=s.top>0?'Again':'Paddle out'}
  catch(e){delete crew[who];console.error(e);if(who==='him'&&sf){pick.who='her';marks();go.disabled=false;go.textContent='Paddle out'}else go.textContent='The surfer failed to load'}}
for(const b of document.querySelectorAll('[data-pick]'))b.onclick=()=>choose(...b.dataset.pick.split(':'));
choose().then(()=>others.load().catch(e=>console.error(e)));
let last=performance.now(),slow=0;
renderer.setAnimationLoop(now=>{const dt=Math.min(.05,(now-last)/1000);
  if(!lip.hold){slow=lerp(slow,now-last,.03);if(slow>30&&renderer.getPixelRatio()>.8&&now>4000){renderer.setPixelRatio(renderer.getPixelRatio()*.8);slow=16}   // keep it smooth on slower machines
    tick(dt);renderer.render(scene,camera)}last=now});
const lip=window.lip={get s(){return s},cam,keys,press,tick,hold:false,render:()=>renderer.render(scene,camera),camera,others,birds,shark,snd,wave,surf,fold,roofAt,section,touching,look,choose,get surfer(){return sf},ready:()=>!!sf};
