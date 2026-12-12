// Screen prompt text for the design portal. This file does not know about the canvas.

export function implementationPrompt({ projectName, screenName, slug, file, url, width, height, componentVersion } = {}) {
  const w = Number(width);
  const h = Number(height);
  const parts = [
    "请根据以下 HTML 设计稿，在当前项目中高保真实现对应页面。",
    `项目：${projectName || slug || ""}\n页面：${screenName || file || ""}`,
  ];
  if (url) parts.push(`HTML 设计稿地址：\n${url}`);
  if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
    parts.push(`设计尺寸：${Math.round(w)} × ${Math.round(h)}`);
  }
  if (slug && file) {
    parts.push(`OpenDesignPortal 仓库中的设计稿位于 projects/${slug}/preview/${file}。
在该仓库工作时，先读根目录 AGENTS.md，再读 projects/${slug}/ 下的 AGENTS.md、DESIGN.md 和已有的 project.json。只采用已确认的设计决策。
项目的 prd/ 存放需求，preview/ 下的 screens/、components/、prototypes/、marketing/ 分别存放页面、组件预览、原型和营销素材。静态资源放在 preview/assets/，使用相对路径引用。
仅编辑本次任务涉及的源文件。保留原始参考、历史 PRD 和其他项目，不手改 preview/synced/、dist/ 或 worker/.generated/。
修改设计后，在仓库根目录运行 npm run dev:static，打开终端打印的地址并进入 /${slug}/。服务已启动时运行 npm run build 后刷新，检查页面、链接和资源。`);
    const source = /^\d+$/.test(componentVersion)
      ? `当前页面的组件入口是 projects/${slug}/preview/assets/components/v/${componentVersion}/index.js。`
      : "从页面的相对引用确认实际组件版本，不假定旧项目已经安装组件。";
    parts.push(`在设计仓库中创建或修改 Screen 时执行 Component Reuse Protocol。Reuse before extending. Extend before creating.
1. Discover — ${source}核对项目已有组件、对应 README.md、变体、tokens.css 和其他 Screen 用法。
2. Reuse — 直接复用同职责的 Button、Icon、Dialog、TabBar。Screen 和组件预览在独立文档中显式加载同一版本的源码和样式，不使用 latest。
3. Configure — 先用属性、JS 属性、变体、内容组合和 CSS 自定义属性调整，禁止复制实现。
4. Extend — 兼容扩展前检查所有引用页面，更新文档与 Components 预览并回归。有破坏性变化时记录影响，保留稳定实现。
5. Create — 仅在没有同职责组件且需要跨页复用时新建。单页简单内容可用普通 HTML 和 CSS。`);
  }
  parts.push(url
    ? "在独立的目标代码库中，按该库的规范与技术栈实现页面，可通过上方签名链接读取 HTML 和关联资源。请勿将链接写入代码或日志。"
    : "在独立的目标代码库中，使用已提供的本地 HTML 和关联资源。缺少文件时请索取设计稿及依赖。按目标库的规范与技术栈实现页面。");
  parts.push(`实现要求：

1. 准确还原设计稿中的布局、颜色、字体、间距、圆角、阴影、图标和组件样式。
2. 优先复用当前项目已有的组件、设计规范及资源。
3. 使用当前项目的技术栈实现页面。不要直接嵌入原始 HTML 或 iframe。
4. 不擅自重新设计页面或修改视觉风格。
5. 保留设计稿中明确表达的交互行为和界面状态。
6. 不虚构未定义的业务逻辑。
7. 完成后对照原始设计稿进行视觉检查，修正明显差异。`);
  return parts.join("\n\n");
}

// fileHref is the screen HTML path used by the preview, relative to the viewer page.
export function screenFileUrl(fileHref, pageUrl) {
  if (typeof fileHref !== "string") return "";
  const href = fileHref.trim();
  if (!href || href.length > 500 || /[\0\\?#]/.test(href)) return "";
  if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith("//") || href.startsWith("/") || href.startsWith("#")) return "";
  let page;
  let file;
  try {
    page = new URL(pageUrl);
    file = new URL(href, page);
  } catch {
    return "";
  }
  if (file.origin !== page.origin) return "";
  file.hash = "";
  file.search = "";
  const directory = page.pathname.endsWith("/") ? page.pathname : page.pathname.replace(/[^/]*$/, "");
  let decoded = file.pathname;
  try { decoded = decodeURIComponent(file.pathname); }
  catch { return ""; }
  if (!decoded.startsWith(directory)) return "";
  const rest = decoded.slice(directory.length);
  if (!rest || rest === "index.html" || rest.split("/").some((part) => !part || part === "." || part === "..")) return "";
  return file.origin + file.pathname;
}
