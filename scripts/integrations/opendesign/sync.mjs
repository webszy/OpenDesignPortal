#!/usr/bin/env node
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { copyFile, mkdir, mkdtemp, readdir, readFile, realpath, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { exportHtmlFile, listProjectFiles, readProjectFile, resolveOpenDesignCli } from "./cli.mjs";
import { bindProject, hasBinding, unboundError } from "./binding.mjs";
import { assertApp, entryAt, listProjectSlugs, projectPath, withProjectLock } from "../../projects.mjs";
import { isPrdSource } from "../../prd.mjs";
import { hasReferences, isHtml, localFile, manifestName, publicPath, references, resolveRef } from "../../preview-files.mjs";

const workbench = "preview/index.html";
const generatedPath = rel => /^preview\/synced(?:\/|$)/i.test(rel);
function htmlDocument(text) {
  const start = text.trimStart().replace(/^(?:(?:<!--[\s\S]*?-->|<\?xml[^>]*\?>)\s*)+/i, "");
  return /^<(?:!doctype\s+html|html|head|body)\b/i.test(start);
}

async function fileRefs(dir, rel, document) {
  if (!hasReferences(rel)) return [];
  const text = await readFile(path.join(dir, rel), "utf8");
  if (isHtml(rel) && !htmlDocument(text)) throw new Error(`无效的 HTML：${rel}`);
  return references(rel, text, document).map(ref => ({ ...resolveRef(rel, ref), navigation: ref.navigation, url: ref.url }));
}

// Use original HTML only if its transitive static resources resolve locally.
async function standalone(dir, start) {
  const pending = [[start, start]];
  const visited = new Set();
  let runnable = true;
  while (pending.length) {
    const [wanted, document] = pending.pop();
    const key = document + "\0" + wanted;
    if (visited.has(key)) continue;
    const rel = await localFile(dir, wanted);
    visited.add(key);
    if (!rel) { runnable = false; continue; }
    if (generatedPath(rel)) throw new Error(`${start} 引用了同步产物：${rel}`);
    if (start.startsWith("preview/") && !rel.startsWith("preview/")) runnable = false;
    if (rel === workbench) continue;
    for (const ref of await fileRefs(dir, rel, document)) {
      if (ref.absolute || ref.localOnly || (ref.external && !ref.navigation)) runnable = false;
      // OpenDesign may inline project-root URLs during export. Check their
      // source boundary too, before those paths disappear into data URLs.
      if (ref.absolute && !/^\/(?:api|artifacts|frames)\//.test(ref.absolute)) {
        let asset = ref.absolute.slice(1);
        if (!asset || asset.endsWith("/")) asset += "index.html";
        pending.push([asset, isHtml(asset) ? asset : document]);
      }
      if (ref.rel) pending.push([ref.rel, isHtml(ref.rel) ? ref.rel : document]);
    }
  }
  return runnable;
}

async function prepare(dir, { id, local: folderBacked }, files, stage) {
  const generated = [], inplace = [];
  let copied = 0, exported = 0;
  const staged = new Set();
  for (const rel of files.keys()) {
    if (!publicPath(rel) || generatedPath(rel) || rel === workbench || isPrdSource(rel) || !isHtml(rel)) continue;
    const local = folderBacked && await localFile(dir, rel);
    let direct = false;
    if (local) direct = htmlDocument(await readFile(path.join(dir, rel), "utf8")) && await standalone(dir, rel);
    if (direct && rel.startsWith("preview/")) {
      inplace.push(rel);
      continue;
    }
    const out = path.join(stage, rel);
    await mkdir(path.dirname(out), { recursive: true });
    if (await entryAt(out)) throw new Error(`两个设计对应同一输出路径：${rel}`);
    if (direct) {
      await copyFile(path.join(dir, rel), out);
      copied++;
    } else {
      await exportHtmlFile(id, rel, out);
      exported++;
    }
    if (!(await entryAt(out))?.isFile()) throw new Error(`导出没有生成 HTML：${rel}`);
    generated.push(rel);
    staged.add(rel);
  }

  // First export every design, then close over the references that actually
  // remain in each result. This also handles cyclic HTML links and CSS imports.
  const queue = generated.map(file => [file, file]);
  const visited = new Set();
  for (const [file, document] of queue) {
    const key = document + "\0" + file;
    if (visited.has(key)) continue;
    visited.add(key);
    for (const ref of await fileRefs(stage, file, document)) {
      if (ref.localOnly || ref.absolute) throw new Error(`${file} 导出后仍引用本机服务或站点根路径：${ref.url}`);
      if (!ref.rel) continue;
      if (generatedPath(ref.rel)) throw new Error(`${file} 引用了旧同步产物：${ref.rel}`);
      const local = folderBacked && await localFile(dir, ref.rel);
      const candidates = [ref.rel, ref.rel + "/index.html"];
      if (!path.extname(ref.rel)) candidates.push(ref.rel + ".html");
      const rel = local || candidates.find(name => files.has(name) || staged.has(name)) || ref.rel;
      if (isPrdSource(rel)) throw new Error(`PRD 不参与同步：${rel}`);
      // Pages can link back to the project's workbench at its original relative
      // path. Resolve it against the public layout without copying the workbench.
      if (rel === workbench) {
        if (!staged.has(rel)) {
          await mkdir(path.join(stage, "preview"), { recursive: true });
          await writeFile(path.join(stage, rel), '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=../../"><a href="../../">返回项目工作台</a>\n');
          staged.add(rel);
        }
        continue;
      }
      queue.push([rel, isHtml(rel) ? rel : document]);
      if (staged.has(rel)) continue;
      const out = path.join(stage, rel);
      await mkdir(path.dirname(out), { recursive: true });
      if (local) await copyFile(path.join(dir, local), out);
      else {
        await readProjectFile(id, rel, out);
        const size = files.get(rel);
        if (Number.isSafeInteger(size) && (await stat(out)).size !== size) throw new Error(`OpenDesign 读取字节数与文件列表不符：${rel}`);
      }
      staged.add(rel);
    }
  }
  for (const file of staged) if (!await localFile(stage, file)) throw new Error(`暂存结果缺少文件：${file}`);
  const manifest = { version: 1, generated: generated.sort(), inplace: inplace.sort(), files: await fingerprint(stage) };
  await writeFile(path.join(stage, manifestName), JSON.stringify(manifest, null, 2) + "\n");
  return { copied, exported, inplace: inplace.length };
}

async function fingerprint(dir, prefix = "", hashes = Object.create(null)) {
  const entries = await readdir(path.join(dir, prefix), { withFileTypes: true });
  for (const item of entries.sort((a, b) => a.name.localeCompare(b.name, "en"))) {
    const rel = prefix + item.name;
    if (rel === manifestName) continue;
    if (item.isDirectory()) { await fingerprint(dir, rel + "/", hashes); continue; }
    if (!item.isFile() || !publicPath(rel)) throw new Error(`同步目录含有非生成文件：${rel}`);
    const hash = createHash("sha256");
    for await (const bytes of createReadStream(path.join(dir, rel))) hash.update(bytes);
    hashes[rel] = hash.digest("hex");
  }
  return hashes;
}

// Only a previously generated, unmodified directory is eligible for replacement.
async function checkOwned(dir) {
  const entry = await entryAt(dir);
  if (!entry) return false;
  if (!entry.isDirectory()) throw new Error(`同步目标不是普通目录：${dir}`);
  if (!(await entryAt(path.join(dir, manifestName)))?.isFile()) {
    if (!(await readdir(dir)).length) return true;
    throw new Error(`缺少生成清单，请先移出已有设计：${dir}`);
  }
  const manifest = JSON.parse(await readFile(path.join(dir, manifestName), "utf8"));
  const actual = await fingerprint(dir);
  if (manifest.version !== 1 || JSON.stringify(actual) !== JSON.stringify(manifest.files)) {
    throw new Error(`同步目录含有新增或手工修改的文件，请先移出：${dir}`);
  }
  return true;
}

async function stageProject(directory, slug) {
  await assertApp(directory);
  const dir = await realpath(directory);
  const preview = path.join(dir, "preview");
  const target = path.join(preview, "synced");
  const backup = path.join(preview, ".opendesignportal-previous");
  // Recover the last successful rename if a previous process was interrupted.
  if (await entryAt(backup)) {
    await checkOwned(backup);
    if (await checkOwned(target)) await rm(backup, { recursive: true });
    else await rename(backup, target);
  }
  await checkOwned(target);
  const binding = await bindProject(dir, slug);
  const files = await listProjectFiles(binding.id);
  const stage = await mkdtemp(path.join(preview, ".opendesignportal-sync-"));
  try {
    const counts = await prepare(dir, binding, files, stage);
    return { slug, stage, target, backup, counts };
  } catch (error) {
    await rm(stage, { recursive: true, force: true });
    throw error;
  }
}

async function sync(slugs) {
  const pending = [];
  const changed = [];
  async function lockAndStage(index) {
    if (index < slugs.length) {
      const slug = slugs[index];
      return withProjectLock(slug, async dir => {
        pending.push(await stageProject(dir, slug));
        await lockAndStage(index + 1);
      });
    }
    try {
      for (const item of pending) {
        item.hadPrevious = await checkOwned(item.target);
        if (item.hadPrevious) await rename(item.target, item.backup);
        changed.push(item);
        await rename(item.stage, item.target);
        item.installed = true;
      }
    } catch (error) {
      for (const item of changed.reverse()) {
        if (item.installed) await rename(item.target, item.stage);
        if (item.hadPrevious) await rename(item.backup, item.target);
      }
      throw error;
    }
    for (const { slug, counts, backup, hadPrevious } of pending) {
      if (hadPrevious) {
        try { await rm(backup, { recursive: true }); }
        catch (error) { console.warn(`已保留旧预览备份 ${backup}：${error.message}`); }
      }
      console.log(`已同步 ${slug}：原地使用 ${counts.inplace}，复制 ${counts.copied}，导出 ${counts.exported}`);
    }
  }
  try { await lockAndStage(0); }
  finally { for (const { stage } of pending) await rm(stage, { recursive: true, force: true }); }
}

export async function syncProjects(argv) {
  const args = argv[0] === "--" ? argv.slice(1) : argv;
  if (args.includes("--help") || args.includes("-h")) {
    console.log("用法：npm run opendesign:sync -- [<app-name> | --all]\n旧命令 npm run sync 仍可用。省略项目名或使用 --all 时，只同步已绑定的项目。");
    return false;
  }
  if (args.length > 1) throw new Error("只接受一个项目名，或 --all");
  const all = !args.length || args[0] === "--all";
  const slugs = [];
  for (const slug of all ? await listProjectSlugs() : args) {
    const dir = projectPath(slug);
    await assertApp(dir);
    if (await hasBinding(dir, slug)) slugs.push(slug);
    else if (!all) throw unboundError(slug);
  }
  if (!slugs.length) { console.log("没有可同步的项目"); return false; }
  const cli = await resolveOpenDesignCli();
  console.log(`OpenDesign CLI ${cli.version}  ${cli.path}`);
  await sync(slugs);
  return true;
}

if (import.meta.main ?? (process.argv[1] && pathToFileURL(await realpath(process.argv[1])).href === import.meta.url)) {
  syncProjects(process.argv.slice(2)).catch(error => { console.error(`错误：${error.message}`); process.exitCode = 1; });
}
