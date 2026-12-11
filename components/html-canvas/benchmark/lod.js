// Observe native bitmap handles in both implementations, including resized copies.
const frame = () => new Promise(resolve => requestAnimationFrame(resolve));

export function installLODProbe(bench, stage, boards) {
  const allocations = new Map();
  const bitmapSources = new WeakMap();
  const displayed = new Map();
  const context = CanvasRenderingContext2D.prototype;
  const originalDraw = context.drawImage, originalClear = context.clearRect;
  context.clearRect = function(...args) {
    if (this.canvas.hasAttribute('aria-label')) displayed.clear();
    return originalClear.apply(this,args);
  };
  context.drawImage = function(bitmap,...args) {
    const result = originalDraw.call(this,bitmap,...args);
    if (this.canvas.hasAttribute('aria-label') && allocations.has(bitmap)) {
      displayed.set(bitmapSources.get(bitmap), allocations.get(bitmap));
    }
    return result;
  };
  const originalCreate = window.createImageBitmap.bind(window);
  const originalClose = ImageBitmap.prototype.close;
  window.createImageBitmap = async (source, ...args) => {
    const id = source.querySelector?.('iframe')?.getAttribute('src') || bitmapSources.get(source);
    const bitmap = await originalCreate(source, ...args);
    bitmapSources.set(bitmap, id);
    allocations.set(bitmap, { id, width: bitmap.width, height: bitmap.height });
    return bitmap;
  };
  ImageBitmap.prototype.close = function() {
    allocations.delete(this);
    return originalClose.call(this);
  };

  function panTo(x, y, currentX, currentY) {
    if (bench.panBy) return bench.panBy(x-currentX,y-currentY);
    stage.querySelector('canvas[aria-label]').dispatchEvent(new WheelEvent('wheel', {
      bubbles: true, cancelable: true, deltaX: currentX - x, deltaY: currentY - y,
    }));
  }
  let initialized = false;
  function sharp(zoom) {
    const {panX, panY} = bench.stats().view;
    const need = [0.25, 0.5, 1, 2].find(s => s >= zoom * devicePixelRatio) || 2;
    return boards.filter(b => panX + b.x * zoom < stage.clientWidth && panX + (b.x + b.width) * zoom > 0 &&
      panY + (b.y + 34) * zoom - 34 < stage.clientHeight && panY + (b.y + 34 + b.height) * zoom > 0)
      .every(b => displayed.get(b.src)?.width >= Math.round(b.width * need) && displayed.get(b.src)?.height >= Math.round(b.height * need));
  }
  async function measure(zoom) {
    const before = bench.stats();
    if (!initialized) {
      // Identical setup for both versions. This Fit bound permits 10% in Phase 02.
      stage.style.height = '115px';
      bench.load(undefined, 0.1);
      stage.style.height = '';
      await frame();
      const {panX, panY} = bench.stats().view;
      panTo(48, 48, panX, panY);
      initialized = true;
    }
    await frame();
    const from = bench.stats().view.zoom;
    bench.start();
    for (let i = 1; i <= 30; i++) {
      const prev = bench.stats().view;
      const z = i === 30 ? zoom : from + (zoom - from) * i / 30;
      bench.zoom(z);
      const factor = z / prev.zoom;
      const cx = stage.clientWidth / 2, cy = stage.clientHeight / 2;
      panTo(48, 48 + 4 * Math.sin(2 * Math.PI * i / 30), cx + (prev.panX - cx) * factor, cy + (prev.panY - cy) * factor);
      await frame();
    }
    const timing = bench.end();
    const stop = performance.now();
    const during = bench.stats();
    let recoveryMs = sharp(zoom) ? 0 : null;
    let running = true;
    async function monitor() {
      while (running && recoveryMs === null) {
        await frame();
        if (sharp(zoom)) recoveryMs = performance.now() - stop;
      }
    }
    const monitorDone = monitor();
    try { await bench.settle(); } finally { running = false; await monitorDone; }
    const after = bench.stats();
    const sizes = {}, resolutions = {};
    let pixels = 0;
    for (const {width, height} of allocations.values()) {
      const key = `${width}x${height}`;
      sizes[key] = (sizes[key] || 0) + 1;
      const scale = width / boards[0].width;
      resolutions[scale] = (resolutions[scale] || 0) + 1;
      pixels += width * height;
    }
    const delta = key => (after[key] || 0) - (before[key] || 0);
    const hits = delta('hits'), misses = delta('misses');
    return { zoom: after.view.zoom, ...timing, recoveryMs, pixels, sizes, resolutions, bytes: after.bytes,
      peakAccountedBytes: after.peakAccountedBytes ?? null, active: after.activeIframes, peakIframes: after.peakIframes,
      hits, misses, hitRate: hits + misses ? hits / (hits + misses) : null, captures: delta('captures'),
      captureMs: delta('captureMs'), prepareMs: delta('prepareMs'), upgrades: delta('upgrades'), downgrades: delta('downgrades'),
      upgradesDuringGesture: (during.upgrades || 0) - (before.upgrades || 0), fallbacks: after.fallbacks };
  }
  async function destroy() {
    bench.destroy();
    await frame(); await frame();
    const stats = bench.stats();
    context.drawImage = originalDraw;
    context.clearRect = originalClear;
    window.createImageBitmap = originalCreate;
    ImageBitmap.prototype.close = originalClose;
    return { pixels: [...allocations.values()].reduce((n,b) => n + b.width*b.height,0), active: stats.activeIframes, reserved: stats.reservedBytes || 0 };
  }
  return { measure, destroy };
}
