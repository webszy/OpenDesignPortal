// Runs in the benchmark page. Both renderer builds use the same HTML and camera path.
export function installAcceptance(stage, boards, bench, viewer) {
  const frame = () => new Promise(requestAnimationFrame);
  const actual = {bitmapMs:0, nativeMs:0, htmlLoadMs:0, loaded:0, removed:0,abortsBeforeBitmap:0};
  const resolved=new WeakSet();
  const listen=EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener=function(type,callback,options){
    if(this instanceof HTMLIFrameElement && type==='load' && options?.signal){
      const frame=this;
      listen.call(options.signal,'abort',()=>{if(!resolved.has(frame))actual.abortsBeforeBitmap++;},{once:true});
    }
    return listen.call(this,type,callback,options);
  };
  const started = new WeakMap();
  const seen = new WeakSet();
  const markFrame = frame => {
    if (seen.has(frame)) return;
    seen.add(frame);
    started.set(frame,performance.now());
    frame.addEventListener('load', () => {
      if (!frame.contentDocument || frame.contentDocument.URL === 'about:blank') return;
      actual.loaded++;
      actual.htmlLoadMs += performance.now()-started.get(frame);
    },{once:true});
  };
  function visit(node, callback) {
    if (node.nodeName === 'IFRAME') callback(node);
    else node.querySelectorAll?.('iframe').forEach(callback);
  }
  const observer = new MutationObserver(records=>{
    for (const record of records) {
      record.addedNodes.forEach(node=>visit(node,markFrame));
      record.removedNodes.forEach(node=>visit(node,()=>actual.removed++));
    }
  });
  observer.observe(stage,{subtree:true,childList:true});
  const create = window.createImageBitmap.bind(window);
  window.createImageBitmap = async (...args)=>{
    const t=performance.now();
    const frame=args[0].querySelector?.('iframe');
    try {
      const bitmap=await create(...args);
      if(frame)resolved.add(frame);
      return bitmap;
    } finally {actual.bitmapMs+=performance.now()-t;}
  };
  for (const [proto,name] of [[HTMLCanvasElement.prototype,'captureElementImage'],[CanvasRenderingContext2D.prototype,'drawElementImage']]) {
    const original=proto[name];
    if (original) proto[name]=function(...args){
      const t=performance.now();
      try{return original.apply(this,args);}finally{actual.nativeMs+=performance.now()-t;}
    };
  }
  const top=48, pitch=438, last=Math.ceil(boards.length/4)-1;
  function pan(dx,dy) {
    if (bench.panBy) bench.panBy(dx,dy);
    else viewer().canvas.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaX:-dx,deltaY:-dy}));
  }
  async function position(x,y) {
    const v=bench.stats().view;
    pan(x-v.panX,y-v.panY);
    await frame();
    const after=bench.stats().view;
    if(Math.abs(x-after.panX)>1 || Math.abs(y-after.panY)>1) throw Error(`Camera missed (${x},${y}): ${JSON.stringify(after)}`);
  }
  const row = r => position(top,top-pitch*r);
  const readyPixel = () => window.review.pixel().join(',')==='35,73,99,255';
  async function cold(budget) {
    const start=performance.now();
    bench.load(budget);
    let firstPixelMs=null;
    while(!bench.stats().ready || firstPixelMs===null){
      await frame();
      if(firstPixelMs===null && readyPixel()) firstPixelMs=performance.now()-start;
      if(performance.now()-start>20000) throw Error('Missing first painted header or onReady');
    }
    const loadingMs=bench.stats().readyMs;
    await bench.settle();
    return {firstPixelMs,loadingMs,settledMs:performance.now()-start};
  }
  async function fitWidth() {
    if(viewer().fitWidth) viewer().fitWidth();
    else {
      const span=Math.max(...boards.map(b=>b.x+b.width));
      const z=(stage.clientWidth-96)/span;
      bench.zoom(z);await frame();
      await position(top,top+34-34*z);
    }
    await frame();
  }
  async function run(id,budget) {
    switch(id){
      case 'B01': return cold(budget);
      case 'B02': case 'B03': {
        const forward=id==='B02';
        const start=performance.now();
        for(let i=1;i<=last*4;i++) await row(forward?i/4:last-i/4);
        await bench.settle();
        return {traverseMs:performance.now()-start,atTop:!forward,headerPixel:!forward?readyPixel():null};
      }
      case 'B04':
        for(const f of [1,0,1,0]) await row(last*f);
        break;
      case 'B05': {
        let seed=20261211;
        for(let i=0;i<8;i++){
          seed=(Math.imul(1664525,seed)+1013904223)>>>0;
          await row(Math.round(seed/2**32*last));await bench.settle();
        }
        await row(0);break;
      }
      case 'B06':
        for(let i=1;i<=48;i++) await position(top+Math.sin(i*Math.PI/24)*160,top);
        break;
      case 'B07': {
        // Track actual bitmap widths drawn on the composition surface during restoration.
        for(let i=1;i<=30;i++){bench.zoom(1+i/60);await frame();}
        const gesture=bench.end();
        const stop=performance.now();
        let recoveryMs=null;
        const check=()=>{if(recoveryMs===null && window.review.sharp()) recoveryMs=performance.now()-stop;};
        check();
        let running=true;
        const watch=(async()=>{while(running){await frame();check();}})();
        try{await bench.settle();}finally{running=false;await watch;}
        return {gesture,recoveryMs,settledAfterZoomMs:performance.now()-stop};
      }
      case 'B08': bench.fit();break;
      case 'B09': await fitWidth();break;
      case 'B10': bench.update();break;
      case 'B12': bench.destroy();break;
      default: throw Error('Unknown scenario '+id);
    }
    await bench.settle();
    return {};
  }
  let step=0,seed=20261211;
  async function mix() {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const port=stage.querySelector('.html-canvas-scrollport');
    switch(step++%12){
      case 0: await fitWidth();break;
      case 1: case 2: port.scrollTop+=438;break;
      case 3: port.scrollTop-=438;break;
      case 4: port.scrollTop=seed/2**32*port.scrollHeight;break;
      case 5: pan(-125,0);break;
      case 6: bench.zoom(1.6);break;
      case 7: bench.update();break;
      case 8: bench.fit();break;
      case 9: await fitWidth();break;
      case 10: bench.zoom(.35);break;
      case 11: bench.reset();break;
    }
    await frame();
  }
  function snap(){
    const s=window.review.snap();
    return {...s,...actual};
  }
  async function revisit(){
    const start=performance.now(),before=snap();
    await row(last);
    await bench.settle();
    const arrived=performance.now(),atBottom=snap();
    await row(0);
    let pixelMs=null;
    for(let i=0;i<120;i++){
      if(readyPixel()){pixelMs=performance.now()-arrived;break;}
      await frame();
    }
    await bench.settle();
    const back=snap();
    return {bottomMs:arrived-start,bottomCaptures:atBottom.captures-before.captures,
      topMs:performance.now()-arrived,topPixelMs:pixelMs,topCaptures:back.captures-atBottom.captures,
      topMounts:back.mounts-atBottom.mounts,evictions:back.evictions-atBottom.evictions};
  }
  let timer,peaks;
  function sample(){
    const s=bench.stats();
    const scratch=[...stage.querySelectorAll('canvas')].filter(c=>!c.hasAttribute('aria-label')&&c.querySelector('iframe')).reduce((sum,c)=>sum+c.width*c.height*4,0);
    for(const [key,value] of Object.entries({scratch,reserved:s.reservedBytes,queue:s.pending,quality:s.qualityJobs}))peaks[key]=Math.max(peaks[key],value||0);
  }
  function beginPeaks(){peaks={scratch:0,reserved:0,queue:0,quality:0};sample();timer=setInterval(sample,100);}
  function endPeaks(){clearInterval(timer);sample();return peaks;}
  return {run,mix,snap,fitWidth,revisit,beginPeaks,endPeaks};
}
