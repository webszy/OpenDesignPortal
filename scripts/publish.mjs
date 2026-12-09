#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function usage() {
  return `用法：npm run publish -- [app-name]

按 sync、build、deploy 的顺序执行。任一步失败都会停止。
省略项目名称时，sync 同步全部项目，然后构建并部署整个门户。`;
}

if (process.argv.includes("-h") || process.argv.includes("--help")) {
  console.log(usage());
  process.exit(0);
}

function run(script, args) {
  const result = spawnSync(process.execPath, [path.join(root, "scripts", script), ...args], {
    cwd: root,
    stdio: "inherit",
  });
  return result.status ?? 1;
}

const syncStatus = run("sync.mjs", process.argv.slice(2));
if (syncStatus !== 0) process.exit(syncStatus);
// The deploy entry already builds and validates before invoking Wrangler.
process.exit(run("build.mjs", ["--deploy"]));
