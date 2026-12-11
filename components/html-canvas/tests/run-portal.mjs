import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {cp, mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {unstable_dev} from 'wrangler';
import {openBrowser} from './browser.mjs';

// The second project exists only in the temporary asset binding for this test.
async function fixtureAssets(root) {
  const assets=join(root,'assets');await cp('dist',assets,{recursive:true});
  const replace=(html,id,data)=>html.replace(new RegExp(`(<script id="${id}"[^>]*>)[\\s\\S]*?(</script>)`),(_,a,b)=>a+JSON.stringify(data)+b);
  const home=join(assets,'index.html');const html=await readFile(home,'utf8');
  const projects=JSON.parse(html.match(/id="opendesignportal-projects"[^>]*>(.*?)<\/script>/s)[1]);
  projects.projects.push({name:'Canvas QA',slug:'canvas-qa',href:'canvas-qa/'});
  await writeFile(home,replace(html,'opendesignportal-projects',projects));
  const viewer=await readFile(join(assets,'walk-earn/index.html'),'utf8');
  const item={file:'screens/home.html',href:'screens/home.html',name:'home',label:'QA temporary board',kind:'html',width:390,height:844,screenGroup:'home'};
  await mkdir(join(assets,'canvas-qa/screens'),{recursive:true});
  await writeFile(join(assets,'canvas-qa/screens/home.html'),'<style>body{margin:0;background:#18976a}</style>');
  const file='prd/acceptance.txt';
  const attachment={file,href:file,filename:'acceptance.txt',kind:'text',group:'prd'};
  await mkdir(join(assets,'canvas-qa/prd'),{recursive:true});
  await writeFile(join(assets,'canvas-qa',file),'Canvas QA attachment\n');
  const catalog={screens:[item],screenGroups:[{id:'home',label:'home',files:[item.file]}],prd:[attachment]};
  for(const category of ['app-store','google-play','ads']){
    const file=`marketing/${category}/listing.txt`;
    await mkdir(join(assets,'canvas-qa/marketing',category),{recursive:true});
    await writeFile(join(assets,'canvas-qa',file),`QA ${category}`);
    catalog[category]=[{file,href:file,kind:'text',label:'listing.txt',group:category}];
  }
  await writeFile(join(assets,'canvas-qa/index.html'),replace(viewer,'opendesignportal-catalog',catalog));
  return assets;
}
const tests=[];
async function test(id,expected,fn){
  try{const actual=await fn();tests.push({id,expected,actual,status:'PASS'});}
  catch(e){tests.push({id,expected,actual:e.message.slice(0,1200),status:'FAIL'});}
  console.log(tests.at(-1).status,id);
}
const temp=await mkdtemp(join(tmpdir(),'canvas-portal-'));
let browser,worker;
try {
  const assets=await fixtureAssets(temp);
  const password=randomBytes(24).toString('hex');
  worker=await unstable_dev('worker/entry.js',{config:'wrangler.jsonc',local:true,ip:'127.0.0.1',port:0,inspectorPort:0,assets,
    persist:false,logLevel:'error',vars:{PORTAL_PASSWORD:password,SHARE_SECRET:randomBytes(32).toString('hex'),SESSION_SECRET:randomBytes(32).toString('hex')},
    experimental:{disableExperimentalWarning:true,disableDevRegistry:true,watch:false,liveReload:false}});
  const origin=`http://127.0.0.1:${worker.port}`;
  browser=await openBrowser();const context=await browser.newContext({viewport:{width:1440,height:1000},permissions:['clipboard-read','clipboard-write']});
  const page=await context.newPage();page.setDefaultTimeout(8000);const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    window.loadingTotals=[];let begin=0,active=null;
    window.walkLoads=[];
    document.addEventListener('click',e=>{if(e.target.closest('.screen-group'))begin=performance.now();},true);
    document.addEventListener('loadingprogress',e=>window.loadingTotals.push(e.detail.total),true);
    document.addEventListener('loadingstart',e=>{
      active={start:begin,from:begin?'group-click':'navigation',total:e.detail.total};window.walkLoads.push(active);
    },true);
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
      const value=draw.call(this,source,...args);
      if(active&&active.firstBitmapMs==null&&source instanceof ImageBitmap&&this.canvas.hasAttribute('aria-label'))active.firstBitmapMs=performance.now()-active.start;
      return value;
    };
    document.addEventListener('ready',e=>{
      if(!active||!e.target.matches('html-canvas'))return;
      const sample=active;sample.readyMs=performance.now()-sample.start;
      const check=()=>{
        if(sample!==active||!e.target.isConnected)return;
        if(!document.querySelector('#screens-loading')?.checkVisibility())sample.overlayHiddenMs=performance.now()-sample.start;
        else if(performance.now()-sample.start<20000)requestAnimationFrame(check);
      };
      requestAnimationFrame(check);
    },true);
  });
  await context.request.post(origin+'/__portal/login',{form:{password,next:'/walk-earn/'}});
  const boards=()=>page.locator('html-canvas').evaluate(v=>v.getArtboards());
  const ready=()=>page.waitForFunction(()=>{const v=document.querySelector('html-canvas');const s=v?.getStats();return s?.entries>0&&s.entries===v.getArtboards().length&&!s.pending&&!document.querySelector('#screens-loading').checkVisibility();},null,{timeout:18000});
  const group=name=>page.locator('.screen-group').filter({has:page.locator('.group-name',{hasText:new RegExp('^'+name+'$','i')})});
  await test('discovery','Authenticated home discovers the real Walk Earn project and unsigned guest requests are protected',async()=>{
    await page.goto(origin);const link=page.locator('a[href="walk-earn/"]');await link.waitFor();
    const guest=await browser.newContext();
    try{
      const response=await guest.request.get(origin+'/walk-earn/screens/home.html',{maxRedirects:0});
      assert.ok([302,303,307,401,403].includes(response.status()),`Guest status ${response.status()}`);
      const manifest=await context.request.get(origin+'/assets/portal.webmanifest');assert.equal(manifest.status(),200);
      const name=(await manifest.json()).name;assert.ok(name);
      const label=await link.innerText();assert.ok(label.includes('走路赚钱 App'));await link.click();await ready();
      assert.equal(await page.locator('#tab-screens').getAttribute('aria-selected'),'true');return {label,guestStatus:response.status(),manifest:name};
    }finally{await guest.close();}
  });
  await page.goto(origin+'/walk-earn/#screens');await ready();
  await test('groups','Walk Earn default group, all 11 groups, 12 boards, both Home versions and clickable actions',async()=>{
    const buttons=page.locator('.screen-group');const summary=[];
    assert.equal(await buttons.count(),11);assert.equal((await boards())[0].id,'screens/开屏页.html');
    for(let i=0;i<11;i++){
      const button=buttons.nth(i);await button.click();await ready();
      const expected=Number(await button.locator('.group-count').innerText());const ids=(await boards()).map(b=>b.id);
      const stats=await page.locator('html-canvas').evaluate(v=>v.getStats());assert.equal(ids.length,expected);assert.equal(stats.activeIframes+stats.fallbacks,0);
      const actions=page.locator('.screen-prompt-button');assert.equal(await actions.count(),expected);
      for(const action of await actions.all()) await action.click({trial:true});
      await page.waitForFunction(()=>Number.isFinite(window.walkLoads.at(-1)?.overlayHiddenMs));
      const loading=await page.evaluate(()=>window.walkLoads.at(-1));
      assert.ok(Number.isFinite(loading.firstBitmapMs)&&loading.firstBitmapMs<=loading.readyMs&&loading.readyMs<=loading.overlayHiddenMs,JSON.stringify(loading));
      const groupId=await button.getAttribute('data-group');
      summary.push({group:groupId,ids,peak:stats.peakIframes,loading});
      if(groupId==='home'&&process.env.CANVAS_PORTAL_RESULTS){
        const shots=join(dirname(process.env.CANVAS_PORTAL_RESULTS),'screenshots');
        await mkdir(shots,{recursive:true});
        await page.locator('#stage').screenshot({path:join(shots,'walk-earn-home.png')});
      }
    }
    assert.equal(summary.flatMap(s=>s.ids).length,12);assert.deepEqual(summary.find(s=>s.group==='home').ids.sort(),['screens/home.html','screens/home_v2.html']);return summary;
  });
  let release;const held=new Promise(r=>release=r);const pattern='**/walk-earn/screens/home_v2.html';
  await page.route(pattern,async route=>{await held;await route.continue().catch(()=>{});});
  await group('home').click();
  try{
    await test('fullscreen','Full-screen Loading counts only this group while HTML is pending',async()=>{
      await page.waitForFunction(()=>document.querySelector('#screens-loading').checkVisibility()&&document.querySelector('#screens-loading-count').textContent.includes('/ 2'));
      return page.locator('#screens-loading-count').innerText();
    });
    await test('localLoading','An identifiable board-level loading indicator appears for a delayed board',async()=>{
      const state=await page.locator('html-canvas').evaluate(v=>({states:v.getArtboards().map(b=>b.status),localIndicators:[...v.querySelectorAll('[aria-busy="true"], [role="progressbar"], [role="status"], .artboard-loading')].filter(el=>el.checkVisibility()).length}));
      assert.ok(state.localIndicators>0,JSON.stringify(state));return state;
    });
  }finally{release();await page.unroute(pattern);await ready();}
  await test('prompt','Copy Prompt writes the displayed text and signed HTML opens in a fresh anonymous context',async()=>{
    await page.locator('.screen-prompt-button').first().click();await page.waitForFunction(()=>!!document.querySelector('#prompt-dialog')?.dataset.url);
    try{const url=new URL(await page.locator('#prompt-dialog').getAttribute('data-url'));const text=await page.locator('#prompt-text').inputValue();
      const original=await page.locator('#open-toolbar').getAttribute('data-href');assert.equal(url.pathname,new URL(original,page.url()).pathname);assert.ok(url.searchParams.has('share')&&text.includes(url.href));
      await page.locator('#prompt-copy').click();await page.waitForFunction(()=>document.querySelector('#prompt-copy').textContent==='Copied');assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),text);
      await page.locator('#prompt-copy-url').click();await page.waitForFunction(()=>document.querySelector('#prompt-copy-url').textContent==='Copied');assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),url.href);
      const anonymous=await browser.newContext();try{const response=await anonymous.request.get(url.href);assert.equal(response.status(),200);const source=await readFile(join(assets,decodeURIComponent(url.pathname)),'utf8');assert.equal(await response.text(),source);}finally{await anonymous.close();}return {originalPath:url.pathname,clipboard:true};
    }finally{await page.locator('#prompt-close').click();}
  });
  await test('camera','Real drag, wheel zoom, reset and Fit All emit the expected camera state',async()=>{
    const v=page.locator('html-canvas');await v.evaluate(el=>{window.views=[];el.addEventListener('view',e=>views.push(e.detail));});
    await page.locator('#reset').click();await page.waitForFunction(()=>views.at(-1)?.zoom===.8);const start=await page.evaluate(()=>views.at(-1));
    const box=await v.boundingBox();await page.mouse.move(box.x+8,box.y+90);await page.mouse.down({button:'middle'});await page.mouse.move(box.x+78,box.y+115);await page.mouse.up({button:'middle'});
    await page.waitForFunction(x=>Math.abs(views.at(-1).panX-x)<.01,start.panX+70);await page.keyboard.down('Control');await page.mouse.wheel(0,-100);await page.keyboard.up('Control');await page.waitForFunction(()=>views.at(-1).zoom>.8);
    await page.locator('#fit').click();await ready();return page.evaluate(()=>views);
  });
  await test('toolbar-copy-url','Toolbar Copy URL copies a signed link for the selected original HTML',async()=>{
    const original=new URL(await page.locator('#open-toolbar').getAttribute('data-href'),page.url());
    await page.locator('#screen-copy-url').click();
    await page.waitForFunction(()=>document.querySelector('#screen-copy-url').textContent==='Copied');
    const signed=new URL(await page.evaluate(()=>navigator.clipboard.readText()));
    assert.equal(signed.pathname,original.pathname);assert.ok(signed.searchParams.has('share'));return {path:signed.pathname};
  });
  await test('scrolled-action','Home v2 action hit-tests and copies its own URL after vertical scrolling and zoom',async()=>{
    const viewer=page.locator('html-canvas'),port=viewer.locator('.html-canvas-scrollport');
    try{
      await page.setViewportSize({width:1280,height:620});
      await viewer.evaluate(v=>v.fitWidth());await ready();
      const bounds=await port.boundingBox();await page.mouse.move(bounds.x+bounds.width/2,bounds.y+100);
      await page.mouse.wheel(0,20);await page.waitForFunction(()=>document.querySelector('.html-canvas-scrollport').scrollTop>0);
      const offset=await port.evaluate(el=>el.scrollTop);
      await page.keyboard.down('Control');try{await page.mouse.wheel(0,50);}finally{await page.keyboard.up('Control');}
      await page.waitForTimeout(350);
      const button=viewer.locator('.screen-prompt-button').nth(1);await button.click();
      await page.waitForFunction(()=>document.querySelector('#prompt-dialog')?.dataset.url?.includes('home_v2.html'));
      const url=await page.locator('#prompt-dialog').getAttribute('data-url');
      await page.locator('#prompt-copy-url').click();await page.waitForFunction(()=>document.querySelector('#prompt-copy-url').textContent==='Copied');
      assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),url);await page.locator('#prompt-close').click();
      const before=await page.evaluate(()=>views.at(-1));
      await port.evaluate(el=>el.scrollTop=el.scrollHeight);
      await page.waitForFunction(v=>views.at(-1).panY<v.panY-30,before);
      const hit=await port.evaluate(el=>{
        const r=el.getBoundingClientRect();
        const buttons=[...el.querySelectorAll('.screen-prompt-button')].map(b=>{
          const a=b.getBoundingClientRect();return {top:a.top-r.top,bottom:a.bottom-r.top};
        });
        const intercept=[.1,.3,.5,.7,.9].some(f=>[3,r.height/2,r.height-3].some(y=>document.elementFromPoint(r.x+r.width*f,r.y+y)?.closest('.screen-prompt-button')));
        return {buttons,intercept,scrollTop:el.scrollTop,view:views.at(-1)};
      });
      assert.ok(hit.buttons.every(b=>b.bottom<1)&&!hit.intercept,JSON.stringify(hit));
      return {offset,originalPath:new URL(url).pathname,...hit};
    }finally{if(await page.locator('#prompt-dialog[open]').count())await page.locator('#prompt-close').click();await page.setViewportSize({width:1440,height:1000});await viewer.evaluate(v=>v.fitWidth());}
  });
  await test('switch','Replace a mounted source during group navigation, restore route after refresh',async()=>{
    await page.evaluate(()=>{const v=document.querySelector('html-canvas');v.refreshArtboard(v.getArtboards()[0].id);window.old=v;});
    await page.waitForFunction(()=>!!old.querySelector('iframe'));await page.evaluate(()=>{window.oldFrame=old.querySelector('iframe');for(const b of document.querySelectorAll('.screen-group'))b.click();});await ready();
    assert.deepEqual(await page.evaluate(()=>[old.isConnected,oldFrame.isConnected,document.querySelector('html-canvas').querySelectorAll('iframe').length]),[false,false,0]);
    const route=page.url();const ids=(await boards()).map(b=>b.id);await page.reload();await ready();assert.equal(page.url(),route);assert.deepEqual((await boards()).map(b=>b.id),ids);return ids;
  });
  for(const category of ['prd','prototypes','components','app-store','google-play','ads'])await test('tab-'+category,'Open category and validate its catalog content or empty state',async()=>{
    await page.locator('#tab-'+category).click();assert.equal(await page.locator('#tab-'+category).getAttribute('aria-selected'),'true');assert.equal(await page.locator('html-canvas').count(),0);
    const count=await page.evaluate(k=>JSON.parse(document.querySelector('#opendesignportal-catalog').textContent)[k].length,category);
    if(!count){assert.ok(await page.locator('#stage .empty-state').isVisible());return {count};}
    if(category==='prototypes')assert.equal(await page.locator('#stage iframe').count(),1);
    if(category==='components'){
      await page.waitForFunction(()=>[...document.querySelectorAll('.component-card')].every(card=>card.querySelector('.component-size').textContent && parseFloat(card.querySelector('iframe').style.height)>0));
      const sizes=await page.locator('.component-card').evaluateAll(cards=>cards.map(card=>{
        const f=card.querySelector('iframe');return {label:card.querySelector('.component-size').textContent,height:f.offsetHeight,css:parseFloat(f.style.height)};
      }));
      assert.ok(sizes.every(s=>Math.abs(s.height-s.css)<=2 && s.label.endsWith(String(s.css))));
      return {count,sizes};
    }
    const frame=page.locator('#stage iframe').first();await frame.waitFor({state:'attached'});await page.waitForFunction(()=>{const d=document.querySelector('#stage iframe')?.contentDocument;return d?.URL!=='about:blank'&&d?.body?.childElementCount>0;});return {count,src:await frame.getAttribute('src')};
  });
  await test('prd-versions','Switch both real PRD versions and read the corresponding document',async()=>{
    await page.locator('#tab-prd').click();
    const versions=await page.locator('.prd-version-option').evaluateAll(all=>all.map(b=>b.dataset.id));
    assert.ok(versions.length>=2);
    for(const id of versions){
      await page.locator('#prd-version-button').click();await page.locator('.prd-version-option').filter({has:page.getByText(id,{exact:true})}).click();
      await page.waitForFunction(id=>{const d=document.querySelector('.prd-frame')?.contentDocument;return d?.URL.includes('/'+id+'/')&&d.body?.innerText.length>100;},id);
    }return versions;
  });
  await test('projectSwitch','Leave a capturing Walk Earn group and load a second project with overlapping IDs through the Portal index',async()=>{
    await page.locator('#tab-screens').click();await group('home').click();await ready();await page.evaluate(()=>{const v=document.querySelector('html-canvas');v.refreshArtboard('screens/home.html');});await page.waitForFunction(()=>!!document.querySelector('html-canvas iframe'));
    await page.locator('a.brand').click();await page.locator('a[href="canvas-qa/"]').click();await ready();assert.equal((await boards())[0].name,'QA temporary board');
    const rgba=await page.locator('html-canvas canvas[aria-label]').evaluate(c=>{const ctx=c.getContext('2d');return [...ctx.getImageData(c.width/2,c.height/2,1,1).data];});assert.deepEqual(rgba,[24,151,106,255]);return {secondProject:'temporary fixture',rgba};
  });
  await test('prd-download','Download a non-HTML attachment from the temporary QA project and compare bytes',async()=>{
    await page.locator('#tab-prd').click();const next=page.waitForEvent('download',{timeout:8000});
    await page.getByRole('button',{name:'下载',exact:true}).click();const download=await next;
    assert.equal(download.suggestedFilename(),'acceptance.txt');assert.equal(await readFile(await download.path(),'utf8'),'Canvas QA attachment\n');
    return {fixture:'canvas-qa',filename:download.suggestedFilename()};
  });
  await test('marketing-lists','Each populated temporary listing links to its own asset',async()=>{
    const paths=[];
    for(const id of ['app-store','google-play','ads']){
      await page.locator('#tab-'+id).click();const link=page.locator('#stage a'),href=await link.getAttribute('href');
      const popup=context.waitForEvent('page',{timeout:8000});await link.click();const asset=await popup;
      try{await asset.waitForLoadState();assert.equal(await asset.locator('body').innerText(),'QA '+id);paths.push(href);}
      finally{await asset.close();}
    }return paths;
  });
  await test('fallback','Portal renders the selected group when the base native API is absent',async()=>{
    const fallback=await context.newPage();fallback.on('pageerror',e=>errors.push(e.message));
    try {
      await fallback.addInitScript(()=>{HTMLCanvasElement.prototype.requestPaint=undefined;});
      await fallback.goto(origin+'/walk-earn/#screens');
      await fallback.waitForFunction(()=>document.querySelector('.fallback-card iframe')?.contentDocument?.body?.childElementCount>0 && document.querySelector('#screens-loading').hidden);
      assert.equal(await fallback.locator('html-canvas').count(),0);assert.equal(await fallback.locator('.fallback-card iframe').count(),1);
      return {iframeCount:1,group:await fallback.locator('.screen-group[aria-current]').getAttribute('data-group')};
    } finally {await fallback.close();}
  });
  await test('errors','No uncaught runtime exceptions across Portal scenarios',()=>{assert.deepEqual(errors,[]);return errors;});
} finally {
  await writeFile(process.env.CANVAS_PORTAL_RESULTS||'canvas-portal.json',JSON.stringify({browser:browser?.version(),tests},null,2)+'\n');
  try{await browser?.close();}finally{try{await worker?.stop();}finally{await rm(temp,{recursive:true,force:true});}}
}
if(tests.some(t=>t.status!=='PASS'))process.exitCode=1;
