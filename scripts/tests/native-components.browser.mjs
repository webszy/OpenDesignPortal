import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { appendFile, cp, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { openBrowser } from "../../components/html-canvas/tests/browser.mjs";
import { buildPortalFixture, withStaticPreview } from "./portal-fixture.mjs";

test("native components in an isolated project without adapters", async suite => {
  const root = await realpath(await mkdtemp(join(tmpdir(), "portal-components-")));
  suite.after(() => rm(root, { recursive: true, force: true }));
  await buildPortalFixture(root, "sample");
  const preview = join(root, "projects/sample/preview");
  const source = join(preview, "assets/components/v/1");
  const build = () => execFileSync(process.execPath, ["scripts/build.mjs"], { cwd: root });
  await cp(source, join(source, "../2"), { recursive: true });
  const separate = join(preview, "screens/last.html");
  await writeFile(separate, (await readFile(separate, "utf8")).replaceAll("/v/1/", "/v/2/"));
  build();

  const browser = await openBrowser();
  suite.after(() => browser.close());
  await withStaticPreview(root, async origin => {
    await suite.test("portal language persists without resetting search or the active preview", async () => {
      const page = await browser.newPage({ locale: "en-US", viewport: { width: 390, height: 844 } });
      const picker = page.locator(".language-picker");
      await page.goto(origin);
      assert.equal(await picker.inputValue(), "en");
      await page.fill("#query", "sample");
      await picker.selectOption("zh");
      assert.equal(await page.inputValue("#query"), "sample");
      assert.equal(await page.textContent("#count"), "1 / 2 个项目");
      await page.click(".portal-card");
      assert.equal(await picker.inputValue(), "zh");
      await page.click("#tab-prd");
      const frame = await page.waitForSelector("#stage iframe");
      const route = page.url();
      await picker.selectOption("en");
      assert.equal(await page.textContent("#tab-prd"), "PRD");
      assert.equal(await page.textContent("#prd-version-badge"), "Latest");
      assert.equal(page.url(), route);
      assert.ok(await frame.evaluate(element => element.isConnected));
      await page.reload();
      assert.equal(await picker.inputValue(), "en");
      await page.close();
    });

    const context = await browser.newContext({ viewport: { width: 1280, height: 960 } });
    context.setDefaultTimeout(6000);
    const errors = [];
    context.on("weberror", error => errors.push(error.error().message));
    context.on("request", request => {
      if (!request.url().startsWith(origin)) errors.push(request.url());
    });
    context.on("response", response => {
      if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
    });
    const base = origin + "sample/";
    const page = await context.newPage();
    await page.goto(base + "#components");
    const frame = name => page.frameLocator(`iframe[src="components/v/1/${name}.html"]`);
    const card = name => page.locator(`.component-card:has(iframe[src="components/v/1/${name}.html"])`);
    const ready = () => page.waitForFunction(() => document.querySelectorAll(".component-notes pre").length === 4);
    await ready();

    await suite.test("four live, documented frames keep the portal registry and CSS untouched", async () => {
      assert.deepEqual(await page.locator(".component-nav button").allTextContents(), ["Icon", "Button", "Dialog", "TabBar"]);
      assert.equal(await page.evaluate(() => !customElements.get("odp-button")
        && !getComputedStyle(document.documentElement).getPropertyValue("--odp-primary")), true);
      for (const name of ["icon", "button", "dialog", "tabbar"]) {
        const notes = card(name).locator(".component-notes");
        assert.equal(await notes.locator("dd").count(), 4);
        assert.ok((await notes.innerText()).includes(`preview/assets/components/v/1/${name}/index.js`));
        assert.equal(await notes.locator("pre").textContent(), (await frame(name).locator("template#usage").innerHTML()).trim());
        assert.ok(await frame(name).locator(`odp-${name}:defined`).count());
      }
    });

    await suite.test("icons inherit color, expose names, change size and fall back locally", async () => {
      const icon = frame("icon").locator("odp-icon[name=missing]");
      assert.equal(await icon.getAttribute("role"), "img");
      assert.equal(await icon.getAttribute("data-unknown"), "");
      assert.deepEqual(await icon.evaluate(element => {
        element.name = "settings";
        element.size = 28;
        element.style.color = "red";
        element.setAttribute("stroke-width", "3");
        element.removeAttribute("aria-label");
        const svg = element.querySelector("svg");
        return [element.hasAttribute("data-unknown"), element.ariaHidden, svg.getBoundingClientRect().height,
          getComputedStyle(svg).stroke, getComputedStyle(svg).strokeWidth];
      }), [false, "true", 28, "rgb(255, 0, 0)", "3px"]);
    });

    await suite.test("pointer, keyboard and programmatic activation fire once, with no form submission", async () => {
      const buttons = frame("button");
      const control = buttons.getByRole("button", { name: "Primary", exact: true });
      const host = buttons.locator("odp-button").first();
      assert.equal(await buttons.getByRole("button", { name: "Search" }).count(), 1);
      assert.equal(await buttons.getByRole("button", { name: "Disabled" }).isDisabled(), true);
      assert.equal(await buttons.getByRole("button", { name: "Loading" }).getAttribute("aria-busy"), "true");
      assert.deepEqual(await buttons.locator("[size] > button").evaluateAll(items => items.map(item => item.offsetHeight)), [32, 36, 44]);
      await host.evaluate(element => {
        element.clicks = 0;
        element.addEventListener("click", () => element.clicks++);
        element.parentElement.append(element);
      });
      await control.hover();
      const brightness = () => control.evaluate(button => getComputedStyle(button).filter);
      const hover = await brightness();
      assert.notEqual(hover, "none");
      await page.mouse.down();
      assert.notEqual(await brightness(), hover);
      await page.mouse.up();
      await control.press("Space");
      await control.press("Enter");
      assert.equal(await control.evaluate(button => button.matches(":focus-visible")
        && getComputedStyle(button).outlineStyle === "solid" && parseFloat(getComputedStyle(button).outlineOffset) > 0), true);
      assert.deepEqual(await control.evaluate(button => {
        const host = button.parentElement;
        const form = document.createElement("form");
        let submitted = false;
        form.onsubmit = event => { event.preventDefault(); submitted = true; };
        document.body.append(form);
        form.append(host);
        host.click();
        host.disabled = true;
        host.click();
        host.disabled = false;
        host.loading = true;
        host.click();
        button.click();
        const busy = button.disabled;
        host.loading = false;
        host.variant = "outline";
        host.size = "lg";
        return [host.clicks, submitted, busy, button.disabled, button.offsetHeight, host.querySelectorAll("button").length];
      }), [4, false, true, false, 44, 1]);
      assert.deepEqual(await buttons.locator("odp-button[icon=search]").evaluate(element => {
        const button = element.querySelector("button");
        element.removeAttribute("aria-label");
        const disabled = button.disabled;
        element.setAttribute("aria-label", "Find");
        return [disabled, button.disabled, button.getAttribute("aria-label")];
      }), [true, false, "Find"]);
    });

    await suite.test("modal naming, focus, Escape, actions, optional backdrop and remount", async () => {
      const demo = frame("dialog");
      const trigger = demo.getByRole("button", { name: "Open dialog" });
      const modal = demo.getByRole("dialog", { name: "Discard changes?" });
      const host = demo.locator("odp-dialog");
      await host.evaluate(element => {
        element.events = [];
        element.addEventListener("odp-open", () => element.events.push("open"));
        element.addEventListener("odp-close", event => element.events.push(event.detail.value));
      });
      await trigger.click();
      assert.equal(await modal.evaluate(dialog => dialog.matches(":modal:focus-within")
        && document.getElementById(dialog.getAttribute("aria-describedby")).textContent), "You will lose your unsaved edits.");
      await page.keyboard.press("Tab");
      assert.equal(await modal.evaluate(dialog => dialog.matches(":focus-within")), true);
      await page.keyboard.press("Escape");
      await modal.waitFor({ state: "hidden" });
      assert.ok(await trigger.evaluate(button => button === document.activeElement));
      await trigger.press("Enter");
      await demo.getByRole("button", { name: "Discard" }).click();
      await trigger.click();
      await demo.getByRole("button", { name: "Close" }).click();
      await trigger.click();
      await host.evaluate(element => { element.backdropClose = false; });
      const box = await card("dialog").locator("iframe").boundingBox();
      await page.mouse.click(box.x + 5, box.y + 5);
      assert.equal(await modal.isVisible(), true);
      await host.evaluate(element => { element.backdropClose = true; });
      await page.mouse.click(box.x + 5, box.y + 5);
      await modal.waitFor({ state: "hidden" });
      assert.deepEqual(await host.evaluate(element => {
        const parent = element.parentNode;
        element.open();
        element.remove();
        parent.append(element);
        element.open();
        element.open();
        element.close("done");
        element.close();
        return [element.events, element.isOpen, document.querySelectorAll(":modal").length, document.body.style.overflow];
      }), [["open", "", "open", "discard", "open", "", "open", "", "open", "", "open", "done"], false, 0, ""]);
    });

    await suite.test("navigation has one current item, ignores disabled choices and emits one event per change", async () => {
      const nav = frame("tabbar").getByRole("navigation", { name: "Primary" });
      await nav.evaluate(element => {
        element.changes = [];
        element.addEventListener("odp-change", event => element.changes.push(event.detail));
        element.parentElement.append(element);
      });
      await nav.getByRole("button", { name: "Search" }).click();
      await nav.getByRole("button", { name: "Search" }).press("Space");
      assert.deepEqual(await nav.evaluate(async bar => {
        bar.querySelector('[value="profile"]').disabled = true;
        bar.active = "profile";
        bar.querySelector('[value="profile"]').click();
        bar.active = "home";
        bar.querySelector('[value="home"]').disabled = true;
        await Promise.resolve();
        return [bar.active, bar.changes];
      }), ["search", [{ value: "search", previous: "home" }, { value: "home", previous: "search" },
        { value: "search", previous: "home" }]]);
      assert.equal(await nav.locator('[aria-current="page"]').innerText(), "Search");
      const shortcuts = frame("tabbar").getByRole("navigation", { name: "Shortcuts" });
      await shortcuts.getByRole("button", { name: "Settings" }).press("Enter");
      assert.equal(await shortcuts.getAttribute("active"), "settings");
    });

    await suite.test("one source edit reaches two screens, the prototype and preview while a separate version stays unchanged", async () => {
      await page.reload();
      await ready();
      const pages = await Promise.all(["screens/home.html", "screens/home_v2.html", "prototypes/index.html", "screens/last.html"].map(async file => {
        const documentPage = await context.newPage();
        await documentPage.goto(base + file);
        return documentPage;
      }));
      const color = target => target.locator("odp-button > button").first().evaluate(button => getComputedStyle(button).backgroundColor);
      for (const target of [...pages, frame("button")]) assert.equal(await color(target), "rgb(37, 99, 235)");
      const module = join(source, "button/index.js");
      await writeFile(module, (await readFile(module, "utf8")).replace("connectedCallback() {", 'connectedCallback() { this.dataset.revision = "edited";'));
      await appendFile(join(source, "tokens.css"), "\n:root { --odp-primary: #123456; }\n");
      build();
      await Promise.all([page, ...pages].map(target => target.reload()));
      await ready();
      for (const target of [...pages.slice(0, 3), frame("button")]) {
        assert.equal(await color(target), "rgb(18, 52, 86)");
        assert.equal(await target.locator("odp-button").first().getAttribute("data-revision"), "edited");
      }
      assert.equal(await color(pages[3]), "rgb(37, 99, 235)");
      assert.equal(await pages[3].locator("odp-button").getAttribute("data-revision"), null);
      await pages[0].evaluate(() => import("../assets/components/v/1/index.js?again"));
      await assert.rejects(pages[0].evaluate(() => import("../assets/components/v/2/index.js")), /separate document/);
    });
    assert.deepEqual(errors, []);
  });
});
