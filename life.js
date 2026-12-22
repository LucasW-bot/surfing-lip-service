// Company in the water and the sky: other surfers to dodge, and gulls passing by.
import * as THREE from 'three';
import {loadSurfer} from './surfer.js';
import {wave,size,height,slope,chop,uni,FACE} from './water.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),{clamp,lerp}=THREE.MathUtils;

const LOOKS=[{suit:[[.35,.03,.05],[.75,.55,.12]],hair:[.03,.018,.012],skin:[.23,.10,.055]},{suit:[[.10,.12,.32],[.55,.75,.75]],hair:[.20,.075,.025],skin:[.60,.33,.22]}];
export class Others{
  constructor(scene){this.list=LOOKS.map((l,i)=>({look:l,group:new THREE.Group(),on:false,wait:4+i*9,seed:i*3.7}));for(const o of this.list){o.group.visible=false;scene.add(o.group)}}
  async load(){for(const o of this.list){o.sf=await loadSurfer(o.look);o.group.add(o.sf.root)}}
  reset(){this.list.forEach((o,i)=>{o.on=false;o.wait=4+i*9;o.group.visible=false})}
  // returns 'hit', 'jump' or 'close' when something happens with the player
  step(dt,s,inTube,clearZ){let event=null;
    for(const o of this.list){if(!o.sf)continue;
      if(!o.on){o.wait-=dt;const w=s.w;
        const taken=this.list.some(q=>q!==o&&q.on&&q.w===w&&Math.abs(q.x-s.x-s.dir*85)<25);
        if(o.wait<=0&&w.h>2.4&&s.z>w.z-1&&!taken){Object.assign(o,{on:true,w,x:s.x+s.dir*85,dir:Math.random()<.55?s.dir:-s.dir,v:5+Math.random()*3,u:.3+Math.random()*.3,t:0,down:0,told:false,best:9,over:false});o.group.visible=true}
        continue}
      o.t+=dt;const H=size(o.w,o.x),W=FACE*H;
      if(o.down>0){o.down-=dt;o.v*=Math.exp(-1.5*dt);if(o.down<=0){o.on=false;o.wait=8+Math.random()*8;o.group.visible=false;continue}}
      const pu=o.u;o.u=clamp(.42+.24*Math.sin(o.t*.9+o.seed)+.06*Math.sin(o.t*2.3),.1,.8);
      o.x+=o.dir*o.v*dt;o.z=o.w.z+W*(1-o.u);if(o.w===s.w)o.z=clearZ(o.x,o.z);o.y=height(o.w,o.x,o.z)+chop(o.x,o.z,uni.time.value)+.04;
      o.climb=lerp(o.climb||0,(o.u-pu)*W/Math.max(dt,.001),.15);
      const gap=(o.x-s.x)*s.dir;
      if(gap<-45||gap>170||Math.abs(o.w.i-s.w.i)>1){o.on=false;o.wait=5+Math.random()*9;o.group.visible=false;continue}
      if(o.down>0||s.w!==o.w)continue;
      const dx=Math.abs(o.x-s.x),dz=Math.abs(o.z-s.z),dy=s.y-o.y;
      if(!o.told&&gap>0&&gap<42){o.told=true;if(!inTube)event=event||'warn'}
      if(dx<.95&&dz<.75&&Math.abs(dy)<1.35&&s.safe<=0&&(s.mode==='ride'||s.mode==='air')){o.down=2.4;event='hit'}
      else if(dx<1.6&&dz<2.6&&dy>=1.35&&s.mode==='air')o.over=true;
      else if(s.mode==='ride'&&!s.paddle)o.best=Math.min(o.best,Math.hypot(dx,dz));
      if(gap<-3&&!o.done){o.done=true;if(o.over)event='jump';else if(o.best<2.4)event='close'}
      if(gap>3)o.done=false;
    }return event}
  draw(dt){const T=uni.time.value;
    for(const o of this.list)if(o.on){const S=o.sf.S,a=slope(o.w,o.x,o.z),h=Math.atan2(-o.climb,o.dir*o.v),g=o.group,c=clamp(Math.cos(o.t*.9+o.seed),-1,1),fall=o.down>0?clamp((2.4-o.down)*4,0,1):0;
      const n=V(0,Math.cos(a),Math.sin(a)),f=V(Math.cos(h),-Math.sin(a)*Math.sin(h),Math.cos(a)*Math.sin(h));
      g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f,n,f.clone().cross(n)));
      if(fall)g.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(V(1,0,0),fall*1.5));
      g.position.set(o.x,o.y-fall*(.3+.4*(2.4-o.down)),o.z);g.updateMatrixWorld(true);
      S.up.set(0,1,0).lerp(V(0,1,0).applyQuaternion(g.quaternion.clone().invert()),.5*(1-fall));S.crouch=.5+.12*Math.sin(T*1.7+o.seed)+fall*.4;S.twist=.7;S.tilt=.06*c;
      S.footL.set(.4,.057,0);S.footR.set(-.45,.052,0);S.look.set(4,1.2,1);const ch=o.sf.wpos.chest||V(0,1.1,0);
      S.handL.set(.46,-.1+.1*Math.sin(T*2.2+o.seed),.26).add(ch);S.handR.set(-.46,.02+.1*Math.sin(T*1.9+o.seed+1),-.02).add(ch);
      if(fall){S.handL.lerp(V(.2,.35,.35).add(ch),fall);S.handR.lerp(V(-.2,.35,.35).add(ch),fall)}
      o.sf.apply(dt,o.sf.root.matrixWorld)}}
}

function gull(){                                            // one mesh: wings bend in the shader by distance from the body
  const pos=[],col=[],idx=[],add=(x,y,z,c)=>(pos.push(x,y,z),col.push(...c),pos.length/3-1),W=[.62,.60,.58],D=[.07,.065,.075];
  for(const s of[-1,1]){const st=[[0,-.10,.13],[.18,-.15,.10],[.36,-.15,.06],[.54,-.06,.07],[.70,.06,.10],[.80,.155,.165]];let last=null;
    for(const[x,le,te]of st){const c=x>.62?D:W,a=add(s*x,.02,le,c),b=add(s*x,.02,te,c);if(last)s>0?idx.push(last[0],last[1],a,a,last[1],b):idx.push(last[0],a,last[1],a,b,last[1]);last=[a,b]}}
  const rings=[[-.30,.004,0],[-.24,.022,.006],[-.17,.042,.01],[-.05,.062,0],[.08,.055,0],[.18,.03,.006],[.25,.012,.01]],K=8;let prev=null;
  rings.forEach(([z,r,y],i)=>{const ring=[];for(let k=0;k<K;k++){const a=k/K*6.283;ring.push(add(Math.cos(a)*r,y+Math.sin(a)*r,z,i<2?[.75,.38,.06]:W))}
    if(prev)for(let k=0;k<K;k++){const n=(k+1)%K;idx.push(prev[k],ring[k],prev[n],prev[n],ring[k],ring[n])}prev=ring});
  const a=add(-.02,.01,.2,W),b=add(.02,.01,.2,W),c=add(-.08,.01,.36,W),d=add(.08,.01,.36,W);idx.push(a,c,b,b,c,d);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);return g}
export class Birds{
  constructor(scene){this.wait=5;this.on=false;const g=gull(),N=this.N=7;this.ph=new THREE.InstancedBufferAttribute(new Float32Array(N*2),2);g.setAttribute('beat',this.ph);
    this.mesh=new THREE.InstancedMesh(g,new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{sun:uni.sun,night:uni.night},
      vertexShader:`attribute vec3 color;attribute vec2 beat;varying vec3 c,w;void main(){float a=abs(position.x)/.8,f=sin(beat.x)*beat.y,g=sin(beat.x-1.1)*beat.y;
        vec3 p=position;p.y+=a*(f*.42+.10)+a*a*(g*.30-.10);p.x*=1.-.12*a*abs(f);p.y-=f*.05;c=color;vec4 q=modelMatrix*instanceMatrix*vec4(p*1.35,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,
      fragmentShader:`uniform vec3 sun;uniform float night;varying vec3 c,w;void main(){vec3 n=normalize(cross(dFdx(w),dFdy(w)));if(dot(n,cameraPosition-w)<0.)n=-n;
        gl_FragColor=vec4(c*(vec3(.42,.36,.48)+vec3(1.5,.75,.38)*max(dot(n,sun),0.)+vec3(.3,.2,.22)*max(n.y,0.)+vec3(.5,.26,.12)*max(-dot(n,sun),0.)*.6)*mix(vec3(1.),vec3(.35,.5,1.),night),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}),N);this.mesh.frustumCulled=false;this.mesh.visible=false;scene.add(this.mesh)}
  reset(){this.on=false;this.wait=5;this.mesh.visible=false}
  update(dt,s){
    if(!this.on){this.wait-=dt;if(this.wait>0)return;
      const d=Math.random()<.65?-s.dir:s.dir,n=3+Math.floor(Math.random()*(this.N-2));                       // mostly toward her, sometimes alongside
      this.on=true;this.t=0;this.v=V(d*(d===s.dir?17:7),0,(Math.random()-.5)*2);this.p=V(s.x-d*(d===s.dir?45:-0)+(d===s.dir?0:s.dir*75),s.H+3.5+Math.random()*4,s.z-7-Math.random()*9);
      this.birds=Array.from({length:n},(_,i)=>({row:Math.ceil(i/2),side:i%2?1:-1,ph:Math.random()*6,rate:7.5+Math.random()*2,j:Math.random()*6}));this.mesh.count=n;this.mesh.visible=true}
    this.t+=dt;this.p.addScaledVector(this.v,dt);const dir=this.v.clone().normalize(),yaw=Math.atan2(-dir.x,-dir.z),m=new THREE.Matrix4(),e=new THREE.Euler(),q=new THREE.Quaternion();
    this.birds.forEach((b,i)=>{const T=this.t,flap=clamp(.55+Math.sin(T*.7+b.j)*1.1,.12,1);b.ph+=b.rate*(.35+.65*flap)*dt;
      const back=b.row*1.5,out=b.row*1.25*b.side,x=this.p.x-dir.x*back-dir.z*out+Math.sin(T*.8+b.j)*.35,z=this.p.z-dir.z*back+dir.x*out+Math.cos(T*.6+b.j)*.35,y=this.p.y+Math.sin(T*.9+b.j*2)*.35+Math.sin(T*.35)*.6;
      e.set(Math.cos(T*.9+b.j*2)*.08,yaw,Math.sin(T*.6+b.j)*.22,'YXZ');m.compose(V(x,y,z),q.setFromEuler(e),V(1,1,1));this.mesh.setMatrixAt(i,m);this.ph.setXY(i,b.ph,flap)});
    this.mesh.instanceMatrix.needsUpdate=this.ph.needsUpdate=true;
    if(this.t>4&&Math.abs(this.p.x-s.x)>75||this.t>24){this.on=false;this.mesh.visible=false;this.wait=9+Math.random()*14}}
}
