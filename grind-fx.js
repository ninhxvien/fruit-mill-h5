/* Fruit Mill • presentation only. All quantities in board pixels and seconds.
   A physics event arrives once, with a final transform. Never hold the Planck body.
   Intake: preserve the rotating shell, feed behind the teeth, expel pulp from the moving section. */
(()=>{
'use strict';
const G=Mill.GRINDER,TAU=Math.PI*2,lim=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),
 smooth=t=>lim(t)*lim(t)*(3-2*lim(t)),lerp=(a,b,f)=>a+(b-a)*f;
const drops=[],hits=[],flashes=[],wheels=Array.from({length:8},()=>({phase:0,speed:0,dy:0,vel:0}));
// Outer, body, highlight, rind or chip, special.
const colors={
 melon:['#c62343','#ff4053','#ffc2ac','#55bf34','#5c1226'],
 apple:['#c33525','#ff6143','#ffe8a1','#c3292a','#702c15'],
 orange:['#ed6103','#ffac0f','#fff391','#ff7923','#ee5108'],
 lemon:['#dfa201','#ffdc15','#fffec1','#e6ef3e','#f4b500'],
 lime:['#67ad1b','#aae738','#f9ff9a','#3fab33','#cafe4f'],
 sugar:['#d86414','#ffb821','#fff4ae','#ff7031','#fc5621'],
 glass:['#007bc8','#6be2fa','#fff','#2ab0eb','#3795c0'],
 metal:['#e67813','#ffd649','#fffcd2','#f6bd42','#ff780c'],
 bead:['#228bac','#8fe4ff','#fffcca','#f29246','#788fcb']
};
const MAX_BODY=32,MAX_DROPS=112,MAX_FLASH=14;
let seed=45307,light=false,rollerTime=0,ending=-1;
function finish(){ending=0}

function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
function clear(){
 hits.length=drops.length=flashes.length=0;seed=45307;rollerTime=0;ending=-1;
 for(const w of wheels){w.phase=w.speed=w.dy=w.vel=0}
}
function compact(list,n){let count=0;for(const q of list){q.age+=n;if(q.age<q.life)list[count++]=q}list.length=count}
function update(dt,reduced){
 if(reduced!==light){clear();light=reduced}
 rollerTime+=dt;
 if(ending>=0){ending+=dt;if(ending>(light?.255:.615)){hits.length=drops.length=flashes.length=0;}}
 compact(drops,dt);compact(flashes,dt);
 for(const h of hits){
  // A finished board stops ticking; let the outgoing roll ease through the final bite.
  if(ending>=0&&h.piece.mesh)h.piece.meshBorn-=dt*90;
  if(h.piece.touchRoll)h.piece.touchRoll*=Math.exp(-7.5*dt);
  if(light||!h.wet)continue;
  while(h.next<Math.min(h.life,h.age+dt)){
   crumbs(h,h.next,h.age+dt-h.next);h.next+=.033+.014*rand();
  }
 }
 compact(hits,dt);
 if(light)return;
 for(const w of wheels){
  // Exact critical damping, independent of frame rate; the motor phase never snaps back.
  const ds=Math.exp(-13*dt),q=Math.exp(-29*dt),v=w.vel+29*w.dy;
  w.phase=(w.phase+w.speed*(1-ds)/13)%TAU;w.speed*=ds;
  w.dy=lim((w.dy+v*dt)*q,-1,3.5);w.vel=(w.vel-v*dt*29)*q;
 }
}
function flash(x,y,r,k,time){
 if(flashes.length===MAX_FLASH)flashes.shift();flashes.push({x,y,r,k,life:time,age:0});
}
function toss(k,x,y,strength,glass=false){
 if(light)return;
 const wet='melon apple orange lime lemon'.split(' ').includes(k),metal=k==='metal',bead=k==='bead';
 const palette=colors[k]||colors.orange,n=glass?13:bead?2:metal?7:Math.round(wet?7+strength*12:4+strength*10);
 for(let i=0;i<n&&drops.length<MAX_DROPS;i++){
  const side=i%2?1:-1,m=.55+strength*.45;
  const speed=(70+201*rand())*m,up=(151+245*rand())*m;
  const type=glass?'glass':metal?'spark':bead?'flake':!wet?'chip':(i%11===8?'chip':i%11===2&&k==='melon'?'seed':'juice');
  const r=(type==='juice'?.83+rand()**1.5*2.91:glass?4+rand()*7:type==='seed'?1.86:bead?1.9:wet?1.5+rand()*1.6:2.5+rand()*3.1)*m;
  const a=glass?TAU*(i/n+.02*rand()):0;
  drops.push({type,age:-(glass?0:rand()*.081),life:glass?.31+rand()*.19:bead?.13+rand()*.05:metal?.16+rand()*.1:.27+rand()*.28,
   x:x+(glass?Math.sin(a)*strength*22:side*rand()*(wet?15:6)),y:y+(glass?Math.cos(a)*strength*22:rand()*8-4),
   vx:glass?Math.sin(a)*(125+rand()*140):side*speed,vy:glass?Math.cos(a)*(168+rand()*110)-83:-up,
   spin:side*(3+rand()*12),rho:glass?890:1160,r,palette,angle:rand()*TAU});
 }
}
function shatter(e){
 const r=e.origin.r;
 flash(e.x,e.y,r,'glass',light?.11:.19);
 toss('glass',e.x,e.y,lim(r/59,.4,1.2),true);
}
function steel(e){flash(e.x,e.y,14,'metal',.13);toss('metal',e.x,e.y,.71)}
// Intake geometry lives only for the short interval between a physics capture
// and its final occlusion. No new collider or second scoring event is created.
function pose(h,t){
 const u=lim(t/h.life),turn=h.omega*(1-Math.exp(-6*t))/6+h.tip*smooth(u);
 // Preserve incoming contact velocity, then let the rollers dictate feed speed.
 const f=lim(u+h.speedBias*u*(1-u)**3);
 const dx=h.lateral*(1-Math.exp(-10*t))+(h.intake-h.a)*smooth(u)*.53;
 return {x:h.x+dx,y:h.y+h.travel*f,angle:h.angle+turn,u};
}
function section(h,p){
 // Intersection with the moving silhouette. The trail of crumbs stays on the
 // currently ingested cross-section, not a fixed fruit center or a roller hub.
 const vertices=h.outline,cs=Math.cos(p.angle),sn=Math.sin(p.angle);
 let l=Infinity,r=-Infinity,v=vertices.at(-1);
 let x0=p.x+v.x*cs-v.y*sn,y0=p.y+v.x*sn+v.y*cs-G;
 for(const q of vertices){
  const x1=p.x+q.x*cs-q.y*sn,y1=p.y+q.x*sn+q.y*cs-G;
  if((y0<=0&&y1>=0)||(y0>=0&&y1<=0)){
   const qx=y1===y0?x0:x0-(x1-x0)*y0/(y1-y0);
   l=Math.min(l,qx);r=Math.max(r,qx);
  }
  x0=x1;y0=y1;
 }
 if(r<l)return null;
 return {x:(l+r)*.5,length:r-l};
}
// Interior and peel are different materials. Apple pulp is pale gold, not red.
const pulp={
 melon:['#a21e35','#e6273f','#ff573c','#ff9076','#397d19','#7cc02e'],
 apple:['#be7638','#f5bf6a','#ffdf96','#fff6c1','#b01928','#f33034'],
 orange:['#b74a00','#f37a07','#ffb42f','#ffe29c','#e85005','#ff8712'],
 lime:['#509524','#99c935','#d6ee69','#ffffbd','#49891b','#79be28'],
 lemon:['#c88d12','#ffcc28','#ffeb6b','#fffebb','#b29e19','#dabe17']
};
function crumbs(h,t,dt){
 if(light||drops.length>=MAX_DROPS)return;
 const p=pose(h,t),cross=t?section(h,p):{x:h.a,length:2};
 if(!cross)return;
 const w=h.weight,u=p.u,span=lim(cross.length*.33,2,34);
 const strength=.66+.34*w;
 // A local jet first, then several small clusters, rather than one radial firework.
 const count=t===0?Math.round(3+5*w):Math.round((2.7+3*w)*(1.03-.38*u));
 const cx=lim(cross.x+(rand()-.5)*span,14,406);
 for(let i=0;i<count&&drops.length<MAX_DROPS;i++){
  const mode=rand(),type=h.kind==='melon'&&mode<.046?'seed':mode<.145?'peel':mode<.30?'juice':'pulp';
  const r=(type==='seed'?1.65:type==='juice'?1.15+2.35*rand():type==='peel'?1.9+2.3*rand():1.35+4.6*rand()**1.35)*strength;
  const up=(150+221*rand())*strength*(t===0?1.15:1),side=(rand()-.5)*2;
  const kick=(side*(79+103*rand())+.85*h.lateral)*(.72+.65*u);
  const gravity=1350+400*rand(),rest=(G-2-r+rand()*8);
  const flight=2*up/gravity, jump=up*(.27+.32*rand());
  drops.push({type,kind:h.kind,age:dt,life:flight+(2*jump/gravity)+.11+rand()*.12,
   x:cx+(rand()-.5)*(9+span*.81),y:rest,vx:kick,vy:-up,spin:rand()*21-10.5,
   rho:gravity,r,palette:colors[h.kind],angle:rand()*TAU,flight,jump,variant:Math.floor(rand()*4)});
 }
}
function bite(e){
 const {piece:p,x,y,angle}=e,kind=p.origin.kind,wet=!!pulp[kind];
 const weight=lim(Math.sqrt(p.area)/103,.12,1.17),dry=kind==='bead'||kind==='metal';
 // Copy only render data. In particular the true cap, stem and roll cannot
 // change into a generic flat 2D cut on the first grinder frame.
 const {origin,cut,offset,poly,area,seams,geomArea,kerf,mesh,meshRatio,meshAxis,
        meshRoll,meshBorn,meshVertices,meshCaps,stem,skin,meshOut,meshDepth,touchRoll,touchPivot}=p;
 const piece={origin,cut,offset,poly,area,seams,geomArea,kerf,mesh,meshRatio,meshAxis,
        meshRoll,meshBorn,meshVertices,meshCaps,stem,skin,meshOut,meshDepth,touchRoll,touchPivot};
 const tick=Number.isFinite(e.tick)?e.tick:(meshBorn||0)+100;
 let outline=poly;
 if(mesh&&window.MillMesh){
  const d=MillMesh.visualShift(piece,tick,light);
  outline=MillMesh.proj(piece,tick,light).silhouette.map(q=>({x:q[0]+d[0],y:q[1]+d[1]}));
  if(outline.length<3)outline=poly;
 }
 function bounds(a){
  const cs=Math.cos(a),sn=Math.sin(a);
  let low=1e4,high=-1e4,contactX=x;
  for(const q of outline){
   const py=q.x*sn+q.y*cs;
   if(py>high){high=py;contactX=x+q.x*cs-q.y*sn}
   low=Math.min(low,py);
  }
  return {top:y+low,bottom:y+high,contactX};
 }
 const bounds0=bounds(angle),height=Math.max(2,bounds0.bottom-bounds0.top);
 const a=lim(Number.isFinite(e.contactX)?e.contactX:bounds0.contactX,10,410);
 const index=1+2*lim(Math.round((a-93)/116),0,2),gap=35+58*index;
 const intake=a+lim((gap-a)*.73,-18,18),contact=lim(Math.round((a-6)/58),0,7);
 const speed=lim(Math.abs(e.vy??590)/780,.18,1.25),strength=lim(.15+weight*(.63+.38*speed),.18,1.16);
 if(!light)for(let j=0;j<8;j++){
  if(j!==contact&&j!==index&&j!==index+1)continue;
  const gain=j===contact?1:lim(1.36-Math.abs(a-6-58*j)/91,.16,1);
  const wheel=wheels[j];wheel.vel=Math.min(221,wheel.vel+strength*147*gain);
  wheel.speed=Math.min(wheel.speed+strength*13.5*gain,18);
 }
 const life=light?lim(.095+height*.00077,.1,.205):dry?.105+.11*weight:
      lim(.097+.00162*height+.112*weight,.15,.45);
 const omega=light?0:lim(e.omega||0,-5.6,5.6),tip=light?0:lim((x-a)/height*.51,-.33,.33);
 const spin=omega*(1-Math.exp(-6*life))/6+tip;
 const travel=Math.max(8,G+8-bounds(angle+spin).top+(p.stem||!p.cut&&wet?.13*origin.r:0));
 const h={piece,x,y,angle,kind,wet,weight,life,age:0,outline,a,intake,omega,tip,travel,
   speedBias:light?0:lim((e.vy||340)*life/travel-1,-.43,.72),
   lateral:light?0:lim(((e.vx||0)+omega*(G-y))*.069,-19,19),next:.038};
 if(hits.length===MAX_BODY){
  const i=hits.findIndex(h=>h.kind==='bead');if(i>=0)hits.splice(i,1);else hits.shift();
 }
 hits.push(h);
 if(light)flash(a,G+5,4+weight*5,kind,.10);
 else if(wet)crumbs(h,0,0);
 else if(!dry||drops.length<55){flash(a,G+5,8+20*weight,kind,.17);toss(kind,a,G+5,strength)}
 return {weight,wet,kind,x:a};
}
// Trace the actual upper envelope of the rotating bank. The solid portion
// above the line keeps its curvature; only material between teeth disappears.
const crest=new Float32Array(211);
function mask(c){
 crest.fill(709);
 for(let i=0;i<8;i++){
  const z=wheels[i],phase=(i%2?1:-1)*((light?0:rollerTime)*1.32+z.phase)+(i%2?.19:0);
  let lastX=0,lastY=0;
  for(let j=0;j<=40;j++){
   const k=j%4,step=(j-k)*.25+[0,.20,.70,.80][k],r=k===0||k===3?25:34;
   const u=phase+TAU*step*.1,px=6+i*58+Math.cos(u)*r,py=711+z.dy+Math.sin(u)*r;
   if(j&&px!==lastX&&Math.min(py,lastY)<709){
    const start=Math.max(0,Math.ceil(Math.min(px,lastX)*.5)),end=Math.min(210,Math.floor(Math.max(px,lastX)*.5));
    for(let n=start;n<=end;n++){
     const y=lastY+(py-lastY)*(n*2-lastX)/(px-lastX);
     if(y<crest[n])crest[n]=y;
    }
   }
   lastX=px;lastY=py;
  }
 }
 c.beginPath();c.moveTo(10,97);c.lineTo(410,97);
 for(let i=205;i>=5;i--)c.lineTo(i*2,crest[i]-.05);
 c.closePath();c.clip();
}
function feed(c,draw){
 if(!hits.length)return;
 c.save();mask(c);
 for(const h of hits){
  const p=pose(h,h.age);
  // A little compression only at the tail, while over 70% of the body has
  // already fed below the teeth. No angular crease or fading of the full object.
  const crush=h.wet&&!light?smooth((p.u-.64)/.36):0;
  if(crush){c.save();c.translate(h.intake,G);c.scale(1+.016*crush,1-.12*crush);c.translate(-h.intake,-G)}
  draw(h.piece,p.x,p.y,p.angle);
  if(crush)c.restore();
 }
 c.restore();
}
function oval(c,x,y,w,h,a,fill){if(w<=0||h<=0)return;c.beginPath();c.ellipse(x,y,w,h,a,0,TAU);c.fillStyle=fill;c.fill()}
function segment(c,x,y,a,b,w,fill){c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.lineWidth=w;c.strokeStyle=fill;c.stroke()}
const beadTextures=new Map();
function droplet(P){
 if(beadTextures.has(P))return beadTextures.get(P);
 const tile=document.createElement('canvas');tile.width=tile.height=48;
 const c=tile.getContext('2d'),b=c.createRadialGradient(31,31,0,24,24,22);
 b.addColorStop(0,'#fff1bad1');b.addColorStop(.26,P[2]+'cf');b.addColorStop(.54,P[1]+'ae');
 b.addColorStop(.82,P[0]+'dc');b.addColorStop(.97,P[0]+'ec');b.addColorStop(1,P[0]+'00');
 oval(c,24,24,22,22,0,b);oval(c,15,13,6.8,4.1,-.6,'#fffbe6e8');
 oval(c,28,9,2.1,1.7,.4,'#fff6d9b3');beadTextures.set(P,tile);return tile;
}
function burst(c,f){
 const t=f.age/f.life,u=1-t,P=colors[f.k]||colors.orange;
 c.save();c.translate(f.x,f.y);c.globalAlpha=Math.min(1,u*2);
 if(light){oval(c,0,0,f.r,f.r*.45,0,P[2]);c.restore();return}
 if(f.k==='glass'&&f.y<668){
  // A connected break pattern dissolves before the shards vanish.
  c.scale(f.r*(.92+.17*t),f.r*(.92+.17*t));c.lineCap='round';
  c.beginPath();c.arc(0,0,1,0,TAU);c.lineWidth=.034*u;c.strokeStyle='#f5ffff';c.stroke();
  for(let i=0;i<7;i++){c.rotate(TAU/7);c.beginPath();c.moveTo(.075,0);c.lineTo(.38,.09);c.lineTo(.58,-.03);c.lineTo(1,0);c.lineWidth=.029*u;c.stroke()}
 }else if(f.k==='bead'||f.k==='metal'||f.k==='sugar'||f.k==='glass'){
  for(let i=0;i<5;i++){const a=3.32+2.74*i/4,r=f.r;segment(c,Math.cos(a)*t*r,Math.sin(a)*t*r,Math.cos(a)*(t+.36)*r,Math.sin(a)*(t+.36)*r,2.5*u,P[2])}

 }
 c.restore();
}
// Small prelit faceted pulp granules. Cached material stamps cost one draw per crumb.
const chips=new Map();
function chip(d){
 const k=d.kind+d.type+d.variant;
 if(chips.has(k))return chips.get(k);
 const a=pulp[d.kind],peel=d.type==='peel',t=d.variant,
  cols=peel?[a[4],a[5],a[5],a[2]]:[a[0],a[1],a[2],a[3]];
 const tile=document.createElement('canvas');tile.width=tile.height=32;const c=tile.getContext('2d');
 c.translate(16,16);c.scale(1,peel?.62:.84+.06*t);c.rotate(t*.44);
 const poly=(color,...p)=>{c.fillStyle=color;c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();c.fill()};
 const a1=-12+t*1.6,a2=6+t*1.5,x=11+t*.61;
 poly(cols[0],-14,-2,a1,-9,3,-13,x,-7,12,7,1,12,-9,a2);
 poly(cols[1],-14,-2,a1,-9,3,-13,x,-7,8,4,-6,7);
 poly(cols[2],a1,-9,3,-13,x,-7,3,-4,-8,0,-14,-2);
 poly(cols[3],a1,-9,-2,-11.2,-5,-8.1,-11,-5.2);
 poly('#fff9dd63',x,-7,8,3,5,2,5,-4);
 chips.set(k,tile);return tile;
}

function particle(c,d){
 const t=d.age,u=t/d.life,fall=d.flight?t-d.flight:0;
 let x=d.x+t*d.vx,y=d.y+t*d.vy+.5*t*t*d.rho;
 if(fall>0){
  const j=2*d.jump/d.rho,v=Math.min(fall,j);
  x=d.x+d.vx*(d.flight+fall*.63);y=d.y-v*d.jump+.5*v*v*d.rho;
  if(fall>j)y+=Math.min(18,(fall-j)*139);
 }
 if(t<0||x<7||x>413||y>711||y<97)return;
 const r=d.r*(1-.46*u),P=d.palette;
 c.save();c.globalAlpha=lim((1-u)/.22)*(ending<0?1:lim((.607-ending)/.167));c.translate(x,y);
 if(d.type==='pulp'||d.type==='peel'){
  c.rotate(d.angle+d.spin*t);const m=r*1.36;
  c.drawImage(chip(d),-m,-m,2*m,2*m);c.restore();return
 }
 if(d.type==='juice'||d.type==='seed'){
  c.rotate(Math.atan2(fall>0?-d.jump+fall*d.rho:d.vy+t*d.rho,d.vx));
  const l=r*(1+.61*(1-u)*(1-u));
  if(d.type==='seed'){
   oval(c,0,0,l*1.22,r*.85,.41,'#401a19');oval(c,-.41*r,-.41*r,.6*r,.2*r,.45,'#ffcaafb8');
  }else c.drawImage(droplet(P),-1.15*l,-1.15*r,2.3*l,2.3*r);
 }else if(d.type==='spark'){c.rotate(Math.atan2(d.vy+t*d.rho,d.vx));oval(c,0,0,2.1*r,.38*r,0,P[2])}
 else{
  c.rotate(d.angle+d.spin*t);
  if(d.type==='glass'){
   c.beginPath();c.moveTo(-.86*r,-.42*r);c.lineTo(-.12*r,-1.21*r);c.lineTo(1.16*r,.33*r);c.lineTo(-.66*r,r);c.closePath();
   c.fillStyle='#70dffaab';c.fill();c.strokeStyle='#199adbcc';c.lineWidth=1;c.stroke();
   segment(c,-.69*r,-.44*r,-.1*r,-r,1.4,'#fff');segment(c,-.1*r,-r,.62*r,.05*r,1,'#fff');
  }else{
   c.beginPath();c.moveTo(-r,-r*.41);c.lineTo(.86*r,-.78*r);c.lineTo(r*.38,.9*r);c.lineTo(-r*.87,.77*r);c.closePath();c.fillStyle=P[3];c.fill();
   segment(c,-r*.8,-.4*r,.68*r,-.64*r,1.6,P[2]);
  }
 }
 c.restore();
}
function overlay(c){
 if(!flashes.length&&!drops.length)return;
 c.save();c.lineCap='round';c.beginPath();c.rect(12,94,396,616);c.clip();
 for(const f of flashes)burst(c,f);
 for(const d of drops)particle(c,d);
 c.restore();
}
function snapshot(){
 const h=hits[0],phase=h?(h.age<Math.min(.055,h.life*.22)?'contact':h.age<h.life*.68?'pull':'collapse'):drops.length?'debris':'idle';
 return {bites:hits.length,drops:drops.length,flashes:flashes.length,
  ages:hits.map(h=>Math.round(h.age*1e3)),maxLift:+Math.max(...wheels.map(w=>Math.abs(w.dy))).toFixed(2),
  phase,meshes:hits.filter(h=>!!h.piece.mesh).length,
  caps:hits.reduce((n,h)=>n+(h.piece.meshCaps?.length||0),0),
  crumbs:drops.filter(d=>d.type==='pulp'||d.type==='peel').length};
}
window.GrindFX=Object.freeze({clear,finish,update,bite,shatter,steel,feed,overlay,wheel:i=>wheels[i],snapshot});
})();
