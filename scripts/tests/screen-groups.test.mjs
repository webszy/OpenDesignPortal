import assert from "node:assert/strict";
import test from "node:test";
import { buildCatalog, storePoster } from "../catalog.mjs";

test("page config and HTML metadata take priority over directories and filename versions", () => {
  const files = [
    "screens/walk/page_v10.html", "screens/walk/page_v2.html",
    "screens/walk/theme/page_v3.html", "screens/walk/page_v1.html", "screens/other/settings.html",
  ];
  const records = files.map(file => ({ file, name: file }));
  records[3].page = { section: "首页" };
  records[4].page = { section: "from HTML" };
  const catalog = buildCatalog(records, "", { screens: [{ file: files[4], group: "首页" }] });
  assert.deepEqual(catalog.screenGroups.map(g => [g.id, g.files]), [
    ["首页", [files[4], files[3]]], ["walk", [files[1], files[2], files[0]]],
  ]);
});

test("flat versions join the base page across exports, and independent files keep their own groups", () => {
  const items = [
    "screens/home_v10.html", "screens/settings.html", "synced/preview/screens/home_v2.html",
    "screens/home.html", "screens/home-with-welcome.html", "screens/home_v1beta.html",
    "synced/misc/a.html", "synced/misc/b.html",
  ].map(file => ({ file, name: file.replace(/^synced\/(?:preview\/)?/, "") }));
  const { screenGroups: groups } = buildCatalog(items, "", { screens: items });
  assert.deepEqual(groups.map(g => g.id), ["home", "settings", "home-with-welcome", "home_v1beta", "misc/a", "misc/b"]);
  assert.deepEqual(groups[0].files, [items[0].file, items[2].file, items[3].file]);
});

test("similarly named standalone files, folders and explicitly named groups have unambiguous routes", () => {
  const items = ["screens/about.html", "screens/about.htm", "screens/about/team.html", "screens/other.html"]
    .map(file => ({ file, name: file }));
  items[3].group = "file:screens/about.html";
  const { screenGroups: groups } = buildCatalog(items, "", { screens: items });
  assert.equal(new Set(groups.map(g => g.id)).size, items.length);
  for (const [index, group] of groups.entries()) {
    assert.deepEqual(group.files, [items[index].file]);
  }
  assert.deepEqual(buildCatalog([]).screenGroups, []);
  assert.deepEqual(buildCatalog([items[0]]).screenGroups[0].files, [items[0].file]);
});

test("a flat version family can span HTML extensions and a matching explicit group", () => {
  const items = [
    { file: "screens/walk_v10.htm", group: "walk" },
    { file: "screens/walk_v2.html" },
    { file: "screens/walk.htm" },
  ];
  const records = items.map(({ file }) => ({ file, name: file }));
  const { screenGroups } = buildCatalog(records, "", { screens: items });
  assert.deepEqual(screenGroups.map(group => group.files), [items.map(item => item.file)]);
});

test("configured group members keep array order ahead of automatically discovered versions", () => {
  const files = ["screens/home_v10.html", "screens/home_v2.html", "screens/home.html", "screens/home_v3.html"];
  const records = files.map(file => ({ file, name: file }));
  const screens = [files[1], files[2]].map(file => ({ file, group: "home" }));
  assert.deepEqual(buildCatalog(records, "", { screens }).screenGroups[0].files,
    [files[1], files[2], files[3], files[0]]);
});

test("screen descriptions normalize whitespace and omit empty or invalid values", () => {
  const screens = ["  说明\n第二行  ", " ", null, 1].map((description, i) => ({
    file: "screens/" + i + ".html", description,
  }));
  const records = screens.map(({ file }) => ({ file, name: file }));
  const catalog = buildCatalog(records, "", { screens });
  assert.deepEqual(catalog.screens.map(item => item.description), ["说明 第二行", undefined, undefined, undefined]);
});

test("store canvases group only HTML and keep identical group names local to each category", () => {
  const files = [
    "screens/en/start.html",
    "marketing/app-store/en/second.html", "marketing/app-store/en/first.html",
    "marketing/app-store/en/background.png", "marketing/app-store/demo.mp4",
    "marketing/google-play/en/one.html", "marketing/google-play/cover_v10.htm",
    "marketing/google-play/cover_v2.html", "marketing/google-play/cover.html",
    "marketing/ads/en/spot.html",
  ];
  const records = files.map(file => ({file, name: file}));
  records[1].page = {section: "other"};
  records[5].page = {section: "en"};
  const note = {x: 12, y: 20, text: "标题"};
  const catalog = buildCatalog(records, "", {
    "app-store": [
      {file: files[1], group: "en", width: 1320, height: 2868, annotations: [note], description: "封面"},
      {file: files[2]},
    ],
  });
  assert.deepEqual(catalog.screenGroups[0].files, [files[0]]);
  assert.deepEqual(catalog.storeGroups["app-store"], [{id: "en", label: "en", files: files.slice(1, 3)}]);
  const play = catalog.storeGroups["google-play"];
  assert.deepEqual(play.find(g => g.id === "en").files, [files[5]]);
  assert.deepEqual(play.find(g => g.id === "cover").files, [files[8], files[7], files[6]]);
  const first = catalog["app-store"][0];
  assert.deepEqual([first.width, first.height, first.description, first.annotations], [1320, 2868, "封面", [note]]);
  assert.deepEqual(buildCatalog([records[3]]).storeGroups, {"app-store": [], "google-play": []});
  assert.equal(catalog.ads[0].file, files[9]);
});

test("App Store groups numbered PNGs by locale and excludes editable SVGs", () => {
  const root = "marketing/app-store/";
  const records = ["it/1.png", "en-US/10.png", "en-US/2.png", "en-US/2.svg", "en-US/bg.png"].map(name => {
    const file = root + name;
    const shot = storePoster(file);
    return { file, name: file, poster: shot && { ...shot, width: 1320, height: 2868 } };
  });
  const catalog = buildCatalog(records);
  const groups = catalog.storeGroups["app-store"];
  assert.equal(groups.length, 2);
  assert.deepEqual(groups.find(g => g.id === "en-US").files, [records[2].file, records[1].file]);
  assert.deepEqual(groups.find(g => g.id === "it").files, [records[0].file]);
  const first = catalog["app-store"].find(item => item.poster);
  assert.deepEqual([first.width, first.height], [1320, 2868]);
  assert.equal(storePoster("marketing/google-play/it/1.png"), null);
});

test("App Store shows originals before variants, including rows without originals", () => {
  const records = ["1-b.png", "2-a.png", "1.png", "1-a.svg", "1-a.png"].map(name => {
    const file = "marketing/app-store/en-US/" + name;
    return { file, name: file, poster: storePoster(file) };
  });
  const catalog = buildCatalog(records);
  assert.deepEqual(catalog.storeGroups["app-store"][0].files, [2, 4, 0, 1].map(i => records[i].file));
});
