import path from "node:path";
import { prdDownloadExtensions } from "./prd-http.mjs";
import { encodePath, isHtml } from "./preview-files.mjs";

const previewExtensions = new Set(["html", "htm", "svg", "png", "jpg", "jpeg", "webp", "gif", "avif", "mp4", "webm", "pdf"]);
const storeCategories = ["app-store", "google-play"];
const configKeys = ["screens", "prototypes", "components", ...storeCategories, "ads"];
const prdAssetExtensions = new Set([
  "css", "js", "mjs", "map", "json", "svg", "webmanifest",
  "png", "jpg", "jpeg", "gif", "webp", "avif", "ico", "bmp", "apng",
  "woff", "woff2", "ttf", "otf", "eot",
  "mp3", "wav", "ogg", "mp4", "webm",
]);

export const DEVICES = {
  mobile: { width: 390, height: 844 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1440, height: 900 },
};

export function catalogGroup(stripped) {
  if (stripped.startsWith("marketing/app-store/")) return "app-store";
  if (stripped.startsWith("marketing/google-play/")) return "google-play";
  if (stripped.startsWith("marketing/ads/")) return "ads";
  if (stripped.startsWith("components/")) return "components";
  if (stripped.startsWith("prototypes/")) return "prototypes";
  if (stripped.startsWith("screens/")) return "screens";
  return null;
}

export function assetKind(extension) {
  const ext = String(extension || "").toLowerCase();
  if (ext === "html" || ext === "htm") return "html";
  if (ext === "mp4" || ext === "webm") return "video";
  if (ext === "pdf") return "pdf";
  if (["svg", "png", "jpg", "jpeg", "webp", "gif", "avif"].includes(ext)) return "image";
  return "file";
}

export function readableLabel(file, title) {
  const base = String(file || "").split("/").pop().replace(/\.[^.]+$/i, "");
  const cleaned = cleanText(title);
  if (cleaned && cleaned.toLowerCase() !== base.toLowerCase()) return cleaned;
  const words = base.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  if (!words) return base || String(file || "");
  return words.replace(/\p{L}[\p{L}\p{N}]*/gu, (word) => {
    const lower = word.toLowerCase();
    if (word !== lower && word !== word.toUpperCase()) return word;
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  });
}

function cleanText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
}

// Keep the 240 cap aligned with ARTBOARD_DESCRIPTION_LIMIT in the canvas.
function cleanDescription(value) {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, 240);
}

function finiteSize(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 200 || number > 4000) return 0;
  return Math.round(number);
}

// Component previews can be shorter than a screen. Screen artboards keep the 200px floor.
function componentSize(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 1 || number > 4000) return 0;
  return Math.round(number);
}

// A project may name its opening design in <meta name="opendesignportal-default">.
// The workbench index itself is never a valid target.
export function normalizeSpecified(value) {
  if (typeof value !== "string") return "";
  let file = value.trim();
  if (!file || /[\0\\]/.test(file) || /^[a-z][a-z0-9+.-]*:/i.test(file) || file.startsWith("//") || file.startsWith("/")) return "";
  while (file.startsWith("./")) file = file.slice(2);
  if (file.toLowerCase().startsWith("preview/")) file = file.slice("preview/".length);
  const parts = file.split("/");
  if (parts.some((part) => !part || part === "." || part === "..")) return "";
  if (/^index\.html?$/i.test(file)) return "";
  return file;
}

export function inferDevice(file) {
  const pathName = String(file || "").toLowerCase();
  if (/(^|[^\p{L}\p{N}])(desktop|wide)([^\p{L}\p{N}]|$)/u.test(pathName)) return "desktop";
  if (/(^|[^\p{L}\p{N}])(tablet|ipad)([^\p{L}\p{N}]|$)/u.test(pathName)) return "tablet";
  return "mobile";
}

export function pageSection(file) {
  const parts = String(file || "").split("/").filter(Boolean);
  let index = 0;
  if (parts[index] === "synced") index += 1;
  if (parts[index] === "preview") index += 1;
  const head = parts[index];
  if (head === "marketing") index += 2;
  else if (head === "screens" || head === "prototypes" || head === "components") index += 1;
  return parts.slice(index, -1).map((dir) => readableLabel(dir + ".html", "")).join(" / ");
}

export function parsePageConfig(raw) {
  if (!raw) return null;
  if (typeof raw === "object") return raw;
  try { return JSON.parse(raw); }
  catch { return null; }
}

export function pageOverrides(config) {
  const map = new Map();
  if (!config || typeof config !== "object" || Array.isArray(config)) return map;
  for (const key of configKeys) {
    const entries = Array.isArray(config[key]) ? config[key] : [];
    entries.forEach((entry, index) => {
      if (!entry || typeof entry !== "object") return;
      const file = normalizeSpecified(String(entry.file || entry.path || ""));
      if (!file || map.has(file)) return;
      const order = Number(entry.order);
      const device = String(entry.device || "").toLowerCase();
      const hasSection = entry.group != null || entry.section != null;
      const readSize = key === "components" ? componentSize : finiteSize;
      map.set(file, {
        annotations: Array.isArray(entry.annotations) ? entry.annotations.filter(note =>
          Number.isFinite(note?.x) && note.x >= 0 && note.x <= 100 &&
          Number.isFinite(note.y) && note.y >= 0 && note.y <= 100 &&
          typeof note.text === "string" && note.text.trim()
        ).map(({ x, y, text }) => ({ x, y, text: text.trim() })) : [],
        label: cleanText(entry.label || ""),
        description: cleanDescription(entry.description),
        section: hasSection ? cleanText(entry.group ?? entry.section) : null,
        order: Number.isFinite(order) ? order : index,
        device: DEVICES[device] ? device : "",
        width: readSize(entry.width),
        height: readSize(entry.height),
      });
    });
  }
  return map;
}

function metaOf(record) {
  const page = record?.page || {};
  const order = Number(page.order);
  const device = String(page.device || "").toLowerCase();
  const section = cleanText(page.section || page.group || "");
  return {
    label: cleanText(page.label || ""),
    section: section || null,
    device: DEVICES[device] ? device : "",
    order: page.order == null || page.order === "" || !Number.isFinite(order) ? null : order,
  };
}

function overrideFor(record, map) {
  return map.get(record.file) || map.get(record.name) || map.get(String(record.name || "").replace(/^preview\//, "")) || null;
}

function previewRank(item) {
  const base = item.file.split("/").pop().toLowerCase();
  const bucket = item.file.startsWith("screens/") ? 0 : item.file.startsWith("prototypes/") ? 1 : 2;
  if (base === "home.html" || base === "home.htm") return bucket;
  if (base === "index.html" || base === "index.htm") return 3 + bucket;
  return 10 + bucket;
}

export function pickPrototype(prototypes, specified) {
  const pages = (Array.isArray(prototypes) ? prototypes : []).filter((item) => item?.kind === "html" && typeof item.file === "string");
  if (typeof specified === "string" && specified.trim()) {
    const wanted = normalizeSpecified(specified);
    if (!wanted) return null;
    const hit = pages.find((item) => item.file === wanted || item.name === wanted || safeDecode(item.href) === wanted);
    if (hit) return hit.file;
    const byBase = pages.filter((item) => item.file.split("/").pop() === wanted);
    return byBase.length === 1 ? byBase[0].file : null;
  }
  const indexes = pages.filter((item) => /(^|\/)prototypes\/index\.html?$/i.test(item.file));
  return (indexes.find((item) => /^prototypes\/index\.html?$/i.test(item.file)) || indexes[0])?.file || null;
}

export function pickDefault(screens, prototypes, specified) {
  const preview = [...screens, ...prototypes].filter((item) => item.kind === "html" && item.file !== "index.html" && !/^synced\/preview\/index\.html?$/i.test(item.file));
  const wanted = normalizeSpecified(specified);
  if (wanted) {
    const hit = preview.find((item) => item.file === wanted || item.name === wanted || safeDecode(item.href) === wanted);
    if (hit) return hit.file;
    const byBase = preview.filter((item) => item.file.split("/").pop() === wanted);
    if (byBase.length === 1) return byBase[0].file;
  }
  const ordered = preview.slice().sort((a, b) => previewRank(a) - previewRank(b) || a.file.localeCompare(b.file, "en"));
  return ordered[0]?.file || null;
}

function safeDecode(value) {
  try { return decodeURIComponent(value); }
  catch { return value; }
}

function disambiguateLabels(items) {
  const counts = new Map();
  const key = item => item.componentSource ? `${item.componentVersion}\0${item.label}` : item.label;
  for (const item of items) counts.set(key(item), (counts.get(key(item)) || 0) + 1);
  for (const item of items) {
    if (counts.get(key(item)) > 1) item.label = `${item.label} (${item.file})`;
  }
}

export function compareItems(left, right) {
  const leftOrder = Number.isFinite(left?.order) ? left.order : null;
  const rightOrder = Number.isFinite(right?.order) ? right.order : null;
  if (leftOrder !== null && rightOrder !== null && leftOrder !== rightOrder) return leftOrder - rightOrder;
  if (leftOrder !== null && rightOrder === null) return -1;
  if (leftOrder === null && rightOrder !== null) return 1;
  return String(left?.href || "").localeCompare(String(right?.href || ""), "en");
}

function prdExtension(file) {
  return path.posix.extname(String(file || "")).slice(1).toLowerCase();
}

export function isPrdPage(file) {
  const extension = prdExtension(file);
  return extension === "html" || extension === "htm";
}

export function isPrdDocument(file) {
  return prdDownloadExtensions.has(prdExtension(file));
}

export function isPrdAsset(file) {
  return prdAssetExtensions.has(prdExtension(file));
}

export function isPrdVersionDir(name) {
  return /^v?\d+(?:\.\d+)*$/i.test(String(name || ""));
}

export function prdVersionId(rel) {
  const parts = String(rel || "").split("/");
  if (parts.length > 1 && isPrdVersionDir(parts[0])) return parts[0];
  return "legacy";
}

function versionNumbers(value) {
  const text = String(value || "").trim().replace(/^v/i, "");
  if (!/^\d+(?:\.\d+)*$/.test(text)) return null;
  return text.split(".").map((part) => Number(part));
}

// Numeric descending order. v1.10 sorts ahead of v1.9. Legacy stays after numbered versions.
export function comparePrdVersions(left, right) {
  if (left?.legacy && !right?.legacy) return 1;
  if (!left?.legacy && right?.legacy) return -1;
  const a = versionNumbers(left?.version) || versionNumbers(left?.id);
  const b = versionNumbers(right?.version) || versionNumbers(right?.id);
  if (a && b) {
    const length = Math.max(a.length, b.length);
    for (let index = 0; index < length; index += 1) {
      const diff = (b[index] || 0) - (a[index] || 0);
      if (diff) return diff;
    }
  } else if (a) {
    return -1;
  } else if (b) {
    return 1;
  }
  return String(left?.id || "").localeCompare(String(right?.id || ""), "en");
}

export function buildPrdVersions(items, metas) {
  const metaById = new Map();
  for (const meta of metas || []) {
    if (meta && typeof meta.id === "string" && meta.id) metaById.set(meta.id, meta);
  }
  const ids = new Set();
  for (const item of items || []) {
    if (typeof item?.version === "string" && item.version) ids.add(item.version);
  }
  const versions = [];
  for (const id of ids) {
    if (id === "legacy") {
      versions.push({ id, version: "Legacy", date: "", changelog: "", latest: false, legacy: true });
      continue;
    }
    const meta = metaById.get(id) || {};
    const version = typeof meta.version === "string" && meta.version.trim() ? meta.version.trim() : id;
    const date = typeof meta.date === "string" ? meta.date.trim() : "";
    const changelog = typeof meta.changelog === "string" ? meta.changelog.trim() : "";
    versions.push({ id, version, date, changelog, latest: false, legacy: false });
  }
  versions.sort(comparePrdVersions);
  if (versions[0]) versions[0].latest = true;
  return versions;
}

function prdPageRank(file) {
  const base = String(file || "").split("/").pop();
  if (base === "index.html") return 0;
  if (/^index\.html?$/i.test(base)) return 1;
  return 2;
}

function prdRootIndex(docs, versionId) {
  const prefix = versionId && versionId !== "legacy" ? `prd/${versionId}/` : "prd/";
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return docs.find((item) => item.file === `${prefix}index.html`)
    || docs.find((item) => new RegExp(`^${escaped}index\\.html?$`, "i").test(item.file))
    || null;
}

export function pickPrdEntry(items, versions) {
  const docs = (Array.isArray(items) ? items : []).filter((item) => item?.kind === "html" && typeof item.file === "string");
  const versionId = Array.isArray(versions) && versions.length ? String(versions[0]?.id || "") : "";
  if (!versionId) {
    const index = docs.find((item) => item.file === "prd/index.html")
      || docs.find((item) => /^prd\/index\.html?$/i.test(item.file));
    return index?.file || docs[0]?.file || null;
  }
  const scoped = docs.filter((item) => (item.version || "legacy") === versionId);
  const pool = scoped.length ? scoped : docs;
  const ranked = pool.slice().sort((left, right) => prdPageRank(left.file) - prdPageRank(right.file) || left.file.localeCompare(right.file, "en"));
  return prdRootIndex(ranked, versionId)?.file || ranked[0]?.file || null;
}

export function prdKind(extension) {
  const ext = String(extension || "").toLowerCase();
  if (ext === "md" || ext === "markdown") return "markdown";
  if (ext === "pdf") return "pdf";
  if (ext === "doc" || ext === "docx" || ext === "odt" || ext === "pages") return "word";
  if (ext === "xls" || ext === "xlsx" || ext === "csv" || ext === "tsv" || ext === "ods" || ext === "numbers") return "excel";
  if (ext === "ppt" || ext === "pptx" || ext === "odp" || ext === "key") return "presentation";
  if (ext === "txt" || ext === "text" || ext === "rtf") return "text";
  return "file";
}

// Records use paths relative to the App, such as prd/specs/overview.md.
// Names stay as stored on disk. This list is not part of the design catalog.
export function buildPrdEntries(records) {
  const items = [];
  for (const record of records || []) {
    const file = String(record?.file || "").replaceAll("\\", "/");
    if (!file.startsWith("prd/")) continue;
    const rel = file.slice("prd/".length);
    const parts = rel.split("/");
    if (!rel || parts.some((part) => !part || part === "." || part === ".." || part.startsWith("."))) continue;
    if (!isPrdPage(rel) && !isPrdDocument(rel)) continue;
    const filename = parts[parts.length - 1];
    const extension = prdExtension(filename);
    const size = Number(record.size);
    const version = prdVersionId(rel);
    const sectionParts = version === "legacy" ? parts.slice(0, -1) : parts.slice(1, -1);
    items.push({
      name: rel,
      file,
      href: encodePath(file),
      label: filename,
      filename,
      kind: isPrdPage(rel) ? "html" : prdKind(extension),
      size: Number.isSafeInteger(size) && size >= 0 ? size : 0,
      section: sectionParts.join(" / "),
      version,
      group: "prd",
    });
  }
  items.sort(compareItems);
  return items;
}

function screenFamily(name) {
  return name.replace(/\.html?$/i, "").replace(/([^/])_v\d+$/i, "$1");
}

function screenVersion(file) {
  return Number(file.match(/_v(\d+)\.html?$/i)?.[1] || 0);
}

function buildScreenGroups(screens, root) {
  const pages = screens.filter(item => item.kind === "html" || item.poster);
  const families = new Set(pages.filter(item => /_v\d+\.html?$/i.test(item.name))
    .map(item => screenFamily(item.name)));
  const orderedFiles = new Set(pages.filter(item => Number.isFinite(item.order)).map(item => item.file));
  const groups = new Map();
  const idCounts = new Map();
  for (const item of pages) {
    const name = item.name.replace(/^preview\//, "");
    const relative = name.startsWith(root) ? name.slice(root.length) : null;
    const directory = relative?.match(/^([^/]+)\//)?.[1];
    const stem = screenFamily(item.name);
    const family = relative === null ? stem : screenFamily(relative);
    const named = item.screenGroup || directory || (families.has(stem) && family);
    const key = named ? `group:${named}` : `file:${item.name}`;
    if (!groups.has(key)) {
      const id = named || family;
      groups.set(key, { id, label: named || path.posix.basename(family), files: [] });
      idCounts.set(id, (idCounts.get(id) || 0) + 1);
    }
    groups.get(key).files.push(item.file);
  }
  for (const [key, group] of groups) {
    // A standalone file and a folder can share a name but need distinct URLs.
    if (idCounts.get(group.id) > 1 || group.id.includes(":")) group.id = key;
    // Catalog order already includes the configured array position or explicit order.
    const ordered = group.files.filter(file => orderedFiles.has(file));
    const automatic = group.files.filter(file => !orderedFiles.has(file));
    automatic.sort((a, b) => screenVersion(a) - screenVersion(b));
    group.files = ordered.concat(automatic);
  }
  return [...groups.values()];
}

export function storePoster(rel) {
  const shot = rel.match(/^marketing\/app-store\/([a-z]{2,3}(?:-[a-z0-9]{2,8})*)\/(0*[1-9]\d*)(?:-([a-z]))?\.png$/i);
  return shot ? { locale: shot[1], number: Number(shot[2]), variant: shot[3]?.toLowerCase() || "" } : null;
}

export function buildCatalog(records, specified, pageConfig) {
  const catalog = { screens: [], components: [], prototypes: [], "app-store": [], "google-play": [], ads: [], prd: [] };
  const overrides = pageOverrides(pageConfig);
  for (const record of records) {
    if (record.file === "index.html" || record.name === "index.html") continue;
    const extension = path.posix.extname(record.name).slice(1).toLowerCase();
    const group = catalogGroup(record.name) || (isHtml(record.name) ? "screens" : null);
    if (!group || !previewExtensions.has(extension)) continue;
    const config = overrideFor(record, overrides);
    const meta = metaOf(record);
    const isBoard = group === "screens" || storeCategories.includes(group);
    const configuredSection = config?.section ?? meta.section;
    const device = config?.device || meta.device || inferDevice(record.file);
    const preset = DEVICES[device] || DEVICES.mobile;
    const custom = Boolean(config?.width && config?.height);
    const order = config ? config.order : meta.order;
    const version = record.page?.componentVersion;
    const preview = record.file.match(/^components\/v\/(\d+)\/([a-z][a-z0-9-]*)\.html$/);
    const poster = record.poster;
    catalog[group].push({
      name: record.name,
      file: record.file,
      href: encodePath(record.file),
      label: config?.label || meta.label || readableLabel(record.file, record.title),
      kind: assetKind(extension),
      group,
      section: configuredSection ?? pageSection(record.file),
      ...(version ? { componentVersion: version } : {}),
      ...(version && preview?.[1] === version ? { componentSource: `preview/assets/components/v/${version}/${preview[2]}/index.js` } : {}),
      ...(isBoard ? { screenGroup: configuredSection ?? "" } : {}),
      order,
      device,
      ...(isBoard && config?.description ? { description: config.description } : {}),
      ...(isBoard && config?.annotations.length ? { annotations: config.annotations } : {}),
      configuredSize: custom,
      width: custom ? config.width : preset.width,
      height: custom ? config.height : preset.height,
      ...(poster ? {
        poster: true, variant: poster.variant, screenGroup: poster.locale, order: poster.number,
        label: config?.label || `${poster.locale} · ${poster.number}${poster.variant ? "-" + poster.variant : ""}`,
        width: poster.width, height: poster.height, configuredSize: true,
      } : {}),
    });
  }
  for (const items of Object.values(catalog)) {
    const names = new Set();
    const duplicated = new Set();
    for (const item of items) {
      if (names.has(item.name)) duplicated.add(item.name);
      names.add(item.name);
    }
    for (const item of items) {
      if (duplicated.has(item.name) && (!item.href.startsWith("synced/") || item.href.startsWith("synced/preview/"))) {
        item.name = "preview/" + item.name;
      }
    }
    disambiguateLabels(items);
    items.sort((a, b) => {
      if (a.poster && b.poster) return a.order - b.order || a.variant.localeCompare(b.variant, "en") || compareItems(a, b);
      if (a.poster || b.poster) return a.poster ? -1 : 1;
      return compareItems(a, b);
    });
  }
  catalog.screenGroups = buildScreenGroups(catalog.screens, "screens/");
  catalog.storeGroups = Object.fromEntries(storeCategories.map(category =>
    [category, buildScreenGroups(catalog[category], `marketing/${category}/`)]));
  catalog.default = pickDefault(catalog.screens, catalog.prototypes, specified);
  const prototypeSpec = pageConfig && typeof pageConfig === "object" && !Array.isArray(pageConfig) ? pageConfig.prototype : undefined;
  catalog.prototype = pickPrototype(catalog.prototypes, prototypeSpec);
  return catalog;
}

export function missingPageConfig(catalog, pageConfig) {
  const known = new Set();
  for (const key of configKeys) {
    for (const item of catalog?.[key] || []) {
      known.add(item.file);
      known.add(item.name);
    }
  }
  return [...pageOverrides(pageConfig).keys()].filter((file) => !known.has(file));
}
