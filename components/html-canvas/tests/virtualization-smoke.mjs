import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {openBrowser,serve} from './browser.mjs';

const server=await serve();
const browser=await openBrowser();
const tests=[];
async function check(id,fn,dpr=1) {
  const page=await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:dpr});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try {
    await page.goto(server.url+'/?manualStart');await page.waitForFunction(()=>!!window.bench);
    const actual=await fn(page);
    assert.deepEqual(errors,[]);
    tests.push({id,status:'PASS',actual});
  } catch(error) {tests.push({id,status:'FAIL',actual:error.message});}
  finally {console.log(tests.at(-1).status,id,tests.at(-1).status==='FAIL'?tests.at(-1).actual:'');await page.close();}
}
const idle = page => page.evaluate(async () => {
  const deadline = performance.now()+30000;
  let stableFrames = 0;
  while (stableFrames < 4) {
    await new Promise(requestAnimationFrame);
    const s = viewer.getStats();
    stableFrames = s.entries && !s.interacting && !s.pending && !s.qualityJobs ? stableFrames+1 : 0;
    if (performance.now()>deadline) throw Error('Queue did not settle: '+JSON.stringify(s));
  }
});
async function scrollScenario(page,count) {
  const requests=[];page.on('request',r=>{if(r.isNavigationRequest() && r.url().includes('/fixtures/'))requests.push(r.url());});
  await page.evaluate(async n=>{
    const {createHtmlCanvas} = await import('/current/index.js');
    const host=document.querySelector('#stage');host.style.width='1200px';host.style.height='420px';
    window.events={start:0,ready:[]};window.peak=0;
    new MutationObserver(()=>{window.peak=Math.max(window.peak,host.querySelectorAll('iframe').length);}).observe(host,{subtree:true,childList:true});
    const data=Array.from({length:n},(_,i)=>({id:String(i),src:`fixtures/board-${i}.html`,width:260,height:340}));
    window.viewer=createHtmlCanvas(host,data,{mode:'cached',onLoadingStart:()=>events.start++,onReady:d=>events.ready.push(d),onViewChange:v=>window.view=v});
    window.port=host.querySelector('.html-canvas-scrollport');window.originalCanvas=viewer.canvas;
    window.coords=()=>viewer.getArtboards().map(b=>[b.x,b.y]);window.initial=coords();
  },count);
  await page.waitForFunction(()=>viewer.getStats().entries===8);
  await idle(page);
  const first=await page.evaluate(()=>({view,events,visible:viewer.getStats().visible,near:viewer.getStats().overscan,scrollTop:port.scrollTop,
    width:originalCanvas.width,height:originalCanvas.height,contentHeight:port.scrollHeight,count:coords().length,fifth:coords()[4],entries:viewer.getStats().entries}));
  assert.equal(first.count,count);assert.deepEqual(first.fifth,[0,438]);assert.equal(first.scrollTop,0);assert.equal(first.visible,4);assert.equal(first.near,4);
  assert.equal(first.entries,8);assert.deepEqual(first.events.ready.map(r=>[r.total,r.loaded]),[[4,4]]);assert.ok(first.height<first.contentHeight);
  await page.mouse.move(150,150);await page.mouse.wheel(0,200);await page.waitForFunction(()=>port.scrollTop>0 && viewer.getStats().visible>4);
  const wheel=await page.evaluate(()=>({offset:port.scrollTop,panY:view.panY}));assert.ok(Math.abs(first.view.panY-wheel.offset-wheel.panY)<1);
  // Drag beyond the top, then reach the complete last row using only the native scrollbar.
  await page.mouse.move(12,32);await page.mouse.down({button:'middle'});await page.mouse.move(12,390);await page.mouse.up({button:'middle'});
  await page.waitForFunction(()=>view.panY>100);
  await page.evaluate(()=>{port.scrollTop=port.scrollHeight;});await page.waitForFunction(()=>viewer.getArtboards().at(-1).resourceState==='cached');await idle(page);
  assert.ok(await page.evaluate(()=>{const last=viewer.getArtboards().at(-1);return view.panY+(last.y+34+last.height)*view.zoom<=port.clientHeight;}),'Last row clipped after free pan');
  const bottom=await page.evaluate(()=>({offset:port.scrollTop,alive:port.querySelectorAll('iframe').length,events:events.start}));assert.equal(bottom.alive,0,'Bottom row did not release HTML');
  const before=requests.length;await page.evaluate(()=>viewer.fitWidth());await page.waitForFunction(()=>port.scrollTop===0 && Math.abs(view.panY-(48+34-34*view.zoom))<1);await idle(page);
  const returnNavigations = requests.length-before;
  assert.equal(returnNavigations,0,'Revisiting cached rows navigated an iframe');
  const rgba=await page.evaluate(()=>{const x=Math.floor(view.panX+4),y=Math.floor(view.panY+34*view.zoom+3);return [...viewer.canvas.getContext('2d').getImageData(x,y,1,1).data];});assert.deepEqual(rgba,[35,73,99,255]);
  await page.evaluate(()=>viewer.fitAll());await page.waitForFunction(n=>viewer.getStats().visible===n,count);await idle(page);
  const fit=await page.evaluate(()=>{const s=viewer.getStats();return {entries:s.entries,peakDOM:peak,reportedPeak:s.peakIframes,active:port.querySelectorAll('iframe').length,peakAccountedBytes:s.peakAccountedBytes,bytes:s.bytes,budget:s.budget,starts:events.start,ready:events.ready.length,stable:JSON.stringify(coords())===JSON.stringify(initial)&&viewer.canvas===originalCanvas};});
  assert.equal(fit.entries,count);assert.ok(fit.peakDOM>0 && fit.peakDOM<=2);assert.ok(fit.reportedPeak<=2);assert.equal(fit.active,0,'Fit All did not release HTML');assert.ok(fit.peakAccountedBytes<=fit.budget);assert.equal(fit.starts,1);assert.equal(fit.ready,1);assert.ok(fit.stable);
  await page.evaluate(()=>viewer.destroy());assert.equal(await page.locator('#stage canvas,#stage iframe,.html-canvas-scrollport').count(),0);
  return {first,wheel,bottom,returnNavigations,returnPixel:rgba,fit};
}
try {
  for(const n of [12,50,100,200]) await check(`native-scroll-${n}`,p=>scrollScenario(p,n));
  for(const id of ['defaultColumns','columns','overscan','liveFit','dirty','revisit','animation','fallback','relativeProject','resources','progressive','pressure']) {
    await check(id,page=>page.evaluate(async name=>(await import('/e2e.js')).cases[name](),id));
  }
  await check('live-overview-and-focus',async page=>{
    const result=await page.evaluate(async()=>{
      const {createHtmlCanvas}=await import('/current/index.js');
      const data=Array.from({length:200},(_,i)=>({id:String(i),src:`fixtures/board-${i}.html`,width:260,height:340}));
      const host=document.querySelector('#stage');let ready;
      const viewer=createHtmlCanvas(host,data,{mode:'live',maxLiveIframes:3,onReady:r=>ready=r});viewer.fitAll();
      const until=async predicate=>{const deadline=performance.now()+6000;while(!predicate()){if(performance.now()>deadline)throw Error('Live overview did not settle');await new Promise(requestAnimationFrame);}};
      await until(()=>ready);viewer.select('199');await until(()=>viewer.getArtboards()[199].resourceState==='ready');
      const s=viewer.getStats();const active=host.querySelectorAll('iframe').length;viewer.destroy();return {active,peak:s.peakIframes,ready,afterDestroy:host.querySelectorAll('iframe').length};
    });
    assert.equal(result.peak,3);assert.equal(result.active,3);assert.equal(result.ready.deferred,197);assert.equal(result.afterDestroy,0);return result;
  });
  await check('local-skeleton',async page=>{
    let release;const gate=new Promise(resolve=>release=resolve);
    await page.route('**/fixtures/board-16.html',async route=>{await gate;await route.continue().catch(()=>{});});
    try{
      await page.evaluate(async()=>{
        const {createHtmlCanvas}=await import('/current/index.js');const host=document.querySelector('#stage');
        const data=Array.from({length:20},(_,i)=>({id:String(i),src:`fixtures/board-${i}.html`,width:260,height:340}));
        window.starts=0;window.viewer=createHtmlCanvas(host,data,{mode:'cached',overscanRows:0,onLoadingStart:()=>starts++});viewer.resetView();
      });await idle(page);
      await page.locator('.html-canvas-scrollport').evaluate(el=>{el.scrollTop=el.scrollHeight;});
      await page.waitForFunction(()=>viewer.getArtboards()[16].resourceState==='loading');
      const pending=await page.evaluate(()=>({busy:document.querySelectorAll('[aria-busy="true"]').length,starts}));assert.ok(pending.busy>0);assert.equal(pending.starts,1);
      release();await idle(page);assert.equal(await page.locator('[aria-busy="true"]').count(),0);return pending;
    }finally{release();}
  });
  await check('DPR-transition',async page=>{
    await page.evaluate(async()=>(await import('/e2e.js')).dprStart());
    const cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:2,mobile:false});
    const result=await page.evaluate(async()=>(await import('/e2e.js')).dprEnd(false));assert.deepEqual(result,[2,2400,520,[35,73,99,255]]);return result;
  });
  await check('standalone-example',async page=>{
    await page.goto(server.url+'/current/examples/basic.html');await page.waitForFunction(()=>document.querySelector('html-canvas')?.getStats()?.drawElementImage>0);
    const result=await page.locator('html-canvas').evaluate(v=>({count:v.getArtboards().length,mode:v.getStats().mode,frames:v.querySelectorAll('iframe').length}));assert.deepEqual(result,{count:2,mode:'live',frames:2});return result;
  });
}finally {
  await writeFile(process.env.CANVAS_SMOKE_RESULTS||'virtualization-smoke.json',JSON.stringify({browser:browser.version(),tests},null,2)+'\n');
  await browser.close();await server.close();
}
if(tests.some(t=>t.status==='FAIL'))process.exitCode=1;
