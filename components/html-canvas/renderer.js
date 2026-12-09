// HTML-in-Canvas renderer. It draws artboards and does not know about a host app.
// Same-origin drawable iframes are direct children of one canvas. Pan and zoom
// are a canvas transform, so each iframe keeps its CSS viewport.
//
// Chrome 157+ enables the API by default. Chromium 147–156 and Brave Stable need
// chrome://flags/#canvas-draw-element. Other browsers have no API; callers fall back.
// Set both layoutsubtree and content="drawable". Each drawn element is a direct
// child with drawable. Chrome 155+ 2D drawElementImage() returns undefined and
// syncs hit testing. Only a returned DOMMatrix is written to style.transform.
// paint must not call requestPaint(); that loops. Snapshots omit cross-origin
// frames and images, url() references, SVG use, system colors, visited links,
// spelling markers, pending autofill, and subpixel antialiasing. CSS transforms
// on the source are ignored. Overflow is clipped to the border box. display:none
// has no box. This file was not executed in Chrome here, so device-pixel scale
// is unverified: reset(), then setTransform(zoom, 0, 0, zoom, pan * dpr), and
// draw at world * dpr so a zoom of 1 matches the device-pixel grid used by the
// public examples.

export const ARTBOARD_GAP = 64;
export const ARTBOARD_TITLE_HEIGHT = 28;
export const ARTBOARD_TITLE_GAP = 6;
export const ARTBOARD_LABEL_HEIGHT = ARTBOARD_TITLE_HEIGHT + ARTBOARD_TITLE_GAP;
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

export function layoutArtboards(artboards) {
  const items = new Array(artboards.length);
  let x = 0;
  let y = 0;
  let rowHeight = 0;
  let autoCount = 0;
  for (let index = 0; index < artboards.length; index += 1) {
    const board = artboards[index];
    const width = board.width;
    const height = board.height;
    const givenX = Number(board.x);
    const givenY = Number(board.y);
    if (Number.isFinite(givenX) && Number.isFinite(givenY)) {
      items[index] = { id: board.id, x: givenX, y: givenY, width, height, labelHeight: ARTBOARD_LABEL_HEIGHT };
      continue;
    }
    const block = ARTBOARD_LABEL_HEIGHT + height;
    if (autoCount > 0 && x > 0 && x + width > ARTBOARD_ROW_WIDTH) {
      x = 0;
      y += rowHeight + ARTBOARD_GAP;
      rowHeight = 0;
    }
    items[index] = { id: board.id, x, y, width, height, labelHeight: ARTBOARD_LABEL_HEIGHT };
    x += width + ARTBOARD_GAP;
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
    maxY = Math.max(maxY, item.y + item.labelHeight + item.height);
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
  const seenSrc = new Set();
  for (const board of artboards || []) {
    const raw = typeof board?.src === "string" ? board.src.trim() : "";
    const drawable = isDrawableHref(raw);
    const src = drawable && raw.startsWith("./") ? raw.slice(2) : raw;
    const id = String(board?.id || src || "");
    if (!id || seenId.has(id) || (drawable && seenSrc.has(src))) continue;
    seenId.add(id);
    if (drawable) seenSrc.add(src);
    const name = String(board?.name || src || id).replace(/\s+/g, " ").trim().slice(0, 120) || id;
    const item = {
      id,
      name,
      src,
      width: boardSize(board?.width, 390),
      height: boardSize(board?.height, 844),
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

function styleBox(element, width, height) {
  element.style.position = "absolute";
  element.style.left = "0";
  element.style.top = "0";
  element.style.margin = "0";
  element.style.boxSizing = "border-box";
  element.style.width = width + "px";
  element.style.height = height + "px";
  element.style.overflow = "hidden";
  element.style.outline = "none";
}

function createErrorFrame(name, width, height) {
  const frame = document.createElement("div");
  frame.title = "无法加载";
  frame.setAttribute("aria-label", name || "无法加载");
  frame.setAttribute("drawable", "");
  styleBox(frame, width, height);
  frame.style.border = "0";
  frame.style.background = "#FFFFFF";
  frame.style.display = "flex";
  frame.style.alignItems = "center";
  frame.style.justifyContent = "center";
  frame.style.color = "#71717A";
  frame.style.font = '14px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
  frame.textContent = "无法加载";
  return frame;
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
    src: node.board.src,
    width: node.item.width,
    height: node.item.height,
    x: node.item.x,
    y: node.item.y,
    status: node.status,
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
  canvas.style.touchAction = "none";
  canvas.style.overflow = "hidden";
  if (getComputedStyle(container).position === "static") container.style.position = "relative";
  container.append(canvas);
  if (!canvas.getContext("2d")) {
    canvas.remove();
    return null;
  }

  const overlay = document.createElement("div");
  overlay.className = "html-canvas-actions";
  overlay.style.position = "absolute";
  overlay.style.inset = "0";
  overlay.style.overflow = "hidden";
  overlay.style.pointerEvents = "none";
  overlay.style.zIndex = "1";
  container.append(overlay);

  let alive = true;
  let zoom = 1;
  let panX = VIEW_PADDING;
  let panY = VIEW_PADDING;
  let bounds = { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  let nodes = [];
  let selectedId = String(options.selectedId || "");
  let fitted = false;
  let pendingFit = false;
  let userAdjusted = false;
  let drag = null;
  let actions = normalizeActions(options.actions);
  let actionButtons = [];
  let observer = null;
  let onWindowResize = null;
  let firstPaint = 0;
  let fitFrame = 0;
  let geometrySuspended = false;
  let loadGeneration = 0;
  let frameChecks;
  let load = null;
  let loadClosed = false;
  let loadTimer = 0;
  let drawTimer = 0;

  function emit() {
    const view = { zoom, panX, panY };
    placeActions();
    options.onViewChange?.(view);
  }

  function placeActions() {
    if (!alive) return;
    const view = { zoom, panX, panY };
    const grouped = new Map();
    for (const entry of actionButtons) {
      const list = grouped.get(entry.node) || [];
      list.push(entry);
      grouped.set(entry.node, list);
    }
    for (const node of nodes) {
      const list = grouped.get(node) || [];
      let offset = 0;
      for (const entry of list) {
        const width = entry.button.offsetWidth || ARTBOARD_TITLE_HEIGHT;
        const height = entry.button.offsetHeight || ARTBOARD_TITLE_HEIGHT;
        const box = artboardActionBox(node.item, view, { width, height, offset });
        entry.button.style.left = box.x + "px";
        entry.button.style.top = box.y + "px";
        offset += width + 4;
      }
      placeTitle(node, offset > 0 ? offset - 4 : 0);
    }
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

  function mountActions() {
    overlay.replaceChildren();
    actionButtons = [];
    for (const node of nodes) if (node.title) overlay.append(node.title);
    for (const node of nodes) {
      for (const action of actions) {
        let button = null;
        try { button = action.create(artboardRecord(node)); }
        catch { button = null; }
        if (!(button instanceof HTMLElement)) continue;
        button.classList.add("html-canvas-action");
        button.draggable = false;
        button.style.position = "absolute";
        button.style.margin = "0";
        button.style.pointerEvents = "auto";
        button.addEventListener("pointerdown", (event) => {
          event.stopPropagation();
        });
        overlay.append(button);
        actionButtons.push({ button, node });
      }
    }
    placeActions();
  }

  function schedulePaint() {
    if (alive && typeof canvas.requestPaint === "function") canvas.requestPaint();
  }

  function drawNode(context, element, x, y) {
    try {
      const matrix = context.drawElementImage(element, x, y);
      if (typeof DOMMatrix !== "undefined" && matrix instanceof DOMMatrix) {
        element.style.transformOrigin = "0 0";
        element.style.transform = matrix.toString();
      }
      return true;
    } catch {
      // No snapshot yet. The load, resize, and input paths request another paint.
      return false;
    }
  }

  // Chrome paints a drawable element's hit-test box above the top layer, so an
  // open dialog cannot cover it. Parking the box far offscreen keeps that outline
  // out of the viewport without clearing the pixels already on the canvas.
  function parkGeometry() {
    const context = canvas.getContext("2d");
    if (!context) return;
    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    for (const node of nodes) {
      try { context.drawElementImage(node.label, -100000, -100000); } catch { /* not ready */ }
      try { context.drawElementImage(node.frame, -100000, -100000); } catch { /* not ready */ }
    }
    context.restore();
  }

  function paintArtboards(showSelection) {
    const context = canvas.getContext("2d");
    if (!context) return;
    const dpr = canvas.clientWidth > 0 ? canvas.width / canvas.clientWidth : (window.devicePixelRatio || 1);
    if (typeof context.reset === "function") context.reset();
    else {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
    }
    context.setTransform(zoom, 0, 0, zoom, panX * dpr, panY * dpr);
    let framesDrawn = 0;
    for (const node of nodes) {
      const layers = artboardLayers(node.item);
      drawNode(context, node.label, layers.label.x * dpr, layers.label.y * dpr);
      if (drawNode(context, node.frame, layers.frame.x * dpr, layers.frame.y * dpr)) framesDrawn += 1;
      if (!showSelection || node.item.id !== selectedId) continue;
      context.save();
      context.strokeStyle = "#2563EB";
      context.lineWidth = (2 * dpr) / zoom;
      // The title is screen-space chrome above the frame, so the outline stays on the design.
      context.strokeRect(layers.frame.x * dpr - dpr, layers.frame.y * dpr - dpr, layers.frame.width * dpr + dpr * 2, layers.frame.height * dpr + dpr * 2);
      context.restore();
    }
    return framesDrawn;
  }

  function onPaint() {
    if (!alive) return;
    if (geometrySuspended) {
      parkGeometry();
      return;
    }
    noteDrawn(paintArtboards(true));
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
      settled: Math.min(total, loaded + failed),
      indeterminate: total === 0,
    };
    if (reason) snapshot.reason = reason;
    return snapshot;
  }

  function sessionOpen() {
    return alive && load && !loadClosed;
  }

  function clearLoadTimers() {
    window.clearTimeout(loadTimer);
    window.clearTimeout(drawTimer);
    loadTimer = 0;
    drawTimer = 0;
  }

  function closeLoad(reason) {
    if (!sessionOpen()) return;
    loadClosed = true;
    clearLoadTimers();
    const snapshot = loadSnapshot(reason);
    if (reason) options.onError?.(snapshot);
    else options.onReady?.(snapshot);
  }

  function noteSettled(ok) {
    if (!sessionOpen()) return;
    if (ok) load.loaded += 1;
    else load.failed += 1;
    options.onLoadingProgress?.(loadSnapshot());
    if (load.loaded + load.failed >= load.total && fitted) schedulePaint();
  }

  function noteDrawn(framesDrawn) {
    if (!sessionOpen()) return;
    if (load.loaded + load.failed < load.total || !fitted) return;
    if (nodes.length === 0 || framesDrawn >= nodes.length) {
      closeLoad();
      return;
    }
    window.clearTimeout(drawTimer);
    drawTimer = window.setTimeout(() => {
      drawTimer = 0;
      if (sessionOpen()) schedulePaint();
    }, 100);
  }

  function startLoad(total, failed) {
    clearLoadTimers();
    loadClosed = false;
    load = { total, loaded: 0, failed, generation: loadGeneration };
    options.onLoadingStart?.(loadSnapshot());
    if (failed > 0) options.onLoadingProgress?.(loadSnapshot());
    const generation = loadGeneration;
    loadTimer = window.setTimeout(() => {
      if (!alive || generation !== loadGeneration) return;
      frameChecks.abort();
      closeLoad("timeout");
    }, LOAD_TIMEOUT_MS);
    if (failed >= total && fitted) schedulePaint();
  }

  function showLoadError(node) {
    const frame = createErrorFrame(node.board.name, node.item.width, node.item.height);
    node.frame.replaceWith(frame);
    node.frame = frame;
    node.label.title = "无法加载";
  }

  function rebuild(next) {
    loadGeneration += 1;
    frameChecks?.abort();
    frameChecks = new AbortController();
    loadClosed = true;
    clearLoadTimers();
    for (const node of nodes) {
      node.label.remove();
      node.frame.remove();
      node.title?.remove();
    }
    nodes = [];
    const normalized = normalizeArtboards(next);
    const layout = layoutArtboards(normalized);
    bounds = layout.bounds;
    const generation = loadGeneration;
    let immediateFailed = 0;
    normalized.forEach((board, index) => {
      const item = layout.items[index];
      const label = document.createElement("div");
      label.setAttribute("drawable", "");
      styleBox(label, item.width, item.labelHeight);
      label.style.background = "transparent";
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
      overlay.append(title);
      const failed = board.status === "error";
      const frame = failed ? createErrorFrame(board.name, item.width, item.height) : document.createElement("iframe");
      if (!failed) {
        frame.title = board.name;
        frame.setAttribute("drawable", "");
        styleBox(frame, item.width, item.height);
        frame.style.border = "0";
        frame.style.background = "#FFFFFF";
      } else label.title = "无法加载";
      const node = { item, board, label, frame, title, status: board.status, settled: failed };
      if (failed) immediateFailed += 1;
      else {
        function settle(status) {
          if (!alive || generation !== loadGeneration || node.settled || status === "loading") return;
          node.settled = true;
          node.status = status;
          if (status === "error") showLoadError(node);
          publishStatus(node);
          schedulePaint();
          noteSettled(status === "ready");
        }
        frame.addEventListener("load", async () => {
          if (!node.srcAssigned || node.settled || generation !== loadGeneration || !alive) return;
          settle(await frameLoadStatus(frame, frameChecks.signal));
        });
        frame.addEventListener("error", (event) => {
          event.stopPropagation();
          settle("error");
        });
      }
      canvas.append(label, frame);
      nodes.push(node);
    });
    if (!nodes.some((node) => node.item.id === selectedId)) selectedId = nodes[0]?.item.id || "";
    mountActions();
    startLoad(nodes.length, immediateFailed);
    for (const node of nodes) {
      if (node.status === "error") continue;
      node.srcAssigned = true;
      node.frame.src = node.board.src;
    }
  }

  function applyFit() {
    if (canvas.clientWidth <= 0 || canvas.clientHeight <= 0) {
      pendingFit = true;
      return;
    }
    pendingFit = false;
    fitted = true;
    const view = fitView(bounds, canvas.clientWidth, canvas.clientHeight, VIEW_PADDING);
    zoom = view.zoom;
    panX = view.panX;
    panY = view.panY;
    emit();
    schedulePaint();
  }

  function applySize(width, height) {
    const nextWidth = Math.max(1, Math.round(width));
    const nextHeight = Math.max(1, Math.round(height));
    if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
      canvas.width = nextWidth;
      canvas.height = nextHeight;
    }
    if ((pendingFit || (!userAdjusted && !fitted)) && canvas.clientWidth > 0 && canvas.clientHeight > 0) {
      applyFit();
      return;
    }
    schedulePaint();
  }

  function fitAll() {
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
    emit();
    schedulePaint();
  }

  function zoomTo(x, y, nextZoom) {
    userAdjusted = true;
    pendingFit = false;
    fitted = true;
    const fit = fitView(bounds, canvas.clientWidth, canvas.clientHeight);
    const next = zoomAt({ zoom, panX, panY }, x, y, nextZoom, Math.min(MIN_ZOOM, fit.zoom, zoom));
    zoom = next.zoom;
    panX = next.panX;
    panY = next.panY;
    emit();
    schedulePaint();
  }

  function setZoom(nextZoom) {
    const rect = canvas.getBoundingClientRect();
    zoomTo(rect.width / 2, rect.height / 2, Number(nextZoom));
  }

  function onWheel(event) {
    if (!alive) return;
    if (event.target !== canvas && event.target !== container && !canvas.contains(event.target)) return;
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    zoomTo(event.clientX - rect.left, event.clientY - rect.top, zoom * (event.deltaY < 0 ? 1.1 : 1 / 1.1));
  }

  function onPointerDown(event) {
    const onLabel = nodes.some((node) => node.label === event.target);
    if (event.button !== 1 && event.target !== canvas && !onLabel) return;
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
    emit();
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
      if (box && box.inlineSize > 0 && box.blockSize > 0) applySize(box.inlineSize, box.blockSize);
      else applySize(entry.contentRect.width * (window.devicePixelRatio || 1), entry.contentRect.height * (window.devicePixelRatio || 1));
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
  firstPaint = window.setTimeout(schedulePaint, 50);
  fitFrame = window.requestAnimationFrame(() => {
    if (!alive || userAdjusted || fitted || canvas.clientWidth <= 0 || canvas.clientHeight <= 0) return;
    applyFit();
  });
  emit();

  return {
    canvas,
    getZoom: () => zoom,
    getArtboards: () => nodes.map(artboardRecord),
    fitAll,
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
    setArtboards(next) {
      rebuild(next);
      if (!userAdjusted) applyFit();
      else schedulePaint();
    },
    setActions(next) {
      actions = normalizeActions(next);
      mountActions();
      schedulePaint();
    },
    destroy() {
      if (!alive) return;
      alive = false;
      loadGeneration += 1;
      frameChecks.abort();
      loadClosed = true;
      clearLoadTimers();
      observer?.disconnect();
      window.clearTimeout(firstPaint);
      window.cancelAnimationFrame(fitFrame);
      canvas.removeEventListener("paint", onPaint);
      container.removeEventListener("wheel", onWheel, { capture: true });
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      if (onWindowResize) window.removeEventListener("resize", onWindowResize);
      overlay.remove();
      canvas.remove();
      actionButtons = [];
      nodes = [];
    },
  };
}
