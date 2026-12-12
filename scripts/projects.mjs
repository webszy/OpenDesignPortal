import { lstat, mkdir, readdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = fileURLToPath(new URL("../", import.meta.url));
export const projectsRoot = path.join(root, "projects");
const reserved = new Set(["shared", "portal", "scripts", "_template", "dist", "node_modules"]);
const portalAssetDirectories = new Set(["assets", "html-canvas"]);

export function projectPath(slug) {
  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(slug) || reserved.has(slug)) throw new Error(`项目名称无效：${slug}`);
  if (portalAssetDirectories.has(slug)) throw new Error(`项目名称与 Portal 公共资源目录冲突：${slug}`);
  return path.join(projectsRoot, slug);
}

export function projectTitle(slug) {
  return slug.split("-").map(part => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

function textField(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function projectFields(directorySlug, config, descriptionFallback = "") {
  if (!config || typeof config !== "object" || Array.isArray(config)) throw new Error(`无效的 project.json：${directorySlug}`);
  projectPath(directorySlug);
  const declared = textField(config.slug);
  const slug = declared || directorySlug;
  if (slug !== directorySlug) throw new Error(`${directorySlug} 的 slug 与目录名不一致：${slug}`);
  const name = textField(config.name) || slug;
  const desc = textField(config.desc) || textField(config.description) || textField(descriptionFallback);
  return { slug, name, desc };
}

// Legacy folders may have only preview/index.html. Never rewrite their metadata.
export async function readProjectConfig(dir, slug, descriptionFallback = "") {
  const file = path.join(dir, "project.json");
  const entry = await entryAt(file);
  let config = {};
  if (entry) {
    if (!entry.isFile()) throw new Error(`无效的 project.json：${slug}`);
    const text = await readFile(file, "utf8");
    try { config = JSON.parse(text); }
    catch { throw new Error(`无效的 project.json：${slug}`); }
  }
  return projectFields(slug, config, descriptionFallback);
}

export function assertUniqueSlugs(records) {
  const seen = new Set();
  for (const record of records) {
    if (seen.has(record.slug)) throw new Error(`项目 slug 重复：${record.slug}`);
    seen.add(record.slug);
  }
}

export async function entryAt(file) {
  try { return await lstat(file); }
  catch (error) { if (error.code === "ENOENT") return null; throw error; }
}

async function hasProjectsDirectory() {
  const entry = await entryAt(projectsRoot);
  if (entry && !entry.isDirectory()) throw new Error(`需要真实的 projects 目录：${projectsRoot}`);
  return Boolean(entry);
}

export async function listProjectSlugs() {
  if (!await hasProjectsDirectory()) return [];
  const slugs = [];
  for (const item of await readdir(projectsRoot, { withFileTypes: true })) {
    if (!item.isDirectory() || item.name.startsWith(".") || reserved.has(item.name)) continue;
    if (await entryAt(path.join(projectsRoot, item.name, "preview", "index.html"))) slugs.push(item.name);
  }
  return slugs.sort();
}

export async function assertApp(dir) {
  for (const target of [dir, path.join(dir, "preview")]) {
    if (!(await entryAt(target))?.isDirectory()) throw new Error(`需要真实的 App 目录：${target}`);
  }
  if (!(await entryAt(path.join(dir, "preview/index.html")))?.isFile()) throw new Error(`缺少工作台：${dir}/preview/index.html`);
}

export async function withProjectLock(slug, action) {
  const dir = projectPath(slug);
  const lock = path.join(root, `.opendesignportal-${slug}.lock`);
  try { await mkdir(lock); }
  catch (error) {
    if (error.code === "EEXIST") throw new Error(`${slug} 被锁定。请等待当前项目操作结束。如进程已中断，可删除空锁目录 ${lock} 后重试。`);
    throw error;
  }
  try {
    await hasProjectsDirectory();
    return await action(dir);
  }
  finally { await rm(lock, { recursive: true, force: true }); }
}
