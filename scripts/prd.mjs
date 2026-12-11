import { copyFile, lstat, mkdir, readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { isPrdAsset, isPrdDocument, isPrdPage, isPrdVersionDir } from "./catalog.mjs";
import { designSpecName, hasReferences, references } from "./preview-files.mjs";

export function isPrdSource(rel) {
  return rel === "prd" || (typeof rel === "string" && rel.startsWith("prd/"));
}

function posix(value) {
  return value.split(path.sep).join("/");
}

async function walkPrd(root, current, found) {
  for (const entry of await readdir(current, { withFileTypes: true })) {
    if (!entry.name || entry.name.startsWith(".")) continue;
    const full = path.join(current, entry.name);
    const linked = entry.isSymbolicLink() || (await lstat(full)).isSymbolicLink();
    if (linked) throw new Error(`PRD 目录含有符号链接：${full}`);
    if (entry.isDirectory()) {
      await walkPrd(root, full, found);
      continue;
    }
    if (!entry.isFile()) throw new Error(`PRD 目录含有特殊文件：${full}`);
    if (entry.name.toLowerCase() === designSpecName) continue;
    const rel = posix(path.relative(root, full));
    const info = await stat(full);
    found.push({ rel, size: info.size, source: full });
  }
}

function localRel(fromRel, url) {
  const raw = String(url || "").trim();
  if (!raw || raw.startsWith("#") || raw.startsWith("?") || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(raw)) return "";
  const clean = raw.split("#")[0].split("?")[0];
  if (!clean || clean.startsWith("/") || clean.startsWith("\\")) return "";
  const out = fromRel.split("/").slice(0, -1);
  for (const part of clean.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (!out.length) return "";
      out.pop();
      continue;
    }
    if (part.startsWith(".")) return "";
    out.push(part);
  }
  return out.join("/");
}

function publishable(rel) {
  return isPrdPage(rel) || isPrdDocument(rel) || isPrdAsset(rel);
}

async function referencedFiles(files) {
  const known = new Map(files.map((item) => [item.rel, item]));
  const selected = new Map(files.filter((item) => publishable(item.rel)).map((item) => [item.rel, item]));
  const pending = [...selected.values()];
  const seen = new Set();
  while (pending.length) {
    const item = pending.pop();
    if (seen.has(item.rel) || !hasReferences(item.rel)) continue;
    seen.add(item.rel);
    let text = "";
    try { text = await readFile(item.source, "utf8"); }
    catch { continue; }
    let refs = [];
    try { refs = references(item.rel, text, item.rel); }
    catch { continue; }
    for (const ref of refs) {
      const rel = localRel(item.rel, ref.url);
      const hit = rel && known.get(rel);
      if (!hit || selected.has(rel)) continue;
      selected.set(rel, hit);
      pending.push(hit);
    }
  }
  return [...selected.values()];
}

// Read projects/<app>/prd without following links. Missing directory means no documents.
export async function listPrdFiles(appDir) {
  const root = path.join(appDir, "prd");
  let info;
  try {
    info = await lstat(root);
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
  if (info.isSymbolicLink()) throw new Error(`prd 不能是符号链接：${root}`);
  if (!info.isDirectory()) throw new Error(`prd 必须是目录：${root}`);
  const found = [];
  await walkPrd(root, root, found);
  const selected = await referencedFiles(found);
  selected.sort((left, right) => left.rel.localeCompare(right.rel, "en"));
  return selected;
}

function metaText(value) {
  return typeof value === "string" ? value.trim() : "";
}

// Optional version.json beside each version directory. Missing file leaves date and changelog empty.
export async function readPrdVersionMetas(appDir) {
  const rootDir = path.join(appDir, "prd");
  let info;
  try {
    info = await lstat(rootDir);
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
  if (info.isSymbolicLink()) throw new Error(`prd 不能是符号链接：${rootDir}`);
  if (!info.isDirectory()) throw new Error(`prd 必须是目录：${rootDir}`);
  const metas = [];
  for (const entry of await readdir(rootDir, { withFileTypes: true })) {
    if (!entry.name || entry.name.startsWith(".") || !isPrdVersionDir(entry.name)) continue;
    const dir = path.join(rootDir, entry.name);
    const linked = entry.isSymbolicLink() || (await lstat(dir)).isSymbolicLink();
    if (linked) throw new Error(`PRD 目录含有符号链接：${dir}`);
    if (!entry.isDirectory() && !(await lstat(dir)).isDirectory()) continue;
    const metaPath = path.join(dir, "version.json");
    let metaInfo;
    try {
      metaInfo = await lstat(metaPath);
    } catch (error) {
      if (error.code === "ENOENT") {
        metas.push({ id: entry.name, version: "", date: "", changelog: "" });
        continue;
      }
      throw error;
    }
    if (metaInfo.isSymbolicLink()) throw new Error(`PRD 目录含有符号链接：${metaPath}`);
    if (!metaInfo.isFile()) throw new Error(`version.json 必须是文件：${metaPath}`);
    let data;
    try {
      data = JSON.parse((await readFile(metaPath, "utf8")).replace(/^\uFEFF/, ""));
    } catch {
      throw new Error(`version.json 无法解析：${metaPath}`);
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error(`version.json 必须是对象：${metaPath}`);
    metas.push({
      id: entry.name,
      version: metaText(data.version),
      date: metaText(data.date),
      changelog: metaText(data.changelog),
    });
  }
  metas.sort((left, right) => left.id.localeCompare(right.id, "en"));
  return metas;
}

export async function copyPrdFiles(files, destination) {
  for (const item of files) {
    const target = path.join(destination, "prd", item.rel);
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(item.source, target);
    const copied = await stat(target);
    if (copied.size !== item.size) throw new Error(`PRD 复制后大小不一致：${item.rel}`);
  }
}
