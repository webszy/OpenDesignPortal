import assert from "node:assert/strict";
import test from "node:test";
import { buildCatalog, buildPrdEntries, buildPrdVersions, comparePrdVersions, missingPageConfig, normalizeSpecified, pickDefault, pickPrdEntry, readableLabel } from "../catalog.mjs";
import { componentVersion } from "../preview-files.mjs";

const record = (file, title = "", name = file) => ({ file, name, title });

test("versioned components follow explicit module references and reject mixed previews", () => {
  const script = '<script type="module" src="../../assets/components/v/3/index.js"></script>';
  const screen = "screens/group/home.html";
  assert.equal(componentVersion(screen, script), "3");
  assert.equal(componentVersion(screen, '<a href="../../assets/components/v/3/index.js">Source</a>'), "");
  assert.equal(componentVersion(screen, "<p>assets/components/v/1/index.js</p>"), "");
  assert.equal(componentVersion("synced/" + screen, script), "");
  assert.throws(() => componentVersion(screen, script + '<link rel="stylesheet" href="../../assets/components/v/1/styles.css">'), /版本不一致/);
  assert.throws(() => componentVersion("components/v/1/sample.html", script.replace("../../", "../../../")), /版本不一致/);
});

test("readable labels prefer the document title, then a filename", () => {
  assert.equal(readableLabel("screens/home.html", "App 首页"), "App 首页");
  assert.equal(readableLabel("screens/home.html", "home"), "Home");
  assert.equal(readableLabel("marketing/app-store/hero-shot.png", ""), "Hero Shot");
});

test("default design prefers an explicit page, then home, index, and the first page", () => {
  const screens = [
    { file: "screens/about.html", name: "screens/about.html", href: "screens/about.html", kind: "html" },
    { file: "screens/home.html", name: "screens/home.html", href: "screens/home.html", kind: "html" },
    { file: "screens/index.html", name: "screens/index.html", href: "screens/index.html", kind: "html" },
  ];
  const prototypes = [
    { file: "prototypes/home.html", name: "prototypes/home.html", href: "prototypes/home.html", kind: "html" },
  ];
  assert.equal(pickDefault(screens, prototypes, "prototypes/flow.html"), "screens/home.html");
  assert.equal(pickDefault(screens, prototypes, "prototypes/home.html"), "prototypes/home.html");
  assert.equal(pickDefault(screens, prototypes, "index.html"), "screens/home.html");
  assert.equal(pickDefault(screens, prototypes, ""), "screens/home.html");
  assert.equal(pickDefault(screens.filter((item) => item.file !== "screens/home.html"), [], ""), "screens/index.html");
  assert.equal(pickDefault([{ file: "screens/about.html", name: "screens/about.html", href: "screens/about.html", kind: "html" }], [], ""), "screens/about.html");
  assert.equal(normalizeSpecified("../index.html"), "");
  assert.equal(normalizeSpecified("preview/screens/home.html"), "screens/home.html");
});

test("pages keep screens and prototypes apart and honor project order", () => {
  const catalog = buildCatalog([
    record("screens/home.html", "App 首页"),
    record("screens/onboarding/welcome.html", "Welcome"),
    record("screens/onboarding/permissions.html", ""),
    record("screens/wallet/balance.html", "Balance"),
    record("screens/desktop/overview.html", "Overview"),
    record("screens/tablet-settings.html", ""),
    record("prototypes/purchase.html", "购买"),
    record("components/card.html", "Card", "components/card.html"),
  ], "", {
    screens: [
      { file: "screens/wallet/balance.html", label: "余额", group: "资产", device: "mobile", order: 0 },
      { file: "screens/missing.html", label: "不存在" },
    ],
  });

  const balance = catalog.screens.find((item) => item.file === "screens/wallet/balance.html");
  assert.equal(balance.label, "余额");
  assert.equal(balance.section, "资产");
  assert.equal(balance.device, "mobile");
  assert.equal(balance.order, 0);
  assert.equal(balance.width, 390);
  assert.equal(catalog.screens[0].file, "screens/wallet/balance.html");
  assert.equal(catalog.screens.some((item) => item.label === "不存在"), false);
  assert.equal(catalog.screens.find((item) => item.file === "screens/onboarding/welcome.html").section, "Onboarding");
  assert.equal(catalog.screens.find((item) => item.file === "screens/onboarding/permissions.html").label, "Permissions");
  assert.equal(catalog.screens.find((item) => item.file === "screens/home.html").section, "");
  assert.equal(catalog.screens.find((item) => item.file === "screens/desktop/overview.html").device, "desktop");
  assert.equal(catalog.screens.find((item) => item.file === "screens/desktop/overview.html").width, 1440);
  assert.equal(catalog.screens.find((item) => item.file === "screens/tablet-settings.html").device, "tablet");
  assert.equal(catalog.screens.some((item) => item.file.startsWith("prototypes/")), false);
  assert.equal(catalog.prototypes.map((item) => item.file).join(","), "prototypes/purchase.html");
  assert.equal(catalog.prototype, null);
  assert.equal(catalog.prototypes[0].section, "");
  assert.equal(catalog.components[0].group, "components");
});

test("screen descriptions are trimmed and stay on screens", () => {
  const long = "说明".repeat(200);
  const catalog = buildCatalog([
    record("screens/today.html", "Today"),
    record("screens/settings.html", "Settings"),
    record("components/card.html", "Card"),
  ], "", {
    screens: [
      { file: "screens/today.html", description: "  把今天要做的事放在一处。 \n 下一句  " },
      { file: "screens/settings.html", description: "   " },
    ],
    components: [{ file: "components/card.html", description: long }],
  });
  assert.equal(catalog.screens.find((item) => item.file === "screens/today.html").description, "把今天要做的事放在一处。 下一句");
  assert.equal(Object.hasOwn(catalog.screens.find((item) => item.file === "screens/settings.html"), "description"), false);
  assert.equal(Object.hasOwn(catalog.components[0], "description"), false);
  const clipped = buildCatalog([record("screens/today.html")], "", {
    screens: [{ file: "screens/today.html", description: long }],
  });
  assert.equal(clipped.screens[0].description.length, 240);
});

test("file meta yields to the project page config", () => {
  const catalog = buildCatalog([
    record("screens/home.html", "App 首页"),
  ].map((item) => ({ ...item, page: { label: "来自文件", device: "tablet", section: "文件分组", order: 4 } })), "", {
    screens: [{ file: "screens/home.html", label: "来自配置", device: "desktop", group: "配置分组" }],
  });
  const home = catalog.screens[0];
  assert.equal(home.label, "来自配置");
  assert.equal(home.section, "配置分组");
  assert.equal(home.device, "desktop");
  assert.equal(home.width, 1440);
  assert.equal(home.order, 0);
});

test("catalog groups assets, skips the workbench, and keeps duplicate hrefs", () => {
  const catalog = buildCatalog([
    record("index.html", "Workbench"),
    record("screens/home.html", "App 首页"),
    record("synced/screens/home.html", "App 首页", "screens/home.html"),
    record("prototypes/flow.html", ""),
    record("components/button.html", "Primary Button"),
    record("marketing/app-store/hero-shot.png"),
    record("marketing/google-play/icon.webp"),
    record("marketing/ads/spot.mp4"),
    record("marketing/ads/banner.html", "Banner"),
    record("synced/remote/page.html", "Remote", "remote/page.html"),
    record("assets/favicon.svg"),
  ], "screens/home.html");

  assert.equal(catalog.default, "screens/home.html");
  assert.deepEqual(catalog.screens.map((item) => item.href), ["screens/home.html", "synced/remote/page.html", "synced/screens/home.html"]);
  assert.equal(catalog.screens[0].label, "App 首页 (screens/home.html)");
  assert.equal(catalog.screens[0].kind, "html");
  assert.equal(catalog.screens.find((item) => item.href === "screens/home.html").name, "preview/screens/home.html");
  assert.equal(catalog.prototypes[0].label, "Flow");
  assert.equal(catalog.components[0].label, "Primary Button");
  assert.equal(catalog["app-store"][0].kind, "image");
  assert.equal(catalog["google-play"][0].kind, "image");
  assert.deepEqual(catalog.ads.map((item) => item.kind), ["html", "video"]);
  assert.equal(catalog.screens.some((item) => item.file === "index.html"), false);
  assert.equal(catalog.prototype, null);
  assert.deepEqual(catalog.prd, []);
});

test("prd entries keep original names, sizes, and nested documents", () => {
  const items = buildPrdEntries([
    { file: "prd/specs/产品需求.md", size: 1536 },
    { file: "prd/notes.txt", size: 12 },
    { file: "prd/budget.xlsx", size: 2048 },
    { file: "prd/deck.pptx", size: 9 },
    { file: "prd/brief.docx", size: 80 },
    { file: "prd/readme.md", size: 4 },
    { file: "prd/skip.exe", size: 10 },
    { file: "prd/.hidden.md", size: 3 },
    { file: "prd/../secret.md", size: 3 },
    { file: "screens/home.html", size: 20 },
  ]);
  assert.deepEqual(items.map((item) => item.filename), ["brief.docx", "budget.xlsx", "deck.pptx", "notes.txt", "readme.md", "产品需求.md"]);
  const spec = items.find((item) => item.filename === "产品需求.md");
  assert.equal(spec.file, "prd/specs/产品需求.md");
  assert.equal(spec.href, "prd/specs/" + encodeURIComponent("产品需求.md"));
  assert.equal(spec.section, "specs");
  assert.equal(spec.kind, "markdown");
  assert.equal(spec.size, 1536);
  assert.equal(spec.label, "产品需求.md");
  assert.equal(items.find((item) => item.filename === "notes.txt").kind, "text");
  assert.equal(items.find((item) => item.filename === "budget.xlsx").kind, "excel");
  assert.equal(items.find((item) => item.filename === "brief.docx").kind, "word");
  assert.equal(items.find((item) => item.filename === "deck.pptx").kind, "presentation");
  assert.equal(items.find((item) => item.filename === "readme.md").section, "");
});

test("prd html is listed and style, script, image, and font assets are not", () => {
  const items = buildPrdEntries([
    { file: "prd/guide.html", size: 20 },
    { file: "prd/index.htm", size: 8 },
    { file: "prd/index.html", size: 30 },
    { file: "prd/styles.css", size: 10 },
    { file: "prd/images/hero.png", size: 40 },
    { file: "prd/app.js", size: 12 },
    { file: "prd/fonts/text.woff2", size: 14 },
    { file: "prd/notes.txt", size: 4 },
    { file: "prd/specs/extra.html", size: 6 },
  ]);
  assert.deepEqual(items.map((item) => item.file), [
    "prd/guide.html",
    "prd/index.htm",
    "prd/index.html",
    "prd/notes.txt",
    "prd/specs/extra.html",
  ]);
  assert.equal(items.find((item) => item.file === "prd/index.html").kind, "html");
  assert.equal(items.find((item) => item.file === "prd/specs/extra.html").section, "specs");
  assert.equal(pickPrdEntry(items), "prd/index.html");
  assert.equal(pickPrdEntry(items.filter((item) => item.file !== "prd/index.html")), "prd/index.htm");
  assert.equal(pickPrdEntry(items.filter((item) => !/^prd\/index\.html?$/i.test(item.file))), "prd/guide.html");
  assert.equal(pickPrdEntry([]), null);
  assert.equal(items.find((item) => item.file === "prd/index.html").version, "legacy");
});

test("prd versions sort by number, keep metadata, and leave legacy unversioned files in place", () => {
  const items = buildPrdEntries([
    { file: "prd/index.html", size: 10 },
    { file: "prd/specs/brief.docx", size: 4 },
    { file: "prd/v1.2/index.html", size: 8 },
    { file: "prd/v1.9/index.html", size: 8 },
    { file: "prd/v1.10/index.html", size: 8 },
    { file: "prd/v1.10/guide.html", size: 6 },
    { file: "prd/v1.10/attachments/notes.txt", size: 3 },
    { file: "prd/v1.10/styles.css", size: 2 },
    { file: "prd/v1.10/version.json", size: 2 },
    { file: "prd/v1.10/app.js", size: 2 },
    { file: "prd/notes/extra.md", size: 5 },
  ]);
  assert.deepEqual(items.map((item) => item.file), [
    "prd/index.html",
    "prd/notes/extra.md",
    "prd/specs/brief.docx",
    "prd/v1.10/attachments/notes.txt",
    "prd/v1.10/guide.html",
    "prd/v1.10/index.html",
    "prd/v1.2/index.html",
    "prd/v1.9/index.html",
  ]);
  assert.equal(items.find((item) => item.file === "prd/v1.10/index.html").version, "v1.10");
  assert.equal(items.find((item) => item.file === "prd/v1.10/index.html").section, "");
  assert.equal(items.find((item) => item.file === "prd/v1.10/attachments/notes.txt").section, "attachments");
  assert.equal(items.find((item) => item.file === "prd/index.html").version, "legacy");
  assert.equal(items.find((item) => item.file === "prd/specs/brief.docx").version, "legacy");
  const versions = buildPrdVersions(items, [
    { id: "v1.10", version: "1.10", date: "2026-04-02", changelog: "Rewards" },
    { id: "v1.9", version: "", date: "", changelog: "" },
    { id: "v1.2", version: "1.2", date: "2026-01-01", changelog: "First release" },
  ]);
  assert.deepEqual(versions.map((item) => item.id), ["v1.10", "v1.9", "v1.2", "legacy"]);
  assert.deepEqual(versions.map((item) => item.version), ["1.10", "v1.9", "1.2", "Legacy"]);
  assert.equal(versions[0].latest, true);
  assert.equal(versions[1].latest, false);
  assert.equal(versions[1].date, "");
  assert.equal(versions[1].changelog, "");
  assert.equal(versions[3].legacy, true);
  assert.equal(versions[3].date, "");
  assert.equal(versions[3].changelog, "");
  assert.equal(comparePrdVersions(versions[0], versions[1]) < 0, true);
  assert.equal(pickPrdEntry(items, versions), "prd/v1.10/index.html");
  const older = versions.filter((item) => item.id === "v1.2");
  assert.equal(pickPrdEntry(items, older), "prd/v1.2/index.html");
});

test("prototype entry is index.html or an explicit config path", () => {
  const pages = [
    record("screens/home.html", "Home"),
    record("prototypes/purchase.html", "购买"),
  ];
  assert.equal(buildCatalog(pages, "").prototype, null);
  assert.equal(buildCatalog([...pages, record("prototypes/index.html", "App")], "").prototype, "prototypes/index.html");
  assert.equal(buildCatalog(pages, "", { prototype: "prototypes/purchase.html" }).prototype, "prototypes/purchase.html");
  const missing = buildCatalog([...pages, record("prototypes/index.html", "App")], "", {
    prototype: "prototypes/missing.html",
    screens: [{ file: "screens/missing.html", label: "不存在" }],
  });
  assert.equal(missing.prototype, null);
  assert.equal(missing.screens.some((item) => item.file === "screens/missing.html"), false);
  assert.deepEqual(missingPageConfig(missing, {
    prototype: "prototypes/missing.html",
    screens: [{ file: "screens/missing.html", label: "不存在" }],
  }), ["screens/missing.html"]);
  const chosen = buildCatalog([...pages, record("prototypes/index.html", "App")], "", {
    prototype: "prototypes/purchase.html",
    prototypes: [{ file: "prototypes/purchase.html", label: "结账" }],
  });
  assert.equal(chosen.prototype, "prototypes/purchase.html");
  assert.equal(chosen.prototypes.find((item) => item.file === "prototypes/purchase.html").label, "结账");
});

test("component preview sizes can be shorter than a screen", () => {
  const catalog = buildCatalog([
    record("components/tab-bar.html", "TabBar"),
    record("screens/home.html", "Home"),
  ], "", {
    components: [{ file: "components/tab-bar.html", width: 390, height: 64 }],
    screens: [{ file: "screens/home.html", width: 390, height: 64 }],
  });
  const tabBar = catalog.components[0];
  assert.equal(tabBar.configuredSize, true);
  assert.equal(tabBar.width, 390);
  assert.equal(tabBar.height, 64);
  const home = catalog.screens[0];
  assert.equal(home.configuredSize, false);
  assert.equal(home.width, 390);
  assert.equal(home.height, 844);
});

test("unconfigured components keep the device preset and are not a fixed preview size", () => {
  const catalog = buildCatalog([
    record("components/tab-bar.html", "TabBar"),
  ], "");
  const tabBar = catalog.components[0];
  assert.equal(tabBar.configuredSize, false);
  assert.equal(tabBar.width, 390);
  assert.equal(tabBar.height, 844);
});
