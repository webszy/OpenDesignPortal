import { BitmapCache, cacheKey, captureBitmap, supportsBitmapCache } from './cache-manager.js';

import { planVisible, rasterSize, resolutionLevels } from './resolution-manager.js';

// A source exists only while loading/capturing or while displaying a live board.
// Each mount has its own abort signal, including when the same ID is remounted.
export function createViewportContent(canvas, options, { frameStatus, status, schedule }) {
  const cache = new BitmapCache(options.cacheBytes);
  const requested = options.mode === 'cached';
  const supported = requested && supportsBitmapCache(canvas);
  const limit = Number.isFinite(options.concurrency) ? Math.max(1, Math.floor(options.concurrency)) : 2;
  const liveLimit = Number.isFinite(options.maxLiveIframes) ? Math.max(1, Math.floor(options.maxLiveIframes)) : 4;
  let admittedLive = new Set();
  const mounted = new Map();
  const drawables = new WeakMap();
  const capturing = new Set();
  const adaptive = options.adaptiveResolution !== false;
  const levels = resolutionLevels(options.resolutionLevels, options.maxResolutionScale);
  const delay = Number.isFinite(options.resolutionUpgradeDelay) ? Math.max(0, options.resolutionUpgradeDelay) : 250;
  const entryFor = node => cache.entries.get(node.key);
  let targets = new Map(), previousBand, previousFocus, nearSet = new Set();
  let interacting = false, idleTimer = 0;
  const counters = { mounts: 0, peakIframes: 0, hits: 0, misses: 0, captures: 0, captureMs: 0, prepareMs: 0, drawImage: 0, drawElementImage: 0, fallbacks: 0, upgrades: 0, downgrades: 0 };
  let visible = new Set();
  let dpr = 1;
  let alive = true;

  function release(job) {
    cache.release(job.reservation || 0);
    job.reservation = 0;
  }

  function interact() {
    if (!supported || !adaptive || !alive) return;
    interacting = true;
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => { interacting = false; schedule(); }, delay);
  }

  function unmount(node) {
    const job = mounted.get(node);
    if (!job) return;
    mounted.delete(node);
    if (job.frame) drawables.delete(job.frame);
    job.abort.abort();
    clearTimeout(job.timer);
    cancelAnimationFrame(job.raf);
    if (!job.capturing) release(job);
    job.frame?.remove();
    job.stage?.remove();
    if (job.stage) job.stage.width = job.stage.height = 1;
  }

  function invalidate(node) {
    unmount(node);
    cache.delete(node.key);
    node.key = null;
    node.fallback = false;
    node.budgetLimited = false;
    node.failedScale = null;
    previousBand = undefined;
    node.status = node.board.status;
  }

  function fail(node) {
    if (entryFor(node)) return rejectQuality(node);
    unmount(node);
    status(node, 'error');
    schedule();
  }

  function fallback(node) {
    unmount(node);
    node.fallback = true;
    counters.fallbacks++;
    schedule();
  }

  function rejectQuality(node) {
    node.failedScale = mounted.get(node)?.size?.scale;
    unmount(node);
    schedule();
  }

  async function finishBitmap(node, job, create) {
    job.capturing = true;
    capturing.add(job);
    const start = performance.now();
    try {
      const bitmap = await create();
      if (job.abort.signal.aborted) { bitmap.close(); return; }
      const { width, height, scale } = job.size;
      if (bitmap.width !== width || bitmap.height !== height) {
        bitmap.close();
        throw Error('Unexpected raster dimensions');
      }
      const previous = entryFor(node);
      const key = cacheKey({...node.board,src:node.board.url}, document.baseURI, job.dpr, width, height, scale);
      // Admission reserved the entire destination. Swap synchronously between paints.
      release(job);
      cache.delete(node.key);
      cache.put(key, bitmap, () => 2, { node, artboardId: node.board.id, sourceVersion: node.board.version, sourceDpr: job.dpr, resolutionScale: scale });
      node.key = key;
      node.failedScale = null;
      if (previous && scale !== previous.resolutionScale) counters[scale > previous.resolutionScale ? 'upgrades' : 'downgrades']++;
      if (job.stage) {
        counters.captureMs += performance.now() - start;
        counters.prepareMs += performance.now() - job.started;
        counters.captures++;
      }
      unmount(node);
      if (node.status !== 'ready') status(node, 'ready');
    } catch {
      if (!job.abort.signal.aborted) {
        if (entryFor(node)) rejectQuality(node);
        else fallback(node);
      }
    } finally {
      release(job);
      capturing.delete(job);
      if (alive) schedule();
    }
  }

  function mount(node, size, rank, reservation) {
    const board = node.board;
    const frame = document.createElement('iframe');
    frame.title = board.name;
    frame.setAttribute('drawable', '');
    frame.style.cssText = `position:absolute;left:0;top:0;margin:0;border:0;box-sizing:border-box;background:white;width:${board.width}px;height:${board.height}px`;
    const job = { frame, size, rank, reservation, dpr, abort: new AbortController(), ready: false, started: performance.now() };
    const { signal } = job.abort;
    mounted.set(node, job);
    drawables.set(frame, node);
    counters.mounts++;
    counters.peakIframes = Math.max(counters.peakIframes, [...mounted.values()].filter(job => job.frame).length);
    if (size) {
      const stage = document.createElement('canvas');
      job.stage = stage;
      stage.setAttribute('layoutsubtree', '');
      stage.setAttribute('content', 'drawable');
      stage.setAttribute('aria-hidden', 'true');
      stage.inert = true;
      stage.style.cssText = `position:absolute;left:0;top:0;opacity:0;pointer-events:none;width:${board.width}px;height:${board.height}px`;
      stage.width = size.width;
      stage.height = size.height;
      stage.getContext('2d');
      canvas.before(stage);
      stage.addEventListener('paint', event => {
        // Before settlement, changes are included in the first requested paint.
        // Thereafter a static snapshot is immutable, even for animated documents.
        const dirty = !event.changedElements || event.changedElements.some(el => drawables.get(el) === node);
        if (job.ready && !job.capturing && !job.queued && (dirty || job.requested)) {
          job.queued = true;
          job.raf = requestAnimationFrame(() => finishBitmap(node, job, () => {
            return captureBitmap(job.stage, job.frame, () => counters.drawElementImage++);
          }));
        }
      }, { signal });
    }
    job.timer = setTimeout(() => fail(node), 20000);
    frame.addEventListener('load', async () => {
      const result = await frameStatus(frame, signal);
      if (signal.aborted || result === 'loading') return;
      if (result === 'error') return fail(node);
      if (job.stage) {
        // Wait for same-origin document fonts and a layout opportunity before sampling.
        await frame.contentDocument?.fonts?.ready;
        if (signal.aborted) return;
        job.raf = requestAnimationFrame(() => {
          job.ready = job.requested = true;
          job.stage.requestPaint();
        });
      } else {
        clearTimeout(job.timer);
        job.ready = true;
        status(node, 'ready');
        canvas.requestPaint();
        schedule();
      }
    }, { signal });
    frame.addEventListener('error', () => fail(node), { signal });
    frame.src = board.src;
    (job.stage || canvas).append(frame);
  }

  function downsample(node, size) {
    const entry = entryFor(node);
    if (!entry || mounted.has(node) || !cache.reserve(size.bytes)) return false;
    const job = { size, dpr: entry.sourceDpr, rank: 4, reservation: size.bytes, abort: new AbortController() };
    mounted.set(node, job);
    finishBitmap(node, job, () => createImageBitmap(entry.bitmap, {
      resizeWidth: size.width, resizeHeight: size.height, resizeQuality: 'high',
    }));
    return true;
  }

  // Map order is LRU. Shrink cold entries before near entries, then evict.
  function makeRoom(required) {
    const cold = [], nearby = [], onScreen = [];
    for (const [key, entry] of cache.entries) {
      if (mounted.has(entry.node)) continue;
      if (visible.has(entry.node)) onScreen.push(entry);
      else (nearSet.has(entry.node) ? nearby : cold).push([key, entry]);
    }
    for (const region of [cold, nearby]) {
      for (const [, entry] of region) {
        if (entry.resolutionScale <= levels[0] || entry.node.failedScale === levels[0]) continue;
        if (downsample(entry.node, rasterSize(entry.node.board, levels[0]))) return false;
      }
    }
    for (const region of [cold, nearby]) {
      for (const [key] of region) {
        cache.delete(key);
        cache.evictions++;
        if (cache.budget - cache.bytes - cache.reserved >= required) return true;
      }
    }
    for (const entry of onScreen) {
      const target = targets.get(entry.node);
      if (target && target.scale < entry.resolutionScale && entry.node.failedScale !== target.scale && downsample(entry.node, target)) break;
    }
    return false;
  }

  function update(nextVisible, near, ratio, zoom, focus) {
    if (ratio !== dpr) {
      // A resolution media query or image-set can change the HTML at equal raster size.
      for (const [node, job] of mounted) if (job.size) unmount(node);
      for (const [key, entry] of cache.entries) {
        entry.node.failedScale = null;
        if (!nextVisible.has(entry.node)) cache.delete(key);
      }
      previousBand = undefined;
      dpr = ratio;
    }
    const demand = adaptive ? zoom * dpr : dpr;
    const bandIndex = levels.findIndex(scale => demand <= scale);
    const band = bandIndex * 2 + Number(demand > levels[bandIndex] * 0.9);
    const rangeChanged = visible !== nextVisible && (visible.size !== nextVisible.size || [...nextVisible].some(node => !visible.has(node)));
    if (visible !== nextVisible) nearSet = new Set(near);
    if (rangeChanged) {
      for (const node of nextVisible) {
        if (supported && !visible.has(node) && !node.fallback && node.status !== 'error') counters[entryFor(node) ? 'hits' : 'misses']++;
      }
    }
    if (supported && (rangeChanged || previousBand !== band || previousFocus !== focus)) {
      targets = planVisible(nextVisible, focus, levels, demand, cache.budget, entryFor);
      previousBand = band;
      previousFocus = focus;
    }
    visible = nextVisible;
    const liveNodes = [...visible].filter(node => (!supported || node.fallback) && node.status !== 'error');
    const focusIndex = liveNodes.findIndex(node => node.board.id === focus);
    if (focusIndex > 0) liveNodes.unshift(...liveNodes.splice(focusIndex,1));
    // A failed snapshot may need a persistent live slot. Leave capacity for
    // the visible bitmap queue while it still has missing or upgrading boards.
    const needsCapture = supported && liveNodes.length > 0 && [...visible].some(node => {
      if (node.fallback || node.status === 'error') return false;
      const entry = entryFor(node), target = targets.get(node);
      return !entry || (target && !interacting && target.scale !== node.failedScale &&
        (entry.sourceDpr !== dpr || entry.resolutionScale !== target.scale));
    });
    const liveSlots = requested ? Math.min(liveLimit, limit-Number(needsCapture)) : liveLimit;
    admittedLive = new Set(liveNodes.slice(0,liveSlots));
    for (const [node, job] of mounted) {
      const inRange = visible.has(node) || (job.size && nearSet.has(node));
      // P4 outside the overscan is bitmap-only pressure relief, with no HTML to unmount.
      if (!job.frame && !inRange) continue;
      if (!inRange || (!job.size && !admittedLive.has(node))) {
        unmount(node);
      } else if (job.frame && job.size && !visible.has(node)) {
        job.rank = 3; // Keep an in-flight snapshot across a row boundary.
      } else if (job.frame && visible.has(node) && job.rank === 3) {
        job.rank = 0; // Finish a near snapshot first, then upgrade it if needed.
      } else if (job.rank > 0 && visible.has(node) && (job.size?.scale !== targets.get(node)?.scale || interacting)) {
        unmount(node);
      }
    }
    const queue = [[], [], [], [], []];
    for (const node of visible) {
      if (mounted.has(node) || (node.status === 'error' && !(node.budgetLimited && targets.has(node)))) continue;
      if ((!supported || node.fallback) && !admittedLive.has(node)) continue;
      const entry = entryFor(node);
      const size = supported && !node.fallback ? targets.get(node) : null;
      if (!entry) queue[0].push({ node, size });
      else if (size && !interacting && (size.scale !== entry.resolutionScale || entry.sourceDpr !== dpr) && size.scale !== node.failedScale) {
        const rank = size.scale < entry.resolutionScale && entry.sourceDpr === dpr ? 4 : node.board.id === focus ? 1 : 2;
        queue[rank].push({ node, size });
      }
    }
    if (supported && !interacting && adaptive) {
      for (const node of near) {
        if (node.status !== 'error' && !node.fallback && !entryFor(node) && !mounted.has(node)) {
          queue[3].push({ node, size: rasterSize(node.board, levels[0]) });
        }
      }
    }
    let busy = capturing.size;
    for (const job of mounted.values()) if (!job.capturing && (job.stage || !job.ready)) busy++;
    for (const [rank, tasks] of queue.entries()) {
      for (const { node, size } of tasks) {
        if (requested && mounted.size >= limit && busy < limit) continue;
        if (busy >= limit) {
          // An overscan load must not hold up a newly visible miss.
          const victim = [...mounted].find(([, job]) => job.rank > rank && job.frame && !job.capturing);
          if (!victim) return;
          unmount(victim[0]);
          busy--;
        }
        if (rank === 4) {
          if (downsample(node, size)) busy++;
          continue;
        }
        const reservation = size ? 2 * size.bytes : 0;
        if (!cache.reserve(reservation)) {
          if (rank >= 3) continue;
          if (!makeRoom(reservation) || !cache.reserve(reservation)) return;
        }
        // Even a 1x1 image needs scratch space. Bound iframe count on an
        // impossible budget and retry when the visible working set shrinks.
        if (!size && supported && !node.fallback) {
          if (!node.budgetLimited) { node.budgetLimited = true; status(node, 'error'); }
          continue;
        }
        if (node.budgetLimited) {
          node.budgetLimited = false;
          node.status = node.board.status;
        }
        mount(node, size, rank, reservation);
        busy++;
      }
    }
  }

  function draw(context, node, rect) {
    const bitmap = cache.get(node.key);
    if (bitmap) {
      context.drawImage(bitmap, rect.x * dpr, rect.y * dpr, rect.width * dpr, rect.height * dpr);
      counters.drawImage++;
      return true;
    }
    if (node.status === 'error') {
      context.save();
      context.scale(dpr, dpr);
      context.fillStyle = 'white';
      context.fillRect(rect.x, rect.y, rect.width, rect.height);
      context.fillStyle = '#71717a';
      context.textAlign = 'center';
      context.font = '14px system-ui';
      context.fillText(node.budgetLimited ? '缓存预算不足' : '无法加载', rect.x + rect.width / 2, rect.y + rect.height / 2);
      context.restore();
      return true;
    }
    const job = mounted.get(node);
    if (!job?.ready || job.stage) {
      context.save();
      context.scale(dpr,dpr);
      context.fillStyle = '#fff';
      context.fillRect(rect.x,rect.y,rect.width,rect.height);
      context.fillStyle = '#e4e4e7';
      const inset = Math.min(16,rect.width/8);
      context.fillRect(rect.x+inset,rect.y+inset,rect.width*.56,8);
      context.fillRect(rect.x+inset,rect.y+inset+16,rect.width*.32,8);
      if (state(node) === 'deferred') {
        context.fillStyle = '#71717a';
        context.font = '14px system-ui';
        context.fillText('Zoom in for live preview',rect.x+inset,rect.y+inset+58);
      }
      context.restore();
      return false;
    }
    try {
      counters.drawElementImage++;
      const matrix = context.drawElementImage(job.frame, rect.x * dpr, rect.y * dpr, rect.width * dpr, rect.height * dpr);
      if (typeof DOMMatrix !== 'undefined' && matrix instanceof DOMMatrix) {
        job.frame.style.transformOrigin = '0 0';
        job.frame.style.transform = matrix.toString();
      }
      return true;
    } catch { return false; }
  }

  function state(node) {
    if (node.status === 'error') return 'error';
    if (entryFor(node)) return 'cached';
    const job = mounted.get(node);
    if (job) return job.ready && !job.size ? 'ready' : 'loading';
    if (visible.has(node) && (!supported || node.fallback) && !admittedLive.has(node)) return 'deferred';
    if (visible.has(node) || (supported && adaptive && nearSet.has(node))) return 'queued';
    return 'unmounted';
  }

  return {
    update, draw, invalidate, interact, state,
    liveChanged(event) {
      if (event.changedElements) return event.changedElements.some(element => drawables.has(element));
      return Array.from(mounted.values()).some(job => job.frame && !job.stage);
    },
    park(context) {
      for (const job of mounted.values()) {
        if (job.stage || !job.frame || !job.ready) continue;
        try { context.drawElementImage(job.frame, -100000, -100000); } catch { /* source is between paints */ }
      }
    },
    stats() {
      let queued = 0;
      let live = 0;
      for (const node of visible) {
        const job = mounted.get(node);
        if (node.fallback) live++;
        if (state(node) !== 'deferred' && node.status !== 'error' && !cache.entries.has(node.key) && !(job?.ready && !job.stage)) queued++;
      }
      const mode = !supported || (live && live === visible.size) ? 'live' : live ? 'mixed' : 'cached';
      return {
        ...counters, mode, activeIframes: [...mounted.values()].filter(job => job.frame).length, entries: cache.entries.size,
        resolutions: [...cache.entries.values()].reduce((counts, entry) => {
          counts[entry.resolutionScale] = (counts[entry.resolutionScale] || 0) + 1;
          return counts;
        }, {}),
        pixels: cache.bytes / 4, reservedBytes: cache.reserved, peakAccountedBytes: cache.peakBytes,
        interacting, qualityJobs: [...mounted.values()].filter(job => job.size).length,
        bytes: cache.bytes, budget: cache.budget, evictions: cache.evictions,
        pending: queued + [...capturing].filter(job => job.abort.signal.aborted).length,
      };
    },
    destroy() {
      alive = false;
      clearTimeout(idleTimer);
      interacting = false;
      for (const node of mounted.keys()) unmount(node);
      cache.clear();
      visible.clear();
      nearSet.clear();
      targets.clear();
      admittedLive.clear();
    },
  };
}
