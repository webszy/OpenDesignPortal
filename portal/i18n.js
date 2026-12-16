const messages = {
  language: { zh: "语言", en: "Language" },
  logout: { zh: "退出", en: "Sign out" },
  note: { zh: "克隆、设计、分享。", en: "Clone. Design. Share." },
  workspace: {
    zh: "属于你自己的开源、本地优先 UI 设计工作台。",
    en: "Your own open-source, local-first UI design workspace.",
  },
  previewInfo: { zh: "Early Preview，查看预览说明", en: "Early Preview details" },
  previewStatus: {
    zh: "OpenDesignPortal 目前处于早期概念预览阶段，许多核心功能仍在实现中。",
    en: "OpenDesignPortal is currently an early concept preview. Many core features are still under development.",
  },
  repository: {
    zh: "OpenDesignPortal 的 GitHub 仓库（在新标签页打开）",
    en: "OpenDesignPortal on GitHub (opens in a new tab)",
  },
  search: { zh: "搜索", en: "Search" },
  placeholder: { zh: "搜索名称、slug 或简介", en: "Search by name, slug or description" },
  project: { zh: " 个项目", en: " project" },
  projects: { zh: " 个项目", en: " projects" },
  noProjects: { zh: "还没有 App 项目", en: "No projects yet" },
  create: { zh: "使用 ", en: "Run " },
  instructions: {
    zh: " 创建项目。在 preview/screens/ 保存 HTML，运行 npm run build 后刷新。",
    en: " to create a project. Save HTML in preview/screens/, run npm run build and refresh.",
  },
  noMatches: { zh: "没有匹配的项目", en: "No matching projects" },
  tryAgain: { zh: "换一个名称或简介再试。", en: "Try another name or description." },
  unnamed: { zh: "未命名项目", en: "Untitled project" },
  preview: { zh: "打开预览", en: "Open preview" },
  assets: { zh: "设计资产", en: "Design assets" },
  prd: { zh: "需求文档", en: "PRD" },
  screens: { zh: "静态UI", en: "Screens" },
  prototypes: { zh: "轻交互原型", en: "Prototypes" },
  components: { zh: "组件", en: "Components" },
  ads: { zh: "广告", en: "Ads" },
  page: { zh: "页面", en: "Page" },
  copyPrompt: { zh: "复制提示词", en: "Copy Prompt" },
  copyUrl: { zh: "复制链接", en: "Copy URL" },
  shareHint: { zh: "复制当前页面的 24 小时分享链接", en: "Copy a 24-hour share link for this page" },
  urlHint: { zh: "复制当前文件地址（需登录）", en: "Copy the current file URL (sign-in required)" },
  copying: { zh: "复制中…", en: "Copying…" },
  copied: { zh: "已复制", en: "Copied" },
  clipboardError: { zh: "未能写入剪贴板，请重试。", en: "Could not copy to the clipboard. Please try again." },
  noSelection: { zh: "请选择可分享的设计稿。", en: "Select a design to share." },
  localOnly: { zh: "静态预览不提供签名分享链接。", en: "Signed links are unavailable in static previews." },
  shareError: { zh: "无法生成分享链接，请通过 Worker 打开工作台后重试。", en: "Open the portal through the Worker and try sharing again." },
  invalidUrl: { zh: "分享服务返回了无效的链接。", en: "The sharing service returned an invalid URL." },
  fit: { zh: "显示全部", en: "Fit All" },
  reset: { zh: "重置视图", en: "Reset view" },
  open: { zh: "在新窗口打开", en: "Open in new window" },
  version: { zh: "PRD 版本", en: "PRD version" },
  latest: { zh: "最新", en: "Latest" },
};

const storageKey = "openDesignPortal.language";
function preferredLanguage() {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === "zh" || saved === "en") return saved;
  } catch { /* Storage can be disabled. */ }
  return navigator.languages.map(tag => tag.split("-")[0]).find(lang => lang === "zh" || lang === "en") || "zh";
}

let language = preferredLanguage();
export function t(key) {
  return messages[key][language];
}

export function setMessage(element, key) {
  element.dataset.i18n = key;
  element.textContent = t(key);
}

export function initLanguage(onChange) {
  const picker = document.createElement("select");
  picker.className = "btn language-picker";
  picker.dataset.i18nAriaLabel = "language";
  for (const [value, label] of [["zh", "中文"], ["en", "English"]]) {
    const option = new Option(label, value);
    option.lang = value;
    picker.add(option);
  }
  document.querySelector(".logout-form").before(picker);

  function apply(value) {
    language = value;
    picker.value = value;
    document.documentElement.lang = value === "zh" ? "zh-CN" : "en";
    for (const element of document.querySelectorAll("[data-i18n]")) {
      element.textContent = t(element.dataset.i18n);
    }
    for (const attr of ["aria-label", "placeholder", "title"]) {
      const key = "data-i18n-" + attr;
      for (const element of document.querySelectorAll("[" + key + "]")) {
        element.setAttribute(attr, t(element.getAttribute(key)));
      }
    }
    onChange?.();
  }

  picker.addEventListener("change", () => {
    apply(picker.value);
    try { localStorage.setItem(storageKey, language); } catch { /* Keep the in-page choice. */ }
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted) apply(preferredLanguage());
  });
  apply(language);
}
