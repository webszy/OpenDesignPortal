# {{APP_TITLE}}

这是你在 OpenDesignPortal 中的独立 UI 设计项目。可以从一个页面开始，在这里记录需求、比较方案、设计组件，逐步把页面串成交互原型。源文件保存在 `projects/{{APP_SLUG}}/`，本地设计和预览无需账号或 AI 服务。

## 开始使用

1. 在仓库根目录运行 `npm run dev:static`。尚未安装依赖时，先按[快速开始](/docs.zh-CN.md#2-快速开始)完成安装。若服务已经运行，在另一个终端的仓库根目录执行 `npm run build` 并刷新浏览器。
2. 打开终端打印的本机地址，从首页选择 **{{APP_TITLE}}**，也可以直接访问该站点的 `/{{APP_SLUG}}/`。
3. 新项目的页面列表起初为空。先打开 `/{{APP_SLUG}}/#components`，试用已有的按钮、图标、对话框和标签栏。

## 目录

| 路径 | 用途 |
| --- | --- |
| `project.json` | 通用项目配置，包括 slug、name、desc |
| `DESIGN.md` | 本 App 的设计规范，不参与部署 |
| `AGENTS.md` | 本 App 的 Agent 约束，不参与部署 |
| `references/` | 原始参考素材，只读，不参与部署 |
| `prd/` | PRD 文档。正式版本放在 `v1.0/` 这类子目录，可选 `version.json`。HTML 在工作台内阅读，其他文件可下载。未使用版本目录的文件仍作为 Legacy 展示 |
| `preview/index.html` | 工作台标题和可选页面配置，构建时自动发现页面 |
| `preview/screens/` | 可运行的 UI 页面 |
| `preview/assets/components/v/1/` | 本项目独立维护的 Icon、Button、Dialog、TabBar 源码、设计变量和使用说明 |
| `preview/components/` | 组件预览。`v/1/` 下的示例直接加载版本 1 |
| `preview/prototypes/` | 交互原型，默认入口为此目录下的 `index.html`，需要时创建 |
| `preview/assets/` | 项目内共用的样式、脚本、图片等资源 |
| `preview/marketing/app-store/` | App Store 物料 |
| `preview/marketing/google-play/` | Google Play 物料 |
| `preview/marketing/ads/` | 广告物料 |

门户卡片主标题是 `project.json` 的 `name`，下面是 `slug`。`desc` 用于搜索，卡片不显示。预览地址使用 `slug`。图标使用 `preview/assets/icon.svg` 或同目录下的 `icon.png`、`icon.webp`、`icon.jpg`、`icon.jpeg`、`app-icon.svg`、`app-icon.png`。

## 设计第一个页面

用喜欢的代码编辑器打开本项目。在 [DESIGN.md](DESIGN.md) 记录你已确定的设计选择，产品类型和视觉风格由你决定。也可以让能读写本地文件的 AI 助手阅读[项目规则](AGENTS.md)，再描述你想要的页面和交互。

在 `preview/screens/` 新建 `home.html`，按[首个 UI 示例](/docs.zh-CN.md#创建第一个-ui-设计)填写完整页面。教程中的 `my-app` 在这里对应 `{{APP_SLUG}}`。可以直接编辑 HTML、CSS 和 JavaScript，构建时会自动收录页面。

文件名使用语义明确的英文，多个单词用连字符。资源用相对路径引用，保持在本项目 `preview/` 内。例如，从 `preview/screens/home.html` 使用本地按钮时，加载以下同版本入口。

```html
<link rel="stylesheet" href="../assets/components/v/1/styles.css">
<script type="module" src="../assets/components/v/1/index.js"></script>
<odp-button icon="plus">Add</odp-button>
```

## 预览与迭代

保存后在仓库根目录运行 `npm run build`，刷新 `/{{APP_SLUG}}/#screens`。在新窗口打开原页面检查交互。要比较两种布局，可在同一目录保留 `home.html` 和 `home_v2.html`，重新构建后查看同组页面。若项目后来有了 `preview/synced/`，请保留只读导出物，在源文件中修改设计。

## 分享

本地构建不会自动上线。需要分享时，先查看[构建与分享](/docs.zh-CN.md#构建与分享)。部署会包含工作台中的所有项目和 PRD，请检查敏感内容。单独托管静态文件没有登录保护。配置 Worker 后可以使用密码访问工作台，或分享单个页面的限时链接。

## 文档

- [中文技术文档](/docs.zh-CN.md) · [English technical guide](/docs.md) · [仓库规则](/AGENTS.md)
- [本项目操作规范](AGENTS.md) · [设计规范](DESIGN.md) · [项目配置](project.json)

以上以 `/` 开头的文档链接从仓库根目录解析。使用本地编辑器时，从生成的项目目录打开 `../../docs.zh-CN.md`、`../../docs.md` 和 `../../AGENTS.md`。
