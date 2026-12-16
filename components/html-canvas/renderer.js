import { createViewportContent } from "./viewport-content.js";

import { createScrollViewport, indexRows, viewportRange } from "./virtualizer.js";

export const ARTBOARD_GAP = 64;
export const ARTBOARD_TITLE_HEIGHT = 28;
export const ARTBOARD_TITLE_GAP = 6;
export const ARTBOARD_LABEL_HEIGHT = ARTBOARD_TITLE_HEIGHT + ARTBOARD_TITLE_GAP;
export const ARTBOARD_DESCRIPTION_LIMIT = 240;
export const ARTBOARD_DESCRIPTION_GAP = 8;
export const ARTBOARD_DESCRIPTION_LINE = 18;
export const ARTBOARD_DESCRIPTION_LINES = 2;
export const ARTBOARD_DESCRIPTION_HEIGHT = ARTBOARD_DESCRIPTION_LINE * ARTBOARD_DESCRIPTION_LINES;
export const ARTBOARD_DESCRIPTION_BLOCK = ARTBOARD_DESCRIPTION_GAP + ARTBOARD_DESCRIPTION_HEIGHT;
export const ARTBOARD_ROW_WIDTH = 2400;
export const VIEW_PADDING = 48;
export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 3;
const LOAD_TIMEOUT_MS = 20000;

export function supportsHtmlInCanvas() {
  if (typeof document === "undefined" || typeof HTMLCanvasElement === "undefined") return false;
  if (typeof HTMLCanvasElement.prototype.requestPaint !== "function") return false;
  const prototype = typeof CanvasRenderingContext2D !== "undefined" ? CanvasRenderingContext2D.prototype : null;
  if (prototype && typeof prototype.drawElementImage === "function") return true;
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    return !!context && typeof context.drawElementImage === "function";
  } catch {
    return false;
  }
}

export function isDrawableHref(href) {
  if (typeof href !== "string") return false;
  const value = href.trim();
  if (!value || value.length > 500 || /[\0\\?#]/.test(value)) return false;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith("//") || value.startsWith("/")) return false;
  let decoded = value;
  try { decoded = decodeURIComponent(value); }
  catch { return false; }
  if (decoded.startsWith("./")) decoded = decoded.slice(2);
  if (/^[a-z][a-z0-9+.-]*:/i.test(decoded) || decoded.startsWith("//") || decoded.startsWith("/") || decoded.includes("\\") || decoded.startsWith("./")) return false;
  return decoded.split("/").every((part) => part && part !== "." && part !== "..");
}

export function clampZoom(zoom, minZoom = MIN_ZOOM) {
  if (!Number.isFinite(zoom)) return 1;
  return Math.min(MAX_ZOOM, Math.max(minZoom, zoom));
}

function boardSize(value, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 200 || number > 4000) return fallback;
  return Math.round(number);
}

export function artboardDescription(value) {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, ARTBOARD_DESCRIPTION_LIMIT);
}

function footerHeightFor(board) {
  return artboardDescription(board?.description) ? ARTBOARD_DESCRIPTION_BLOCK : 0;
}

export function layoutArtboards(artboards, columns = 4, rowGap = ARTBOARD_GAP, columnGap = ARTBOARD_GAP) {
  const items = new Array(artboards.length);
  let x = 0;
  let y = 0;
  let rowHeight = 0;
  let autoCount = 0;
  let previousRow;
  for (let index = 0; index < artboards.length; index += 1) {
    const board = artboards[index];
    const width = board.width;
    const height = board.height;
    const givenX = Number(board.x);
    const givenY = Number(board.y);
    const footerHeight = footerHeightFor(board);
    if (Number.isFinite(givenX) && Number.isFinite(givenY)) {
      items[index] = { id: board.id, x: givenX, y: givenY, width, height, labelHeight: ARTBOARD_LABEL_HEIGHT, footerHeight };
      continue;
    }
    const block = ARTBOARD_LABEL_HEIGHT + height + footerHeight;
    const grouped = board.rowKey != null || previousRow != null;
    const wrap = grouped ? board.rowKey !== previousRow
      : (columns ? autoCount % columns === 0 : x + width > ARTBOARD_ROW_WIDTH);
    previousRow = board.rowKey;
    if (autoCount > 0 && wrap) {
      x = 0;
      y += rowHeight + rowGap;
      rowHeight = 0;
    }
    items[index] = { id: board.id, x, y, width, height, labelHeight: ARTBOARD_LABEL_HEIGHT, footerHeight };
    x += width + columnGap;
    rowHeight = Math.max(rowHeight, block);
    autoCount += 1;
  }
  if (items.length === 0) return { items, bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 } };
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const item of items) {
    minX = Math.min(minX, item.x);
    minY = Math.min(minY, item.y);
    maxX = Math.max(maxX, item.x + item.width);
    maxY = Math.max(maxY, item.y + item.labelHeight + item.height + item.footerHeight);
  }
  return { items, bounds: { minX, minY, maxX, maxY } };
}

export function artboardLayers(item) {
  return {
    label: { x: item.x, y: item.y, width: item.width, height: item.labelHeight },
    frame: { x: item.x, y: item.y + item.labelHeight, width: item.width, height: item.height },
  };
}

function frameScreenOrigin(item, view) {
  const zoom = view?.zoom > 0 && Number.isFinite(view.zoom) ? view.zoom : 1;
  const labelHeight = Number(item?.labelHeight) > 0 ? item.labelHeight : ARTBOARD_LABEL_HEIGHT;
  return {
    x: (Number(item?.x) || 0) * zoom + (Number(view?.panX) || 0),
    y: (Number(item?.y) || 0) * zoom + (Number(view?.panY) || 0) + labelHeight * zoom,
    width: Math.max(0, (Number(item?.width) || 0) * zoom),
  };
}

// Screen-pixel title bar. Height and the gap above the frame stay in CSS pixels,
// so pan moves the bar and zoom does not scale the text.
export function artboardTitleBox(item, view) {
  const frame = frameScreenOrigin(item, view);
  return {
    x: frame.x,
    y: frame.y - ARTBOARD_TITLE_GAP - ARTBOARD_TITLE_HEIGHT,
    width: frame.width,
    height: ARTBOARD_TITLE_HEIGHT,
  };
}

// Screen-pixel caption under the frame. The gap and the text keep their CSS size.
export function artboardDescriptionBox(item, view) {
  if (!(Number(item?.footerHeight) > 0)) return null;
  const frame = frameScreenOrigin(item, view);
  const zoom = view?.zoom > 0 && Number.isFinite(view.zoom) ? view.zoom : 1;
  return {
    x: frame.x,
    y: frame.y + Math.max(0, (Number(item?.height) || 0) * zoom) + ARTBOARD_DESCRIPTION_GAP,
    width: frame.width,
    height: ARTBOARD_DESCRIPTION_HEIGHT,
  };
}

// Screen-pixel box for one host action. index 0 sits on the frame's right edge.
// The box keeps the given CSS size and is centered in the title bar.
export function artboardActionBox(item, view, size = {}) {
  const frame = frameScreenOrigin(item, view);
  const title = artboardTitleBox(item, view);
  const width = Number(size.width) > 0 ? size.width : ARTBOARD_TITLE_HEIGHT;
  const height = Number(size.height) > 0 ? size.height : ARTBOARD_TITLE_HEIGHT;
  const offset = Number(size.offset) > 0 ? size.offset : 0;
  return {
    x: frame.x + frame.width - width - offset,
    y: title.y + (ARTBOARD_TITLE_HEIGHT - height) / 2,
    width,
    height,
  };
}

function normalizeActions(value) {
  return Array.isArray(value) ? value.filter((action) => action && typeof action.create === "function") : [];
}

export function fitView(bounds, viewportWidth, viewportHeight, padding = VIEW_PADDING) {
  const minX = bounds?.minX || 0;
  const minY = bounds?.minY || 0;
  const worldWidth = Math.max(1, (bounds?.maxX || 0) - minX);
  const worldHeight = Math.max(1, (bounds?.maxY || 0) - minY);
  const width = Math.max(1, Number(viewportWidth) || 1);
  const height = Math.max(1, Number(viewportHeight) || 1);
  const availableWidth = Math.max(1, width - padding * 2);
  // The top title and its gap keep their CSS height as the frames shrink.
  const frameSpan = Math.max(1, worldHeight - ARTBOARD_LABEL_HEIGHT);
  const verticalPadding = Math.min(padding, Math.max(0, (height - ARTBOARD_LABEL_HEIGHT - 1) / 2));
  const availableFrameHeight = Math.max(1, height - verticalPadding * 2 - ARTBOARD_LABEL_HEIGHT);
  const zoom = Math.min(MAX_ZOOM, availableWidth / worldWidth, availableFrameHeight / frameSpan);
  const visibleHeight = frameSpan * zoom + ARTBOARD_LABEL_HEIGHT;
  return {
    zoom,
    panX: (width - worldWidth * zoom) / 2 - minX * zoom,
    panY: (height - visibleHeight) / 2 + ARTBOARD_LABEL_HEIGHT - (minY + ARTBOARD_LABEL_HEIGHT) * zoom,
  };
}

export function resetView(bounds, padding = VIEW_PADDING) {
  return {
    zoom: 1,
    panX: padding - (bounds?.minX || 0),
    panY: padding - (bounds?.minY || 0),
  };
}

export function zoomAt(view, pointerX, pointerY, nextZoom, minZoom = MIN_ZOOM) {
  const zoom = clampZoom(nextZoom, minZoom);
  const current = view?.zoom > 0 ? view.zoom : 1;
  const worldX = (pointerX - (view?.panX || 0)) / current;
  const worldY = (pointerY - (view?.panY || 0)) / current;
  return {
    zoom,
    panX: pointerX - worldX * zoom,
    panY: pointerY - worldY * zoom,
  };
}

function normalizeArtboards(artboards) {
  const list = [];
  const seenId = new Set();
  for (const board of artboards || []) {
    const raw = typeof board?.src === "string" ? board.src.trim() : "";
    const drawable = isDrawableHref(raw);
    const src = drawable && raw.startsWith("./") ? raw.slice(2) : raw;
    const id = String(board?.id || src || "");
    if (!id || seenId.has(id)) continue;
    seenId.add(id);
    const name = String(board?.name || src || id).replace(/\s+/g, " ").trim().slice(0, 120) || id;
    const description = artboardDescription(board?.description);
    const item = {
      id,
      name,
      ...(description ? { description } : {}),
      src,
      url: drawable ? new URL(src, document.baseURI).href : "",
      version: String(board?.version ?? board?.sourceVersion ?? ""),
      width: boardSize(board?.width, 390),
      height: boardSize(board?.height, 844),
      rowKey: board.rowKey,
      status: drawable ? "loading" : "error",
    };
    const x = Number(board?.x);
    const y = Number(board?.y);
    if (Number.isFinite(x) && Number.isFinite(y)) {
      item.x = x;
      item.y = y;
    }
    list.push(item);
  }
  return list;
}

// A same-origin HTTP error document fires iframe.load just like a design.
export async function frameLoadStatus(frame, signal) {
  try {
    const win = frame.contentWindow;
    const href = win.location.href;
    if (!href || href === "about:blank") return "loading";
    const status = win.performance.getEntriesByType("navigation")[0]?.responseStatus;
    if (status > 0) return status < 400 ? "ready" : "error";

    // Only probe when the browser doesn't expose the navigation's HTTP status.
    const response = await fetch(href, { mode: "same-origin", signal });
    response.body?.cancel().catch(() => {});
    return response.ok ? "ready" : "error";
  } catch {
    return "error";
  }
}

function artboardRecord(node) {
  return {
    id: node.board.id,
    name: node.board.name,
    ...(node.board.description ? { description: node.board.description } : {}),
    src: node.board.src,
    ...(node.board.version ? { version: node.board.version } : {}),
    width: node.item.width,
    height: node.item.height,
    x: node.item.x,
    y: node.item.y,
    status: node.status,
    resourceState: node.resourceState || "unmounted",
  };
}

export function createHtmlCanvas(container, artboards, options = {}) {
  if (!container || !supportsHtmlInCanvas()) return null;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("layoutsubtree", "");
  canvas.setAttribute("content", "drawable");
  canvas.setAttribute("aria-label", options.ariaLabel || "Artboards");
  canvas.style.position = "absolute";
  canvas.style.inset = "0";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.display = "block";
  canvas.style.backgroundColor = "#F4F5F7";
  canvas.style.backgroundImage = "radial-gradient(#E4E4E7 1px, transparent 1px)";
  canvas.style.backgroundSize = "16px 16px";
  canvas.style.cursor = "grab";
  canvas.style.touchAction = "pan-y";
  canvas.style.overflow = "hidden";
  if (getComputedStyle(container).position === "static") container.style.position = "relative";
  const scroll = createScrollViewport(container, nextY => {
    userAdjusted = true;
    panY = nextY;
    content.interact();
    rangeDirty = viewDirty = true;
    schedulePaint();
  });
  scroll.layer.append(canvas);
  if (!canvas.getContext("2d")) {
    scroll.destroy();
    return null;
  }

  const overlay = document.createElement("div");
  overlay.className = "html-canvas-actions";
  overlay.style.position = "absolute";
  overlay.style.inset = "0";
  overlay.style.overflow = "hidden";
  overlay.style.pointerEvents = "none";
  overlay.style.zIndex = "1";
  scroll.layer.append(overlay);

  let alive = true;
  let zoom = 1;
  let panX = VIEW_PADDING;
  let panY = VIEW_PADDING;
  let bounds = { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  let nodes = [], rows = [];
  const positiveColumns = n => Number.isFinite(n) ? Math.max(1, Math.floor(n)) : 4;
  const gap = n => Number.isFinite(n) ? Math.max(0,n) : ARTBOARD_GAP;
  const rowBuffer = n => Number.isFinite(n) ? Math.max(0,Math.floor(n)) : 1;
  let columns = positiveColumns(options.columns), rowGap = gap(options.rowGap), columnGap = gap(options.columnGap);
  let overscan = rowBuffer(options.overscanRows ?? options.overscan);
  let lastTop = 0, direction = 1;
  let fitMode = 'width';
  let selectedId = String(options.selectedId || "");
  let fitted = false;
  let pendingFit = false;
  let userAdjusted = false;
  let drag = null;
  let actions = normalizeActions(options.actions);
  let visible = new Set();
  let paintFrame = 0;
  let viewDirty = true;
  let rangeDirty = true, scrollDirty = true;
  let observer = null;
  let onWindowResize = null;
  let fitFrame = 0;
  let geometrySuspended = false;

  let load = null;
  let loadClosed = false;
  let loadTimer = 0;

  const content = createViewportContent(canvas, options, {
    frameStatus: frameLoadStatus,
    status(node, value) {
      node.status = value;
      node.resourceState = content.state(node);
      publishStatus(node);
    },
    schedule: schedulePaint,
  });

  function emit(interaction = false) {
    if (interaction) content.interact();
    scrollDirty = rangeDirty = viewDirty = true;
    schedulePaint();
  }

  const buttonSizes = new WeakMap();
  const buttonObserver = new ResizeObserver(entries => {
    for (const entry of entries) {
      const box = entry.borderBoxSize?.[0];
      buttonSizes.set(entry.target, {width:box?.inlineSize || entry.target.offsetWidth, height:box?.blockSize || entry.target.offsetHeight});
    }
    rangeDirty = true;
    schedulePaint();
  });

  function placeActions(node) {
    let offset = 0;
    for (const button of node.buttons) {
      const width = buttonSizes.get(button)?.width || ARTBOARD_TITLE_HEIGHT;
      const height = buttonSizes.get(button)?.height || ARTBOARD_TITLE_HEIGHT;
      const box = artboardActionBox(node.item, { zoom, panX, panY }, { width, height, offset });
      button.style.left = box.x + "px";
      button.style.top = box.y + "px";
      offset += width + 4;
    }
    placeTitle(node, Math.max(0, offset - 4));
    placeDescription(node);
  }

  function placeDescription(node) {
    const description = node.caption;
    if (!description) return;
    const box = artboardDescriptionBox(node.item, { zoom, panX, panY });
    if (!box) return;
    description.style.left = box.x + "px";
    description.style.top = box.y + "px";
    description.style.width = box.width + "px";
    description.style.height = box.height + "px";
  }

  function placeTitle(node, reserved) {
    const title = node.title;
    if (!title) return;
    const box = artboardTitleBox(node.item, { zoom, panX, panY });
    title.style.left = box.x + "px";
    title.style.top = box.y + "px";
    title.style.width = box.width + "px";
    title.style.height = box.height + "px";
    title.style.paddingRight = reserved + "px";
  }

  function removeChrome(node) {
    node.title?.remove();
    node.title = null;
    node.caption?.remove();
    node.caption = null;
    for (const button of node.buttons) { buttonObserver.unobserve(button); button.remove(); }
    node.buttons = [];
  }

  function mountActions(node) {
    node.title = createTitle(node.board);
    overlay.append(node.title);
    if (node.board.description) {
      node.caption = createDescription(node.board);
      overlay.append(node.caption);
    }
    for (const action of actions) {
      let button;
      try { button = action.create(artboardRecord(node)); }
      catch { continue; }
      if (!(button instanceof HTMLElement)) continue;
      button.classList.add("html-canvas-action");
      button.draggable = false;
      Object.assign(button.style, { position: "absolute", margin: "0", pointerEvents: "auto" });
      button.addEventListener("pointerdown", event => event.stopPropagation());
      overlay.append(button);
      node.buttons.push(button);
      buttonObserver.observe(button);
    }
    placeActions(node);
  }

  let adjacent = [];
  function updateRange() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const top = -panY / zoom;
    direction = Math.sign(top-lastTop) || direction;
    lastTop = top;
    const next = viewportRange(rows, {panX,panY,zoom}, width, height, ARTBOARD_LABEL_HEIGHT, overscan, direction);
    adjacent = next.adjacent;
    for (const node of visible) if (!next.visible.has(node)) removeChrome(node);
    for (const node of next.visible) {
      if (visible.has(node)) placeActions(node);
      else mountActions(node);
    }
    visible = next.visible;
    rangeDirty = false;
  }

  function schedulePaint() {
    if (!alive || paintFrame) return;
    paintFrame = requestAnimationFrame(() => {
      paintFrame = 0;
      if ((window.devicePixelRatio || 1) !== observedDpr) trackDPR();
      if (scrollDirty) {
        syncScroll();
        scrollDirty = false;
      }
      if (rangeDirty) updateRange();
      if (viewDirty) {
        viewDirty = false;
        options.onViewChange?.({ zoom, panX, panY });
      }
      if (!alive) return;
      content.update(visible, adjacent, window.devicePixelRatio || 1, zoom, selectedId);
      if (!geometrySuspended) noteDrawn(paintArtboards(true));
    });
  }

  function parkGeometry() {
    const context = canvas.getContext("2d");
    context.save();
    context.resetTransform();
    content.park(context);
    context.restore();
  }

  function paintArtboards(showSelection) {
    const context = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    context.resetTransform();
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.setTransform(zoom, 0, 0, zoom, panX * dpr, panY * dpr);
    let loaded = 0, failed = 0, deferred = 0;
    for (const node of visible) {
      const { frame } = artboardLayers(node.item);
      const drawn = content.draw(context, node, frame);
      node.resourceState = content.state(node);
      const busy = !drawn && node.resourceState !== 'deferred';
      if (node.busy !== busy || !node.title.hasAttribute('aria-busy')) {
        node.title.setAttribute('aria-busy', String(busy));
        node.busy = busy;
      }
      if (node.resourceState === 'deferred') deferred++;
      else if (drawn && node.status === 'error') failed++;
      else if (drawn) loaded++;
      if (!showSelection || node.item.id !== selectedId) continue;
      context.strokeStyle = "#2563EB";
      context.lineWidth = (2 * dpr) / zoom;
      context.strokeRect(frame.x * dpr - dpr, frame.y * dpr - dpr, frame.width * dpr + dpr * 2, frame.height * dpr + dpr * 2);
    }
    return {total:visible.size, loaded, failed, deferred};
  }

  function onPaint(event) {
    if (!alive || !content.liveChanged(event)) return;
    if (geometrySuspended) parkGeometry();
    else schedulePaint();
  }

  function publishStatus(node) {
    options.onStatus?.(artboardRecord(node));
  }

  function loadSnapshot(reason) {
    const total = load?.total || 0;
    const loaded = load?.loaded || 0;
    const failed = load?.failed || 0;
    const snapshot = {
      total,
      loaded,
      failed,
      settled: Math.min(total, loaded + failed + (load?.deferred || 0)),
      indeterminate: total === 0,
    };
    if (load?.deferred) snapshot.deferred = load.deferred;
    if (reason) snapshot.reason = reason;
    return snapshot;
  }

  function sessionOpen() {
    return alive && load && !loadClosed;
  }

  function clearLoadTimers() {
    window.clearTimeout(loadTimer);
    loadTimer = 0;
  }

  function closeLoad(reason) {
    if (!sessionOpen()) return;
    loadClosed = true;
    clearLoadTimers();
    const snapshot = loadSnapshot(reason);
    if (reason) options.onError?.(snapshot);
    else options.onReady?.(snapshot);
  }

  function noteDrawn(progress) {
    if (!sessionOpen() || !fitted || !canvas.clientWidth || !canvas.clientHeight) return;
    const changed = Object.keys(progress).some(key => load[key] !== progress[key]);
    load = progress;
    if (changed) options.onLoadingProgress?.(loadSnapshot());
    if (progress.loaded + progress.failed + progress.deferred === progress.total) return closeLoad();
    // Each mounted HTML request has its own deadline. Give its terminal error
    // one composition opportunity before reporting a stalled presentation.
    if (changed || !loadTimer) {
      clearTimeout(loadTimer);
      loadTimer = setTimeout(() => closeLoad('timeout'), LOAD_TIMEOUT_MS + 1000);
    }
  }

  function startLoad() {
    clearLoadTimers();
    loadClosed = false;
    load = {total:0,loaded:0,failed:0};
    options.onLoadingStart?.(loadSnapshot());
  }

  function createTitle(board) {
    const title = document.createElement("div");
    title.textContent = board.name;
    title.style.position = "absolute";
    title.style.boxSizing = "border-box";
    title.style.margin = "0";
    title.style.padding = "0";
    title.style.border = "0";
    title.style.boxShadow = "none";
    title.style.height = ARTBOARD_TITLE_HEIGHT + "px";
    title.style.font = "500 13px/" + ARTBOARD_TITLE_HEIGHT + "px ui-sans-serif, system-ui, -apple-system, \"Segoe UI\", sans-serif";
    title.style.lineHeight = ARTBOARD_TITLE_HEIGHT + "px";
    title.style.color = "#52525B";
    title.style.background = "transparent";
    title.style.textAlign = "left";
    title.style.whiteSpace = "nowrap";
    title.style.overflow = "hidden";
    title.style.textOverflow = "ellipsis";
    title.style.pointerEvents = "none";
    return title;
  }

  function createDescription(board) {
    const description = document.createElement("div");
    description.textContent = board.description;
    description.style.position = "absolute";
    description.style.boxSizing = "border-box";
    description.style.margin = "0";
    description.style.padding = "0";
    description.style.border = "0";
    description.style.boxShadow = "none";
    description.style.height = ARTBOARD_DESCRIPTION_HEIGHT + "px";
    description.style.font = "400 12px/" + ARTBOARD_DESCRIPTION_LINE + "px ui-sans-serif, system-ui, -apple-system, \"Segoe UI\", sans-serif";
    description.style.color = "#71717A";
    description.style.background = "transparent";
    description.style.textAlign = "left";
    description.style.overflow = "hidden";
    description.style.overflowWrap = "break-word";
    description.style.display = "-webkit-box";
    description.style.setProperty("-webkit-box-orient", "vertical");
    description.style.setProperty("-webkit-line-clamp", String(ARTBOARD_DESCRIPTION_LINES));
    description.style.setProperty("line-clamp", String(ARTBOARD_DESCRIPTION_LINES));
    description.style.pointerEvents = "none";
    return description;
  }

  function rebuild(next, startSession = true) {
    const previous = new Map(nodes.map(node => [node.board.id, node]));
    const normalized = normalizeArtboards(next);
    const layout = layoutArtboards(normalized, columns, rowGap, columnGap);
    bounds = layout.bounds;
    nodes = normalized.map((board, index) => {
      const old = previous.get(board.id);
      previous.delete(board.id);
      if (old && (old.status !== "error" || board.status === "error") &&
          old.board.url === board.url && old.board.src === board.src && old.board.version === board.version &&
          old.board.width === board.width && old.board.height === board.height) {
        const metadataChanged = old.board.name !== board.name || old.board.description !== board.description || old.item.x !== layout.items[index].x || old.item.y !== layout.items[index].y || old.item.footerHeight !== layout.items[index].footerHeight;
        old.board = board;
        old.item = layout.items[index];
        if (metadataChanged && visible.delete(old)) removeChrome(old);
        return old;
      }
      if (old) discard(old);
      return { board, item: layout.items[index], title: null, caption: null, buttons: [], status: board.status, resourceState: "unmounted" };
    });
    for (const node of previous.values()) discard(node);
    if (!nodes.some(node => node.item.id === selectedId)) selectedId = nodes[0]?.item.id || "";
    scrollDirty = rangeDirty = true;
    rows = indexRows(nodes);
    if (startSession) startLoad();
    schedulePaint();
  }

  function discard(node) {
    content.invalidate(node);
    visible.delete(node);
    removeChrome(node);
  }

  function topTranslation(scale) {
    return VIEW_PADDING + ARTBOARD_LABEL_HEIGHT - (bounds.minY + ARTBOARD_LABEL_HEIGHT)*scale;
  }

  function syncScroll() {
    scroll.sync(panY, topTranslation(zoom), bounds.maxY*zoom + VIEW_PADDING);
  }

  function applyFit() {
    if (canvas.clientWidth <= 0 || canvas.clientHeight <= 0) {
      pendingFit = true;
      return;
    }
    pendingFit = false;
    fitted = true;
    if (fitMode === 'width' || fitMode === 'actual-size') {
      const span = Math.max(1, bounds.maxX-bounds.minX);
      zoom = fitMode === 'actual-size' ? 1 : Math.min(MAX_ZOOM, Math.max(1, canvas.clientWidth-2*VIEW_PADDING)/span);
      panX = (canvas.clientWidth-span*zoom)/2 - bounds.minX*zoom;
      panY = topTranslation(zoom);
    } else {
      const view = fitView(bounds, canvas.clientWidth, canvas.clientHeight, VIEW_PADDING);
      zoom = view.zoom;
      panX = view.panX;
      panY = view.panY;
    }
    emit(userAdjusted);
    schedulePaint();
  }

  function applySize(width, height) {
    scrollDirty = rangeDirty = true;
    const nextWidth = Math.max(1, Math.round(width));
    const nextHeight = Math.max(1, Math.round(height));
    if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
      canvas.width = nextWidth;
      canvas.height = nextHeight;
    }
    if ((pendingFit || !userAdjusted) && canvas.clientWidth > 0 && canvas.clientHeight > 0) {
      applyFit();
      return;
    }
    schedulePaint();
  }

  function fitWidth(actualSize = false) {
    fitMode = actualSize ? 'actual-size' : 'width';
    userAdjusted = false;
    applyFit();
  }

  function fitAll() {
    fitMode = 'all';
    userAdjusted = true;
    applyFit();
  }

  function reset() {
    userAdjusted = true;
    pendingFit = false;
    fitted = true;
    const view = resetView(bounds, VIEW_PADDING);
    zoom = view.zoom;
    panX = view.panX;
    panY = view.panY;
    emit(userAdjusted);
    schedulePaint();
  }

  function zoomTo(x, y, nextZoom) {
    scroll.read();
    userAdjusted = true;
    pendingFit = false;
    fitted = true;
    const fit = fitView(bounds, canvas.clientWidth, canvas.clientHeight);
    const next = zoomAt({ zoom, panX, panY }, x, y, nextZoom, Math.min(MIN_ZOOM, fit.zoom, zoom));
    zoom = next.zoom;
    panX = next.panX;
    panY = next.panY;
    emit(true);
    schedulePaint();
  }

  function setZoom(nextZoom) {
    const rect = canvas.getBoundingClientRect();
    zoomTo(rect.width / 2, rect.height / 2, Number(nextZoom));
  }

  function panBy(dx,dy) {
    scroll.read();
    panX += dx;
    panY += dy;
    userAdjusted = true;
    emit(true);
  }

  function onWheel(event) {
    if (!alive) return;
    if (!event.ctrlKey && !event.metaKey) {
      if (!event.deltaX) return; // Native vertical scroll, including trackpad momentum.
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
      scroll.port.scrollTop += event.deltaY*unit;
      panBy(-event.deltaX*unit,0);
      return;
    }
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    zoomTo(event.clientX - rect.left, event.clientY - rect.top, zoom * (event.deltaY < 0 ? 1.1 : 1 / 1.1));
  }

  function onPointerDown(event) {
    if (event.pointerType === "touch") return;
    scroll.read();
    if (event.button !== 1 && event.target !== canvas) return;
    event.preventDefault();
    userAdjusted = true;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, panX, panY };
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = "grabbing";
  }

  function onPointerMove(event) {
    if (!drag || event.pointerId !== drag.id) return;
    panX = drag.panX + (event.clientX - drag.x);
    panY = drag.panY + (event.clientY - drag.y);
    emit(true);
    schedulePaint();
  }

  function onPointerUp(event) {
    if (!drag || event.pointerId !== drag.id) return;
    drag = null;
    canvas.style.cursor = "grab";
  }

  canvas.addEventListener("paint", onPaint);
  container.addEventListener("wheel", onWheel, { capture: true, passive: false });
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  rebuild(artboards);
  try {
    observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      const box = entry?.devicePixelContentBoxSize?.[0];
      const ratio = window.devicePixelRatio || 1;
      const width = entry.contentRect.width * ratio;
      const height = entry.contentRect.height * ratio;
      // Some browsers report physical screen pixels here even with an emulated
      // DPR. Keep the backing store and the composition transform at one scale.
      if (box && Math.abs(box.inlineSize - width) <= 1 && Math.abs(box.blockSize - height) <= 1) {
        applySize(box.inlineSize, box.blockSize);
      } else applySize(width, height);
    });
    observer.observe(canvas, { box: "device-pixel-content-box" });
  } catch {
    observer = new ResizeObserver((entries) => {
      const rect = entries[0].contentRect;
      const ratio = window.devicePixelRatio || 1;
      applySize(rect.width * ratio, rect.height * ratio);
    });
    observer.observe(canvas);
    onWindowResize = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      applySize(rect.width * ratio, rect.height * ratio);
    };
    window.addEventListener("resize", onWindowResize);
  }
  let dprQuery, observedDpr;
  function trackDPR() {
    dprQuery?.removeEventListener('change', trackDPR);
    const ratio = window.devicePixelRatio || 1;
    dprQuery = window.matchMedia(`(resolution: ${ratio}dppx)`);
    dprQuery.addEventListener('change',trackDPR);
    observedDpr = ratio;
    if (alive) applySize(canvas.clientWidth*ratio,canvas.clientHeight*ratio);
  }
  trackDPR();
  // Some Chromium device-scale changes update devicePixelRatio silently.
  // This read neither measures layout nor requests paint at a stable DPR.
  const dprTimer = window.setInterval(() => {
    if (!document.hidden && (window.devicePixelRatio || 1) !== observedDpr) trackDPR();
  }, 1000);
  fitFrame = window.requestAnimationFrame(() => {
    if (!alive || userAdjusted || fitted || canvas.clientWidth <= 0 || canvas.clientHeight <= 0) return;
    applyFit();
  });
  emit();

  return {
    canvas,
    getZoom: () => zoom,
    getStats: () => ({...content.stats(),visible:visible.size,overscan:adjacent.length,scrollTop:scroll.port.scrollTop}),
    refreshArtboard(id) {
      const node = nodes.find(n => n.board.id === id);
      if (!node) return;
      content.invalidate(node);
      schedulePaint();
    },
    getArtboards: () => nodes.map(node => ({...artboardRecord(node),resourceState:content.state(node)})),
    fitAll,
    fitWidth: () => fitWidth(),
    centerActualSize: () => fitWidth(true),
    panBy,
    setZoom,
    resetView: reset,
    select(id) {
      selectedId = String(id || "");
      schedulePaint();
    },
    setGeometrySuspended(next) {
      geometrySuspended = !!next;
      if (geometrySuspended) {
        paintArtboards(false);
        parkGeometry();
      } else schedulePaint();
    },
    setLayout(changes = {}) {
      if (!alive) return;
      const nextColumns = positiveColumns(changes.columns ?? columns);
      const nextRowGap = gap(changes.rowGap ?? rowGap);
      const nextColumnGap = gap(changes.columnGap ?? columnGap);
      overscan = rowBuffer(changes.overscanRows ?? overscan);
      if (nextColumns !== columns || nextRowGap !== rowGap || nextColumnGap !== columnGap) {
        columns = nextColumns;
        rowGap = nextRowGap;
        columnGap = nextColumnGap;
        rebuild(nodes.map(node => node.board), false);
        if (!userAdjusted) applyFit();
      }
      emit();
    },
    setArtboards(next) {
      if (!alive) return;
      rebuild(next);
      if (!userAdjusted) applyFit();
      else schedulePaint();
    },
    setActions(next) {
      actions = normalizeActions(next);
      for (const node of visible) { removeChrome(node); mountActions(node); }
      schedulePaint();
    },
    destroy() {
      if (!alive) return;
      alive = false;
      loadClosed = true;
      clearLoadTimers();
      observer?.disconnect();
      buttonObserver.disconnect();
      window.clearInterval(dprTimer);
      dprQuery?.removeEventListener("change",trackDPR);
      window.cancelAnimationFrame(fitFrame);
      canvas.removeEventListener("paint", onPaint);
      container.removeEventListener("wheel", onWheel, { capture: true });
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      if (onWindowResize) window.removeEventListener("resize", onWindowResize);
      cancelAnimationFrame(paintFrame);
      content.destroy();
      overlay.replaceChildren();
      overlay.remove();
      scroll.destroy();
      canvas.width = canvas.height = 1;
      actions = [];
      visible.clear();
      adjacent = [];
      nodes = [];
      rows = [];
    },
  };
}
