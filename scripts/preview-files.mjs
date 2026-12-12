import { lstat, readdir, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { parse } from "parse5";

export const manifestName = ".opendesignportal-sync.json";
export const isHtml = file => /\.html?$/i.test(file);
export const hasReferences = file => /\.(?:html?|css|svg|m?js)$/i.test(file);

export const designSpecName = "design.md";
const privateNames = new Set(["references", "shared", "node_modules", "dist", "project.json", "agents.md", designSpecName, "readme.md"]);
export function publicPath(rel) {
  return typeof rel === "string" && !/[\\\0]/.test(rel) && !/^[a-z]:/i.test(rel) &&
    rel.split("/").every(part => part && !part.startsWith(".") && !part.toLowerCase().endsWith(".artifact.json") && !privateNames.has(part.toLowerCase()));
}

export async function walkFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (!publicPath(entry.name)) continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walkFiles(full));
    else if (entry.isFile()) files.push(full);
    else throw new Error(`预览目录含有符号链接或特殊文件：${full}`);
  }
  return files;
}

// Return the actual relative filename, including directory index resolution.
// Resolve every existing parent so a symlink cannot lead the copier outside the App.
export async function localFile(root, rel) {
  if (!publicPath(rel)) throw new Error(`引用了受保护或越界的路径：${rel}`);
  const file = path.join(root, rel);
  try {
    const canonical = await realpath(file);
    if (canonical !== file) throw new Error(`预览文件路径含有符号链接：${rel}`);
    const info = await stat(file);
    if (info.isDirectory()) return await localFile(root, rel + "/index.html");
    if (!info.isFile()) throw new Error(`需要普通文件：${rel}`);
    return rel;
  } catch (error) {
    if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
    // Also reject dangling links and missing leaves below symlinked parents.
    let current = root;
    for (const part of rel.split("/")) {
      current = path.join(current, part);
      try { if ((await lstat(current)).isSymbolicLink()) throw new Error(`预览文件路径含有符号链接：${rel}`); }
      catch (parentError) { if (parentError.code === "ENOENT" || parentError.code === "ENOTDIR") break; throw parentError; }
    }
    if (!path.extname(rel)) return localFile(root, rel + ".html");
    return null;
  }
}

function cssUrls(text) {
  const urls = [];
  const pattern = /\/\*[\s\S]*?\*\/|url\(\s*(?:"([^"]*)"|'([^']*)'|([^)'"]+?))\s*\)|@import\s+["']([^"']+)["']/gi;
  for (const match of text.matchAll(pattern)) {
    if (!match[0].startsWith("/*")) urls.push(match.slice(1).find(value => value !== undefined));
  }
  return urls;
}

function scriptRefs(text, document, shareAssets) {
  const refs = [];
  // Literal asset URLs used by browser modules, workers and fetch.
  const modules = /(?:\b(?:import|export)\s+(?:[^;'"]*?\s+from\s*)?|\bimport\s*\(\s*)["']((?:\.{1,2}\/|\/|https?:)[^"']+)["']/g;
  const assets = /\b(?:fetch|new\s+(?:URL|Worker|SharedWorker))\s*\(\s*["']([^"']+)["'](?!\s*\+)(\s*,\s*(?:import\.meta\.url|document\.currentScript\.src))?/g;
  const attributes = /(?:\.(?:src|poster)\s*=|\.setAttribute\(\s*["'](?:src|poster)["']\s*,)\s*["']([^"']+)["'](?!\s*\+)/g;
  for (const match of text.matchAll(modules)) refs.push({ url: match[1] });
  for (const match of text.matchAll(assets)) refs.push({ url: match[1], owner: match[2] ? undefined : document });
  for (const match of text.matchAll(attributes)) refs.push({ url: match[1], owner: document });
  if (shareAssets) {
    // Asset options passed to components and animation players at runtime.
    const options = /\b(?:icon|path|src|poster)\s*:\s*["']((?:\.{1,2}\/|\/)[^"'\s]+)["']/g;
    const owner = /\b(?:document\.currentScript\.src|import\.meta\.url)\b/.test(text) ? undefined : document;
    for (const match of text.matchAll(options)) {
      refs.push({ url: match[1], owner, optional: true });
    }
  }
  return refs;
}

function srcsetUrls(value) {
  // Unlike split(","), this keeps the comma inside a data URL.
  const urls = [];
  let i = 0;
  while (i < value.length) {
    while (i < value.length && /[\s,]/.test(value[i])) i++;
    const start = i;
    const data = value.slice(i, i + 5).toLowerCase() === "data:";
    while (i < value.length && !/\s/.test(value[i]) && (data || value[i] !== ",")) i++;
    const token = value.slice(start, i);
    if (token) urls.push(token.replace(/,+$/, ""));
    if (!token.endsWith(",")) while (i < value.length && value[i] !== ",") i++;
  }
  return urls;
}

export function references(file, text, document = file, shareAssets = false) {
  const refs = [];
  function add(url, navigation = false) { if (url) refs.push({ url, navigation }); }
  if (/\.css$/i.test(file)) { cssUrls(text).forEach(url => add(url)); return refs; }
  if (/\.m?js$/i.test(file)) return scriptRefs(text, document, shareAssets);
  let base;
  function visit(node) {
    const tag = node.tagName;
    const attrs = Object.fromEntries((node.attrs || []).map(attr => [attr.name, attr.value]));
    if (tag === "base") base ??= attrs.href;
    else add(attrs.href, tag === "a" || tag === "area");
    for (const key of ["src", "poster"]) add(attrs[key]);
    if (tag === "object") add(attrs.data);
    for (const key of ["srcset", "imagesrcset"]) if (attrs[key]) srcsetUrls(attrs[key]).forEach(url => add(url));
    if (attrs.style) cssUrls(attrs.style).forEach(url => add(url));
    if (tag === "style" || (tag === "script" && /^(?:|module|(?:application|text)\/javascript)$/.test(attrs.type || ""))) {
      const code = node.childNodes?.map(child => child.value || "").join("") || "";
      if (tag === "style") cssUrls(code).forEach(url => add(url));
      else refs.push(...scriptRefs(code, document, shareAssets));
    }
    if (tag === "script" && attrs.type === "importmap") {
      const map = JSON.parse(node.childNodes?.[0]?.value || "{}");
      for (const table of [map.imports, ...Object.values(map.scopes || {})]) {
        for (const url of Object.values(table || {})) if (typeof url === "string" && !url.endsWith("/")) add(url);
      }
    }
    if (node.content) visit(node.content);
    for (const child of node.childNodes || []) visit(child);
  }
  visit(parse(text));
  return refs.map(ref => ({ ...ref, base }));
}

const origin = "https://preview.invalid";
const prefix = "/__project__/";
export const encodePath = rel => rel.split("/").map(encodeURIComponent).join("/");

export function resolveRef(file, { url, base, owner = file }) {
  const raw = url.trim();
  if (!raw || raw.startsWith("#") || raw.startsWith("?") || /^(?:data|about|mailto|tel|javascript):/i.test(raw)) return {};
  if (/^blob:/i.test(raw)) return { localOnly: true };
  const source = new URL(prefix + encodePath(owner), origin);
  const target = new URL(raw, base ? new URL(base, source) : source);
  if (target.origin !== origin) {
    const localOnly = target.protocol === "file:" || /^(localhost|127(?:\.\d+){3}|\[::1\])$/i.test(target.hostname);
    return { external: true, localOnly };
  }
  if (raw.startsWith("/") || base?.startsWith("/")) return { absolute: decodeURIComponent(target.pathname) };
  if (!target.pathname.startsWith(prefix)) throw new Error(`${file} 的引用超出项目：${raw}`);
  let rel = decodeURIComponent(target.pathname.slice(prefix.length));
  if (!rel || rel.endsWith("/")) rel += "index.html";
  if (!publicPath(rel)) throw new Error(`${file} 引用了受保护的路径：${rel}`);
  return { rel };
}

export function componentVersion(file, html) {
  if (file.startsWith("synced/") || !html.includes("assets/components/v/")) return "";
  const versions = new Set();
  let entry = "";
  for (const ref of references(file, html)) {
    if (ref.navigation || !ref.url.includes("assets/components/v/")) continue;
    const { rel } = resolveRef(file, ref);
    const match = rel?.match(/^assets\/components\/v\/(\d+)\/(index\.js|styles\.css|tokens\.css)$/);
    if (!match) continue;
    versions.add(match[1]);
    if (match[2] === "index.js") entry = match[1];
  }
  const preview = file.match(/^components\/v\/(\d+)\//);
  if (preview) versions.add(preview[1]);
  if (versions.size > 1) throw new Error(`${file} 的组件版本不一致：${[...versions].join(", ")}`);
  return entry;
}
