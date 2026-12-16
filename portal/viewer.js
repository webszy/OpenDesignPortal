// Resolved from dist/viewer.js. The package source is components/html-canvas/.
import { initLanguage, setMessage, t } from "./i18n.js";
import { measureComponent, previewFrameSize } from "./component-frame.js";
import { ARTBOARD_LABEL_HEIGHT, isDrawableHref, supportsHtmlInCanvas } from "./html-canvas/index.js";
import { frameLoadStatus } from "./html-canvas/renderer.js";
import { screenChromeName } from "./screen-label.js";
import { implementationPrompt, screenFileUrl } from "./screen-prompt.js";

const CATEGORIES = [
  { id: "prd", label: "PRD" },
  { id: "screens", label: "Screens" },
  { id: "prototypes", label: "Prototypes" },
  { id: "components", label: "Components" },
  { id: "app-store", label: "App Store" },
  { id: "google-play", label: "Google Play" },
  { id: "ads", label: "Ads" },
];
const CATEGORY_ALIAS = {
  prd: "prd",
  preview: "screens",
  screen: "screens",
  screens: "screens",
  prototype: "prototypes",
  prototypes: "prototypes",
  component: "components",
  components: "components",
  "app-store": "app-store",
  appstore: "app-store",
  "google-play": "google-play",
  googleplay: "google-play",
  ads: "ads",
  ad: "ads",
};

const $ = (id) => document.getElementById(id);
initLanguage(() => shareStatus("share-status", ""));
let booting = true;
let viewMode = "";
let controller = null;
let screenItems = [];
let selectedFile = "";
let prdFrame = null;
let prdHtml = [];
let prdSelected = "";
let prdVersionId = "";
let componentObservers = [];
let catalog = {};
try {
  catalog = JSON.parse($("opendesignportal-catalog")?.textContent || "{}") || {};
} catch {
  catalog = {};
}
const canvasGroups = new Map([
  ["screens", readScreenGroups("screens", catalog.screenGroups)],
  ...["app-store", "google-play"].map(id => [id, readScreenGroups(id, catalog.storeGroups?.[id])]),
]);

function metaContent(name) {
  const value = document.querySelector(`meta[name="${name}"]`)?.getAttribute("content")?.trim() || "";
  if (!value || value.includes("{{")) return "";
  return value;
}

function promptIcon() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(svg.namespaceURI, "path");
  path.setAttribute("fill", "currentColor");
  path.setAttribute("d", "M16.4 21h-2.154l-2-5H5.754l-2 5H1.6L8 5h2zm4.6-9v9h-2v-9zM6.554 14h4.892L9 7.885zM19.529 2.32a.507.507 0 0 1 .942 0l.253.61a4.37 4.37 0 0 0 2.25 2.327l.717.32a.53.53 0 0 1 0 .962l-.758.338a4.36 4.36 0 0 0-2.22 2.25l-.246.566a.506.506 0 0 1-.934 0l-.247-.565a4.36 4.36 0 0 0-2.219-2.251l-.76-.338a.53.53 0 0 1 0-.963l.718-.32a4.37 4.37 0 0 0 2.251-2.325z");
  svg.append(path);
  return svg;
}

function screenByArtboard(artboard) {
  return screenItems.find((item) => item.file === artboard?.id)
    || screenItems.find((item) => item.href === artboard?.src)
    || null;
}

const shareEndpoint = "/__portal/share";
let lastShare = null;
let promptItem = null;

async function screenShare(item) {
  const source = screenFileUrl(item?.href, location.href);
  if (!source) throw new Error(t("noSelection"));
  // Reuse one freshly issued link across the toolbar and dialog.
  if (lastShare?.source === source && Date.now() - lastShare.issued < 60_000) return lastShare.url;
  const response = await fetch(shareEndpoint, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path: new URL(source).pathname }),
  });
  const result = await response.json().catch(() => null);
  if (result?.localOnly) throw new Error(t("localOnly"));
  if (!response.ok || !result?.url) throw new Error(result?.error || t("shareError"));
  const url = new URL(result.url, location.origin);
  if (url.origin !== location.origin || url.pathname !== new URL(source).pathname || !url.searchParams.get("share")) {
    throw new Error(t("invalidUrl"));
  }
  lastShare = { source, url: url.href, issued: Date.now() };
  return url.href;
}

function shareStatus(id, message) {
  const status = $(id);
  status.textContent = message;
  status.hidden = !message;
}

async function openPrompt(item) {
  const dialog = $("prompt-dialog");
  const field = $("prompt-text");
  if (!dialog || !field || !item) return;
  promptItem = item;
  delete dialog.dataset.url;
  $("prompt-screen").textContent = item.label || item.file;
  field.value = "";
  setMessage($("prompt-copy"), "copyPrompt");
  setMessage($("prompt-copy-url"), "copyUrl");
  field.disabled = $("prompt-copy").disabled = $("prompt-copy-url").disabled = true;
  shareStatus("prompt-status", "正在生成分享链接…");
  controller?.setGeometrySuspended(true);
  if (!dialog.open) dialog.showModal();
  let url = "";
  let message = "";
  try {
    url = await screenShare(item);
  } catch (error) {
    message = error.message + " 可复制包含本地文件路径的提示词。";
  }
  if (!dialog.open || promptItem !== item) return;
  if (url) dialog.dataset.url = url;
  field.value = implementationPrompt({
    projectName: metaContent("opendesignportal-project-name"), screenName: item.label || item.file,
    slug: location.pathname.split("/")[1], file: item.file,
    url, width: item.width, height: item.height, componentVersion: item.componentVersion,
  });
  field.disabled = $("prompt-copy").disabled = false;
  $("prompt-copy-url").disabled = !url;
  shareStatus("prompt-status", message);
}

function projectChromeName() {
  return document.querySelector(".project-name")?.textContent || "";
}

function screenPromptButton(artboard) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "screen-prompt-button";
  button.title = "Copy Prompt";
  button.setAttribute("aria-label", "Copy Prompt");
  button.append(promptIcon());
  button.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    const item = screenByArtboard(artboard);
    if (item) openPrompt(item);
  });
  return button;
}

const copyTimers = new WeakMap();

async function writeClipboard(pendingText) {
  // Reserve clipboard access during the click, including browsers that end
  // transient activation while the Worker is signing the URL.
  if (navigator.clipboard?.write && typeof ClipboardItem === "function") {
    const blob = pendingText.then(text => new Blob([text], { type: "text/plain" }));
    blob.catch(() => {});
    try {
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
      return true;
    } catch {
      // Try the text-only clipboard on browsers with partial ClipboardItem support.
    }
  }
  const text = await pendingText;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the selection path.
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    (document.querySelector("dialog[open]") || document.body).append(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

async function copyFrom(button, getText, idle, status) {
  if (button.disabled) return;
  button.disabled = true;
  clearTimeout(copyTimers.get(button));
  setMessage(button, "copying");
  shareStatus(status, "");
  try {
    if (!await writeClipboard(getText())) throw new Error(t("clipboardError"));
    setMessage(button, "copied");
    copyTimers.set(button, setTimeout(() => {
      setMessage(button, idle);
      copyTimers.delete(button);
    }, 1600));
  } catch (error) {
    setMessage(button, idle);
    shareStatus(status, error.message);
  } finally {
    button.disabled = false;
  }
}

function list(name) {
  const value = catalog?.[name];
  return Array.isArray(value) ? value.filter((item) => item && typeof item.file === "string" && typeof item.href === "string" && isDrawableHref(item.href)) : [];
}

function readScreenGroups(category, groups = []) {
  const pages = new Map(list(category).filter(item => item.kind === "html" || item.poster).map(item => [item.file, item]));
  return groups.map(({ id, label, files }) => ({
    id, label, items: files.map(file => pages.get(file)).filter(Boolean),
  })).filter(group => group.items.length);
}

function resolveScreenGroup({ category, file, group }) {
  const screenGroups = canvasGroups.get(category);
  if (!screenGroups) return null;
  return (file && screenGroups.find(entry => entry.items.some(item => item.file === file)))
    || screenGroups.find(entry => entry.id === group)
    || screenGroups[0]
    || null;
}

function prototypeEntry() {
  const file = typeof catalog?.prototype === "string" ? catalog.prototype : "";
  if (!file) return null;
  return list("prototypes").find((item) => item.kind === "html" && item.file === file) || null;
}

function setPageName(category, name) {
  const heading = $("page-name");
  const tab = $("tab-" + category);
  if (!name && tab.dataset.i18n) {
    setMessage(heading, tab.dataset.i18n);
  } else {
    delete heading.dataset.i18n;
    heading.textContent = name || tab.textContent;
  }
}

function categoryLabel(id) {
  return CATEGORIES.find((item) => item.id === id)?.label || id;
}

function typeLabel(item) {
  if (item.kind === "html") return "HTML";
  if (item.kind === "image") return "Image";
  if (item.kind === "video") return "Video";
  if (item.kind === "pdf") return "PDF";
  const extension = String(item.file || "").split(".").pop();
  return extension && extension !== item.file ? extension.toUpperCase() : "File";
}

function groupItems(items) {
  const groups = [];
  const index = new Map();
  for (const item of items) {
    const key = item.section || "";
    if (!index.has(key)) {
      const group = { key, items: [] };
      index.set(key, group);
      groups.push(group);
    }
    index.get(key).items.push(item);
  }
  const named = groups.some((group) => group.key);
  return groups.map((group) => ({ key: group.key, label: group.key || (named ? "未分组" : ""), items: group.items }));
}

function decodePath(value) {
  return String(value || "").split("/").map((part) => {
    try { return decodeURIComponent(part); }
    catch { return part; }
  }).join("/");
}

function parseRoute() {
  const raw = decodePath(location.hash.replace(/^#/, ""));
  const slash = raw.indexOf("/");
  const head = (slash === -1 ? raw : raw.slice(0, slash)).toLowerCase();
  const category = CATEGORY_ALIAS[head] || "screens";
  const file = (canvasGroups.has(category) || category === "prd") && slash !== -1 ? raw.slice(slash + 1) : "";
  const params = new URLSearchParams(location.search);
  return { category, file, version: params.get("version") || "", group: params.get("group") || "" };
}

function writeHash(category, file, version, group) {
  const params = new URLSearchParams(location.search);
  if (canvasGroups.has(category) && group) params.set("group", group);
  else params.delete("group");
  if (category === "prd") {
    const id = version || prdVersionId || resolvePrdVersion({ category, file, version: params.get("version") || "" })?.id || "";
    if (id) params.set("version", id);
    else params.delete("version");
  } else {
    params.delete("version");
  }
  const search = params.toString();
  const path = file && (canvasGroups.has(category) || category === "prd") ? file.split("/").map(encodeURIComponent).join("/") : "";
  const next = path ? `#${category}/${path}` : `#${category}`;
  const url = location.pathname + (search ? `?${search}` : "") + next;
  if (location.pathname + location.search + location.hash === url) return;
  if (booting) history.replaceState(null, "", url);
  else history.pushState(null, "", url);
}

function isEmptyCategory(id) {
  if (id === "prototypes") return !prototypeEntry();
  if (canvasGroups.has(id)) return !canvasGroups.get(id).length;
  return list(id).length === 0;
}

function updateTabs(active) {
  for (const category of CATEGORIES) {
    const tab = $("tab-" + category.id);
    if (!tab) continue;
    const selected = category.id === active;
    tab.setAttribute("aria-selected", selected ? "true" : "false");
    tab.tabIndex = selected ? 0 : -1;
    tab.classList.toggle("is-empty", isEmptyCategory(category.id));
  }
  $("stage")?.setAttribute("aria-labelledby", "tab-" + active);
}

function updateChrome(route) {
  updateTabs(route.category);
  const canvas = canvasGroups.has(route.category);
  const picker = $("screen-picker");
  if (picker) picker.hidden = !canvas || screenItems.length === 0;
  const tools = $("canvas-tools");
  if (tools) tools.hidden = viewMode !== "canvas";
  const copy = $("screen-copy-url");
  copy.hidden = !canvas || !selectedScreen();
  copy.dataset.i18nTitle = route.category === "screens" ? "shareHint" : "urlHint";
  copy.title = t(copy.dataset.i18nTitle);
  $("stage")?.classList.toggle("is-dotted", canvas);
  syncPrdVersionControl(route);
}

function selectedScreen() {
  return screenItems.find((item) => item.file === selectedFile) || null;
}

function selectedPrd() {
  return prdHtml.find((item) => item.file === prdSelected) || null;
}

function updateOpen(category) {
  const button = $("open-toolbar");
  const item = canvasGroups.has(category) ? selectedScreen() : category === "prototypes" ? prototypeEntry() : category === "prd" ? selectedPrd() : null;
  button.disabled = !item;
  if (item) button.dataset.href = item.href;
  else delete button.dataset.href;
}

function showEmpty(message) {
  const stage = $("stage");
  stage.classList.add("is-scroll");
  const paragraph = document.createElement("p");
  paragraph.className = "empty-state";
  paragraph.textContent = message;
  stage.append(paragraph);
}

let screensLoad = null;
let screensFadeTimer = 0;
const SCREEN_LOAD_FADE_MS = 180;

function hideScreensRetry() {
  const retry = $("screens-retry");
  if (retry) retry.hidden = true;
}

function hideScreensLoading(immediate) {
  const overlay = $("screens-loading");
  $("stage")?.removeAttribute("aria-busy");
  if (!overlay) return;
  window.clearTimeout(screensFadeTimer);
  if (immediate || overlay.hidden) {
    overlay.hidden = true;
    overlay.classList.remove("is-leaving");
    return;
  }
  overlay.classList.add("is-leaving");
  screensFadeTimer = window.setTimeout(() => {
    overlay.hidden = true;
    overlay.classList.remove("is-leaving");
  }, SCREEN_LOAD_FADE_MS);
}

function showScreensLoading() {
  const overlay = $("screens-loading");
  if (!overlay) return;
  window.clearTimeout(screensFadeTimer);
  overlay.classList.add("is-indeterminate");
  overlay.classList.remove("is-leaving");
  const bar = $("screens-loading-bar");
  if (bar) bar.style.width = "";
  const count = $("screens-loading-count");
  if (count) {
    count.hidden = true;
    count.textContent = "";
  }
  overlay.hidden = false;
  hideScreensRetry();
  $("stage")?.setAttribute("aria-busy", "true");
}

function beginScreensLoading() {
  screensLoad?.abort();
  screensLoad = new AbortController();
  showScreensLoading();
  return screensLoad.signal;
}

function cancelScreensLoading() {
  screensLoad?.abort();
  screensLoad = null;
  hideScreensRetry();
  hideScreensLoading(true);
}

function settleScreensLoading(signal) {
  if (signal.aborted) return;
  hideScreensRetry();
  hideScreensLoading(false);
}

function failScreensLoading(signal) {
  if (signal.aborted) return;
  hideScreensLoading(false);
  const retry = $("screens-retry");
  if (retry) retry.hidden = false;
}

function updateScreensProgress(signal, detail) {
  if (signal.aborted || !detail) return;
  const overlay = $("screens-loading");
  const bar = $("screens-loading-bar");
  const count = $("screens-loading-count");
  if (!overlay || !bar || !count) return;
  if (detail.indeterminate || !(detail.total > 0)) {
    overlay.classList.add("is-indeterminate");
    bar.style.width = "";
    count.hidden = true;
    return;
  }
  overlay.classList.remove("is-indeterminate");
  const ratio = Math.max(0, Math.min(1, detail.settled / detail.total));
  bar.style.width = (ratio * 100) + "%";
  count.hidden = false;
  count.textContent = detail.loaded + " / " + detail.total + " screens loaded";
  if (detail.failed) count.textContent += ", " + detail.failed + " failed";
}

function teardown() {
  shareStatus("share-status", "");
  cancelScreensLoading();
  controller?.destroy();
  controller = null;
  viewMode = "";
  prdFrame = null;
  prdHtml = [];
  prdSelected = "";
  for (const observer of componentObservers) observer.disconnect();
  componentObservers = [];
  const stage = $("stage");
  stage.replaceChildren();
  stage.classList.remove("is-scroll");
  $("canvas-tools").hidden = true;
  const dialog = $("prompt-dialog");
  if (dialog?.open) dialog.close();
}

function syncPicker() {
  const picker = $("screen-picker");
  const signature = screenItems.map((item) => item.file).join("\n");
  if (picker.dataset.signature !== signature) {
    picker.replaceChildren();
    for (const item of screenItems) {
      const option = document.createElement("option");
      option.value = item.file;
      option.textContent = item.label || item.file;
      picker.append(option);
    }
    picker.dataset.signature = signature;
  }
  if (selectedFile) picker.value = selectedFile;
}

function markFallback() {
  for (const card of document.querySelectorAll(".fallback-card")) {
    card.classList.toggle("is-current", card.dataset.file === selectedFile);
  }
}

function applyScreenSelection(category, file) {
  selectedFile = screenItems.some((item) => item.file === file) ? file : screenItems[0]?.file || "";
  const selected = selectedScreen();
  setPageName(category, selected?.label);
  syncPicker();
  controller?.select(selectedFile);
  markFallback();
  updateOpen(category);
}

function annotationPin(parent, note, index, name) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "annotation-pin";
  button.textContent = "i";
  button.setAttribute("aria-label", name + " · 注释 " + (index + 1));
  const popup = document.createElement("div");
  popup.className = "annotation-text";
  popup.popover = "auto";
  popup.textContent = note.text;
  button.popoverTargetElement = popup;
  parent.append(button, popup);
  return button;
}

function mountCanvasAnnotations(viewer, signal) {
  const pins = [];
  const items = new Map(screenItems.map(item => [item.file, item]));
  for (const board of viewer.getArtboards()) {
    const item = items.get(board.id);
    for (const [index, note] of (item?.annotations || []).entries()) {
      pins.push({
        button: annotationPin(viewer, note, index, board.name),
        x: board.x + board.width * note.x / 100,
        y: board.y + ARTBOARD_LABEL_HEIGHT + board.height * note.y / 100,
      });
    }
  }
  viewer.addEventListener("view", ({ detail: { panX, panY, zoom } }) => {
    for (const pin of pins) {
      pin.button.style.left = panX + pin.x * zoom + "px";
      pin.button.style.top = panY + pin.y * zoom + "px";
    }
  }, { signal });
}

function mountFallback(showPrompt) {
  const signal = beginScreensLoading();
  const progress = { loaded: 0, failed: 0, settled: 0, total: screenItems.length };
  updateScreensProgress(signal, progress);
  let paint = 0;
  const timeout = setTimeout(() => failScreensLoading(signal), 20000);
  signal.addEventListener("abort", () => {
    clearTimeout(timeout);
    cancelAnimationFrame(paint);
  }, { once: true });
  const stage = $("stage");
  stage.classList.add("is-scroll");
  const note = document.createElement("p");
  note.className = "canvas-note";
  note.textContent = "当前浏览器不支持 HTML-in-Canvas，已改用 iframe 排列这些页面。";
  const list = document.createElement("div");
  list.className = "fallback-list";
  let posterRow;
  for (const item of screenItems) {
    const card = document.createElement("article");
    card.className = "fallback-card";
    card.dataset.file = item.file;
    const titleBar = document.createElement("div");
    titleBar.className = "fallback-title";
    const title = document.createElement("h3");
    title.textContent = screenChromeName(item.label || item.file, projectChromeName());
    titleBar.append(title);
    if (showPrompt) titleBar.append(screenPromptButton({ id: item.file, src: item.href }));
    const frame = document.createElement("iframe");
    frame.title = item.label || item.file;
    frame.style.width = Number(item.width) + "px";
    frame.style.height = Number(item.height) + "px";
    let settled = false;
    function finish(status) {
      if (settled || signal.aborted || status === "loading") return;
      settled = true;
      progress[status === "ready" ? "loaded" : "failed"]++;
      progress.settled++;
      updateScreensProgress(signal, progress);
      if (progress.settled === progress.total) {
        clearTimeout(timeout);
        paint = requestAnimationFrame(() => {
          paint = requestAnimationFrame(() => settleScreensLoading(signal));
        });
      }
    }
    frame.addEventListener("load", async () => {
      if (!settled) finish(await frameLoadStatus(frame, signal));
    }, { signal });
    frame.addEventListener("error", () => finish("error"), { signal });
    frame.src = item.href;
    const preview = document.createElement("div");
    preview.className = "annotated-frame";
    preview.append(frame);
    for (const [index, note] of (item.annotations || []).entries()) {
      const pin = annotationPin(preview, note, index, title.textContent);
      pin.style.left = note.x + "%";
      pin.style.top = note.y + "%";
    }
    card.append(titleBar, preview);
    if (item.description) {
      const caption = document.createElement("p");
      caption.className = "fallback-description";
      caption.style.width = Number(item.width) + "px";
      caption.textContent = item.description;
      card.append(caption);
    }
    if (item.poster) {
      if (posterRow?.dataset.number !== String(item.order)) {
        posterRow = document.createElement("div");
        posterRow.className = "poster-row";
        posterRow.dataset.number = item.order;
        list.append(posterRow);
      }
      posterRow.append(card);
    } else list.append(card);
  }
  stage.append(note, list);
}

function resetScreensView(viewer) {
  viewer.resetView();
  viewer.setZoom(0.8);
}

function mountScreens({ category, file }, group) {
  const label = categoryLabel(category);
  const showPrompt = category === "screens";
  screenItems = group?.items || [];
  if (screenItems.length === 0) {
    viewMode = category + "-empty";
    setPageName(category);
    showEmpty("这个分类还没有设计页面。");
    updateOpen(category);
    return;
  }
  const initial = screenItems.some((item) => item.file === file) ? file : screenItems[0].file;
  selectedFile = initial;
  document.querySelector(".screens-loading-title").textContent = "Loading " + label;
  if (supportsHtmlInCanvas()) {
    const viewer = document.createElement("html-canvas");
    let failed = false;
    const signal = beginScreensLoading();
    viewer.setAttribute("aria-label", label);
    viewer.setAttribute("render-mode", "cached");
    viewer.addEventListener("view", (event) => {
      $("zoom-readout").textContent = Math.round(event.detail.zoom * 100) + "%";
    }, { signal });
    viewer.addEventListener("loadingstart", (event) => updateScreensProgress(signal, event.detail), { signal });
    viewer.addEventListener("loadingprogress", (event) => updateScreensProgress(signal, event.detail), { signal });
    viewer.addEventListener("ready", () => settleScreensLoading(signal), { signal });
    viewer.addEventListener("error", (event) => {
      if (event.detail?.reason === "timeout") failScreensLoading(signal);
    }, { signal });
    viewer.addEventListener("unsupported", () => {
      failed = true;
    }, { signal });
    try {
      viewer.setArtboards(screenItems.map((item) => ({
        id: item.file,
        name: screenChromeName(item.label || item.file, projectChromeName()),
        rowKey: item.poster ? item.order : undefined,
        description: item.description || "",
        src: item.href,
        width: item.width,
        height: item.height,
      })));
      if (showPrompt) viewer.setActions([{ id: "copy-prompt", create: screenPromptButton }]);
      viewer.select(selectedFile);
      $("stage").append(viewer);
      controller = failed ? null : viewer;
      if (controller) {
        mountCanvasAnnotations(viewer, signal);
        if (screenItems.some(item => item.poster)) controller.fitAll();
        else if (screenItems.length === 1) controller.centerActualSize();
        else controller.fitWidth();
      } else viewer.remove();
    } catch {
      viewer.remove();
      controller = null;
    }
  }
  if (controller) viewMode = "canvas";
  else {
    mountFallback(showPrompt);
    viewMode = "fallback";
  }
  applyScreenSelection(category, selectedFile);
}

function mountIframe(className, item, fallbackTitle) {
  const frame = document.createElement("iframe");
  frame.className = className;
  frame.title = item.label || fallbackTitle;
  frame.src = item.href;
  return frame;
}

function mountPrototype() {
  viewMode = "prototypes";
  const entry = prototypeEntry();
  setPageName("prototypes", entry?.label);
  updateOpen("prototypes");
  if (!entry) {
    showEmpty("还没有原型入口。默认文件是 prototypes/index.html。");
    return;
  }
  $("stage").append(mountIframe("prototype-frame", entry, "Prototype"));
}

function formatSize(bytes) {
  const size = Number(bytes);
  if (!Number.isFinite(size) || size < 0) return "";
  if (size < 1024) return `${size} B`;
  const units = ["KB", "MB", "GB"];
  let value = size / 1024;
  let unit = units[0];
  for (let index = 0; index < units.length; index += 1) {
    unit = units[index];
    if (value < 1024 || index === units.length - 1) break;
    value /= 1024;
  }
  const rounded = value >= 10 ? value.toFixed(0) : value.toFixed(1);
  return `${rounded.replace(/\.0$/, "")} ${unit}`;
}

function prdTypeLabel(item) {
  const labels = { markdown: "Markdown", pdf: "PDF", word: "Word", excel: "Excel", presentation: "PowerPoint", text: "TXT" };
  if (labels[item.kind]) return labels[item.kind];
  const extension = String(item.file || "").split(".").pop();
  return extension && extension !== item.file ? extension.toUpperCase() : "File";
}

function fileIcon() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("file-icon");
  const page = document.createElementNS(svg.namespaceURI, "path");
  page.setAttribute("d", "M4 1.5h5.2L12.5 4.8V14.5H4z");
  page.setAttribute("fill", "none");
  page.setAttribute("stroke", "currentColor");
  page.setAttribute("stroke-width", "1.2");
  page.setAttribute("stroke-linejoin", "round");
  const fold = document.createElementNS(svg.namespaceURI, "path");
  fold.setAttribute("d", "M9.2 1.7V4.8H12.3");
  fold.setAttribute("fill", "none");
  fold.setAttribute("stroke", "currentColor");
  fold.setAttribute("stroke-width", "1.2");
  fold.setAttribute("stroke-linejoin", "round");
  svg.append(page, fold);
  return svg;
}

function downloadName(item) {
  const name = typeof item.filename === "string" ? item.filename : "";
  if (!name || name.includes("/") || name.includes("\\") || name === "." || name === "..") return "";
  return name;
}

async function saveFile(item, button) {
  const filename = downloadName(item);
  if (!filename || !isDrawableHref(item.href) || button.dataset.saving === "1") return;
  button.dataset.saving = "1";
  button.disabled = true;
  try {
    const response = await fetch(item.href, { credentials: "same-origin" });
    if (!response.ok) throw new Error(String(response.status));
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    button.textContent = "下载";
  } catch {
    button.textContent = "失败";
  } finally {
    button.disabled = false;
    delete button.dataset.saving;
  }
}

function appendPreviewFile(row, item) {
  const link = document.createElement("a");
  link.setAttribute("href", item.href);
  link.target = "_blank";
  link.rel = "noopener";
  const name = document.createElement("span");
  name.className = "file-name";
  name.textContent = item.label || item.file;
  const kind = document.createElement("span");
  kind.className = "file-type";
  kind.textContent = typeLabel(item);
  link.append(name, kind);
  row.append(link);
}

function appendPrdFile(row, item) {
  const line = document.createElement("div");
  line.className = "file-row";
  const name = document.createElement("button");
  name.type = "button";
  name.className = "file-name";
  name.textContent = item.filename || item.label || item.file;
  const kind = document.createElement("span");
  kind.className = "file-type";
  kind.append(fileIcon(), document.createTextNode(prdTypeLabel(item)));
  const size = document.createElement("span");
  size.className = "file-size";
  size.textContent = formatSize(item.size);
  const save = document.createElement("button");
  save.type = "button";
  save.className = "btn";
  save.textContent = "下载";
  const start = () => saveFile(item, save);
  name.addEventListener("click", start);
  save.addEventListener("click", start);
  line.append(name, kind, size, save);
  row.append(line);
}

function prdVersions() {
  const value = catalog?.prdVersions;
  if (!Array.isArray(value)) return [];
  return value.filter((item) => item && typeof item.id === "string" && item.id && typeof item.version === "string");
}

function matchPrdVersion(versions, requested) {
  const name = String(requested || "").trim();
  if (!name) return null;
  return versions.find((item) => item.id === name)
    || versions.find((item) => item.version === name)
    || versions.find((item) => item.id.toLowerCase() === name.toLowerCase())
    || versions.find((item) => item.version.toLowerCase() === name.toLowerCase())
    || null;
}

function resolvePrdVersion(route) {
  const versions = prdVersions();
  if (!versions.length) return null;
  const requested = String(route?.version || "").trim();
  if (requested) return matchPrdVersion(versions, requested) || versions.find((item) => item.latest) || versions[0];
  const file = String(route?.file || "");
  if (file) {
    const item = list("prd").find((entry) => entry.file === file);
    const hit = item && versions.find((entry) => entry.id === (item.version || "legacy"));
    if (hit) return hit;
  }
  return versions.find((item) => item.latest) || versions[0];
}

function prdItems(versionId) {
  const items = list("prd");
  if (!prdVersions().length || !versionId) return items;
  return items.filter((item) => (item.version || "legacy") === versionId);
}

function prdPageRank(file) {
  const base = String(file || "").split("/").pop();
  if (base === "index.html") return 0;
  if (/^index\.html?$/i.test(base)) return 1;
  return 2;
}

function orderedPrdPages(items) {
  return items.slice().sort((left, right) => prdPageRank(left.file) - prdPageRank(right.file) || left.file.localeCompare(right.file, "en"));
}

function prdOptionLabel(item) {
  const name = item.filename || item.label || item.file;
  return item.section ? `${item.section} / ${name}` : name;
}

function preferredPrdFile(file) {
  if (file && prdHtml.some((item) => item.file === file)) return file;
  const entry = typeof catalog?.prdEntry === "string" ? catalog.prdEntry : "";
  if (entry && prdHtml.some((item) => item.file === entry)) return entry;
  return prdHtml[0]?.file || "";
}

function applyPrdSelection(file) {
  if (prdHtml.length === 0) {
    setPageName("prd");
    updateOpen("prd");
    return;
  }
  prdSelected = preferredPrdFile(file);
  const selected = selectedPrd();
  setPageName("prd", selected?.filename || selected?.label);
  const picker = $("prd-picker");
  if (picker && picker.value !== prdSelected) picker.value = prdSelected;
  if (prdFrame && selected && prdFrame.dataset.file !== selected.file) {
    prdFrame.dataset.file = selected.file;
    prdFrame.title = selected.filename || selected.label || "PRD";
    prdFrame.src = selected.href;
  }
  updateOpen("prd");
}

function renderFileList(items, mode) {
  const root = document.createElement("div");
  root.className = "file-list";
  for (const group of groupItems(items)) {
    const section = document.createElement("section");
    section.className = "file-group";
    const headingText = mode === "prd" ? group.key : group.label;
    if (headingText) {
      const heading = document.createElement("h3");
      heading.textContent = headingText;
      section.append(heading);
    }
    const files = document.createElement("ul");
    for (const item of group.items) {
      const row = document.createElement("li");
      if (mode === "prd") appendPrdFile(row, item);
      else appendPreviewFile(row, item);
      files.append(row);
    }
    section.append(files);
    root.append(section);
  }
  return root;
}

function mountFiles(category) {
  viewMode = category;
  const items = list(category);
  setPageName(category);
  updateOpen(category);
  if (items.length === 0) {
    showEmpty("这个分类还没有设计文件。");
    return;
  }
  const stage = $("stage");
  stage.classList.add("is-scroll");
  stage.append(renderFileList(items, "preview"));
}

function componentSizeText(width, height) {
  return Math.round(width) + " × " + Math.ceil(height);
}

function readComponentBox(frame, doc) {
  const first = measureComponent(doc);
  if (first && first.height > 0.5) return first;
  const previous = frame.style.height;
  frame.style.height = "240px";
  const second = measureComponent(doc);
  if (second && second.height > 0.5) return second;
  frame.style.height = previous;
  return null;
}

function applyComponentBox(frame, sizeLabel, box) {
  const height = Math.max(1, Math.ceil(box.height));
  const label = componentSizeText(box.width, box.height);
  frame.style.height = height + "px";
  sizeLabel.textContent = label;
}

function watchComponent(frame, doc, sizeLabel, elements) {
  const previous = frame._componentObserver;
  if (previous) {
    previous.disconnect();
    componentObservers = componentObservers.filter((item) => item !== previous);
  }
  const Observer = doc.defaultView?.ResizeObserver;
  if (typeof Observer !== "function") return;
  const observer = new Observer(() => {
    if (!frame.isConnected) {
      observer.disconnect();
      return;
    }
    const box = measureComponent(doc);
    if (!box || box.height <= 0.5) return;
    const height = Math.max(1, Math.ceil(box.height));
    const label = componentSizeText(box.width, box.height);
    if (frame.style.height === height + "px" && sizeLabel.textContent === label) return;
    applyComponentBox(frame, sizeLabel, box);
  });
  frame._componentObserver = observer;
  componentObservers.push(observer);
  for (const element of elements) observer.observe(element);
}

function fitComponentFrame(frame, sizeLabel) {
  const doc = frame.contentDocument;
  if (!doc || !frame.isConnected) return;
  const box = readComponentBox(frame, doc);
  if (!box) return;
  applyComponentBox(frame, sizeLabel, box);
  watchComponent(frame, doc, sizeLabel, box.elements);
}

function componentNotes(doc, source) {
  const notes = document.createElement("div");
  notes.className = "component-notes";
  const meta = name => doc.querySelector(`meta[name="${name}"]`)?.content;
  const description = document.createElement("p");
  description.textContent = meta("description") || "";
  const fields = document.createElement("dl");
  for (const [label, value] of [
    ["Variants", meta("odp-variants")],
    ["States", meta("odp-states")],
    ["Public API", meta("odp-api")],
    ["Source", source],
  ]) {
    if (!value) continue;
    const term = document.createElement("dt");
    const definition = document.createElement("dd");
    term.textContent = label;
    definition.textContent = value;
    fields.append(term, definition);
  }
  notes.append(description, fields);
  const usage = doc.querySelector("template#usage")?.innerHTML.trim();
  if (usage) {
    const label = document.createElement("h4");
    label.textContent = "Usage";
    const sample = document.createElement("pre");
    sample.textContent = usage;
    notes.append(label, sample);
  }
  return notes;
}

function componentCard(item) {
  const source = item.componentSource;
  const frameSize = previewFrameSize(item);
  const card = document.createElement("article");
  card.className = "component-card";
  const bar = document.createElement("div");
  bar.className = "component-bar";
  const title = document.createElement("h3");
  title.textContent = item.label || item.file;
  const sizeLabel = document.createElement("p");
  sizeLabel.className = "component-size";
  if (frameSize.configured) sizeLabel.textContent = frameSize.width + " × " + frameSize.height;
  const open = document.createElement("button");
  open.type = "button";
  open.className = "btn";
  open.textContent = "在新窗口打开";
  if (isDrawableHref(item.href)) {
    open.addEventListener("click", () => window.open(item.href, "_blank", "noopener"));
  } else {
    open.disabled = true;
  }
  bar.append(title, sizeLabel, open);
  const preview = document.createElement("div");
  preview.className = "component-preview";
  const frame = document.createElement("iframe");
  frame.className = "component-frame";
  frame.title = item.label || item.file;
  frame.setAttribute("scrolling", "no");
  frame.style.width = frameSize.width + "px";
  frame.style.height = frameSize.height + "px";
  frame.src = item.href;
  if (source || !frameSize.configured) {
    frame.addEventListener("load", () => {
      if (!frame.isConnected) return;
      if (source && frame.contentDocument) {
        card.querySelector(".component-notes")?.remove();
        card.append(componentNotes(frame.contentDocument, source));
      }
      if (frameSize.configured) return;
      requestAnimationFrame(() => {
        if (frame.isConnected) fitComponentFrame(frame, sizeLabel);
      });
    });
  }
  preview.append(frame);
  if (source) card.classList.add("is-versioned");
  card.append(bar, preview);
  return card;
}

function renderComponentGallery(items) {
  const root = document.createElement("div");
  root.className = "component-gallery";
  const versions = new Map();
  const other = [];
  for (const item of items) {
    if (!item.componentSource) {
      other.push(item);
      continue;
    }
    const version = item.componentVersion;
    if (!versions.has(version)) versions.set(version, []);
    versions.get(version).push(item);
  }
  for (const [version, entries] of versions) {
    const nav = document.createElement("nav");
    nav.className = "component-nav";
    const heading = document.createElement("h2");
    heading.textContent = `Component Version ${version}`;
    nav.setAttribute("aria-label", heading.textContent);
    nav.append(heading);
    root.append(nav);
    for (const item of entries) {
      const card = componentCard(item);
      const jump = document.createElement("button");
      jump.type = "button";
      jump.className = "btn";
      jump.textContent = item.label;
      jump.addEventListener("click", () => {
        card.scrollIntoView({ block: "start" });
        card.querySelector("iframe").focus({ preventScroll: true });
      });
      nav.append(jump);
      root.append(card);
    }
  }
  if (versions.size && other.length) {
    const heading = document.createElement("h2");
    heading.textContent = "Other previews";
    root.append(heading);
  }
  for (const item of other) root.append(componentCard(item));
  return root;
}

function mountComponents() {
  viewMode = "components";
  const items = list("components");
  setPageName("components");
  updateOpen("components");
  if (items.length === 0) {
    showEmpty("这个分类还没有设计文件。");
    return;
  }
  const html = items.filter((item) => item.kind === "html");
  const rest = items.filter((item) => item.kind !== "html");
  const stage = $("stage");
  stage.classList.add("is-scroll");
  if (html.length) stage.append(renderComponentGallery(html));
  if (rest.length) stage.append(renderFileList(rest, "preview"));
}

function closePrdVersionMenu() {
  const menu = $("prd-version-menu");
  const button = $("prd-version-button");
  if (menu) menu.hidden = true;
  if (button) button.setAttribute("aria-expanded", "false");
}

function syncPrdVersionControl(route) {
  const box = $("prd-version");
  if (!box) return;
  const versions = prdVersions();
  const show = route.category === "prd" && versions.length > 0;
  box.hidden = !show;
  if (!show) {
    closePrdVersionMenu();
    return;
  }
  const current = versions.find((item) => item.id === prdVersionId) || resolvePrdVersion(route) || versions[0];
  const label = $("prd-version-current");
  const date = $("prd-version-date");
  const badge = $("prd-version-badge");
  const button = $("prd-version-button");
  if (label) label.textContent = current.version || current.id;
  if (date) {
    date.textContent = current.date || "";
    date.hidden = !current.date;
  }
  if (badge) badge.hidden = !current.latest;
  if (button) {
    if (current.changelog) button.title = current.changelog;
    else button.removeAttribute("title");
  }
  const menu = $("prd-version-menu");
  if (!menu) return;
  menu.replaceChildren();
  for (const item of versions) {
    const option = document.createElement("button");
    option.type = "button";
    option.className = "prd-version-option";
    option.role = "option";
    option.dataset.id = item.id;
    option.setAttribute("aria-selected", item.id === current.id ? "true" : "false");
    const line = document.createElement("span");
    line.className = "prd-version-option-line";
    const name = document.createElement("span");
    name.className = "prd-version-name";
    name.textContent = item.version || item.id;
    line.append(name);
    if (item.latest) {
      const mark = document.createElement("span");
      mark.className = "prd-version-badge";
      setMessage(mark, "latest");
      line.append(mark);
    }
    if (item.date) {
      const when = document.createElement("span");
      when.className = "prd-version-date";
      when.textContent = item.date;
      line.append(when);
    }
    option.append(line);
    if (item.changelog) {
      const note = document.createElement("span");
      note.className = "prd-version-changelog";
      note.textContent = item.changelog;
      option.append(note);
    }
    option.addEventListener("click", () => {
      closePrdVersionMenu();
      if (option.dataset.id === prdVersionId) return;
      const html = orderedPrdPages(prdItems(option.dataset.id).filter((entry) => entry.kind === "html"));
      writeHash("prd", html[0]?.file || "", option.dataset.id);
      render();
    });
    menu.append(option);
  }
}

function mountPrd(route) {
  viewMode = "prd";
  const file = route.file || "";
  const version = resolvePrdVersion(route);
  prdVersionId = version?.id || "";
  const items = prdItems(prdVersionId);
  prdHtml = orderedPrdPages(items.filter((item) => item.kind === "html"));
  const attachments = items.filter((item) => item.kind !== "html");
  if (file && !items.some((item) => item.file === file)) {
    const wasBooting = booting;
    booting = true;
    writeHash("prd", prdHtml[0]?.file || "", prdVersionId);
    booting = wasBooting;
  }
  if (prdHtml.length === 0 && attachments.length === 0) {
    setPageName("prd");
    showEmpty("还没有 PRD 文件。");
    updateOpen("prd");
    return;
  }
  if (prdHtml.length === 0) {
    setPageName("prd");
    updateOpen("prd");
    const stage = $("stage");
    stage.classList.add("is-scroll");
    stage.append(renderFileList(attachments, "prd"));
    return;
  }
  const stage = $("stage");
  const view = document.createElement("div");
  view.className = "prd-view";
  prdSelected = preferredPrdFile(file);
  const selected = selectedPrd();
  if (prdHtml.length > 1) {
    const bar = document.createElement("div");
    bar.className = "prd-switch";
    const picker = document.createElement("select");
    picker.id = "prd-picker";
    picker.setAttribute("aria-label", "PRD 文档");
    for (const item of prdHtml) {
      const option = document.createElement("option");
      option.value = item.file;
      option.textContent = prdOptionLabel(item);
      picker.append(option);
    }
    picker.value = prdSelected;
    picker.addEventListener("change", () => {
      writeHash("prd", picker.value, prdVersionId);
      applyPrdSelection(picker.value);
    });
    bar.append(picker);
    view.append(bar);
  }
  prdFrame = mountIframe("prd-frame", selected, "PRD");
  prdFrame.dataset.file = selected.file;
  prdFrame.title = selected.filename || selected.label || "PRD";
  view.append(prdFrame);
  if (attachments.length) {
    const box = document.createElement("section");
    box.className = "prd-attachments";
    const heading = document.createElement("h2");
    heading.textContent = "附件";
    box.append(heading, renderFileList(attachments, "prd"));
    view.append(box);
  }
  stage.append(view);
  applyPrdSelection(prdSelected);
}

function mount(route, group) {
  teardown();
  if (canvasGroups.has(route.category)) mountScreens(route, group);
  else if (route.category === "prototypes") mountPrototype();
  else if (route.category === "prd") mountPrd(route);
  else if (route.category === "components") mountComponents();
  else mountFiles(route.category);
}

function sameView(route, group) {
  if (canvasGroups.has(route.category)) {
    if (!group) return viewMode === route.category + "-empty";
    return (viewMode === "canvas" || viewMode === "fallback") && screenItems === group.items;
  }
  return viewMode === route.category;
}

function syncGroupButtons(category) {
  const nav = $("screen-groups");
  if (nav.dataset.category === category) return;
  nav.dataset.category = category;
  nav.replaceChildren();
  for (const group of canvasGroups.get(category) || []) {
    const button = $("screen-group-option").content.firstElementChild.cloneNode(true);
    button.dataset.group = group.id;
    button.title = group.label;
    button.querySelector(".group-name").textContent = group.label;
    button.querySelector(".group-count").textContent = group.items.length;
    button.addEventListener("click", () => {
      if (button.hasAttribute("aria-current")) return;
      writeHash(category, "", "", group.id);
      render();
    });
    nav.append(button);
  }
}

function render() {
  const route = parseRoute();
  const group = resolveScreenGroup(route);
  syncGroupButtons(route.category);
  $("screen-sidebar").hidden = !group;
  for (const button of $("screen-groups").children) {
    if (button.dataset.group === group?.id) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  }
  const version = route.category === "prd" ? resolvePrdVersion(route) : null;
  const versionChanged = Boolean(version && version.id !== prdVersionId);
  if (sameView(route, group) && !versionChanged) {
    if (canvasGroups.has(route.category)) applyScreenSelection(route.category, route.file);
    if (route.category === "prd") applyPrdSelection(route.file);
    updateChrome(route);
    return;
  }
  mount(route, group);
  updateChrome(route);
}

const route = parseRoute();
const head = location.hash.replace(/^#/, "").split("/")[0].toLowerCase();
if (head !== route.category || !location.hash) {
  writeHash(route.category, route.file, route.version, route.group);
}
if (parseRoute().category === "prd") {
  const opened = parseRoute();
  const version = resolvePrdVersion(opened);
  if (version && opened.version !== version.id) writeHash("prd", opened.file, version.id);
}
booting = false;

$("group-toggle").addEventListener("click", () => {
  const list = $("screen-groups");
  const toggle = $("group-toggle");
  list.hidden = !list.hidden;
  toggle.setAttribute("aria-expanded", String(!list.hidden));
  toggle.title = list.hidden ? "Expand Page Groups" : "Collapse Page Groups";
  toggle.setAttribute("aria-label", toggle.title);
});

for (const button of document.querySelectorAll(".viewer-tabs .tab")) {
  button.addEventListener("click", () => {
    writeHash(button.dataset.category, "");
    render();
  });
}
$("prd-version-button")?.addEventListener("click", () => {
  const menu = $("prd-version-menu");
  const button = $("prd-version-button");
  if (!menu || !button || $("prd-version")?.hidden) return;
  const open = menu.hidden;
  menu.hidden = !open;
  button.setAttribute("aria-expanded", open ? "true" : "false");
});
document.addEventListener("click", (event) => {
  const box = $("prd-version");
  if (!box || box.hidden || box.contains(event.target)) return;
  closePrdVersionMenu();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closePrdVersionMenu();
});
$("screen-picker").addEventListener("change", () => {
  const file = $("screen-picker").value;
  const { category } = parseRoute();
  writeHash(category, file);
  applyScreenSelection(category, file);
});
$("screens-retry-button")?.addEventListener("click", () => {
  if (!canvasGroups.has(parseRoute().category)) return;
  viewMode = "";
  render();
});
$("fit").addEventListener("click", () => controller?.fitAll());
$("screen-copy-url").addEventListener("click", () => {
  const item = selectedScreen();
  if (!item) return;
  // Marketing assets stay behind the portal login.
  const getUrl = parseRoute().category === "screens"
    ? () => screenShare(item)
    : async () => screenFileUrl(item.href, location.href);
  copyFrom($("screen-copy-url"), getUrl, "copyUrl", "share-status");
});
$("reset").addEventListener("click", () => {
  if (controller) resetScreensView(controller);
});
$("open-toolbar").addEventListener("click", () => {
  const href = $("open-toolbar").dataset.href || "";
  if (!isDrawableHref(href)) return;
  window.open(href, "_blank", "noopener");
});
$("prompt-close").addEventListener("click", () => {
  const dialog = $("prompt-dialog");
  if (dialog?.open) dialog.close();
});
$("prompt-dialog").addEventListener("close", () => {
  promptItem = null;
  controller?.setGeometrySuspended(false);
});
for (const [id, label] of [["prompt-copy", "copyPrompt"], ["prompt-copy-url", "copyUrl"]]) {
  $(id).addEventListener("click", () => copyFrom($(id), async () => {
    const dialog = $("prompt-dialog");
    const item = promptItem;
    const field = $("prompt-text");
    if (id === "prompt-copy" && !dialog.dataset.url) return field.value;
    const url = await screenShare(item);
    if (!dialog.open || promptItem !== item) throw new Error("当前画板已切换。");
    if (dialog.dataset.url) field.value = field.value.replaceAll(dialog.dataset.url, () => url);
    dialog.dataset.url = url;
    if (id === "prompt-copy-url") return url;
    if (!field.value.includes(url)) field.value += "\n\nHTML 设计稿地址：\n" + url;
    return field.value;
  }, label, "prompt-status"));
}
window.addEventListener("hashchange", render);
window.addEventListener("popstate", render);
render();
