import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile} from 'node:fs/promises';
import {arch, cpus, platform, release, tmpdir, totalmem} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {openBenchmarkBrowser, serve} from '../tests/browser.mjs';
import {measureRevisits} from './revisit-probe.mjs';

const args = new Map(process.argv.slice(2).map(arg=>arg.replace(/^--/,'').split('=')));
const job=args.get('job') || 'matrix';
assert.ok(['matrix','budget','soak','lod','pilot'].includes(job));
const component='components/html-canvas';
const out=process.env.CANVAS_ACCEPTANCE_DIR || `${component}/benchmark/reports/phase01-03-full-regression`;
const raw=join(out,'runs');
await mkdir(raw,{recursive:true});
const archive=`${component}/benchmark/baselines/phase03-before-virtualization.tar.gz`;
const hash=async path=>createHash('sha256').update(await readFile(path)).digest('hex');
const archiveHash=await hash(archive);
assert.equal(archiveHash,'fcbf72b0bb052a50c40c97654fffeba668609e940150a0ddfcde261c06b8548f');
const temp=await mkdtemp(join(tmpdir(),'canvas-acceptance-'));
execFileSync('tar',['xzf',archive,'-C',temp]);
const baseline=join(temp,'phase03-before-virtualization',component);
const server=await serve({baseline});
const shell=(cmd,argv)=>execFileSync(cmd,argv,{encoding:'utf8'}).trim();
const json=async (name,value)=>{await writeFile(name+'.tmp',JSON.stringify(value,null,2)+'\n');await rename(name+'.tmp',name);};
const ids=Array.from({length:12},(_,i)=>`B${String(i+1).padStart(2,'0')}`);
const counts=(args.get('counts') || ({matrix:'12,20,50,100,200',budget:'12,50,100,200',soak:'100,200',lod:'100',pilot:'12'})[job]).split(',').map(Number);
const repeats=Number(args.get('repeats') || (job==='pilot'?1:3));
assert.ok(counts.every(n=>[1,5,12,20,50,100,200].includes(n)) && Number.isSafeInteger(repeats) && repeats>0,'Unsupported count or repeats');
const inputFiles=['benchmark/index.html','benchmark/fixture.html','benchmark/acceptance.js','benchmark/lod.js','tests/review.js','tests/browser.mjs',
  ...(await readdir(component)).filter(name=>name.endsWith('.js')).sort()];
const signature={archiveHash,files:Object.fromEntries(await Promise.all(inputFiles.map(async name=>[name,await hash(join(component,name))])))};
const signatureFile=join(out,'measurement-inputs.json');
try{assert.deepEqual(await read(signatureFile),signature,'Measurement inputs changed. Select a new CANVAS_ACCEPTANCE_DIR.');}
catch(error){if(error.code!=='ENOENT')throw error;await json(signatureFile,signature);}
async function read(path){return JSON.parse(await readFile(path,'utf8'));}
const metrics=['mounts','removed','loaded','abortsBeforeBitmap','htmlLoadMs','bitmapMs','nativeMs','drawImage','drawElementImage','captureElementImage','paint','longTasks','hits','misses','captures','prepareMs','captureMs','upgrades','downgrades','evictions'];
let environmentPromise;
async function saveEnvironment(browser,page,launchArgs) {
  environmentPromise??=writeEnvironment(browser,page,launchArgs);
  return environmentPromise;
}
async function writeEnvironment(browser,page,launchArgs) {
  const command=launchArgs.map(arg=>arg.startsWith('--user-data-dir=')?'--user-data-dir=<temporary profile>':arg);
  const hardware={os:platform(),release:release(),arch:arch(),cpu:cpus()[0].model,logicalCPUs:cpus().length,physicalBytes:totalmem()};
  if(platform()==='darwin')hardware.macOS=shell('sw_vers',['-productVersion']);
  const env={date:new Date().toISOString(),head:shell('git',['rev-parse','HEAD']),archive,archiveHash,hardware,node:process.version,chrome:browser.version(),command,playwright:JSON.parse(await readFile('node_modules/playwright-core/package.json')).version,
    actual:await page.evaluate(()=>({viewport:[innerWidth,innerHeight],stage:[stage.clientWidth,stage.clientHeight],dpr:devicePixelRatio})),profile:'fresh headless Chrome process per independent run; no-store HTTP',fixture:[260,340],columns:4,concurrency:2,defaultBudgetMiB:64,seed:20261211};
  const envPath=join(out,`environment${job==='matrix'?'':'-'+job}.json`);
  try {
    const old=await read(envPath);
    for(const key of ['chrome','node','head','archiveHash','hardware','playwright','command'])assert.deepEqual(old[key],env[key],`Environment changed: ${key}`);
  }catch(error){if(error.code!=='ENOENT')throw error;await json(envPath,env);}
  const files=[];
  for(const [label,dir] of [['A',baseline],['B',component]])for(const file of (await readdir(dir)).filter(f=>f.endsWith('.js')||f==='styles.css').sort()) files.push(`${await hash(join(dir,file))}  ${label}/${file}`);
  await writeFile(join(out,'checksums.txt'),[`${archiveHash}  ${archive}`,...files].join('\n')+'\n');
}
async function execute(impl,count,dpr,repeat,budgetMiB,cohort) {
  const key=[job,impl,count,`d${dpr}`,`r${repeat}`,`m${budgetMiB}`].join('-');
  const path=join(raw,key+'.json');
  if(args.has('resume')){
    try{
      const old=await read(path);
      if(old.finished){if(old.errors.length)process.exitCode=1;return;}
      if(old.errors.length)await rename(path,path.replace('.json',`.attempt-${Date.now()}.log`));
    }catch(e){if(e.code!=='ENOENT')throw e;}
  }
  const r={key,job,impl,count,dpr,repeat,budgetMiB,start:new Date().toISOString(),scenarios:[],windows:[],errors:[]};
  console.log(key);
  const {browser,close,launchArgs}=await openBenchmarkBrowser();
  let retained=false;
  try {
    const page=await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:dpr});
    const cdp=await page.context().newCDPSession(page),root=await browser.newBrowserCDPSession();
    await cdp.send('Performance.enable');
    let requests=0;
    page.on('request',request=>{if(request.isNavigationRequest()&&request.url().includes('/fixtures/board-'))requests++;});
    page.on('pageerror',err=>r.errors.push(err.message));
    await page.goto(`${server.url}/?manualStart&acceptance&review&impl=${impl}&count=${count}${job==='lod'?'&lod':''}`);
    await page.waitForFunction(()=>window.review && window.acceptance);
    await saveEnvironment(browser,page,launchArgs);
    const state=()=>page.evaluate(()=>acceptance.snap());
    const processTime=async()=>(await cdp.send('Performance.getMetrics')).metrics.find(m=>m.name==='ProcessTime')?.value;
    const durations=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics
      .filter(m=>['ProcessTime','TaskDuration','ScriptDuration','LayoutDuration'].includes(m.name)).map(m=>[m.name,m.value*1000]));
    async function rss(){
      const pids=(await root.send('SystemInfo.getProcessInfo')).processInfo.filter(p=>p.type==='renderer').map(p=>p.id);
      return pids.length?shell('ps',['-o','rss=','-p',pids.join(',')]).split(/\s+/).reduce((a,k)=>a+Number(k),0)/1024:null;
    }
    async function scene(id) {
      const before=await state(), network=requests, cpuBefore=await durations();
      const sampled=id!=='B11';
      if(sampled)await page.evaluate(()=>acceptance.beginPeaks());
      await page.evaluate(sample=>review.begin(sample),sampled);
      let extra={};const t=performance.now();
      if(id==='B11'){
        const cpu=await processTime(); await delay(30000);
        extra={ms:performance.now()-t,rendererCpuPct:100000*((await processTime())-cpu)/(performance.now()-t)};
      }else extra=await page.evaluate(([id,budget])=>acceptance.run(id,budget),[id,budgetMiB*1048576]);
      const timing=extra.gesture || (sampled?await page.evaluate(()=>bench.end()):{});
      delete extra.gesture;
      const s=await state();
      const cpuAfter=await durations(),heap=await cdp.send('Runtime.getHeapUsage');
      const peaks=sampled?await page.evaluate(()=>acceptance.endPeaks()):null;
      const row={id,...timing,...extra,peaks,requests:requests-network,rendererRSSMiB:await rss(),domIframes:s.activeIframes,peakDOM:s.peak,view:s.view,
        visible:s.visible??null,overscan:s.overscan??null,pixels:s.pixels,entries:s.entries,resolutions:s.resolutions,bytes:s.bytes,reservedBytes:s.reservedBytes,
        peakAccountedBytes:s.peakAccountedBytes,pending:s.pending,qualityJobs:s.qualityJobs,mode:s.mode,fallbacks:s.fallbacks};
      for(const m of metrics)row[m]=s[m]==null?null:s[m]-(before[m]||0);
      for(const k of Object.keys(cpuBefore))row[k+'Ms']=cpuAfter[k]-cpuBefore[k];
      row.jsHeapBytes=heap.usedSize;
      const lookups=row.hits+row.misses;
      row.hitRate=lookups?row.hits/lookups:null;
      row.missRate=lookups?row.misses/lookups:null;
      r.scenarios.push(row);
      if(s.peakAccountedBytes>s.budget||s.peak>2||s.fallbacks||s.error)r.errors.push(`${id}: ${JSON.stringify({peak:s.peak,fallbacks:s.fallbacks,peakAccountedBytes:s.peakAccountedBytes,error:s.error})}`);
      if(id==='B12' && (s.activeIframes||s.bytes||s.reservedBytes||s.pending||s.qualityJobs))r.errors.push('Resources survived destroy');
      await json(path,r);
    }
    if(job==='lod'){
      for(const zoom of [.1,.25,.5,1,2]){
        const before=await durations();
        const sample=await page.evaluate(z=>lod.measure(z),zoom);
        const after=await durations();
        const durationMs=Object.fromEntries(Object.keys(before).map(name=>[name,after[name]-before[name]]));
        r.scenarios.push({id:`zoom-${zoom}`,...sample,durationMs,rendererRSSMiB:await rss()});
        await json(path,r);
        assert.equal(sample.zoom,zoom);assert.equal(sample.pixels*4,sample.bytes);
        assert.equal(sample.active+sample.fallbacks,0);
      }
      r.destroyed=await page.evaluate(()=>lod.destroy());
      assert.equal(r.destroyed.pixels+r.destroyed.active+r.destroyed.reserved,0);
      r.controlledRevisit=await measureRevisits(page,impl);
      assert.equal(r.controlledRevisit.cold.captures,4);
      assert.equal(r.controlledRevisit.hot.requests+r.controlledRevisit.hot.captures,0);
    }else if(job==='soak'){
      await scene('B01');
      const start=performance.now();let next=5000,steps=0;
      let previousTasks=(await state()).longTasks,previousErrors=r.errors.length;
      do{
        await page.evaluate(()=>acceptance.mix());steps++;
        // Let the high and low zoom commands cross the real 250 ms interaction debounce.
        await delay([7,9].includes(steps%12)?650:240);
        if(performance.now()-start>=next){
          const s=await state();r.windows.push({ms:performance.now()-start,steps,rendererRSSMiB:await rss(),entries:s.entries,pixels:s.pixels,bytes:s.bytes,reserved:s.reservedBytes,peakAccountedBytes:s.peakAccountedBytes,qualityJobs:s.qualityJobs,pending:s.pending,domIframes:s.activeIframes,peakIframes:s.peakIframes,longTasks:s.longTasks,windowLongTasks:s.longTasks-previousTasks,errors:r.errors.length,windowErrors:r.errors.length-previousErrors,fallbacks:s.fallbacks,upgrades:s.upgrades,downgrades:s.downgrades});
          previousTasks=s.longTasks;previousErrors=r.errors.length;
          await json(path,r);next+=5000;
        }
      }while(performance.now()-start<600000);
      await scene('B12');
    }else{
      const sequence=job==='budget'?['B01','B08','B09','B02','B03','B04','B07','B08','B09','B12']:ids.filter(id=>job==='matrix'?id<'B11':id!=='B11');
      for(const id of sequence){
        if(job==='budget' && id==='B02'){await page.evaluate(async()=>{bench.reset();await bench.settle();});}
        await scene(id);
        if(job==='matrix' && id==='B03'){
          const nav=requests;
          r.revisit=await page.evaluate(()=>acceptance.revisit());
          r.revisit.roundTripRequests=requests-nav;
        }
      }
    }
    if(job==='matrix'){
      const finish=async id=>{
        try{await scene(id);if(id==='B12')r.finished=true;}
        catch(e){r.errors.push(e.stack);console.error(key,e.message);}
        finally{await json(path,r);if(r.errors.length)process.exitCode=1;}
      };
      cohort.push({finish,close});
      retained=true;
      return;
    }
    r.finished=true;
  }catch(e){r.errors.push(e.stack);console.error(key,e.message);}
  finally{await json(path,r);if(!retained)await close();}
  if(r.errors.length) process.exitCode=1;
}
try{
  if(job==='soak'){
    // Independent process and counters per workload. Repeat the same two-client stress load three times.
    for(let n=1;n<=repeats;n++)await Promise.all(counts.map(count=>execute('current',count,2,n,64)));
  }else for(const count of counts)for(const dpr of ['budget','lod'].includes(job)?[2]:[1,2]){
    const cohort=[];
    try{
      for(let n=1;n<=repeats;n++)for(const budget of job==='budget'?[4,16,32,64,128]:[64]){
        const phases=['baseline','current'];if(n%2===0)phases.reverse();
        for(const impl of ['matrix','pilot','lod'].includes(job)?phases:['current'])await execute(impl,count,dpr,n,budget,cohort);
      }
      // Only the idle windows overlap. Active gestures and destroy always run one at a time.
      await Promise.all(cohort.map(run=>run.finish('B11')));
      for(const run of cohort)await run.finish('B12');
    }finally{for(const run of cohort)await run.close();}
  }
}finally{await server.close();await rm(temp,{recursive:true,force:true});}
// launchServer can retain a loopback WebSocket listener after Chrome exits.
// All owned browsers have exited and all result files have been flushed here.
process.exit(process.exitCode ?? 0);
