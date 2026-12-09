// Portal access uses a session. Screen links grant read access to one design.
// The login limiter is the LOGIN_LIMIT binding, not memory in this isolate.

import {
  COOKIE_NAME,
  clearCookie,
  configured,
  createSession,
  passwordsMatch,
  readCookie,
  safeNext,
  sessionCookie,
  verifySession,
  verifyShareToken,
} from "./session.js";
import { prdContentDisposition } from "../scripts/prd-http.mjs";
import { SHARE_PATH, issueShare, sharePolicy } from "./share.js";

const LOGIN_PATH = "/__portal/login";
const LOGOUT_PATH = "/__portal/logout";
const emptyPolicy = sharePolicy({ screens: [], assets: [] });

function escapeHtml(value) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function privateHeaders(extra) {
  const headers = new Headers(extra);
  headers.set("Cache-Control", "private, no-store");
  headers.set("CDN-Cache-Control", "no-store");
  headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("X-Content-Type-Options", "nosniff");
  return headers;
}

function loginDocument({ error, next }) {
  const message = error === "rate"
    ? "尝试过于频繁，请稍后再试。"
    : error === "invalid"
      ? "密码不正确。"
      : error === "config"
        ? "访问保护未配置。"
        : "";
  const alert = message ? `<p class="error" role="alert">${message}</p>` : "";
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow, noarchive">
  <title>OpenDesignPortal</title>
  <style>
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      background: #F4F5F7;
      color: #18181B;
      font: 14px/1.5 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
    }
    main {
      width: min(360px, calc(100% - 32px));
      padding: 24px;
      background: #FFFFFF;
      border: 1px solid #E4E4E7;
      border-radius: 8px;
    }
    h1 { margin: 0; font-size: 16px; font-weight: 650; letter-spacing: -0.01em; }
    .note { margin: 8px 0 0; color: #71717A; font-size: 13px; }
    form { margin-top: 16px; display: grid; gap: 10px; }
    label { display: grid; gap: 6px; color: #71717A; font-size: 13px; }
    input {
      height: 36px;
      padding: 0 10px;
      border: 1px solid #E4E4E7;
      border-radius: 8px;
      background: #FFFFFF;
      color: #18181B;
      font: inherit;
    }
    button {
      height: 36px;
      border: 0;
      border-radius: 8px;
      background: #2563EB;
      color: #FFFFFF;
      font: inherit;
      font-weight: 650;
      cursor: pointer;
    }
    .error { margin: 12px 0 0; color: #18181B; font-size: 13px; }
  </style>
</head>
<body>
  <main>
    <h1>OpenDesignPortal</h1>
    <p class="note">输入密码后进入。不需要用户名。</p>
    ${alert}
    <form method="post" action="/__portal/login">
      <input type="hidden" name="next" value="${escapeHtml(next)}">
      <label>密码
        <input type="text" name="password" autocomplete="current-password" required>
      </label>
      <button type="submit">进入</button>
    </form>
  </main>
</body>
</html>`;
}

function htmlResponse(status, html, extra) {
  const headers = privateHeaders({ "Content-Type": "text/html; charset=utf-8" });
  if (extra) {
    for (const [key, value] of extra) headers.set(key, value);
  }
  return new Response(html, { status, headers });
}

function redirect(location, setCookie) {
  const headers = privateHeaders({ Location: location });
  if (setCookie) headers.set("Set-Cookie", setCookie);
  return new Response(null, { status: 303, headers });
}

function requestedNext(url) {
  if (url.pathname === LOGIN_PATH || url.pathname === LOGOUT_PATH) return "/";
  return safeNext(url.pathname + url.search);
}

async function hasSession(request, env) {
  const token = readCookie(request.headers.get("cookie"), COOKIE_NAME);
  return verifySession(env, token);
}

function clientKey(request) {
  return request.headers.get("CF-Connecting-IP") || "unknown";
}

// Fail closed. A missing or throwing limiter must not open the login.
async function loginGate(env, request) {
  const limiter = env?.LOGIN_LIMIT;
  if (!limiter || typeof limiter.limit !== "function") return "missing";
  try {
    const result = await limiter.limit({ key: clientKey(request) });
    return result?.success ? "ok" : "limited";
  } catch {
    return "missing";
  }
}

async function login(request, env, url) {
  const gate = await loginGate(env, request);
  if (gate === "missing") return htmlResponse(503, loginDocument({ error: "config", next: "/" }));
  if (gate === "limited") return htmlResponse(429, loginDocument({ error: "rate", next: requestedNext(url) }));
  let password = "";
  let next = "/";
  try {
    const form = await request.formData();
    password = String(form.get("password") ?? "");
    next = safeNext(String(form.get("next") ?? "/"));
  } catch {
    return htmlResponse(400, loginDocument({ error: "invalid", next: "/" }));
  }
  if (!(await passwordsMatch(env, password))) {
    return htmlResponse(401, loginDocument({ error: "invalid", next }));
  }
  const token = await createSession(env);
  return redirect(next, sessionCookie(token));
}

async function serveAsset(request, env, { publicAsset = false, sharedFile, policy } = {}) {
  if (!env?.ASSETS || typeof env.ASSETS.fetch !== "function") {
    return htmlResponse(503, loginDocument({ error: "config", next: "/" }));
  }
  const url = new URL(request.url);
  const token = url.searchParams.get("share");
  url.searchParams.delete("share");
  let asset;
  try {
    asset = await env.ASSETS.fetch(token !== null ? new Request(url, request) : request);
  } catch {
    return htmlResponse(503, loginDocument({ error: "config", next: "/" }));
  }
  const headers = new Headers(asset.headers);
  if (publicAsset && (asset.ok || asset.status === 304) && !/text\/html/i.test(headers.get("Content-Type") || "")) {
    headers.set("Cache-Control", "public, max-age=0, must-revalidate");
  } else {
    if (publicAsset) return new Response(null, { status: 404, headers: privateHeaders() });
    headers.set("Cache-Control", "private, no-store");
    headers.set("CDN-Cache-Control", "no-store");
    headers.append("Vary", "Cookie");
  }
  if (sharedFile) {
    headers.set("Referrer-Policy", "no-referrer");
    if (headers.has("Location")) {
      const next = new URL(headers.get("Location"), url);
      if (next.origin !== url.origin || policy.pages.get(next.pathname) !== sharedFile) {
        return new Response(null, { status: 404, headers: privateHeaders() });
      }
      next.searchParams.set("share", token);
      headers.set("Location", next.pathname + next.search);
    }
  }
  const disposition = prdContentDisposition(new URL(request.url).pathname);
  if (disposition && asset.status >= 200 && asset.status < 300) headers.set("Content-Disposition", disposition);
  return new Response(asset.body, { status: asset.status, statusText: asset.statusText, headers });
}

export async function handleRequest(request, env, policy = emptyPolicy) {
  const url = new URL(request.url);
  if (!configured(env)) return htmlResponse(503, loginDocument({ error: "config", next: "/" }));
  if (url.pathname === LOGIN_PATH && request.method === "POST") return login(request, env, url);
  if (url.pathname === LOGOUT_PATH && request.method === "POST") return redirect("/", clearCookie());
  if (url.pathname === LOGIN_PATH || url.pathname === LOGOUT_PATH) {
    if (await hasSession(request, env)) return redirect("/");
    return htmlResponse(401, loginDocument({ error: "", next: "/" }));
  }
  const read = request.method === "GET" || request.method === "HEAD";
  if (url.pathname === SHARE_PATH) {
    if (request.method !== "POST") return new Response(null, { status: 405, headers: privateHeaders({ Allow: "POST" }) });
    if (!(await hasSession(request, env))) return Response.json({ error: "请先登录工作台。" }, { status: 401, headers: privateHeaders() });
    return issueShare(request, env, policy, privateHeaders());
  }
  if (read && policy.assets.has(url.pathname)) return serveAsset(request, env, { publicAsset: true });
  const sharedFile = read && policy.pages.get(url.pathname);
  const token = url.searchParams.get("share");
  if (sharedFile && token && await verifyShareToken(env.SHARE_SECRET, url.origin + sharedFile, token)) {
    return serveAsset(request, env, { sharedFile, policy });
  }
  if (await hasSession(request, env)) return serveAsset(request, env);
  url.searchParams.delete("share");
  if (read) return htmlResponse(401, loginDocument({ error: "", next: requestedNext(url) }));
  return new Response("需要密码", { status: 401, headers: privateHeaders() });
}
