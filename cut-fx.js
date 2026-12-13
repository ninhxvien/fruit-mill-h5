// Fruit Mill • presentation of a confirmed split. No input, timers, audio, or physics.
(()=>{'use strict';
const LIMIT=224, LINES=10, shards=[], flashes=[], atlas=new Map();
const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v));
const palette={
 // flesh: shadow, body, highlight; peel: shadow, body, pith
 melon:  ['#a20b27','#ff2143','#ff746e','#137032','#68c924','#c8ff90'],
 apple:  ['#ca7926','#ffcf68','#fff2bc','#9e0c1b','#fa3638','#ffca89'],
 orange: ['#cf5405','#ff9906','#ffe95c','#bf4505','#fd8112','#ffedb2'],
 lime:   ['#6ba923','#c3ee33','#f7ffb0','#378516','#89d319','#eeffac'],
 lemon:  ['#dfa513','#ffe837','#fffabe','#ec8b03','#ffc714','#fffbd1'],
 sugar:  ['#a65008','#ffb226','#ffed95','#bc6611','#ffce4c','#fffce9']
};
const typeKeys=['pulp','peel','juice','seed','crystal'];
let low=false,salt=0;
function clear(){shards.length=flashes.length=salt=0;low=false;}
function motion(r){
 if(!!r!==low){clear();low=!!r;}
}
// Small procedurally drawn sprites are reusable at all zooms, with no filters
// and no per-frame path tessellation for the chips. At most 6×5×2 sprites.
function texture(kind,type,alt){
 const key=kind+type+alt;
 if(atlas.has(key))return atlas.get(key);
 const img=document.createElement('canvas');img.width=img.height=32;
 const d=img.getContext('2d');d.translate(16,16);
 const [lo,mid,hi,skin,rind,pith]=palette[kind];
 function shape(points,paint){
  d.fillStyle=paint;d.beginPath();d.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)d.lineTo(points[i],points[i+1]);
  d.closePath();d.fill();
 }
 function oval(x,y,a,b,paint){
  d.fillStyle=paint;d.beginPath();d.ellipse(x,y,a,b,-.2,0,Math.PI*2);d.fill();
 }
 if(type==='juice'){
  const g=d.createRadialGradient(2,-4,.2,1,0,14);
  g.addColorStop(0,hi);g.addColorStop(.42,mid);g.addColorStop(1,lo);
  d.fillStyle=g;d.beginPath();d.moveTo(-15,0);
  d.bezierCurveTo(-5,-2,-2,-10,7,-8);d.bezierCurveTo(18,-6,16,9,5,9);
  d.bezierCurveTo(-2,9,-4,3,-15,0);d.fill();
  oval(5,-4,3.9,1.9,'#fffde8ee');
 }else if(type==='peel'){
  shape([-15,-6,-4,-8,12,-4,14,5,4,9,-12,4],skin);
  shape([-15,-6,-4,-8,12,-4,14,2,2,5,-12,2],rind);
  shape([-15,-6,-4,-8,12,-4,9,-1,-2,-3,-14,-2],pith);
 }else if(type==='seed'){
  d.fillStyle='#351324';d.beginPath();d.moveTo(-14,0);
  d.quadraticCurveTo(10,-17,14,0);d.quadraticCurveTo(10,17,-14,0);d.fill();
  oval(4,-3,3.8,1.5,'#ffe8b9b5');
 }else if(type==='crystal'){
  shape([-13,-3,-7,-12,9,-10,14,3,0,14,-9,8],lo);
  shape([-13,-3,0,-6,14,3,0,14],mid);
  shape([-13,-3,-7,-12,9,-10,0,-6],pith);
  shape([0,-6,9,-10,14,3],hi);
 }else{
  // Uneven pulp with a light-catching split face.
  shape([-14,-5,-6,-12,7,-11,13,-3,11,9,-2,13,-12,7],lo);
  shape([-14,-5,-6,-12,7,-11,13,-3,6,6,-4,10,-12,7],alt?hi:mid);
  shape([-14,-5,-6,-12,7,-11,3,-5,-10,-2],alt?'#fffde586':hi);
  shape([7,-11,13,-3,6,6,2,-5],alt?mid:'#ffe3bf40');
 }
 atlas.set(key,img);return img;
}
function burst(e,reduce){
 motion(reduce);
 const kind=e?.origin?.kind;
 if(!Object.hasOwn(palette,kind)||!Array.isArray(e.line)||e.line.length<2)return;
 const [a,b]=e.line,dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy);
 if(!Number.isFinite(L)||L<.5)return;
 // Real contacts are ordered by the blade. Never extend an infinite slash.
 const tx=dx/L,ty=dy/L,nx=-ty,ny=tx;
 if(flashes.length===LINES)flashes.shift();
 flashes.push({x:a.x,y:a.y,L,angle:Math.atan2(dy,dx),age:0,life:low?.055:.084,
  width:clamp((e.clearance||2)*.66,.55,1.75)});
 if(low)return;
 let seed=(Math.round(97*a.x+263*a.y+59*b.x+71*b.y)^Math.imul(++salt,0x8736291))>>>0;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const dry=kind==='sugar',melon=kind==='melon',apple=kind==='apple',citrus=!dry&&!melon&&!apple;
 const v=e.ratios;
 const balance=Number.isFinite(v?.[0])&&Number.isFinite(v?.[1])?
  Math.sqrt(clamp(2*Math.min(v[0],v[1])/Math.max(.0001,v[0]+v[1]))):1;
 const scale=clamp(.64+L/340,.62,1.16)*(.84+.16*balance);
 // Density follows the *new chord*, not the full parent, on offcuts and recuts.
 const count=clamp(Math.round((8+.68*L)*(.60+.40*balance)*(dry?.60:1)),7,110);
 if(shards.length+count>LIMIT)shards.splice(0,shards.length+count-LIMIT);
 for(let i=0;i<count;i++){
  const slot=i/count,roll=rand(),far=i%3===1;
  const type=dry?'crystal':(melon&&i%23===5)?'seed':
    roll<(melon?.16:apple?.14:.11)?'peel':roll<(citrus?.67:.47)?'juice':'pulp';
  const peel=type==='peel',drop=type==='juice',big=type==='seed'||peel;
  // A cut emits at the midpoint first; the second and third, weaker spits (50
  // and 100 ms), come from farther along the exposed face. No free-air source.
  const delay=slot<.56?0:slot<.84?.05:.1;
  const u=clamp((peel?.83:.56+delay*.92)+(rand()+rand()-1)*(peel?.23:.20),.07,.98);
  const channel=(rand()+rand()-1)*.8,dx0=a.x+u*dx+nx*channel,dy0=a.y+u*dy+ny*channel;
  const power=scale*(dry?.65:1)*(1-.85*delay);
  const forward=(210+rand()*474+(drop?98:peel?36:44))*power;
  const radial=(rand()+rand()-1)*(dry?280:260)*power;
  const vx=tx*forward+nx*radial,vy=ty*forward+ny*radial;
  const radius=scale*(far?.76:1)*(big?2.6+rand()*2:drop?1.44+rand()*1.68:2.15+rand()*2.05);
  const angle=Math.atan2(vy,vx);
  shards.push({kind,type,far,drop,age:-delay,life:.30+rand()*.23+(big?.046:0),
   x:dx0,y:dy0,dx0,dy0,vx,vy,angle,spin:(rand()-.5)*24,rot:angle,
   drag:drop?3.1:big?1.65:2.4,gravity:(dry?1240:985)*(rand()*.34+.86),
   radius,alpha:delay?0:far?.74:1,stretch:drop?1.48:1,
   sprite:texture(kind,type,type==='pulp'&&rand()<.25?1:0)});
 }
}
function update(dt,reduce){
 motion(reduce);
 if(!(dt>0))return;
 let w=0;
 for(const f of flashes)if((f.age+=dt)<f.life)flashes[w++]=f;
 flashes.length=w;w=0;
 for(const p of shards){
  const t=p.age+=dt;if(t>=p.life)continue;
  if(t>=0){
   // Closed-form drag and gravity keep trajectory independent of refresh rate.
   const decay=Math.exp(-p.drag*t),advance=(1-decay)/p.drag;
   p.x=p.dx0+p.vx*advance;p.y=p.dy0+p.vy*advance+.5*t*t*p.gravity;
   const fall=p.vy*decay+p.gravity*t,drift=p.vx*decay;
   p.rot=p.drop?Math.atan2(fall,drift):p.angle+t*p.spin;
   p.stretch=p.drop?1+.65*decay:1;
   const edge=clamp(Math.min((p.y-95)/15,(675-p.y)/18,p.x/10,(420-p.x)/10));
   p.alpha=edge*(p.far?.74:1)*clamp((1-t/p.life)*3.3);
  }
  shards[w++]=p;
 }
 shards.length=w;
}
function paint(c){
 if(!flashes.length&&!shards.length)return;
 c.save();c.beginPath();c.rect(0,94,420,582);c.clip();
 for(const f of flashes){
  const u=f.age/f.life;
  c.save();c.translate(f.x,f.y);c.rotate(f.angle);
  c.globalAlpha=(low?.68:.99)*(1-u*u);
  const w=f.width*.5*(low?.75:1-u*.56),L=f.L;
  // The short reflected light is confined to the split plane and fades
  // before the exposed sides rotate open. The host owns the moving blade.
  c.fillStyle='#fcffff';c.beginPath();c.moveTo(0,0);
  c.quadraticCurveTo(L*.63,-2*w,L,0);c.quadraticCurveTo(L*.63,2*w,0,0);c.fill();
  c.restore();
 }
 for(let layer=0;layer<2;layer++){
  for(const p of shards){
   if(p.far!==(layer===0)||p.alpha<=0)continue;
   const r=p.radius*clamp(1.42-.9*p.age/p.life,.5,1);
   c.save();c.globalAlpha=p.alpha;c.translate(p.x,p.y);c.rotate(p.rot);
   c.drawImage(p.sprite,-r*p.stretch,-r,2*r*p.stretch,2*r);c.restore();
  }
 }
 c.restore();
}
function snapshot(){
 const types=Object.fromEntries(typeKeys.map(t=>[t,0]));
 const kinds=Object.fromEntries(Object.keys(palette).map(t=>[t,0]));
 let visible=0,youngest=1;
 for(const p of shards)if(p.alpha>0){visible++;types[p.type]++;kinds[p.kind]++;youngest=Math.min(youngest,p.age);}
 const active=!!(flashes.length+shards.length);
 return {particles:shards.length,visible,flashes:flashes.length,active,types,kinds,
  phase:flashes.length?'flash':!active?'idle':youngest<.125?'jet':'fall',
  reduced:low,hairlineOnly:low&&flashes.length>0};
}
window.CutFX=Object.freeze({clear,update,burst,paint,snapshot});
})();
