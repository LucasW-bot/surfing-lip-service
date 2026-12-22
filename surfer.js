// Loads the Blender model and poses its skeleton every frame (feet stay on the board via two-bone IK).
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import MODEL from './model.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const basis=(x,y,z)=>new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
// orientation whose y runs along dir, with z as close to pole as possible
function aim(dir,pole){const y=dir.clone().normalize(),x=y.clone().cross(pole).normalize(),z=x.clone().cross(y);return basis(x,y,z)}
const PAINT=`
vec3 r=vRest;float ax=abs(r.x);
#ifdef EYES
  float er=length(vec2(ax-.0285,r.y-1.6555)),an=atan(r.y-1.6555,ax-.0285);
  vec3 iris=mix(vec3(.10,.23,.17),vec3(.035,.10,.08),smoothstep(.002,.0072,er))*(.8+.3*sin(an*23.)*sin(an*9.+1.));
  vec3 ec=mix(iris,vec3(.012,.02,.018),smoothstep(.0062,.0074,er));ec=mix(ec,vec3(.50,.45,.41),smoothstep(.0072,.0080,er));
  ec=mix(vec3(.003),ec,smoothstep(.0031,.0037,er));ec*=mix(1.,.45,smoothstep(1.657,1.6625,r.y));                 // shade under the lid
  float lid=1.6632-.0155*blink;ec=mix(ec,cSkin*.9,smoothstep(lid-.0004,lid+.0004,r.y));ec=mix(ec,vec3(.03,.015,.01),(1.-smoothstep(.0005,.0011,abs(r.y-lid)))*step(.05,blink));
  diffuseColor.rgb=ec;
#elif defined(SUIT)
  float along=dot(vec2(ax,r.y)-vec2(.165,1.425),vec2(.633,-.774));
  bool arm=ax>.185&&along>.02;
  vec3 suit=vec3(.010,.016,.026),teal=cA,coral=cB;
  float e=.0012;
  float side=ax-mix(mix(.125,.080,smoothstep(.72,1.1,r.y)),.150,smoothstep(1.1,1.36,r.y));
  if(!arm)suit=mix(suit,teal,smoothstep(-e,e,side));
  float seam=abs(side);if(!arm)suit*=mix(.35,1.,smoothstep(.001,.003,seam));
  if(!arm)suit=mix(suit,coral,1.-smoothstep(.007-e,.007+e,abs(r.y-1.345-.25*ax)));
  if(arm){suit=mix(suit,coral,1.-smoothstep(.010-e,.010+e,abs(along-.445)));suit=mix(suit,teal,smoothstep(.12-e,.12+e,along)*(1.-smoothstep(.30-e,.30+e,along))*step(0.,r.z+.03));}
  if(!arm)suit=mix(suit,coral,1.-smoothstep(.006-e,.006+e,abs(r.y-.722)));
  float on=arm?1.-smoothstep(.465-e,.465+e,along):smoothstep(.708-e,.708+e,r.y)*(1.-smoothstep(1.492-e,1.492+e,r.y-r.z*.25));
  diffuseColor.rgb=mix(cSkin,suit,on);suitMask=on;
#else
  diffuseColor.rgb*=cSkin/vec3(.47,.215,.12);
  float hl=(r.z-.044)*.75-(r.y-1.7045)*.95,st=sin(r.x*900.+sin(r.y*160.)*1.5)*.5+.5;                        // soft hairline under the hair
  diffuseColor.rgb=mix(diffuseColor.rgb,cHair*.8,(1.-smoothstep(-.002,.013,hl+st*.006))*step(1.64,r.y));
  float b=abs(r.y-(1.6815-.10*abs(ax-.034)-1.6*pow(ax-.032,2.)*3.));
  float brow=(1.-smoothstep(.0018,.0034,b+.06*max(0.,ax-.036)))*smoothstep(.012,.017,ax)*(1.-smoothstep(.049,.053,ax))*step(.04,r.z);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.07,.028),brow*.6);
  float lash=(1.-smoothstep(.0008,.0022,abs(length(vec2((ax-.029)*.44,r.y-1.6565))-.0066)))*step(1.6575,r.y)*step(.06,r.z);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.015,.01),lash*.65);
#endif`;
const blink={value:0};
function paint(m,kind,C){const suit=kind==='SUIT';m.onBeforeCompile=s=>{s.uniforms.blink=blink;Object.assign(s.uniforms,C);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>','#include <begin_vertex>\nvRest=position;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vRest;uniform float blink;uniform vec3 cA,cB,cSkin,cHair;float suitMask=0.;').replace('#include <color_fragment>','#include <color_fragment>\n{'+'\n#define '+kind+'\n'+PAINT+'\n}')
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor='+(kind==='EYES'?'.12':'mix(.5,.36,suitMask)')+';')};m.customProgramCacheKey=()=>kind}

export async function loadSurfer(tint={}){
  const col=(a,d)=>({value:new THREE.Vector3(...(a||d))}),C={cA:col(tint.suit?.[0],[0,.17,.19]),cB:col(tint.suit?.[1],[.80,.11,.04]),cSkin:col(tint.skin,[.47,.215,.12]),cHair:col(tint.hair,[.36,.17,.055])};
  const g=await new Promise((ok,no)=>new GLTFLoader().parse(Uint8Array.from(atob(MODEL),c=>c.charCodeAt(0)).buffer,'',ok,no));
  const root=new THREE.Group(),rig=g.scene.getObjectByName('Rig'),board=g.scene.getObjectByName('Board');
  root.add(rig,board);root.updateMatrixWorld(true);
  root.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.castShadow=o.receiveShadow=true;const m=o.material;m.envMapIntensity=1;
    if(o.name==='Body')paint(m,'SUIT',C);if(o.name==='Head')paint(m,'FACE',C);if(o.name==='Eyes')paint(m,'EYES',C);if(o.name==='Hair'){m.roughness=.45;m.color.setRGB(...C.cHair.value.toArray())}}});
  const bone={},rest={},restQ={},kids={};
  rig.traverse(o=>{if(o.isBone){bone[o.name]=o;rest[o.name]=o.getWorldPosition(V());restQ[o.name]=o.getWorldQuaternion(new THREE.Quaternion())}});
  const order=[];rig.traverse(o=>o.isBone&&order.push(o.name));
  const Z=V(0,0,1),len=(a,b)=>rest[a].distanceTo(rest[b]);
  const limb={};
  for(const n of 'LR')for(const[a,b,c,pole]of[['arm','fore','hand',V(0,0,-1)],['thigh','shin','foot',V(0,0,1)]]){
    const A=a+n,B=b+n,C=c+n;limb[A]={B,C,l1:len(A,B),l2:len(B,C),qa:aim(rest[B].clone().sub(rest[A]),pole).invert(),qb:aim(rest[C].clone().sub(rest[B]),pole).invert()}}
  const handRest={L:aim(rest.gripL.clone().sub(rest.handL),Z).invert(),R:aim(rest.gripR.clone().sub(rest.handR),Z).invert()};
  const world={},wpos={};                                   // desired pose, in board space
  const setBone=n=>{const p=bone[n].parent;const pq=p.isBone?world[p.name]:null;bone[n].quaternion.copy(pq?pq.clone().invert().multiply(world[n]):world[n])};
  function trunk(n,parent,q){world[n]=q.clone().multiply(restQ[n]);wpos[n]=parent?rest[n].clone().sub(rest[parent]).applyQuaternion(wpos[parent].q).add(wpos[parent]):wpos[n];wpos[n].q=q}
  function reach(A,target,pole,maxStretch=.995){
    const L=limb[A],a=wpos[A],d=target.clone().sub(a),D=Math.min(d.length(),(L.l1+L.l2)*maxStretch);d.normalize();
    const po=pole.clone().addScaledVector(d,-pole.dot(d)).normalize();
    const c=(L.l1*L.l1+D*D-L.l2*L.l2)/(2*L.l1*D),k=Math.sqrt(Math.max(0,1-c*c));
    const j=a.clone().addScaledVector(d,L.l1*c).addScaledVector(po,L.l1*k),e=a.clone().addScaledVector(d,D);
    world[A]=aim(j.clone().sub(a),po).multiply(L.qa).multiply(restQ[A]);world[L.B]=aim(e.clone().sub(j),po).multiply(L.qb).multiply(restQ[L.B]);wpos[L.C]=e;return e}
  const S={grip:0,rag:0,prone:0,stroke:0,crouch:.4,lean:0,twist:.6,tilt:0,pitch:0,lift:0,footL:V(.40,0,0),footR:V(-.42,0,0),handL:V(.6,1.1,.2),handR:V(-.6,1.1,0),look:V(5,1.4,1),up:V(0,1,0)};
  const hair=[1,2,3].map(()=>({p:null,v:V()}));
  // ---- ragdoll: joints as points, bones as sticks, thrown around by gravity and water ----
  const PT=['pelvis','thighL','thighR','neck','armL','armR','headEnd','foreL','foreR','handL','handR','shinL','shinR','footL','footR'];
  rest.headEnd=V(0,1.76,0);
  const sticks=[],stick=(a,b,k=1,lo=1,hi=1)=>{const d=len(a,b);sticks.push([a,b,d*lo,d*hi,k])};
  for(const[a,b]of[['pelvis','thighL'],['pelvis','thighR'],['thighL','thighR'],['neck','armL'],['neck','armR'],['armL','armR'],['neck','headEnd'],['armL','foreL'],['armR','foreR'],['foreL','handL'],['foreR','handR'],['thighL','shinL'],['thighR','shinR'],['shinL','footL'],['shinR','footR']])stick(a,b);
  stick('pelvis','neck',1,.86,1);for(const[a,b]of[['thighL','armL'],['thighR','armR'],['thighL','armR'],['thighR','armL']])stick(a,b,.6,.78,1.05);
  stick('headEnd','armL',.6,.82,1.12);stick('headEnd','armR',.6,.82,1.12);stick('headEnd','pelvis',.6,.72,1.03);
  for(const n of 'LR'){stick('thigh'+n,'foot'+n,.8,.42,.985);stick('arm'+n,'hand'+n,.8,.42,.97);stick('shin'+n,'neck',.5,.42,1.5)}
  sticks.push(['shinL','shinR',.17,.8,.7],['footL','footR',.16,1.1,.7],['handL','headEnd',.13,9,.6],['handR','headEnd',.13,9,.6],['foreL','pelvis',.2,9,.5],['foreR','pelvis',.2,9,.5]);
  let doll=null;
  function fall(rootWorld,vel,spin){doll={p:{},v:{},wet:{}};const m=rootWorld,at=n=>{
      if(n==='headEnd')return rest.headEnd.clone().sub(rest.head).applyQuaternion(wpos.head.q).add(wpos.head);
      if(n==='neck'||n==='pelvis'||/^(arm|thigh|foot|hand)/.test(n))return wpos[n].clone();return bone[n].getWorldPosition(V()).applyMatrix4(m.clone().invert())};
    for(const n of PT)doll.p[n]=at(n).applyMatrix4(m);const c=doll.p.pelvis.clone();
    for(const n of PT)doll.v[n]=vel.clone().add(spin.clone().cross(doll.p[n].clone().sub(c))).add(V(Math.random()-.5,Math.random()-.5,Math.random()-.5))}
  // env: surface(x,z), flow(point) -> water velocity, brace 0..1, onSplash(point, speed)
  function tumble(dt,env){if(!doll)return;const n=4,h=dt/n,{p,v}=doll;if(!(h>0))return;
    for(let k=0;k<n;k++){const old={},F=p.armL.clone().sub(p.armR).cross(p.neck.clone().sub(p.pelvis)).normalize();              // the way her chest faces
      const face=p.neck.clone().addScaledVector(F,.24).add(p.headEnd).multiplyScalar(.5).addScaledVector(F,.08),belly=p.pelvis.clone().lerp(p.neck,.45).addScaledVector(F,.30);
      for(const q of PT){const a=p[q],u=v[q],top=env.surface(a.x,a.z),deep=top-a.y;old[q]=a.clone();
        if(deep>0){const fl=env.flow(a),drag=1-Math.exp(-h*(q[0]==='h'||q[0]==='f'?3.6:4.6));u.lerp(fl,drag);u.y+=(Math.min(1,deep*3.5)*(q==='neck'||q==='headEnd'?30:q==='pelvis'?25:15)-8)*h;if(deep>.8)u.y+=(deep-.8)*60*h;if(!doll.wet[q]&&u.length()>2.2)env.onSplash(a,u.length(),q);doll.wet[q]=true}
        else{u.y-=9.8*h;doll.wet[q]=deep>-.12&&doll.wet[q]}
        // instinct: hands to the face, knees up, and joints that only bend the right way
        if(q.startsWith('hand'))u.addScaledVector(face.clone().sub(a),env.brace*70*h);if(q.startsWith('shin'))u.addScaledVector(belly.clone().sub(a),env.brace*45*h).addScaledVector(F,9*h);
        if(q.startsWith('fore'))u.addScaledVector(F,-7*h);if(q.startsWith('foot'))u.addScaledVector(F,-6*h);
        u.clampLength(0,19);a.addScaledVector(u,h)}
      for(let i=0;i<7;i++)for(const[a,b,lo,hi,st]of sticks){const d=p[b].clone().sub(p[a]),l=d.length()||1e-4,w=l<lo?lo:l>hi?hi:l;if(w!==l){d.multiplyScalar((l-w)/l*.5*st);p[a].add(d);p[b].sub(d)}}
      for(const q of PT)v[q].copy(p[q]).sub(old[q]).divideScalar(h)}}
  function dollPose(k,rootWorld){const inv=rootWorld.clone().invert(),p={};for(const n of PT)p[n]=doll.p[n].clone().applyMatrix4(inv);
    const frame=(l,r2,lo,hi)=>{const y=hi.clone().sub(lo).normalize(),x=l.clone().sub(r2);x.addScaledVector(y,-x.dot(y)).normalize();return basis(x,y,x.clone().cross(y))};
    const qp=frame(p.thighL,p.thighR,p.pelvis,p.neck),qc=frame(p.armL,p.armR,p.pelvis,p.neck),Fp=V(0,0,1).applyQuaternion(qp),Fc=V(0,0,1).applyQuaternion(qc),Up=V(0,1,0).applyQuaternion(qp);
    const set=(n,q)=>world[n].slerp(q.multiply(restQ[n]),k);
    set('pelvis',qp.clone());set('spine',qp.clone().slerp(qc,.5));set('chest',qc.clone());
    const hd=aim(p.headEnd.clone().sub(p.neck),Fc);set('neck',qc.clone().slerp(hd,.5));set('head',hd.clone());
    for(const n of 'LR'){const A=limb['arm'+n],T=limb['thigh'+n],safe=(d,pole,alt)=>Math.abs(d.clone().normalize().dot(pole))>.96?alt:pole;let d,e;
      const el=Fc.clone().negate(),bend=(a,b,c,def)=>{const x=b.clone().sub(a.clone().add(c).multiplyScalar(.5));return x.length()>.05?x.normalize():def};
      const pa=bend(p['arm'+n],p['fore'+n],p['hand'+n],el),pt=bend(p['thigh'+n],p['shin'+n],p['foot'+n],Fp);
      d=p['fore'+n].clone().sub(p['arm'+n]);e=p['hand'+n].clone().sub(p['fore'+n]);
      const qa=aim(d,safe(d,pa,Up)).multiply(A.qa),qf=aim(e,safe(e,pa,Up)).multiply(A.qb);set('arm'+n,qa.clone());set('fore'+n,qf.clone());set('hand'+n,qf.clone());set('grip'+n,qf.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Z,n==='L'?-.5:.5)));
      d=p['shin'+n].clone().sub(p['thigh'+n]);e=p['foot'+n].clone().sub(p['shin'+n]);
      const qt=aim(d,safe(d,pt,Up)).multiply(T.qa),qs=aim(e,safe(e,pt,Up)).multiply(T.qb);set('thigh'+n,qt.clone());set('shin'+n,qs.clone());set('foot'+n,qs.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(1,0,0),.5)))}
    wpos.pelvis.lerp(p.pelvis,k);wpos.head.lerp(p.neck.clone().lerp(p.headEnd,.3),k);wpos.head.q=wpos.head.q.clone().slerp(hd,k)}
  let next=2;
  function apply(dt,rootWorld){
    next-=dt;if(next<-.16)next=1.8+Math.random()*3.5;blink.value=Math.max(S.shut||0,next<0?Math.sin(Math.PI*-next/.16):0);
    const up=S.up.clone().normalize(),c=S.crouch;
    // hips sink and push back as she crouches, chest folds forward to stay balanced
    const mid=S.footL.clone().add(S.footR).multiplyScalar(.5);
    const pel=mid.addScaledVector(up,.93-.47*c+.0).add(V(.02,0,-.02-.17*c+S.lean*.1)).lerp(V(-.14,.17,0),S.prone);
    // prone: head toward the nose, chest down but arched up
    const P=S.prone,flat=a=>basis(V(0,0,-1),V(Math.cos(a),Math.sin(a),0),V(Math.sin(a),-Math.cos(a),0));
    const turn=(yaw,fold,side,arch=0)=>new THREE.Quaternion().setFromUnitVectors(V(0,1,0),up).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(fold,yaw,side,'YXZ'))).slerp(flat(arch),P);
    const f=.10+.62*c+S.pitch;
    const body=()=>{wpos.pelvis=pel;trunk('pelvis',null,turn(S.twist*.4,f*.55,S.tilt*.4,.03));
    trunk('spine','pelvis',turn(S.twist*.65,f*.85,S.tilt*.7,.2));trunk('chest','spine',turn(S.twist,f*.95,S.tilt,.42));trunk('neck','chest',turn(S.twist*1.1,f*.45,S.tilt*.5,.75))};body();
    // a grab only looks right if the hand really gets there: bring the body down to the board until the arm reaches
    const rail=V(-.03,.125,.315);
    if(S.grip>.01)for(let i=0;i<3;i++){const sh=rest.armR.clone().sub(rest.chest).applyQuaternion(wpos.chest.q).add(wpos.chest),d=rail.clone().sub(sh),gap=d.length()-.49;if(gap>0){pel.addScaledVector(d.normalize(),gap*S.grip);pel.y=Math.max(pel.y,.30);body()}}
    // head looks where she is going, within a comfortable range
    const neckQ=wpos.neck.q,ld=S.look.clone().sub(wpos.neck).normalize().applyQuaternion(neckQ.clone().invert());
    const yaw=THREE.MathUtils.clamp(Math.atan2(ld.x,ld.z),-1.15,1.15),pit=THREE.MathUtils.clamp(-Math.asin(ld.y),-.5-.4*P,.5);
    trunk('head','neck',neckQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pit,yaw,0,'YXZ'))));
    for(const n of 'LR'){const s=n==='L'?1:-1,foot=n==='L'?S.footL:S.footR;
      wpos['arm'+n]=rest['arm'+n].clone().sub(rest.chest).applyQuaternion(wpos.chest.q).add(wpos.chest);
      wpos['thigh'+n]=rest['thigh'+n].clone().sub(rest.pelvis).applyQuaternion(wpos.pelvis.q).add(wpos.pelvis);
      const toe=V(s*.35+.12,0,1).normalize(),fu=V(0,1,0);
      const ankle=foot.clone().add(V(0,.085,-.02)).lerp(V(-1.0,.13+.05*Math.sin(S.stroke*2+s*1.5),-s*.09),P);
      reach('thigh'+n,ankle,toe.clone().add(V(s*(-.25+.35*c),.25,0)).lerp(V(0,-1,0),P));
      const footQ=basis(fu.clone().cross(toe),fu,toe).slerp(basis(V(0,0,-1),V(0,-1,0),V(-1,0,0)),P);world['foot'+n]=footQ.multiply(restQ['foot'+n]);
      const ph=S.stroke+(s>0?0:Math.PI),hand=(n==='L'?S.handL:S.handR).clone().lerp(V(.50+.42*Math.cos(ph),.10+.30*Math.sin(ph),-s*(.33+.05*Math.cos(ph))),P),elbow=V(s*.35,-.75,-.55).applyQuaternion(wpos.chest.q);
      if(n==='R'&&S.grip>0){hand.lerp(rail,S.grip);elbow.lerp(V(-.75,.25,.6),S.grip)}
      reach('arm'+n,hand,elbow,.985);
      world['hand'+n]=world['fore'+n].clone().multiply(restQ['fore'+n].clone().invert());
      if(n==='R'&&S.grip>0)world.handR.slerp(aim(V(.04,-.95,-.22),V(1,0,0)).multiply(handRest.R),S.grip);              // palm on the rail
      const curl=n==='R'?.35+1.25*S.grip:.35;world['grip'+n]=world['hand'+n].clone().multiply(new THREE.Quaternion().setFromAxisAngle(Z,-s*curl)).multiply(restQ['grip'+n]);
      world['hand'+n].multiply(restQ['hand'+n]);
    }
    if(S.rag>0&&doll)dollPose(S.rag,rootWorld);
    // ponytail: three points dragged through the air
    let base=rest.hair1.clone().sub(rest.head).applyQuaternion(wpos.head.q).add(wpos.head).applyMatrix4(rootWorld),parentQ=wpos.head.q;
    const rq=new THREE.Quaternion().setFromRotationMatrix(rootWorld),inv=rq.clone().invert(),names=['hair1','hair2','hair3'],L=[.105,.13,.16];
    const back=V(0,-.35,-1).applyQuaternion(wpos.head.q).applyQuaternion(rq);
    names.forEach((n,i)=>{const h=hair[i];if(!h.p||h.p.distanceTo(base)>3){h.p=base.clone().addScaledVector(back,L[i]);h.v.set(0,0,0)}
      const old=h.p.clone();h.v.multiplyScalar(Math.exp(-5*dt));h.v.y-=7*dt;h.v.addScaledVector(back,(i===0?16:4)*dt);h.p.addScaledVector(h.v,dt);
      const d=h.p.clone().sub(base).normalize();h.p.copy(base).addScaledVector(d,L[i]);if(dt>0)h.v.lerp(h.p.clone().sub(old).divideScalar(dt).clampLength(0,14),.6);
      const ld=d.clone().applyQuaternion(inv),rd=(i<2?rest[names[i+1]]:V(0,1.31,-.17)).clone().sub(rest[n]).normalize().applyQuaternion(parentQ);
      const q=new THREE.Quaternion().setFromUnitVectors(rd,ld).multiply(parentQ);world[n]=q.clone().multiply(restQ[n]);parentQ=q;base=h.p});
    bone.pelvis.position.copy(wpos.pelvis);for(const n of order)setBone(n);
  }
  return{root,rig,board,S,apply,wpos,fall,tumble,get doll(){return doll},bone}}
