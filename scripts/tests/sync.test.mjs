import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, realpath, rename, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const source = fileURLToPath(new URL("../../", import.meta.url));
const readJson = async file => JSON.parse(await readFile(file, "utf8"));
const doc = body => "<!doctype html><html><body>" + body + "</body></html>";

// Reproduce the installed CLI's JSON shapes and its immediate exit after writing bytes.
const fixtureCli = `
import fs from "node:fs";
const args = process.argv.slice(2), [group, verb, id] = args;
const config = process.env.FIXTURE;
const state = JSON.parse(fs.readFileSync(config));
const print = data => process.stdout.write(JSON.stringify(data));
if (args.includes("--help")) console.log("od project list | od project info | od project import-folder --name --json | od files list | od files read | od export --project --format html --out");
else if (args.includes("--version")) console.log("1.0.0");
else {
  fs.appendFileSync(config + ".calls", JSON.stringify(args) + "\\n");
  if (group === "project" && verb === "list") print({ projects: state.projects });
  else if (group === "project" && verb === "info") print({ project: state.projects.find(p => p.id === id) });
  else if (group === "project" && verb === "import-folder") {
    const project = {id: "p" + state.projects.length, metadata:{baseDir: id}};
    state.projects.push(project); fs.writeFileSync(config, JSON.stringify(state)); print({project});
  } else if (group === "files" && verb === "list") {
    print(state.badList === id ? {} : {files: Object.entries(state.files[id] || {}).map(([name,v]) => ({path:name, size:v.size}))});
  } else if (group === "files" && verb === "read") {
    const v = state.files[id][args[3]]; if (!v?.size) process.exit(1);
    process.stdout.write(Buffer.alloc(v.size, 0xa5)); process.exit(0);
  } else if (group === "export") {
    const v = state.files[args[args.indexOf("--project")+1]][verb];
    if (!v?.export) process.exit(1);
    fs.writeFileSync(args[args.indexOf("--out")+1], v.export);
  } else process.exit(2);
}
`;

test("registration, complete binary reads, atomic multi-App sync and publish failure gates", async t => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "opendesignportal-regression-"));
  t.after(() => rm(tmp, { recursive: true, force: true }));
  const repo = path.join(tmp, "repo"), cli = path.join(tmp, "od.mjs"), config = path.join(tmp, "daemon.json");
  const projects = path.join(repo, "projects");
  await mkdir(repo);
  for (const dir of ["scripts", "portal", "_template", "components"]) await cp(path.join(source, dir), path.join(repo, dir), { recursive: true });
  await mkdir(path.join(repo, "node_modules/.bin"), { recursive: true });
  await symlink(path.join(source, "node_modules/parse5"), path.join(repo, "node_modules/parse5"));
  const deployed = path.join(tmp, "deploy-called");
  await writeFile(path.join(repo, "node_modules/.bin/wrangler"),
    '#!/usr/bin/env node\nrequire("fs").appendFileSync(process.env.DEPLOY_LOG, "deploy\\n");', { mode: 0o755 });
  await writeFile(cli, fixtureCli);
  await writeFile(config, JSON.stringify({ projects: [], files: {} }));
  async function put(rel, value) {
    const file = path.join(projects, rel);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, value);
  }
  function run(script, args = [], success = true, env = {}) {
    const r = spawnSync(process.execPath, [path.join(repo, "scripts", script + ".mjs"), ...args], {
      cwd: repo, encoding: "utf8",
      env: { ...process.env, OPEN_DESIGN_CLI: cli, OD_DAEMON_URL: "http://127.0.0.1:1", FIXTURE: config, DEPLOY_LOG: deployed, APPSAIL_ACCESS_CONFIRMED: "1", ...env },
    });
    assert.equal(r.status === 0, success, r.stdout + r.stderr);
    return r.stdout + r.stderr;
  }

  const adapter = (script, ...args) => run("integrations/opendesign/" + script, ...args);

  // A workbench at the repository root must not enter project discovery.
  await cp(path.join(repo, "_template"), path.join(repo, "outside"), { recursive: true });
  adapter("sync", ["--all"], true, { OPEN_DESIGN_CLI: "/absent-od" });
  run("build");
  await assert.rejects(readFile(path.join(repo, "dist/outside/index.html")), { code: "ENOENT" });

  const canvasStyle = path.join(repo, "dist/html-canvas/styles.css");
  const previousStyle = await readFile(canvasStyle);
  for (const slug of ["html-canvas", "assets"]) {
    assert.match(run("create-project", [slug], false), /公共资源目录冲突/);
    await assert.rejects(readFile(path.join(projects, slug, "project.json")), { code: "ENOENT" });
    await put(slug + "/preview/index.html", doc("design project"));
    await put(slug + "/preview/styles.css", "/* project style */");
    assert.match(run("build", [], false), /公共资源目录冲突/);
    assert.deepEqual(await readFile(canvasStyle), previousStyle);
    await rm(path.join(projects, slug), { recursive: true });
  }

  // A local project is never registered or synced implicitly, even in a mixed workspace.
  run("create-project", ["local-only"]);
  assert.match(adapter("sync", [], true, { OPEN_DESIGN_CLI: "/absent-od" }), /没有可同步/);
  assert.match(adapter("sync", ["local-only"], false, { OPEN_DESIGN_CLI: "/absent-od" }), /node scripts\/integrations\/opendesign\/bind\.mjs local-only/);
  assert.match(adapter("publish", ["--all"], false), /已取消发布/);
  await assert.rejects(readFile(deployed), { code: "ENOENT" });
  await assert.rejects(readFile(config + ".calls"), { code: "ENOENT" });
  assert.match(adapter("cli"), /OpenDesign CLI 1.0.0/);

  run("create-project", ["alpha"]);
  adapter("bind", ["alpha"]);
  await assert.rejects(readFile(path.join(repo, "alpha/project.json")), { code: "ENOENT" });
  await put("alpha/preview/screens/one.html", doc("Native"));
  const id = (await readJson(path.join(projects, "alpha/project.json"))).openDesignProjectId;
  await rm(path.join(projects, "alpha/project.json"));
  adapter("bind", ["alpha"]);
  adapter("bind", ["alpha"]);
  run("create-project", ["beta"]);
  adapter("bind", ["beta"]);
  const state = await readJson(config);
  assert.equal(state.projects.length, 2);
  assert.equal(state.projects[0].metadata.baseDir, await realpath(path.join(projects, "alpha")));
  assert.equal((await readJson(path.join(projects, "alpha/project.json"))).openDesignProjectId, id);
  state.projects.push({
    id: "plink",
    resolvedDir: "/Library/Application Support/Open Design/data/projects/plink",
    metadata: { linkedDirs: [path.join(projects, "gamma")] },
  });
  await writeFile(config, JSON.stringify(state));
  run("create-project", ["gamma"]);
  adapter("bind", ["gamma"]);
  assert.equal((await readJson(config)).projects.length, 3);
  assert.equal((await readJson(path.join(projects, "gamma/project.json"))).openDesignProjectId, "plink");
  const local = doc('<script type="module" src="../js/main.js"></script>');
  await put("alpha/screens/one.html", local);
  await put("alpha/js/main.js", 'import "./detail.js"; fetch("./data.json");');
  await put("alpha/js/detail.js", 'export const ok = true;');
  await put("alpha/screens/data.json", "{}");
  state.files.p0 = {
    "preview/index.html": {}, "preview/screens/one.html": {}, "screens/one.html": {},
    "remote/page.html": {export: doc('<a href="../preview/index.html">返回</a><img srcset="data:image/png;base64,AAAA 1x, ../media/image.bin 2x">')},
    "media/image.bin": {size: 260000}, "references/secret.html": {},
  };
  state.files.p1 = {"nested/second.html": {export: doc("B")}};
  await writeFile(config, JSON.stringify(state));
  // Recover an interrupted binding without importing or overwriting local-only projects.
  const pending = path.join(projects, "gamma/.opendesignportal-binding.json");
  const gammaConfig = path.join(projects, "gamma/project.json");
  await rename(gammaConfig, pending);
  const edited = { slug: "gamma", name: "Changed while the import was interrupted" };
  await writeFile(gammaConfig, JSON.stringify(edited));
  assert.match(adapter("bind", ["gamma"], false), /配置已更改/);
  assert.deepEqual(await readJson(gammaConfig), edited);
  assert.equal((await readJson(pending)).openDesignProjectId, "plink");
  await rm(gammaConfig);
  adapter("sync", ["--all"]);
  assert.equal((await readJson(path.join(projects, "gamma/project.json"))).openDesignProjectId, "plink");
  assert.equal((await readJson(config)).projects.length, 3);
  await assert.rejects(readFile(pending), { code: "ENOENT" });
  await assert.rejects(readFile(path.join(projects, "local-only/preview/synced/.opendesignportal-sync.json")), { code: "ENOENT" });
  assert.equal((await readJson(path.join(projects, "local-only/project.json"))).openDesignProjectId, undefined);
  const alpha = path.join(projects, "alpha/preview/synced"), beta = path.join(projects, "beta/preview/synced");
  assert.deepEqual(await readFile(path.join(alpha, "media/image.bin")), Buffer.alloc(260000, 0xa5));
  assert.equal(await readFile(path.join(alpha, "screens/one.html"), "utf8"), local);
  assert.equal(await readFile(path.join(alpha, "screens/data.json"), "utf8"), "{}");
  assert.match(await readFile(path.join(alpha, "preview/index.html"), "utf8"), /href="\.\.\/\.\.\/"/);
  await assert.rejects(readFile(path.join(alpha, "references/secret.html")), {code:"ENOENT"});
  await put("alpha/prd/v1.0/attachments/spec.pdf", "%PDF-fixture");
  await put("alpha/prd/v1.0/styles.css", "body{}");
  await put("alpha/preview/assets/unused.json", "{}");
  const previewSpecs = ["assets/DESIGN.md", "components/design.md", "marketing/ads/Design.MD"];
  for (const file of previewSpecs) await put("alpha/preview/" + file, "internal design spec");
  run("build", [], true, {OPEN_DESIGN_CLI:"/absent-od"});
  const portal = await readFile(path.join(repo, "dist/index.html"), "utf8");
  assert.ok(portal.includes('"href":"alpha/"'));
  await assert.rejects(readFile(path.join(repo, "dist/projects/alpha/index.html")), { code: "ENOENT" });
  const workbench = await readFile(path.join(repo, "dist/alpha/index.html"), "utf8");
  for (const file of previewSpecs) {
    await assert.rejects(readFile(path.join(repo, "dist/alpha", file)), { code: "ENOENT" });
    assert.ok(!workbench.includes(file), file);
  }
  for (const href of ["screens/one.html", "synced/screens/one.html", "synced/remote/page.html"]) assert.ok(workbench.includes('"href":"' + href + '"'));
  const share = await readJson(path.join(repo, "worker/.generated/share-files.json"));
  assert.ok(share.screens.includes("/beta/synced/nested/second.html"));
  assert.ok(share.screens.includes("/alpha/synced/screens/one.html"));
  for (const file of ["js/main.js", "js/detail.js", "screens/data.json", "media/image.bin"]) {
    assert.ok(share.assets.includes("/alpha/synced/" + file), file);
  }
  assert.ok(!share.assets.includes("/alpha/assets/unused.json"));
  assert.ok(![...share.screens, ...share.assets].some(file => file.startsWith("/alpha/prd/")));

  const previous = await readFile(path.join(alpha, ".opendesignportal-sync.json"));
  const oldBeta = await readFile(path.join(beta, "nested/second.html"));
  state.files.p0["remote/page.html"].export = doc("Next generation");
  state.badList = "p1";
  await writeFile(config, JSON.stringify(state));
  adapter("publish", [], false);
  assert.deepEqual(await readFile(path.join(alpha, ".opendesignportal-sync.json")), previous);
  assert.deepEqual(await readFile(path.join(beta, "nested/second.html")), oldBeta);
  await assert.rejects(readFile(deployed), {code:"ENOENT"});
  delete state.badList;
  state.files.p0["remote/page.html"].export = doc('<img src="missing.png">');
  await writeFile(config, JSON.stringify(state));
  adapter("sync", ["alpha"], false);
  assert.deepEqual(await readFile(path.join(alpha, ".opendesignportal-sync.json")), previous);
  state.files.p0["remote/page.html"].export = doc('<img src="http://127.0.0.1:1234/private.png">');
  await writeFile(config, JSON.stringify(state));
  assert.match(adapter("sync", ["alpha"], false), /引用本机服务/);
  assert.deepEqual(await readFile(path.join(alpha, ".opendesignportal-sync.json")), previous);
  state.files.p0["remote/page.html"].export = doc("New page");
  await writeFile(config, JSON.stringify(state));
  await put("alpha/preview/synced/handwritten.html", doc("Original"));
  adapter("sync", ["alpha"], false);
  assert.equal(await readFile(path.join(alpha, "handwritten.html"), "utf8"), doc("Original"));
  await rename(path.join(alpha, "handwritten.html"), path.join(projects, "alpha/handwritten.html"));
  await symlink(path.join(projects, "beta/project.json"), path.join(projects, "alpha/private-link"));
  await put("alpha/screens/one.html", doc('<img src="../private-link">'));
  adapter("sync", ["alpha"], false);
  assert.deepEqual(await readFile(path.join(alpha, ".opendesignportal-sync.json")), previous);
  await put("alpha/screens/one.html", local);

  await put("alpha/screens/one.html", doc('<img src="/references/secret.html">'));
  adapter("sync", ["alpha"], false);
  assert.deepEqual(await readFile(path.join(alpha, ".opendesignportal-sync.json")), previous);
  await put("alpha/screens/one.html", local);

  // A build failure after successful sync must also stop before the fake Wrangler.
  await put("beta/preview/index.html", doc("workbench marker missing"));
  adapter("publish", [], false);
  await assert.rejects(readFile(deployed), {code:"ENOENT"});
  await cp(path.join(repo, "_template/preview/index.html"), path.join(projects, "beta/preview/index.html"));
  const published = adapter("publish");
  assert.equal(published.match(/构建完成/g)?.length, 1);
  assert.equal(await readFile(deployed, "utf8"), "deploy\n");
  assert.equal(await readFile(path.join(projects, "alpha/screens/one.html"), "utf8"), local);
  delete state.files.p0["remote/page.html"];
  await writeFile(config, JSON.stringify(state));
  adapter("sync", ["--", "alpha"]);
  await assert.rejects(readFile(path.join(alpha, "remote/page.html")), {code:"ENOENT"});
  await assert.rejects(readFile(path.join(alpha, "media/image.bin")), {code:"ENOENT"});
  assert.equal(await readFile(path.join(beta, "nested/second.html"), "utf8"), doc("B"));
});

test("registration failure leaves the local project intact and never scaffolds an absent project", async t => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "opendesignportal-create-fail-"));
  t.after(() => rm(tmp, { recursive: true, force: true }));
  const repo = path.join(tmp, "repo");
  const cli = path.join(tmp, "od.mjs");
  await mkdir(repo);
  for (const dir of ["scripts", "_template"]) await cp(path.join(source, dir), path.join(repo, dir), { recursive: true });
  await writeFile(cli, `
    if (process.argv.includes("--help")) console.log("od project list | od project info | od project import-folder --name --json | od files list | od files read | od export --project --format html --out");
    else { console.error("token missing"); process.exit(1); }
  `);
  function run(script, slug) {
    return spawnSync(process.execPath, [path.join(repo, "scripts", script + ".mjs"), slug], {
      cwd: repo, encoding: "utf8", env: { ...process.env, OPEN_DESIGN_CLI: cli, OD_DAEMON_URL: "http://127.0.0.1:1" },
    });
  }
  const bind = "integrations/opendesign/bind";
  const missing = run(bind, "absent");
  assert.notEqual(missing.status, 0, missing.stdout + missing.stderr);
  await assert.rejects(readFile(path.join(repo, "projects/absent/preview/index.html")), { code: "ENOENT" });

  const created = run("create-project", "kept");
  assert.equal(created.status, 0, created.stdout + created.stderr);
  const kept = path.join(repo, "projects/kept");
  const before = await readFile(path.join(kept, "project.json"));
  const failed = run(bind, "kept");
  assert.notEqual(failed.status, 0, failed.stdout + failed.stderr);
  assert.match(failed.stderr, /token missing/);
  assert.match(await readFile(path.join(kept, "preview/index.html"), "utf8"), /opendesignportal-catalog/);
  assert.deepEqual(await readFile(path.join(kept, "project.json")), before);
  assert.equal((await readJson(path.join(kept, "project.json"))).openDesignProjectId, undefined);
});
