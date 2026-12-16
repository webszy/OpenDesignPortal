import assert from "node:assert/strict";
import test from "node:test";
import {
  ARTBOARD_DESCRIPTION_BLOCK,
  ARTBOARD_DESCRIPTION_GAP,
  ARTBOARD_DESCRIPTION_HEIGHT,
  ARTBOARD_DESCRIPTION_LIMIT,
  ARTBOARD_LABEL_HEIGHT,
  ARTBOARD_TITLE_GAP,
  ARTBOARD_TITLE_HEIGHT,
  MAX_ZOOM,
  MIN_ZOOM,
  artboardActionBox,
  artboardDescription,
  artboardDescriptionBox,
  artboardLayers,
  artboardTitleBox,
  fitView,
  frameLoadStatus,
  isDrawableHref,
  layoutArtboards,
  resetView,
  supportsHtmlInCanvas,
  zoomAt,
} from "../../components/html-canvas/renderer.js";

test("legacy width-based rows wrap and keep labels above each page", () => {
  const boards = [
    { id: "a", width: 390, height: 844 },
    { id: "b", width: 390, height: 844 },
    { id: "c", width: 1440, height: 900 },
    { id: "d", width: 1440, height: 900 },
  ];
  const layout = layoutArtboards(boards,0);
  assert.deepEqual(layout.items.map((item) => item.id), ["a", "b", "c", "d"]);
  assert.equal(layout.items[0].x, 0);
  assert.equal(layout.items[1].x, 454);
  assert.equal(layout.items[2].x, 908);
  assert.equal(layout.items[3].x, 0);
  const wrappedY = 900 + ARTBOARD_LABEL_HEIGHT + 64;
  assert.equal(layout.items[3].y, wrappedY);
  assert.equal(layout.items[0].labelHeight, ARTBOARD_LABEL_HEIGHT);
  const layers = artboardLayers(layout.items[2]);
  assert.equal(layers.frame.y, layers.label.y + ARTBOARD_LABEL_HEIGHT);
  assert.equal(layers.frame.width, 1440);
  assert.equal(layout.bounds.maxX, 908 + 1440);
  assert.equal(layout.bounds.maxY, wrappedY + ARTBOARD_LABEL_HEIGHT + 900);
  assert.equal(layout.bounds.minX, 0);
  assert.equal(layout.bounds.minY, 0);
});

test("explicit coordinates stay put and other artboards still wrap from the origin", () => {
  const layout = layoutArtboards([
    { id: "fixed", width: 200, height: 200, x: -10, y: 15 },
    { id: "auto", width: 390, height: 844 },
  ]);
  assert.equal(layout.items[0].x, -10);
  assert.equal(layout.items[0].y, 15);
  assert.equal(layout.items[1].x, 0);
  assert.equal(layout.items[1].y, 0);
  assert.equal(layout.bounds.minX, -10);
  assert.equal(layout.bounds.minY, 0);
  const only = layoutArtboards([{ id: "fixed", width: 200, height: 200, x: 20, y: 30 }]);
  assert.equal(only.bounds.minX, 20);
  assert.equal(only.bounds.minY, 30);
  assert.equal(only.bounds.maxX, 220);
  assert.equal(only.bounds.maxY, 30 + ARTBOARD_LABEL_HEIGHT + 200);
});

test("fit, reset, and zoom keep the pointer anchored", () => {
  const bounds = { minX: 0, minY: 0, maxX: 1000, maxY: 500 };
  const fitted = fitView(bounds, 800, 600, 48);
  assert.equal(Math.round(fitted.zoom * 1000), 704);
  assert.equal(Math.round(fitted.panX), 48);
  const title = artboardTitleBox({ x: 0, y: 0, width: 1000 }, fitted);
  assert.equal(Math.round(title.y), Math.round(600 - (500 * fitted.zoom + fitted.panY)));
  assert.deepEqual(resetView({ minX: 0, minY: 20, maxX: 10, maxY: 30 }, 48), { zoom: 1, panX: 48, panY: 28 });
  const before = { zoom: 1, panX: 10, panY: 20 };
  const after = zoomAt(before, 110, 220, 2);
  assert.equal(after.zoom, 2);
  assert.equal(MIN_ZOOM, 0.5);
  assert.equal(MAX_ZOOM, 3);
  assert.equal(zoomAt(before, 110, 220, 0.1).zoom, MIN_ZOOM);
  assert.equal(zoomAt(before, 110, 220, 9).zoom, MAX_ZOOM);
  assert.equal((110 - after.panX) / after.zoom, (110 - before.panX) / before.zoom);
  assert.equal((220 - after.panY) / after.zoom, (220 - before.panY) / before.zoom);
});

test("fit includes all four screens and their fixed-height titles on narrow or short canvases", () => {
  const { items, bounds } = layoutArtboards(Array.from({ length: 4 }, (_, id) => ({ id, width: 390, height: 844 })));
  for (const [width, height] of [[800, 514], [800, 420]]) {
    const view = fitView(bounds, width, height);
    assert.ok(view.zoom < MIN_ZOOM);
    for (const item of items) {
      const title = artboardTitleBox(item, view);
      assert.ok(title.x >= 48 - 1e-8 && title.y >= 48 - 1e-8);
      assert.ok(title.x + title.width <= width - 48 + 1e-8);
      assert.ok((item.y + item.labelHeight + item.height) * view.zoom + view.panY <= height - 48 + 1e-8);
    }
    const closer = zoomAt(view, 100, 80, view.zoom * 1.1, view.zoom);
    assert.equal(closer.zoom, view.zoom * 1.1);
    assert.equal(zoomAt(closer, 100, 80, view.zoom / 2, view.zoom).zoom, view.zoom);
  }
});

test("iframe load distinguishes HTTP error documents, blank frames and missing timing data", async (t) => {
  const frame = (href, responseStatus) => ({
    contentWindow: { location: { href }, performance: { getEntriesByType: () => [{ responseStatus }] } },
  });
  const probe = t.mock.method(globalThis, "fetch", async () => new Response("Not found", { status: 404 }));
  const url = "https://example.test/screen.html";
  assert.equal(await frameLoadStatus(frame("about:blank")), "loading");
  assert.equal(await frameLoadStatus(frame(url, 200)), "ready");
  assert.equal(await frameLoadStatus(frame(url, 404)), "error");
  assert.equal(await frameLoadStatus(frame(url, 500)), "error");
  assert.equal(probe.mock.callCount(), 0);
  assert.equal(await frameLoadStatus(frame(url, 0)), "error");
  assert.equal(probe.mock.callCount(), 1);
});

test("descriptions reserve space only under screens that have one", () => {
  const described = layoutArtboards([
    { id: "a", width: 390, height: 844, description: "  今日任务  " },
    { id: "b", width: 390, height: 844, description: "   " },
    { id: "c", width: 390, height: 844 },
    { id: "d", width: 390, height: 844 },
    { id: "e", width: 390, height: 844 },
  ]);
  assert.equal(described.items[0].footerHeight, ARTBOARD_DESCRIPTION_BLOCK);
  assert.equal(described.items[1].footerHeight, 0);
  assert.equal(described.items[4].x, 0);
  assert.equal(described.items[4].y, ARTBOARD_LABEL_HEIGHT + 844 + ARTBOARD_DESCRIPTION_BLOCK + 64);
  const view = { zoom: 0.5, panX: 4, panY: 9 };
  const box = artboardDescriptionBox(described.items[0], view);
  const frameTop = ARTBOARD_LABEL_HEIGHT * view.zoom + view.panY;
  assert.equal(box.x, 4);
  assert.equal(box.y, frameTop + 844 * view.zoom + ARTBOARD_DESCRIPTION_GAP);
  assert.equal(box.width, 390 * view.zoom);
  assert.equal(box.height, ARTBOARD_DESCRIPTION_HEIGHT);
  assert.equal(artboardDescriptionBox(described.items[1], view), null);
  assert.equal(artboardDescription("x".repeat(300)).length, ARTBOARD_DESCRIPTION_LIMIT);
  assert.equal(artboardDescription(12), "");
});

test("title and action stay a fixed screen size on the artboard", () => {
  assert.equal(ARTBOARD_TITLE_HEIGHT, 28);
  assert.equal(ARTBOARD_TITLE_GAP, 6);
  assert.equal(ARTBOARD_LABEL_HEIGHT, 34);
  const item = { x: 10, y: 20, width: 390, height: 844, labelHeight: ARTBOARD_LABEL_HEIGHT };
  for (const zoom of [0.5, 1, 2]) {
    const view = { zoom, panX: 5, panY: 7 };
    const frameTop = (20 + ARTBOARD_LABEL_HEIGHT) * zoom + 7;
    const frameLeft = 10 * zoom + 5;
    const title = artboardTitleBox(item, view);
    assert.equal(title.height, 28);
    assert.equal(title.x, frameLeft);
    assert.equal(title.width, 390 * zoom);
    assert.equal(title.y, frameTop - 6 - 28);
    const box = artboardActionBox(item, view, { width: 28, height: 28 });
    assert.equal(box.width, 28);
    assert.equal(box.height, 28);
    assert.equal(box.x, frameLeft + 390 * zoom - 28);
    assert.equal(box.y, title.y);
  }
  const inset = artboardActionBox(item, { zoom: 0.5, panX: 0, panY: 0 }, { width: 32, height: 32, offset: 36 });
  const frameTop = (20 + ARTBOARD_LABEL_HEIGHT) * 0.5;
  assert.equal(inset.width, 32);
  assert.equal(inset.x, (10 + 390) * 0.5 - 32 - 36);
  assert.equal(inset.y, frameTop - 6 - 28 + (28 - 32) / 2);
});

test("drawable hrefs stay on the project and the API is detectable without a browser", () => {
  assert.equal(isDrawableHref("screens/home.html"), true);
  assert.equal(isDrawableHref("./screens/home.html"), true);
  assert.equal(isDrawableHref("screens/onboarding/welcome.html"), true);
  assert.equal(isDrawableHref("https://evil.example/a.html"), false);
  assert.equal(isDrawableHref("//evil.example/a.html"), false);
  assert.equal(isDrawableHref("/screens/home.html"), false);
  assert.equal(isDrawableHref("../secrets.html"), false);
  assert.equal(isDrawableHref("./../secrets.html"), false);
  assert.equal(isDrawableHref("screens/./home.html"), false);
  assert.equal(isDrawableHref("screens/%2E%2E/secrets.html"), false);
  assert.equal(isDrawableHref(""), false);
  assert.equal(supportsHtmlInCanvas(), false);
});

test("explicit rows keep variants together and clear the tallest board", () => {
  const boards = [1, 1, 1, 2].map((rowKey, id) => ({rowKey, id, width: 1320, height: id === 1 ? 3000 : 2868}));
  const {items} = layoutArtboards(boards, 2, 24, 12);
  assert.deepEqual(items.map(({x, y}) => [x, y]), [[0, 0], [1332, 0], [2664, 0], [0, 3000 + ARTBOARD_LABEL_HEIGHT + 24]]);
});
