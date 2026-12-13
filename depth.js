/* Shared depth buffer for solid cut pieces. Never used by gameplay or input.
   Active only where a cut mesh can overlap another body. Nothing is uploaded. */
(()=>{
'use strict';
const layer=document.getElementById('fruit3d'),qs=new URLSearchParams(location.search),M=window.MillMesh;
const doQA=qs.get('qa')==='1',forced=qs.get('canvas')==='1';
let gl,shader,U,seen=new Map(),links=new Map(),images=new WeakMap(),stock=new Map(),quad,white;
let skinGrid;
let drawCalls=0,triangles=0,lost=false,phase='sleep';
function access(){return {mode:phase,drawCalls,triangles};}
function shaderOf(type,code){
 const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;
}
function solidColor(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);}
function init(){
 if(forced||lost)return false;
 if(shader)return true;
 try{
  gl=layer.getContext('webgl2',{alpha:true,depth:true,premultipliedAlpha:true,
   antialias:false,stencil:false,preserveDrawingBuffer:doQA,powerPreference:'low-power'});
  if(!gl)return false;
  const vert=shaderOf(gl.VERTEX_SHADER,`#version 300 es
  precision highp float; precision highp int;
  layout(location=0) in vec3 aPos;
  layout(location=1) in vec2 aUv;
  layout(location=2) in vec3 aNormal;
  uniform vec4 uPose;
  uniform vec3 uSpin;
  uniform vec3 uShift;
  uniform vec2 uSize;
  uniform vec3 uRadii;
  uniform int uType;
  out vec2 vUv;
  out vec3 vNorm;

  vec3 rotate(vec3 p, vec3 axis, float a){
   float c=cos(a),s=sin(a);return p*c+cross(axis,p)*s+axis*dot(axis,p)*(1.0-c);
  }
  void main(){
   vec3 ax=vec3(uSpin.xy,0.0);
   vec3 q=vec3(aPos.xy*uSize,aPos.z),r=rotate(q,ax,uSpin.z)+uShift;
   vec3 n=rotate(aNormal,ax,uSpin.z);
   vNorm=vec3(n.x*uPose.z-n.y*uPose.w,n.x*uPose.w+n.y*uPose.z,n.z);
   float x=r.x*uPose.z-r.y*uPose.w+uPose.x;
   float y=r.x*uPose.w+r.y*uPose.z+uPose.y;
   if(uType==1){vec2 uv=q.xy/uRadii.xy;r.z+=uRadii.z*sqrt(max(0.0,1.0-dot(uv,uv)));}
   gl_Position=vec4(x/210.0-1.0,1.0-y/400.0,-r.z/340.0,1.0);
   vUv=aUv;
  }`);
  const frag=shaderOf(gl.FRAGMENT_SHADER,`#version 300 es
  precision highp float; precision highp int;
  uniform sampler2D uMap;
  uniform sampler2D uPolish;
  uniform bool uShell;
  uniform vec3 uTint;
  uniform int uType;
  in vec2 vUv;
  in vec3 vNorm;

  out vec4 color;
  void main(){
   vec4 texel=texture(uMap,vUv);
   vec3 c;

   if(uType==1||uType==2){
    if(texel.a<0.09)discard;
    color=vec4(texel.rgb*texel.a,texel.a);
   }else if(uType==3){
    color=vec4(uTint,1.0);
   }else{
    vec3 n=normalize(vNorm);
    c=mix(uTint,texel.rgb,smoothstep(0.07,0.95,texel.a));
    float light=clamp(dot(n,normalize(vec3(-0.45,-0.64,0.77))),-1.0,1.0);
    float rim=pow(1.0-abs(n.z),2.0);
    if(uShell){
     // Reuse the same studio light map as the untouched fruit. Its coordinates
     // are screen-relative to the rotated normal, not baked into the slice.
     vec4 softbox=texture(uPolish,vec2(0.5)+n.xy*0.496);
     c=mix(c,softbox.rgb,softbox.a)*(0.98+0.025*light);
    }else c *= (0.85+0.18*light)-0.054*rim;
    color=vec4(c,1.0);
   }

  }`);
  shader=gl.createProgram();gl.attachShader(shader,vert);gl.attachShader(shader,frag);gl.linkProgram(shader);
  if(!gl.getProgramParameter(shader,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(shader));gl.deleteShader(vert);gl.deleteShader(frag);
  U=Object.fromEntries(['uPose','uSpin','uShift','uSize','uMap','uPolish','uShell','uTint','uRadii','uType'].map(k=>[k,gl.getUniformLocation(shader,k)]));
  gl.useProgram(shader);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0,0,0,0);gl.uniform1i(U.uMap,0);gl.uniform1i(U.uPolish,1);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  const q=document.createElement('canvas');q.width=q.height=2;q.getContext('2d').fillRect(0,0,2,2);white=getTex(q);
  quad=makeBuffer([
   -1,-1,0,0,0,0,0,1,   1,-1,0,1,0,0,0,1,   1,1,0,1,1,0,0,1,
   -1,-1,0,0,0,0,0,1,   1, 1,0,1,1,0,0,1,  -1,1,0,0,1,0,0,1
  ]);
  const grid=[],n=10;
  function vertex(i,j){const a=i/n,b=j/n;grid.push(2*a-1,2*b-1,0,a,b,0,0,1);}
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){vertex(i,j);vertex(i+1,j);vertex(i+1,j+1);vertex(i,j);vertex(i+1,j+1);vertex(i,j+1);}
  skinGrid=makeBuffer(grid);
  return true;
 }catch(e){if(doQA)console.warn(String(e));shader=null;lost=true;layer.hidden=true;return false;}
}
layer.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;layer.hidden=true;});
layer.addEventListener('webglcontextrestored',()=>{shader=null;images=new WeakMap();links.clear();lost=false;});
function makeBuffer(data){
 const b=gl.createBuffer(),vao=gl.createVertexArray();gl.bindVertexArray(vao);
 gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0);
 gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.FLOAT,false,32,12);
 gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,3,gl.FLOAT,false,32,20);
 return {b,vao,n:data.length/8};
}
function getTex(im){
 if(!im)return white;
 let t=images.get(im);
 if(t)return t;
 t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);images.set(im,t);return t;
}
function group(p){
 let cached=links.get(p);if(cached)return cached;
 const q=[],caps=[],o=p.origin,r=o.r||1,u=p.skin||{at:[p.offset.x,p.offset.y,0],u:[1,0,0],v:[0,1,0],w:[0,0,1]};
 function pack(face,cap){
  let a=face.p;
  if(a.length<3)return;
  const n=cap?M.cross(cap.u,cap.v):M.norm(M.cross(M.sub(a[1],a[0]),M.sub(a[2],a[0])));
  const put=(list,e)=>{
   const v=M.sub(e,u.at),x=M.dot(v,u.u),y=M.dot(v,u.v),z=M.dot(v,u.w);let UV,N;
   if(cap){
    const d=M.sub(e,cap.o);UV=[.5+.5*M.dot(d,cap.u)/(cap.rx*1.06),.5+.5*M.dot(d,cap.v)/(cap.ry*1.06)];N=n;
   }else if(o.r){UV=[.5+.5*x/(r*1.02),.5+.5*y/(r*1.02)];N=M.norm(M.add(M.add(M.scale(u.u,x),M.scale(u.v,y)),M.scale(u.w,z*1.45)));}
   else{UV=[.5+x/(o.w+2),.5+y/(o.h+2)];N=n;}
   list.push(...e,...UV,...N);
  };
  const list=cap?caps:q;
  for(let i=1;i<a.length-1;i++){put(list,a[0]);put(list,a[i]);put(list,a[i+1]);}
 }
 for(const face of p.mesh)pack(face,face.cap);
 const mats=FruitReal.materials(p);
 cached={skin:makeBuffer(q),caps:makeBuffer(caps),skinTex:getTex(mats.body),capTex:getTex(mats.cap),stem:getTex(mats.stem),polish:mats.polish?getTex(mats.polish):null,
 tint:solidColor(mats.palette[0]),cTint:solidColor(mats.palette[1]),stemBound:!!mats.stem};
 links.set(p,cached);return cached;
}
function bind(data,tex,type,tint,radii=[1,1,0],polish=null){
 if(!data||data.n<3)return;
 gl.uniform1i(U.uType,type);gl.uniform3fv(U.uTint,tint);gl.uniform3fv(U.uRadii,radii);
 gl.uniform1i(U.uShell,polish?1:0);
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,polish||white);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.bindVertexArray(data.vao);
 gl.drawArrays(gl.TRIANGLES,0,data.n);drawCalls++;triangles+=data.n/3;
}
function pose(x,y,a,ax,ang,shift,size=[1,1]){
 gl.uniform4f(U.uPose,x,y,Math.cos(a),Math.sin(a));
 gl.uniform3f(U.uSpin,ax[0],ax[1],ang);
 gl.uniform3fv(U.uShift,shift);gl.uniform2fv(U.uSize,size);
}
const unit=[1,0],nil=[0,0,0],neutral=[1,1,1];
function paintMesh(p,x,y,a,t,reduce){
 const m=group(p), ang=M.roll(p,t,reduce), ax=p.meshAxis,
  d=M.visualShift(p,t,reduce);
 pose(x,y,a,ax,ang,d);
 bind(m.skin,m.skinTex,0,m.tint,[1,1,0],m.polish);bind(m.caps,m.capTex,0,m.cTint);
 if(p.stem&&m.stemBound){
  const v=M.add(M.rotate(p.stem.at,ax,ang),d),u=M.rotate(p.stem.up,ax,ang);
  const r=p.origin.r,base=r*(p.origin.kind==='apple'?.74:.85),s=r*122/92,theta=Math.atan2(u[1],u[0])+Math.PI/2;
  const wb=Math.cos(a),ws=Math.sin(a);
  pose(x+v[0]*wb-v[1]*ws,y+v[0]*ws+v[1]*wb,a+theta,unit,0,[0,base,v[2]+2.7],[s,s]);
  bind(quad,m.stem,2,neutral);
 }
}
function stamp(p){
 const o=p.origin, key=[o.kind,o.seed||0,o.r?'round':o.w+'x'+o.h].join(':');
 let st=stock.get(key);if(st)return st;
 const q=document.createElement('canvas');q.width=q.height=176;
 const c=q.getContext('2d'),demo={...p,origin:o.r?{...o,r:60}:o,cut:0};
 const x=o.r?78:o.w*.56,y=o.r?78:o.h*.65;
 c.translate(88,88);c.scale(88/x,88/y);FruitReal.draw(c,demo,0,0,0);
 st={canvas:q,x,y};stock.set(key,st);return st;
}
function paintStock(p,x,y,a){
 const s=stamp(p),r=p.origin.r, ratio=r?r/60:1;
 pose(x,y,a,unit,0,nil,[s.x*ratio,s.y*ratio]);
 bind(skinGrid,getTex(s.canvas),1,neutral,r?[r,r,r*.83]:[p.origin.w*.65,p.origin.h*.66,p.origin.h*.68]);
}
function del(q){gl.deleteBuffer(q.b);gl.deleteVertexArray(q.vao);}
function erase(){layer.hidden=true;phase='canvas';drawCalls=triangles=0;}
function frame(g,t,reduce){
 const solid=g.pieces.filter(p=>p.origin.kind!=='glass'),mesh=solid.filter(p=>p.mesh);
 if(!mesh.length){if(gl&&!lost)for(const [p,m] of links){del(m.skin);del(m.caps);links.delete(p);}erase();return null;}
 if(!init()){erase();return null;}
 const positions=solid.map(p=>{const b=p.body,{x,y}=Mill.px(b.getPosition()),r=p.extent+(p.mesh?(p.origin.r||p.origin.h)*.47:5);return {p,x,y,a:b.getAngle(),r};});
 const active=positions.filter(q=>q.p.mesh);
 const draw=positions.filter(q=>q.p.mesh||active.some(m=>Math.abs(m.x-q.x)<m.r+q.r+5&&Math.abs(m.y-q.y)<m.r+q.r+5));
 const owners=new Set(draw.map(q=>q.p));const alive=new Set(active.map(m=>m.p));
 for(const [p,m] of links)if(!alive.has(p)){del(m.skin);del(m.caps);links.delete(p);}
 layer.hidden=false;gl.viewport(0,0,layer.width,layer.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 drawCalls=triangles=0;phase='webgl2';gl.useProgram(shader);
 for(const q of draw){if(q.p.mesh)paintMesh(q.p,q.x,q.y,q.a,t,reduce);else paintStock(q.p,q.x,q.y,q.a);}
 return owners;
}
function depthWitness(){
 if(!doQA||!init())return null;
 const a=makeBuffer([-65,-55,50,0,0,0,0,1, 65,-55,-50,0,0,0,0,1, 65,55,-50,0,0,0,0,1,
    -65,-55,50,0,0,0,0,1, 65,55,-50,0,0,0,0,1, -65,55,50,0,0,0,0,1]);
 const b=makeBuffer([-65,-55,-50,0,0,0,0,1, 65,-55,50,0,0,0,0,1, 65,55,50,0,0,0,0,1,
    -65,-55,-50,0,0,0,0,1, 65,55,50,0,0,0,0,1, -65,55,-50,0,0,0,0,1]);
 const red=[.91,.11,.15],green=[.13,.76,.22];
 const run=reverse=>{
  gl.viewport(0,0,layer.width,layer.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  pose(210,400,0,unit,0,nil);
  for(const [o,col] of (reverse?[[b,green],[a,red]]:[[a,red],[b,green]]))bind(o,white,3,col);
  const grab=x=>{const p=new Uint8Array(4);gl.readPixels(Math.round(x*layer.width/420),layer.height>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);return [...p];};
  return [grab(176),grab(244)];
 };
 const result={normal:run(false),reversed:run(true)};
 del(a);del(b);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);return result;
}
if(!forced){if(window.requestIdleCallback)requestIdleCallback(init,{timeout:500});else setTimeout(init,180);}
window.DepthView=Object.freeze({frame,access,...(doQA?{depthWitness}:{})});
})();
