/*
 * Fruit Mill / garden materials
 * Original procedural 2.5D renderer. Orthographic sphere projection, organic
 * colour maps, separate fixed studio lights, and real cut polygons. No imports,
 * physics mutation, timers affecting play, image downloads, or GPU dependency.
 */
(() => {
'use strict';
const TAU = Math.PI*2, {sin,cos,abs,sqrt,max,min,atan2,exp,floor}=Math;
const sizes={melon:352,apple:192,orange:208,lemon:216,lime:216};
const atlas = new Map(), lightMaps=new Map(), edgeCache=new WeakMap();
let frameTime=0,frameTick=0,reduced=false,births=new WeakMap();
function beginFrame(t,soft,tick=0){
 if(t+1e-5<frameTime)births=new WeakMap();
 frameTime=t;frameTick=tick;reduced=soft;
}
function insideHull(ps,x,y){
 let sign=0;
 for(let i=0;i<ps.length;i++){
  const a=ps[i],b=ps[(i+1)%ps.length],z=(b.x-a.x)*(y-a.y)-(b.y-a.y)*(x-a.x);
  if(abs(z)<1e-6)continue;
  if(sign && z*sign<0)return false;sign=z;
 }
 return true;
}
const clamp=x=>max(0,min(1,x)), mix=(a,b,t)=>a+(b-a)*t;
function smooth(x){x=clamp(x);return x*x*(3-2*x)}
function falloff(x,y){return exp(-(x*x+y*y))}
function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216}
const rgen=rng(250),grid=Float32Array.from({length:65536},()=>2*rgen()-1);
function n(x,y){
 const a=floor(x),b=floor(y),u=x-a,v=y-b,i=(a&255),j=(b&255)*256,k=(i+1)&255,l=(j+256)&65535;
 return mix(mix(grid[j+i],grid[j+k],u),mix(grid[l+i],grid[l+k],u),v);
}
function image(size,h=size){const c=document.createElement('canvas');c.width=size;c.height=h;return c.getContext('2d')}
function stop(g,...cs){cs.forEach((col,i)=>g.addColorStop(i/(cs.length-1),col));return g}
function disk(c,x,y,w,h,ang,col){
 c.beginPath();c.ellipse(x,y,w,h,ang,0,TAU);c.fillStyle=col;c.fill();
}
function poly(ps){const path=new Path2D();path.moveTo(ps[0].x,ps[0].y);for(let i=1;i<ps.length;i++)path.lineTo(ps[i].x,ps[i].y);path.closePath();return path}
function line(c,path,color,w){c.strokeStyle=color;c.lineWidth=w;c.stroke(path)}
function drawMap(c,fn){
 const N=c.canvas.width,R=(N-2)/2,buffer=c.createImageData(N,N),out=buffer.data;
 for(let iy=0;iy<N;iy++) for(let ix=0;ix<N;ix++){
  const x=(ix+.5-N*.5)/R,y=(iy+.5-N*.5)/R,r2=x*x+y*y;
  if(r2>1.02)continue;
  const r=sqrt(r2),a=clamp((1-r)*R+.5);if(!a)continue;
  const i=(iy*N+ix)*4;
  fn(out,i,x,y,sqrt(max(0,1-r2)),r,a);
 }
 c.putImageData(buffer,0,0);
}
function body(k,N){
 const c=image(N),rand=rng(N+17);
 drawMap(c,(o,i,x,y,z,r,a)=>{
   // Local coordinates on a sphere whose pole tips slightly toward the player.
   const u=atan2(x,z*.942+y*.336),v=y*.942-z*.336;
   const big=n(x*4+z*2,y*6-z), grain=rand()-.5;
   const mottling=n(22*x-3*z,22*y+6*z),fine=n(x*74-z*3, y*74);
   let R,G,B;
   if(k==='melon'){
     // Long irregular, tapering, bifurcating green stripes, with speckled rind.
     const ridge=12*u+.6*sin(6*v+1.2*u)+.21*sin(19*v+3*u)+.19*cos(34*v-5*u);
     const map=n(x*18+2*z,13*y)*.43+n(42*x+z,y*39)*.29+n(80*x,74*y)*.16;
     const t=sin(ridge+.25*mottling+.13*fine)+map+.13*sin(41*u)+.18*big;
     const stripe= .64*smooth((t+.24)*2.8)+.36*smooth(.5+.66*t);
     const dry=big*.42+mottling*.31+fine*.20+grain*.19;
     const chartreuse=smooth(t-.38)*.25+.08*sin(7*u+2*v)+.34*dry;
     R=18+116*stripe+chartreuse*101+dry*47;
     G=105+104*stripe+chartreuse*42+dry*48;
     B=39+20*stripe+dry*28+12*big;
     const flex=clamp(.56+.43*sin(ridge*2+14*v+big*3))*smooth(fine+.24+grain*.9);
     R+=44*flex;G+=27*flex;B+=17*flex;
   }else if(k==='apple'){
     const striation=n(34*u+sin(7*v+big)*.6, v*3.8)+.5*n(100*u,v*9);
     const blush=clamp(.12+.85*powPole(v)+.22*big+.18*striation+.08*mottling);
     const fleck=smooth((grain+.24*fine-.53)*9);
     R=244+12*big+14*grain+8*striation;
     G=26+101*blush+9*striation+7*mottling+100*fleck;
     B=32-18*blush+9*big+10*grain+59*fleck;
   }else{
     // Orange skin is knurled: dimple pits sit just behind a narrow raised rim.
     const poreField=n(x*53+z*8,y*53+z*8),dot=smooth((poreField-.29)*2.4);
     const peel=.26*big+.12*mottling+.17*fine+.29*grain-.53*dot+.14;
     if(k==='lime'){R=119+peel*69;G=198+peel*54;B=22+peel*20}
     else if(k==='lemon'){R=249+peel*38;G=214+peel*54;B=13+peel*31}
     else{R=255+peel*46;G=141+peel*72;B=4+peel*22}
   }
   // The small dimple under the stem and the meridian ribs rotate with the skin.
   const pit=falloff(x*(k==='apple'?5.3:11),(y+(k==='apple'?.746:.854))*16);
   const lobes=k==='apple'? .05*cos(5*u)*v*v : .014*cos(12*u+big);
   const f=1-.43*pit+.09*falloff(x*6,(y+.692)*30)+lobes-.11*(1-z)*(1-z);
   o[i]=R*f;o[i+1]=G*f;o[i+2]=B*f;o[i+3]=a*255;
 });
 return c.canvas;
}
function powPole(x){return x*x*x*x*x*x}
function lights(k){
 // The light and reflected softboxes are screen-relative, never spun with the rind.
 const key=k==='apple'?'wax':k==='melon'?'rind':'pitted';
 if(lightMaps.has(key))return lightMaps.get(key);
 const wax=key==='wax',pitted=key==='pitted',N=pitted?216:256;
 const c=image(N),rand=rng(207);
 drawMap(c,(o,i,x,y,z,r,a)=>{
  let u=x,v=y;
  const rough=pitted?.056:.010;
  // A low-amplitude tilt of the normal softens studio reflections on rough peel.
  u+=rough*(n(76*x,76*y)+rand()-.5);v+=rough*(n(60*x-20,60*y-30)+rand()-.5);
  const key=-.46*u-.60*v+.655*z;
  const fill=clamp(.8*u-.42*v+.16*z),bounce=clamp(.46*u+.88*v-.31*z);
  const shade=clamp(.547-.605*key-.156*fill-.132*bounce+.015*(1-z));
  // Fresnel ring, narrow cool back light and broad bounced green-blue fill.
  const edge=(1-z)**3,side=falloff((u-.74)*4.6,(v+.26)*2);
  const lighter=.13*max(0,(key-.52)*2)+.15*edge+.09*side;
  const q=u+.368,s=v+.458;
  const across=4.4*(.75*q-.66*s),down=9.8*(.66*q+.75*s);
  const panel=falloff(across,down),soft=falloff(2.9*q,3.3*s);
  const line1=falloff(.90*across-.04,down*2.2-.55),line2=falloff(1.65*across-.19,3*down+1.1);
  const gleam=falloff(16*(u+.2),22*(v+.645));
  const white=clamp(lighter+.14*soft+(.22*panel+.24*line1+.28*line2+.41*gleam)*(wax?1.28:pitted?.72:1));
  const cooler=clamp(.92*u+.38*v-.38*z)**4*.42+edge*.29+.12*side;
  const cover=1-(1-white)*(1-shade)*(1-cooler);
  const s0=shade*(1-white)*(1-cooler),s1=white*(1-cooler);
  o[i]=(6*s0+255*s1+102*cooler)/(cover||1);
  o[i+1]=(12*s0+251*s1+198*cooler)/(cover||1);
  o[i+2]=(29*s0+238*s1+230*cooler)/(cover||1);
  o[i+3]=255*cover*a;
 });
 lightMaps.set(key,c.canvas);return c.canvas;
}
function topper(k){
 const c=image(244);c.translate(122,122);c.scale(.92,.92);
 const apple=k==='apple',melon=k==='melon',y=apple?-74:-85;
 // Soft contact shadow, stem and dried, oblique cut end.
 disk(c,2,y+1,18,6,.12,stop(c.createRadialGradient(0,y,0,0,y,18),'#371c0ca6','#2e180400'));
 c.lineCap='round';
 const stem=new Path2D();stem.moveTo(0,y);stem.bezierCurveTo(-3,y-12,-6,y-16,-14,-105);
 line(c,stem,'#4f3618',melon?6.5:7.8);line(c,stem,'#94612b',4.5);
 c.translate(-1.3,0);line(c,stem,'#e7c681',1.6);c.translate(1.3,0);
 disk(c,-14,-105,3.7,1.9,-.63,'#eac485');disk(c,-13,-105,1.9,1.2,-.63,'#ac7241');
 c.translate(-5,y-12);c.rotate(-.37);c.scale(apple?1.31:melon?.81:.95,apple?1.34:melon?.97:.92);
 const leaf=new Path2D('M 0 0 C 9 -19 28 -19 42 -15 Q 53 -12 62 -14 Q 44 8 23 7 Q 10 6 0 0');
 
 c.fillStyle=stop(c.createLinearGradient(0,-18,4,9),'#c6e84e','#80bf16','#32922c','#195b1e');c.fill(leaf);
 c.save();c.clip(leaf);
 c.fillStyle=stop(c.createLinearGradient(7,0,54,-14),'#699818','#4ca81d','#0e7c34');
 c.fill(new Path2D('M 0 1 Q 26 -10 63 -14 L 57 9 L -6 11 Z'));
 c.lineCap='round';
 for(let j=0;j<8;j++){
   const tx=3+j*6,ty=-tx*.33+.0018*tx*tx;
   const veins=new Path2D();veins.moveTo(tx,ty);veins.quadraticCurveTo(tx+4,ty-4,tx+7,ty-11);
   veins.moveTo(tx+1,ty);veins.quadraticCurveTo(tx+7,ty+1,tx+13,ty+6);
   line(c,veins,'#d9ed7488',.76);
 }
 line(c,new Path2D('M 0 0 Q 25 -10 63 -14'),'#fbf389df',1.42);
 c.restore();
 return c.canvas;
}
function face(k,N){
 const c=image(N),rand=rng(499),melon=k==='melon',apple=k==='apple';
 const citrus=k==='lime'?[161,217,44]:k==='orange'?[253,144,19]:[251,211,41];
 drawMap(c,(o,i,x,y,z,r,a)=>{
  const th=atan2(y,x),large=n(5*x,5*y),mid=n(24*x,24*y),fine=n(61*x,61*y),grain=rand()-.5;
  const edge=r+mid*.004+large*.012+fine*.002;
  const texture=4.1*large+5.5*mid+6.7*fine+18*grain;
  let R,G,B;
  if(melon) {
    const veins=n(15*x+4*r+mid*.48,15*y-6*r);
    const veinMask=smooth(1.1-abs(veins)*4.8)*clamp(.6+.5*mid);
    const light=sin(th*3+r*4)*9+large*10+18*veinMask;
    const pith=smooth((edge-.735)*7.6);
    const rind=smooth((edge-.879)*13.6);
    const green=smooth((edge-.948)*24);
    R=mix(mix(240+light*.32,255,pith),176,rind)-156*green;
    G=mix(mix(51+light+10*veins,239,pith),215,rind)-115*green;
    B=mix(mix(63+light*.62,184,pith),87,rind)-51*green;
  }else if(apple){
    const core=smooth((.29-r+.072*sin(5*th))/.11);
    const rim=smooth((edge-.909)*22);
    R=255-46*rim;G=241-25*core-190*rim;B=186-62*core-157*rim;
  }else{
    const angle=10*th+.17*sin(3*th+r)+.09*mid;
    const u=abs(sin(angle*.5))*r;
    const flesh=smooth((edge-.108)*26)*smooth((.873-edge)*28)*smooth((u-.031)*14);
    const vesicle=n(th*43+r*2.5,r*22+mid*.3)+.76*fine;
    const fiber=13*vesicle+14*sin(th*10)*sin(th*10)+12*large;
    const skin=smooth((edge-.90)*24);
    R=mix(255,citrus[0]+.56*fiber,flesh)-skin*(255-citrus[0]*.94);
    G=mix(248,citrus[1]+fiber,flesh)-skin*(248-citrus[1]*.92);
    B=mix(197,citrus[2]+1.5*fiber+14,flesh)-skin*(197-citrus[2]);
  }
  const shine=smooth((grain+fine*.38+.26*mid-.54)*6)*68*(1-smooth((edge-.77)*6));
  const f=1-.089*(.5*y+.42*x+.36)-.1*smooth((edge-.91)*11);
  o[i]=R*f+texture+shine;o[i+1]=G*f+texture+shine;o[i+2]=B*f+texture+shine;o[i+3]=255*a;
 });
 c.translate(N*.5,N*.5);c.scale((N-2)/200,(N-2)/200);
 if(melon||apple){
  const count=melon?19:5;
  for(let j=0;j<count;j++){
    const angle=j*TAU/count+.13*(rand()-.5),d=melon?41+22*rand():16;
    c.save();c.rotate(angle);c.translate(0,d);c.rotate(melon?.65*(rand()-.5):.14);
    const s=melon?.73+.4*rand():1.36;c.scale(s,s);
    disk(c,0,.5,5.2,8,.11,melon?'#ac1e2d85':'#a36a266b');
    c.fillStyle=stop(c.createLinearGradient(-3,-3,4,3),'#724730','#2a100c','#170c10');
    c.fill(new Path2D('M 0 -6 Q 7 3 2 6 Q 0 7 -2 6 Q -7 3 0 -6'));
    disk(c,-1.45,.4,.76,2.27,.29,'#e8b9a0c9');disk(c,1,5,.9,.56,0,'#ffcf868c');
    c.restore();
  }
 }else{
  for(let j=0;j<195;j++){
   const a=j%10*TAU/10+.115+rand()*.388,d=23+rand()*52;
   disk(c,cos(a)*d,sin(a)*d,.4+rand(),1.5+rand()*3,a+1.57+.2*(rand()-.5),rand()<.33?'#c17c0730':'#ffffbc72');
  }
 }
 return c.canvas;
}
function dew(k,N){
 const c=image(N),rand=rng(2089+N);c.translate(N/2,N/2);c.scale((N-2)/200,(N-2)/200);
 for(let j=0;j<(k==='melon'?32:14);j++){
  const a=rand()*TAU,d=sqrt(rand())*87;
  const x=cos(a)*d,y=sin(a)*d,r=.56+rand()**3*(k==='melon'?2.35:2.65);
  disk(c,x+.34*r,y+.42*r,r*1.18,r*1.14,0,'#2a350c3b');
  const water=stop(c.createLinearGradient(x-r*.45,y-r,x+r*.4,y+r),'#edffffb0','#19290d57','#122b1436','#fbffcdce');
  disk(c,x,y,r,r*1.08,.12,water);disk(c,x-.35*r,y-.53*r,.43*r,.26*r,-.47,'#ffffffe8');
 }
 return c.canvas;
}
function ensure(k,cut){
 let item=atlas.get(k);if(!item){item={};atlas.set(k,item)}
 if(cut){item.face??=face(k,sizes[k])}
 else if(!item.body){
  item.body=body(k,sizes[k]);item.light=lights(k);item.stem=topper(k);item.dew=dew(k,sizes[k]);
 }
 return item;
}
const softShadow=(()=>{
 const c=image(160);
 const g=c.createRadialGradient(80,80,0,80,80,80);
 g.addColorStop(0,'#03203a79');g.addColorStop(.61,'#0827446e');g.addColorStop(.755,'#03243b53');g.addColorStop(.81,'#05273c35');g.addColorStop(.9,'#0346750d');g.addColorStop(1,'#08375300');
 c.fillStyle=g;c.fillRect(0,0,160,160);return c.canvas;
})();
function sliceData(p){
 let data=edgeCache.get(p);if(data)return data;
 const shape=poly(p.poly),r=p.origin.r||p.origin.h;
 const seams=p.seams||p.poly.map((a,i)=>({a,b:p.poly[(i+1)%p.poly.length]})).filter(({a,b})=>{
  const x=(a.x+b.x)*.5-p.offset.x,y=(a.y+b.y)*.5-p.offset.y;return x*x+y*y<r*r*.981;
 });
 const lips=[];
 for(const seam of seams){
  const {a,b}=seam;
  const dx=b.x-a.x,dy=b.y-a.y,l=sqrt(dx*dx+dy*dy);if(l<1.2)continue;
  const side=dx*a.y-dy*a.x>0?-1:1;
  const w=min(6.6,r*.078, .29*abs(dx*a.y-dy*a.x)/l, .09*l);
  if(w<.015)continue;
  const nx=-dy/l*side,ny=dx/l*side;
  const room=max(0,...p.poly.map(q=>(q.x-a.x)*nx+(q.y-a.y)*ny));
  const faceDepth=min(r*.51,l*.281,room*.82);
  const lip=new Path2D(),glints=new Path2D(),pools=new Path2D();
  const rand=rng(floor(153*(a.x+a.y)+l*127));
  const height=t=>w*sqrt(max(0,4*t*(1-t)))*(.93+.065*n(17*t,a.x)+.054*n(36*t,b.y));
  const count=max(12,floor(l*.43));
  for(let i=0;i<=count;i++){const t=i/count;lip.lineTo(l*t,height(t))}
  for(let u=rand()*l*.14;u<l;u+=7+rand()*19){
   const v=min(l,u+l*(.013+.11*rand()));
   glints.moveTo(u,height(u/l));glints.quadraticCurveTo((u+v)*.5,height((u+v)*.5/l),v,height(v/l));
   if(rand()<.63){const r=.27+rand()*.72;pools.moveTo(v+r,height(v/l)+.4);pools.ellipse(v,height(v/l)+.4,r,r*.72,0,0,TAU)}
  }
  const zone=new Path2D(lip);zone.lineTo(l,-1);zone.lineTo(0,-1);zone.closePath();
  lips.push({x:a.x,y:a.y,angle:atan2(dy,dx),l,w,side,zone,lip,glints,pools,seam,faceDepth});
 }
 data={shape,lips,stemOn:insideHull(p.poly,p.offset.x-.026*r,p.offset.y-r*(p.origin.kind==='apple'?.75:.87))};edgeCache.set(p,data);return data;
}

const bevel={
 melon:['#660818df','#a40921a0','#e6192777','#ffd8af8a'],
 apple:['#761f0ad6','#ae612e9a','#e1a15083','#fffce0c2'],
 orange:['#813100da','#aa4f0094','#e7780b66','#fff6d385'],
 lime:['#365711d6','#5f830695','#86af1977','#ffffc486'],
 lemon:['#7d4a0ad1','#ba8b0799','#ebb93170','#fffdeb96']
};
function edge(c,e,k,angle){
 const {x,y,l,w,side,zone,lip,glints,pools}=e,colors=bevel[k];
 c.save();c.translate(x,y);c.rotate(e.angle);c.scale(1,side);
 const u=angle+e.angle,nl=side*(.55*sin(u)-.83*cos(u)),depth=.79+.31*nl;
 c.scale(1,depth);
 const g=c.createLinearGradient(0,0,0,w+.15);
 g.addColorStop(0,colors[0]);g.addColorStop(.27,colors[1]);g.addColorStop(.78,colors[2]);g.addColorStop(1,colors[3]);
 c.fillStyle=g;c.fill(zone);
 // Tapered, irregular highlights follow the precise chord, not the outside shell.
 c.lineCap='round';c.lineJoin='round';
 line(c,lip,colors[3],.88);
 line(c,glints,'#fffedaad',1.23);c.fillStyle='#fffcebcd';c.fill(pools);
 c.restore();
}
function skin(c,map,r,offset){
 const w=r*map.width/(map.width-2);c.drawImage(map,offset.x-w,offset.y-w,2*w,2*w);
}
const zero={x:0,y:0};
// The remaining ingredients have different material responses. Polished
// steel keeps its rotating "blocked" stamp; the bubbles keep their transparency.
const props=new Map();
function steel(){
 const c=image(166),rand=rng(422);
 drawMap(c,(o,i,x,y,z,r,a)=>{
   const h=(-.22*x-.88*y)*2*z+.25*z;
   const f=clamp(.5+.5*h);
   const sky=smooth((f-.42)*13);
   const strip=falloff((h-.06)*10,0)+.77*falloff((h+.45)*12,0);
   const spec=falloff((x+.33)*3,(y+.54)*5)+.28*falloff((x-.66)*7,(y-.33)*4);
   const etch=sin(r*460)*.023+rand()*.026;
   const ring=1-.63*smooth(1-abs(r-.73)*29)+.4*smooth(1-abs(r-.685)*40);
   const t=clamp((.105+.45*sky+.5*strip+.58*spec+.31*(1-z)**3+etch)*ring);
   o[i]=t*249;o[i+1]=t*246+11;o[i+2]=t*226+40;o[i+3]=255*a;
 });
 return c.canvas;
}
function stamp(){
 const c=image(108);c.translate(54,54);c.rotate(.6);
 c.beginPath();c.roundRect(-29,-29,58,58,9);
 c.fillStyle=stop(c.createLinearGradient(-18,-23,17,32),'#031a2b','#385368');c.fill();
 c.strokeStyle=stop(c.createLinearGradient(-18,-23,17,32),'#ecfcff','#899cab','#dbeeff');c.lineWidth=3.7;c.stroke();
 c.beginPath();c.roundRect(-15,-4.7,30,9.4,1.5);c.fillStyle='#edf9ff';c.fill();
 return c.canvas;
}
function bubble(){
 const c=image(324);
 drawMap(c,(o,i,x,y,z,r,a)=>{
  const stripe=sin((atan2(x,y)+.43)*3);
  const wall=smooth((r-.55)*2.41),caustic=falloff((r-.86-.007*stripe)*41,0);
  const edge=falloff((r-.97)*38,0);
  const t=clamp(.36-.58*y-.36*x+.38*wall);
  const light=clamp(.21*wall+.72*caustic+.35*edge);
  const gleam=clamp(falloff((x+.34)*3,(y+.58)*5)+.79*falloff((x-.5)*4,(y-.48)*4));
  const q=clamp(.14+.51*wall+gleam*.49+caustic*.46+edge*.47);
  o[i]=11+79*t+96*light+141*gleam;
  o[i+1]=123+83*t+96*light+58*gleam;
  o[i+2]=188+63*t+122*light+71*gleam;
  o[i+3]=q*255*a;
 });
 c.translate(162,162);c.scale(1.61,1.61);
 c.lineCap='round';
 const glints=[[85,3.75,4.64,8,'#ffffffdc'],[84,4.78,4.95,5,'#ffffffec'],[95,3.45,4.87,2,'#ffffffdf'],[75,.5,1.19,5,'#ffffffb8'],[71,.68,.99,3,'#ffffff8c'],[87,1.48,2.03,3,'#96fff5c7']];
 for(const [r,start,end,w,col] of glints){c.beginPath();c.arc(0,0,r,start,end);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
 disk(c,-38,-58,22,8,-.51,'#ffffffdb');disk(c,-9,-72,5.1,3.6,-.03,'#fff');
 disk(c,-69,-34,3.2,4.7,.55,'#ffffffae');disk(c,-14,74,5,2.2,.26,'#ddffffd7');
 return c.canvas;
}
function hardCandy(seed){
 const c=image(58);
 const hue=[[253,169,16],[243,28,91],[9,189,239],[114,207,12]][seed%4];
 drawMap(c,(o,i,x,y,z,r,a)=>{
   const light=.43+.69*clamp(-.51*x-.66*y+.64*z)+.17*(1-z)**2;
   const bloom=clamp((.7*x+.45*y+.08*z))**3;
   const spec=falloff((x+.28)*6,(y+.52)*8)+.42*falloff((x+.42)*3,(y+.45)*4)+.24*bloom;
   for(let j=0;j<3;j++) o[i+j]=hue[j]*light+255*spec+42*bloom;
   o[i+3]=a*255;
 });return c.canvas;
}
function caramel(o){
 const c=image(o.w*2+4,o.h*2+4);c.scale(2,2);c.translate(1,1);
 const {w,h,radius:rad}=o,rand=rng(1492);
 c.beginPath();c.roundRect(0,0,w,h,rad);c.clip();c.fillStyle='#ffb519';c.fillRect(0,0,w,h);
 // Repeating bands bow over the cylindrical candy instead of lying flat.
 for(let x=-h;x<w;x+=38) {
   c.beginPath();c.moveTo(x,0);c.bezierCurveTo(x+.31*h,h*.38,x+.38*h,h*.84,x+.63*h,h);
   c.lineTo(x+.63*h+16,h);c.bezierCurveTo(x+.38*h+16,h*.84,x+.31*h+16,h*.38,x+16,0);
   c.fillStyle='#f85119';c.fill();c.strokeStyle='#ffd86698';c.lineWidth=1.5;c.stroke();
 }
 const coat=c.createLinearGradient(0,0,0,h);
 for(const [t,col] of [[0,'#6f2802be'],[.06,'#fffabcc8'],[.115,'#ffe7a387'],[.25,'#fffbe133'],[.43,'#ffbb0022'],[.72,'#a338005c'],[.92,'#822500be'],[.985,'#ffd552a8'],[1,'#652700c8']])coat.addColorStop(t,col);
 c.fillStyle=coat;c.fillRect(0,0,w,h);
 const gloss=c.createLinearGradient(0,0,w,0);
 for(const [t,col] of [[0,'#71321266'],[.028,'#fff7885d'],[.14,'#fff0a800'],[.88,'#f2850000'],[.96,'#7d200871'],[.992,'#fff7aec7'],[1,'#902b14']])gloss.addColorStop(t,col);
 c.fillStyle=gloss;c.fillRect(0,0,w,h);
 const shine=c.createLinearGradient(1,0,w,0);
 shine.addColorStop(0,'#ffffff00');shine.addColorStop(.07,'#fffecddb');shine.addColorStop(.66,'#fffdee6a');shine.addColorStop(1,'#ffffff00');
 c.beginPath();c.roundRect(8,h*.15,w-16,h*.07,1.7);c.fillStyle=shine;c.fill();
 for(let i=0;i< .064*w*h;i++){const r=.12+rand()**4*.71;disk(c,rand()*w,rand()*h,r,r,0,i%3?'#fff7b460':'#8a120039')}
 return c.canvas;
}
function cached(key,make){
 if(!props.has(key))props.set(key,make());
 return props.get(key);
}
function extra(c,p,x,y,a,scale){
 const o=p.origin,{kind:k,r}=o;
 if(k!=='metal'&&k!=='glass'&&k!=='sugar'&&k!=='bead')return false;
 c.save();c.translate(x,y);c.scale(scale,scale);
 switch(k){
 case 'sugar':{
   c.rotate(a);
   const data=p.cut?sliceData(p):null;
   if(data)c.clip(data.shape);
   const t=cached('c'+o.w+'x'+o.h,()=>caramel(o));
   c.drawImage(t,p.offset.x-o.w*.5-1,p.offset.y-o.h*.5-1,o.w+2,o.h+2);
   if(data)for(const e of data.lips)edge(c,e,'orange',a);
   break;
 }
 case 'metal':skin(c,cached('steel',steel),r,zero);c.rotate(a);c.drawImage(cached('stamp',stamp),-.65*r,-.65*r,1.3*r,1.3*r);break;
 case 'glass':skin(c,cached('bubble',bubble),r,zero);break;
 case 'bead':skin(c,cached('b'+o.seed,()=>hardCandy(o.seed)),r,zero);break;
 }
 c.restore();return true;
}

// Display only a projected cross-section adjacent to its actual cut edge.
// The clipped rind is still the body: never paint the whole hull as pulp.
function exposed(c,e,map,angle,latest){
 const {l,faceDepth,side,seam}=e;
 if(faceDepth<.28)return;
 let born=births.get(seam);
 if(!born){born={time:frameTime,angle};births.set(seam,born)}
 const dt=max(0,frameTime-born.time);
 const spin=min(1,abs(angle-born.angle)*1.3);
 const u=latest?smooth(dt/.205):1;
 // Fresh, nearly edge-on face opens while the rigid body starts to turn.
 // Reduced motion uses a narrow, stationary face rather than an unfurl.
 const stretch=reduced?.41:mix(.045,.84+.16*spin,u);
 const depth=max(.48,faceDepth*stretch);
 c.save();c.translate(e.x,e.y);c.rotate(e.angle);c.scale(1,side);
 c.beginPath();c.rect(0,0,l,depth+.4);c.clip();
 c.beginPath();c.ellipse(l*.5,0,l*.5,depth,0,0,TAU);c.clip();
 c.drawImage(map,0,-depth,l,2*depth);
 const sideLight=c.createLinearGradient(0,0,0,depth);
 sideLight.addColorStop(0,'#55151240');sideLight.addColorStop(.31,'#530d0500');
 sideLight.addColorStop(.86,'#32140612');sideLight.addColorStop(1,'#20130930');
 c.fillStyle=sideLight;c.fillRect(0,0,l,depth+.2);
 // A hairline shadow on the edge, without a painted halo over the skin.
 const hair=c.createLinearGradient(0,0,0,min(depth,2.8));
 hair.addColorStop(0,'#ffefc686');hair.addColorStop(1,'#fff3c600');
 c.fillStyle=hair;c.fillRect(0,0,l,min(depth,2.8));
 c.restore();
}
const projected=new WeakMap();
const palette={
 melon:['#32893a','#f04456','#fff1b2','#206234'],apple:['#b92232','#ffe0a9','#fff3cd','#8c1d2d'],
 orange:['#d7801c','#f6a138','#ffde81','#bd5f12'],lemon:['#cda81b','#fbe152','#fff3a1','#a99013'],
 lime:['#71a32b','#b8df5e','#f1f3a5','#4e781a'],sugar:['#e77b10','#ffc155','#fff1b1','#be630b']
};
function shape3(points){
 if(points.length<3)return null;
 const path=new Path2D();path.moveTo(points[0][0],points[0][1]);
 for(let i=1;i<points.length;i++)path.lineTo(points[i][0],points[i][1]);path.closePath();
 return path;
}
function shapeFor(p){
 const modelTick=Math.min(frameTick,p.meshBorn+360);
 let m=projected.get(p);if(m&&m.tick===modelTick&&m.reduce===reduced&&m.contact===(p.touchRoll||0))return m;
 const view=window.MillMesh.proj(p,modelTick,reduced);
 m={...view,shape:shape3(view.silhouette),tick:modelTick,reduce:reduced,contact:p.touchRoll||0};projected.set(p,m);return m;
}
function drawMesh(c,p,x,y,a,scale){
 const m=shapeFor(p);if(!m.shape)return false;
 const k=p.origin.kind,ink=palette[k]||palette.sugar,{r,w,h}=p.origin,body=sizes[k]?ensure(k,false):null;
 c.save();c.translate(x,y);c.scale(scale,scale);c.rotate(a);
 const shift=window.MillMesh.visualShift(p,frameTick,reduced);c.translate(shift[0],shift[1]);
 c.fillStyle=ink[0];c.fill(m.shape);
 c.save();c.clip(m.shape);
 if(body){
  // Surface grain follows the original fruit-local origin; cap mapping is projected in 3D.
  const swell=1.042;skin(c,body.body,r*swell,p.offset);
  skin(c,body.dew,r*swell,p.offset);
  c.translate(p.offset.x,p.offset.y);c.rotate(-a);skin(c,body.light,r*swell,zero);c.rotate(a);c.translate(-p.offset.x,-p.offset.y);
 }else{
  const img=cached('c'+w+'x'+h,()=>caramel(p.origin));
  c.drawImage(img,p.offset.x-w*.5-1,p.offset.y-h*.5-1,w+2,h+2);
 }
 c.restore();
 c.lineJoin='round';c.strokeStyle=ink[3]+'80';c.lineWidth=.95;c.stroke(m.shape);
 for(const face of m.caps){
  const path=shape3(face.p);if(!path)continue;
  const {o,u,v,m:f}=face;
  c.fillStyle=ink[1];c.fill(path);
  if(body){
   const image=ensure(k,true).face;
   c.save();c.clip(path);c.transform(u[0],u[1],v[0],v[1],o[0],o[1]);
   // UV anchored to the face's own 3D plane. Recut children retain this basis.
   c.drawImage(image,-f.rx*1.06,-f.ry*1.06,f.rx*2.12,f.ry*2.12);
   c.restore();
  }
  const light=max(0,min(1,.5+.5*(u[0]*v[1]-u[1]*v[0])));
  c.save();c.clip(path);
  const shade=c.createLinearGradient(o[0]-13,o[1]-17,o[0]+12,o[1]+18);
  shade.addColorStop(0,'#fff5c829');shade.addColorStop(.49,'#fff5c800');shade.addColorStop(1,'#38101f43');
  c.fillStyle=shade;c.globalAlpha=.75+.24*light;c.fill(path);c.restore();
  c.strokeStyle=ink[2]+'cf';c.lineWidth=k==='melon'?1.4:.94;c.stroke(path);
 }
 if(body&&p.stem){
  const mx=window.MillMesh,angle=mx.roll(p,frameTick,reduced),q=mx.rotate(p.stem.at,p.meshAxis,angle),up=mx.rotate(p.stem.up,p.meshAxis,angle);
  const w=r*122/92,base=r*(k==='apple'?.74:.85);
  c.save();c.translate(q[0],q[1]);c.rotate(Math.atan2(up[1],up[0])+Math.PI/2);
  c.drawImage(body.stem,-w,base-w,2*w,2*w);c.restore();
 }
 c.restore();return true;
}
function draw(c,p,x,y,a,scale=1){
 const {kind:k,r}=p.origin;if(p.mesh&&drawMesh(c,p,x,y,a,scale))return true;
 if(!sizes[k])return extra(c,p,x,y,a,scale);
 const set=ensure(k,false);
 c.save();c.translate(x,y);c.scale(scale,scale);
 if(p.cut){
  c.rotate(a);const data=sliceData(p);
  c.save();c.clip(data.shape);
  skin(c,set.body,r,p.offset);
  c.translate(p.offset.x,p.offset.y);c.rotate(-a);skin(c,set.light,r,zero);
  c.rotate(a);c.translate(-p.offset.x,-p.offset.y);skin(c,set.dew,r,p.offset);
  const faceMap=ensure(k,true).face;
  for(const e of data.lips)exposed(c,e,faceMap,a,e.seam.depth===p.cut);
  c.restore();
  if(data.stemOn){
   const w=r*122/92;
   c.drawImage(set.stem,p.offset.x-w,p.offset.y-w,w*2,w*2);
  }
 }else{
  c.rotate(a);skin(c,set.body,r,p.offset);c.rotate(-a);skin(c,set.light,r,zero);
  c.rotate(a);skin(c,set.dew,r,p.offset);
  const w=r*122/92;c.drawImage(set.stem,-w,-w,w*2,w*2);
 }
 c.restore();return true;
}
function shade(c,p,x,y,a){
 const {kind:k,r}=p.origin;if(!sizes[k]&&k!=='glass'&&k!=='metal'&&k!=='sugar'&&k!=='bead')return false;
 if(p.mesh){const {shape}=sliceData(p);if(!shape)return false;c.save();c.translate(x+2.2,y+4.4);c.rotate(a);c.fillStyle='#06314733';c.fill(shape);c.restore();}
 else if(!p.cut&&r){
  const t=r*(k==='bead'?1.32:1.28);
  if(k==='glass')c.save(),c.globalAlpha*=.45;
  c.drawImage(softShadow,x+.083*r-t,y+.127*r-t,2*t,2*t);
  if(k==='glass')c.restore();
 }else{
  const {shape}=sliceData(p);c.save();c.translate(x+2.2,y+4.4);c.rotate(a);
  c.fillStyle='#06314741';c.fill(shape);c.lineJoin='round';line(c,shape,'#0b374512',4);c.restore();
 }
 return true;
}
function materials(p){
 const k=p.origin.kind;
 const skin=sizes[k]?ensure(k,false):null,body=skin?.body;
 return {body:body||cached('c'+p.origin.w+'x'+p.origin.h,()=>caramel(p.origin)),
  cap:sizes[k]?ensure(k,true).face:null, polish:skin?.light||null, stem:skin?.stem||null,palette:palette[k]||palette.sugar};
}
window.FruitReal=Object.freeze({draw,shade,beginFrame,materials});
// Prime cut surfaces off the input path. An on-demand lookup also works if the
// player switches boards before the browser has any idle time.
const jobs=['melon','orange','apple','lemon','lime'].flatMap(k=>[()=>ensure(k,false),()=>ensure(k,true)]);
const idle=window.requestIdleCallback?fn=>requestIdleCallback(fn,{timeout:650}):fn=>setTimeout(fn,50);
function prepare(){if(!jobs.length)return;jobs.shift()();if(jobs.length)idle(prepare)}
idle(prepare);
})();
