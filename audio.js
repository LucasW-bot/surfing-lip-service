// All sound is synthesised here: water and wind loops, one-shot effects, and an original surf-rock tune.
const rnd=(a=1)=>(Math.random()*2-1)*a,hz=m=>440*Math.pow(2,(m-69)/12);
const _=0,o=-1;                                             // _ rest, o hold the last note
// 16 bars of eighth notes (MIDI numbers), with a chord per bar
const LEAD=[[69,o,72,76,o,74,72,71],[72,o,69,o,64,o,o,_],[65,o,69,72,o,71,69,67],[71,o,74,o,67,o,71,o],
 [69,o,72,76,o,77,76,74],[76,o,72,o,69,o,72,74],[77,o,76,72,o,69,65,69],[68,o,71,o,76,o,o,o],
 [79,o,76,o,72,o,74,76],[74,o,71,o,67,o,_,71],[72,o,71,69,o,64,69,71],[72,o,69,o,65,o,69,72],
 [76,o,79,o,84,o,83,79],[83,o,79,o,74,o,71,74],[72,69,65,69,72,77,76,72],[71,o,68,o,64,o,68,71]];
const Am=[45,57,60,64],F=[41,57,60,65],G=[43,55,59,62],E=[40,56,59,64],C=[48,55,60,64];
const CHORDS=[Am,Am,F,G,Am,Am,F,E,C,G,Am,F,C,G,F,E];
const BPM=150,EIGHTH=30/BPM;

export class Sound{
  constructor(){let p={};try{p=JSON.parse(localStorage.lipAudio||'{}')}catch(e){}this.sfxOn=p.sfx!==false;this.musicOn=p.music!==false;this.ctx=null;this.log={}}
  save(){try{localStorage.lipAudio=JSON.stringify({sfx:this.sfxOn,music:this.musicOn})}catch(e){}}
  start(ctx){                                               // must be called from a click
    if(this.ctx){this.ctx.resume?.();return}
    const c=this.ctx=ctx||new(window.AudioContext||window.webkitAudioContext)();if(!ctx)c.resume();
    const gain=(v,to)=>{const g=c.createGain();g.gain.value=v;g.connect(to);return g},filt=(type,f,q,to)=>{const b=c.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;b.connect(to);return b};
    this.gain=gain;this.filt=filt;
    const lim=c.createDynamicsCompressor();lim.threshold.value=-10;lim.knee.value=8;lim.ratio.value=12;lim.attack.value=.003;lim.release.value=.18;lim.connect(c.destination);
    this.sfx=gain(this.sfxOn?.9:0,lim);this.music=gain(this.musicOn?.33:0,lim);this.tone=filt('lowpass',16000,.4,this.music);
    const buf=(sec,f)=>{const b=c.createBuffer(1,Math.ceil(sec*c.sampleRate),c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=f(i/c.sampleRate,i);return b};
    this.white=buf(2,()=>rnd());
    // soft pink-ish noise with its ends crossfaded, so the loop has no click
    {const N=6*c.sampleRate|0,X=c.sampleRate/2|0,raw=new Float32Array(N+X);let a=0,b=0,e=0;for(let i=0;i<N+X;i++){const w=rnd();a=.997*a+w*.029;b=.985*b+w*.032;e=.95*e+w*.048;raw[i]=(a+b+e+w*.02)*.27}
     this.pink=c.createBuffer(1,N,c.sampleRate);const d=this.pink.getChannelData(0);for(let i=0;i<N;i++){const k=i<X?i/X:1;d[i]=i<X?raw[i]*Math.sqrt(k)+raw[N+i]*Math.sqrt(1-k):raw[i]}}
    // spring-style reverb for the guitar, a wet boxy one for the barrel
    const verb=(sec,decay,drip,to,v)=>{const n=c.createConvolver();n.buffer=buf(sec,t=>rnd()*Math.exp(-t*decay)*(1+drip*Math.sin(2*Math.PI*(9*t+60*t*t))));n.connect(gain(v,to));return n};
    this.spring=verb(1.6,3.2,.8,this.tone,.34);this.cave=verb(1.1,4.5,0,this.sfx,.5);
    const loop=(type,f,q)=>{const s=c.createBufferSource();s.buffer=this.pink;s.loop=true;const g=gain(0,this.sfx),b=filt(type,f,q,g);s.connect(b);s.start(0,Math.random()*5);return{g,b}};
    this.bed=loop('lowpass',520,.3);this.roar=loop('lowpass',240,.8);this.hiss=loop('highpass',2600,.4);this.wind=loop('bandpass',500,.9);this.tube=loop('bandpass',330,2.2);this.tube.g.connect(this.cave);
    this.plucks={};this.bar=0;this.step=0;this.next=c.currentTime+.12;this.heat=0;this.playing=false}
  toggle(k){this[k+'On']=!this[k+'On'];this.save();if(this.ctx)(k==='sfx'?this.sfx:this.music).gain.setTargetAtTime(this[k+'On']?(k==='sfx'?.9:.33):0,this.ctx.currentTime,.05)}
  // ---- music ----
  pluck(m,bright){const key=m+(bright?'b':'d');if(this.plucks[key])return this.plucks[key];   // Karplus-Strong string
    const c=this.ctx,sr=c.sampleRate,P=sr/hz(m)-.2,n=Math.floor(P),fr=P-n,len=sr*1.5|0,b=c.createBuffer(1,len,sr),d=b.getChannelData(0);let lp=0;
    for(let i=0;i<=n;i++){lp+=(rnd()-lp)*(bright?.75:.28);d[i]=lp}
    for(let i=n+1;i<len;i++){const a=d[i-n],z=d[i-n-1];const y=a+(z-a)*fr,y2=i>n+1?d[i-n-1]:y;d[i]=(y*.62+y2*.38)*(bright?.9965:.9975)}
    let peak=0;for(let i=0;i<len;i++)peak=Math.max(peak,Math.abs(d[i]));for(let i=0;i<len;i++)d[i]*=(1-i/len)/(peak||1);return this.plucks[key]=b}
  note(m,t,dur,v,to,bright=true,bend=0){const c=this.ctx,s=c.createBufferSource(),g=c.createGain();s.buffer=this.pluck(m,bright);if(bend){s.playbackRate.setValueAtTime(1-bend,t);s.playbackRate.linearRampToValueAtTime(1,t+.07)}
    g.gain.setValueAtTime(v,t);g.gain.setValueAtTime(v,t+Math.max(.02,dur-.04));g.gain.linearRampToValueAtTime(0,t+dur+.05);s.connect(g);for(const x of[].concat(to))g.connect(x);s.start(t);s.stop(t+dur+.1)}
  hit(kind,t,v=1){const c=this.ctx,g=c.createGain();
    if(kind==='kick'||kind==='tom'){const x=c.createOscillator(),f=kind==='kick'?[135,46]:[190,85];x.frequency.setValueAtTime(f[0],t);x.frequency.exponentialRampToValueAtTime(f[1],t+.09);g.gain.setValueAtTime(.85*v,t);g.gain.exponentialRampToValueAtTime(.001,t+.24);x.connect(g).connect(this.tone);x.start(t);x.stop(t+.26);return}
    const s=c.createBufferSource();s.buffer=this.white;const[type,f,q,vol,len]=kind==='snare'?['bandpass',2100,.5,.55,.15]:kind==='open'?['highpass',7000,.5,.13,.26]:kind==='crash'?['highpass',4200,.4,.26,1.3]:['highpass',8500,.5,.13,.045];
    const b=c.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;g.gain.setValueAtTime(vol*v,t);g.gain.exponentialRampToValueAtTime(.001,t+len);s.connect(b).connect(g).connect(this.tone);if(kind==='snare'){g.connect(this.spring);const x=c.createOscillator(),k=c.createGain();x.type='triangle';x.frequency.setValueAtTime(230,t);x.frequency.exponentialRampToValueAtTime(160,t+.08);k.gain.setValueAtTime(.3*v,t);k.gain.exponentialRampToValueAtTime(.001,t+.1);x.connect(k).connect(this.tone);x.start(t);x.stop(t+.12)}
    s.start(t,Math.random());s.stop(t+len+.02)}
  schedule(until){if(this.next<this.ctx.currentTime-.1)this.next=this.ctx.currentTime+.05;while(this.next<until){const t=this.next,i=this.step,form=this.bar%48,b=form%16,ch=CHORDS[b],pass=form/16|0,fillBar=b===7||b===15,E8=EIGHTH;
      if(this.playing||pass===0){}
      if(this.playing){
        // surf beat, with a tom fill at the end of each eight bars
        if(fillBar&&i>=4){this.hit(i%2?'snare':'tom',t,.75+.06*i);if(i>5)this.hit('tom',t+E8/2,.8)}
        else{if(i===0||i===4||(i===5&&b%4===2))this.hit('kick',t);if(i===2||i===6)this.hit('snare',t);if(i===3)this.hit('snare',t,.7)}
        this.hit(i===7&&b%2?'open':'hat',t,i%2?.7:1);if(this.heat>1)this.hit('hat',t+E8/2,.55);if(i===0&&(b===0||b===8))this.hit('crash',t,.9);
        this.note(ch[0]-(ch[0]>45?12:0)+[0,0,7,0,12,7,0,7][i],t,E8*.92,.62,this.tone,false)}
      if(i%2||!this.playing&&i%4===0)for(const m of ch.slice(1))this.note(m,t+(m%3)*.004,this.playing?E8*.5:E8*3,this.playing?.10:.13,[this.tone,this.spring]);
      const n=LEAD[b][i];
      if(n>0&&(this.playing?!(pass===1&&b<4):b<8)){let d=1;while(i+d<8&&LEAD[b][i+d]===o)d++;const to=[this.tone,this.spring],v=this.playing?.30:.16,m=n-(this.playing&&pass===1&&b<8?12:0);
        if(this.playing&&pass===2&&d===1&&b<8)for(let k=0;k<2;k++)this.note(m,t+k*E8/2,E8/2,v*.85,to);                    // double picking on the last time round
        else this.note(m,t,d*E8,v,to,true,d>2?.055:0)}
      this.next+=E8;if(++this.step===8){this.step=0;this.bar++}}}
  begin(){if(!this.ctx)return;this.playing=true;this.bar=0;this.step=0;this.next=this.ctx.currentTime+.1}
  finish(){this.playing=false;if(this.ctx){this.hit('crash',this.ctx.currentTime,.8);this.bar=0;this.step=0;this.next=this.ctx.currentTime+1.2}}
  // ---- effects ----
  burst(type,f0,f1,q,v,len,attack=.01,to=this.sfx,pan=0,t=this.ctx.currentTime){v*=2;const c=this.ctx,s=c.createBufferSource(),b=c.createBiquadFilter(),g=c.createGain(),p=c.createStereoPanner();s.buffer=this.white;s.loop=true;b.type=type;b.Q.value=q;b.frequency.setValueAtTime(f0,t);b.frequency.exponentialRampToValueAtTime(f1,t+len);
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+attack);g.gain.exponentialRampToValueAtTime(.0008,t+len);p.pan.value=pan;s.connect(b).connect(g).connect(p).connect(to);s.start(t,Math.random()*1.5);s.stop(t+len+.02)}
  beep(type,f0,f1,v,len,t=this.ctx.currentTime,to=this.sfx,pan=0){v*=1.5;const c=this.ctx,x=c.createOscillator(),g=c.createGain(),p=c.createStereoPanner();x.type=type;x.frequency.setValueAtTime(f0,t);x.frequency.exponentialRampToValueAtTime(f1,t+len);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+.008);g.gain.exponentialRampToValueAtTime(.0008,t+len);p.pan.value=pan;x.connect(g).connect(p).connect(to);x.start(t);x.stop(t+len+.02)}
  play(name,a=1,b=0){this.log[name]=(this.log[name]||0)+1;if(!this.ctx||!this.sfxOn)return;const t=this.ctx.currentTime;
    if(name==='launch'){this.burst('bandpass',500,2600,.7,.5*a,.5,.05);this.burst('highpass',3000,1500,.4,.28*a,.6)}
    else if(name==='hop')this.burst('bandpass',700,1700,.7,.75,.28);
    else if(name==='land'){this.beep('sine',120,45,.55*a,.22);this.burst('lowpass',2600,350,.5,.6*a,.5);this.burst('highpass',2500,5000,.4,.22*a,.7,.03)}
    else if(name==='trick'){const n=[0,3,5,7,10,12,15,17][Math.min(b,8)-1]||0;[0,7,12].forEach((k,i)=>this.beep('triangle',hz(69+n+k),hz(69+n+k),.15,.30,t+i*.065,this.sfx))}
    else if(name==='sketchy')[0,-2].forEach((k,i)=>this.beep('triangle',hz(67+k),hz(66+k),.13,.2,t+i*.1));
    else if(name==='kick')this.burst('bandpass',900,3200,1.5,.6,.28,.08);
    else if(name==='wipe'){this.beep('sine',150,38,.7,.45);this.burst('lowpass',3800,240,.4,.95,1.4,.015);this.burst('lowpass',500,130,1,.8,1.9,.35);for(let i=0;i<9;i++){const f=260+Math.random()*420;this.beep('sine',f,f*1.7,.07,.09,t+.45+i*.11+Math.random()*.06)}}   // bubbles
    else if(name==='hit')this.beep('triangle',190,60,.6,.2);
    else if(name==='warn')[0,.13].forEach(d=>this.beep('square',hz(81),hz(81),.10,.09,t+d));
    else if(name==='stroke')this.burst('bandpass',500,1300,.8,.30,.34,.08,this.sfx,a);
    else if(name==='gull'){const n=2+Math.floor(Math.random()*3);for(let i=0;i<n;i++){const f=1150+Math.random()*300,d=i*.27+Math.random()*.03;this.beep('sawtooth',f,f*1.35,.055*a,.07,t+d,this.cave,b);this.beep('sawtooth',f*1.35,f*.72,.06*a,.2,t+d+.055,this.sfx,b)}}
    else if(name==='barrel')this.burst('lowpass',300,1400,.8,.5,.9,.4);
    else if(name==='boost'){this.burst('bandpass',500+b*900,1500+b*1800,.9,.32,.28);this.beep('triangle',hz(45+b*19),hz(52+b*19),.10,.16)}
    else if(name==='heart'){this.beep('sine',74,44,.42*a,.16);this.beep('sine',62,38,.34*a,.18,t+.17)}
    else if(name==='bite'){this.burst('lowpass',900,120,.9,1,.5);this.beep('square',95,34,.4,.22);this.burst('highpass',1800,5000,.6,.5,.12,.005)}
    else if(name==='giant'){this.beep('sawtooth',hz(33),hz(33),.16,1.5,t,this.cave);this.beep('sine',hz(33),hz(32),.3,1.6);this.burst('lowpass',160,520,.8,.55,2.2,1.1)}
    else if(name==='end')[0,4,7,12].forEach((k,i)=>this.beep('triangle',hz(69+k),hz(69+k),.13,.6,t+i*.1));
    else if(name==='go')[0,7].forEach((k,i)=>this.beep('triangle',hz(69+k),hz(69+k),.13,.2,t+i*.09))}
  // called every frame with what the game is doing
  update(q){if(!this.ctx)return;const c=this.ctx,t=c.currentTime,set=(p,v,k=.12)=>p.setTargetAtTime(v,t,k),under=q.under,air=q.air;
    set(this.bed.g.gain,.20);set(this.roar.g.gain,(q.on?.16+.05*q.H:.2)*q.near*(air?.55:1));set(this.roar.b.frequency,170+q.near*150+q.H*14);
    set(this.hiss.g.gain,q.scrape>.3?.30:q.ride?Math.min(.30,.012*q.v*(.18+Math.abs(q.turn)*.45)):q.slide?.26:0,.05);set(this.hiss.b.frequency,q.scrape>.3?1900:q.slide?1500:2600);
    set(this.wind.g.gain,q.on?Math.min(.4,(air?.15:.02)+q.v*q.v*.00035):.02);set(this.wind.b.frequency,320+q.v*26+(air?250:0));set(this.tube.g.gain,q.barrel?.9:0,.2);
    set(this.tone.frequency,under?320:q.barrel?1500:16000,under?.05:.18);this.heat=q.combo;
    this.schedule(t+(document.hidden?1.2:.22))}
}
