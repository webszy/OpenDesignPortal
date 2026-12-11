import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { buildPrdEntries, buildPrdVersions, pickPrdEntry } from "../catalog.mjs";
import { prdContentDisposition } from "../prd-http.mjs";
import { copyPrdFiles, isPrdSource, listPrdFiles, readPrdVersionMetas } from "../prd.mjs";
import { handleRequest } from "../../worker/index.js";
import { createSession, sessionCookie } from "../../worker/session.js";

const PASSWORD = "correct-horse";
const SECRET = "signing-secret-value";

test("prd source paths stay outside sync and direct links do not preview", () => {
  assert.equal(isPrdSource("prd"), true);
  assert.equal(isPrdSource("prd/specs/overview.md"), true);
  assert.equal(isPrdSource("preview/screens/home.html"), false);
  assert.equal(isPrdSource("preview/prd/note.md"), false);
  assert.equal(prdContentDisposition("/walk-earn/screens/home.html"), "");
  assert.equal(prdContentDisposition("/walk-earn/prd"), "");
  assert.equal(prdContentDisposition("/walk-earn/prd/../screens/home.html"), "");
  assert.equal(prdContentDisposition("/walk-earn/prd/index.html"), "");
  assert.equal(prdContentDisposition("/walk-earn/prd/styles.css"), "");
  assert.equal(prdContentDisposition("/walk-earn/prd/images/hero.png"), "");
  assert.equal(prdContentDisposition("/walk-earn/prd/v1.0/index.html"), "");
  assert.equal(prdContentDisposition("/walk-earn/prd/v1.0/styles.css"), "");
  assert.match(prdContentDisposition("/walk-earn/prd/v1.2/attachments/notes.md"), /^attachment;/);
  const header = prdContentDisposition("/walk-earn/prd/specs/" + encodeURIComponent("产品需求.md"));
  assert.match(header, /^attachment;/);
  assert.match(header, /filename\*=UTF-8''/);
  assert.match(header, /%E4%BA%A7%E5%93%81%E9%9C%80%E6%B1%82\.md/);
});

test("prd files keep their bytes and skip hidden or non-document files", async () => {
  const app = await mkdtemp(path.join(os.tmpdir(), "opendesignportal-prd-"));
  const destination = await mkdtemp(path.join(os.tmpdir(), "opendesignportal-prd-dist-"));
  try {
    await mkdir(path.join(app, "prd", "specs"), { recursive: true });
    await mkdir(path.join(app, "prd", "images"), { recursive: true });
    await mkdir(path.join(app, "prd", "fonts"), { recursive: true });
    await mkdir(path.join(app, "prd", "extras"), { recursive: true });
    const docx = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00, 0xff]);
    const html = "<!doctype html><link rel=\"stylesheet\" href=\"styles.css\"><img src=\"images/hero.png\"><script src=\"app.js\"></script><a href=\"extras/payload.bin\">x</a>";
    await writeFile(path.join(app, "prd", "index.html"), html);
    await writeFile(path.join(app, "prd", "styles.css"), "h1{color:blue}");
    await writeFile(path.join(app, "prd", "images", "hero.png"), Buffer.from([1, 2, 3]));
    await writeFile(path.join(app, "prd", "app.js"), "console.log(1)");
    await writeFile(path.join(app, "prd", "fonts", "text.woff2"), Buffer.from([4, 5]));
    await writeFile(path.join(app, "prd", "extras", "payload.bin"), Buffer.from([9]));
    await writeFile(path.join(app, "prd", "specs", "brief.docx"), docx);
    await writeFile(path.join(app, "prd", "notes.txt"), "hello");
    await writeFile(path.join(app, "prd", ".secret.md"), "hidden");
    await writeFile(path.join(app, "prd", "tool.exe"), "nope");
    const files = await listPrdFiles(app);
    assert.deepEqual(files.map((item) => item.rel), [
      "app.js",
      "extras/payload.bin",
      "fonts/text.woff2",
      "images/hero.png",
      "index.html",
      "notes.txt",
      "specs/brief.docx",
      "styles.css",
    ]);
    assert.equal(files.find((item) => item.rel === "specs/brief.docx").size, docx.length);
    await copyPrdFiles(files, destination);
    assert.deepEqual(await readFile(path.join(destination, "prd", "specs", "brief.docx")), docx);
    assert.equal(await readFile(path.join(destination, "prd", "notes.txt"), "utf8"), "hello");
    assert.equal(await readFile(path.join(destination, "prd", "index.html"), "utf8"), html);
    assert.deepEqual(await readFile(path.join(destination, "prd", "extras", "payload.bin")), Buffer.from([9]));
    await assert.rejects(readFile(path.join(destination, "prd", "tool.exe")));
    const entries = buildPrdEntries(files.map((item) => ({ file: "prd/" + item.rel, size: item.size })));
    assert.deepEqual(entries.map((item) => item.filename), ["index.html", "notes.txt", "brief.docx"]);
    assert.equal(entries.find((item) => item.filename === "index.html").kind, "html");
    await symlink(path.join(app, "prd", "notes.txt"), path.join(app, "prd", "link.txt"));
    await assert.rejects(listPrdFiles(app), /符号链接/);
  } finally {
    await rm(app, { recursive: true, force: true });
    await rm(destination, { recursive: true, force: true });
  }
});

test("prd versions stay separate and do not invent missing metadata", async () => {
  const app = await mkdtemp(path.join(os.tmpdir(), "opendesignportal-prd-versions-"));
  const destination = await mkdtemp(path.join(os.tmpdir(), "opendesignportal-prd-versions-dist-"));
  try {
    await mkdir(path.join(app, "prd", "v1.9"), { recursive: true });
    await mkdir(path.join(app, "prd", "v1.10", "attachments"), { recursive: true });
    await mkdir(path.join(app, "prd", "specs"), { recursive: true });
    const oldHtml = "<!doctype html><link rel=\"stylesheet\" href=\"styles.css\"><p>v1.9</p>";
    const newHtml = "<!doctype html><link rel=\"stylesheet\" href=\"styles.css\"><p>v1.10</p><a href=\"attachments/DeSiGn.Md\">Design</a>";
    await writeFile(path.join(app, "prd", "index.html"), "<!doctype html><p>legacy</p>");
    await writeFile(path.join(app, "prd", "specs", "brief.docx"), Buffer.from([1, 2]));
    await writeFile(path.join(app, "prd", "v1.9", "index.html"), oldHtml);
    await writeFile(path.join(app, "prd", "v1.9", "styles.css"), "h1{color:red}");
    await writeFile(path.join(app, "prd", "v1.10", "index.html"), newHtml);
    await writeFile(path.join(app, "prd", "v1.10", "styles.css"), "h1{color:blue}");
    await writeFile(path.join(app, "prd", "v1.10", "attachments", "DeSiGn.Md"), "internal design spec");
    await writeFile(path.join(app, "prd", "v1.10", "attachments", "design-notes.md"), "release notes");
    await writeFile(path.join(app, "prd", "v1.10", "version.json"), JSON.stringify({
      version: "1.10",
      date: "2026-04-02",
      changelog: "Rewards",
      extra: "ignore",
    }));
    const files = await listPrdFiles(app);
    const entries = buildPrdEntries(files.map((item) => ({ file: "prd/" + item.rel, size: item.size })));
    const versions = buildPrdVersions(entries, await readPrdVersionMetas(app));
    assert.deepEqual(versions.map((item) => item.id), ["v1.10", "v1.9", "legacy"]);
    assert.equal(versions[0].version, "1.10");
    assert.equal(versions[0].date, "2026-04-02");
    assert.equal(versions[0].changelog, "Rewards");
    assert.equal(versions[0].latest, true);
    assert.equal(versions[1].version, "v1.9");
    assert.equal(versions[1].date, "");
    assert.equal(versions[1].changelog, "");
    assert.equal(versions[2].version, "Legacy");
    assert.equal(versions[2].date, "");
    assert.equal(versions[2].changelog, "");
    assert.equal(pickPrdEntry(entries, versions), "prd/v1.10/index.html");
    assert.deepEqual(entries.filter((item) => item.version === "v1.10").map((item) => item.filename).sort(), ["design-notes.md", "index.html"]);
    await copyPrdFiles(files, destination);
    await assert.rejects(readFile(path.join(destination, "prd", "v1.10", "attachments", "DeSiGn.Md")), { code: "ENOENT" });
    assert.equal(await readFile(path.join(destination, "prd", "v1.10", "attachments", "design-notes.md"), "utf8"), "release notes");
    assert.equal(await readFile(path.join(destination, "prd", "v1.9", "index.html"), "utf8"), oldHtml);
    assert.equal(await readFile(path.join(destination, "prd", "v1.10", "index.html"), "utf8"), newHtml);
    assert.equal(await readFile(path.join(destination, "prd", "v1.9", "styles.css"), "utf8"), "h1{color:red}");
    assert.equal(await readFile(path.join(destination, "prd", "v1.10", "styles.css"), "utf8"), "h1{color:blue}");
    assert.equal(await readFile(path.join(destination, "prd", "index.html"), "utf8"), "<!doctype html><p>legacy</p>");
    await writeFile(path.join(app, "prd", "v1.10", "version.json"), "{");
    await assert.rejects(readPrdVersionMetas(app), /无法解析/);
  } finally {
    await rm(app, { recursive: true, force: true });
    await rm(destination, { recursive: true, force: true });
  }
});

test("a password is required before a prd file can be downloaded", async () => {
  const calls = [];
  const env = {
    PORTAL_PASSWORD: PASSWORD,
    SESSION_SECRET: SECRET,
    ASSETS: {
      async fetch(request) {
        calls.push(new URL(request.url).pathname);
        return new Response("prd-bytes", { status: 200, headers: { "content-type": "text/markdown; charset=utf-8" } });
      },
    },
    LOGIN_LIMIT: { async limit() { return { success: true }; } },
  };
  const url = "https://design.zmobi.work/walk-earn/prd/specs/overview.md";
  const blocked = await handleRequest(new Request(url), env);
  assert.equal(blocked.status, 401);
  const blockedHtml = await handleRequest(new Request("https://design.zmobi.work/walk-earn/prd/index.html"), env);
  const blockedCss = await handleRequest(new Request("https://design.zmobi.work/walk-earn/prd/styles.css"), env);
  assert.equal(blockedHtml.status, 401);
  assert.equal(blockedCss.status, 401);
  assert.equal(calls.length, 0);
  assert.equal((await blocked.text()).includes("prd-bytes"), false);
  assert.equal(blocked.headers.get("content-disposition"), null);

  const token = await createSession(env);
  const allowed = await handleRequest(new Request(url, { headers: { cookie: sessionCookie(token) } }), env);
  assert.equal(allowed.status, 200);
  assert.equal(await allowed.text(), "prd-bytes");
  assert.match(allowed.headers.get("content-disposition"), /attachment; filename="overview.md"/);
  const html = await handleRequest(new Request("https://design.zmobi.work/walk-earn/prd/index.html", { headers: { cookie: sessionCookie(token) } }), env);
  const css = await handleRequest(new Request("https://design.zmobi.work/walk-earn/prd/styles.css", { headers: { cookie: sessionCookie(token) } }), env);
  assert.equal(html.status, 200);
  assert.equal(await html.text(), "prd-bytes");
  assert.equal(html.headers.get("content-disposition"), null);
  assert.equal(css.status, 200);
  assert.equal(css.headers.get("content-disposition"), null);
  assert.deepEqual(calls, [
    "/walk-earn/prd/specs/overview.md",
    "/walk-earn/prd/index.html",
    "/walk-earn/prd/styles.css",
  ]);

  const screen = await handleRequest(new Request("https://design.zmobi.work/walk-earn/screens/home.html", {
    headers: { cookie: sessionCookie(token) },
  }), env);
  assert.equal(screen.headers.get("content-disposition"), null);
});
