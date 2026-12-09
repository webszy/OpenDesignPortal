#!/usr/bin/env node
import { cp, mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { resolveOpenDesignCli } from "./open-design-cli.mjs";
import { assertApp, bindProject, entryAt, projectsRoot, projectTitle, root, withProjectLock } from "./projects.mjs";

async function replacePlaceholders(dir, slug) {
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, item.name);
    if (item.isDirectory()) await replacePlaceholders(file, slug);
    else if (item.isFile() && /\.(md|html|json)$/.test(item.name)) {
      const text = await readFile(file, "utf8");
      await writeFile(file, text.replaceAll("{{APP_SLUG}}", slug).replaceAll("{{APP_TITLE}}", projectTitle(slug)));
    }
  }
}

async function hasBinding(dir) {
  if (await entryAt(path.join(dir, ".opendesignportal-binding.json"))) return true;
  const file = path.join(dir, "project.json");
  if (!await entryAt(file)) return false;
  try {
    const config = JSON.parse(await readFile(file, "utf8"));
    return typeof config?.openDesignProjectId === "string" && config.openDesignProjectId.trim() !== "";
  } catch {
    return true;
  }
}

async function main(args) {
  if (args.length !== 1 || ["-h", "--help"].includes(args[0])) {
    console.log("用法：npm run create-project -- <app-name>\n在 projects/<app-name>/ 创建 App，或绑定该目录中已有的 App。");
    if (args.length !== 1) process.exitCode = 1;
    return;
  }
  const [slug] = args;
  await withProjectLock(slug, async dir => {
    const cli = await resolveOpenDesignCli();
    let created = false;
    try {
      if (!await entryAt(dir)) {
        await mkdir(projectsRoot, { recursive: true });
        const temp = await mkdtemp(path.join(projectsRoot, ".opendesignportal-create-"));
        try {
          const app = path.join(temp, slug);
          await cp(path.join(root, "_template"), app, { recursive: true });
          await replacePlaceholders(app, slug);
          await rename(app, dir);
          created = true;
        } finally { await rm(temp, { recursive: true, force: true }); }
      }
      await assertApp(dir);
      console.log(`OpenDesign CLI ${cli.version}  ${cli.path}`);
      const { id } = await bindProject(dir, slug, true);
      console.log(`${slug} 已绑定 OpenDesign 项目 ${id}`);
    } catch (error) {
      // Keep a pending binding so a completed import is not registered twice.
      if (created && !await hasBinding(dir)) await rm(dir, { recursive: true, force: true });
      throw error;
    }
  });
}

main(process.argv.slice(2)).catch(error => { console.error(`错误：${error.message}`); process.exitCode = 1; });
