import { createShareToken } from "./session.js";

export const SHARE_PATH = "/__portal/share";

export function sharePolicy({ screens, assets }) {
  const pages = new Map();
  for (const file of screens) {
    pages.set(file, file);
    // Static Assets redirects .html and directory index URLs to these forms.
    if (file.endsWith(".html")) {
      const canonical = file.endsWith("/index.html") ? file.slice(0, -10) : file.slice(0, -5);
      pages.set(canonical, file);
    }
  }
  return { pages, assets: new Set(assets) };
}

export async function issueShare(request, env, policy, headers) {
  const json = (body, status) => Response.json(body, { status, headers });
  const origin = new URL(request.url).origin;
  if (request.headers.get("Origin") !== origin) return json({ error: "需要在当前工作台生成分享链接。" }, 403);
  if (!env.SHARE_SECRET) return json({ error: "分享服务缺少 SHARE_SECRET。" }, 503);
  let input;
  try { input = await request.json(); } catch { return json({ error: "无效的分享请求。" }, 400); }
  const file = policy.pages.get(input?.path);
  if (!file) return json({ error: "当前构建中没有这张可分享的设计稿。" }, 404);
  const url = new URL(file, origin);
  const { token, expiresAt } = await createShareToken(env.SHARE_SECRET, url.href);
  url.searchParams.set("share", token);
  return json({ url: url.pathname + url.search, expiresAt }, 200);
}
