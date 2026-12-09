import assert from "node:assert/strict";
import test from "node:test";
import { assertUniqueSlugs, projectFields } from "../projects.mjs";

test("project fields use slug, name, and desc", () => {
  assert.deepEqual(projectFields("walk-earn", {
    slug: "walk-earn",
    name: "Walk Earn",
    desc: "走路赚钱 App",
    openDesignProjectId: "kept",
  }), { slug: "walk-earn", name: "Walk Earn", desc: "走路赚钱 App" });
  assert.deepEqual(projectFields("walk-earn", { description: "旧简介" }), {
    slug: "walk-earn",
    name: "walk-earn",
    desc: "旧简介",
  });
  assert.equal(projectFields("walk-earn", { desc: "  " }, "页面简介").desc, "页面简介");
  assert.equal(projectFields("walk-earn", {}).desc, "");
});

test("slug must match the directory and stay unique", () => {
  assert.throws(() => projectFields("walk-earn", { slug: "other-app" }), /不一致/);
  assert.throws(() => projectFields("Bad Name", {}), /无效/);
  assert.throws(() => assertUniqueSlugs([{ slug: "walk-earn" }, { slug: "walk-earn" }]), /重复/);
});
