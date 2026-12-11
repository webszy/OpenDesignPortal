import assert from "node:assert/strict";
import test from "node:test";
import { buildCatalog } from "../catalog.mjs";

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
