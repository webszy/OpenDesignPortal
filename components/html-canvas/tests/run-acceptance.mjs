import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {serve,openBenchmarkBrowser} from './browser.mjs';

const out=process.env.CANVAS_ACCEPTANCE_DIR || 'components/html-canvas/benchmark/reports/phase01-03-full-regression';
const headed=process.argv.includes('--headed');
await mkdir(join(out,'screenshots'),{recursive:true});
const server=await serve();
const results=[];
const {browser,close}=await openBenchmarkBrowser({headed});
async function check(id,expected,fn,dpr=1) {
  const page=await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:dpr});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try {
    await page.goto(server.url+'/?manualStart&acceptance&review&count=50');
    await page.waitForFunction(()=>!!window.review);
    const actual=await fn(page);
    assert.deepEqual(errors,[]);
    results.push({id,dpr,expected,actual,status:'PASS'});
  }catch(e){results.push({id,dpr,expected,actual:e.message,status:'FAIL'});}
  finally{console.log(results.at(-1).status,id);await page.close();}
}
try{
  if(!headed) {
    for(const dpr of [1,2,3])await check(`devices-d${dpr}`,'Non-overlapping phone, tablet, desktop and large ad; real iframe sizes and complete detached footer pixels',p=>p.evaluate(async()=>(await import('/e2e.js')).cases.mixedDevices()),dpr);
    await check('scroll-layout','Native scrolling updates the visible range without rebuilding layout or the row index',async page=>{
      const cdp=await page.context().newCDPSession(page);
      await cdp.send('Profiler.enable');
      await cdp.send('Profiler.startPreciseCoverage',{callCount:true,detailed:false});
      async function calls(){
        const {result}=await cdp.send('Profiler.takePreciseCoverage');
        const counts={layoutArtboards:0,indexRows:0,viewportRange:0};
        for(const script of result.filter(s=>/\/current\/(?:renderer|virtualizer)\.js$/.test(s.url))){
          for(const fn of script.functions){
            if(Object.hasOwn(counts,fn.functionName))counts[fn.functionName]+=fn.ranges[0].count;
          }
        }
        return counts;
      }
      try{
        await page.evaluate(()=>acceptance.run('B01',67108864));
        const initial=await calls();
        assert.ok(Object.values(initial).every(n=>n>0),JSON.stringify(initial));
        await page.evaluate(async()=>{
          const port=document.querySelector('.html-canvas-scrollport');
          for(const y of [438,876,2200,438,0]){
            port.scrollTop=y;
            await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
          }
          await bench.settle();
        });
        const scroll=await calls();
        assert.equal(scroll.layoutArtboards,0);assert.equal(scroll.indexRows,0);assert.ok(scroll.viewportRange>=5,JSON.stringify(scroll));
        return {initial,scroll};
      }finally{await cdp.send('Profiler.stopPreciseCoverage');await cdp.detach();}
    });
    await check('fit-failed','A failed board permits all 199 peers to finish in 200-board Fit All',p=>p.evaluate(async()=>(await import('/e2e.js')).cases.fitFailed()));
    for(const [id,expected] of [['jobBurst','100 equal pending submissions keep one mount and replacement aborts the slow source'],['noChangedElements','Native snapshot without changedElements contains the expected pixels'],['hotScrollPixels','Cached headers remain visible across scroll positions; overlay color is absent from the bitmap']]){
      await check(id,expected,p=>p.evaluate(async name=>(await import('/e2e.js')).cases[name](),id));
    }
    for(const budget of [4,16,32,64,128])await check(`lru-${budget}`,'Force cold LRU eviction and regenerate the original pixels within the configured budget',p=>p.evaluate(async mib=>(await import('/e2e.js')).saturateBudget(mib),budget));
    await check('asset-version','A CSS asset revision invalidates only its detached board through the content version',async page=>{
      let cssRequests=0,green=false;
      await page.route('**/fixtures/asset-version.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><link rel="stylesheet" href="palette.css"><body>Resource revision'}));
      await page.route('**/fixtures/palette.css',route=>{
        cssRequests++;
        return route.fulfill({contentType:'text/css',headers:{'Cache-Control':'no-store'},body:`body{margin:0;background:${green?'#14963c':'#ae2424'}}`});
      });
      await page.evaluate(async()=>{
        const {createHtmlCanvas}=await import('/current/index.js');
        window.assetBoards=['asset-version','board-1'].map((id,i)=>({id,version:1,width:260,height:340,src:`fixtures/${id}.html`,x:300*i,y:0}));
        window.assetsViewer=createHtmlCanvas(stage,assetBoards,{mode:'cached'});
        assetsViewer.resetView();
        window.assetPixel=()=>[...assetsViewer.canvas.getContext('2d').getImageData(90,170,1,1).data].join();
      });
      await page.waitForFunction(()=>assetPixel()==='174,36,36,255'&&assetsViewer.getStats().entries===2&&!stage.querySelector('iframe'));
      const before=await page.evaluate(()=>assetsViewer.getStats().captures);green=true;
      await page.evaluate(()=>assetsViewer.setArtboards([{...assetBoards[0],version:2},assetBoards[1]]));
      await page.waitForFunction(()=>assetPixel()==='20,150,60,255'&&!stage.querySelector('iframe'));
      const after=await page.evaluate(()=>{const n=assetsViewer.getStats().captures;assetsViewer.destroy();return n;});
      assert.equal(after-before,1);assert.equal(cssRequests,2);return {cssRequests,captures:after-before,rgba:[20,150,60,255]};
    });
    await check('reclaim','In one renderer, six 200-board lifetimes release managed resources; compare DOM, heap and renderer RSS after explicit GC',async page=>{
      await page.goto(server.url+'/?manualStart&review&acceptance&count=200');await page.waitForFunction(()=>!!window.review);
      const cdp=await page.context().newCDPSession(page),root=await browser.newBrowserCDPSession();
      async function memory(){
        await cdp.send('HeapProfiler.collectGarbage');
        const dom=await cdp.send('Memory.getDOMCounters'),heap=await cdp.send('Runtime.getHeapUsage');
        const {processInfo}=await root.send('SystemInfo.getProcessInfo');
        const pids=processInfo.filter(p=>p.type==='renderer').map(p=>p.id);
        const rss=execFileSync('ps',['-o','rss=','-p',pids.join(',')],{encoding:'utf8'}).trim().split(/\s+/).reduce((n,s)=>n+Number(s),0)/1024;
        return {...dom,heapBytes:heap.usedSize,rendererRSSMiB:rss};
      }
      const before=await memory(),after=[];
      for(let i=0;i<6;i++){
        const released=await page.evaluate(async()=>{
          bench.load();bench.fit();await bench.settle();
          const full=bench.stats().entries;
          bench.reset();await bench.settle();bench.update();await bench.settle();
          bench.destroy();await bench.settle();const s=bench.stats();
          return {full,entries:s.entries,pending:s.pending,reservation:s.reservedBytes,iframes:s.activeIframes};
        });
        assert.deepEqual(released,{full:200,entries:0,pending:0,reservation:0,iframes:0});
        after.push({...await memory(),released});
      }
      await root.detach();await cdp.detach();return {before,after};
    },2);
    await check('memory-trace','Record a separate CDP memory-infra dump and inspect GPU allocator availability',async page=>{
      const cdp=await browser.newBrowserCDPSession();
      const complete=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve));
      await cdp.send('Tracing.start',{categories:'disabled-by-default-memory-infra',transferMode:'ReturnAsStream'});
      await page.evaluate(()=>acceptance.run('B01',67108864));
      const dump=await cdp.send('Tracing.requestMemoryDump',{levelOfDetail:'detailed'});
      await cdp.send('Tracing.end');const {stream}=await complete;
      const chunks=[];let eof=false;
      while(!eof){const part=await cdp.send('IO.read',{handle:stream});chunks.push(Buffer.from(part.data,part.base64Encoded?'base64':'utf8'));eof=part.eof;}
      await cdp.send('IO.close',{handle:stream});
      await cdp.detach();
      const events=JSON.parse(Buffer.concat(chunks)).traceEvents;
      const gpu=[];
      for(const e of events.filter(e=>e.ph==='v')){
        const alloc=e.args?.dumps?.allocators||{};
        for(const [name,value] of Object.entries(alloc)){
          if(['gpu/gl/textures','gpu/shared_images'].includes(name) && value.attrs?.size?.units==='bytes')gpu.push({pid:e.pid,name,bytes:parseInt(value.attrs.size.value,16)});
        }
      }
      await mkdir(join(out,'traces'),{recursive:true});
      // Retain allocation records only. Metadata in full Chrome traces can contain host-specific paths.
      await writeFile(join(out,'traces','memory-dump.json.gz'),gzipSync(JSON.stringify({traceEvents:events.filter(e=>e.ph==='v')})));
      assert.ok(dump.success && events.some(e=>e.ph==='v'),'No process memory dump');
      return {dumpId:dump.dumpGuid,gpuAllocators:gpu,scope:'process-wide, standalone 50-board cold view'};
    });
  }else{
    await check('pixel-wheel','Trusted pixel-mode wheel deltas move and reverse the native scrollport without camera drift',async page=>{
      await page.evaluate(()=>acceptance.run('B01',67108864));
      await page.evaluate(()=>{window.wheels=[];document.addEventListener('wheel',e=>wheels.push([e.isTrusted,e.deltaMode,e.deltaY]),{capture:true});});
      const port=page.locator('.html-canvas-scrollport'),start=await page.evaluate(()=>bench.stats().view);
      const path=[8.25,16.75,24.5,20.5,14.25,8.25,4.5,2.5,1.5];
      await page.mouse.move(240,180);
      for(const delta of path)await page.mouse.wheel(0,delta);
      await page.evaluate(()=>bench.settle());const mid=await port.evaluate(el=>el.scrollTop);
      const v=await page.evaluate(()=>bench.stats().view);
      assert.ok(mid>0 && Math.abs(start.panY-mid-v.panY)<1);
      for(const delta of path.toReversed())await page.mouse.wheel(0,-delta);
      await page.evaluate(()=>bench.settle());
      const end=await page.evaluate(()=>({top:bench.stats().scrollTop,view:bench.stats().view,wheels}));
      assert.ok(end.top<=2 && Math.abs(end.view.panY-start.panY)<=2 && end.wheels.every(([trusted,mode])=>trusted&&mode===0),JSON.stringify(end));
      return {middle:mid,end:end.top,events:end.wheels.length,deltaMode:0};
    });
    await check('scrollbar','Drag a visible native scrollbar thumb and return to the cached start in headed Chrome',async page=>{
      await page.addStyleTag({content:'.html-canvas-scrollport::-webkit-scrollbar{width:16px}.html-canvas-scrollport::-webkit-scrollbar-thumb{background:#888}'});
      await page.evaluate(()=>acceptance.run('B01',67108864));
      const port=page.locator('.html-canvas-scrollport');
      const b=await port.boundingBox();
      const size=await port.evaluate(el=>({scroll:el.scrollHeight,height:el.clientHeight,width:el.clientWidth}));
      assert.ok(b.width-size.width>=12,'No scrollbar gutter');
      const x=b.x+b.width-8,y=b.y+size.height*size.height/size.scroll/2;
      await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,b.y+b.height-1,{steps:24});await page.mouse.up();
      await page.waitForFunction(()=>{const el=document.querySelector('.html-canvas-scrollport');return el.scrollTop+el.clientHeight>=el.scrollHeight-2;});
      await page.evaluate(()=>bench.settle());
      const before=await page.evaluate(()=>bench.stats());
      await page.mouse.move(x,b.y+b.height-5);await page.mouse.down();await page.mouse.move(x,b.y+1,{steps:2});await page.mouse.up();
      await page.waitForFunction(()=>document.querySelector('.html-canvas-scrollport').scrollTop===0);
      await page.evaluate(()=>bench.settle());
      const after=await page.evaluate(()=>({s:bench.stats(),rgba:review.pixel()}));
      assert.deepEqual(after.rgba,[35,73,99,255]);
      await page.screenshot({path:join(out,'screenshots','headed-scroll-return.png'),clip:b});
      return {offset:before.scrollTop,returned:after.s.scrollTop,rgba:after.rgba};
    });
  }
}finally{
  await writeFile(join(out,headed?'headed.json':'devices.json'),JSON.stringify({browser:browser.version(),headed,tests:results},null,2)+'\n');
  await close();await server.close();
}
if(results.some(r=>r.status!=='PASS'))process.exitCode=1;
