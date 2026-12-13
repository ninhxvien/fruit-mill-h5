/* Only visual accents from confirmed events. No body transforms, hit-stop or screen shake. */
(()=>{
'use strict';
const items=[], cap=10;
let count=0, last=new Map(), charge=0; const inlet=[];
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
function contact(e,reduce){
 if(reduce || e.closing<.72 || e.strength<.76) return;
 const pocket=e.kind+':'+Math.round(e.x/18)+':'+Math.round(e.y/18);
 if(e.tick-(last.get(pocket)??-100)<11)return;
 if(last.size>64)last.clear();
 last.set(pocket,e.tick);
 if(items.length>=cap)items.shift();
 const power=clamp(.28+.13*e.strength, .28,.82);
 items.push({x:e.x,y:e.y,kind:e.kind,age:0,t:Math.atan2(e.ny??-1,e.nx??0),life:e.kind==='piece'?.11:.145,power});
 count++;
}
function bite(e,reduce){
 if(reduce)return;
 charge=Math.min(1,charge+.19+e.weight*.37);
 if(!Number.isFinite(e.x))return;
 if(inlet.length>=5)inlet.shift();
 inlet.push({x:e.x,age:0,weight:clamp(e.weight,.1,1.2)});
}
function update(dt,reduce){
 if(reduce){items.length=inlet.length=0;charge=0;return;}
 let j=0;
 for(const s of items){s.age+=dt;if(s.age<s.life)items[j++]=s;}
 items.length=j;
 j=0;for(const k of inlet){k.age+=dt;if(k.age<.19)inlet[j++]=k;}inlet.length=j;
 charge*=Math.exp(-9*dt);
 if(charge<.007)charge=0;
}
function draw(ctx){
 if(!items.length)return;
 ctx.save();ctx.beginPath();ctx.rect(11,96,398,574);ctx.clip();
 ctx.lineCap='round';
 for(const s of items){
  const u=s.age/s.life,p=s.power*(1-u)**2,extent=4+7*u;
  ctx.save();ctx.translate(s.x,s.y);ctx.rotate(s.t);
  ctx.globalAlpha=p;ctx.lineWidth=1.8;ctx.strokeStyle=s.kind==='piece'?'#fff2d5':'#f7fdff';
  // Strain glint follows the actual impact tangent, not a radial burst.
  ctx.beginPath();ctx.moveTo(0,-extent);ctx.quadraticCurveTo(3+u*2,0,0,extent);ctx.stroke();
  if(s.kind!=='piece'){
   ctx.globalAlpha*=.56;ctx.beginPath();ctx.moveTo(4+3*u,-extent*.56);ctx.lineTo(5+3*u,extent*.28);ctx.stroke();
  }
  ctx.restore();
 }
 ctx.restore();
}
function drawLip(ctx){
 if(!inlet.length)return;
 ctx.save();ctx.beginPath();ctx.rect(5,708,410,11);ctx.clip();ctx.lineCap='round';
 for(const k of inlet){
  const u=k.age/.19,r=(6+24*k.weight)*(.28+.72*Math.sqrt(u));
  const g=ctx.createLinearGradient(k.x-r,714,k.x+r,714);
  g.addColorStop(0,'#fffad000');g.addColorStop(.5,'#fff9c9');g.addColorStop(1,'#fffad000');
  ctx.globalAlpha=.85*(1-u)**2;ctx.strokeStyle=g;ctx.lineWidth=2.6;ctx.beginPath();
  ctx.moveTo(k.x-r,712);ctx.lineTo(k.x+r,712);ctx.stroke();
 }
 ctx.restore();
}
function clear(){items.length=inlet.length=0;count=0;charge=0;last=new Map();}
window.KineticFeel=Object.freeze({contact,bite,update,draw,drawLip,clear,charge:()=>charge,snapshot:()=>({active:items.length,intake:inlet.length,contactsShown:count,charge:+charge.toFixed(3)})});
})();
