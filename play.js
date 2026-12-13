/* Fruit Mill · Input & feedback consume simulation events, never drive collisions. */
(()=>{
'use strict';
const {Game,boards,campaignCount,chapters,GRINDER,STEP,point,len,sub}=Mill,{paintFrame,paint}=PressArt;
const $=id=>document.getElementById(id), audio=window.MillAudio;
const board=$('board'),shade=$('shade'),prefs=matchMedia('(prefers-reduced-motion: reduce)');
let g,trail,fx=[],mode='play',clock=0,carry=0,t0=performance.now(),popupAt=0,helpUntil=0,banner='',showHint=false,settleSince=-1;
let precision=false,sound=true,reduce=prefs.matches,wonThrough=0,picker=0,lastLevel=null;
const cleared=new Set();
try{
 const opts=JSON.parse(localStorage.getItem('fruitmill_v4')||localStorage.getItem('fruitmill_v1')||'{}');
 precision=!!opts.precision;sound=opts.sound??true;reduce=opts.reduce??prefs.matches;
 wonThrough=Math.max(0,Math.min(campaignCount,Number(opts.wonThrough)||0));
 lastLevel=Number.isInteger(opts.lastLevel)&&opts.lastLevel>=0&&opts.lastLevel<campaignCount?opts.lastLevel:null;
 if(Array.isArray(opts.cleared))for(const i of opts.cleared)if(Number.isInteger(i)&&i>=0&&i<campaignCount)cleared.add(i);
}catch{}
const save=()=>{try{localStorage.setItem('fruitmill_v4',JSON.stringify({sound,reduce,precision,wonThrough,lastLevel,cleared:[...cleared]}));}catch{}};
audio.setEnabled(sound);
let domDirty=false;
const unlock=()=>audio.unlock(sound);
const silence=()=>audio.clear();
const soundEvent=(name,e={})=>audio.emit(name,e,{clock,reduce,progress:g?Math.min(1,g.score/g.total):0,used:g?.used||0});
function toast(text,duration=1.2){banner=text;helpUntil=clock+duration;}
function handle(name,e){
 switch(name){
 case'miss':
   toast(g.level===7?'Cut the striped bar':'Swipe through both edges');
   soundEvent(name,e);
   fx.push({kind:'line',...e,age:0,life:.16,color:'#e9554b'});break;
 case'split':
   window.CutFX?.burst(e,reduce);soundEvent(name,e);break;
 case'metal':
   GrindFX.steel(e);soundEvent(name,e);break;
 case'shatter':
   GrindFX.shatter(e);soundEvent(name,e);break;
 case'bladeStart':
   showHint=false;banner='';helpUntil=0;sync();soundEvent(name,e);break;
 case'swipeDebit':
   if(!reduce){stopMovePulse();$('moves').animate([{transform:'none'},{transform:'scale(1.13) rotate(-2deg)',offset:.34},{transform:'none'}],{duration:180,easing:'ease-out',id:'move-debit'});}
   sync();break;
 case'stroke':
   if(e.metal)toast(e.count>1?'Steel stopped the rest of the cut':'Steel stopped the blade');
   sync();break;
 case'contact':
   window.KineticFeel.contact(e,reduce);soundEvent(name,e);break;
 case'grind':{
   const response=GrindFX.bite(e);window.KineticFeel.bite(response,reduce);soundEvent(name,response);domDirty=true;break;
 }
 case'won':case'lost':
   GrindFX.finish?.();cancel();popupAt=clock+(reduce?.3:.67);
   if(name==='won'&&g.level<campaignCount){wonThrough=Math.max(wonThrough,g.level+1);cleared.add(g.level);lastLevel=Math.min(g.level+1,campaignCount-1);save();}
   soundEvent(name,e);sync();break;
 }
}
function stopMovePulse(){$('moves').getAnimations().filter(a=>a.id==='move-debit').forEach(a=>a.cancel());}
function cancel(){const t=trail;trail=null;if(t&&board.hasPointerCapture(t.id))board.releasePointerCapture(t.id);}
function sync(){
 domDirty=false;
 document.body.classList.toggle('minimise',reduce);
 const k=Math.min(100,Math.max(0,g.pieces.length?Math.min(99,Math.round(100*g.score/g.total)):100));
 $('percent').textContent=k+'%';$('fill').style.width=k+'%';$('level').textContent=g.level>=campaignCount?'Cut Lab':'Level '+(g.level+1);
 $('count').textContent=g.budget-g.used;$('undo').disabled=(!g.history.length&&!g.blade)||g.state==='won';$('moves').classList.toggle('warning',g.budget-g.used<=5&&g.used>0);
}
function resume(){cancel();mode='play';shade.hidden=true;t0=performance.now();carry=0;sync();}
function clear(){cancel();stopMovePulse();silence();fx=[];GrindFX.clear();window.CutFX?.clear();window.KineticFeel.clear();$('meter-pulse').style.opacity=0;lastPulse=-1;popupAt=helpUntil=0;banner='';carry=clock=0;showHint=false;settleSince=-1;}
function reset(i=0){clear();g=new Game(i,handle,precision);if(i<campaignCount){lastLevel=i;picker=Math.floor(i/10);save();}resume();}
function undo(){if(g.history.length||g.blade){clear();g.undo();resume();soundEvent('undo');}}
function button(text,fn,kind=''){const b=document.createElement('button');b.textContent=text;b.className=kind;b.onclick=()=>{unlock();fn()};$('options').append(b);return b;}
function modal(title,description,sub){
 cancel();shade.hidden=false;$('party').replaceChildren();shade.dataset.state=mode;$('heading').textContent=title;$('subhead').textContent=sub;
 $('copy').textContent=description;$('options').replaceChildren();
}
function reveal(){
 popupAt=0;mode=g.state;
 const last=g.level+1===campaignCount, lab=g.level>=campaignCount;
 if(mode==='won'){
 modal(last?'All squeezed!':'Fresh juice!',(g.used===1?'One clean swipe!':g.used+' moves used.')+'  100% clear.',lab?'CUT LAB  •  COMPLETE':'LEVEL '+(g.level+1)+'  •  COMPLETE');
 if(!reduce){for(let i=0;i<40;i++){
    const conf=document.createElement('i');conf.style.cssText='left:'+(i*31.8%101)+'%;--drift:'+(Math.sin(i*2.34)*15)+'cqw;--col:'+['#ffce21','#f3694a','#89e64d','#41cddd','#ff93c7'][i%5]+';animation-delay:'+(i%13*.065)+'s;animation-duration:'+(1.75+.4*Math.sin(i))+'s';$('party').append(conf);
   }}button(lab?'Replay test':last?'Play again':'Next level',()=>reset(lab?g.level:last?0:g.level+1),'primary');
 button('Choose level',chooser);
 }else{
 modal(g.blocked?'Jammed!':'Out of moves',g.blocked?'The last pieces are trapped. Undo and try another angle.':'Some pieces missed the mill. Try a different angle.',(lab?'CUT LAB':'LEVEL '+(g.level+1))+'  •  '+$('percent').textContent+' CLEAR');
 button('Try again',()=>reset(g.level),'primary');button('Undo cut',undo);button('Choose level',chooser);
 }
}
function chooser(){picker=g.level<campaignCount?Math.floor(g.level/10):picker;showLevels(picker);}
function showLevels(page, focus=''){
 const last=Math.ceil(campaignCount/10)-1;picker=Math.min(last,Math.max(0,page|0));
 const start=picker*10,end=Math.min(campaignCount,start+10);
 mode='levels';modal('Pick a level',cleared.size+' / '+campaignCount+' cleared on this browser','ORCHARD CIRCUIT');
 const nav=document.createElement('div');nav.className='chapter-nav';
 const prev=button('‹',()=>showLevels(picker-1,'prev'),'ch-arrow');prev.disabled=picker===0;prev.dataset.nav='prev';prev.setAttribute('aria-label','Previous chapter');
 const next=button('›',()=>showLevels(picker+1,'next'),'ch-arrow');next.disabled=picker===last;next.dataset.nav='next';next.setAttribute('aria-label','Next chapter');
 const pick=document.createElement('select');pick.className='chapter-pick';pick.setAttribute('aria-label','Chapter');
 chapters.slice(0,last+1).forEach((name,i)=>{const o=document.createElement('option');o.value=i;o.textContent=(10*i+1)+'–'+Math.min(10*(i+1),campaignCount)+' · '+name;pick.append(o);});
 pick.value=String(picker);pick.onchange=()=>{unlock();showLevels(Number(pick.value),'chapter');};
 nav.append(prev,pick,next);$('options').append(nav);
 const grid=document.createElement('div');grid.className='grid';
 const badges=window.MillDifficulty?.levels;
 const key=precision?'precision':'classic';
 for(let i=start;i<end;i++){
  const btn=button(''+(i+1),()=>reset(i),i===g.level?'primary':'');btn.title=boards[i].name;
  btn.setAttribute('aria-label','Open level '+(i+1));btn.dataset.level=String(i+1);
  const info=badges?.[i],rating=info?.[key];
  if(rating){
   btn.dataset.difficulty=rating.toLowerCase();
   btn.title=boards[i].name+' · '+rating+(info.focus?' · '+info.focus:'');
   const label=document.createElement('small');label.className='level-grade';label.textContent=rating;
   btn.append(label);
   btn.setAttribute('aria-label','Open level '+(i+1)+', '+rating+(cleared.has(i)?', cleared':''));
  }
  if(cleared.has(i)){btn.dataset.cleared='true';if(!rating)btn.setAttribute('aria-label','Open level '+(i+1)+', cleared');}
  grid.append(btn);
 }
 $('options').append(grid);
 if(badges){
  const hint=document.createElement('p');hint.className='difficulty-legend';
  hint.textContent=(precision?'Precision':'Classic')+' · Estimated difficulty';
  $('options').append(hint);
 }
 const labTag=document.createElement('p');labTag.className='lab-caption';labTag.textContent='DEMONSTRATIONS';$('options').append(labTag);
 button('Cut Lab · Watermelon',()=>reset(campaignCount));
 button('Cut Lab · Two apples',()=>reset(campaignCount+1));
 button('Back',()=>g.state==='play'?pause():reveal());
 if(focus==='chapter')pick.focus({preventScroll:true});
 if(focus==='prev'||focus==='next'){const q=nav.querySelector('[data-nav='+focus+']');(q.disabled?pick:q).focus({preventScroll:true});}
}
function pause(){
 if(g.state!=='play'){reveal();return;}
 stopMovePulse();silence();mode='pause';
 const coaching={3:'Cut the lowest melon first. Sweep across the low pair, then alternate shallow diagonals.',4:'Sweep across both low apples, then cut the hanging fruit.'};
 modal('Paused',coaching[g.level]||g.board.tips,(g.level>=campaignCount?'CUT LAB':'LEVEL '+(g.level+1))+'  •  '+g.board.name.toUpperCase());
 button('Resume',resume,'primary');button('Choose level',chooser);
 if(g.used===0&&!g.blade&&(window.MillOpeners?.[g.level]||g.board.hint?.length))button('Show aiming guide',()=>{resume();showHint=true});
 button(precision?'Switch to 30 moves':'Try precision mode',()=>{
   mode='switch';modal(precision?'Classic mode':'Precision',precision?'Restart this level with 30 moves.':'Restart with a tight budget of '+g.board.budget+' move'+(g.board.budget>1?'s':'')+'. You can still undo.','OPTIONAL CHALLENGE');
   button('Restart now',()=>{precision=!precision;save();reset(g.level)},'primary');button('Back',pause);
 });
 button('Sound: '+(sound?'On':'Off'),()=>{sound=!sound;audio.setEnabled(sound);save();if(sound)unlock();pause();if(sound)soundEvent('enabled')});
 button('Motion: '+(reduce?'Reduced':'Full'),()=>{reduce=!reduce;sync();save();if(reduce){stopMovePulse();fx=[];GrindFX.clear();window.CutFX?.clear();window.KineticFeel.clear();$('meter-pulse').style.opacity=0;lastPulse=-1}pause()});
}
const toLocal=e=>{const r=board.getBoundingClientRect();return point((e.clientX-r.left)/r.width*420,(e.clientY-r.top)/r.height*800)};
board.addEventListener('pointerdown',e=>{
 if(mode!=='play'||trail||g.blade||!e.isPrimary||e.button!==0||g.state!=='play'||g.used>=g.budget)return;
 e.preventDefault();unlock();const p=toLocal(e);trail={a:p,b:p,id:e.pointerId};board.setPointerCapture(e.pointerId);banner='';helpUntil=0;
});
board.addEventListener('pointermove',e=>{if(trail&&trail.id===e.pointerId)trail.b=toLocal(e)});
board.addEventListener('pointerup',e=>{if(!trail||trail.id!==e.pointerId)return;
 const a=trail.a,q=toLocal(e),b=point(Math.max(-12,Math.min(432,q.x)),Math.max(55,Math.min(715,q.y)));cancel();if(mode!=='play')return;
 if(len(sub(a,b))<22){toast('Drag a line across the fruit');return;}
 g.cut(a,b);
});
for(const name of ['pointercancel','lostpointercapture'])board.addEventListener(name,e=>{if(trail?.id===e.pointerId)cancel()});
board.addEventListener('contextmenu',e=>e.preventDefault());
$('pause').onclick=()=>{unlock();pause()};$('retry').onclick=()=>{unlock();reset(g.level)};$('undo').onclick=()=>{unlock();undo()};
window.addEventListener('resize',cancel);window.addEventListener('blur',cancel);
window.addEventListener('keydown',e=>{if(e.key==='Escape'){if(mode==='pause')resume();else if(mode==='play')pause();else if(mode==='switch')pause();else if(mode==='levels')g.state==='play'?pause():reveal();}});
document.addEventListener('visibilitychange',()=>{cancel();if(document.hidden){silence();if(mode==='play'&&g.state==='play')pause()}t0=performance.now();carry=0});
let lastText='',lastPulse=-1;
function render(dt){
 if(mode!=='play')return;
 GrindFX.update(dt,reduce);window.CutFX?.update(dt,reduce);carry+=dt;clock+=dt;
 while(carry>=STEP){g.step();carry-=STEP;}
 if(domDirty)sync();
 window.KineticFeel.update(dt,reduce);
 const pulse=Math.round(100*window.KineticFeel.charge())/100;
 if(pulse!==lastPulse){$('meter-pulse').style.opacity=pulse;lastPulse=pulse;}
 const waiting=g.state==='play'&&!g.blade&&g.used>=g.budget;
 if(waiting){if(settleSince<0)settleSince=clock;}else settleSince=-1;
 for(let i=fx.length-1;i>=0;i--){let e=fx[i];e.age+=dt;if(e.age>=e.life){fx.splice(i,1);continue}
 if(e.kind==='particle'){e.x+=e.vx*dt;e.y+=e.vy*dt;e.vy+=dt*570;}}
 const guide=(g.level===0||g.level>=campaignCount)&&!g.blade&&!g.used&&g.state==='play'&&clock>.65;
 const learn=(g.level===2?'Cut the candy, avoid steel':g.level===6?'Swipe a bubble to pop it':g.level===7?'Cut the candy to free the beads':g.level===3?'Try a diagonal slice':'');
 const text=g.state==='play'&&!trail?(banner&&helpUntil>clock?banner:guide?g.board.tips:!g.used&&clock>.6&&clock<3.35?learn:waiting&&clock-settleSince>.18?'Waiting for pieces to settle…':''):'';
 if(lastText!==text){const notice=$('helper');notice.textContent=text;notice.hidden=!text;notice.classList.toggle('settling',text==='Waiting for pieces to settle…');lastText=text;}
 paintFrame(g,clock,fx,trail,guide||showHint,reduce,carry,showHint?window.MillOpeners?.[g.level]:null);
 if(popupAt&&clock>=popupAt)reveal();
}
function frame(stamp){let dt=Math.min(.075,Math.max(0,(stamp-t0)/1e3));t0=stamp;
 if(!document.hidden)render(dt);
 requestAnimationFrame(frame);
}
window.fruitMill=Object.freeze({state:()=>{const stats=audio.snapshot();return {...g.snapshot(),mode,clock,pressed:!!trail,precision,sound,reduce,audio:stats.state,voices:stats.voices,audioDetail:stats,fx:fx.length,cutFX:window.CutFX?.snapshot(),progression:{campaignCount,cleared:[...cleared]},depth:window.DepthView?.access(),vfx:GrindFX.snapshot(),kinetic:window.KineticFeel.snapshot(),openingGuide:showHint?(window.MillOpeners?.[g.level]??null):null};}});
const query=new URLSearchParams(location.search),launch=Number(query.get('level'));
if(query.get('mode')==='precision'||query.get('mode')==='classic')precision=query.get('mode')==='precision';
reset(Number.isInteger(launch)&&launch>=1&&launch<=campaignCount?launch-1:lastLevel??Math.min(wonThrough,campaignCount-1));render(0);requestAnimationFrame(frame);
})();
