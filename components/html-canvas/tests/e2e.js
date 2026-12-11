import {createHtmlCanvas, supportsHtmlInCanvas} from './current/index.js';
import {verifySnapshots,verifyLOD,verifyBudget} from './verify.js';

const raf = requestAnimationFrame.bind(window);
const next = () => new Promise(raf);
const check = (condition,message) => {if(!condition) throw Error(message);};
async function until(predicate,label,ms=7000) {
  const end=performance.now()+ms;
  while(!predicate()) {if(performance.now()>end) throw Error(label);await next();}
}
const boards = (n) => Array.from({length:n},(_,i)=>({id:String(i),name:`Board ${i}`,src:`fixtures/board-${i}.html`,width:260,height:340}));
const captures=[], changed=[], allocations=[], draws={native:0,bitmap:0,closed:0,paint:0};
const canvasProto=HTMLCanvasElement.prototype, ctxProto=CanvasRenderingContext2D.prototype;
const capture=canvasProto.captureElementImage;
if(capture) canvasProto.captureElementImage=function(element,...args){
  const doc=element.contentDocument;
  captures.push({src:element.getAttribute('src'),width:element.contentWindow.innerWidth,height:element.contentWindow.innerHeight,
    font:doc.fonts.check('32px Review','A'),fontFaces:doc.fonts.size,broken:doc.querySelector('img')?.naturalWidth===0});
  return capture.call(this,element,...args);
};
const native=ctxProto.drawElementImage;
if(native) ctxProto.drawElementImage=function(...args){draws.native++;return native.apply(this,args);};
const draw=ctxProto.drawImage;
ctxProto.drawImage=function(image,...args){if(image instanceof ImageBitmap){draws.bitmap++;if(image.width===0)draws.closed++;}return draw.call(this,image,...args);};
const makeBitmap=window.createImageBitmap?.bind(window);
if(makeBitmap) window.createImageBitmap=async(...args)=>{const src=args[0].querySelector?.('iframe')?.getAttribute('src');const b=await makeBitmap(...args);allocations.push({b,src,width:b.width,height:b.height});return b;};
document.addEventListener('paint',e=>{draws.paint++;for(const el of e.changedElements||[]) if(el.tagName==='IFRAME')changed.push({src:el.getAttribute('src'),owner:el.parentElement===e.target});},true);
let host,viewer,view,events;
function load(data,options={},width=1200,height=465,reset=true) {
  viewer?.destroy();document.body.replaceChildren();document.body.style.margin='0';
  host=document.createElement('div');host.style.cssText=`position:relative;overflow:hidden;width:${width}px;height:${height}px`;document.body.append(host);events=[];
  viewer=createHtmlCanvas(host,data,{mode:'cached',onViewChange:v=>view=v,onReady:e=>events.push(['ready',e]),onError:e=>events.push(['error',e]),onStatus:e=>events.push(['status',e]),...options});
  check(viewer,'No native renderer');if(reset)viewer.resetView();return viewer;
}
const stats=()=>viewer.getStats();
async function settled(ms=7000) {
  let stable=0;await next();
  await until(()=>{const s=stats();stable=s.pending||s.interacting||s.qualityJobs?0:stable+1;return stable>=3;},'Queue did not settle '+JSON.stringify(stats()),ms);
}
const pixel=(x,y)=>[...viewer.canvas.getContext('2d').getImageData(Math.floor(x*devicePixelRatio),Math.floor(y*devicePixelRatio),1,1).data];
const pan=(dx,dy)=>viewer.panBy(-dx,-dy);
function anchoredZoom(z){const prev=view.zoom,cx=host.clientWidth/2,cy=host.clientHeight/2;viewer.setZoom(z);const k=viewer.getZoom()/prev;pan(cx+(view.panX-cx)*k-48,cy+(view.panY-cy)*k-48);}
const ids=()=>captures.map(c=>c.src);
const signatures=()=>JSON.stringify(viewer.getArtboards().map(({x,y,width,height})=>[x,y,width,height]));
export const cases={
  async native(){load(boards(1));await settled();const rgba=pixel(55,85);check(rgba.join()==='35,73,99,255','Invalid main canvas header '+rgba);
    check(stats().mode==='cached'&&captures.length&&draws.native&&draws.bitmap&&draws.paint&&changed.some(e=>e.owner)&&!host.querySelector('iframe'),'Native paint or owned drawable evidence missing');
    return {rgba,paint:draws.paint,drawElementImage:draws.native,drawImage:draws.bitmap,captureElementImage:captures.length,changed:changed.slice(0,3),bitmap:'createImageBitmap(canvas)',mode:stats().mode,
      api:Object.fromEntries(['requestPaint','captureElementImage'].map(k=>[k,typeof canvasProto[k]])),offscreen:typeof OffscreenCanvas,elementImage:typeof ElementImage};},
  async layout(){const data=boards(12);data[1].height=390;load(data);await settled();const pos=viewer.getArtboards();check(pos[4].x===0&&pos[4].y===488,'Four-column row extent');const coords=signatures();pan(0,488);await settled();check(coords===signatures(),'Layout changed on mount/unmount');return {coords};},
  async defaultColumns(){load(boards(12),{mode:undefined});const pos=viewer.getArtboards();check(pos[4].x===0,'Default board 5 starts at x='+pos[4].x);},
  async columns(){load(boards(12),{columns:3});const pos=viewer.getArtboards();check(pos[3].x===0,'Requested 3 columns, fourth board x='+pos[3].x);},
  async overscan(){load(boards(12),{overscan:0});await settled();check(captures.length===4,'Zero overscan captured '+captures.length+' boards, expected 4');},
  async fitWidth(){load(boards(5));check(typeof viewer.fitWidth==='function','Controller has no fitWidth()');viewer.fitWidth();},
  async liveFit(){load(boards(20),{mode:'live',concurrency:2});viewer.fitAll();await settled();check(host.querySelectorAll('iframe').length<20,'Fit All kept '+host.querySelectorAll('iframe').length+' live iframes for 20 boards');},
  async revisit(){const data=boards(20);load(data);await settled();const before=stats();pan(0,876);await settled();const other=stats();viewer.resetView();await settled();const back=stats();check(before.misses===4&&back.hits-other.hits===4&&back.mounts===other.mounts,'Incorrect re-entry counters '+JSON.stringify([before,other,back]));check(pixel(55,85).join()==='35,73,99,255','Re-entry blank');return {initialMisses:before.misses,returnHits:back.hits-other.hits,newMounts:back.mounts-other.mounts};},
  async dirty(){const data=boards(5);load(data);await settled();const n=captures.length;pan(3,0);viewer.select('2');viewer.setZoom(0.97);data[0].name='Renamed';viewer.setArtboards(data);let clicks=0;viewer.setActions([{create(){const b=document.createElement('button');b.onclick=()=>clicks++;return b;}}]);await settled();host.querySelector('button').click();check(clicks===1&&captures.length===n,'Chrome or camera invalidated content');
    viewer.refreshArtboard('0');await settled();data[1].version='2';data[2].version='2';viewer.setArtboards(data);await settled();const delta=ids().slice(n);check(delta.length===3&&new Set(delta).size===3,'Wrong dirty set '+delta);return {overlayCaptures:0,dirty:delta};},
  async sourceSize(){const data=boards(1);load(data);await settled();data[0].src='fixtures/complex.html';viewer.setArtboards(data);await settled();const footer=()=>pixel(55,48+34+data[0].height-5).join();check(footer()==='148,50,19,255','Narrow responsive fixed footer '+footer());data[0].width=390;viewer.setArtboards(data);await settled();check(footer()==='24,100,58,255','Wide responsive fixed footer '+footer());check(captures.at(-1).font&&captures.at(-1).fontFaces>0,'Custom font failed');check(allocations.slice(0,-1).every(a=>!a.b.width),'Replaced bitmap still open');return captures;},
  async animation(){const data=boards(2);data[0].src='fixtures/dynamic.html';load(data);await settled();const n=captures.length;for(let i=0;i<18;i++)await next();check(captures.length===n&&!host.querySelector('iframe'),'Animation invalidated snapshots');load(data,{mode:'live'});await settled();const f=host.querySelector('iframe');const count=draws.native;const initial=f.contentDocument.querySelector('output').textContent;await until(()=>f.contentDocument.querySelector('output').textContent!==initial,'Script did not run');f.contentDocument.body.style.background='lime';await until(()=>pixel(58,130).join()==='0,255,0,255','Live mutation never painted');check(draws.native>count&&changed.some(c=>c.owner&&c.src===data[0].src),'No matching drawable');return {cachedGenerations:n,liveDelta:draws.native-count,paint:draws.paint};},
  async grid(){const data=[{id:'q',src:'quality.html',width:390,height:844}];load(data,{},210,115);viewer.setZoom(.1);await settled();pan(view.panX-48,view.panY-48);host.style.height='420px';await settled();const samples=[];
    for(const z of [.1,.25,.5,.75,1,1.5,2,3]){anchoredZoom(z);await settled();const level=[.25,.5,1,2].find(x=>x>=z*devicePixelRatio)||2;const current=allocations.find(x=>x.b.width);const expected=[Math.round(390*level),Math.round(844*level)];check(view.zoom===z&&current?.width===expected[0]&&current?.height===expected[1],`zoom ${z} DPR ${devicePixelRatio}: ${current?.width}x${current?.height}; want ${expected}`);samples.push([z,current.width,current.height]);}
    check(captures.every(c=>c.width===390&&c.height===844),'Layout viewport changed');return samples;},
  async priority(){const data=boards(12);load(data,{concurrency:1},1200,115);viewer.setZoom(.1);await settled();host.style.height='465px';pan(view.panX-48,view.panY-48);await settled();const before=captures.length;viewer.select('2');anchoredZoom(1);await settled();const order=ids().slice(before);check(order[0]===data[2].src,'Focus upgrade order '+order);check(stats().peakIframes===1&&new Set(order).size===order.length,'Concurrency or duplicate jobs');load(boards(12),{concurrency:1});const old=captures.length;await settled();const first=ids().slice(old);check(first.slice(0,4).every((s,i)=>s===data[i].src)&&first.every(s=>!s.endsWith('11.html')),'Overscan priority or range '+first);return {focusOrder:order,coldOrder:first};},
  async race(){const data=boards(50);load(data,{concurrency:2});await settled();const coords=signatures();for(let i=0;i<100;i++){pan(0,i%2?-876:876);viewer.setZoom(i%2?1:1.04);viewer.setArtboards(data);await next();}viewer.resetView();await settled();check(stats().peakIframes<=2&&stats().bytes<=stats().budget&&coords===signatures()&&pixel(55,85).join()==='35,73,99,255','Rapid navigation failed');const mounts=stats().mounts;viewer.destroy();viewer.destroy();await next();check(!allocations.some(a=>a.b.width)&&!draws.closed,'Bitmap leak or closed draw');return {scrolls:100,zooms:100,sets:100,mounts,peak:stats().peakIframes};},
  async switchSource(){const data=boards(1);data[0].src='fixtures/slow.html';load(data);await until(()=>!!host.querySelector('iframe'),'Slow frame not mounted');const old=host.querySelector('iframe');viewer.setArtboards([{...data[0],src:'fixtures/board-0.html',version:'new'}]);await settled();check(!old.isConnected&&captures.every(c=>c.src!=='fixtures/slow.html')&&pixel(55,85).join()==='35,73,99,255','Late source corrupted replacement');return ids();},
  async errorPages(){const data=boards(2);data[0].src='fixtures/missing.html';data[1].src='fixtures/broken.html';load(data);await settled();const status=viewer.getArtboards().map(b=>b.status);check(status.join()==='error,ready'&&stats().entries===1&&captures[0].broken,'Wrong failed HTTP / embedded image handling '+status);return {status,events};},
  async timeout(){load([{...boards(1)[0],src:'fixtures/timeout.html'}]);await until(()=>events.some(([k])=>k==='error'||k==='ready'),'No terminal loading event',25000);await settled();check(viewer.getArtboards()[0].status==='error'&&!stats().entries&&!host.querySelector('iframe'),'Timeout left a resource');return events;},
  async tiny(){load(boards(12),{cacheBytes:1});await settled();check(!stats().entries&&!stats().activeIframes&&events.some(([k])=>k==='ready'),'Tiny budget never settled');return stats();},
  async zero(){load(boards(5),{},0,0,false);await next();await next();const before=captures.length;host.style.width='900px';host.style.height='460px';await settled();check(before===0&&events.some(([k])=>k==='ready')&&stats().entries>0,'Zero-size recovery');return {before,after:stats().entries};},
  async fallback(){const saved=window.createImageBitmap;window.createImageBitmap=undefined;try{load(boards(1));await settled();check(stats().mode==='live'&&pixel(55,85).join()==='35,73,99,255'&&!stats().entries,'Fallback not live');}finally{window.createImageBitmap=saved;}viewer.destroy();const old=canvasProto.requestPaint;try{canvasProto.requestPaint=undefined;check(!supportsHtmlInCanvas()&&createHtmlCanvas(host,[])===null,'Base API detection failed');}finally{canvasProto.requestPaint=old;}return {partial:'live',base:'unsupported'};},
  async rejected(){window.createImageBitmap=()=>Promise.reject(Error('injected bitmap rejection'));load(boards(1));await settled();check(stats().mode==='live'&&stats().fallbacks===1&&pixel(55,85).join()==='35,73,99,255','Rejected bitmap did not recover');return stats();},
  snapshot:verifySnapshots,progressive:verifyLOD,pressure:verifyBudget,
};
export async function screenshotBoard(){load([{id:'q',src:'quality.html',width:390,height:844}],{},520,960);await settled();return {x:48,y:82,width:390,height:844};}
export async function dprStart(){load(boards(1));await settled();return [viewer.canvas.width,allocations.at(-1).width];}
export async function dprEnd(redraw){if(redraw)viewer.setZoom(1);await until(()=>viewer.canvas.width===viewer.canvas.clientWidth*devicePixelRatio && allocations.at(-1).width===260*devicePixelRatio,'DPR transition did not update both physical rasters');await settled();return [devicePixelRatio,viewer.canvas.width,allocations.at(-1).width,pixel(55,85)];}

cases.project = async function() {
  const data=boards(1);data[0].src='alpha/home.html';load(data);await settled();const first=pixel(55,85);
  data[0].src='beta/home.html';load(data);await settled();const second=pixel(55,85);
  check(first.join()==='18,69,120,255'&&second.join()==='152,50,20,255'&&!allocations[0].b.width,'Project bitmap collision');return {first,second};
};
cases.relativeProject = async function() {
  const base=document.createElement('base');base.href='/alpha/';document.head.prepend(base);
  const data=[{...boards(1)[0],src:'home.html'}];load(data);await settled();const first=pixel(55,85);
  base.href='/beta/';viewer.setArtboards(data);await settled();const second=pixel(55,85);
  check(second.join()==='152,50,20,255',`Reused controller resolved ${new URL('home.html',document.baseURI).pathname} but kept ${second}; old ${first}`);return {first,second};
};
cases.eviction = async function() {
  const data=boards(30).map((b,i)=>({...b,x:0,y:i*620}));load(data,{cacheBytes:1100000,resolutionUpgradeDelay:0},360,430);await settled();
  for(let i=1;i<data.length;i++){pan(0,620);await settled();}
  const before=stats();viewer.resetView();await settled();const after=stats();
  check(before.evictions>0&&after.misses>before.misses&&after.mounts>before.mounts&&pixel(55,85).join()==='35,73,99,255','Evicted content not recovered');check(!draws.closed&&after.peakAccountedBytes<=after.budget,'Invalid draw or reservation');return {evictions:before.evictions,peakBytes:after.peakAccountedBytes,returnMounts:after.mounts-before.mounts};
};
cases.resources=async function(){
  const timers=new Set(),intervals=new Set(),observers=new Set(),listeners=[];
  const startInterval=window.setInterval.bind(window),stopInterval=window.clearInterval.bind(window);
  const set=window.setTimeout.bind(window),clear=window.clearTimeout.bind(window),Observer=window.ResizeObserver;
  const add=EventTarget.prototype.addEventListener,remove=EventTarget.prototype.removeEventListener;
  const fromComponent=()=>new Error().stack.includes('/current/');
  window.ResizeObserver=class extends Observer{observe(...args){observers.add(this);return super.observe(...args);}disconnect(){observers.delete(this);return super.disconnect();}};
  window.setTimeout=function(fn,ms,...args){if(!fromComponent())return set(fn,ms,...args);const t=set(()=>{timers.delete(t);fn(...args);},ms);timers.add(t);return t;};
  window.setInterval=(fn,ms,...args)=>{const id=startInterval(fn,ms,...args);if(fromComponent())intervals.add(id);return id;};
  window.clearInterval=id=>{intervals.delete(id);stopInterval(id);};
  window.clearTimeout=t=>{timers.delete(t);clear(t);};
  EventTarget.prototype.addEventListener=function(type,fn,opts){if(fromComponent())listeners.push({target:this,type,fn,signal:opts?.signal,removed:false});return add.call(this,type,fn,opts);};
  EventTarget.prototype.removeEventListener=function(type,fn,opts){for(const l of listeners)if(l.target===this&&l.type===type&&l.fn===fn)l.removed=true;return remove.call(this,type,fn,opts);};
  try{
    for(let i=0;i<8;i++){load(boards(5));await settled();viewer.refreshArtboard('0');viewer.setZoom(1.2);await next();viewer.destroy();viewer.destroy();await next();}
    const roots=listeners.filter(l=>!l.removed&&!l.signal?.aborted&&(l.target===window||l.target===host||l.target.isConnected));
    const result={rootListeners:roots.length,timers:timers.size,intervals:intervals.size,observers:observers.size,liveBitmaps:allocations.filter(a=>a.b.width).length,iframes:document.querySelectorAll('iframe').length,closedDraws:draws.closed};
    check(Object.values(result).every(n=>n===0),JSON.stringify(result));return result;
  }finally{window.setTimeout=set;window.clearTimeout=clear;window.ResizeObserver=Observer;window.setInterval=startInterval;window.clearInterval=stopInterval;EventTarget.prototype.addEventListener=add;EventTarget.prototype.removeEventListener=remove;}
};

let previousFrames, initialCoordinates;
export async function startLiveRange() {
  load(boards(50), {mode:'live'}, 1200, 450);
  await settled();
  previousFrames = [...host.querySelectorAll('iframe')];
  initialCoordinates = signatures();
  check(previousFrames.length === 4, `Initial live frames: ${previousFrames.length}`);
}
export async function finishLiveRange() {
  await settled();
  const actual = [...host.querySelectorAll('iframe')].map(f => f.getAttribute('src')).sort();
  check(view.panY === 48 - 438, `Drag ended at ${view.panY}`);
  check(previousFrames.every(f => !f.isConnected), 'Previous row still connected');
  check(actual.join() === boards(8).slice(4).map(b => b.src).join(), `Mounted ${actual}`);
  check(initialCoordinates === signatures(), 'Drag changed board geometry');
  return {released: previousFrames.length, mounted: actual};
}
export async function retryBoard() {
  const board = {...boards(1)[0], src:'fixtures/retry.html'};
  load([board]);await settled();
  check(!stats().entries && viewer.getArtboards()[0].status === 'error','Failed source cached');
  viewer.setArtboards([board]);await settled();
  check(viewer.getArtboards()[0].status === 'ready' && pixel(55,85).join()==='35,73,99,255','Same-version retry failed');
  return {requests:stats().mounts, bitmapCount:stats().entries};
}

cases.mixedDevices = async function() {
  const dimensions=[[390,844],[768,1024],[1440,900],[2160,3840],[320,50]];
  const data=boards(dimensions.length).map((board,i)=>({...board,width:dimensions[i][0],height:dimensions[i][1]}));
  load(data,{},1200,465,false);viewer.fitAll();await settled(20000);
  const actual=viewer.getArtboards(),samples=[];
  for(const board of actual){
    const cap=captures.find(c=>c.src===board.src);
    check(cap?.width===board.width && cap.height===board.height,'Wrong HTML viewport '+board.src);
    for(const other of actual.filter(b=>b.id!==board.id))check(board.x+board.width<=other.x || other.x+other.width<=board.x || board.y+board.height+34<=other.y || other.y+other.height+34<=board.y,'Mixed layout overlap');
  }
  for(const {b} of allocations.filter(a=>a.b.width)){
    const surface=new OffscreenCanvas(b.width,b.height),ctx=surface.getContext('2d');ctx.drawImage(b,0,0);
    const rgba=Array.from(ctx.getImageData(Math.floor(b.width/2),b.height-1,1,1).data);
    check(rgba.join()==='120,76,179,255','Full-frame footer missing '+rgba);samples.push({width:b.width,height:b.height,footer:rgba});
  }
  check(samples.length===data.length && stats().activeIframes===0,'Missing resident images');
  return {captures:captures.map(({src,width,height})=>({src,width,height})),samples,layout:signatures(),zoom:view.zoom};
};
cases.fitFailed = async function() {
  const data=boards(200);data[4].src='fixtures/absent.html';
  load(data,{},1200,465,false);viewer.fitAll();await settled(30000);
  const s=stats(),items=viewer.getArtboards();
  check(items.length===200 && s.entries===199 && items[4].status==='error' && s.peakIframes<=2 && !s.activeIframes && s.bytes<=s.budget,JSON.stringify(s));
  return {count:items.length,entries:s.entries,errorId:items[4].id,peak:s.peakIframes,active:s.activeIframes};
};

cases.jobBurst = async function() {
  const data=boards(1);data[0].src='fixtures/slow.html';
  const listening=EventTarget.prototype.addEventListener;
  const aborted=[];
  EventTarget.prototype.addEventListener=function(name,fn,options){
    if(this instanceof HTMLIFrameElement && name==='load' && options?.signal){
      const frame=this;
      listening.call(options.signal,'abort',()=>aborted.push(frame.getAttribute('src')),{once:true});
    }
    return listening.call(this,name,fn,options);
  };
  try{
    load(data);await until(()=>host.querySelector('iframe'),'Missing pending slow source');
    for(let n=0;n<100;n++)viewer.setArtboards(data);
    await next();const before=stats();
    check(before.mounts===1 && host.querySelectorAll('iframe').length===1,'Identical pending source reloaded');
    viewer.setArtboards(boards(1));await settled();
    check(aborted.includes('fixtures/slow.html')&&!ids().includes('fixtures/slow.html')&&stats().mounts===2&&stats().captures===1,'Stale capture or incorrect cancellation');
    return {sameDataCalls:100,sameKeyMounts:before.mounts,abortsBeforeCapture:1,committedCaptures:stats().captures};
  }finally{EventTarget.prototype.addEventListener=listening;}
};
cases.noChangedElements = async function() {
  const strip=event=>Object.defineProperty(event,'changedElements',{configurable:true,value:undefined});
  document.addEventListener('paint',strip,true);
  try{load(boards(1));await settled();check(pixel(55,85).join()==='35,73,99,255'&&stats().captures===1&&!host.querySelector('iframe'),'Missing cached output without changedElements');return {captures:stats().captures,rgba:pixel(55,85)};}
  finally{document.removeEventListener('paint',strip,true);}
};

export async function saturateBudget(mib) {
  const side=mib===4?512:1024;
  const pitch=side+128;
  const data=boards(50).map((b,i)=>({...b,x:0,y:i*pitch,width:side,height:side}));
  load(data,{cacheBytes:mib*1048576,resolutionLevels:[1],overscanRows:0,resolutionUpgradeDelay:0},550,410);
  await settled();
  const required=Math.ceil(mib*1048576/(side*side*4));
  for(let i=1;i<=required+1;i++){pan(0,pitch);await settled();}
  const before=stats();pan(0,-pitch*(required+1));await settled();const back=stats();const rgba=pixel(55,85);
  check(before.evictions>0 && back.mounts>before.mounts && rgba.join()==='35,73,99,255','Expected actual eviction and cold re-entry '+JSON.stringify(back));
  viewer.destroy();await next();check(!stats().bytes&&!stats().reservedBytes&&!allocations.some(a=>a.b.width),'After-destroy leak');
  return {dataset:50,side,budgetMiB:mib,levels:[1],evictions:back.evictions,peakAccountedBytes:back.peakAccountedBytes,returnMounts:back.mounts-before.mounts,rgba};
}

cases.hotScrollPixels = async function() {
  const data=boards(20);
  load(data,{adaptiveResolution:false,actions:[{id:'test',create(){const b=document.createElement('button');b.style.background='#ff00ff';b.textContent='QA';return b;}}]},1200,465,false);
  viewer.fitAll();await settled();check(stats().entries===20,'Prewarm incomplete');
  viewer.resetView();await settled();const before=stats();const port=host.querySelector('.html-canvas-scrollport');
  const max=port.scrollHeight-port.clientHeight;
  // These activity totals differ by board. Compare their glyphs as well as the common header.
  const digest=(ctx,x,y)=>{
    const bytes=ctx.getImageData(x,y,68,96).data;
    let h=2166136261;
    for(const value of bytes)h=Math.imul(h^value,16777619);
    return h>>>0;
  };
  const totals=new Map();
  for(const {b,src} of allocations.filter(a=>a.b.width)){
    const canvas=new OffscreenCanvas(b.width,b.height),ctx=canvas.getContext('2d');ctx.drawImage(b,0,0);
    totals.set(src,digest(ctx,186,58));
  }
  check(new Set(totals.values()).size>=15,'Per-board reference glyphs are insufficiently distinct');
  let probes=0,identityProbes=0;
  for(const f of [0,.03,.13,.38,.62,.95,1,.84,.53,.21,.04,0]){
    port.scrollTop=Math.round(max*f);await next();await next();
    const yOffset=view.panY;
    for(const b of viewer.getArtboards()){
      const x=Math.floor(view.panX+b.x+5),y=Math.floor(yOffset+b.y+34+4);
      if(x<0||x>=host.clientWidth||y<0||y>=host.clientHeight)continue;
      check(pixel(x,y).join()==='35,73,99,255',`Blank or stale header ${b.id} at ${x},${y}`);probes++;
      if(x-5+254<=host.clientWidth && y-4+154<=host.clientHeight){
        check(digest(viewer.canvas.getContext('2d'),x-5+186,y-4+58)===totals.get(b.src),'Wrong activity totals for '+b.id);
        identityProbes++;
      }
    }
  }
  await settled();check(probes>20 && stats().mounts===before.mounts && stats().captures===before.captures,'Hot scrolling touched HTML or insufficient pixel samples');
  const bitmap=allocations.find(a=>a.b.width).b,canvas=new OffscreenCanvas(bitmap.width,bitmap.height);const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);
  const raw=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  for(let i=0;i<raw.length;i+=4)check(raw[i]!==255||raw[i+1]!==0||raw[i+2]!==255,'Action color leaked into design image');
  check(identityProbes>10,'Too few board-specific pixel checks');
  return {probes,identityProbes,addedMounts:stats().mounts-before.mounts,addedCaptures:stats().captures-before.captures,overlayColorPixels:0};
};
