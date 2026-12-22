// The shark. It follows the exact line the player took, so it is always on their tail.
import * as THREE from 'three';
import {uni} from './water.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),{clamp,lerp,smoothstep}=THREE.MathUtils;

// nose toward +x, 5 long. part: 0 body, 1 lower jaw, 2 fins, 3 teeth, 4 lower teeth
function build(){const pos=[],part=[],idx=[],add=(x,y,z,p)=>(pos.push(x,y,z),part.push(p),part.length-1);
  const track=a=>x=>{let i=0;while(i<a.length-2&&x>a[i+1][0])i++;const p=a[Math.max(0,i-1)],q=a[i],r=a[i+1],s=a[Math.min(a.length-1,i+2)],t=clamp((x-q[0])/(r[0]-q[0]),0,1),h=k=>{const m0=(r[k]-p[k])/(r[0]-p[0]||1)*(r[0]-q[0]),m1=(s[k]-q[k])/(s[0]-q[0]||1)*(r[0]-q[0]);return(2*t**3-3*t*t+1)*q[k]+(t**3-2*t*t+t)*m0+(3*t*t-2*t**3)*r[k]+(t**3-t*t)*m1};return[h(1),h(2),h(3)]};
  const body=track([[-2.3,.06,-.06,.05],[-1.8,.13,-.12,.10],[-1.2,.27,-.25,.20],[-.5,.45,-.43,.35],[.2,.54,-.54,.45],[.75,.53,-.52,.46],[1.05,.50,-.34,.44],[1.35,.44,-.17,.40],[1.8,.33,-.09,.31],[2.2,.23,-.03,.22],[2.4,.15,.0,.13],[2.5,.08,.04,.01]]),
    jaw=track([[.8,-.20,-.50,.42],[1.05,-.17,-.47,.40],[1.35,-.15,-.38,.34],[1.7,-.10,-.26,.25],[1.98,-.07,-.15,.12],[2.06,-.09,-.11,.01]]);
  const loft=(f,a,b,n,p)=>{const K=28;let last=null;for(let i=0;i<=n;i++){const x=lerp(a,b,i/n),[t,u,w]=f(x),ring=[];for(let k=0;k<K;k++){const q=k/K*Math.PI*2,c=Math.cos(q),s=Math.sin(q);ring.push(add(x,(t+u)/2+(t-u)/2*s,w*Math.sign(c)*Math.pow(Math.abs(c),.85),p))}
    if(last)for(let k=0;k<K;k++){const m=(k+1)%K;idx.push(last[k],last[m],ring[k],ring[k],last[m],ring[m])}last=ring}};
  loft(body,-2.3,2.5,84,0);loft(jaw,.8,2.06,26,1);
  // a fin is a thin wing: root point, direction of span, and leading and trailing edges along it
  const fin=(root,span,len,edge,thick)=>{const n=V(1,0,0).cross(span).normalize(),K=8,N=9;let last=null;for(let i=0;i<=N;i++){const s=i/N,[le,te]=edge(s),ring=[],th=thick*(1-s*.85);
      for(let k=0;k<K*2;k++){const u=k<=K?k/K:(2*K-k)/K,side=k<=K?1:-1,x=lerp(le,te,u),y=side*th*Math.sqrt(u)*(1-u)*2.4,c=root.clone().addScaledVector(span,s*len).addScaledVector(n,y);ring.push(add(c.x+x,c.y,c.z,2))}
      if(last)for(let k=0;k<K*2;k++){const m=(k+1)%(K*2);idx.push(last[k],last[m],ring[k],ring[k],last[m],ring[m])}last=ring}};
  const swept=(c,sweep,tip,curl=0)=>s=>{const le=c*.5-sweep*Math.pow(s,1.25);return[le,Math.min(le-.02,lerp(-c*.5,-sweep+c*.5-tip,s)+curl*Math.sin(s*Math.PI))]};
  fin(V(.12,.44,0),V(0,1,0),.95,swept(1.0,.95,.10,.14),.07);
  for(const z of[-1,1]){fin(V(.62,-.28,.34*z),V(0,-.38,z).normalize(),1.15,swept(.62,.85,.10,.08),.05);fin(V(-1.0,-.24,.12*z),V(0,-.6,z).normalize(),.34,swept(.32,.25,.06),.03)}
  fin(V(-1.45,.18,0),V(0,1,0),.18,swept(.22,.18,.05),.02);
  fin(V(-2.18,0,0),V(0,1,0),1.12,swept(.42,1.02,.10,.16),.05);fin(V(-2.18,0,0),V(0,-1,0),.82,swept(.42,.70,.10,.12),.05);
  const tooth=(x,y,z,h,p)=>{const w=.034,a=add(x-w,y,z,p),b=add(x+w,y,z,p),c=add(x,y,z-Math.sign(z)*w*.9,p),t=add(x,y+h,z*.97,p);idx.push(a,b,t,b,c,t,c,a,t)};
  for(let i=0;i<15;i++){const x=1.22+i*.066,[,u,w]=body(x),[t,,jw]=jaw(Math.min(2.03,x-.02));for(const z of[-1,1]){tooth(x,u+.035,z*w*.80,-.115+(i%2)*.02,3);tooth(Math.min(2.03,x-.02),t-.035,z*jw*.84,.10-(i%2)*.02,4)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('part',new THREE.Float32BufferAttribute(part,1));g.setIndex(idx);g.computeVertexNormals();return g}

const START=18,FAR=24;
export class Shark{
  constructor(scene){this.off=false;this.jaw={value:0};this.swim={value:0};
    const m=new THREE.MeshStandardMaterial({roughness:.38,side:THREE.DoubleSide});
    m.onBeforeCompile=s=>{s.uniforms.jaw=this.jaw;s.uniforms.swim=this.swim;
      s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
        attribute float part;uniform float jaw,swim;varying vec3 o;varying float pt;
        vec3 bend(vec3 p){float k=part;if(k==1.||k==4.){float a=-jaw*.75;vec2 q=p.xy-vec2(.95,-.22);p.xy=vec2(.95,-.22)+vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));}
          else if(p.x>1.){float a=jaw*.22*smoothstep(1.,1.5,p.x);vec2 q=p.xy-vec2(1.,.1);p.xy=vec2(1.,.1)+vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));}
          float t=clamp((1.2-p.x)/3.6,0.,1.);p.z+=sin(swim+p.x*1.5)*.42*t*t;return p;}`)
       .replace('#include <begin_vertex>','o=position;pt=part;vec3 transformed=bend(position);');
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 o;varying float pt;uniform float jaw;')
       .replace('#include <color_fragment>',`#include <color_fragment>
        float edge=.03*sin(o.x*7.)+.02*sin(o.x*17.+1.);vec3 back=vec3(.105,.135,.165),belly=vec3(.60,.61,.60);
        vec3 sk=mix(belly,back,smoothstep(-.10,-.02,o.y+edge));sk*=.94+.06*sin(o.x*5.+o.y*9.)*sin(o.x*2.3-o.z*7.);
        if(pt>1.5&&pt<2.5)sk=mix(back*.85,belly,smoothstep(-.3,-.75,o.y)*step(-1.5,o.x)*.35);
        if(pt<1.5){for(int i=0;i<5;i++){float gx=.50+float(i)*.085+.05*(o.y+.1);sk*=1.-.75*(1.-smoothstep(.006,.016,abs(o.x-gx)))*smoothstep(-.34,-.26,o.y)*(1.-smoothstep(.10,.18,o.y))*step(.2,abs(o.z));}
          float in1=pt<.5?step(1.12,o.x)*(1.-smoothstep(-.02,.03,o.y-mix(-.17,.02,clamp((o.x-1.35)/1.,0.,1.))))*(1.-smoothstep(.68,.86,abs(o.z)/max(.02,.40-.30*max(0.,o.x-1.35)))):step(1.,o.x)*smoothstep(-.05,.0,o.y-mix(-.25,-.10,clamp((o.x-1.)/1.,0.,1.)))*(1.-smoothstep(.70,.90,abs(o.z)/max(.02,.40-.30*max(0.,o.x-1.05))));
          sk=mix(sk,vec3(.24,.035,.04),in1);}
        float eye=length((o.xy-vec2(1.72,.135))*vec2(1.,1.1));if(pt<.5&&abs(o.z)>.1)sk=mix(sk,vec3(.004),1.-smoothstep(.036,.044,eye));
        if(pt>2.5)sk=vec3(.86,.84,.78);
        diffuseColor.rgb=sk;`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nif(pt<.5&&length(o.xy-vec2(1.72,.135))<.04)roughnessFactor=.05;')};
    this.mesh=new THREE.Mesh(build(),m);this.mesh.frustumCulled=false;this.mesh.visible=false;this.mesh.scale.setScalar(1.12);scene.add(this.mesh);this.reset()}
  reset(){this.on=false;this.gap=START;this.v=12;this.t=0;this.surge=0;this.next=9;this.path=[];this.len=0;this.near=0;this.bite=0;this.mesh.visible=false;this.jaw.value=0;this.beat=0;this.told=false}
  at(d){const p=this.path;let i=p.length-1;while(i>0&&p[i].d>d)i--;const a=p[i],b=p[Math.min(p.length-1,i+1)];if(!a)return null;const k=b.d>a.d?clamp((d-a.d)/(b.d-a.d),-40,1):0;
    if(k<0||b===a){const c=p[Math.min(1,p.length-1)],h=Math.atan2(c.z-p[0].z,c.x-p[0].x||.001);return d<p[0].d?{x:p[0].x-(p[0].d-d)*Math.cos(h),z:p[0].z-(p[0].d-d)*Math.sin(h)}:{x:a.x,z:a.z}}
    return{x:lerp(a.x,b.x,k),z:lerp(a.z,b.z,k)}}
  // returns 'warn' when it first shows up, 'bite' when it catches the player
  step(dt,s){if(this.off)return null;this.t+=dt;
    const l=this.path[this.path.length-1];if(!l){this.path.push({x:s.x,z:s.z,d:0})}else{const m=Math.hypot(s.x-l.x,s.z-l.z);if(m>.35){this.len=l.d+m;this.path.push({x:s.x,z:s.z,d:this.len});if(this.path.length>600)this.path.splice(0,200)}}
    if(this.t<4)return null;
    let ev=null;if(!this.on){this.on=true;ev='warn'}
    const pace=(13.6+3.4*Math.min(1,(this.t-4)/90)+Math.max(0,this.gap-4.5)*.32)*.9;this.next-=dt;if(this.next<=0){this.surge=1.5;this.next=8+Math.random()*5}this.surge-=dt;   // it gets faster through the run, swims harder the further back it is, and lunges now and then
    const speed=s.mode==='wipe'?0:s.mode==='air'?Math.hypot(s.vx,s.vz):s.v,safe=s.mode==='ride'||s.mode==='slide';
    let want=pace+(this.surge>0?2.25:0);if(s.mode==='wipe')want=6;
    this.v+=(want-this.v)*(1-Math.exp(-2.5*dt));this.gap+=(speed-this.v)*dt;
    if(this.gap>FAR)this.gap=FAR;                                                                      // it never drops out of the chase
    if(!safe)this.gap=Math.max(this.gap,s.mode==='wipe'?5:2.2);                                        // out of reach in the air and on the ceiling; it circles a fallen surfer
    if(s.mode==='wipe')this.fell=true;else if(this.fell){this.fell=false;this.gap=Math.max(this.gap,10)}  // room to get going again
    if(safe&&this.gap<=.5){this.bite=.001;return'bite'}
    return ev}
  // a landed trick shakes it off a little
  shake(m){if(this.on)this.gap=Math.min(FAR,this.gap+m)}
  draw(dt,s,surf,slope,spray){const show=this.on&&!this.off&&(s.on||this.bite>0);this.mesh.visible=show;this.near+=((show?1-smoothstep(this.gap,6,15):0)-this.near)*(1-Math.exp(-2.2*dt));if(!show){this.near=s.on?this.near:0;return}
    this.swim.value+=dt*(5+this.v*.45);const back=this.gap+2.8,L=this.len+(this.path.length?Math.hypot(s.x-this.path[this.path.length-1].x,s.z-this.path[this.path.length-1].z):0);
    let p=this.at(L-back),q=this.at(L-back+1.4);if(!p||!q)return;let y,pitch=0,open=.12+.75*(1-smoothstep(this.gap,1,7))*(s.mode==='wipe'?.3:1);
    let h=Math.atan2(q.z-p.z,q.x-p.x);if(Math.hypot(q.z-p.z,q.x-p.x)<.05)h=this.h||0;
    this.h=this.h===undefined?h:this.h+Math.atan2(Math.sin(h-this.h),Math.cos(h-this.h))*(1-Math.exp(-9*dt));h=this.h;
    y=surf(p.x,p.z)-lerp(.52,.26,1-smoothstep(this.gap,1,6))+.06*Math.sin(uni.time.value*2.1);
    if(this.bite>0){this.bite+=dt;const k=Math.min(1,this.bite/.42);p={x:lerp(p.x,this.prey.x-Math.cos(h)*1.3,Math.min(1,k*1.4)),z:lerp(p.z,this.prey.z-Math.sin(h)*1.3,Math.min(1,k*1.4))};y=surf(p.x,p.z)-.3+Math.sin(Math.min(1,this.bite/1.0)*Math.PI)*1.25;pitch=.55*Math.cos(Math.min(1,this.bite/1.0)*Math.PI);open=this.bite<.34?1:Math.max(.05,1-(this.bite-.34)*9)}
    this.jaw.value+=(open-this.jaw.value)*(1-Math.exp(-(this.bite>0?30:6)*dt));
    const a=slope(p.x,p.z),n=V(0,Math.cos(a),Math.sin(a)),f=V(Math.cos(h),-Math.sin(a)*Math.sin(h),Math.cos(a)*Math.sin(h)),g=this.mesh;
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f,n,f.clone().cross(n)));g.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(V(0,0,1),pitch+.04*Math.sin(uni.time.value*3)));
    g.position.set(p.x,y,p.z);
    for(const[u,w]of[[.5,.12],[1.7,.3]])if(Math.random()<dt*70){const c=Math.cos(h),k=Math.sin(h),r=Math.random()<.5?-1:1,X=p.x+c*u-k*r*w,Z=p.z+k*u+c*r*w;spray(X,surf(X,Z)+.05,Z,this.v*c*.3-k*r*(1.2+Math.random()*1.6),1+Math.random()*2.2,this.v*k*.3+c*r*(1.2+Math.random()*1.6),Math.random()<.25?.3:.05,.7)}}
}
