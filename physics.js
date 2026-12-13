/* Fruit Mill · original cut-and-fall miniature.
   Simulation uses metres internally; all authored content & public snapshots use board pixels. */
(function(root){
'use strict';
const P = typeof module!=='undefined'?require('./vendor/planck.min.js'):root.planck;
const Mesh=typeof module!=='undefined'?require('./mesh.js'):root.MillMesh;
P.Settings.maxPolygonVertices=40;
const SCALE=46, STEP=1/90, GRINDER=683, V=P.Vec2,
 point=(x,y)=>({x,y}), plus=(a,b)=>point(a.x+b.x,a.y+b.y), sub=(a,b)=>point(a.x-b.x,a.y-b.y),
 mul=(p,k)=>point(k*p.x,k*p.y), cross=(a,b)=>a.x*b.y-a.y*b.x, dot=(a,b)=>a.x*b.x+a.y*b.y,
 turn=(p,a)=>point(Math.cos(a)*p.x-Math.sin(a)*p.y,Math.sin(a)*p.x+Math.cos(a)*p.y),
 metre=p=>V(p.x/SCALE,p.y/SCALE), px=p=>mul(p,SCALE),
 len=p=>Math.hypot(p.x,p.y);
function mass(ps){
 let A=0, m=point(0,0);
 for (let i=0;i<ps.length;i++){const a=ps[i],b=ps[(i+1)%ps.length],k=cross(a,b); A+=k; m=plus(m,mul(plus(a,b),k));}
 return {area:Math.abs(A)*.5,c:A?mul(m,1/(3*A)):point(0,0)};
}
const disc=(r,n=28)=>Array.from({length:n},(_,i)=>turn(point(0,-r),i/n*2*Math.PI));
function box(w,h,r=0){
 if (!r) return [point(-w/2,-h/2),point(w/2,-h/2),point(w/2,h/2),point(-w/2,h/2)];
 const ps=[];
 for (let i=0;i<4;i++){
 let c=point((i===0||i===3?-1:1)*(w/2-r),(i<2?-1:1)*(h/2-r));
 for(let j=0;j<=4;j++)ps.push(plus(c,turn(point(-r,0),(i+j/4)*Math.PI/2)));
 }
 return ps;
}
function split(ps,A,B){
 const d=sub(B,A),L=len(d);if(L<22)return;
 const n=point(-d.y/L,d.x/L), neg=[],pos=[],hits=[];
 let farL=0,farR=0;
 for(let i=0;i<ps.length;i++){
  const a=ps[i],b=ps[(i+1)%ps.length],u=dot(n,sub(a,A)),v=dot(n,sub(b,A));
  if(u<1e-6)neg.push(a);if(u>-1e-6)pos.push(a);
  farL=Math.min(farL,u);farR=Math.max(farR,u);
  if(Math.abs(u)<1e-6)hits.push(a);
  if(u*v<0&&Math.min(Math.abs(u),Math.abs(v))>=1e-6){
   const p=plus(a,mul(sub(b,a),u/(u-v)));neg.push(p);pos.push(p);hits.push(p);
  }
 }
 if(farR<2.5||farL>-2.5||hits.length<2)return;
 const ts=hits.map(p=>dot(sub(p,A),d)/L);
 // A line must actually cross both edges. No infinite off-screen slicing.
 if(Math.min(...ts)<-3||Math.max(...ts)>L+3)return;
 const sides=[neg,pos].map(ps=>({ps,...mass(ps)}));
 if(sides.some(s=>s.ps.length<3||s.area<13))return;
 // Edge walking order is not necessarily stroke order. Map hit effects to
 // the first and last real contacts, never to a projected infinite line.
 hits.sort((p,q)=>dot(sub(p,q),d));
 return {sides,n,hits:[hits[0],hits[hits.length-1]]};
}
// Use the same two parallel planes for the 2D collider and visible 3D cap.
function clipKerfHull(ps, anchor, n, sign, half, tangent){
 const poly=[],edge=[],eps=1e-7;
 const signed=p=>sign*dot(sub(p,anchor),n)-half;
 const append=(a,p)=>{if(!a.length||len(sub(a.at(-1),p))>eps)a.push(p);};
 for(let i=0;i<ps.length;i++){
  const a=ps[i],b=ps[(i+1)%ps.length],u=signed(a),v=signed(b);
  if(u>=-eps)append(poly,a);
  if(Math.abs(u)<=eps)edge.push(a);
  if((u>eps&&v<-eps)||(u<-eps&&v>eps)){
   const h=plus(a,mul(sub(b,a),u/(u-v)));append(poly,h);edge.push(h);
  }
 }
 if(poly.length>1&&len(sub(poly[0],poly.at(-1)))<eps)poly.pop();
 const data=mass(poly);
 if(poly.length<3||edge.length<2||data.area<12)return null;
 edge.sort((a,b)=>dot(sub(a,b),tangent));
 return {...data,ps:poly,face:[edge[0],edge.at(-1)]};
}
function openKerf(p,raw,line,n,tangent){
 const o=p.origin,anchor=line[0],r=o.r;
 // H5 tuning in logical pixels, not a conversion of Unity world units.
 const width=r?Math.max(1.0,Math.min(2.9,.028*r)):
   Math.max(.92,Math.min(2.1,.043*Math.min(o.w,o.h)));
 const depth=[-1,1].map((k,i)=>Math.max(...raw[i].ps.map(a=>k*dot(sub(a,anchor),n))));
 const candidate=Math.min(width*.5,.32*depth[0],.32*depth[1]);
 let half=candidate,sides=[];
 for(let run=0;run<12;run++){
  sides=raw.map((q,i)=>clipKerfHull(q.ps,anchor,n,i?1:-1,half,tangent));
  if(sides.every(Boolean))break;
  half*=.55;
 }
 if(!sides.every(Boolean)){half=0;sides=raw.map(q=>({...q,face:line}));}
 return {sides,half};
}
// Geometric polar moment about the local origin, in kg·m² after scaling.
// Fragments are recentered at the polygon area centroid. Pass I about this
// origin to setMassData, not the moment about an arbitrary vertex. This also
// avoids an incorrect local center in the bundled solver's polygon mass code.
function polar(poly,area,kg){
 let sum=0;
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length];
  sum+=cross(a,b)*(dot(a,a)+dot(a,b)+dot(b,b));
 }
 return Math.abs(sum)*kg/(12*area*SCALE*SCALE);
}
// Clip each surviving cut face to this side. Store endpoints relative to
// the new body, not the old texture center; n is a local outward normal.
function faces(p,center,angle,local,line,n,sign){
 const seams=[],world=q=>plus(center,turn(q,angle));
 for(const old of p.seams){
  let a=world(old.a),b=world(old.b);
  const da=sign*dot(sub(a,line[0]),n),db=sign*dot(sub(b,line[0]),n);
  if(da<0&&db<0)continue;
  if(da<0||db<0){
   const hit=plus(a,mul(sub(b,a),da/(da-db)));
   if(da<0)a=hit;else b=hit;
  }
  if(len(sub(b,a))>1e-5)seams.push({...old,a:local(a),b:local(b)});
 }
 seams.push({a:local(line[0]),b:local(line[1]),n:turn(mul(n,-sign),-angle),depth:p.cut+1});
 return seams;
}
function fragments(p,rawSides,line,n,tick){
 const body=p.body,pos=px(body.getPosition()),angle=body.getAngle(),uv=plus(pos,turn(p.offset,angle)),
       parentMass=body.getMass(),parentVelocity=body.getLinearVelocity(),chord=sub(line[1],line[0]),
       seamLength=len(chord),tangent=mul(chord,1/seamLength),
       // Apply opposite impulses at the same point slightly toward stroke entry.
       strike=plus(line[0],mul(chord,.43));
 const {sides,half}=openKerf(p,rawSides,line,n,tangent);
 const rawArea=rawSides[0].area+rawSides[1].area;
 const cookedArea=sides[0].area+sides[1].area;
 const fresh=sides.map((s,i)=>{
  const sign=i?1:-1,local=q=>turn(sub(q,s.c),-angle),poly=s.ps.map(local);
  // Material removed in the gap does not turn into invisible required score.
  // Allocate the parent's score across the two valid pieces by pre-kerf side ratio.
  const ratio=rawSides[i].area/rawArea,kg=parentMass*ratio;
  return {origin:p.origin,...s.c,angle,poly,seams:faces(p,pos,angle,local,s.face,n,sign),
   cut:p.cut+1,area:p.area*ratio,geomArea:s.area,kerf:2*half,offset:local(uv),kg,I:polar(poly,s.area,kg)};
 });
 // Inherit the parent's orbital motion as well as its spin. Correct for
 // circle→polygon discretisation and clearance with the parallel-axis rule.
 const arms=fresh.map(q=>mul(sub(q,pos),1/SCALE)),
       spin=body.getInertia()*body.getAngularVelocity()/
        fresh.reduce((I,q,i)=>I+q.I+q.kg*dot(arms[i],arms[i]),0),
       levers=fresh.map(q=>cross(mul(sub(strike,q),1/SCALE),n)/q.I);
 // Set relative opening speed, not two identical kicks. The lighter side
 // moves farther; limit a common impulse on slivers to avoid explosive spin.
 const speed=(p.origin.kind==='sugar'?2.25:2.85)*Math.min(1,.72+seamLength/220),
       J=Math.min(speed/(1/fresh[0].kg+1/fresh[1].kg),5/Math.max(1e-7,...levers.map(Math.abs)));
 fresh.forEach((q,i)=>{
  const sign=i?1:-1,impulse=sign*J,r=arms[i];
  // Inherit the real motion at the fragment's location. Give both sides an
  // opening velocity independently of the angular cap (tiny slivers used to
  // clamp the whole impulse and the heavy piece barely cleared its sister).
  const open=Math.max(Math.abs(impulse/q.kg),speed*.24),shear=open*.05;
  q.vel=plus(plus(plus(parentVelocity,point(-spin*r.y,spin*r.x)),mul(n,sign*open)),mul(tangent,sign*shear));
  q.omega=spin+impulse*levers[i];
 });
 // Visual model is sliced by the same line transformed into local 3D space.
 // Preserve any old caps when spinning fragments are cut again.
 const o=p.origin;
 if((o.r&&o.r>=18)||o.kind==='sugar'){
  const crossN=turn(n,-angle), localLine=turn(sub(line[0],pos),-angle),h=dot(localLine,crossN);
  const old=p.mesh?(p.meshAxis?Mesh.transform(p.mesh,p.meshAxis,Mesh.roll(p,tick)):p.mesh):
   o.r?Mesh.sphere(o.r):Mesh.box(o.w,o.h,Math.min(o.h*1.28,o.w*.38));
  const radius=o.r||Math.max(o.w,o.h)*.5;
  const N=[crossN.x,crossN.y,0];
  let models=Mesh.cut(old,N,h,2*half,radius,o.kind,p.cut+1);
  // The slight visual roll can tuck a rare graze behind the 2D collider.
  // Try the unrolled model; never fake a half or change puzzle/score for art.
  let recutFallback=false;
  if(models.some(m=>!m)&&p.mesh)models=Mesh.cut(p.mesh,N,h,2*half,radius,o.kind,p.cut+1);
  if(models.some(m=>!m)){
   recutFallback=true;
   // Conservative silhouette recovery for a rotating graze. Keep the same two planes.
   models=Mesh.cut(Mesh.prism(p.poly.map(q=>[q.x,q.y]),Math.max(3,Math.min(p.extent,(o.r||o.h)*.65))),N,h,2*half,radius,o.kind,p.cut+1);
  }
  const forward=turn(tangent,-angle);
  const skin=p.skin||{at:[0,0,0],u:[1,0,0],v:[0,1,0],w:[0,0,1]};
  const theta=p.meshAxis?Mesh.roll(p,tick):0, axis=p.meshAxis||[1,0,0];
  const uv={at:Mesh.rotate(skin.at,axis,theta),u:Mesh.rotate(skin.u,axis,theta),v:Mesh.rotate(skin.v,axis,theta),w:Mesh.rotate(skin.w,axis,theta)};
  const stem=p.cut?p.stem:(o.r&&o.kind!=='sugar'?{at:[0,-o.r*(o.kind==='apple'?.74:.85),0],up:[0,-1,0]}:null);
  const orient=a=>p.meshAxis?Mesh.rotate(a,p.meshAxis,Mesh.roll(p,tick)):a;
  const stemAt=stem?orient(stem.at):null,stemUp=stem?orient(stem.up):null;
  const stemSide=stemAt&&stemAt[0]*crossN.x+stemAt[1]*crossN.y>h?1:0;
  const volts=models.map(Mesh.volume),total=volts[0]+volts[1];
  if(total>1e-5&&models.every(Boolean))fresh.forEach((q,i)=>{
   const d=turn(sub(pos,sides[i].c),-angle);
   q.mesh=Mesh.transform(models[i],[1,0,0],0,[d.x,d.y,0]);q.meshAxis=[forward.x,forward.y,0];q.meshBorn=tick;
   q.meshRatio=volts[i]/total;q.meshFallback=recutFallback;
   q.skin={...uv,at:Mesh.add(uv.at,[d.x,d.y,0])};
   const sign=i?1:-1;
   q.meshOut=[crossN.x*sign,crossN.y*sign];
   q.meshDepth=sign*((.15+Math.abs(crossN.x)*.22)*Math.min(13,radius*.15))
       *(1+.24*(.5-q.meshRatio));
   if(stemAt&&stemSide===i)q.stem={at:Mesh.add(stemAt,[d.x,d.y,0]),up:stemUp};
   const opening=Math.min(.79,.17+.60*(1-q.meshRatio));
   q.meshRoll=(i?-1:1)*opening*(i?.92:1.21);
  });
 }
 const opening=fresh.map(q=>dot(q.vel,n));
 const w=fresh.map(q=>q.omega);
 const clearance=2*half, removed=(rawArea-cookedArea)/rawArea;
 return {fresh,tangent,seamLength,clearance,removed,opening,w};
}
function motion(b,x,y){
 const v=px(b.getLinearVelocityFromWorldPoint(metre(point(x,y))));
 return {contactX:x,contactY:y,vx:v.x,vy:v.y,omega:b.getAngularVelocity()};
}
// Center of the actual section crossing the rollers, even on a tilted tip.
function nipX(poly,fallback){
 let low=Infinity,high=-Infinity;
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],dy=b.y-a.y;
  if((a.y-GRINDER)*(b.y-GRINDER)>0)continue;
  if(Math.abs(dy)<1e-8){low=Math.min(low,a.x,b.x);high=Math.max(high,a.x,b.x);continue;}
  const x=a.x+(b.x-a.x)*(GRINDER-a.y)/dy;
  low=Math.min(x,low);high=Math.max(x,high);
 }
 return low<=high?(low+high)*.5:fallback;
}
const orb=(kind,x,y,r,angle=0)=>({kind,x,y,r,angle}),
 bar=(kind,x,y,w,h,angle=0,r=8)=>({kind,x,y,w,h,radius:r,angle}),
 slab=(x,y,w,h,angle=0)=>({x,y,w,h,angle}),
 peg=(x,y,r)=>({x,y,r,angle:0}),
 level=(name,budget,props,food,hint,tips)=>({name,budget,props,food,hint,tips});
function chute(x=210,gap=104,y=514,angle=.78,h=39,edges=[-16,436]){
 const wing=(s,end)=>{
  const l=Math.abs(x+s*gap/2-end)/Math.cos(angle),xi=x+s*gap/2;
  return slab((xi+end)/2,y-l*Math.sin(angle)/2,l,h,-s*angle)
 };
 return [wing(-1,edges[0]),wing(1,edges[1])];
}
function row(n,x,y,r,k,spacing=2*r+2){
 return Array.from({length:n},(_,i)=>orb(Array.isArray(k)?k[i%k.length]:k,x+(i-(n-1)/2)*spacing,y,r,Math.sin(i*13+y)*.41));
}
function beads(cols,rows,x,y,r){
 return Array.from({length:rows},(_,j)=>row(cols,x+(j%2?-.22:.22)*r,y-j*(r*2+.18),r,'bead',2*r+.37).map((o,i)=>({...o,seed:(j+3*i+(i>j?3:0))%4}))).flat()
}
function orangeBar(x,y,w,h,angle=0){return bar('sugar',x,y,w,h,angle,Math.min(10,h/4))}
const bigCut=[[210,113,210,635]];
const boards=[
 level('Sweet spot',1,[slab(210,474,34,38)],[
 orb('melon',210,365,89,-.22)],[[210,177,210,505]],'Slice down the middle'),
 level('Twins',2,[slab(117,470,20,31),slab(303,470,20,31)],[
 orb('orange',117,406,45,-.28),orb('apple',303,406,45,.28)],[[117,230,117,530],[303,230,303,530]],'Cut each fruit above its blue stand.'),
 level('Sugar bridge',3,[peg(100,485,19),peg(320,485,19)],[
 orangeBar(210,448,255,34),...row(4,210,390,32,['metal','lemon','apple','metal'],64)],bigCut,'Cut the candy bridge. Steel balls block the swipe and still cost a move.'),
 level('Orchard rush',7,chute(210,129,543,.77),[
 orb('melon',210,468,60,.16),orb('melon',145,356,59,-.27),orb('melon',275,356,59,.31),
 ...row(6,210,259,27,'apple',55),...row(7,210,202,26,'apple',54)],bigCut,'Open the bottleneck to release the apples.'),
 level('Twin scoops',4,[...chute(210,147,538,.71),peg(210,400,28)],[
 orb('lemon',155,291,55),orb('lime',265,291,55),orb('melon',210,174,67),...row(2,210,478,39,'apple',82)],bigCut,'A single swipe can go through several pieces.'),
 level('Candy lock',5,[...chute(210,128,530,.62),peg(210,303,23)],[
 orangeBar(210,452,193,46),...row(5,210,385,27,'orange',55),...row(3,101,248,27,'lemon'),...row(3,319,248,27,'lime')],bigCut,'Cut the candy gate, not the fruit above.'),
 level('Sugar glass',3,chute(210,142,540,.65),[
 orb('glass',210,445,72),...row(4,210,325,40,'apple',81),...row(3,210,249,49,'orange',99)],bigCut,'Swipe through a glass bubble to pop it.'),
 level('Sprinkle vault',6,[...chute(210,138,544,.72),peg(109,257,22),peg(311,257,22),peg(210,350,22)],[
 orangeBar(210,458,207,42),...beads(17,6,210,205,10)],bigCut,'Sprinkles roll but cannot be sliced. Break the gate.'),
 level('Double fizz',5,[...chute(210,128,552,.69),peg(210,284,17)],[
 orb('glass',210,455,65),orb('melon',115,329,61,.17),orb('melon',305,329,61,-.18),
 ...row(6,210,220,31,['orange','lemon','apple'])],bigCut,'Free the lowest bubble first.'),
 level('Jam session',8,[...chute(210,137,562,.74),peg(159,272,21),peg(261,272,21)],[
 orb('melon',210,470,68,-.14),...row(6,210,350,26,'apple',54),...row(4,210,191,44,['lemon','orange','lime','orange'])],bigCut,'Aim at the thick pieces in the narrow gap.'),
 level('Bubble falls',6,[...chute(210,135,555,.63),slab(75,295,180,28,.54),slab(345,295,180,28,-.54)],[
 orb('glass',210,452,68),orb('glass',210,271,55),...beads(14,3,210,190,13)],bigCut,'Pop the bubbles. Let the sprinkles drain.'),
 level('House blend',8,[...chute(210,137,570,.69),peg(71,261,23),peg(349,261,23)],[
 orb('glass',210,484,69),orb('melon',135,365,55),orb('melon',285,365,55,.24),
 orangeBar(210,284,234,32),...row(6,210,220,29,['apple','orange','lime','lemon','apple','orange']),...row(7,210,160,26,['orange','apple','lime'])],bigCut,'Look for a cut that passes through the entire stack.')
];
const expansion=typeof module!=='undefined'?(()=>{try{return require('./campaign100.js');}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;return null;}})():root.FruitCampaign100;
if(expansion?.boards?.length===88)boards.push(...expansion.boards);
const campaignCount=boards.length;
const chapters=['First Press','Orchard Steps','Sugar Works','Glass Garden','Steel Yard','Citrus Falls','Sprinkle Docks','Split Streams','Clockwork Mill','Grand Harvest'];
boards.push(
 level('Watermelon • Peg replay',3,[slab(210,474,34,38),slab(246,528,53,28)],[orb('melon',210,365,89,-.22)],
  [[144,470,205,209]],'Follow the diagonal. One piece drops; one stays on a ledge.'),
 level('Two apples • Sweep replay',3,[slab(117,470,20,31),slab(303,470,20,31)],
  [orb('apple',117,406,45,-.28),orb('apple',303,406,45,.28)],[[48,403,372,403]],
  'Swipe left to right. Both apples split; only one move is used.')
);
class Game {
 constructor(index=0,emit=()=>{},precision=false){this.precision=precision;this.emit=emit;this.reset(index);}
 reset(index,snap=null) {
  this.level=index;this.board=boards[index];this.budget=this.precision?this.board.budget:30;this.used=snap?snap.used:0;this.score=snap?snap.score:0;
  this.tick=0;this.blocked=false; this.quiet=0; this.activeTime=0;this.pieces=[];this.id=0;this.state='play';this.forces=0;this.blade=null;this.lastSwipe=null;this.swipeID=0;this.transcript=[];this.fragments=new Map();this.approaches=new WeakMap();this.contacts={piece:0,peg:0,wall:0,peak:0,events:[]};
  if(!snap)this.history=[];
  this.world=P.World(V(0,25));this.world.setAllowSleeping(true);
  this.props=this.board.props;
  for(const o of [...this.props,slab(-28,365,80,1100),slab(448,365,80,1100),slab(210,30,420,80)]) {
   const b=this.world.createBody({position:metre(o),angle:o.angle});
   b.createFixture(o.r?P.Circle(o.r/SCALE):P.Box(o.w/SCALE/2,o.h/SCALE/2),{friction:.11,restitution:.07});
   b.setUserData(this.props.includes(o)?'peg':'wall');
  }
  if(snap){for (const p of snap.pieces)this.add({...p});}
  else for(const origin of this.board.food){
   const poly=origin.r?disc(origin.r,origin.r<16?14:28):box(origin.w,origin.h,origin.radius);
   this.add({origin,x:origin.x,y:origin.y,angle:origin.angle,poly,area:mass(poly).area,offset:point(0,0),cut:0});
  }
  this.total=snap?snap.total:this.pieces.reduce((s,p)=>s+p.area,0);
  this.world.on('pre-solve',c=>{
   const A=c.getFixtureA().getBody(),B=c.getFixtureB().getBody();
   if(!this.fragments.get(A.getUserData())?.mesh&&!this.fragments.get(B.getUserData())?.mesh)return;
   const m=c.getWorldManifold(null);if(!m?.pointCount)return;
   // Pre-solve relative motion at the actual contact point, not post-solve support pressure.
   let closing=0;
   for(let i=0;i<m.pointCount;i++){
    const q=m.points[i],vA=A.getLinearVelocityFromWorldPoint(q),vB=B.getLinearVelocityFromWorldPoint(q);
    closing=Math.max(closing,-dot(sub(vB,vA),m.normal));
   }
   const prev=this.approaches.get(c);
   this.approaches.set(c,{step:this.tick,closing:Math.max(closing,prev?.step===this.tick?prev.closing:0)});
  });
  this.world.on('post-solve',(c,imp)=>{
   const f=imp.normalImpulses[0]||0;
   const B0=c.getFixtureA().getBody(),B1=c.getFixtureB().getBody();
   const a=this.fragments.get(B0.getUserData()),b=this.fragments.get(B1.getUserData());
   if(this.tick>5&&(a?.mesh||b?.mesh)){
    const solved=c.getWorldManifold(null);
    if(solved?.pointCount>0){
     const force=f+(solved.pointCount>1?(imp.normalImpulses[1]||0):0);
     const approach=this.approaches.get(c);
     const speed=approach?.step===this.tick?approach.closing:0;
     this.nudge(a,B1,solved,force,speed,-1);
     this.nudge(b,B0,solved,force,speed,1);
    }
   }
   if(f>1.5 && this.tick>5) {
    const m=c.getWorldManifold(null);
    if(m&&m.pointCount>0&&f>this.forces){
     const q=px(m.points[0]),a=c.getFixtureA().getBody(),b=c.getFixtureB().getBody(),useB=b.isDynamic();
     this.impact={...q,...motion(useB?b:a,q.x,q.y),normal:mul(m.normal,useB?1:-1)};
     this.forces=f;
    }
   }
  });
 }
 // Consume only real solver contacts. This is an out-of-plane visual response
 // and does not feed forces back to Planck or change scores/laws of the puzzle.
 nudge(p,other,m,imp,speed,side){
  if(!p?.mesh)return;
  const push=imp/Math.max(.08,p.body.getMass());
  if(!(push>.53&&speed>.37)||push<=(p.pendingTouch?.push||0))return; // ignore static support
  const k=px(m.points[0]),center=px(p.body.getPosition()),angle=p.body.getAngle();
  const arm=turn(sub(k,center),-angle),normal=turn(mul(m.normal,side),-angle);
  const r=Math.max(12,p.origin.r||p.origin.h*.8),[u,v]=p.meshAxis;
  const shoulder=Math.max(-1,Math.min(1,(-v*arm.x+u*arm.y)/r));
  const bias=-v*normal.x+u*normal.y;
  const dir=Math.sign(shoulder||bias||p.meshRoll||1);
  const kind=other.isDynamic()?'piece':other.getUserData()==='peg'?'peg':'wall';
  const material=p.origin.kind==='sugar'?.69:1;
  const kick=dir*Math.min(2.7,(Math.min(push,speed*2.8)-.40)*(.32+.37*Math.abs(shoulder))*material);
  p.pendingTouch={kind,push,speed,kick,at:k,nx:m.normal.x*side,ny:m.normal.y*side,pivot:[arm.x,arm.y,0]};
 }
 settleContact(p){
  const h=p.pendingTouch;if(h){
   p.pendingTouch=null;
   const last=p.touchAt??-100;
   if(this.tick-last>3){
    p.touchAt=this.tick;p.touchKind=h.kind;p.touchPivotTo=h.pivot;
    if(!p.touchPivot)p.touchPivot=h.pivot.slice();
    p.touchVelocity=Math.max(-3.2,Math.min(3.2,(p.touchVelocity||0)+h.kick));
    this.contacts[h.kind]++;this.contacts.peak=Math.max(this.contacts.peak,h.push);
    const log=this.contacts.events;
    log.push({tick:this.tick,piece:p.id,kind:h.kind,x:Math.round(h.at.x*10)/10,y:Math.round(h.at.y*10)/10,
     strength:+h.push.toFixed(3),closing:+h.speed.toFixed(3),kick:+h.kick.toFixed(3)});
    if(log.length>36)log.shift();
    this.emit('contact',{...log[log.length-1],nx:h.nx,ny:h.ny,material:p.origin.kind});
   }
  }
  if(p.touchPivot&&p.touchPivotTo)p.touchPivot=p.touchPivot.map((x,i)=>x+(p.touchPivotTo[i]-x)*.23);
  const x=p.touchRoll||0,v=p.touchVelocity||0;
  if(Math.abs(x)+Math.abs(v)<.0005){p.touchRoll=p.touchVelocity=0;return;}
  const decay=12.5,z=v+decay*x,q=Math.exp(-decay*STEP);
  p.touchRoll=(x+z*STEP)*q;p.touchVelocity=(v-z*decay*STEP)*q;
 }
 add(data){
  const p={seams:[],...data,id:this.id++},o=p.origin;
  if(p.mesh){p.meshVertices=Mesh.unique(p.mesh.flatMap(f=>f.p));p.meshCaps=p.mesh.filter(f=>f.cap);}
  if(data.rollAge!=null)p.meshBorn=-data.rollAge;
  p.extent=p.cut||!o.r?Math.max(...p.poly.map(len)):o.r;
  p.body=this.world.createDynamicBody({position:metre(p),angle:p.angle,linearDamping:.075,angularDamping:p.cut?.22:.14,allowSleep:true});
  const shape=o.r&&!p.cut?P.Circle(o.r/SCALE):P.Polygon(p.poly.map(metre));
  const juicy=p.cut&&o.kind!=='sugar';
  p.body.createFixture(shape,{density:o.kind==='metal'?3:1,friction:o.kind==='glass'?.09:juicy?.155:.19,restitution:o.kind==='bead'?.22:juicy?.07:.115});
  if(p.cut)p.body.setMassData({mass:p.kg,I:p.I,center:V(0,0)});
  p.body.setUserData(p.id);
  if(p.vel)p.body.setLinearVelocity(V(p.vel.x,p.vel.y));if(p.omega)p.body.setAngularVelocity(p.omega);
  if(p.asleep)p.body.setAwake(false);
  this.pieces.push(p);this.fragments.set(p.id,p);
  return p;
 }
 remove(p){this.fragments.delete(p.id);this.world.destroyBody(p.body);this.pieces.splice(this.pieces.indexOf(p),1);}
 worldPoints(p){
  const center=px(p.body.getPosition()),a=p.body.getAngle();
  return p.poly.map(q=>plus(center,turn(q,a)));
 }
 capture(){
  return {used:this.used,score:this.score,total:this.total,pieces:this.pieces.map(p=>({...px(p.body.getPosition()),
   origin:p.origin,angle:p.body.getAngle(),poly:p.poly,offset:p.offset,area:p.area,geomArea:p.geomArea,kerf:p.kerf,meshFallback:p.meshFallback,cut:p.cut,kg:p.kg,I:p.I,seams:p.seams,mesh:p.mesh,meshRatio:p.meshRatio,meshAxis:p.meshAxis,meshRoll:p.meshRoll,stem:p.stem,skin:p.skin,meshOut:p.meshOut,meshDepth:p.meshDepth,
   rollAge:p.mesh?this.tick-p.meshBorn:null,touchRoll:p.touchRoll,touchVelocity:p.touchVelocity,touchPivot:p.touchPivot?.slice(),touchPivotTo:p.touchPivotTo?.slice(),touchKind:p.touchKind,
   vel:{...p.body.getLinearVelocity()},omega:p.body.getAngularVelocity(),asleep:!p.body.isAwake()}))};
 }
 undo(){
  if(this.blade&&!this.blade.consumed){this.blade=null;return true;}
  if(!this.history.length)return false;
  this.reset(this.level,this.history.pop());return true;
 }
 // Endpoint of the first steel intersection, projected onto a finite swipe.
 limit(A,B){
  const d=sub(B,A),l=len(d);
  let b=B,stop=null,min=1;
  if(l<22)return {b,stop};
  for(const p of this.pieces){
   if(p.origin.kind!=='metal')continue;
   const dif=sub(px(p.body.getPosition()),A),proj=dot(dif,d)/l;
   const dist2=dot(dif,dif)-proj*proj,r=p.origin.r;if(dist2>r*r)continue;
   const ds=Math.sqrt(r*r-dist2),t=Math.max(0,(proj-ds)/l);
   if(proj+ds<0||t>min)continue;
   b=plus(A,mul(d,t));min=t;stop=p;
  }
  return {b,stop};
 }
 query(A,B,internal=false){
  if((!internal&&this.used>=this.budget)||this.state!=='play')return [];
  const list=[];if(len(sub(B,A))<22)return [];
  const {b,stop}=this.limit(A,B); B=b;
  for(const p of this.pieces){
   if(p.origin.kind==='bead'||p.origin.kind==='metal')continue;
   if(p.origin.kind==='glass'){
    const dir=sub(B,A),span=len(dir),O=px(p.body.getPosition());
    const along=span?dot(sub(O,A),dir)/span:0;
    const toward=plus(A,mul(dir,span?along/span:0));
    const r=p.origin.r,r2=r*r-dot(sub(O,toward),sub(O,toward));
    if(r2>=0&&span){const enter=along-Math.sqrt(r2),exit=along+Math.sqrt(r2);
     if(exit>=0&&enter<=span)list.push({p,glass:true,hits:[plus(A,mul(dir,Math.max(0,enter)/span))]});}
    continue;
   }
   const result=split(this.worldPoints(p),A,B);if(result)list.push({p,...result});
  }if(stop)list.push({p:stop,solid:true,hits:[b]});return list;
 }
 record(type,o={}){
  this.transcript.push({type,tick:this.tick,swipe:this.blade?.id??this.lastSwipe?.id,time:+(this.tick*STEP).toFixed(5),...o});
  if(this.transcript.length>120)this.transcript.shift();
 }
 cut(A,B){
  if(this.blade||this.used>=this.budget||this.state!=='play')return false;
  const d=sub(B,A),span=len(d);if(span<22)return false;
  // Canvas coordinates are limited on pointerup, never an infinite swipe.
  const speed=2060;
  const duration=Math.min(.29,Math.max(.095,span/speed));
  this.blade={id:++this.swipeID,A,B,dir:mul(d,1/span),span,duration,clock:0,
   at:0,previous:0,hits:0,metal:false,consumed:false,seen:new Set(),initial:null};
  this.blade.initial=this.capture();
  this.record('queued',{span,duration});
  this.emit('bladeStart',{A,B});return true;
 }
 stepBlade(){
  const s=this.blade;if(!s)return;
  s.clock+=STEP;const u=Math.min(1,s.clock/s.duration);const next=s.span*u*u*(3-2*u);
  s.previous=s.at;s.at=next;
  const hits=this.query(s.A,s.B,true).filter(h=>!s.seen.has(h.p.id)).map(h=>{
   const mark=h.hits.at(-1);
   return {...h,at:Math.max(0,Math.min(s.span,dot(sub(mark,s.A),s.dir)))};
  }).sort((a,b)=>a.at-b.at||Number(!a.solid)-Number(!b.solid)||a.p.id-b.p.id);
  for(const h of hits){
   // Sweep the interval, not just the blade point: short pieces between ticks still hit.
   // A small local tolerance stabilizes nearly tangent/circle polygon intersections.
   if(h.at>next+1e-7)break;
   if(h.at<s.previous-3.01)continue;
   const {p,n,hits:line,sides,solid,glass}=h;
   s.seen.add(p.id);s.hits++;
   if(!s.consumed){
    s.consumed=true;this.history.push(s.initial);this.used++;this.quiet=0;this.activeTime=0;
    this.record('debit',{remaining:this.budget-this.used});
    this.emit('swipeDebit',{A:s.A,B:s.B});
   }
   if(solid){
    s.at=h.at;s.metal=true;this.record('steel',{target:p.id,x:line[0].x,y:line[0].y});
    this.emit('metal',line[0]);break;
   }
   if(glass){
    const q=px(p.body.getPosition());this.record('glass',{target:p.id,x:line[0].x,y:line[0].y});
    this.remove(p);this.score+=p.area;this.emit('shatter',{...q,origin:p.origin});continue;
   }
   const {fresh,tangent,seamLength,clearance,removed,opening,w}=fragments(p,sides,line,n,this.tick);
   this.record('split',{target:p.id,kind:p.origin.kind,x:line[1].x,y:line[1].y,ratios:fresh.map(q=>q.meshRatio??null),kerf:clearance,removed,opening,w,meshFallback:fresh.some(q=>q.meshFallback)});
   this.remove(p);
   for(const q of fresh)s.seen.add(this.add(q).id);
   this.emit('split',{line,origin:p.origin,n,tangent,seamLength,clearance,ratios:fresh.map(q=>q.meshRatio)});
  }
  if(u===1||s.metal){
   const B=plus(s.A,mul(s.dir,s.at));this.lastSwipe={id:s.id,hits:s.hits,metal:s.metal};
   this.record('bladeEnd',{hits:s.hits});this.blade=null;
   if(!s.hits)this.emit('miss',{A:s.A,B});
   else this.emit('stroke',{A:s.A,B,count:s.hits,metal:s.metal});
  }
 }
 step(){
  if(this.state!=='play')return;
  this.forces=0;
  this.world.step(STEP,10,5);this.tick++;
  for(const p of this.pieces)if(p.mesh)this.settleContact(p);
  this.stepBlade();
  if (this.forces>2.5)this.emit('impact',{...this.impact,force:this.forces});
  let moving=false;
  for(let i=this.pieces.length-1;i>=0;i--){
   const p=this.pieces[i],center=px(p.body.getPosition()),b=p.body;
   let bottom=center.y+p.extent;
   if(bottom>=GRINDER){
    const poly=p.cut||!p.origin.r?this.worldPoints(p):null;
    if(poly)bottom=Math.max(...poly.map(v=>v.y));
    if(bottom>=GRINDER){
     const x=poly?nipX(poly,center.x):center.x;
     this.score+=p.area;const pose={tick:this.tick,...center,angle:b.getAngle(),piece:p,...motion(b,x,GRINDER)};
     this.record('grind',{target:p.id,kind:p.origin.kind,x,y:GRINDER});
     this.remove(p);this.emit('grind',pose);continue;
    }
   }
   if(b.isAwake()&&(len(b.getLinearVelocity())>.06||Math.abs(b.getAngularVelocity())>.06))moving=true;
  }
  if(this.blade)return;
  if(!this.pieces.length){this.score=this.total;this.state='won';this.emit('won',{});return;}
  const noTargets=this.used>0&&this.pieces.every(p=>p.origin.kind==='bead'||p.origin.kind==='metal');
  if(this.used>=this.budget||noTargets) {
   this.activeTime+=STEP;this.quiet=moving?0:this.quiet+STEP;
   if(this.activeTime>.92&&this.quiet>(noTargets?1.7:.54)){this.blocked=noTargets;this.state='lost';this.emit('lost',{});}
  }
 }
 snapshot(){
  return {level:this.level+1,name:this.board.name,moves:this.budget-this.used,state:this.state,lab:this.level>=campaignCount,blade:this.blade?{id:this.blade.id,at:this.blade.at,previous:this.blade.previous,span:this.blade.span,hits:this.blade.hits}:null,lastSwipe:this.lastSwipe,events:this.transcript.slice(),contacts:{...this.contacts,events:this.contacts.events.slice()},progress:Math.min(1,this.score/this.total),steps:this.tick,
   pieces:this.pieces.map(p=>({id:p.id,kind:p.origin.kind,...px(p.body.getPosition()),angle:p.body.getAngle(),cut:p.cut,meshRatio:p.meshRatio??null,kerf:p.kerf??0,geomArea:p.geomArea??p.area,caps:p.meshCaps?.length||0,roll:p.mesh?Mesh.roll(p,this.tick):0,contactRoll:p.touchRoll||0,contactKind:p.touchKind??null,awake:p.body.isAwake()}))};
 }
}
const api={Game,boards,campaignCount,chapters,expansion,GRINDER,STEP,px,point,turn,sub,mul,plus,len};
if(typeof module!=='undefined')module.exports=api;else root.Mill=api;
})(globalThis);
