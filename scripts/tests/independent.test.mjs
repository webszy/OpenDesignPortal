import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { Duplex } from "node:stream";
import { mkdir, mkdtemp, readFile, realpath, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { root } from "../projects.mjs";
import { buildPortalFixture } from "./portal-fixture.mjs";

const text = file => readFile(file, "utf8");
const readJson = async file => JSON.parse(await text(file));
const absent = file => assert.rejects(readFile(file), { code: "ENOENT" });

// Drive Node's HTTP parser in memory, including the actual serve-static middleware.
// Browser tests exercise the TCP listener separately.
async function localRequest(server, route, method = "GET") {
  const chunks = [];
  const stream = new Duplex({
    read() {},
    write(chunk, encoding, done) { chunks.push(chunk); done(); },
  });
  const finished = once(stream, "finish");
  server.emit("connection", stream);
  stream.push(`${method} ${route} HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
  await finished;
  stream.destroy();
  const response = Buffer.concat(chunks).toString("utf8");
  assert.match(response, /^HTTP\/1\.1 200 /, route);
  return response;
}

test("default commands and runtime modules stay free of integration dependencies and cycles", async () => {
  const pkg = await readJson(path.join(root, "package.json"));
  const specific = /integrations\/|open[-_ ]?design(?!portal)|\bOD_(BIN|DAEMON|SIDECAR)|\brun sync\b/i;
  for (const deps of [pkg.dependencies, pkg.devDependencies, pkg.optionalDependencies]) {
    for (const name of Object.keys(deps || {})) assert.doesNotMatch(name, specific);
  }
  for (const [name, cmd] of Object.entries(pkg.scripts)) {
    assert.notEqual(name, "sync");
    assert.doesNotMatch(name, specific);
    assert.doesNotMatch(cmd, specific, name);
  }
  const modules = new Map();
  for (const dir of ["scripts", "portal", "worker", "components/html-canvas"]) {
    for (const file of await readdir(path.join(root, dir))) {
      if (!/\.m?js$/.test(file)) continue;
      const id = dir + "/" + file;
      const source = await text(path.join(root, id));
      assert.doesNotMatch(source, specific, id);
      // The viewer imports its siblings as they are laid out by the build.
      const edges = Array.from(source.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["'](\.[^"']+\.m?js)["']/g),
        ([, rel]) => path.posix.join(dir, rel).replace(/^portal\/html-canvas\//, "components/html-canvas/"));
      modules.set(id, edges);
    }
  }
  const done = new Set();
  function visit(id, parents = []) {
    if (done.has(id)) return;
    assert.ok(!parents.includes(id), [...parents, id].join(" -> "));
    assert.ok(modules.has(id), "Unexpected local dependency " + id);
    for (const child of modules.get(id)) visit(child, [...parents, id]);
    done.add(id);
  }
  for (const id of modules.keys()) visit(id);
});

test("a workspace without adapters can create, edit, build and deliver both local and legacy files", async t => {
  const dir = await realpath(await mkdtemp(path.join(tmpdir(), "portal-independent-")));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const dist = await buildPortalFixture(dir, "native");
  const app = path.join(dir, "projects/native");
  const legacy = path.join(dir, "projects/canvas-qa");
  const execute = (name, ...args) => spawnSync(process.execPath, ["scripts/" + name + ".mjs", ...args], {
    cwd: dir, encoding: "utf8", env: { HOME: dir, PATH: path.dirname(process.execPath) },
  });
  await absent(path.join(dir, "scripts/integrations/opendesign/cli.mjs"));
  assert.deepEqual(await readJson(path.join(app, "project.json")), { slug: "native", name: "Native", desc: "" });
  for (const file of ["README.md", "AGENTS.md"]) {
    assert.doesNotMatch(await text(path.join(app, file)), /OpenDesign\b|run sync|\{\{APP_/);
  }
  const html = '<!doctype html><link rel="stylesheet" href="../assets/page.css"><main>Edited locally</main>';
  await writeFile(path.join(app, "preview/screens/home.html"), html);
  const components = "assets/components/v/1";
  const tokens = path.join(app, "preview", components, "tokens.css");
  const originalTokens = await text(tokens);
  const editedTokens = originalTokens + "\n:root { --odp-primary: purple; }\n";
  await writeFile(tokens, editedTokens);
  await writeFile(path.join(app, "preview", components, "unused.js"), "export const privateExample = true;");
  const metadata = JSON.stringify({ slug: "canvas-qa", openDesignProjectId: "old-id", custom: "keep" });
  await writeFile(path.join(legacy, "project.json"), metadata);
  await writeFile(path.join(legacy, "preview/screens/private.artifact.json"), "{}");
  const original = '<!doctype html><img src="http://localhost:5000/nonportable.png">';
  await writeFile(path.join(legacy, "preview/screens/home.html"), original);
  const output = path.join(legacy, "preview/synced");
  await mkdir(path.join(output, "preview/screens"), { recursive: true });
  await writeFile(path.join(output, "preview/screens/home.html"), "<!doctype html><main>Snapshot</main>");
  await writeFile(path.join(output, ".opendesignportal-sync.json"), JSON.stringify({version: 1, generated: ["preview/screens/home.html"]}));
  for (const slug of ["native", "canvas-qa"]) {
    const created = execute("create-project", slug);
    assert.equal(created.status, 0, created.stderr);
  }
  const built = execute("build");
  assert.equal(built.status, 0, built.stderr);
  assert.equal(await text(path.join(legacy, "project.json")), metadata);
  assert.equal(await text(path.join(legacy, "preview/screens/home.html")), original);
  assert.match(await text(path.join(dist, "canvas-qa/screens/home.html")), /synced\/preview\/screens\/home.html/);
  await absent(path.join(dist, "canvas-qa/screens/private.artifact.json"));
  await absent(path.join(dist, "canvas-qa/project.json"));
  const viewer = await text(path.join(dist, "native/index.html"));
  const catalog = JSON.parse(viewer.match(/id="opendesignportal-catalog"[^>]*>(.*?)<\/script>/s)[1]);
  for (const [kind, count] of Object.entries({screens: 4, components: 5, prototypes: 1, prd: 2})) {
    assert.equal(catalog[kind].length, count);
  }
  assert.equal(catalog.prototype, "prototypes/index.html");
  assert.deepEqual(catalog.prdVersions.map(ver => ver.id), ["v1.1", "v1.0"]);

  await t.test("each scaffold owns its components and only screen dependencies become public", async () => {
    assert.equal(await text(tokens), editedTokens);
    assert.equal(await text(path.join(dist, "native", components, "tokens.css")), editedTokens);
    assert.equal(await text(path.join(dist, "canvas-qa", components, "tokens.css")), originalTokens);
    const previews = catalog.components.filter(item => item.componentVersion === "1");
    assert.deepEqual(previews.map(item => item.label), ["Icon", "Button", "Dialog", "TabBar"]);
    assert.equal(catalog.screens.find(item => item.file === "screens/home.html").componentVersion, undefined);
    assert.equal(catalog.screens.find(item => item.file === "screens/home_v2.html").componentVersion, "1");
    const share = await readJson(path.join(dir, "worker/.generated/share-files.json"));
    const files = ["index.js", "styles.css", "tokens.css", "icon/paths.js"];
    for (const name of ["icon", "button", "dialog", "tabbar"]) {
      files.push(`${name}/index.js`, `${name}/styles.css`);
      const doc = path.join(components, name, "README.md");
      assert.match(await text(path.join(app, "preview", doc)), /Accessibility|accessibility/);
      await absent(path.join(dist, "native", doc));
    }
    for (const file of files) {
      const source = await text(path.join(app, "preview", components, file));
      assert.doesNotMatch(source, /https?:\/\/(?!www\.w3\.org\/2000\/svg)|OpenDesign\b|import\s+.*from\s+["'][^.]/i);
      assert.equal(await text(path.join(dist, "native", components, file)), source);
      assert.ok(share.assets.includes(`/native/${components}/${file}`), file);
    }
    assert.ok(!share.screens.some(file => file.includes("/components/")));
    assert.ok(!share.assets.some(file => /^\/native\/components\/|^\/canvas-qa\/assets\/components\/|\/unused.js$/.test(file)));
  });

  await t.test("static HTTP serves the generated pages and offers file handoff without a token", async () => {
    const { server } = await import(pathToFileURL(path.join(dir, "scripts/dev.mjs")));
    for (const route of ["/", "/native/", "/native/screens/home.html", "/native/assets/page.css",
      "/native/components/button.html", "/native/components/v/1/dialog.html", `/native/${components}/icon/paths.js`,
      `/native/${components}/tokens.css`, "/native/prototypes/index.html", "/native/prd/v1.1/index.html",
      "/canvas-qa/marketing/ads/listing.html", "/canvas-qa/synced/preview/screens/home.html"]) {
      const expected = await text(path.join(dist, route, route.endsWith("/") ? "index.html" : ""));
      assert.ok((await localRequest(server, route)).endsWith(expected), route);
    }
    const handoff = await localRequest(server, "/__portal/share", "POST");
    assert.match(handoff, /"localOnly":true/);
    assert.doesNotMatch(handoff, /share=|Set-Cookie/i);
    assert.match(await localRequest(server, "/canvas-qa/prd/v1.0/acceptance.txt"), /content-disposition: attachment/i);
  });

  await t.test("the Worker signs only the selected screen and protects other assets", async () => {
    // Use the generated policy and actual build bytes.
    const { default: worker } = await import(pathToFileURL(path.join(dir, "worker/entry.js")));
    const origin = "https://portal.test";
    const secret = () => randomBytes(32).toString("hex");
    const env = {
      PORTAL_PASSWORD: secret(), SESSION_SECRET: secret(), SHARE_SECRET: secret(),
      LOGIN_LIMIT: { limit: async () => ({success: true}) },
      ASSETS: { async fetch(req) {
        const url = new URL(req.url);
        assert.equal(url.search, "");
        return new Response(await readFile(path.join(dist, url.pathname)));
      } },
    };
    const get = (route, init) => worker.fetch(new Request(origin + route, init), env);
    const login = await get("/__portal/login", { method: "POST", body: new URLSearchParams({password: env.PORTAL_PASSWORD}) });
    assert.equal(login.status, 303);
    const cookie = login.headers.get("set-cookie").split(";")[0];
    const screen = "/native/screens/home.html";
    const issue = await get("/__portal/share", {
      method: "POST", headers: { origin, cookie, "Content-Type": "application/json" }, body: JSON.stringify({path: screen}),
    });
    assert.equal(issue.status, 200);
    const { url } = await issue.json();
    assert.equal(await (await get(url)).text(), html);
    assert.equal((await get(screen)).status, 401);
    assert.equal((await get("/native/assets/page.css")).status, 200);
    assert.equal((await get(`/native/${components}/button/index.js`)).status, 200);
    const token = new URL(url, origin).search;
    for (const route of ["/native/screens/first.html", "/native/prd/v1.1/index.html", "/native/prototypes/index.html",
      "/native/components/button.html", "/native/components/v/1/button.html", "/native/components/v/1/preview.js",
      `/native/${components}/unused.js`, `/canvas-qa/${components}/index.js`,
      "/canvas-qa/marketing/ads/listing.html", "/canvas-qa/synced/preview/screens/home.html"]) {
      assert.equal((await get(route + token)).status, 401, route);
      assert.equal((await get(route, { headers: { cookie } })).status, 200, route);
    }
    const attachment = await get("/canvas-qa/prd/v1.0/acceptance.txt", { headers: { cookie } });
    assert.match(attachment.headers.get("content-disposition"), /attachment/);
    assert.equal(await attachment.text(), "Canvas QA attachment\n");
  });

  await t.test("deploy builds once and refuses obsolete sync arguments", async () => {
    // This private .bin has no access to the real deployment executable.
    const bin = path.join(dir, "node_modules/.bin");
    await mkdir(bin);
    await writeFile(path.join(bin, "wrangler"), '#!/usr/bin/env node\nrequire("node:fs").writeFileSync("invoked", process.argv.slice(2).join(" "));', { mode: 0o755 });
    const { scripts } = await readJson(path.join(dir, "package.json"));
    assert.equal(scripts.publish, undefined);
    assert.equal(scripts.deploy, "node scripts/build.mjs --deploy");
    for (const arg of ["native", "--all"]) assert.notEqual(execute("build", "--deploy", arg).status, 0);
    assert.match(execute("build", "--deploy", "--help").stdout, /npm run deploy/);
    await absent(path.join(dir, "invoked"));
    const deploy = execute("build", "--deploy");
    assert.equal(deploy.status, 0, deploy.stderr);
    assert.equal(await text(path.join(dir, "invoked")), "deploy");
    assert.equal(deploy.stdout.match(/构建完成/g)?.length, 1);
  });
});
