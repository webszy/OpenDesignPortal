import assert from "node:assert/strict";
import test from "node:test";
import { screenChromeName } from "../../portal/screen-label.js";
import { implementationPrompt, screenFileUrl } from "../../portal/screen-prompt.js";

const page = "http://127.0.0.1:8791/walk-earn/#screens";

test("screen URLs use the host serving the design, including local and preview ports", () => {
  const file = "screens/group/B%20%23%E9%A1%B5.html";
  for (const origin of ["http://127.0.0.1:8791", "https://preview.example", "https://design.zmobi.work"]) {
    for (const viewer of ["/walk-earn/#screens", "/walk-earn/index.html?version=v1#screens"]) {
      assert.equal(screenFileUrl(file, origin + viewer), origin + "/walk-earn/" + file);
    }
  }
});

test("screen URLs stay within the project and exclude the viewer itself", () => {
  assert.equal(screenFileUrl("#screens", page), "");
  assert.equal(screenFileUrl("/walk-earn/#screens", page), "");
  assert.equal(screenFileUrl("https://design.zmobi.work/walk-earn/#screens", page), "");
  assert.equal(screenFileUrl("https://evil.example/screens/home.html", page), "");
  assert.equal(screenFileUrl("../secrets.html", page), "");
  assert.equal(screenFileUrl("index.html", page), "");
});

test("artboard titles drop a repeated project suffix and prompts keep the full name", () => {
  assert.equal(screenChromeName("Walk · Walk Earn", "Walk Earn"), "Walk");
  assert.equal(screenChromeName("Settings · Walk Earn", "Walk Earn"), "Settings");
  assert.equal(screenChromeName("WALK · Splash Screen", "Walk Earn"), "WALK · Splash Screen");
  assert.equal(screenChromeName("Walk", "Walk Earn"), "Walk");
  assert.equal(screenChromeName("Walk · Walk Earn", ""), "Walk · Walk Earn");
});

test("signed prompts retain the complete delivery URL and design dimensions", () => {
  const text = implementationPrompt({
    projectName: "走路赚钱 App",
    screenName: "Home",
    slug: "walk-earn",
    file: "screens/home.html",
    url: "https://design.zmobi.work/walk-earn/screens/home.html?share=123.signature",
    width: 390,
    height: 844,
  });
  assert.match(text, /^请根据以下 HTML 设计稿，在当前项目中高保真实现对应页面。/);
  assert.match(text, /项目：走路赚钱 App\n页面：Home\n/);
  assert.match(text, /HTML 设计稿地址：\nhttps:\/\/design\.zmobi\.work\/walk-earn\/screens\/home\.html\?share=123\.signature\n\n设计尺寸：390 × 844\n/);
  assert.ok(text.includes("projects/walk-earn/preview/screens/home.html"));
  assert.match(text, /目标代码库.*签名链接/);
  assert.match(text, /7\. 完成后对照原始设计稿进行视觉检查，修正明显差异。$/);
  assert.equal(text.includes("{{"), false);
  const plain = implementationPrompt({
    projectName: "Walk",
    screenName: "Home",
    url: "https://design.zmobi.work/walk-earn/screens/home.html?share=123.signature",
  });
  assert.equal(plain.includes("设计尺寸"), false);
});

test("local prompts locate the selected file and describe how to edit and verify it without sharing", () => {
  const text = implementationPrompt({
    projectName: "Demo",
    screenName: "Page A",
    slug: "demo",
    file: "screens/group/A #页.html",
    width: 768,
    height: 1024,
  });
  for (const detail of [
    "projects/demo/preview/screens/group/A #页.html", "768 × 1024", "AGENTS.md", "DESIGN.md", "project.json",
    "prd/", "components/", "prototypes/", "marketing/", "preview/assets/", "相对路径", "目标代码库",
    "npm run dev:static", "npm run build", "/demo/", "检查页面、链接和资源",
  ]) assert.ok(text.includes(detail), detail);
  assert.doesNotMatch(text, /https?:\/\/|HTML 设计稿地址|share=|OpenDesign\b|npm run sync|\{\{/);
});

test("legacy exports are referenced as read-only previews", () => {
  const text = implementationPrompt({ slug: "demo", file: "synced/preview/screens/home.html" });
  assert.ok(text.includes("projects/demo/preview/synced/preview/screens/home.html"));
  assert.match(text, /不手改 preview\/synced\/、dist\//);
  assert.doesNotMatch(text, /components\/v\/\d/);
});

test("local and signed design prompts use the selected version and ordered reuse protocol", () => {
  for (const url of [undefined, "https://portal.test/demo/screens/sample.html?share=example"]) {
    const text = implementationPrompt({ slug: "demo", file: "screens/sample.html", componentVersion: "7", url });
    assert.match(text, /projects\/demo\/preview\/assets\/components\/v\/7\/index\.js/);
    assert.match(text, /Reuse before extending\. Extend before creating\./);
    assert.match(text, /Discover.*README\.md.*tokens\.css.*Reuse.*Configure.*Extend.*Create/s);
  }
});
