// Observe native calls, actual source sizes and rendered destinations. No per-frame logging.
export function observe(stage, bench, boards) {
  const counts = {paint:0, captureElementImage:0, longTasks:0};
  const drawn = new Map();
  const proto = CanvasRenderingContext2D.prototype;
  const draw = proto.drawImage, clear = proto.clearRect;
  proto.clearRect = function(...args) {
    if (this.canvas.hasAttribute('aria-label')) drawn.clear();
    return clear.apply(this,args);
  };
  proto.drawImage = function(bitmap,x,y,...rest) {
    const result = draw.call(this,bitmap,x,y,...rest);
    if (this.canvas.hasAttribute('aria-label')) drawn.set(`${x},${y}`,bitmap.width);
    return result;
  };
  const cap = HTMLCanvasElement.prototype.captureElementImage;
  if (cap) HTMLCanvasElement.prototype.captureElementImage = function(...args) {
    counts.captureElementImage++;
    return cap.apply(this,args);
  };
  stage.addEventListener('paint',()=>counts.paint++,true);
  const long = new PerformanceObserver(list => counts.longTasks += list.getEntries().length);
  long.observe({type:'longtask'});
  let peak = 0;
  const active = () => stage.querySelectorAll('iframe').length;
  new MutationObserver(() => {peak=Math.max(peak,active());}).observe(stage,{subtree:true,childList:true});
  const snap = () => ({...bench.stats(),...counts,peak});
  async function ready() {
    const deadline = performance.now()+25000;
    while (!bench.stats().ready) {
      if (bench.stats().error || performance.now()>deadline) throw Error('Ready failed: '+bench.stats().error);
      await new Promise(requestAnimationFrame);
    }
  }
  function pixel() {
    return [...stage.querySelector('canvas[aria-label]').getContext('2d').getImageData(55*devicePixelRatio,85*devicePixelRatio,1,1).data];
  }
  function sharp() {
    const {zoom,panX,panY} = bench.stats().view;
    const target = [0.25,0.5,1,2].find(s=>s>=zoom*devicePixelRatio) || 2;
    const visible = boards.filter(b=>panX+b.x*zoom<stage.clientWidth && panX+(b.x+b.width)*zoom>0 && panY+(b.y+34)*zoom-34<stage.clientHeight && panY+(b.y+34+b.height)*zoom>0);
    return visible.length>0 && visible.every(b=>drawn.get(`${b.x*devicePixelRatio},${(b.y+34)*devicePixelRatio}`)>=Math.round(b.width*target));
  }
  async function zoomGesture() {
    for(let i=1;i<=30;i++) {bench.zoom(1+i/60);await new Promise(requestAnimationFrame);}
    const timing=bench.end();
    const stop=performance.now();
    let recovered=sharp()?0:null, running=true;
    const watch=(async()=>{while(running && recovered===null){await new Promise(requestAnimationFrame);if(sharp()) recovered=performance.now()-stop;}})();
    try {await bench.settle();} finally {running=false;await watch;}
    return {...timing,recoveryMs:recovered};
  }
  return {snap,ready,pixel,sharp,zoomGesture,begin(sample=true){peak=active();if(sample) bench.start();return snap();}};
}
