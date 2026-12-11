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

test("the prompt fills the fixed template and can add the design size", () => {
  const text = implementationPrompt({
    projectName: "走路赚钱 App",
    screenName: "Home",
    url: "https://design.zmobi.work/walk-earn/screens/home.html",
    width: 390,
    height: 844,
  });
  assert.match(text, /^请根据以下 HTML 设计稿，在当前项目中高保真实现对应页面。/);
  assert.match(text, /项目：走路赚钱 App\n页面：Home\n/);
  assert.match(text, /HTML 设计稿地址：\nhttps:\/\/design\.zmobi\.work\/walk-earn\/screens\/home\.html\n\n设计尺寸：390 × 844\n/);
  assert.match(text, /7\. 完成后对照原始设计稿进行视觉检查，修正明显差异。$/);
  assert.equal(text.includes("{{"), false);
  const plain = implementationPrompt({
    projectName: "Walk",
    screenName: "Home",
    url: "https://design.zmobi.work/walk-earn/screens/home.html",
  });
  assert.equal(plain.includes("设计尺寸"), false);
});
