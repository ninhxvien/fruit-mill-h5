// Fruit Mill / one-shot foley. No files to fetch, no play on load, no frame timers.
// Drawings, particles, sound and score all consume the same confirmed game events.
(()=>{
'use strict';
const SR=24000,TAU=Math.PI*2,MAX=10,cache=new Map(),active=new Set();
let ac=null,output=null,enabled=true,resuming=false,unsupported=false,peak=0,last=null;
let gates=Object.create(null),serial=0,resetId=0;
const counts={bladeStart:0,split:0,contact:0,grind:0,metal:0,shatter:0,miss:0,won:0,lost:0,undo:0,enabled:0};
const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v));
const pan=x=>clamp(((Number.isFinite(x)?x:210)-210)*.0016,-.30,.30);

// Build a small mono buffer only once per timbre. Envelope, transient, body and
// tail share the same sample clock and occupy exactly ONE playback voice.
function make(key){
 if(cache.has(key))return cache.get(key);
 const length=key==='won'?.80:key==='lost'?.53:key.startsWith('press')?.36:key==='glass'?.34:key==='steel'?.34:.24;
 const buf=ac.createBuffer(1,Math.ceil(SR*length),SR),data=buf.getChannelData(0);
 let seed=74791253;
 for(const code of key)seed=(Math.imul(16777619,seed)^code.charCodeAt(0))>>>0;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const toIndex=t=>Math.round(SR*t);
 // A damped mode with exponential frequency glide. A weak upper partial keeps
 // the weight of a low hit audible on a phone without relying on sub-bass.
 function mode(start,dur,f0,f1,level,harm=.15,attack=.0013,fall=5.2){
  const a=toIndex(start),n=Math.min(data.length-a,toIndex(dur)),step=Math.pow(f1/f0,1/n);
  let ph=0,hz=f0*TAU/SR;
  for(let i=0;i<n;i++){
   const env=Math.min(1,i/(SR*attack))*Math.exp(-fall*i/n)*Math.min(1,(n-i)/72);
   data[a+i]+=level*env*(Math.sin(ph)+harm*Math.sin(2.017*ph));
   ph+=hz;hz*=step;
  }
 }
 // Seeded, swept bandpass noise: one filtered puff or many tiny cracked fibers.
 function friction(start,dur,f0,f1,amp,q=1.2,attack=.002,fall=4.7){
  const a=toIndex(start),n=Math.min(data.length-a,toIndex(dur)),step=Math.pow(f1/f0,32/n);
  let x1=0,x2=0,y1=0,y2=0,b0=0,a1=0,a2=0;
  for(let i=0;i<n;i++){
   if(!(i&31)){
    const w=TAU*f0/SR,alpha=Math.sin(w)/(2*q),d=1/(1+alpha);
    b0=alpha*d;a1=2*Math.cos(w)*d;a2=(alpha-1)*d;f0*=step;
   }
   const x=random()*2-1,y=b0*(x-x2)+a1*y1+a2*y2;
   data[a+i]+=amp*y*Math.min(1,i/(SR*attack))*Math.exp(-fall*i/n)*Math.min(1,(n-i)/90);
   x2=x1;x1=x;y2=y1;y1=y;
  }
 }
 function juice(t,n,level,pitch=1){
  for(let i=0;i<n;i++){
   const u=random(),f=(415+random()*910)*pitch;
   mode(t+u*.116,.013+.031*random(),f,f*(1.3+.82*random()),level*(.45+.55*random())*(1-.62*u),.06,.00095,4.1);
  }
 }
 function crack(t,n,level,pitch=1){
  for(let i=0;i<n;i++){
   const u=random(),f=(1400+random()*2700)*pitch;
   friction(t+u*.087,.012+.019*random(),f,f*.56,level*(.6+.4*random())*(1-.46*u),1.03,.0007,4);
  }
 }
 function bell(t,f,amp,dur){
  mode(t,dur,f*1.009,f*.998,amp,.11,.004,4.6);
  mode(t,dur*.52,f*2.69,f*2.65,amp*.21,.02,.0018,6.3);
  mode(t+.009,dur*.92,f*1.004,f*1.003,amp*.20,.03,.005,4.0);
 }
 if(key==='air'){
  friction(0,.114,1080,3490,.56,.78,.038,1.9);
  friction(.024,.107,3360,800,.19,.88,.014,2.8);
 }else if(key.startsWith('slice')){
  const crisp=key==='slice-apple',melon=key==='slice-melon',dry=key==='slice-sugar';
  // A sharp peel tear leads into a rounder pressure release; the bright
  // liquid tail lasts longer than the transient without increasing peak gain.
  friction(0,.097,5430,2130,.74,.94,.018,3.45);
  friction(.007,.114,dry?3420:2150,640,.52,.87,.022,3.6);
  friction(.018,.141,740,205,.42,1.21,.015,3.82);
  mode(.019,.108,dry?393:melon?195:260,dry?192:melon?83:126,.101,.22,.0025,4.7);
  if(dry){
   crack(.006,19,.365,1.55);
   mode(.014,.109,1720,1565,.081,.2);
   mode(.051,.125,2430,2200,.053,.08);
  }else{
   // Bursts of successively smaller fibers, then discrete bubble chirps
   // and scattered mist. Citrus has a brighter spray and less rind impact.
   crack(.008,crisp?17:11,crisp?.31:.244,crisp?1.47:1.30);
   friction(.034,.131,crisp?2160:1280,415,crisp?.30:.49,1.24,.012,3.14);
   friction(.055,.134,7950,4310,crisp?.29:.33,1.24,.016,3.12);
   friction(.075,.185,4940,2620,.255,1.04,.018,3.37);
   for(let i=0;i<26;i++){
    const u=random(),f=2600+random()*5230;
    friction(.047+.183*u,.008+random()*.021,f,f*.76,(.13+.24*random())*(1-.68*u),1.37,.0012,3.24);
   }
   for(let i=0;i<16;i++){
    const u=random(),f=(575+1610*random())*(melon?.78:1);
    mode(.061+u*.135,.013+random()*.026,f,f*(1.31+random()),(.040+.076*random())*(1-.60*u),.10,.0013,4.35);
   }
   if(melon)friction(.068,.142,830,531,.227,.72,.014,3.82);
   if(!crisp&&!melon)friction(.041,.147,5560,2810,.216,1.25,.022,3.22);
  }
 }else if(key.startsWith('press')){
  const wet=key==='press-wet',dry=key==='press-sugar';
  if(key==='press-bead'){
   mode(0,.071,636,382,.24,.24);mode(.024,.059,973,781,.078,.05);
   friction(0,.061,2580,610,.33,1.17,.0014);
  }else{
   // Tooth contact, three successively lighter catches, then the liquid tail.
   mode(0,.167,184,89,.30,.31,.0018,4.6);
   friction(0,.09,1870,365,.54,.87,.0014,3.6);
   for(let k=0;k<4;k++){
    const t=.019+.035*k+.0018*k*k,level=1-k*.13;
    mode(t,.078,143-6*k,94,.103*level,.48,.0038,4.1);
    friction(t,.068,wet?1230:2390,335,.42*level,.77,.0034,3.8);
   }
   if(wet){
    juice(.045,16,.049,.78);
    friction(.048,.231,975,274,.75,.74,.018,3.4);
    mode(.128,.092,316,692,.041,.17);
    juice(.148,6,.026,.68);
   }else{
    crack(.025,dry?15:8,.29,dry?1.18:.8);
    if(!dry){mode(.012,.236,698,574,.13,.15);mode(.027,.169,1710,1420,.067,.14);}
   }
  }
 }else if(key==='glass'){
  friction(0,.135,4650,1650,.55,.82,.001,4.8);
  mode(0,.078,1250,529,.2,.06);
  for(let j=0;j<6;j++){
   const f=1240+random()*2315;
   mode(.002+random()*.055,.112+.128*random(),f,f*.96,.081,.068,.0015,5.6);
  }
 }else if(key==='steel'){
  friction(0,.074,4040,870,.58,.78,.001);
  mode(0,.177,374,261,.29,.34);
  mode(.004,.226,819,785,.145,.2);
  mode(.002,.285,1685,1633,.066,.018,.0009,6.2);
 }else if(key.startsWith('touch')){
  const peg=key==='touch-peg',soft=key==='touch-piece';
  mode(0,.106,soft?212:peg?405:278,soft?107:peg?216:123,.28,.29,.0018,5.6);
  mode(.003,.100,soft?382:peg?934:521,soft?302:peg?868:409,.077,.04);
  friction(.001,.082,soft?880:1830,320,.45,1.28,.0017,4);
 }else if(key==='miss'){
  mode(0,.129,310,152,.28,.095,.004,4.5);friction(0,.076,460,341,.27,1.04,.004);
 }else if(key==='undo'){
  mode(0,.112,551,329,.21,.16,.002,4.2);
  mode(.049,.157,695,791,.15,.11,.003,4.7);
 }else if(key==='enabled'){
  bell(0,784,.26,.225);
 }else if(key==='won'){
  // One sample-accurate motif, not four independent callbacks.
  for(const [t,f,v] of [[0,523,.18],[.079,659,.16],[.164,882,.17],[.266,1046,.19]])bell(t,f,v,.32);
  bell(.271,659,.105,.44);bell(.302,1318,.07,.43);
 }else if(key==='lost'){
  mode(0,.245,392,346,.202,.17,.005,3.6);
  mode(.124,.348,293,221,.19,.18,.006,3.8);
 }
 // Remove inaudible DC energy and keep equal headroom across materials.
 let peak=1e-6,mean=0;
 for(let i=0;i<data.length;i++){
  mean+=.011*(data[i]-mean);data[i]-=mean;
  peak=Math.max(peak,Math.abs(data[i]));
 }
 for(let i=0;i<data.length;i++)data[i]=.86*data[i]/peak*Math.min(1,(data.length-i)/80);
 cache.set(key,buf);return buf;
}
function remove(v){
 active.delete(v);
 v.src.onended=null;
 try{v.src.disconnect();v.stereo?.disconnect();v.volume.disconnect();}catch{}
}
function clear(){
 resetId++;gates=Object.create(null);serial=0;last=null;
 for(const v of active){try{v.src.stop();}catch{} remove(v);}
}
function setEnabled(on){
 enabled=!!on;
 if(!enabled)clear();
 if(output)output.gain.value=enabled?.80:0;
}
function unlock(on=enabled){
 setEnabled(on);
 if(!enabled||document.hidden)return false;
 try{
  if(!ac||ac.state==='closed'){
   const Context=window.AudioContext||window.webkitAudioContext;
   if(!Context){unsupported=true;return false;}
   ac=new Context({latencyHint:'interactive'});
   output=ac.createGain();output.gain.value=.80;
   // Static soft knee has no compressor look-ahead; avoid clipping in a cascade.
   if(ac.createWaveShaper){
    const knee=ac.createWaveShaper(),curve=new Float32Array(1025);
    for(let i=0;i<curve.length;i++){
     const v=i/512-1,a=Math.abs(v);
     curve[i]=a<.52?v:Math.sign(v)*(.52+.38*Math.tanh((a-.52)/.38));
    }
    knee.curve=curve;output.connect(knee);knee.connect(ac.destination);
   }else output.connect(ac.destination);
   ac.onstatechange=()=>{if(ac.state!=='running')clear();};
  }
  if(ac.state!=='running'&&!resuming){
   resuming=true;
   Promise.resolve(ac.resume()).catch(()=>{}).finally(()=>{resuming=false;});
  }
  return true;
 }catch{resuming=false;return false;}
}
function play(name,key,volume,rate,x,delay=0,travel=null){
 // Keep a final voice for the outcome melody even in a dense last bite.
 const limit=(name==='won'||name==='lost')?MAX:(name==='metal'||name==='shatter'||name==='split')?MAX-1:MAX-2;
 if(active.size>=limit)return false;
 const src=ac.createBufferSource(),gain=ac.createGain();
 const v={src,volume:gain,stereo:null,name};
 try{
  src.buffer=make(key);src.playbackRate.value=rate;
  const now=ac.currentTime,start=now+delay;
  gain.gain.value=volume;
  src.connect(gain);
  if(ac.createStereoPanner){
   const p=v.stereo=ac.createStereoPanner();
   p.pan.setValueAtTime(pan(x),start);
   if(Number.isFinite(travel))p.pan.linearRampToValueAtTime(pan(travel),start+.105/rate);
   gain.connect(p);p.connect(output);
  }else gain.connect(output);
  active.add(v);src.onended=()=>remove(v);
  src.start(start);
  counts[name]++;peak=Math.max(peak,active.size);
  last={name,variant:key,time:now,start,volume,rate,pan:pan(x)};
  return true;
 }catch{remove(v);return false;}
}
function emit(name,e={},meta={}){
 if(!enabled||!ac||!output||ac.state!=='running'||document.hidden||!Object.hasOwn(counts,name))return false;
 const now=ac.currentTime;
 if(now<(gates[name]??-1))return false;
 const progress=clamp(meta.progress||0);
 let x=e.x??e.contactX,delay=0,travel=null,key=name,gap=.04,gain=.26,rate=1;
 // Deterministic micro-variation, independent of game RNG and reset with the run.
 const jitter=((Math.imul(serial+13,2654435761)>>>0)/4294967296-.5)*.092;
 switch(name){
  case 'bladeStart':{
   const a=e.A,b=e.B;
   x=a?.x;travel=b?.x;key='air';gain=.17;gap=.043;
   if(a&&b)rate=clamp(1.35-Math.hypot(b.x-a.x,b.y-a.y)*.0012,.73,1.25);
   break;
  }
  case 'split':{
   const mat=e.origin?.kind??e.kind;
   key='slice-'+(['melon','apple','sugar'].includes(mat)?mat:'citrus');
   const t=e.ratios,L=clamp((e.seamLength||95)/174);
   const balance=Number.isFinite(t?.[0])&&Number.isFinite(t?.[1])?
    Math.sqrt(clamp(2*Math.min(t[0],t[1])/Math.max(.0001,t[0]+t[1]))):.77;
   gain=.37+.17*L+.092*balance;
   rate=1.10-L*.16+jitter+(mat==='lime'?.112:mat==='orange'?-.047:0);
   const a=e.line?.[0],b=e.line?.[1];if(a&&b){x=.4*a.x+.6*b.x;travel=b.x;}
   gap=.023;break;
  }
  case 'contact':{
   // Only per-fragment PRE-solve closing + POST-solve strength from settleContact.
   // Never use ongoing support pressure, tap coordinates or raw impact callbacks.
   if(!(e.closing>.82&&e.strength>.76)||!['wall','peg','piece'].includes(e.kind))return false;
   const mag=clamp((Math.min(e.closing,1.55*e.strength)-.8)/5);
   key='touch-'+e.kind;gain=.106+.158*Math.sqrt(mag);
   rate=1.14-.26*mag+jitter+(e.material==='sugar'?.19:e.material==='melon'?-.098:0);
   gap=.077;break;
  }
  case 'grind':{
   const m=clamp(e.weight??.5,.12,1.18),bead=e.kind==='bead';
   key='press-'+(bead?'bead':e.kind==='metal'?'steel':e.kind==='sugar'?'sugar':'wet');
   gain=bead?.19:.319+.224*m;
   rate=bead?.91+progress*.34+jitter:1.14-.21*m+jitter+.07*progress;
   gap=bead?.077:.052;break;
  }
  case 'shatter':key='glass';gap=.061;gain=.43;rate=1.06+jitter;break;
  case 'metal':key='steel';gap=.088;gain=.425;rate=1+jitter;break;
  case 'miss':gain=.226;gap=.118;break;
  case 'undo':gain=.259;gap=.085;break;
  case 'enabled':gain=.224;break;
  case 'won':gain=.49;delay=meta.reduce?.065:.184;gap=.83;break;
  case 'lost':gain=.338;delay=.038;gap=.49;break;
 }
 let ok=false;
 try{ok=play(name,key,gain,rate,x,delay,travel);}catch{}
 if(ok){serial++;gates[name]=now+gap;}
 return ok;
}
// Existing host calls clear on pause/visibility changes. Pagehide covers bfcache.
window.addEventListener('pagehide',clear);
const snapshot=()=>({state:ac?.state||(unsupported?'unavailable':'off'),enabled,voices:active.size,
 peak,limit:MAX,counts:{...counts},cache:cache.size,resetId,last:last?{...last}:null});
window.MillAudio=Object.freeze({unlock,setEnabled,clear,emit,snapshot});
})();
