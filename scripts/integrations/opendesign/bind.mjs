#!/usr/bin/env node
import { assertApp, withProjectLock } from "../../projects.mjs";
import { bindProject } from "./binding.mjs";
import { resolveOpenDesignCli } from "./cli.mjs";

async function main(args) {
  if (args.length !== 1 || ["-h", "--help"].includes(args[0])) {
    console.log("用法：node scripts/integrations/opendesign/bind.mjs <app-name>\n把已有的 projects/<app-name>/ 绑定到本机 OpenDesign。");
    if (args.length !== 1) process.exitCode = 1;
    return;
  }
  const [slug] = args;
  await withProjectLock(slug, async dir => {
    await assertApp(dir);
    const cli = await resolveOpenDesignCli();
    console.log(`OpenDesign CLI ${cli.version}  ${cli.path}`);
    const { id } = await bindProject(dir, slug, true);
    console.log(`${slug} 已绑定 OpenDesign 项目 ${id}`);
  });
}

main(process.argv.slice(2)).catch(error => { console.error(`错误：${error.message}`); process.exitCode = 1; });
