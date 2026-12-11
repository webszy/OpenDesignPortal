import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp, writeFile, readFile, rm, rename} from 'node:fs/promises';
import {tmpdir, platform, arch, cpus} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {openBenchmarkBrowser,serve} from '../tests/browser.mjs';

const counts = process.env.CANVAS_COUNTS?.split(',').map(Number) || (process.argv.includes('--stress')?[200]:[12,20,50,100]);
const output = process.env.CANVAS_RESULTS || `canvas-benchmark${process.argv.includes('--stress')?'-stress':''}.json`;
const gitRef = '2b43946';
const baseline = await mkdtemp(join(tmpdir(),'canvas-review-'));
for (const file of ['index.js','renderer.js','html-canvas.js']) {
  await writeFile(join(baseline,file),execFileSync('git',['show',`${gitRef}:components/html-canvas/${file}`]));
}
const phase2 = process.env.CANVAS_PHASE2;
const phases = phase2 ? ['baseline','phase2','current'] : ['baseline','current'];
const host = await serve({baseline,phase2});
const report = {schema:1,gitRef,started:new Date().toISOString(),machine:{os:platform(),arch:arch(),cpu:cpus()[0].model},
  phases,counts,repeats:3,idleSeconds:30,viewport:[1280,900],stage:[1200,465],dpr:1,runs:[]};
async function save() {await writeFile(output+'.tmp',JSON.stringify(report)+'\n');await rename(output+'.tmp',output);}
if (process.env.CANVAS_RESUME === '1') {
  const saved = JSON.parse(await readFile(output, 'utf8'));
  for (const key of ['gitRef','machine','counts','phases','repeats','idleSeconds','viewport','stage','dpr']) assert.deepEqual(saved[key], report[key]);
  report.started = saved.started;
  report.runs = saved.runs.filter(run => !run.errors.length && new Set(run.scenarios.map(s => s.name)).size === 11);
}
const frame = () => new Promise(requestAnimationFrame);
async function prepare(count,phase,repeat) {
  const {browser,close} = await openBenchmarkBrowser();
  const run={count,phase,repeat,browser:browser.version(),scenarios:[],errors:[]};
  report.runs.push(run);
  try {
    const page=await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:1});
    page.on('pageerror', e=>run.errors.push(e.message));
    const cdp=await page.context().newCDPSession(page);
    const root=await browser.newBrowserCDPSession();
    await cdp.send('Performance.enable');
    await page.goto(`${host.url}/?impl=${phase}&count=${count}&review&manualStart`);
    await page.waitForFunction(()=>!!window.review);
    const stats=()=>page.evaluate(()=>review.snap());
    async function resources() {
      const info=await root.send('SystemInfo.getProcessInfo');
      const pids=info.processInfo.filter(p=>p.type==='renderer').map(p=>p.id);
      const rss=['darwin','linux'].includes(platform())?execFileSync('ps',['-o','rss=','-p',pids.join(',')],{encoding:'utf8'}).trim().split(/\s+/).reduce((sum,k)=>sum+Number(k),0)/1024:null;
      return {rendererRSSMiB:rss,heapBytes:(await cdp.send('Runtime.getHeapUsage')).usedSize};
    }
    const cpu=async()=>(await cdp.send('Performance.getMetrics')).metrics.find(m=>m.name==='ProcessTime')?.value;
    let before;
    async function start(sample=true) {before=await page.evaluate(sample=>review.begin(sample),sample);}
    async function end(name,timing,extra={}) {
      const state=await stats();
      const row={name,...timing,...extra,...await resources(),active:state.activeIframes,peak:state.peak,
        bytes:state.bytes??0,pixels:(state.bytes??0)/4,peakAccountedBytes:state.peakAccountedBytes??null};
      for(const key of ['mounts','drawImage','drawElementImage','captureElementImage','paint','longTasks','hits','misses','captures','captureMs','prepareMs','upgrades','downgrades','evictions']) {
        row[key]=state[key]===undefined ? null : state[key]-(before[key]||0);
      }
      const queries=row.hits+row.misses;
      row.hitRate=queries?row.hits/queries:null;row.missRate=queries?row.misses/queries:null;
      run.scenarios.push(row);
      if(state.bytes>state.budget || state.peakAccountedBytes>state.budget) run.errors.push(`${name}: exceeded bitmap budget`);
    }
    const settle=()=>page.evaluate(()=>bench.settle());
    const endFrames=()=>page.evaluate(()=>bench.end());
    async function scene(name,fn) {await start();await fn();await end(name,await endFrames());}
    async function drag(dx,dy,steps=1) {
      await page.mouse.move(8,445);await page.mouse.down({button:'middle'});
      await page.mouse.move(8+dx,445+dy,{steps});await page.mouse.up({button:'middle'});
    }
    // Warm the same data and renderer on a separate instance. Reload the harness to reset counters.
    await page.evaluate(async()=>{bench.load();await review.ready();await bench.settle();bench.destroy();});
    await page.reload();await page.waitForFunction(()=>!!window.review);
    await start();
    const ready=await page.evaluate(async()=>{performance.mark("canvas-cold");bench.load();await review.ready();return {readyMs:bench.stats().readyMs,pixel:review.pixel()};});
    assert.deepEqual(ready.pixel,[35,73,99,255],'cold first-board header');
    await drag(2,0);await page.waitForFunction(()=>bench.stats().view.panX===50);
    const interactiveMs=await page.evaluate(()=>performance.now()-performance.getEntriesByName('canvas-cold')[0]?.startTime);
    const cold=await endFrames();await end('cold',cold,{...ready,interactiveMs:Number.isFinite(interactiveMs)?interactiveMs:cold.ms});
    await page.evaluate(()=>bench.reset());await settle();
    await drag(0,-438);await settle();
    await scene('warm',async()=>{await page.evaluate(()=>bench.reset());await settle();});
    const last=Math.ceil(count/4)-1;
    async function traverse(direction) {
      for(let i=0;i<last;i++) {await drag(0,direction*438);await page.evaluate(frame);}
      await settle();
      assert.equal(Math.round((await stats()).view.panY),direction<0?48-438*last:48);
    }
    await scene('sequential',()=>traverse(-1));
    await scene('reverse',()=>traverse(1));
    await scene('random',async()=>{
      let prev=0;
      for(const fraction of [.68,.14,.91,.35,0]) {const row=Math.round(last*fraction);await drag(0,(prev-row)*438);await settle();prev=row;}
    });
    await scene('pan',async()=>{await drag(190,0,16);await drag(-190,0,16);await settle();});
    await start();await end('zoom',await page.evaluate(()=>review.zoomGesture()));
    await scene('fit',async()=>{await page.evaluate(()=>bench.fit());await settle();});
    await page.evaluate(()=>bench.reset());await settle();
    await scene('update',async()=>{await page.evaluate(async()=>{bench.update();await review.ready();await bench.settle();});});
    return {close,async idle(){await start(false);const t=performance.now(),c=await cpu();await delay(30000);
      const ms=performance.now()-t;await end('idle',{ms,fps:null,p50:null,p95:null,p99:null},{rendererCpuPct:100000*((await cpu())-c)/ms});},
    async destroy(){await page.bringToFront();await scene('destroy',async()=>{await page.evaluate(()=>bench.destroy());await settle();});const s=await stats();assert.equal(s.activeIframes+(s.bytes||0)+(s.reservedBytes||0),0);}};
  } catch(error) {run.errors.push(error.message);await close();return null;}
}
try {
  for(const count of counts) for(let repeat=1;repeat<=3;repeat++) {
    const cohort=[];
    try {
      for(let i=0;i<phases.length;i++) {
        const phase=phases[(i+repeat-1)%phases.length];
        if(report.runs.some(r=>r.count===count && r.phase===phase && r.repeat===repeat)) continue;
        console.log(`${count} boards / round ${repeat} / ${phase}`);
        const instance=await prepare(count,phase,repeat);if(instance) cohort.push(instance);
        await save();
      }
      if (!cohort.length) continue;
      // Only idle instances overlap. Each has a separate Chrome process and CDP CPU counter.
      console.log(`Idle window for ${cohort.length} instances`);
      await Promise.all(cohort.map(instance=>instance.idle()));
      await save();
      console.log(`Destroying ${cohort.length} instances`);
      for(const instance of cohort) await instance.destroy();
    } finally {await save();for(const item of cohort) await item.close();}
  }
} finally {await host.close();await rm(baseline,{recursive:true,force:true});}
if(report.runs.some(r=>r.errors.length)) process.exitCode=1;
