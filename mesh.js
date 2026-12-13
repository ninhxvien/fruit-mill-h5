/* Fruit Mill: convex 3D material surface used by a separate, stable 2D collision solver. */
((root)=>{
'use strict';
const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), scale=(a,k)=>a.map(x=>x*k),
 dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
 norm=a=>scale(a,1/(Math.hypot(...a)||1)), mix=(a,b,t)=>add(a,scale(sub(b,a),t)),
 v=(x,y,z=0)=>[x,y,z], origin=v(0,0), TAU=2*Math.PI;
function normals(ps){
 let n=v(0,0); for(let i=0;i<ps.length;i++)n=add(n,cross(ps[i],ps[(i+1)%ps.length]));return n;
}
function sphere(r,segments=28,rings=12){
 const slices=Array.from({length:rings-1},(_,i)=>{
  const t=(i+1)*Math.PI/rings;
  return Array.from({length:segments},(_,j)=>{
   const a=j/segments*TAU-Math.PI/2;return v(r*Math.sin(t)*Math.cos(a),r*Math.sin(t)*Math.sin(a),r*.83*Math.cos(t));
  });
 });
 const fs=[],face=p=>{const n=normals(p);if(dot(n,p[0])<0)p.reverse();fs.push({p});};
 for(let j=0;j<segments;j++){
  const k=(j+1)%segments;
  face([v(0,0,r*.83),slices[0][j],slices[0][k]]);
  for(let i=0;i<slices.length-1;i++)face([slices[i][j],slices[i+1][j],slices[i+1][k],slices[i][k]]);
  face([v(0,0,-r*.83),slices.at(-1)[k],slices.at(-1)[j]]);
 }
 return fs;
}
function box(w,h,d){
 const a=w/2,b=h/2,c=d/2,p=[v(-a,-b,-c),v(a,-b,-c),v(a,b,-c),v(-a,b,-c),v(-a,-b,c),v(a,-b,c),v(a,b,c),v(-a,b,c)];
 return [[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]].map(ids=>({p:ids.map(i=>p[i])}));
}
function prism(points, thickness){
 const p=points.map(([x,y])=>[x,y,thickness/2]);
 if(normals(p)[2]<0)p.reverse();
 const b=p.map(([x,y])=>[x,y,-thickness/2]);
 const faces=[{p},{p:b.slice().reverse()}];
 for(let i=0;i<p.length;i++){const j=(i+1)%p.length;faces.push({p:[b[i],b[j],p[j],p[i]]});}
 return faces;
}
const unique=ps=>{const m=new Map();for(const a of ps){const k=a.map(x=>Math.round(x*1e5)).join(',');if(!m.has(k))m.set(k,a);}return [...m.values()];};
function clip(mesh,n,h,side,radius,kind,serial){
 const out=[], boundary=[],eps=1e-7;
 for(const f of mesh){
  const vs=f.p,ps=[];
  for(let i=0;i<vs.length;i++){
   const a=vs[i],b=vs[(i+1)%vs.length],da=side*(dot(n,a)-h),db=side*(dot(n,b)-h);
   if(da>=-eps)ps.push(a);
   if(Math.abs(da)<=eps)boundary.push(a);
   if((da>eps&&db<-eps)||(da<-eps&&db>eps)){
     const q=mix(a,b,da/(da-db));ps.push(q);boundary.push(q);
   }
  }
  if(ps.length>=3){const p=unique(ps);if(p.length>=3&&Math.hypot(...normals(p))>eps)out.push({...f,p});}
 }
 const ps=unique(boundary);
 if(ps.length<3)return null;
 const outN=scale(n,-side), U=norm(Math.abs(outN[2])<.95?cross(v(0,0,1),outN):cross(v(0,1,0),outN)),V=cross(outN,U);
 const center=scale(ps.reduce(add,origin),1/ps.length);
 ps.sort((a,b)=>{const aa=sub(a,center),bb=sub(b,center);return Math.atan2(dot(aa,V),dot(aa,U))-Math.atan2(dot(bb,V),dot(bb,U));});
 const max=(a,u)=>Math.max(.01,...a.map(q=>Math.abs(dot(sub(q,center),u))));
 const rp=radius||max(ps,U);
 out.push({p:ps,cap:{serial,kind,o:center,u:U,v:V,rx:max(ps,U),ry:max(ps,V),radius:rp}});
 return out;
}
function cut(mesh,normal,h,gap=0,radius=1,kind='melon',serial=1){
 const n=norm(normal);
 return [-1,1].map(side=>clip(mesh,n,h+side*gap*.5,side,radius,kind,serial));
}
function volume(mesh){
 if(!mesh)return 0;
 let value=0;for(const f of mesh){const a=f.p[0];for(let j=1;j<f.p.length-1;j++)value+=dot(a,cross(f.p[j],f.p[j+1]));}
 return Math.abs(value/6);
}
function rotate(p,axis,theta){
 const s=Math.sin(theta),c=Math.cos(theta);
 return add(add(scale(p,c),scale(cross(axis,p),s)),scale(axis,dot(axis,p)*(1-c)));
}
function transform(mesh,axis,angle,delta=origin){
 const memo=new Map(),f=a=>{let q=memo.get(a);if(!q){q=add(rotate(a,axis,angle),delta);memo.set(a,q);}return q;};
 return mesh.map(face=>({p:face.p.map(f),...(face.cap?{cap:{...face.cap,o:f(face.cap.o),u:rotate(face.cap.u,axis,angle),v:rotate(face.cap.v,axis,angle)}}:{})}));
}
function baseRoll(p,t,soft=false){
 if(!p.meshAxis)return 0;
 const time=Math.max(0,(t-p.meshBorn)/90);
 // Build a seam before the two broad faces turn. Light shards turn first;
 // the heavy side opens more slowly. A damped reversal can show rind again.
 const u=Math.max(0,time-.027), weight=p.meshRatio??.5;
 const local=p.origin?.kind==='apple'?.64:1;
 const build=1-Math.exp(-u*(10-3*weight));
 const rebound=Math.sin(u*(9.2-2.1*weight))*Math.exp(-u*2.0);
 const stay=p.origin?.kind==='apple'?.12:.27;
 const rot=p.meshRoll*local*(stay*build+1.22*rebound*build);
 return rot*(soft?.59:1);
}
function roll(p,t,soft=false){return baseRoll(p,t,soft)+(p.touchRoll||0)*(soft?.3:1);}
function visualShift(p,t,soft=false){
 const age=Math.max(0,(t-p.meshBorn)/90),pulse=(1-Math.exp(-age*53))*Math.exp(-age*7.1);
 const weight=p.meshRatio??.5, max=p.origin?.kind==='apple'?3.25:p.origin?.kind==='melon'?8:4.3;
 const outward=max*(1.12-.54*weight)*pulse*(soft?.66:1)*(p.kerf>.4?.22:1);
 const [x,y]=p.meshOut||[0,0];
 const correction=p.touchPivot&&p.touchRoll?
  sub(rotate(p.touchPivot,p.meshAxis,baseRoll(p,t,soft)),rotate(p.touchPivot,p.meshAxis,roll(p,t,soft))):[0,0,0];
 const cap=(a,m)=>Math.max(-m,Math.min(m,a));
 return [x*outward+cap(correction[0],4),y*outward+cap(correction[1],4),
  (p.meshDepth||0)*(1-Math.exp(-age*21))+cap(correction[2],5)];
}

function proj(p,t,soft=false){
 const memo=new Map(),axis=p.meshAxis,angle=roll(p,t,soft),C=Math.cos(angle),S=Math.sin(angle);
 const f=a=>{let q=memo.get(a);if(q)return q;const [x,y,z]=a,k=(axis[0]*x+axis[1]*y)*(1-C);
 q=[x*C+axis[1]*z*S+axis[0]*k,y*C-axis[0]*z*S+axis[1]*k,z*C+(axis[0]*y-axis[1]*x)*S];memo.set(a,q);return q;};
 let bounds=p.meshVertices.map(f);
 const caps=p.meshCaps.map(c=>({p:c.p.map(f),m:c.cap,o:f(c.cap.o),u:f(c.cap.u),v:f(c.cap.v)}))
 .filter(c=>cross(c.u,c.v)[2]>.015).sort((a,b)=>a.o[2]-b.o[2]);
 bounds=bounds.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const side=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const a=[],b=[];
 for(const q of bounds){while(a.length>1&&side(a.at(-2),a.at(-1),q)<=1e-9)a.pop();a.push(q);}
 for(let i=bounds.length-1;i>=0;i--){const q=bounds[i];while(b.length>1&&side(b.at(-2),b.at(-1),q)<=1e-9)b.pop();b.push(q);}
 b.pop();a.pop();
 return {silhouette:a.concat(b),caps};
}
const api={add,sub,scale,dot,cross,norm,rotate,transform,sphere,box,prism,cut,volume,unique,roll,visualShift,proj};
if(typeof module!=='undefined')module.exports=api;else root.MillMesh=api;
})(globalThis);
