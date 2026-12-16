#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import path from "node:path";
import { root } from "../../projects.mjs";
import { syncProjects } from "./sync.mjs";

const args = process.argv.slice(2);
if (args.includes("-h") || args.includes("--help")) {
  console.log(`用法：node scripts/integrations/opendesign/publish.mjs [<app-name> | --all]

同步指定项目或所有已绑定项目，再构建并部署整个门户。
没有可同步的项目或任一步失败时停止。`);
  process.exit(0);
}

try {
  if (!await syncProjects(args)) throw new Error("没有可同步的 OpenDesign 项目，已取消发布。");
  // The deploy entry already builds and validates before invoking Wrangler.
  const result = spawnSync(process.execPath, [path.join(root, "scripts/build.mjs"), "--deploy"], {
    cwd: root,
    stdio: "inherit",
  });
  process.exitCode = result.status ?? 1;
} catch (error) {
  console.error(`错误：${error.message}`);
  process.exitCode = 1;
}
