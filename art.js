/* Fruit Mill: all scene art is drawn at source. Texture caching keeps multiple fruit inexpensive. */
(function(){
'use strict';
const {px,turn,sub,len,GRINDER}=Mill, PI=Math.PI,TAU=PI*2;
const canvas=document.querySelector('#board'),screen=canvas.getContext('2d',{alpha:false});
let c=screen;
const stack=(cb)=>{c.save();cb();c.restore()};
function cache(w,h,fn,scale=2){const tmp=document.createElement('canvas');tmp.width=Math.ceil(w*scale);tmp.height=Math.ceil(h*scale);const old=c;c=tmp.getContext('2d');c.scale(scale,scale);fn();c=old;return tmp}
function style(fill,stroke,width){if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}}
function circle(x,y,r,fill,stroke=null,w=0){c.beginPath();c.arc(x,y,r,0,TAU);style(fill,stroke,w)}
function ellipse(x,y,w,h,a,fill){c.beginPath();c.ellipse(x,y,w,h,a,0,TAU);style(fill)}
function rect(x,y,w,h,r,fill,stroke=null,l=0){c.beginPath();c.roundRect(x,y,w,h,r);style(fill,stroke,l)}
function pts(ps){c.beginPath();c.moveTo(ps[0].x,ps[0].y);for(let i=1;i<ps.length;i++)c.lineTo(ps[i].x,ps[i].y);c.closePath()}
function line(x,y,u,v,color,w){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);style(null,color,w)}
function colors(g,list){list.forEach((v,i)=>g.addColorStop(i/(list.length-1),v));return g}
function vert(y,h,...list){return colors(c.createLinearGradient(0,y,0,y+h),list)}
function radial(x,y,r,...list){return colors(c.createRadialGradient(x,y,0,x,y,r),list)}
function shine(){
 ellipse(-44,-55,22,10,-.68,'#ffffff83');ellipse(-20,-70,5,4,0,'#ffffffc0');
 ellipse(-51,-48,10,4,-.68,'#ffffffe0');ellipse(50,65,15,3,-.59,'#fffeec55');
}
const paint={metal:'#6e98b7',melon:'#f34656',orange:'#ffa613',apple:'#f44128',lemon:'#ffda18',glass:'#80faff',bead:'#ffc733',sugar:'#e8458b',lime:'#77dc3d'};
const sprites=new Map();
function leaf(x,y,size,a){
 stack(()=>{c.translate(x,y);c.rotate(a);c.scale(size,size);c.beginPath();c.moveTo(0,0);c.bezierCurveTo(7,-24,31,-22,49,-12);c.bezierCurveTo(39,3,20,10,0,0);style(vert(-20,28,'#d4f658','#67c534','#148546'),'#387a2b',1.8);c.beginPath();c.moveTo(1,0);c.quadraticCurveTo(18,-11,39,-12);style(null,'#d8f589',1.8)})
}
function drawFruit(k,sliced,seed=0){
 const hue={metal:['#e4fbff','#798baf','#303b6a','#081739'],melon:['#d7fc52','#85e530','#189f3b','#056241'],apple:['#ffb271','#ff3b2e','#e91a43','#9c1946'],orange:['#fff090','#ffbb0b','#fc6a05','#c2350c'],lemon:['#fffdd1','#ffed34','#ffc10c','#d88a18'],lime:['#edff7e','#8bea20','#51cc1a','#148641'],glass:['#ffffff','#bffcf675','#57def879','#008fce'],bead:[['#fff5c6','#ffd337','#ff8630','#ed4a12'],['#ffd2e2','#ff6a9c','#de2270','#a71062'],['#d1f7ff','#28e8ee','#179ad8','#2459cf'],['#f7ff9c','#a7ee3c','#55ba1a','#1a814e']][seed%4]}[k]||['#fff8cc','#ffb121','#f6660d','#cf4c13'];
 circle(0,0,100,radial(-40,-51,163,...hue));
 stack(()=>{
 c.clip();
 if (k==='melon'){
 for(let i=-2;i<=2;i++){
 const left=[],right=[];
 for(let j=0;j<=54;j++){
 const t=j/54,y=-100+t*200,bend=Math.pow(Math.sin(t*PI),.63),wave=1.5*Math.sin(29*t+3*i)+.69*Math.cos(60*t+5*i);
 const x=42*i*bend-12*Math.cos(t*TAU)+wave;
 const w=bend*(11+1.7*Math.cos(16*t+4*i));
 left.push({x:x-w,y});right.push({x:x+w,y});
 }
 pts([...left,...right.reverse()]);style(radial(-33,-61,174,'#8bd73a','#179136','#007038','#003e34'));
 }
 }
 if(k==='orange'||k==='lemon'){
 for(let i=0;i<430;i++){
 let a=i*2.39,r=98*Math.sqrt((i+1)/431),x=r*Math.cos(a),y=r*Math.sin(a);
 circle(x,y,.5+(i*31%17)/15,'#b13e0621');circle(x-1,y-1,.7,'#fffff435');
 }
 }
 if(k==='apple'){
 ellipse(0,-72,24,8,.1,'#970a3940');
 for(let j=0;j<13;j++)circle(60*Math.cos(j*7),51*Math.sin(j*16),1.7,'#ffe1a954');
 }
 if(k==='metal'){
  c.beginPath();c.arc(0,0,83,0,TAU);style(null,'#c4f5ff99',6);
  stack(()=>{c.rotate(.55);rect(-37,-37,74,74,12,'#192d4b','#c8e3ea',5);line(-16,0,16,0,'#abc1de',10)});
 }
 if(k==='glass'){
 for(let i=0;i<3;i++)line(-120,-40+45*i,90,-160+45*i,'#ffffff77',16-4*i);
 c.beginPath();c.arc(0,0,86,0,TAU);style(null,'#d8ffffc4',7);
 ellipse(35,52,36,15,-.67,'#fff9');
 }
 circle(0,0,101,radial(-36,-56,159,'#ffffff44','#ffffff09','#012e3700','#0018232a'));
 if(sliced){
 if(k==='melon'){
 circle(0,0,94,vert(-90,180,'#dcff84','#eaffba','#a3ee70'));circle(0,0,85,vert(-90,180,'#ff8d72','#ff435a','#db1945'));
 circle(0,0,78,radial(0,22,84,'#ff8e7a','#ff465d','#ff445100'));
 for(let i=0;i<20;i++)stack(()=>{c.rotate(i*2.4);let r=30+38*(i%4)/3;ellipse(0,r,3.4,6.8,.15,'#5b2129');ellipse(-1,r-2,1.2,2.1,.12,'#ffeea89a')});
 }else if(k==='apple'){
 circle(0,0,91,radial(0,10,100,'#ffe999','#fffad8','#ffd988'));
 for(let i=0;i<4;i++)stack(()=>{c.rotate(i*1.57+.6);ellipse(0,20,5,10,.14,'#854125')});
 }else{
 circle(0,0,92,'#fff5bf');circle(0,0,85,radial(0,0,100,hue[0],hue[1],hue[2]));
 for(let j=0;j<10;j++)stack(()=>{c.rotate(j*TAU/10);line(0,0,0,88,'#fffeccde',4.5);ellipse(14,55,4,17,-.21,'#fffffe35')});circle(0,0,12,'#fff5cc');
 }
 }else shine();
 });
 if(!sliced&&k!=='glass'&&k!=='bead'&&k!=='metal'){
 c.lineCap='round';c.beginPath();c.moveTo(1,-79);c.quadraticCurveTo(-6,-94,-17,-104);style(null,'#764724',7);
 leaf(-4,-91,k==='apple'?1.36:.96,-.28);
 }
}
function texture(o,sliced){
 const tag=o.kind+':'+(o.r?'round':o.w+'x'+o.h)+':'+Number(sliced)+':'+(o.seed||0);
 if(!sprites.has(tag)){
 if(o.r){
 const size=o.kind==='bead'?40:332;
 sprites.set(tag,cache(260,260,()=>{c.translate(130,130);drawFruit(o.kind,sliced,o.seed)},size/260));
 }else{
 sprites.set(tag,cache(o.w+2,o.h+2,()=>{c.translate(1,1);rect(0,0,o.w,o.h,o.radius,vert(0,o.h,'#fff69c','#ffcd25','#ff9318','#df5318'),'#a8431b',1);
 stack(()=>{c.clip();for(let x=-o.h;x<o.w;x+=34)line(x,0,x+o.h*.4,o.h,'#fd532cba',16);
 rect(4,3,o.w-8,5,2,'#fffdd4b8')})}));
 }
 }
 return sprites.get(tag);
}
function fruit(p,x,y,a,scale=1){
 if(window.FruitReal?.draw(c,p,x,y,a,scale))return;
 const o=p.origin,img=texture(o,p.cut>0),w=o.r?o.r*2.6:o.w+2,h=o.r?w:o.h+2;
 c.save();c.translate(x,y);c.scale(scale,scale);c.rotate(a);
 if(p.cut){pts(p.poly);c.clip();}
 c.drawImage(img,p.offset.x-w/2,p.offset.y-h/2,w,h);
 if(p.cut){pts(p.poly);style(null,'#782a2235',3);pts(p.poly);style(null,'#ffefd7cb',1.9);}
 c.restore();
}
function shade(p,x,y,a){
 if(window.FruitReal?.shade(c,p,x,y,a))return;
 c.save();c.translate(x+3,y+5);if(p.origin.r&&!p.cut)circle(0,0,p.origin.r,'#05345c38');else{c.rotate(a);pts(p.poly);style('#05345c38')}c.restore();
}
function rivet(x,y,r){
 circle(x,y+1,r+1.5,'#97edee');circle(x,y,r+1.4,'#105889');circle(x,y,r,vert(y-r,2*r,'#f3ffff','#5fb8d5','#20668f'));line(x-r*.5,y+r*.36,x+r*.5,y-r*.36,'#064972',1.45)
}
function prop(o){
 stack(()=>{
 c.translate(o.x,o.y);c.rotate(o.angle);
 if(o.r){let r=o.r;circle(2,7,r,'#083e7844');circle(0,3,r,'#063d78');circle(0,0,r,radial(-r*.33,-r*.6,r*1.7,'#71eeff','#13a7ed','#0666c3','#183a88'),'#114e87',2);rivet(0,0,r*.38);return}
 const w=o.w,h=o.h,r=Math.min(7,w/3,h/3);
 c.translate(-w/2,-h/2);rect(4,9,w,h,r,'#103d7944');rect(0,5,w,h,r,'#064279','#043666',2);
 rect(0,0,w,h,r,vert(0,h,'#67e8fc','#009dda','#1471c9'),'#09508d',2);
 rect(3,2,w-6,Math.min(h*.15,5),r*.4,'#cbfcffe6');
 if(w>52){rivet(12,h/2,5);rivet(w-12,h/2,5)}else rivet(w/2,h/2,6);
 });
}
function backdrop(game){
 return cache(420,800,()=>{
 rect(0,0,420,800,0,vert(0,800,'#52ced4','#d7fbef','#c2f6f6','#99ddef'));
 // Milk-glass wall and inset rails.
 rect(8,0,404,720,15,radial(204,300,410,'#ffffff64','#e2ffff21','#0c82ae42'));
 for(let i=0;i<10;i++)for(let j=0;j<6;j++){
 const x=j*94+(i%2)*47-47,y=88+76*i;
 rect(x,y,91,73,9,'#ffffff12','#2caab412',1);
 line(x+11,y+1,x+81,y+1,'#ffffff55',1);
 }
 for(let s=0;s<2;s++)stack(()=>{if(s){c.translate(420,0);c.scale(-1,1)}
 rect(-5,0,21,712,6,vert(0,700,'#53d7e8','#2eb0c9','#1988bf'),'#115481',2);rect(7,15,3,661,1,'#a5f3ff');
 for(let i=0;i<6;i++)rivet(6,106+i*107,3.5);
 });
 rect(0,0,420,94,0,vert(0,94,'#94efef','#dbfff8','#a5e9eb'),'#136d91',2);
 rect(0,92,420,5,0,'#227d9b22');
 for(const o of game.props)prop(o);
 rect(0,673,420,127,0,vert(675,124,'#134479','#2fcfdb','#1593c5'));
 rect(0,673,420,37,3,vert(673,37,'#042946','#146196','#04365e'));
 rect(0,714,420,86,0,vert(714,86,'#56e0e6','#1dbbd2','#1198bf'),'#0a5383',2);
 rect(0,716,420,4,0,'#bffefa');
 [11,409].forEach(x=>{rivet(x,730,4);rivet(x,787,4)});
 });
}
const tooth=cache(74,74,()=>{
 c.translate(37,37);
 const edge=[];for(let i=0;i<10;i++){for(const [a,r]of[[0,25],[.2,34],[.7,34],[.8,25]])edge.push(turn({x:r,y:0},TAU*(i+a)/10))}
 // Brushed steel faces, dark cut flanks and hot reflecting edges. Baked once.
 c.save(); c.translate(0,2.2);pts(edge);style('#1a3845','#091f2b',2.2);c.restore();
 pts(edge);style(vert(-34,68,'#e5eef0','#91b0b7','#3d5b63','#769496','#b1c2be'),'#23464e',1);
 stack(()=>{
  pts(edge);c.clip();
  for(let j=0;j<89;j++){
   const y=-35+j*.79,v=(j*79%113)/113;
   line(-35,y,35,y,v<.5?'rgba(238,253,251,'+(v*.27)+')':'rgba(7,26,30,'+((1-v)*.23)+')',.38+v*.38);
  }
  for(let i=0;i<10;i++)stack(()=>{
   c.rotate(i*TAU/10);line(28,-.5,31.5,3,'#effdf55f',1.05);
  });
 });
 circle(0,0,24,vert(-23,47,'#1d3843','#53717b','#d5e4df'),'#253e44',1.15);
 circle(0,0,18.5,vert(-19,38,'#c2d4d0','#647e85','#283e47'),'#192f36',1);
 circle(0,0,13,vert(-13,26,'#c8d8d7','#f2fcf0','#6f8a92','#334a52'),'#183840',1.1);
 hexSocket(0,0,7.1);
 function hexSocket(x,y,r){const h=[];for(let i=0;i<6;i++)h.push({x:x+Math.cos(i*TAU/6)*r,y:y+Math.sin(i*TAU/6)*r});
 pts(h);style(vert(-r,2*r,'#14293a','#426471'),'#c9d9d375',.8);}

});
function roller(t){
 for(let i=0;i<8;i++)stack(()=>{
 const z=window.GrindFX?.wheel(i); c.translate(6+i*58,711+(z?.dy||0)); c.rotate((i%2?1:-1)*(t*1.32+(z?.phase||0))+(i%2?.19:0));c.drawImage(tooth,-37,-37,74,74);
 });
}
function lip(){
 rect(0,710,420,12,2,vert(710,12,'#fff1b5','#e0b250','#ad7130'),'#594223',1.4);
 rect(0,724,420,4,1,'#0a64895e');
 for(let i=0;i<24;i++)line(17*i-3,713,17*i+3,719,'#5c462555',4.5);
}
function guide(a,b,t){
 stack(()=>{c.lineCap='round';c.setLineDash([6,8]);c.lineDashOffset=-t*20;line(a.x,a.y,b.x,b.y,'#003b6266',5);line(a.x,a.y,b.x,b.y,'#ffffffdf',3);c.setLineDash([]);
 const f=Math.min(1,Math.max(0,(t%2.1-.2)/1.35)),x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f;
 circle(x,y,15,'#ffffff6a','#fff',2);circle(x,y,5,'white');});
}
let stage;
function paintFrame(g,t,fx,trail,showGuide,reduce,carry=0,overrideGuide=null){
 window.FruitReal?.beginFrame(t,reduce,g.tick+carry*90);
 c=screen;c.setTransform(canvas.width/420,0,0,canvas.height/800,0,0);
 if(!stage||stage.ref!==g.board){stage={ref:g.board,texture:backdrop(g)};}
 c.drawImage(stage.texture,0,0,420,800);stack(()=>{c.beginPath();c.rect(0,670,420,44);c.clip();roller(reduce?0:t)});
 for(const p of g.pieces){const {x,y}=px(p.body.getPosition());shade(p,x,y,p.body.getAngle());}
 const transient=document.getElementById('fruitfx'),front=transient.getContext('2d');
 const owners=window.DepthView?.frame(g,g.tick+carry*90,reduce);
 const ordered=owners?g.pieces:g.pieces.slice().sort((p,q)=>
  (p.mesh?(p.meshDepth||0):0)-(q.mesh?(q.meshDepth||0):0)||p.id-q.id);
 for(const p of ordered){
  if(owners&&(owners.has(p)||p.origin.kind==='glass'))continue;
  const {x,y}=px(p.body.getPosition());fruit(p,x,y,p.body.getAngle());
 }
 c=front;c.setTransform(transient.width/420,0,0,transient.height/800,0,0);
 c.clearRect(0,0,420,800);
 if(owners)for(const p of ordered)if(p.origin.kind==='glass'){const {x,y}=px(p.body.getPosition());fruit(p,x,y,p.body.getAngle());}
 if(window.GrindFX)window.GrindFX.feed(c,fruit);else{
 stack(()=>{c.beginPath();c.rect(0,80,420,624);c.clip();
 for(const f of fx)if(f.kind==='eat') {
 const u=f.age/f.life;fruit(f.piece,f.x,f.y+(700-f.y)*u,f.angle+u*.4,1-u*u);
 }});
 }
 lip(); window.KineticFeel?.drawLip(c); window.GrindFX?.overlay(c);
 window.KineticFeel?.draw(c);
 const aim=overrideGuide||g.board.hint[g.used];
 if(showGuide&&!trail&&aim){
 const [x,y,u,v]=aim;guide({x,y},{x:u,y:v},reduce?1.1:t);
 }
 stack(()=>{c.lineCap='round';for(const f of fx){
 const u=f.age/f.life;c.globalAlpha=1-u*u;
 if(f.kind==='particle')ellipse(f.x,f.y,f.r*(1-.4*u),f.r*(.75-.2*u),u*3,f.color);
 if(f.kind==='cutSpark'){
  const a=f.A,b=f.B;c.globalAlpha=(1-u)*(reduce?.66:.91);
  const dx=b.x-a.x,dy=b.y-a.y;
  line(a.x+dx*.76,a.y+dy*.76,b.x,b.y,f.color,1.5*(1-u)+.4);
  if(!reduce)line(a.x+dx*.91,a.y+dy*.91,b.x,b.y,'#fffff4',1.2*(1-u)+.25);
 }
 if(f.kind==='line'){
  const dx=f.B.x-f.A.x,dy=f.B.y-f.A.y;
  const e=Math.min(1,u*1.36),z=e*e*(3-2*e),x=f.A.x+dx*z,y=f.A.y+dy*z;
  // Thin steel glint follows the accepted cut; keep the plane visible without a full-band flare.
  const dry=f.color==='#e9554b',ax=f.A.x,ay=f.A.y;
  line(ax,ay,f.B.x,f.B.y,dry?'#913a35':'#163642',1.35);
  line(ax+dx*Math.max(0,z-.51),ay+dy*Math.max(0,z-.51),x,y,f.color,4.4*(1-u)+.8);
  line(ax+dx*Math.max(0,z-.29),ay+dy*Math.max(0,z-.29),x,y,'#f8fff3',1.9*(1-u)+.45);
  if(!reduce&&!dry&&u<.58)stack(()=>{c.translate(x,y);c.rotate(Math.atan2(dy,dx));ellipse(0,0,7.3*(1-u),2.1*(1-u),0,'#f5fff0c8');});
 }
 }
 });
 window.CutFX?.paint(c);
 if(g.blade){
 const s=g.blade,{A,dir}=s,q=Math.min(1,(s.clock+carry)/s.duration),at=s.span*q*q*(3-2*q);
 const x=A.x+dir.x*at,y=A.y+dir.y*at;
 const q0=Math.max(0,at-(reduce?26:88)),q1=Math.max(0,at-(reduce?17:52));
 stack(()=>{
  c.lineCap='round';
  const glow=c.createLinearGradient(A.x+dir.x*q0,A.y+dir.y*q0,x+.0001,y+.0001);
  glow.addColorStop(0,'#91e9ff00');glow.addColorStop(.67,'#b6efffc4');glow.addColorStop(1,'#f9ffff');
  line(A.x+dir.x*q0,A.y+dir.y*q0,x,y,glow,reduce?2.1:4.5);
  const beam=c.createLinearGradient(A.x+dir.x*q1,A.y+dir.y*q1,x+.0001,y+.0001);
  beam.addColorStop(0,'#ffffff00');beam.addColorStop(.7,'#f4ffffea');beam.addColorStop(1,'#ffffff');
  line(A.x+dir.x*q1,A.y+dir.y*q1,x,y,beam,reduce?.95:1.8);
  // Short silver blade with a small dark red/orange handle, not a full-board guide.
  c.translate(x,y);c.rotate(Math.atan2(dir.y,dir.x));
  pts([{x:13,y:0},{x:-1,y:-4.3},{x:-5,y:-2.1},{x:-5,y:2.8},{x:6,y:3.1}]);
  style(vert(-4.3,8,'#71919f','#edffff','#bddeeb','#fff'), '#365c6b',.75);
  rect(-13.9,-2.7,9.7,5.9,2,'#ad401f','#5a2519',.72);
  line(-11.9,-1.1,-6.3,-1.1,'#ffaf59',1.25);
 });
 }
 if(trail){
 stack(()=>{c.lineCap='round';const {a}=trail,hits=g.query(a,trail.b),{b,stop}=g.limit(a,trail.b);
 const tint=stop?'#ff6850':hits.length?'#ff9719':'#0d6e9399';
 line(a.x,a.y,b.x,b.y,tint,3.4);
 c.setLineDash([3.1,5.5]);line(a.x,a.y,b.x,b.y,'#fbffff',1.5);c.setLineDash([]);circle(a.x,a.y,5,'white',tint,2);
 circle(b.x,b.y,13,'#ffffff68','#fff',2);circle(b.x,b.y,4,'white');for(const hit of hits)for(const q of hit.hits)circle(q.x,q.y,5,'#fff','#ff9719',2);
 });
 }
}
window.PressArt={paintFrame,paint};
})();
