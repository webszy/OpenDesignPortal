# {{APP_TITLE}}

`{{APP_SLUG}}` 是 OpenDesignPortal 中的本地设计项目。可以用任意编辑器或 Coding Agent 维护。先阅读仓库和本目录的 `AGENTS.md`，设计决策以本目录的 `DESIGN.md` 为准。

在仓库根目录运行 `npm run dev:static`，从终端打印的本地地址进入 `/{{APP_SLUG}}/`。设计修改后运行 `npm run build` 并刷新页面，检查入口、链接和资源。构建不会自动发布。

## 目录

| 路径 | 用途 |
| --- | --- |
| `project.json` | 通用项目配置，包括 slug、name、desc |
| `preview/synced/` | 可选的只读导出物，保留已有文件和清单 |
| `DESIGN.md` | 本 App 的设计规范，不参与部署 |
| `AGENTS.md` | 本 App 的 Agent 约束，不参与部署 |
| `references/` | 原始参考素材，只读，不参与部署 |
| `prd/` | PRD 文档。正式版本放在 `v1.0/` 这类子目录，可选 `version.json`。HTML 在工作台内阅读，其他文件可下载。未使用版本目录的文件仍作为 Legacy 展示 |
| `preview/index.html` | 项目设计工作台 |
| `preview/screens/` | 可运行的 UI 页面 |
| `preview/assets/components/v/1/` | 本项目独立维护的 Icon、Button、Dialog、TabBar 源码、设计变量和使用说明 |
| `preview/components/` | 组件预览。`v/1/` 下的示例直接加载版本 1 |
| `preview/prototypes/` | 可交互原型 |
| `preview/assets/` | 预览使用的素材 |
| `preview/marketing/app-store/` | App Store 物料 |
| `preview/marketing/google-play/` | Google Play 物料 |
| `preview/marketing/ads/` | 广告物料 |

门户卡片主标题是 `project.json` 的 `name`，下面是 `slug`。卡片不显示 `desc`。预览地址使用 `slug`。图标使用 `preview/assets/icon.svg` 或同目录下的 `icon.png`、`icon.webp`、`app-icon.svg`、`app-icon.png`。

文件名使用语义明确的英文。预览页面只引用 `preview/` 内部的相对路径。

在 `preview/screens/` 里的 HTML 中可以直接使用组件。打开 `/{{APP_SLUG}}/#components` 查看实际用法，新增或修改后重新构建并刷新。

```html
<link rel="stylesheet" href="../assets/components/v/1/styles.css">
<script type="module" src="../assets/components/v/1/index.js"></script>
<odp-button icon="plus">Add</odp-button>
```
