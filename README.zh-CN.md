[English](README.md) · [技术文档](docs.zh-CN.md)

# OpenDesignPortal

**本地设计，用 Git 管理版本，按需分享。**

OpenDesignPortal 是面向开发者和 Coding Agent 的本地优先设计工作台。你可以把需求、设计决策和可运行的预览放在自己的仓库里，用任意编辑器或 Agent 修改文件，在同一个门户查看所有项目。

## Open 的含义

打开项目目录，就能了解设计是怎样形成的。PRD 说明产品需要什么，设计规范记录已经做出的决定，HTML、CSS 和 JavaScript 展示界面如何运行。团队成员和 Agent 都能读懂这些设计知识，沿用已有流程，也可以带来自己的工具和设计方法。

OpenDesign 是可选集成。无需安装它，就能创建、编辑、预览、构建和交付项目。

## 设计原则

- **本地优先。** 文件由你保管，分享范围由你决定。本地预览无需账号、云端工作区或 AI 服务。
- **对 Agent 友好。** 每个 App 都有自己的项目指令和设计规范。Codex、Claude Code、Gemini CLI、Cursor 等能读写文件的 Agent 都可以使用。
- **用 Git 管理历史。** 需求和设计文件可以一起评审。各个 App 保留独立的目录和视觉风格。
- **按需分享。** 可以直接在本地交付文件，也可以主动将工作台部署到 Cloudflare Worker，通过密码控制访问。安装依赖和部署可能需要网络。

## 功能

以下能力来自当前仓库的实现。

- **多项目设计工作台。** `projects/` 下的每个 App 都从同一个门户预览。
- **带版本的 PRD。** 产品需求可以放在版本目录中。尚未放入版本目录的旧文件仍作为 Legacy 展示。
- **设计稿预览与对比。** 页面按组显示。一组可以是一张实际尺寸的页面，也可以是同一页面的多个版本并排对比。
- **原生 HTML-in-Canvas。** 支持该能力的浏览器把同源 HTML 画进同一张画布。其他浏览器使用 iframe 排列。
- **可交互原型。** 原型入口在一个 iframe 中打开。
- **原生设计组件。** 一次定义，多页复用。Icon、Button、Dialog 和 TabBar 的交互预览与页面共用本地源码和设计变量。[了解组件用法](docs.zh-CN.md#原生设计组件)。
- **市场素材。** 每个 App 的 App Store、Google Play 和广告文件有各自的列表。
- **共享设计资源。** 公司级素材可以放在 `shared/`，再复制到使用它的 App 中。
- **交给 Agent。** 复制包含项目路径和验证方法的页面提示词。配置好 Worker 后，还可以签发这张设计稿的限时链接。
- **密码保护的分享。** 部署后的站点使用一个共享密码。签名链接可以只开放一张设计稿。
- **可选的无服务器部署。** 一个 Cloudflare Worker 可以托管构建结果。本地设计不需要它。

## 工作流

1. 在仓库里创建 App，记录需求和设计规范。
2. 自己或通过 Coding Agent 编辑页面、组件、原型和素材。
3. 在本机查看效果、对比版本，用 Git 记录变更。
4. 构建工作台，交付项目文件或页面提示词。需要在线分享时再部署。

## 截图

![OpenDesignPortal 首页](homePage.png)

![项目工作台的 Screens 视图](portal.png)

## 开始

### 手动开始

阅读 [docs.zh-CN.md](docs.zh-CN.md)，从「快速开始」继续。英文技术文档是 [docs.md](docs.md)。

### 使用 Coding Agent 开始

把下面的提示词复制给 Coding Agent：

> 阅读 `docs.zh-CN.md` 和 `AGENTS.md`，检查当前仓库，启动本地静态预览并确认门户可以打开。保持可选集成关闭。没有我的明确同意，不要部署或发布。

## 文档

| 文档 | 职责 |
| --- | --- |
| [README.md](README.md) | 英文产品介绍 |
| [README.zh-CN.md](README.zh-CN.md) | 中文产品介绍 |
| [docs.md](docs.md) | 英文技术参考和执行流程 |
| [docs.zh-CN.md](docs.zh-CN.md) | 中文技术参考和执行流程 |
| [AGENTS.md](AGENTS.md) | 本仓库的 Agent 行为规范 |

## 许可证

OpenDesignPortal 采用 [MIT 许可证](LICENSE)。
