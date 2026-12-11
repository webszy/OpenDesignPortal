import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {openBrowser,serve} from './browser.mjs';
const server=await serve();
const browser=await openBrowser();
const tests=[];
const definitions=[
 ['native','02','Native paint, actual pixels and drawable identities'],['layout','01','Stable mixed-height four-column grid'],['defaultColumns','01','Default public renderer uses four columns'],['columns','01','Controller honors configured column count'],['overscan','01','Controller honors zero overscan'],['fitWidth','01','Public Fit Width action'],['liveFit','01','Fit All bounds live HTML population'],['revisit','02','Cached re-entry adds no HTML mount'],['dirty','02','Camera and overlays preserve content, selective single and multiple refresh'],['sourceSize','02','Source and size invalidate, fixed footer, font and responsive layout'],['animation','02','Frozen cached animation and changing native live output'],['priority','03','Visible first, focus upgrade, overscan and concurrency one'],['race','01–03','100 scroll/zoom/data updates, immutable coordinates and cleanup'],['switchSource','02','Cancel inflight HTML during data replacement'],['errorPages','02','404 document versus failed embedded resource'],['timeout','02','Real 22-second delayed HTTP crosses component timeout'],['tiny','03','Insufficient byte budget terminates loading'],['zero','01','Recover from zero-sized container'],['fallback','02','Partial and absent native API are distinguished'],['rejected','02','Rejected bitmap creation uses live rendering'],['project','02','Fresh project instance with overlapping IDs'],['relativeProject','02','Same controller changing project base with identical relative source'],['eviction','02–03','Recover evicted HTML and never draw closed image'],['resources','01–03','Eight mount/destroy cycles release listeners, observers, timers and bitmaps'],['snapshot','02','Full board, refresh, late close and live fallback'],['progressive','03','True high detail, hysteresis, uninterrupted swap and version race'],['pressure','03','100-board Fit All and bounded scratch allocation'],['grid','03','Eight zooms have exact physical bitmap dimensions']
];
async function check(id,phase,expected,dpr,fn){
  const ctx=await browser.newContext({viewport:{width:1280,height:1000},deviceScaleFactor:dpr});
  const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const row={id:`${id}-d${dpr}`,phase,expected,source:'tests/e2e.js#'+id,status:'UNVERIFIED'};
  try{
    await page.goto(server.url+'/?manualStart');
    await page.waitForFunction(() => !!window.bench);
    const native=await page.evaluate(()=>typeof HTMLCanvasElement.prototype.requestPaint==='function'&&typeof CanvasRenderingContext2D.prototype.drawElementImage==='function');
    if(!native){row.actual='Native HTML-in-Canvas unavailable';return;}
    const actual=await fn(page,ctx);
    assert.deepEqual(errors,[],'Unhandled browser exceptions');row.status='PASS';row.actual=actual??'Assertions passed';
  }catch(e){row.status='FAIL';row.actual=e.message.slice(0,1800);}
  finally{row.pageErrors=errors;tests.push(row);await ctx.close();console.log(`${row.status} ${row.id}`);}
}
try{
  for(const [id,phase,title] of definitions){
    const dprs=id==='grid'?[1,2,3]:['snapshot','progressive'].includes(id)?[1,2]:[1];
    for(const dpr of dprs)await check(id,phase,title,dpr,page=>page.evaluate(async name=>(await import('/e2e.js')).cases[name](),id));
  }
  await check('screenshot','02','Main canvas versus direct design screenshot at original size',1,async(page,ctx)=>{
    const box=await page.evaluate(async()=>(await import('/e2e.js')).screenshotBoard());const painted=await page.screenshot({clip:box});
    const ref=await ctx.newPage();await ref.setViewportSize({width:390,height:844});await ref.goto(server.url+'/quality.html');await ref.evaluate(()=>document.fonts.ready);
    const original=await ref.screenshot();await ref.close();
    const diff=await page.evaluate(async(encoded)=>{
      const images=[];for(const b64 of encoded){const img=await createImageBitmap(await(await fetch('data:image/png;base64,'+b64)).blob());const c=new OffscreenCanvas(img.width,img.height);const ctx=c.getContext('2d');ctx.drawImage(img,0,0);images.push(ctx.getImageData(0,0,img.width,img.height).data);img.close();}
      let sum=0,bad=0;for(let i=0;i<images[0].length;i+=4){let max=0;for(let j=0;j<3;j++){const delta=Math.abs(images[0][i+j]-images[1][i+j]);sum+=delta;max=Math.max(max,delta);}if(max>12)bad++;}
      return {mae:sum/(390*844*3),fractionOver12:bad/(390*844)};
    },[painted,original].map(b=>b.toString('base64')));
    assert.ok(diff.mae<3&&diff.fractionOver12<.03,JSON.stringify(diff));return diff;
  });
  await check('liveRange','01','Middle drag unloads row one and mounts row two',1,async page=>{
    await page.evaluate(async()=>(await import('/e2e.js')).startLiveRange());
    await page.mouse.move(8,445);await page.mouse.down({button:'middle'});
    await page.mouse.move(8,7,{steps:8});await page.mouse.up({button:'middle'});
    return page.evaluate(async()=>(await import('/e2e.js')).finishLiveRange());
  });
  await check('retry','02','Retry the same source and version after HTTP recovery',1,async page=>{
    let attempts=0;
    await page.route('**/fixtures/retry.html',async route=>{
      if (++attempts===1) return route.fulfill({status:404,body:'missing'});
      return route.fulfill({contentType:'text/html',body:'<body style="margin:0;background:#234963">'});
    });
    return page.evaluate(async()=>(await import('/e2e.js')).retryBoard());
  });
  for (const redraw of [false,true]) await check(redraw?'dprRedraw':'dprChange','03',`DPR transition updates backing store, bitmap and pixels (camera redraw ${redraw})`,1,async(page,ctx)=>{
    const before=await page.evaluate(async()=>(await import('/e2e.js')).dprStart());
    const cdp=await ctx.newCDPSession(page);await cdp.send('Emulation.setDeviceMetricsOverride',{width:1280,height:1000,deviceScaleFactor:2,mobile:false});
    const after=await page.evaluate(async redraw=>(await import('/e2e.js')).dprEnd(redraw),redraw);assert.deepEqual(after,[2,2400,520,[35,73,99,255]],JSON.stringify({before,after}));return {before,after};
  });
}finally{await writeFile(process.env.CANVAS_E2E_RESULTS||'canvas-e2e.json',JSON.stringify({browser:browser.version(),tests},null,2)+'\n');await browser.close();await server.close();}
if(tests.some(t=>t.status!=='PASS'))process.exitCode=1;
