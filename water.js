// Sky and water shaders, plus the shape of the wave. The JS and GLSL copies of chop() must match.
import * as THREE from 'three';
// The sea is an endless line of waves, seen from a frame that travels with them: crests stay put in z and the water
// (and anyone sitting on it) is carried out toward the next one. The JS and GLSL copies of size/height/chop must match.
export const FACE=1.2, BACK=2.6;                            // face and back lengths, as multiples of a wave's height
let seed=1,list=new Map();
const rnd=(i,k)=>{const v=Math.sin(i*127.1+k*311.7+seed*74.7)*43758.5453;return v-Math.floor(v)};
const FLAT=i=>13+rnd(i,3)*11;
export function newSea(){seed=Math.random()*100;list=new Map()}
export function wave(i){let w=list.get(i);if(w)return w;
  const r=rnd(i,1),q=rnd(i,2),giant=i!==0&&((i%5)+5)%5===2,mega=((i%10)+10)%10===7,h=i===0?4.6:mega?15.1+q*.5:giant?7.8+q*.9:r<.4?2.4+q*1.0:3.3+q*2.6;   // every fifth wave is a 20 to 30 footer, and every second one of those is a 50 footer
  const step=(a,b,f)=>BACK*1.3*a+f+FACE*1.3*b+2;
  w={i,h,giant,mega,vary:mega?.12:giant?.28:1,ph:rnd(i,4)*6.28,z:0};if(i>0){const p=wave(i-1);w.z=p.z-step(p.h,h,FLAT(i))}else if(i<0){const n=wave(i+1);w.z=n.z+step(h,n.h,FLAT(i+1))}
  w.zf=w.z+FACE*1.3*h+2;list.set(i,w);return w}
export const backEdge=w=>wave(w.i+1).zf;
export function waveAt(z,i=0){while(z>=wave(i).zf)i--;while(z<backEdge(wave(i)))i++;return wave(i)}
export const size=(w,x)=>w.h*(1+w.vary*(.2*Math.sin(x*.017+w.ph)+.1*Math.sin(x*.041+w.ph*2.3)));
export function height(w,x,z){const H=size(w,x);if(z>=w.z){const u=Math.max(0,1-(z-w.z)/(FACE*H));return H*Math.pow(u,2.2)}
  const b=Math.min(1,(w.z-z)/(BACK*H));return H*(.5+.5*Math.cos(Math.PI*b))}
// angle of the surface, positive where it rises going out to sea
export function slope(w,x,z){const H=size(w,x);if(z>=w.z)return Math.atan(2.2/FACE*Math.pow(Math.max(0,1-(z-w.z)/(FACE*H)),1.2));
  return -Math.atan(Math.PI*.5/BACK*Math.sin(Math.PI*Math.min(1,(w.z-z)/(BACK*H))))}
export const uni={time:{value:0},rider:{value:new THREE.Vector4()},sun:{value:new THREE.Vector3(.55,.085,-.83).normalize()},grain:{value:null},night:{value:0}};
export function chop(x,z,t){return .055*Math.sin(x*.9+z*.7+t*1.3)+.04*Math.sin(x*-1.7+z*1.3+t*1.9)+.03*Math.sin(x*2.9+z*2.3+t*2.6)}
const G=256,gd=new Uint16Array(G*G);for(let i=0;i<G*G;i++)gd[i]=THREE.DataUtils.toHalfFloat(Math.random());
const grain=new THREE.DataTexture(gd,G,G,THREE.RedFormat,THREE.HalfFloatType);grain.wrapS=grain.wrapT=THREE.RepeatWrapping;grain.magFilter=grain.minFilter=THREE.LinearFilter;grain.needsUpdate=true;
uni.grain.value=grain;
// Tiling textures made once at load. ripple: slope x, slope y, height of a small sea of crossing waves.
// froth: a web of foam filaments, soft patches, fine bubbles.
function tile(n,data){const x=new THREE.DataTexture(data,n,n,THREE.RGBAFormat);x.wrapS=x.wrapT=THREE.RepeatWrapping;x.magFilter=THREE.LinearFilter;x.minFilter=THREE.LinearMipmapLinearFilter;x.generateMipmaps=true;x.anisotropy=8;x.needsUpdate=true;return x}
{const n=512,h=new Float32Array(n*n),gx=new Float32Array(n*n),gy=new Float32Array(n*n);
  for(let w=0;w<54;w++){const k=2.2*Math.pow(13,Math.pow(Math.random(),.8)),a=Math.PI/2+(Math.random()+Math.random()+Math.random()-1.5)*1.25,kx=Math.round(k*Math.cos(a)),ky=Math.round(k*Math.sin(a)),K=Math.hypot(kx,ky);if(!K)continue;
    const A=Math.pow(K,-1.75),ph=Math.random()*6.283,sx=new Float32Array(n),cx=new Float32Array(n),sy=new Float32Array(n),cy=new Float32Array(n);
    for(let i=0;i<n;i++){const u=6.2832*i/n;sx[i]=Math.sin(kx*u+ph);cx[i]=Math.cos(kx*u+ph);sy[i]=Math.sin(ky*u);cy[i]=Math.cos(ky*u)}
    for(let j=0,q=0;j<n;j++)for(let i=0;i<n;i++,q++){const S=sx[i]*cy[j]+cx[i]*sy[j],C=cx[i]*cy[j]-sx[i]*sy[j];h[q]+=A*S;gx[q]+=A*kx*C;gy[q]+=A*ky*C}}
  let sh=0,sg=0;for(let q=0;q<n*n;q++){sh+=h[q]*h[q];sg+=gx[q]*gx[q]+gy[q]*gy[q]}sh=Math.sqrt(sh/n/n);sg=Math.sqrt(sg/n/n/2);
  const d=new Uint8Array(n*n*4),c=v=>Math.max(0,Math.min(255,Math.round((v/6+.5)*255)));
  for(let q=0;q<n*n;q++){const e=h[q]/sh,k=(1+.35*Math.max(-1,Math.min(2,e)))/sg;d[q*4]=c(gx[q]*k);d[q*4+1]=c(gy[q]*k);d[q*4+2]=c(e);d[q*4+3]=255}
  uni.ripple={value:tile(n,d)}}
{const n=512,layer=(cells)=>{const px=new Float32Array(cells*cells),py=new Float32Array(cells*cells).map(()=>Math.random()),o=new Float32Array(n*n);for(let i=0;i<px.length;i++)px[i]=Math.random();
    for(let j=0,q=0;j<n;j++)for(let i=0;i<n;i++,q++){const x=i*cells/n,y=j*cells/n,X=x|0,Y=y|0;let a=9,b=9;for(let v=-1;v<2;v++)for(let u=-1;u<2;u++){const c=((Y+v+cells)%cells)*cells+(X+u+cells)%cells,dx=X+u+px[c]-x,dy=Y+v+py[c]-y,D=dx*dx+dy*dy;if(D<a){b=a;a=D}else if(D<b)b=D}o[q]=Math.sqrt(b)-Math.sqrt(a)}return o};
  const soft=cells=>{const g=Float32Array.from({length:cells*cells},()=>Math.random()),o=new Float32Array(n*n),f=t=>t*t*(3-2*t);for(let j=0,q=0;j<n;j++)for(let i=0;i<n;i++,q++){const x=i*cells/n,y=j*cells/n,X=x|0,Y=y|0,u=f(x-X),v=f(y-Y),G=(a,b)=>g[(b%cells)*cells+a%cells];o[q]=(G(X,Y)*(1-u)+G(X+1,Y)*u)*(1-v)+(G(X,Y+1)*(1-u)+G(X+1,Y+1)*u)*v}return o};
  const w1=layer(9),w2=layer(23),w3=layer(64),s1=soft(5),s2=soft(11),s3=soft(27),s4=soft(70),d=new Uint8Array(n*n*4);
  for(let q=0;q<n*n;q++){const warp=.5+s3[q];const web=Math.max(1-w1[q]*3.1*warp,(1-w2[q]*2.6*warp)*.86),pat=s1[q]*.45+s2[q]*.3+s3[q]*.17+s4[q]*.08;
    d[q*4]=Math.max(0,Math.min(1,web*.8+s4[q]*.2))*255;d[q*4+1]=Math.max(0,Math.min(1,(pat-.5)*1.7+.5))*255;d[q*4+2]=Math.max(0,Math.min(1,.25+w3[q]*1.3*.6+s4[q]*.4))*255;d[q*4+3]=255}
  uni.froth={value:tile(n,d)}}
uni.splash={value:new THREE.Vector4(0,0,99,0)};uni.crash={value:new THREE.Vector4(0,0,0,0)};uni.folded={value:new THREE.Vector4(0,1,0,0)};     // where a lip is landing: middle, half length, z, strength
const noise=`
uniform sampler2D grain;
float n2(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return texture2D(grain,(i+f+.5)/256.).r;}
float fbm(vec2 p,int o){float a=.5,s=0.;for(int i=0;i<6;i++){if(i>=o)break;s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}`;
const sky=`
uniform vec3 sun;uniform float night;
vec3 tint(vec3 warm,vec3 cool){return mix(warm,cool,night);}
const vec3 BAND=vec3(.543,.543,.640);                      // the galaxy lies across the sky, square to this
vec3 galaxyBase(vec3 d){float h=max(d.y,0.),s=max(dot(d,sun),0.),side=dot(normalize(d.xz+1e-5),normalize(sun.xz))*.5+.5,b=dot(d,BAND)+.10;
  vec3 c=mix(mix(vec3(.05,.07,.20),vec3(.26,.10,.38),side*side),vec3(.035,.035,.14),smoothstep(0.,.32,h));c=mix(c,vec3(.010,.012,.05),smoothstep(.25,1.,h));
  c+=mix(vec3(.10,.16,.48),vec3(.52,.16,.50),smoothstep(-.4,.7,dot(d,normalize(sun))))*exp(-b*b*16.)*.34;
  return c+vec3(.22,.42,.95)*(pow(s,9.)*.30+pow(s,70.)*.45);}
vec3 skyBase(vec3 d){if(night>.5)return galaxyBase(d);
  float h=max(d.y,0.),s=max(dot(d,sun),0.),side=dot(normalize(d.xz+1e-5),normalize(sun.xz))*.5+.5;
  vec3 horizon=mix(vec3(.40,.24,.34),vec3(1.15,.36,.075),pow(side,2.));
  vec3 mid=mix(vec3(.20,.18,.33),vec3(.62,.20,.20),side*side);
  vec3 c=mix(horizon,mid,smoothstep(0.,.2,h));c=mix(c,vec3(.10,.12,.30),smoothstep(.10,.42,h));c=mix(c,vec3(.035,.06,.17),smoothstep(.4,1.,h));
  return c+vec3(1.,.42,.12)*(pow(s,7.)*.32+pow(s,60.)*.55)+vec3(1.,.75,.4)*pow(s,500.)*1.6;}
float stars(vec3 d,float n,float keep,float t){vec3 a=abs(d);vec2 u=a.x>a.y&&a.x>a.z?d.yz/d.x:a.y>a.z?d.xz/d.y:d.xy/d.z;float f=a.x>a.y&&a.x>a.z?1.:a.y>a.z?2.:3.;u=u*n+f*37.+step(0.,d.x+d.y*.01)*61.;
  vec2 i=floor(u),q=fract(u)-.5;vec3 r=fract(sin(vec3(dot(i,vec2(127.1,311.7)),dot(i,vec2(269.5,183.3)),dot(i,vec2(419.2,371.9))))*43758.5453);
  float m=length(q-(r.xy-.5)*.7);return step(keep,r.z)*smoothstep(.11,.0,m)*(.35+pow((r.z-keep)/(1.-keep),3.)*2.6)*(.75+.25*sin(t*(1.5+r.x*3.)+r.y*40.));}
vec3 galaxy(vec3 d,float t){vec3 c=galaxyBase(d);
  float b=dot(d,BAND)+.10;vec3 e=normalize(cross(BAND,vec3(0.,0.,1.))),g=cross(BAND,e);vec2 p=vec2(atan(dot(d,e),dot(d,g))*2.6,b*4.);
  float a=fbm(p*1.3+3.,6),l=fbm(p*vec2(2.1,3.4)+17.,6),core=exp(-pow(b*3.6+(a-.5)*1.1,2.)),wide=exp(-b*b*7.);
  vec3 arm=mix(vec3(.16,.30,.95),vec3(1.05,.30,.85),smoothstep(.35,.68,a));arm=mix(arm,vec3(1.05,.72,.72),core*core*.45);
  c+=arm*(core*.50+wide*.15)*smoothstep(.26,.74,a);c*=1.-.78*core*smoothstep(.48,.66,l);                            // glowing arms, cut by dust lanes
  c+=vec3(.05,.42,.42)*smoothstep(.55,.85,fbm(p*.8+41.,5))*.55;
  float st=stars(d,60.,.90,t)*1.5+stars(d,120.,.86,t)*.75+stars(d,200.,.80,t)*.4*(.4+wide*1.6);c+=st*mix(vec3(.75,.85,1.25),vec3(1.2,.95,.8),fbm(d.xz*9.,2));
  // a ringed planet, half risen
  vec3 P=normalize(sun+vec3(.0,.10,.0)),px=normalize(cross(vec3(0.,1.,0.),P)),py=cross(P,px);vec2 q=vec2(dot(d,px),dot(d,py))/.115;
  if(dot(d,P)>0.){float R=length(q);vec2 k=vec2(q.x*.94-q.y*.34,q.x*.34+q.y*.94);float ring=length(k*vec2(1.,4.2)),aa=.02,ro=smoothstep(1.32,1.36,ring)*(1.-smoothstep(2.08,2.14,ring))*(.5+.5*sin(ring*34.)*sin(ring*13.+1.));
    vec3 rc=vec3(.85,.72,1.15)*(.35+.65*smoothstep(1.3,1.9,ring));
    if(R<1.+aa){float z=sqrt(max(0.,1.-R*R));vec3 n=vec3(q,z);float lit=smoothstep(-.25,.95,dot(n,normalize(vec3(-.55,.55,.62)))),bd=k.y*5.+(fbm(k*vec2(1.6,5.)+9.,4)-.5)*2.2;
      vec3 pc=mix(vec3(.20,.42,.95),vec3(.92,.50,.85),.5+.5*sin(bd*2.1));pc=mix(pc,vec3(.95,.90,1.05),.35*smoothstep(.3,1.,sin(bd*5.)));
      pc=pc*(.05+1.15*lit)+vec3(.25,.45,1.1)*pow(1.-z,3.)*lit;c=mix(c,pc,1.-smoothstep(1.-aa,1.+aa,R));}
    else c+=vec3(.20,.35,.95)*exp(-(R-1.)*5.)*.35;
    if(R>1.||k.y<0.)c=mix(c,rc,ro*.8);}
  return mix(galaxyBase(d),c,smoothstep(-.01,.10,d.y)*.85+.15);}
vec3 skyFull(vec3 d,float t){
  vec3 c=night>.5?galaxy(d,t):skyBase(d);float s=max(dot(d,sun),0.);
  if(night<.5)c+=vec3(20.,10.,3.)*smoothstep(.99955,.9997,s);
  if(d.y>.0&&night<.5){
    vec2 p=d.xz/(d.y+.09);p+=vec2(t*.01,0.);
    vec2 sd=normalize(sun.xz)*.28;
    float a=fbm(p*vec2(.55,1.05),6),b=fbm((p+sd)*vec2(.55,1.05),4);
    float cov=smoothstep(.46,.74,a),lit=clamp((a-b)*3.4+.45,0.,1.);
    vec3 cl=mix(vec3(.17,.11,.2),vec3(1.5,.58,.24),lit*(.35+.65*pow(s,1.5)));
    cl+=vec3(2.2,1.,.4)*pow(s,24.)*(1.-cov)*1.2;
    c=mix(c,cl,cov*smoothstep(.0,.07,d.y)*.9);
    float w=smoothstep(.5,.85,fbm(p*vec2(.35,2.6)+31.,5));c=mix(c,vec3(1.35,.55,.36)*(.45+.8*pow(s,2.)),w*.45*smoothstep(.03,.2,d.y));}
  float az=atan(d.x,-d.z);                                 // headlands on the shore side
  float hill=.035+.045*n2(vec2(az*4.,3.))+.018*n2(vec2(az*17.,8.));hill*=smoothstep(1.25,1.9,abs(az));
  c=mix(c,mix(tint(vec3(.10,.08,.14),vec3(.015,.015,.05)),horizonTint(),.35),smoothstep(.003,-.001,d.y-hill)*step(-.0,hill-.002));
  return c;}`.replace('vec3 skyFull','vec3 horizonTint(){return tint(vec3(.42,.24,.3),vec3(.10,.07,.22));}\nvec3 skyFull');
export const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{sun:uni.sun,night:uni.night,time:uni.time,grain:uni.grain},
  vertexShader:`varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.)).xyww;}`,
  fragmentShader:`uniform float time;varying vec3 d;${noise}${sky}void main(){gl_FragColor=vec4(skyFull(normalize(d),time),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`});
// Each sheet draws one wave: position = (x offset, part, t) with part 0 water in front, 1 face, 2 back, 3 water behind.
// q.x runs out to sea and up the faces, q.y is 0 trough, 1 crest, more on the back, q.z is relative height.
export function water(tube){return new THREE.ShaderMaterial({side:THREE.DoubleSide,transparent:tube,forceSinglePass:true,defines:tube?{TUBE:1}:{},
  uniforms:{...uni,wv:{value:new THREE.Vector4()},zb:{value:0},grow:{value:1},vary:{value:1},big:{value:0}},
  vertexShader:`uniform float time,zb,vary,big,grow;uniform vec4 wv;varying vec3 p,q,n;   // wv: crest z, height, phase, front edge
  float chop(float x,float z,float t){return .055*sin(x*.9+z*.7+t*1.3)+.04*sin(x*-1.7+z*1.3+t*1.9)+.03*sin(x*2.9+z*2.3+t*2.6);}
  float size(float x){return wv.y*(1.+vary*(.2*sin(x*.017+wv.z)+.1*sin(x*.041+wv.z*2.3)));}
  #ifdef TUBE
  attribute float heavy;
  #endif
  void main(){
  #ifdef TUBE
    vec4 w=modelMatrix*vec4(position,1.);float k=uv.y,H=size(w.x)/5.;
    float kk=max(0.,k-.2)*1.25;vec2 c=vec2(position.z+2.+1.45*big*smoothstep(0.,.7,kk),position.y+.55*big*sin(3.14159*min(1.,kk*1.15)));c+=big*heavy*vec2(1.15*smoothstep(.25,1.,k),1.9*sin(3.14159*min(1.,k*1.02)));c=mix(vec2(0.,4.9),c,grow);w.z=wv.x+c.x*H;w.y=c.y*H;   // giants throw further out and rounder
    w.z+=.16*k*sin(w.x*.8+time*1.7);w.y+=.22*k*k*sin(w.x*1.3-time*2.1)+chop(w.x,w.z,time)*(1.-k);
    p=w.xyz;q=vec3(-wv.x+wv.y+uv.x,uv.y,1.);n=normal;
  #else
    vec4 w=vec4(position.x+modelMatrix[3].x,0.,0.,1.);float t=position.z,H=size(w.x),W=${FACE.toFixed(2)}*H,B=${BACK.toFixed(2)}*H,y=0.,u=0.,dz=0.,r=0.;
    if(position.y<.5)w.z=mix(wv.w,wv.x+W,t);
    else if(position.y<1.5){u=t;w.z=wv.x+W*(1.-t);y=H*pow(t,2.2);dz=-H*2.2/W*pow(t,1.2);r=t;}
    else if(position.y<2.5){u=1.+t*1.4;w.z=wv.x-B*t;y=H*(.5+.5*cos(3.14159*t));dz=H*1.5708/B*sin(3.14159*t);r=1.-t;y+=.11*H*pow(sin(3.14159*pow(t,.62)),2.)*(1.-t)*(.75+.25*sin(w.x*.23+wv.z));}
    else{u=2.6;w.z=mix(wv.x-B,zb,t);}
    float dx=(size(w.x+.5)-H)*2.*(position.y<1.5?r*r:r);
    w.y=y+chop(w.x,w.z,time);
    if(position.y>1.5&&position.y<2.5)w.y+=.05*H*sin(w.x*.31+time*.4)*sin(w.x*.83-time*.7)*sin(3.14159*t)*(1.-t);
    p=w.xyz;q=vec3(-w.z+y,u,r);n=normalize(vec3(-dx,1.,-dz));
  #endif
    gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`uniform float time;uniform vec4 rider;varying vec3 p,q,n;${noise}${sky}
  uniform sampler2D ripple,froth;uniform vec4 splash,crash,folded;
  vec3 rip(vec2 c){return (texture2D(ripple,c).xyz-.5)*6.;}
  void main(){
    vec3 V=normalize(cameraPosition-p),N=normalize(n);float dist=distance(cameraPosition,p);
    #ifndef TUBE
      if(N.y<0.)N=-N;
    #endif
    bool back=dot(N,V)<0.;
    vec3 T=vec3(1,0,0),S=normalize(cross(N,T));
    float up=q.y,steep=smoothstep(.15,.95,q.z);
    vec2 a=vec2(p.x,q.x-time*4.5);                      // water is drawn in and up the face
    // three sizes of ripple drifting across each other; mipmaps calm them with distance
    vec3 r1=rip(a/9.5+vec2(time*.012,0.)),r2=rip(vec2(a.y*.31-a.x*.95,a.x*.31+a.y*.95)/3.4+vec2(0.,time*.045)),r3=dist<40.?rip(vec2(a.x*.8+a.y*.6,a.y*.8-a.x*.6)/1.15+vec2(time*.06,time*.05)):vec3(0.);
    vec2 g=r1.xy*.125+vec2(r2.x*.95+r2.y*-.31,r2.y*.95+r2.x*.31)*.085+vec2(r3.x*.8-r3.y*.6,r3.y*.8+r3.x*.6)*.05*(1.-smoothstep(12.,40.,dist));
    g.x*=1.-.35*steep;                                         // the face is drawn smooth lengthwise
    float w0=clamp(.5+r1.z*.17+r2.z*.07,0.,1.);
    vec3 M=normalize(N-(T*g.x+S*g.y)*mix(1.,.72,steep));if(back)M=-M;
    float nv=max(dot(M,V),0.);
    float F=.02+.98*pow(1.-nv,5.);F=min(F,.86);
    vec3 R=reflect(-V,M);R.y=abs(R.y)+.015;R=normalize(R);
    vec3 refl=skyBase(R);
    float rc=F>.05?smoothstep(.45,.7,fbm(R.xz/(R.y+.12)*vec2(.55,1.05),2)*1.17):0.;refl=mix(refl,refl*vec3(.62,.5,.6)+tint(vec3(.12,.04,.02),vec3(.02,.05,.13)),rc*.55);
    float glint=pow(max(dot(R,sun),0.),420.)*9.+pow(max(dot(R,sun),0.),60.)*.9;
    // body colour: thin water near the crest lets the low sun through
    float thin=smoothstep(.35,1.,q.z);
    vec3 body=mix(vec3(.004,.030,.045),vec3(.010,.105,.115),steep);
    body=mix(body,vec3(.022,.215,.185),thin*(.35+.8*w0));
    float through=pow(max(dot(-V,normalize(sun+vec3(0,.12,0))),0.),3.);
    body=mix(body,body*vec3(.75,.62,1.25)+vec3(.004,.004,.02),night);body+=tint(vec3(.26,.24,.05),vec3(.06,.20,.42))*thin*thin*(.08+through)*(.3+w0);
    #ifdef TUBE
      vec3 face=body;float edge=smoothstep(.45,1.,q.y);
      body=mix(vec3(.008,.085,.105),vec3(.022,.20,.185),.35+.65*edge)*(.45+w0)+tint(vec3(.16,.22,.08),vec3(.05,.16,.38))*through*(.12+.88*edge)+tint(vec3(.26,.11,.03),vec3(.14,.06,.34))*pow(through,3.)*edge;
      body=mix(body,body*vec3(.8,.66,1.3),night);body=mix(face*.8,body,smoothstep(.0,.30,q.y));
    #endif
    vec3 c=mix(body,refl,F)+tint(vec3(1.,.62,.3),vec3(.20,.34,.75))*glint*(.35+F);
    // foam: a web of filaments that thickens into solid white toward the crest and wherever something has hit the water
    vec2 fp=a*vec2(.115,mix(.115,.062,steep))+g*.012;
    vec4 f1=texture2D(froth,fp),f2=texture2D(froth,fp*2.7+vec2(.37,time*.004));float patchy=texture2D(froth,a*vec2(.021,.013)+.2).g;
    float web=f1.r*.62+f2.r*.38,cover=(.10+.34*steep)*smoothstep(.34,.72,patchy)+.05,cr2=f2.g;
    #ifndef TUBE
      float cr=up>.6&&up<2.5?fbm(vec2(p.x*.75,time*.5),3)*1.07:.5;
      float fd=folded.w*(1.-smoothstep(folded.y*.55,folded.y*.98,abs(p.x-folded.x)))*step(abs(p.z-folded.z),14.);
      cover+=(1.-fd)*smoothstep(.80,1.06,up+(cr-.5)*.34+(cr2-.5)*.14)*(1.-smoothstep(1.1,2.1,up)*.8)*step(up,2.5)*1.15;
      if(splash.w>.01){vec2 sd=p.xz-splash.xy;float sr=length(sd),R1=.7+splash.z*1.9,k=splash.w*exp(-splash.z*.55);cover+=k*(1.-smoothstep(R1*.55,R1,sr+(f1.g-.5)*1.4))+k*.8*(1.-smoothstep(.0,.35,abs(sr-R1*1.25)))*exp(-splash.z*1.6);}
      if(crash.w>.01){float cd=p.z-crash.z+(f1.g-.5)*2.2,along=1.-smoothstep(crash.y-7.,crash.y+9.,abs(p.x-crash.x)+(patchy-.5)*9.);
        cover+=along*crash.w*(cd>0.?exp(-cd*.17)*1.12:exp(cd*1.15)*.95);}
      float foam=smoothstep(1.02-cover,1.30-cover,web+.12*f2.b);
      float sh=(1.-smoothstep(0.,.62,length((p.xz-rider.xz)*vec2(.62,1.))))*(1.-smoothstep(0.,2.6,rider.w));c*=1.-.62*sh;
    #else
      float fr=fbm(vec2(p.x*1.6,q.x*.5-time*2.5),5);
      float foam=max(smoothstep(.78,1.05,web+cover*.6),smoothstep(.55,.98,q.y+(fr-.5)*.65+(web-.5)*.4));
    #endif
    foam=clamp(foam,0.,1.);
    float gr=mix(f2.b,texture2D(froth,fp*6.1).b,.5);
    vec3 fc=mix(tint(vec3(.36,.36,.47),vec3(.13,.24,.56)),tint(vec3(1.,.74,.56),vec3(.48,.82,1.12)),.45+.5*max(dot(M,normalize(sun+vec3(0,.6,.5))),0.))*(.50+.80*gr)*(.66+.62*f1.g);
    c=mix(c,c*.55+vec3(.05,.22,.20),clamp((cover-.12)*.55,0.,.5)*(1.-foam));
    c=mix(c,fc,foam*(.74+.26*gr));
    vec3 hz=skyBase(normalize(vec3(-V.x,.012,-V.z)));
    c=mix(c,hz,1.-exp(-pow(dist/210.,1.5)));
    float al=1.;
    #ifdef TUBE
      al=1.-smoothstep(.93,1.03,q.y+(fr-.5)*.3)*.7;
    #endif
    gl_FragColor=vec4(c,al);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`})}
// foam trail left by the board
export const wakeMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,uniforms:{grain:uni.grain,night:uni.night},
  vertexShader:`attribute vec2 a;varying vec2 q;varying vec3 p;void main(){q=a;p=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float night;varying vec2 q;varying vec3 p;${noise}void main(){float f=fbm(p.xz*vec2(3.2,3.2),4),e=abs(q.y);
   float g=fbm(p.xz*vec2(9.,9.)+5.,3),ew=e+(f-.5)*.9;float m=smoothstep(.40,.66,f*.55+g*.45+.24*smoothstep(.3,.7,ew)*(1.-smoothstep(.7,1.05,ew))+.12*smoothstep(.8,1.,q.x)-.16*(1.-q.x));
   gl_FragColor=vec4(mix(vec3(.98,.80,.68),vec3(.42,.80,1.15),night)*(.7+.5*f),m*(1.-smoothstep(.6,1.,ew))*(1.-smoothstep(.85,1.,e))*smoothstep(0.,.5,q.x)*(1.-smoothstep(.94,1.,q.x))*.7);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});

// the churning mound of whitewater under a landing lip. uv: x across it (0 wave side, 1 beach side), y fades the ends
export const boilMat=new THREE.ShaderMaterial({transparent:true,side:THREE.DoubleSide,forceSinglePass:true,uniforms:{time:uni.time,grain:uni.grain,froth:uni.froth,sun:uni.sun,night:uni.night,k:{value:1},z0:{value:0},reach:{value:1},wv:{value:new THREE.Vector4()},vary:{value:1}},
  vertexShader:`uniform float time,k,z0,reach,vary;uniform vec4 wv;uniform sampler2D grain;varying vec3 p,n;varying vec2 q;varying float lump;
  float nz(vec2 a){vec2 i=floor(a),f=a-i;f=f*f*(3.-2.*f);return texture2D(grain,(i+f+.5)/256.).r;}
  float bil(vec2 a){float v=abs(nz(a)*2.-1.);return 1.-v*v;}
  float bump(float x,float a){return bil(vec2(x*.42+3.,a*1.7-time*1.5))*.6+bil(vec2(x*.95-time*.6,a*3.-time*2.3))*.4;}
  void main(){vec4 w=modelMatrix*vec4(position,1.);float H=wv.y*(1.+vary*(.2*sin(w.x*.017+wv.z)+.1*sin(w.x*.041+wv.z*2.3))),s=H/5.,a=uv.x,b=bump(w.x,a);
    float r=s*uv.y*(.45+.75*b),e=.06,bx=(bump(w.x+.25,a)-b)*4.,ba=(bump(w.x,a+e)-b)/e;
    w.z=z0+H*reach+position.z*s*uv.y*(.9+.2*nz(vec2(w.x*.3,time*.8)));w.y=position.y*r-.12;
    n=normalize(vec3(-bx*.55,.35+position.y,(a-.5)*1.7-ba*.30));p=w.xyz;q=uv;lump=b;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`uniform float time,k,night;uniform vec3 sun;uniform sampler2D froth;varying vec3 p,n;varying vec2 q;varying float lump;
  void main(){vec2 a=vec2(p.x+p.y*.35,p.z+p.y*1.1-time*1.3)*.17;vec4 f=texture2D(froth,a),g=texture2D(froth,a*2.7+vec2(.3,-time*.11)),t=texture2D(froth,a*6.3+vec2(.1,-time*.2));vec3 N=normalize(n+vec3((f.g-.5)*1.5+(t.g-.5)*.9,(g.g-.5)*.8,(g.g-.5)*1.5+(t.r-.5)*.9));
    float body=f.g*.5+g.g*.3+lump*.35,lit=max(dot(N,normalize(sun+vec3(0.,.55,.35))),0.),back=pow(max(dot(normalize(p-cameraPosition),sun),0.),4.);
    vec3 c=mix(vec3(.34,.38,.46),vec3(1.05,.82,.66),lit*.75+.18)*(.55+.65*body)*(.8+.3*g.b)+mix(vec3(.9,.45,.18),vec3(.2,.4,.95),night)*back*.35*lump;c*=mix(vec3(1.),vec3(.45,.82,1.22),night);
    float edge=min(q.x,1.-q.x)*4.;
    float cell=f.g*.45+g.g*.33+t.g*.22;c*=mix(vec3(.50,.60,.66),vec3(1.12),smoothstep(.28,.66,cell));float al=smoothstep(.34,.62,cell*.75+lump*.3+min(edge,1.)*.55-.36)*smoothstep(.02,.3,q.y)*k;if(al<.02)discard;gl_FragColor=vec4(c,al);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`});
