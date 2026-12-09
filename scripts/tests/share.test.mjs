import assert from "node:assert/strict";
import test from "node:test";
import { handleRequest } from "../../worker/index.js";
import { createSession, createShareToken, sessionCookie, verifyShareToken } from "../../worker/session.js";
import { SHARE_PATH, sharePolicy } from "../../worker/share.js";

const origin = "https://portal.test";
const home = "/first/screens/group/Home%20%23%E9%A1%B5.html";
const water = "/first/screens/water.html";
const nested = "/second/synced/screens/detail/index.html";
const stylesheet = "/first/components/bar.css";
const prd = "/first/prd/v1.0/attachments/spec.pdf";
const policy = sharePolicy({ screens: [home, water, nested], assets: [stylesheet] });

function fixture() {
  return {
    SHARE_SECRET: "test-share", SESSION_SECRET: "test-session", PORTAL_PASSWORD: "test-password",
    ASSETS: {
      fetch(request) {
        const url = new URL(request.url);
        assert.equal(url.searchParams.has("share"), false);
        if (url.pathname === home) return new Response(null, { status: 307, headers: { Location: home.slice(0, -5) } });
        if (url.pathname === stylesheet) return new Response("body{}", { headers: { "Content-Type": "text/css" } });
        return new Response("design");
      },
    },
  };
}

function get(env, path, init) {
  return handleRequest(new Request(origin + path, init), env, policy);
}

function issue(env, path, cookie, from = origin) {
  return get(env, SHARE_PATH, {
    method: "POST", headers: { Cookie: cookie, Origin: from, "Content-Type": "application/json" },
    body: JSON.stringify({ path }),
  });
}

test("a share signature expires at exactly 24 hours and is bound to one deployed URL", async () => {
  const now = 1_800_000_000_000;
  const secret = fixture().SHARE_SECRET;
  const { token, expiresAt } = await createShareToken(secret, origin + home, now);
  assert.equal(expiresAt - now, 86_400_000);
  assert.equal(await verifyShareToken(secret, origin + home, token, expiresAt - 1), true);
  assert.equal(await verifyShareToken(secret, origin + home, token, expiresAt), false);
  assert.equal(await verifyShareToken(secret, origin + water, token, now), false);
  assert.equal(await verifyShareToken("new-key", origin + home, token, now), false);
});

test("members issue links for catalog Screens, guests read full and canonical URLs without a session", async () => {
  const env = fixture();
  const cookie = sessionCookie(await createSession(env));
  assert.equal((await issue(env, home, "")).status, 401);
  assert.equal((await issue(env, home, cookie, "https://other.test")).status, 403);
  assert.equal((await issue(env, prd, cookie)).status, 404);
  assert.equal((await issue({ ...env, SHARE_SECRET: "" }, home, cookie)).status, 503);
  const response = await issue(env, home, cookie);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  const { url } = await response.json();
  const redirect = await get(env, url);
  assert.equal(redirect.status, 307);
  const canonical = redirect.headers.get("location");
  assert.equal(canonical, url.replace(".html?", "?"));
  for (const method of ["GET", "HEAD"]) {
    const page = await get(env, canonical, { method });
    assert.equal(page.status, 200);
    assert.equal(page.headers.get("set-cookie"), null);
    assert.equal(page.headers.get("referrer-policy"), "no-referrer");
    assert.match(page.headers.get("cache-control"), /no-store/);
  }
  const query = new URL(url, origin).search;
  for (const path of [water, nested, "/first/", prd, "/first/prd/v1.0/version.json", "/first/prd/styles.css"]) {
    assert.equal((await get(env, path + query)).status, 401, path);
  }
  assert.equal((await get(env, canonical, { method: "POST" })).status, 401);
  assert.equal((await get(env, stylesheet)).status, 200);
  assert.match((await get(env, stylesheet)).headers.get("cache-control"), /public/);
  const attachment = await get(env, prd, { headers: { Cookie: cookie } });
  assert.equal(attachment.status, 200);
  assert.match(attachment.headers.get("content-disposition"), /attachment/);
  const dir = await (await issue(env, nested, cookie)).json();
  assert.equal((await get(env, dir.url.replace("index.html?", "?"))).status, 200);
});
