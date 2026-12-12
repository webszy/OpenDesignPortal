import {readFile,readdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const dir=process.env.CANVAS_ACCEPTANCE_DIR || 'components/html-canvas/benchmark/reports/phase01-03-full-regression';
const read=async name=>JSON.parse(await readFile(join(dir,name),'utf8'));
const runs=await Promise.all((await readdir(join(dir,'runs'))).filter(f=>f.endsWith('.json')).sort().map(f=>read('runs/'+f)));
const med=xs=>{const sorted=xs.filter(Number.isFinite).sort((a,b)=>a-b);const i=Math.floor(sorted.length/2);return !sorted.length?null:sorted.length%2?sorted[i]:(sorted[i]+sorted[i-1])/2;};
const mad=xs=>med(xs.filter(Number.isFinite).map(x=>Math.abs(x-med(xs))));
const quote=value=>{if(value==null)return '';const text=typeof value==='object'?JSON.stringify(value):String(value);return /[\n\r,\"]/.test(text)?'"'+text.replaceAll('"','""')+'"':text;};
async function csv(name,rows){const keys=[...new Set(rows.flatMap(Object.keys))];await writeFile(join(dir,name),[keys,...rows.map(r=>keys.map(k=>r[k]))].map(row=>row.map(quote).join(',')).join('\n')+'\n');}
const ids=Array.from({length:12},(_,i)=>'B'+String(i+1).padStart(2,'0'));
const titles=['冷启动','顺向浏览','反向浏览','跨行快滚','固定种子随机导航','连续横向平移','连续缩放','Fit All','Fit Width','单板版本更新','静置 30 秒','销毁'];
const rows=[];
for(const r of runs.filter(r=>r.job==='matrix'))for(const s of r.scenarios){
  const {peaks,...data}=s;
  rows.push({impl:r.impl,count:r.count,dpr:r.dpr,repeat:r.repeat,budgetMiB:r.budgetMiB,...data,peakSampledPending:peaks?.queue,peakSampledReserved:peaks?.reserved,peakSampledScratch:peaks?.scratch,peakSampledQualityJobs:peaks?.quality,runFinished:!!r.finished,errors:r.errors,source:`runs/${r.key}.json`});
}
await csv('baseline-results.csv',rows.filter(r=>r.impl==='baseline'));
await csv('benchmark-results.csv',rows.filter(r=>r.impl==='current'));
const tests=[];
function item(id,phase,scenario,expected,actual,status,evidence){tests.push({id,phase,scenario,expected,actual,status,evidence});}
const comparisons=[];
const metrics=['ms','fps','p50','p95','p99','maxFrameMs','longTasks','over33ms','firstPixelMs','loadingMs','settledMs','recoveryMs','settledAfterZoomMs','requests','domIframes','peakDOM','mounts','removed','drawElementImage','drawImage','paint','hits','misses','hitRate','missRate','captures','pixels','entries','bytes','peakAccountedBytes','rendererRSSMiB','rendererCpuPct','upgrades','downgrades','evictions','htmlLoadMs','bitmapMs','nativeMs','prepareMs','captureMs','peakSampledReserved','peakSampledScratch','peakSampledPending','abortsBeforeBitmap','ProcessTimeMs','TaskDurationMs','ScriptDurationMs','LayoutDurationMs','jsHeapBytes'];
function unitOf(metric){
  if(metric==='fps')return 'rAF Hz';
  if(metric==='rendererRSSMiB')return 'MiB';
  if(metric==='rendererCpuPct')return '% of one CPU';
  if(metric==='pixels')return 'pixels';
  if(['hitRate','missRate'].includes(metric))return 'fraction';
  if(/Bytes$/.test(metric)||['bytes','peakSampledReserved','peakSampledScratch'].includes(metric))return 'bytes';
  if(/Ms$/.test(metric)||['ms','p50','p95','p99'].includes(metric))return 'ms';
  return 'count';
}
for(const count of [12,20,50,100,200])for(const dpr of [1,2])for(const [index,id] of ids.entries()){
  const group=rows.filter(r=>r.count===count&&r.dpr===dpr&&r.id===id);
  const select=impl=>group.filter(r=>r.impl===impl).sort((a,b)=>a.repeat-b.repeat);
  const A=select('baseline'),B=select('current');
  const complete=A.length===3&&B.length===3&&[...A,...B].every(r=>r.runFinished&&!r.errors.length);
  const flags=[];
  for(const m of metrics){
    const a=A.map(r=>r[m]),b=B.map(r=>r[m]);if(![...a,...b].some(Number.isFinite))continue;
    const paired=B.flatMap(r=>{const v=A.find(s=>s.repeat===r.repeat)?.[m];return Number.isFinite(v)&&Number.isFinite(r[m])?[r[m]-v]:[];});
    const baseline=med(a),candidate=med(b),delta=med(paired);
    const rule={p95:[4,.2],p99:[4,.2],longTasks:[2,.2],loadingMs:[40,.25],recoveryMs:[100,.25]}[m];
    const gated=rule&&complete&&paired.length===3;
    const worse=gated && paired.every((d,i)=>d>Math.max(rule[0],a[i]*rule[1]));
    if(worse)flags.push(m);
    comparisons.push({count,dpr,id,metric:m,nA:a.filter(Number.isFinite).length,nB:b.filter(Number.isFinite).length,nPairs:paired.length,A_median:baseline,A_MAD:mad(a),B_median:candidate,B_MAD:mad(b),paired_delta_median:delta,paired_delta_MAD:mad(paired),gate:gated?(worse?'FAIL':'PASS'):'',unit:unitOf(m)});
  }
  const camera=A.length===B.length&&A.every((a,i)=>['zoom','panX','panY'].every(key=>Math.abs(a.view[key]-B[i].view[key])<1e-5));
  const hot=B.every(s=>id!=='B03'||s.headerPixel===true);
  const idle=B.every(s=>id!=='B11'||s.ms>=30000&&s.drawImage===0&&s.drawElementImage===0);
  const clean=B.every(s=>id!=='B12'||[s.entries,s.qualityJobs,s.pending,s.domIframes,s.bytes,s.reservedBytes].every(n=>n===0));
  const overview=B.every(s=>id!=='B08'||(s.visible===count && s.entries===count && s.domIframes===0 && (count<50||s.resolutions['0.25']===count)));
  const width=B.every(s=>id!=='B09'||Math.abs(s.view.zoom-1104/1160)<1e-6&&Math.abs(s.view.panX-48)<1);
  const selective=B.every(s=>id!=='B10'||s.captures===1);
  const cached=group.every(s=>s.mode==='cached'&&s.fallbacks===0);
  const recovery=group.every(s=>id!=='B07'||Number.isFinite(s.recoveryMs));
  const valid=camera&&hot&&idle&&clean&&overview&&width&&selective&&cached&&recovery&&!flags.length;
  item(`${id}-${count}-d${dpr}`,'A/B',titles[index],'3 independent rounds, equivalent endpoints, within budget, sustained regression gate', {rounds:[A.length,B.length],camera,hot,idle,clean,overview,width,selective,cached,recovery,regressions:flags},group.some(r=>r.errors.length)||complete&&!valid?'FAIL':complete?'PASS':'UNVERIFIED',group.map(r=>r.source));
}
await csv('comparison.csv',comparisons);
for(const [name,phase] of [['unit','unit'],['integration','integration'],['repository-tests','Portal/CLI']]){
  let text;
  try{text=await readFile(join(dir,name+'.log'),'utf8');}
  catch(e){if(e.code!=='ENOENT')throw e;item(name,phase,name,'Node test results',null,'UNVERIFIED',null);continue;}
  for(const [i,m] of [...text.matchAll(/^([✔✖]) (.+?) \([\d.]+ms\)/gm)].entries())item(`${name}-${i+1}`,phase,m[2],m[2],m[1],m[1]==='✔'?'PASS':'FAIL',name+'.log');
}
for(const [name,phase] of [['e2e','01–03'],['virtualization','01'],['portal','Portal'],['portal-extended','Portal'],['devices','01–03'],['headed','01']]){
  try{const file=name+'.json';for(const t of (await read(file)).tests)item(`${name}/${t.id}`,t.phase||phase,t.id,t.expected||t.id,t.actual,t.status,file+'#'+t.id);}
  catch(e){if(e.code!=='ENOENT')throw e;if(name!=='portal')item(name,phase,name,'Browser run',null,'UNVERIFIED',name+'.json');}
}
const budgets=[];
for(const count of [12,50,100,200])for(const budgetMiB of [4,16,32,64,128]){
  const group=runs.filter(r=>r.job==='budget'&&r.count===count&&r.budgetMiB===budgetMiB);
  for(const r of group){const max=k=>Math.max(0,...r.scenarios.map(s=>s[k]||0));const end=r.scenarios.at(-1);
    budgets.push({count,budgetMiB,repeat:r.repeat,peakAccountedBytes:max('peakAccountedBytes'),maxEndOfSceneResident:max('bytes'),maxEndOfScenePixels:max('pixels'),peakDOM:max('peakDOM'),maxEndOfSceneEntries:max('entries'),sampledReserved:Math.max(0,...r.scenarios.map(s=>s.peaks?.reserved||0)),sampledScratch:Math.max(0,...r.scenarios.map(s=>s.peaks?.scratch||0)),upgrades:r.scenarios.reduce((n,s)=>n+s.upgrades,0),downgrades:r.scenarios.reduce((n,s)=>n+s.downgrades,0),evictions:r.scenarios.reduce((n,s)=>n+s.evictions,0),destroyed:end?.id==='B12'&&end.domIframes+end.bytes+end.reservedBytes+end.qualityJobs+end.pending===0,evidence:`runs/${r.key}.json`});
  }
  const actual=budgets.filter(r=>r.count===count&&r.budgetMiB===budgetMiB);
  const complete=group.length===3&&group.every(r=>r.finished);
  const violation=actual.some(s=>s.peakAccountedBytes>budgetMiB*1048576||s.peakDOM>2)||complete&&actual.some(s=>!s.destroyed);
  item(`M-${count}-${budgetMiB}`,'02/03','内存预算','3 independent runs, resident + reserved within budget, cleanup',actual,group.some(r=>r.errors.length)||violation?'FAIL':complete?'PASS':'UNVERIFIED',actual.map(s=>s.evidence));
}
await csv('budget-results.csv',budgets);
const soaks=[];
for(const count of [100,200])for(let repeat=1;repeat<=3;repeat++){
  const r=runs.find(r=>r.job==='soak'&&r.count===count&&r.repeat===repeat);const w=r?.windows||[];
  const max=k=>w.length?Math.max(...w.map(s=>s[k])):null;
  const rss=(a,b)=>med(w.filter(s=>s.ms>=a&&s.ms<b).map(s=>s.rendererRSSMiB));
  const postWarm=w.filter(s=>s.ms>=120000),slopes=[];
  for(const [i,left] of postWarm.entries())for(const right of postWarm.slice(i+1))slopes.push((right.rendererRSSMiB-left.rendererRSSMiB)*60000/(right.ms-left.ms));
  const s={count,repeat,windows:w.length,observedMs:w.at(-1)?.ms,steps:w.at(-1)?.steps,peakDOMSample:max('domIframes'),lifetimePeakIframes:max('peakIframes'),maxSampledResidentBytes:max('bytes'),afterDestroyRSS:r?.scenarios.find(s=>s.id==='B12')?.rendererRSSMiB,afterDestroyHeapBytes:r?.scenarios.find(s=>s.id==='B12')?.jsHeapBytes,peakAccountedBytes:max('peakAccountedBytes'),peakEntries:max('entries'),peakRSS:max('rendererRSSMiB'),first2minRSS:rss(0,120000),last2minRSS:rss(480000,610000),postWarmRssSlopeMiBPerMinute:med(slopes),longTasks:w.at(-1)?.longTasks,upgrades:w.at(-1)?.upgrades,downgrades:w.at(-1)?.downgrades,errors:r?.errors};soaks.push(s);
  item(`soak-${count}-r${repeat}`,'01–03','十分钟混合浏览','≥600 s, 5 s samples, finite managed resources and clean destroy',s,r?.errors.length||w.some(s=>s.peakAccountedBytes>64*1048576||s.domIframes>2||s.peakIframes>2||s.fallbacks)?'FAIL':r?.finished&&s.observedMs>=600000&&s.upgrades>0&&s.downgrades>0?'PASS':'UNVERIFIED',r?`runs/${r.key}.json`:null);
}
const soakFiles=runs.filter(r=>r.job==='soak').map(r=>`runs/${r.key}.json`);
item('rss-stability','resource','长时进程内存平台期','预热后检查分进程 RSS 走势，并与销毁和 GC 对照',
  {slopesMiBPerMinute:soaks.map(({count,repeat,postWarmRssSlopeMiBPerMinute})=>({count,repeat,postWarmRssSlopeMiBPerMinute})),
    observation:'Ten-minute process-level samples and a separate post-GC series only. A longer plateau and attribution of process memory remain unverified.'},
  'UNVERIFIED',soakFiles);
// Include historical integration evidence only if that optional check was run.
try {
  const cli=await read('opendesign.json');
  item('OD-binding','Portal','Walk Earn 绑定','Configured ID matches the local project directory',cli,cli.binding,'opendesign.json');
  item('OD-export','Portal','官方 CLI 导出','Export current directory binding to temporary HTML',cli.export,cli.export?.html?'PASS':'UNVERIFIED','opendesign.json');
} catch(e) { if(e.code!=='ENOENT')throw e; }
for(const [id,status,why] of [['gpu-memory','UNVERIFIED','Timed matrix lacks isolated GPU bytes; a separate memory-infra probe reports available process allocator sizes'],['queue-dedup-total','UNVERIFIED','Renderer does not export cumulative cancelled or coalesced job counts; controlled jobBurst and per-scene network, capture and mount counters are separate evidence'],['physical-trackpad','UNVERIFIED','Automated Chrome gestures, no instrumented physical trackpad'],['500-boards','SKIPPED','Optional scale beyond the required 200'],['remote','SKIPPED','Local-only acceptance scope']])item(id,'coverage',id,'See acceptance brief',why,status,null);
const lod=runs.filter(r=>r.job==='lod');
await csv('lod-replay.csv',lod.flatMap(r=>r.scenarios.map(s=>({impl:r.impl,repeat:r.repeat,...s}))));
await csv('soak-windows.csv',runs.filter(r=>r.job==='soak').flatMap(r=>r.windows.map(w=>({count:r.count,repeat:r.repeat,dpr:r.dpr,budgetMiB:r.budgetMiB,...w}))));
await csv('revisit-results.csv',[
  ...runs.filter(r=>r.job==='matrix'&&r.revisit).map(r=>({experiment:'matrix-roundtrip',count:r.count,dpr:r.dpr,impl:r.impl,repeat:r.repeat,...r.revisit})),
  ...lod.flatMap(r=>Object.entries(r.controlledRevisit||{}).map(([condition,s])=>({experiment:'explicit-invalidation',condition,count:r.count,dpr:r.dpr,impl:r.impl,repeat:r.repeat,...s}))),
]);
for(const impl of ['baseline','current']){const g=lod.filter(r=>r.impl===impl);item('lod-replay-'+impl,'03','历史 100 板 DPR 2 路径复测','Three fresh runs at 10%, 25%, 50%, 100%, 200%; physical bitmap bytes and disposal',g.map(r=>({repeat:r.repeat,scales:r.scenarios.map(s=>s.zoom),errors:r.errors})),g.some(r=>r.errors.length)?'FAIL':g.length===3&&g.every(r=>r.finished&&r.scenarios.length===5)?'PASS':'UNVERIFIED',g.map(r=>`runs/${r.key}.json`));}
const groups=[
  ['V01','01','布局','默认四列、自定义列、混合尺寸与固定坐标，滚动时无全量布局调用',['e2e/layout-d1','e2e/defaultColumns-d1','e2e/columns-d1','devices/devices-d2','devices/scroll-layout','virtualization/native-scroll-200']],
  ['V02','01','纵向浏览','原生滚轮、滚动条、快跳、热回访像素与末行可达',['headed/scrollbar','headed/pixel-wheel','virtualization/native-scroll-200','devices/hotScrollPixels']],
  ['V03','01','可见范围','索引与几何交集一致，按方向处理邻行和固定高度标题',['integration-9','integration-10','e2e/overscan-d1','virtualization/native-scroll-50']],
  ['V04','01','资源虚拟化','卸载旧 HTML、并发上限、取消旧工作',['e2e/liveRange-d1','devices/jobBurst','e2e/race-d1','virtualization/native-scroll-200']],
  ['V05','01','相机','Fit Width、Fit All、平移、缩放、滚动锚点和 DPR 变化',['portal-extended/camera','B09-200-d2','virtualization/DPR-transition','e2e/dprChange-d1','headed/pixel-wheel']],
  ['V06','01','Fit All','100/200 板总览逐步生成，单个失败不阻塞其余画板',['B08-100-d2','B08-200-d2','devices/fit-failed']],
  ['C01','02','位图生成','真实原生捕获、完整画板和卸载后的合成',['e2e/native-d1','e2e/snapshot-d2','e2e/screenshot-d1']],
  ['C02','02','命中与回访','缓存有效时零挂载，画板专属像素正确',['e2e/revisit-d1','devices/hotScrollPixels','virtualization/native-scroll-200']],
  ['C03','02','选择性失效','版本、资源、显式刷新、Source、尺寸及项目切换',['devices/asset-version','e2e/sourceSize-d1','e2e/dirty-d1','e2e/relativeProject-d1','portal-extended/projectSwitch']],
  ['C04','02','LRU','保护可见位图、关闭旧位图、淘汰后成功重建',['unit-1','e2e/eviction-d1',...['4','16','32','64','128'].map(n=>'devices/lru-'+n)]],
  ['D01','02','Dirty Tracking','相机与覆盖层复用缓存，内容更新仅捕获对应画板',['e2e/dirty-d1','e2e/native-d1','devices/noChangedElements','B10-100-d2']],
  ['D02','02','动画','静态快照与动态 Live 分别渲染，原生捕获失败时可恢复',['e2e/animation-d1','e2e/rejected-d1','e2e/snapshot-d1']],
  ['L01','03','光栅尺寸','完整 390 × 844 CSS viewport 及四档真实位图',['e2e/progressive-d1','e2e/progressive-d2']],
  ['L02','03','Zoom × DPR','10% 至 300% 实际相机和 DPR 1/2/3 物理尺寸',['e2e/grid-d1','e2e/grid-d2','e2e/grid-d3','e2e/dprChange-d1']],
  ['L03','03','渐进恢复','升级前复用旧图，升级后实测高频细节和恢复时间',['e2e/progressive-d2','lod-replay-current']],
  ['L04','03','降采样','缩小物理像素、复用高分辨率源，正确替换释放',['e2e/progressive-d1','e2e/pressure-d1','B08-50-d2']],
  ['L05','03','阈值回差','边界振荡不增加挂载',['e2e/progressive-d2','unit-4']],
  ['L06','03','任务优先级','聚焦、可见缺图、邻域、并发与版本竞态',['e2e/priority-d1','e2e/race-d1','e2e/progressive-d2','devices/jobBurst']],
  ['PIX','01–03','像素','文本、SVG、PNG、渐变、阴影、圆角、响应式、底部及滚动后内容',['e2e/screenshot-d1','e2e/sourceSize-d1','e2e/progressive-d2','devices/hotScrollPixels','devices/devices-d3']],
  ['LIFE','01–03','生命周期','超时、失败、0 尺寸、晚到任务与重复销毁均有终态',['e2e/resources-d1','e2e/snapshot-d2','e2e/zero-d1','e2e/timeout-d1','e2e/errorPages-d1','e2e/race-d1']],
];
for(const [id,phase,scenario,expected,checks] of groups){
  const children=checks.map(k=>tests.find(t=>t.id===k));
  const status=children.some(t=>t?.status==='FAIL')?'FAIL':children.every(t=>t?.status==='PASS')?'PASS':'UNVERIFIED';
  item(id,phase,scenario,expected,checks.map((key,i)=>({id:key,status:children[i]?.status||'UNVERIFIED'})),status,[...new Set(children.flatMap(t=>t?.evidence||[]))]);
}
await writeFile(join(dir,'test-results.json'),JSON.stringify({scope:'full regression',generated:new Date().toISOString(),statusCounts:Object.fromEntries(['PASS','FAIL','UNVERIFIED','SKIPPED'].map(k=>[k,tests.filter(t=>t.status===k).length])),tests,soaks},null,2)+'\n');
console.log(`${tests.length} matrix entries, ${rows.length} scenario records from ${runs.filter(r=>r.job==='matrix').length} browser runs, ${budgets.length} budget runs`);

const fmt=(n,places=1)=>Number.isFinite(n)?n.toFixed(places):'—';
const table=(titles,rows)=>[titles,titles.map(()=>'---'),...rows].map(cells=>'| '+cells.join(' | ')+' |').join('\n');
const by=(phase,count,dpr,id,key)=>med(rows.filter(r=>r.impl===phase&&r.count===count&&r.dpr===dpr&&r.id===id).map(s=>s[key]));
const pair=(count,dpr,id,key,factor=1,decimals=1)=>['baseline','current'].map(phase=>{const n=by(phase,count,dpr,id,key);return fmt(n==null?null:n/factor,decimals);}).join(' → ');
const scales=[12,20,50,100,200].flatMap(count=>[1,2].map(dpr=>[count,dpr]));
const text=['# 本轮实测明细','每格为 A → B 的独立轮次中位数。A 为冻结归档，B 为当前工作区。MAD、配对变化及有效样本数见 `comparison.csv`。','## 加载、连续浏览与高清恢复',table(['板数','DPR','首个有效像素 ms','首屏 ready ms','顺向 rAF Hz','顺向 P95 ms','顺向 P99 ms','反向 HTML 导航','缩放后高清 ms'],scales.map(([n,d])=>[n,d,pair(n,d,'B01','firstPixelMs'),pair(n,d,'B01','loadingMs'),pair(n,d,'B02','fps'),pair(n,d,'B02','p95'),pair(n,d,'B02','p99'),pair(n,d,'B03','requests',1,0),pair(n,d,'B07','recoveryMs')])),'## 总览与静置',table(['板数','DPR','Fit All 位图数','总览 RGBA MiB','总览 RSS MiB','总览原生 drawElementImage','总览 drawImage','静置 CPU %','静置 drawImage'],scales.map(([n,d])=>[n,d,pair(n,d,'B08','entries',1,0),pair(n,d,'B08','bytes',1048576,2),pair(n,d,'B08','rendererRSSMiB'),pair(n,d,'B08','drawElementImage',1,0),pair(n,d,'B08','drawImage',1,0),pair(n,d,'B11','rendererCpuPct',1,2),pair(n,d,'B11','drawImage',1,0)])), '## 热回访', '每轮 B03 后再跳至末行并立即回顶部。像素时间从返回操作起算。挂载和原生捕获按回顶半程计数，HTML 导航按整个往返计数。',table(['板数','DPR','回顶首个像素 ms','回顶挂载','回顶捕获','往返 HTML 导航'],scales.map(([n,d])=>{const m=k=>['baseline','current'].map(impl=>fmt(med(runs.filter(r=>r.job==='matrix'&&r.count===n&&r.dpr===d&&r.impl===impl).map(r=>r.revisit?.[k])),k==='topPixelMs'?1:0)).join(' → ');return [n,d,...['topPixelMs','topMounts','topCaptures','roundTripRequests'].map(m)];})), '## 内存预算','峰值取三个独立轮次中最大值。预留及暂存 Canvas 的独立采样间隔为 100 ms，accounted 峰值由分配器在预留与插入时同步更新。',table(['板数','预算 MiB','轮次','峰值 accounted B','采样预留 B','采样暂存 B','DOM iframe 峰值','升级 / 降级 / 淘汰（中位数）'],[12,50,100,200].flatMap(n=>[4,16,32,64,128].map(m=>{const g=budgets.filter(r=>r.count===n&&r.budgetMiB===m);const max=k=>g.length?Math.max(...g.map(r=>r[k])):'—';return [n,m,g.length,...['peakAccountedBytes','sampledReserved','sampledScratch','peakDOM'].map(max),['upgrades','downgrades','evictions'].map(k=>fmt(med(g.map(r=>r[k])),0)).join(' / ')];}))), '## 长时间运行',table(['板数','独立轮次','窗口','时长 s','操作数','RSS 前 / 后 2 分钟中位 MiB','RSS 峰值 MiB','accounted 峰值 B','Long Tasks'],soaks.map(s=>[s.count,s.repeat,s.windows,fmt(s.observedMs/1000),s.steps,[s.first2minRSS,s.last2minRSS].map(x=>fmt(x)).join(' / '),fmt(s.peakRSS),s.peakAccountedBytes,s.longTasks])),'## 历史 LOD 路径复测','100 板、DPR 2。此表只使用本轮运行。',table(['Zoom','实际 RGBA MiB A → B','恢复 ms A → B','P95 ms A → B','缓存物理尺寸 A / B'],[.1,.25,.5,1,2].map(z=>{const samples=impl=>lod.filter(r=>r.impl===impl).flatMap(r=>r.scenarios.filter(s=>s.zoom===z));const pair=(k,f=1)=>['baseline','current'].map(impl=>{const n=med(samples(impl).map(s=>s[k]));return fmt(n==null?null:n/f,2);}).join(' → ');return [z,pair('bytes',1048576),pair('recoveryMs'),pair('p95'),['baseline','current'].map(impl=>JSON.stringify(samples(impl)[0]?.sizes)||'—').join(' / ')];}))];
const workloadTable=table(['板数','DPR','顺向导航 A → B','顺向捕获 A → B','生成位图前终止 A → B','反向命中率 A → B','Fit All 命中率 A → B','Fit All 稳定 ms A → B'],
  scales.map(([n,d])=>[n,d,pair(n,d,'B02','requests',1,0),pair(n,d,'B02','captures',1,0),pair(n,d,'B02','abortsBeforeBitmap',1,0),
    pair(n,d,'B03','hitRate',1,3),pair(n,d,'B08','hitRate',1,3),pair(n,d,'B08','ms')]));
text.push('## HTML 导航、捕获及缓存查找','计数取对应场景的增量。命中率为 hits / (hits + misses)，没有查找的场景留空。Fit All 的稳定时间包含位图替换与合成。',workloadTable);
await writeFile(join(dir,'MEASUREMENTS.md'),text.join('\n\n')+'\n');
const trim=(v,max=140)=>{const t=(typeof v==='string'?v:JSON.stringify(v))||'—';return t.replaceAll('|','\\|').replaceAll('\n',' ').slice(0,max)+(t.length>max?'…':'');};
const testRows=tests.map(t=>{const files=(Array.isArray(t.evidence)?t.evidence:[t.evidence]).filter(Boolean);const first=files[0]?.split('#')[0];const evidence=first?`[${files.length>1?files.length+' 轮中的首份记录':first}](${first})`:'—';return [t.id,t.phase,t.scenario,trim(t.expected),trim(t.actual),t.status,evidence];});
await writeFile(join(dir,'TEST-MATRIX.md'),'# 验收矩阵\n\n逐项完整实测值、每个独立重复的证据路径见 `test-results.json`。\n\n'+table(['Test ID','Phase','场景','预期','实测摘要','状态','证据'],testRows)+'\n');
