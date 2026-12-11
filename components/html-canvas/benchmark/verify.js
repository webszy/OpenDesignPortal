import { createHtmlCanvas } from './current/index.js';

const frame = () => new Promise(resolve => requestAnimationFrame(resolve));

async function waitFor(check, message) {
  const deadline = performance.now() + 5000;
  while (!check()) {
    if (performance.now() > deadline) throw Error(message);
    await frame();
  }
}

export async function verifySnapshots() {
  const host = document.createElement('div');
  host.style.cssText = 'position:relative;width:160px;height:100px;overflow:hidden';
  document.body.prepend(host);
  const data = [{ id: '1', src: 'fixtures/board-1.html', width: 320, height: 500 }];
  const capture = HTMLCanvasElement.prototype.captureElementImage;
  const originalBitmap = window.createImageBitmap;
  let viewer;
  let finishBitmap;
  try {
    viewer = createHtmlCanvas(host, data, { mode: 'cached' });
    if (!viewer || !capture || !originalBitmap) throw Error('This browser lacks the native cache APIs');
    viewer.resetView();
    await waitFor(() => viewer.getStats().captures === 1, 'Initial capture timed out');
    host.style.width = '760px';
    host.style.height = '660px';
    function pixel(x, y) {
      const context = viewer.canvas.getContext('2d');
      return [...context.getImageData(x * devicePixelRatio, y * devicePixelRatio, 1, 1).data].join(',');
    }
    await waitFor(() => pixel(55, 85) === '35,73,99,255' && pixel(55, 576) === '120,76,179,255', 'Missing header or clipped footer after resizing');
    if (host.querySelector('iframe')) throw Error('Cached frame still mounted');
    viewer.refreshArtboard('1');
    await waitFor(() => viewer.getStats().captures === 2, 'Explicit refresh timed out');
    viewer.destroy();

    // Hold a real bitmap across destruction. The stale completion must close it.
    let late;
    window.createImageBitmap = async (...args) => {
      late = await originalBitmap(...args);
      return new Promise(resolve => { finishBitmap = () => resolve(late); });
    };
    viewer = createHtmlCanvas(host, data, { mode: 'cached' });
    await waitFor(() => finishBitmap, 'Bitmap job did not start');
    viewer.destroy();
    finishBitmap();
    await waitFor(() => late.width === 0 && viewer.getStats().pending === 0, 'Cancelled bitmap still retained');
    window.createImageBitmap = originalBitmap;

    HTMLCanvasElement.prototype.captureElementImage = () => { throw Error('Test capture rejection'); };
    viewer = createHtmlCanvas(host, data, { mode: 'cached' });
    viewer.resetView();
    await waitFor(() => viewer.getStats().fallbacks === 1 && viewer.getStats().drawElementImage > 0, 'Live fallback did not paint');
    const metrics = viewer.getStats();
    if (metrics.mode !== 'live' || metrics.captures || metrics.activeIframes !== 1) throw Error('Incorrect fallback counters');
    host.querySelector('iframe').contentDocument.querySelector('header').style.background = 'lime';
    await waitFor(() => pixel(55, 85) === '0,255,0,255', 'Live content change did not paint');
    return `Passed at DPR ${devicePixelRatio}: full bitmap after detaching, refresh, late cancellation and live fallback.`;
  } finally {
    viewer?.destroy();
    finishBitmap?.();
    window.createImageBitmap = originalBitmap;
    if (capture) HTMLCanvasElement.prototype.captureElementImage = capture;
    host.remove();
  }
}

export async function verifyLOD() {
  const host = document.createElement('div');
  host.style.cssText = 'position:relative;width:210px;height:115px;overflow:hidden';
  document.body.prepend(host);
  const board = {id: 'quality', src: 'quality.html', width: 390, height: 844};
  const original = window.createImageBitmap.bind(window);
  const samples = [];
  let viewer, release, hold = false, late;
  const require = (condition, label) => { if (!condition) throw Error(label); };
  window.createImageBitmap = async (source, ...options) => {
    const bitmap = await original(source, ...options);
    if (source instanceof HTMLCanvasElement) {
      const frame = source.querySelector('iframe');
      require(frame.contentWindow.innerWidth === 390 && frame.contentWindow.innerHeight === 844, 'Responsive viewport changed');
    }
    const copy = new OffscreenCanvas(bitmap.width, bitmap.height);
    copy.getContext('2d').drawImage(bitmap, 0, 0);
    samples.push(copy);
    if (hold) {
      hold = false;
      late = bitmap;
      await new Promise(resolve => { release = resolve; });
    }
    return bitmap;
  };
  try {
    viewer = createHtmlCanvas(host, [board], {mode:'cached'});
    viewer.resetView(); viewer.setZoom(0.1);
    const stats = () => viewer.getStats();
    await waitFor(() => stats().resolutions[0.25] === 1, 'Missing overview');
    // Keep the same board under the pointer as the viewport zooms in.
    const zoomAtBoard = z => {
      const previous = viewer.getZoom();
      viewer.setZoom(z);
      viewer.panBy((z/previous-1)*(host.clientWidth/2-48),(z/previous-1)*(host.clientHeight/2-48));
    };
    // Anchor at (48,48) after the centered initial zoom.
    viewer.panBy((viewer.getZoom()-1)*(host.clientWidth/2-48),(viewer.getZoom()-1)*(host.clientHeight/2-48));
    host.style.height = '210px';
    await frame(); await frame();
    const sizes = [[samples[0].width,samples[0].height]];
    for (const scale of [0.5, 1, 2]) {
      zoomAtBoard(scale / devicePixelRatio);
      await waitFor(() => stats().resolutions[scale] === 1, `Missing ${scale}x`);
      sizes.push([samples.at(-1).width, samples.at(-1).height]);
      require(stats().activeIframes === 0 && stats().entries === 1, 'Incomplete replacement');
    }
    require(JSON.stringify(sizes) === '[[98,211],[195,422],[390,844],[780,1688]]', 'Wrong native bitmap sizes');
    const high = samples.at(-1), low = samples[0];
    const reference = new OffscreenCanvas(high.width, high.height);
    reference.getContext('2d').drawImage(low,0,0,high.width,high.height);
    function edges(canvas, y, h) {
      const rgba = canvas.getContext('2d').getImageData(4,y*2,148,h*2).data;
      let sum = 0;
      for (let i=4;i<rgba.length;i+=4) if (i%592) sum += Math.abs(rgba[i]-rgba[i-4]);
      return Math.round(sum / (rgba.length/4) * 10) / 10;
    }
    const detail = {};
    for (const [kind,y,h] of [['text',6,30],['svg',41,26],['raster',71,26]]) {
      detail[kind] = [edges(reference,y,h),edges(high,y,h)];
      require(detail[kind][1] > detail[kind][0] + 2, 'High resolution detail missing: '+kind);
    }
    const rgb = (x,y) => [...high.getContext('2d').getImageData(x*2,y*2,1,1).data];
    require(rgb(30,165)[0] > rgb(30,165)[2] && rgb(185,165)[2] > rgb(185,165)[0], 'Gradient endpoints missing');
    require(rgb(20,140)[1] > 240 && rgb(100,208)[1] < 230, 'Rounded corner or shadow missing');
    require(rgb(5,839).join(',') === '24,128,68,255', 'Responsive footer clipped or wrong layout');
    const beforeDowngrade = stats().mounts;
    zoomAtBoard(0.2/devicePixelRatio);
    await waitFor(() => stats().downgrades === 1, 'Idle downsample missing');
    const mounts = stats().mounts;
    require(mounts === beforeDowngrade, 'Downsample reloaded HTML');
    for (let i=0;i<24;i++) { zoomAtBoard((i%2 ? 0.26 : 0.24)/devicePixelRatio); await frame(); }
    require(stats().mounts === mounts, 'Content remounted during continuous zoom');
    await waitFor(() => stats().resolutions[0.5] === 1, 'Final zoom did not settle');
    for (const z of [0.24,0.26,0.24]) {
      zoomAtBoard(z/devicePixelRatio);
      await new Promise(resolve => setTimeout(resolve,330));
      require(stats().mounts === mounts+1 && stats().downgrades === 1, 'Threshold churn');
    }
    hold = true;
    zoomAtBoard(2/devicePixelRatio);
    await waitFor(() => release, 'Upgrade never started');
    require(stats().resolutions[0.5] === 1 && stats().drawImage > 0, 'Prior image lost during upgrade');
    // Sample the visible header on the main canvas while the new bitmap is withheld.
    const pixel = viewer.canvas.getContext('2d').getImageData(55*devicePixelRatio,(48+34*viewer.getZoom()+2)*devicePixelRatio,1,1).data;
    require(pixel[3] === 255, 'Blank composition while upgrading');
    viewer.setArtboards([{...board,version:'2'}]);
    release();
    await waitFor(() => late.width === 0, 'Cancelled version retained a bitmap');
    await waitFor(() => stats().resolutions[2] === 1, 'Replacement version failed').catch(error => { throw Error(error.message + ' ' + JSON.stringify(stats())); });
    const peakAccountedBytes = stats().peakAccountedBytes;
    viewer.destroy();
    require(!stats().entries && !stats().reservedBytes && !host.querySelector('iframe'), 'Destroy leaked resources');
    return {dpr:devicePixelRatio, sizes, detail, peakAccountedBytes, mountsDuringOscillation:0};
  } finally { release?.(); viewer?.destroy(); host.remove(); window.createImageBitmap = original; }
}

export async function verifyBudget() {
  const budget = 4 * 1048576;
  const boards = Array.from({length:100}, (_,i)=>({id:String(i),src:`fixtures/board-${i}.html`,width:260,height:340}));
  const host = document.createElement('div');
  host.style.cssText = 'position:relative;width:1200px;height:465px;overflow:hidden';
  document.body.prepend(host);
  const viewer = createHtmlCanvas(host, boards, {mode:'cached', cacheBytes:budget});
  const stats = viewer.getStats;
  async function settle() {
    await frame(); await frame();
    let stable = 0;
    await waitFor(() => {
      const current = stats();
      stable = current.pending || current.qualityJobs || current.interacting ? 0 : stable + 1;
      return stable >= 3;
    }, 'Pressure queue stalled').catch(error=>{throw Error(error.message + ' '+JSON.stringify(stats()));});
    await frame();
  }
  try {
    viewer.fitAll();
    await settle();
    const fit = stats();
    if (fit.entries !== 100 || fit.captures !== 100) throw Error('Incomplete Fit All');
    viewer.resetView();
    await settle();
    for (let row=0;row<25;row++) {
      host.querySelector('.html-canvas-scrollport').scrollBy(0,438);
      if (row%4 === 3) await settle();
      else await frame();
    }
    viewer.resetView();
    await settle();
    const s = stats();
    if (s.peakAccountedBytes > budget || s.fallbacks || s.peakIframes > 2 || !s.downgrades || s.activeIframes) throw Error('Pressure accounting failed: '+JSON.stringify(s));
    viewer.destroy();
    if (stats().reservedBytes || stats().entries || host.querySelector('iframe')) throw Error('Pressure cleanup failed');
    return {dpr:devicePixelRatio,fitPixels:fit.pixels,peakAccountedBytes:s.peakAccountedBytes,peakIframes:s.peakIframes,upgrades:s.upgrades,downgrades:s.downgrades,evictions:s.evictions};
  } finally { viewer.destroy(); host.remove(); }
}
