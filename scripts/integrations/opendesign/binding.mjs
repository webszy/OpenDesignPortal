import { isDeepStrictEqual } from "node:util";
import { open, readFile, rename, rm } from "node:fs/promises";
import path from "node:path";
import { entryAt, projectFields, projectTitle } from "../../projects.mjs";
import { findProjectIdByDirectory, importFolder, verifyProject } from "./cli.mjs";

async function bindingState(dir, slug) {
  const file = path.join(dir, "project.json");
  const entry = await entryAt(file);
  if (entry && !entry.isFile()) throw new Error(`无效的配置文件：${file}`);
  const config = entry ? JSON.parse(await readFile(file, "utf8")) : {};
  projectFields(slug, config);
  const pending = path.join(dir, ".opendesignportal-binding.json");
  const pendingEntry = await entryAt(pending);
  return { file, config, pending, pendingEntry };
}

// An unbound directory must never be sent to the CLI just to determine eligibility.
export async function hasBinding(dir, slug) {
  const { config, pendingEntry } = await bindingState(dir, slug);
  return "openDesignProjectId" in config || Boolean(pendingEntry);
}

export function unboundError(slug) {
  return new Error(`${slug} 尚未绑定 OpenDesign。请先执行 node scripts/integrations/opendesign/bind.mjs ${slug}。`);
}

export async function bindProject(dir, slug, register = false) {
  const { file, config, pending, pendingEntry } = await bindingState(dir, slug);
  if ("openDesignProjectId" in config) {
    const id = config.openDesignProjectId;
    if (typeof id !== "string" || !id.trim()) throw new Error(`${slug} 的 openDesignProjectId 无效`);
    return { id, local: await verifyProject(id, dir, register) };
  }
  if (!register && !pendingEntry) throw unboundError(slug);
  if (pendingEntry) {
    if (!pendingEntry.isFile()) throw new Error(`无效的注册暂存文件：${pending}`);
    const contents = await readFile(pending, "utf8");
    if (contents.trim()) {
      const saved = JSON.parse(contents);
      projectFields(slug, saved);
      if (typeof saved.openDesignProjectId !== "string" || !saved.openDesignProjectId.trim()) {
        throw new Error(`无效的注册暂存文件：${pending}`);
      }
      // An editor may have changed project.json after the interrupted import.
      if (Object.keys(config).some(key => !isDeepStrictEqual(saved[key], config[key]))) {
        throw new Error(`绑定中断后项目配置已更改。请核对 ${pending} 并把正确的项目 ID 合并到 ${file}。`);
      }
      await verifyProject(saved.openDesignProjectId, dir, true);
      await rename(pending, file);
      return { id: saved.openDesignProjectId, local: true };
    }
  }
  let id = await findProjectIdByDirectory(dir);
  if (pendingEntry && !id) throw new Error(`上次导入结果未确认。请在 OpenDesign 核对目录：已注册时将 ID 写入 ${file}；确认未注册时移除 ${pending} 后重试。`);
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
