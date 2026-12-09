// Screen prompt text for the design portal. This file does not know about the canvas.

const TEMPLATE = `请根据以下 HTML 设计稿，在当前项目中高保真实现对应页面。

项目：{{PROJECT_NAME}}
页面：{{SCREEN_NAME}}

HTML 设计稿地址：
{{SCREEN_HTML_URL}}

请直接获取并分析该 HTML 文件及其相关静态资源，按照当前项目的技术栈实现页面。

实现要求：

1. 准确还原设计稿中的布局、颜色、字体、间距、圆角、阴影、图标和组件样式。
2. 优先复用当前项目已有的组件、设计规范及资源。
3. 不直接嵌入原始 HTML 或 iframe，而是使用当前项目的技术栈实现。
4. 不擅自重新设计页面或修改视觉风格。
5. 保留设计稿中明确表达的交互行为和界面状态。
6. 不虚构未定义的业务逻辑。
7. 完成后对照原始设计稿进行视觉检查，修正明显差异。`;

function fill(template, token, value) {
  return template.split(token).join(value ?? "");
}

export function implementationPrompt({ projectName, screenName, url, width, height } = {}) {
  let text = fill(TEMPLATE, "{{PROJECT_NAME}}", projectName);
  text = fill(text, "{{SCREEN_NAME}}", screenName);
  text = fill(text, "{{SCREEN_HTML_URL}}", url);
  const w = Number(width);
  const h = Number(height);
  if (url && Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
    const needle = url + "\n\n";
    const next = url + "\n\n设计尺寸：" + Math.round(w) + " × " + Math.round(h) + "\n\n";
    const at = text.indexOf(needle);
    if (at !== -1) text = text.slice(0, at) + next + text.slice(at + needle.length);
  }
  return text;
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
