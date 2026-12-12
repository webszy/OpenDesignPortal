#!/usr/bin/env node
import { cp, mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { assertApp, entryAt, projectsRoot, projectTitle, readProjectConfig, root, withProjectLock } from "./projects.mjs";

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

async function main(args) {
  if (args.length !== 1 || ["-h", "--help"].includes(args[0])) {
    console.log("用法：npm run create-project -- <app-name>\n用本地模板创建 projects/<app-name>/，已有项目保持原样。");
    if (args.length !== 1) process.exitCode = 1;
    return;
  }
  const [slug] = args;
  await withProjectLock(slug, async dir => {
    if (await entryAt(dir)) {
      await assertApp(dir);
      await readProjectConfig(dir, slug);
      console.log(`项目已存在，未修改 projects/${slug}/`);
      return;
    }
    await mkdir(projectsRoot, { recursive: true });
    const temp = await mkdtemp(path.join(projectsRoot, ".opendesignportal-create-"));
    try {
      const app = path.join(temp, slug);
      await cp(path.join(root, "_template"), app, { recursive: true });
      await replacePlaceholders(app, slug);
      await assertApp(app);
      await readProjectConfig(app, slug);
      await rename(app, dir);
    } finally { await rm(temp, { recursive: true, force: true }); }
    console.log(`已创建 projects/${slug}/。编辑 preview/ 后运行 npm run dev:static，打开 /${slug}/。`);
  });
}

main(process.argv.slice(2)).catch(error => { console.error(`错误：${error.message}`); process.exitCode = 1; });
