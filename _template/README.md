# {{APP_TITLE}}

`{{APP_SLUG}}` 的设计项目。这个目录是一个独立的 OpenDesign 项目。

在 OpenDesign 中打开本目录，不要打开整个 OpenDesignPortal 仓库。`DESIGN.md` 是这个 App 的设计规范。可运行的预览都在 `preview/`。

公司门户在构建后把 `preview/` 发布到 `/{{APP_SLUG}}/`。返回门户的链接是预览首页上的 OpenDesignPortal。

## 目录

| 路径 | 用途 |
| --- | --- |
| `project.json` | slug、name、desc 与 OpenDesign 目录绑定 |
| `preview/synced/` | 由同步命令维护的 HTML 和资源 |
| `DESIGN.md` | 本 App 的设计规范，不参与部署 |
| `AGENTS.md` | 本 App 的 Agent 约束，不参与部署 |
| `references/` | 原始参考素材，只读，不参与部署 |
| `prd/` | PRD 文档。正式版本放在 `v1.0/` 这类子目录，可选 `version.json`。不参与 OpenDesign 同步。HTML 在工作台内阅读，其他文件可下载。未使用版本目录的文件仍作为 Legacy 展示 |
| `preview/index.html` | 项目设计工作台 |
| `preview/screens/` | 可运行的 UI 页面 |
| `preview/components/` | 组件展示 |
| `preview/prototypes/` | 可交互原型 |
| `preview/assets/` | 预览使用的素材 |
| `preview/marketing/app-store/` | App Store 物料 |
| `preview/marketing/google-play/` | Google Play 物料 |
| `preview/marketing/ads/` | 广告物料 |

门户卡片主标题是 `project.json` 的 `name`，下面是 `slug`。卡片不显示 `desc`。预览地址使用 `slug`。图标使用 `preview/assets/icon.svg` 或同目录下的 `icon.png`、`icon.webp`、`app-icon.svg`、`app-icon.png`。

文件名使用语义明确的英文。预览页面只引用 `preview/` 内部的相对路径。

完成设计修改后，在仓库根目录执行 `npm run sync -- {{APP_SLUG}}`，再运行 `npm run dev` 打开工作台检查页面和资源。
