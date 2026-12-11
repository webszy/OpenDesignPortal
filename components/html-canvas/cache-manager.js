export const DEFAULT_CACHE_BYTES = 64 * 1024 * 1024;

export function cacheKey(board, base, dpr, width, height, resolutionScale) {
  return JSON.stringify([board.id, new URL(board.src, base).href, board.version, board.width, board.height, dpr, width, height, resolutionScale]);
}

// The caller owns a bitmap until put() succeeds. Map insertion order tracks LRU.
export class BitmapCache {
  entries = new Map();
  bytes = 0;
  evictions = 0;
  reserved = 0;
  peakBytes = 0;

  reserve(bytes) {
    if (this.bytes + this.reserved + bytes > this.budget) return false;
    this.reserved += bytes;
    this.peakBytes = Math.max(this.peakBytes, this.bytes + this.reserved);
    return true;
  }

  release(bytes) {
    this.reserved -= bytes;
  }

  constructor(budget = DEFAULT_CACHE_BYTES) {
    this.budget = Number.isFinite(budget) && budget >= 0 ? Math.floor(budget) : DEFAULT_CACHE_BYTES;
  }

  get(key) {
    const entry = this.entries.get(key);
    if (entry) {
      this.entries.delete(key);
      entry.lastUsed = performance.now();
      this.entries.set(key, entry);
    }
    return entry?.bitmap;
  }

  put(key, bitmap, priority, metadata = {}) {
    const bytes = bitmap.width * bitmap.height * 4;
    if (!bytes || bytes > this.budget) return false;
    let required = this.bytes + this.reserved - (this.entries.get(key)?.bytes || 0) + bytes - this.budget;
    const victims = [];
    for (const level of [0, 1]) {
      if (required <= 0) break;
      for (const [candidate, entry] of this.entries) {
        if (candidate === key || priority(candidate) !== level) continue;
        victims.push(candidate);
        required -= entry.bytes;
        if (required <= 0) break;
      }
    }
    if (required > 0) return false;
    for (const victim of victims) this.delete(victim);
    this.evictions += victims.length;
    this.delete(key);
    this.entries.set(key, { ...metadata, bitmap, bytes, estimatedBytes: bytes, width: bitmap.width, height: bitmap.height, lastUsed: performance.now() });
    this.bytes += bytes;
    this.peakBytes = Math.max(this.peakBytes, this.bytes + this.reserved);
    return true;
  }

  delete(key) {
    const entry = this.entries.get(key);
    if (!entry) return;
    this.entries.delete(key);
    this.bytes -= entry.bytes;
    entry.bitmap.close();
  }

  clear() {
    for (const key of this.entries.keys()) this.delete(key);
  }
}

export function supportsBitmapCache(canvas) {
  return typeof canvas.captureElementImage === 'function' && typeof globalThis.createImageBitmap === 'function';
}

// ElementImage is bound to its source canvas. Rasterize there before detaching
// the iframe. The staging canvas has the entire board's backing-store size.
export function captureBitmap(canvas, drawable, onDraw) {
  const image = canvas.captureElementImage(drawable);
  try {
    const context = canvas.getContext('2d');
    context.clearRect(0, 0, canvas.width, canvas.height);
    onDraw?.();
    context.drawElementImage(image, 0, 0, canvas.width, canvas.height);
    return createImageBitmap(canvas);
  } finally {
    image.close?.();
  }
}
