import assert from "node:assert/strict";
import test from "node:test";
import { handleRequest } from "../../worker/index.js";
import {
  SESSION_MAX_AGE,
  SESSION_MS,
  clearCookie,
  createSession,
  passwordsMatch,
  safeNext,
  sessionCookie,
  verifySession,
} from "../../worker/session.js";

const PASSWORD = "correct-horse";
const SECRET = "signing-secret-value";

function env(overrides = {}) {
  const calls = [];
  const base = {
    PORTAL_PASSWORD: PASSWORD,
    SESSION_SECRET: SECRET,
    ASSETS: {
      async fetch(request) {
        calls.push(new URL(request.url).pathname);
        return new Response("secret-body", {
          status: 200,
          headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex" },
        });
      },
    },
    LOGIN_LIMIT: {
      async limit() { return { success: true }; },
    },
    calls,
  };
  return Object.assign(base, overrides);
}

async function login(target, password, next = "/walk-earn/") {
  const body = new URLSearchParams({ password, next });
  return handleRequest(new Request("https://design.zmobi.work/__portal/login", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  }), target);
}

test("session signature expires and follows the current password", async () => {
  const target = env();
  assert.equal(await passwordsMatch(target, PASSWORD), true);
  assert.equal(await passwordsMatch(target, "nope"), false);
  const token = await createSession(target, 1_000);
  assert.equal(await verifySession(target, token, 1_000 + SESSION_MS), false);
  assert.equal(await verifySession(target, token, 1_000 + SESSION_MS - 1), true);
  assert.equal(await verifySession({ ...target, PORTAL_PASSWORD: "next-password" }, token, 2_000), false);
  assert.equal(await verifySession({ ...target, SESSION_SECRET: "other-secret" }, token, 2_000), false);
  const [exp, tag, sig] = token.split(".");
  assert.equal(await verifySession(target, `${exp}.${tag}.${sig.slice(0, -1)}0`, 2_000), false);
  assert.match(sessionCookie(token), new RegExp(`HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${SESSION_MAX_AGE}`));
  assert.match(clearCookie(), /Max-Age=0/);
  assert.equal(safeNext("https://evil.example/a"), "/");
  assert.equal(safeNext("//evil.example"), "/");
  assert.equal(safeNext("/\\evil"), "/");
  assert.equal(safeNext("/walk-earn/screens/home.html"), "/walk-earn/screens/home.html");
});

test("missing secrets and a missing cookie never return asset bytes", async () => {
  const open = env();
  const home = new Request("https://design.zmobi.work/walk-earn/screens/home.html");
  const image = new Request("https://design.zmobi.work/walk-earn/assets/icon.png");
  for (const target of [env({ PORTAL_PASSWORD: "" }), env({ SESSION_SECRET: undefined })]) {
    const response = await handleRequest(home, target);
    assert.equal(response.status, 503);
    assert.equal(target.calls.length, 0);
    assert.equal((await response.text()).includes("secret-body"), false);
    assert.match(response.headers.get("cache-control"), /private, no-store/);
  }
  const page = await handleRequest(home, open);
  const imagePage = await handleRequest(image, open);
  assert.equal(page.status, 401);
  assert.equal(imagePage.status, 401);
  assert.equal(open.calls.length, 0);
  const html = await page.text();
  assert.equal(html.includes("secret-body"), false);
  assert.equal(html.includes(PASSWORD), false);
  assert.equal(html.includes("<link"), false);
  assert.match(html, /<input type="text" name="password"/);
  assert.match(page.headers.get("cache-control"), /private, no-store/);
  assert.match(page.headers.get("cdn-cache-control"), /no-store/);
});

test("login sets a 30 day cookie and then serves private assets", async () => {
  const target = env();
  const rejected = await login(target, "wrong", "/walk-earn/screens/home.html");
  assert.equal(rejected.status, 401);
  assert.equal(rejected.headers.get("set-cookie"), null);
  assert.equal(target.calls.length, 0);

  const accepted = await login(target, PASSWORD, "/walk-earn/screens/home.html");
  assert.equal(accepted.status, 303);
  assert.equal(accepted.headers.get("location"), "/walk-earn/screens/home.html");
  const cookie = accepted.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /SameSite=Lax/);
  assert.match(cookie, /Path=\//);
  assert.match(cookie, /Max-Age=2592000/);
  assert.equal(cookie.includes(PASSWORD), false);

  const outside = await login(target, PASSWORD, "https://evil.example/phish");
  assert.equal(outside.headers.get("location"), "/");
  const protocolRelative = await login(target, PASSWORD, "//evil.example");
  assert.equal(protocolRelative.headers.get("location"), "/");

  const asset = await handleRequest(new Request("https://design.zmobi.work/walk-earn/screens/home.html", {
    headers: { cookie },
  }), target);
  assert.equal(asset.status, 200);
  assert.equal(await asset.text(), "secret-body");
  assert.deepEqual(target.calls, ["/walk-earn/screens/home.html"]);
  assert.match(asset.headers.get("cache-control"), /private, no-store/);
  assert.match(asset.headers.get("cdn-cache-control"), /no-store/);
  assert.match(asset.headers.get("vary"), /Cookie/);
  assert.match(asset.headers.get("x-robots-tag"), /noindex/);

  const gone = await handleRequest(new Request("https://design.zmobi.work/__portal/logout", { method: "POST" }), target);
  assert.equal(gone.status, 303);
  assert.match(gone.headers.get("set-cookie"), /Max-Age=0/);
  assert.equal(target.calls.length, 1);
});

test("login rate limit fails closed without serving assets", async () => {
  const limited = env({
    LOGIN_LIMIT: { async limit() { return { success: false }; } },
  });
  const blocked = await login(limited, PASSWORD);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get("set-cookie"), null);
  assert.equal(limited.calls.length, 0);

  const missing = env({ LOGIN_LIMIT: undefined });
  const refused = await login(missing, PASSWORD);
  assert.equal(refused.status, 503);
  assert.equal(missing.calls.length, 0);

  const token = await createSession(missing);
  const stillOpen = await handleRequest(new Request("https://design.zmobi.work/walk-earn/preview/index.html", {
    headers: { cookie: sessionCookie(token) },
  }), missing);
  assert.equal(await stillOpen.text(), "secret-body");
  assert.deepEqual(missing.calls, ["/walk-earn/preview/index.html"]);
});
