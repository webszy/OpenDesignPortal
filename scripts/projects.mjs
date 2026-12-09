import { lstat, mkdir, open, readdir, readFile, rename, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findProjectIdByDirectory, importFolder, verifyProject } from "./open-design-cli.mjs";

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
    if (error.code === "EEXIST") throw new Error(`${slug} 被锁定。请等待当前创建或同步结束。如进程已中断，可删除空锁目录 ${lock} 后重试。`);
    throw error;
  }
  try {
    await hasProjectsDirectory();
    return await action(dir);
  }
  finally { await rm(lock, { recursive: true, force: true }); }
}

export async function bindProject(dir, slug, register = false) {
  const file = path.join(dir, "project.json");
  const entry = await entryAt(file);
  if (entry && !entry.isFile()) throw new Error(`无效的配置文件：${file}`);
  const config = entry ? JSON.parse(await readFile(file, "utf8")) : {};
  if (!config || Array.isArray(config) || typeof config !== "object") throw new Error(`无效的 project.json：${slug}`);
  if ("openDesignProjectId" in config) {
    const id = config.openDesignProjectId;
    if (typeof id !== "string" || !id.trim()) throw new Error(`${slug} 的 openDesignProjectId 无效`);
    return { id, local: await verifyProject(id, dir, register) };
  }
  const pending = path.join(dir, ".opendesignportal-binding.json");
  const pendingEntry = await entryAt(pending);
  if (pendingEntry) {
    if (!pendingEntry.isFile()) throw new Error(`无效的注册暂存文件：${pending}`);
    const contents = await readFile(pending, "utf8");
    if (contents.trim()) {
      const saved = JSON.parse(contents);
      await verifyProject(saved.openDesignProjectId, dir, true);
      await rename(pending, file);
      return { id: saved.openDesignProjectId, local: true };
    }
  }
  let id = await findProjectIdByDirectory(dir);
  if (pendingEntry && !id) throw new Error(`上次导入结果未确认。请在 OpenDesign 核对目录：已注册时将 ID 写入 ${file}；确认未注册时移除 ${pending} 后重试。`);
  if (!id && !register) throw new Error(`${slug} 尚未注册。请执行 npm run create-project -- ${slug} 绑定这个已有 App。`);
  const name = config.name || projectTitle(slug);
  const desc = typeof config.desc === "string" ? config.desc : (typeof config.description === "string" ? config.description : "");
  // Reserve a writable config before importing. If renaming fails, the ID is
  // still available on retry even when the active workspace omits the project.
  const handle = await open(pending, pendingEntry ? "r+" : "wx");
  try {
    if (!id) id = await importFolder(dir, name);
    await handle.writeFile(JSON.stringify({ ...config, slug, name, desc, openDesignProjectId: id }, null, 2) + "\n");
    await handle.sync();
  } catch (error) {
    if (id) throw new Error(`项目 ${id} 的绑定记录写入失败：${error.message}`);
    if (!error.ambiguous) await rm(pending, { force: true });
    throw error;
  } finally { await handle.close(); }
  await rename(pending, file);
  return { id, local: true };
}
