#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import path from "node:path";
import { root } from "./projects.mjs";

const args = process.argv.slice(2);
if (args.includes("-h") || args.includes("--help")) {
  console.log("用法：npm run publish\n构建并部署整个门户，使用当前本地文件。可选同步发布见 docs.zh-CN.md 第 14 节。");
} else if (args.length) {
  // Old arguments selected a sync target. Never silently deploy stale files.
  console.error("publish 不接受项目名或选项。需要先同步再发布时，请参阅 docs.zh-CN.md 第 14 节。未部署。");
  process.exitCode = 1;
} else {
  const result = spawnSync(process.execPath, [path.join(root, "scripts/build.mjs"), "--deploy"], {
    cwd: root, stdio: "inherit",
  });
  process.exitCode = result.status ?? 1;
}
