# OpenDesignPortal Roadmap

[English](#project-status) · [简体中文](#项目状态)

## Project Status

> **Early Preview** · **Clone. Design. Share.**
>
> OpenDesignPortal is an early concept preview. We’re sharing it to demonstrate the idea, test an open UI design workflow and learn from real projects. Many core features are still under development. Expect changes to the architecture, features, workflow and user experience. The project is not ready for production use.

## Product Vision

Everyone should be able to clone a repository and make it their own design workspace. We want you to be able to create and maintain projects locally, express designs with open web technologies and track iterations in Git. You keep the source files and project data, choose your tools and decide whether, where and how to share your work. You can work entirely locally without an AI service or an online design platform.

## Design Principles

These principles guide future decisions. See [Current State](#current-state) for what works today.

- **Local First** — After setup, design and preview with local files and resources.
- **Ownership** — Keep control of your workspace, design sources and project data.
- **Open Web Standards** — Use HTML, CSS and JavaScript to express and reuse designs.
- **Git First** — Make changes easy to compare, review and revisit in Git.
- **Agent Agnostic** — Choose any editor, optional AI agent or model provider independently of the workspace.
- **Style Agnostic** — Each project defines its own visual language, product type and component choices.
- **Self-hosted** — Choose where to host your work and what to make public.
- **Design Freedom** — Support hand-written files, optional AI assistance and, in time, lightweight visual edits.

## Current State

### How to read the roadmap

| Status | Meaning |
| --- | --- |
| Available | Implemented and usable within the stated limits. |
| Experimental | Usable implementation with behavior or interfaces that may change. |
| In Development | Implementation has started and remains incomplete. |
| Planned | A confirmed direction. Work may not have started. |
| Exploring | An option under consideration with no chosen solution. |
| Deferred | Retained on the roadmap with work set aside for now. |

### What you can try

| Area | Status | Scope and limits |
| --- | --- | --- |
| Local workspace | Available | Create multiple projects from a local template. Edit source files, rebuild and refresh to preview grouped screens and HTML prototypes. |
| Requirements and design guidelines | Available | Keep versioned requirements alongside screens. Read HTML briefs in the portal and maintain design rules in project files. |
| Native Web Components | Available | Reuse versioned icons, buttons, dialogs and tab bars across pages. Component previews run the same code. |
| Design history and assistance | Available | Use Git directly for version history. Optionally copy a screen prompt with file paths for a local agent. |
| Third-party integration | Available | An optional OpenDesign adapter provides binding and export scripts. It is off by default and requires separate setup. |
| HTML Canvas Viewer | Experimental | Pan and zoom across snapshots with native HTML-in-Canvas. Browsers without the API use individual frames. Test interactions in the original page or prototype. |
| Build and sharing | Available | Build a static site locally. A configured Cloudflare Worker adds password access and signed links for one screen, valid for 24 hours. |

**Before sharing**, check the entire build. It can include previews, assets and requirements from every project. Static files alone provide no access control. See the [technical documentation](docs.md) for setup, limitations and deployment checks.

## Product Roadmap

| Direction | Status | What we want to improve |
| --- | --- | --- |
| Standalone workspace | Planned | Reduce setup steps between cloning and the first screen. Make projects easier to create and organize, and shorten the local edit and preview cycle. |
| UI design and prototyping | Planned | Make related pages easier to group, compare and preview. Simplify reuse of components across screens. |
| Prototype workflows | Exploring | Explore more flexible ways to try interactions across several screens. |
| Lightweight visual editing | Planned | Make small changes possible without writing code or asking an agent each time. Keep edits consistent with the design source files. |
| Editing controls | Exploring | Try editing text, font size, color, spacing and basic styles, and replacing images or icons. The implementation is open. |
| Design assets | Deferred | Revisit project-level organization of images, icons, fonts, illustrations and reusable resources. Today these are ordinary files. |
| Sharing | Planned | Simplify static builds and self-hosting, improve the viewing experience online and make it clearer what a build will expose. |

## Technical Roadmap

| Area | Status | Direction |
| --- | --- | --- |
| Portal framework | Planned | Move the portal’s HTML, CSS and JavaScript modules toward Vue 3, Vite and TypeScript. Improve modularity and maintenance, simplify development and builds, and limit dependencies, bundle size and host-specific code. Design projects will remain free to choose their own stack. |
| Native Web Components | Planned | Expand reusable project components while keeping them independent of the portal framework, AI tools and any one visual style. |
| HTML Canvas Viewer | Planned | Improve multi-screen layouts, loading, pan and zoom, and responsiveness with many artboards. |
| Viewer integration | Exploring | Evaluate how visual edits might fit into the viewer. Technical needs will guide any further component split. There is no commitment to rewrite the viewer in Vue. |
| Build and deployment | Planned | Improve portability across static and serverless hosts while preserving existing deployment paths. |

### Deployment coverage

| Environment | Status | Verification |
| --- | --- | --- |
| Static web server | Available | The generated site has been served and tested locally over HTTP. Hosting under a subpath remains unverified. |
| Cloudflare Workers | Available | The Worker and deployment command exist. Local Worker behavior has been tested. Production deployment remains unverified. |
| Cloudflare Pages, GitHub Pages, Vercel and other static or serverless hosts | Exploring | Compatibility and any required host-specific changes remain unverified. |

**Engineering quality** applies throughout. Keep module boundaries clear, review dependencies, monitor local performance and build size, and test browser behavior and accessibility. Use automated checks to protect template compatibility, existing designs and the portability of source files.

## Long-term Vision

**Clone → Design → Iterate → Preview → Share**

We want people with little experience using specialist design software to have a workspace of their own. Start with a reusable component, edit a file in your editor, ask an agent for help or eventually adjust a detail visually. You choose when to share, if at all.

This roadmap makes no commitment to a full drag-and-drop or no-code editor, real-time collaboration, advanced sharing permissions, a cloud platform, professional vector editing, Figma compatibility or replacement, or commercial features.

## Community Feedback

Does an independent local workspace fit your design process? How far did you get from cloning to your first screen? Which files were hard to find? Which edit took too much effort, what would you improve first and where would you like to host your designs?

Share experiences, design examples, suggestions, bug reports or deployment notes in [GitHub Issues](https://github.com/webszy/OpenDesignPortal/issues). Feedback informs decisions. We can’t promise to adopt every suggestion.

## Roadmap Disclaimer

> This roadmap describes the current direction of OpenDesignPortal rather than a fixed delivery schedule. Features, priorities, architecture, and implementation plans may change based on development progress, technical findings, and community feedback.

---

# OpenDesignPortal 产品路线图

[English](#project-status) · [简体中文](#项目状态)

## 项目状态

> **早期概念预览** · **克隆、设计、分享。**
>
> OpenDesignPortal 目前处于早期概念预览阶段。我们希望通过这次公开展示产品理念，在真实项目中验证开放式 UI 设计工作流，并收集使用反馈。许多核心功能仍在实现中，架构、功能、设计流程和使用体验都可能调整。当前版本尚不适合生产使用。

## 产品愿景

我们希望每个人都能通过克隆仓库，获得自己的设计工作台。在本地创建和维护项目，用开放的 Web 技术表达设计，用 Git 记录每一轮迭代。设计源文件和项目数据由你掌握，工具由你选择，是否分享、在哪里部署、如何分享也由你决定。无需 AI 服务或在线设计平台，你就能在本地完成设计和预览。

## 设计理念

以下原则指导长期决策。现有能力和限制见[当前状态](#当前状态)。

- **Local First · 本地优先** — 完成环境准备后，使用本地文件和资源开展设计与预览。
- **Ownership · 自主掌握** — 工作空间、设计源文件和项目数据都由你掌握。
- **Open Web Standards · 开放 Web 标准** — 使用 HTML、CSS 和 JavaScript 表达和复用设计。
- **Git First · Git 优先** — 让设计变更便于通过 Git 比较、评审和回溯。
- **Agent Agnostic · 工具自由** — 自由选择编辑器，按需使用任意 AI Agent 或模型服务。
- **Style Agnostic · 风格自由** — 每个项目自行决定产品类型、视觉语言和组件选型。
- **Self-hosted · 自主部署** — 自行选择托管环境和公开范围。
- **Design Freedom · 设计自由** — 支持手写源文件、可选的 AI 辅助，并逐步探索轻量可视化编辑。

## 当前状态

### 如何阅读路线图

| 状态 | 含义 |
| --- | --- |
| Available | 已可用。在所述范围内已经实现并可使用。 |
| Experimental | 实验性。已有可用实现，行为或接口仍可能变化。 |
| In Development | 开发中。已经开始实施，尚未完成。 |
| Planned | 已规划。方向已经确定，实施可能尚未开始。 |
| Exploring | 探索中。正在评估，具体方案尚未确定。 |
| Deferred | 暂缓。保留在路线图中，现阶段暂不实施。 |

### 现在可以体验什么

| 领域 | 状态 | 能力与限制 |
| --- | --- | --- |
| 本地工作台 | Available | 从本地模板创建多个项目。编辑源文件、重新构建并刷新后，可按组查看页面，体验 HTML 交互原型。 |
| 产品需求与设计规范 | Available | 在同一项目中维护各版本的需求文档和设计规范。门户可直接展示 HTML 需求文档。 |
| 原生 Web Components | Available | 跨页面复用有版本管理的图标、按钮、对话框和底部导航。组件预览使用同一份实现。 |
| 设计历史与辅助工具 | Available | 直接用 Git 管理版本。需要时可复制带有文件路径的页面提示词，交给本地 Agent。 |
| 第三方集成 | Available | 可选的 OpenDesign 适配器提供绑定和导出脚本，默认关闭，使用前需单独配置。 |
| HTML Canvas Viewer | Experimental | 通过原生 HTML-in-Canvas 平移和缩放多张页面快照。缺少该接口时改用独立内嵌页面。实际交互请在原页面或原型中测试。 |
| 构建与分享 | Available | 在本地生成静态站点。配置 Cloudflare Worker 后，可使用密码控制访问，并为单个页面生成 24 小时有效的签名链接。 |

**分享前请检查完整构建产物。** 其中可能包含所有项目的预览、资源和需求文档。静态文件本身不提供访问控制。环境准备、使用限制和部署检查见[中文技术文档](docs.zh-CN.md)。

## 产品路线

| 方向 | 状态 | 希望改善的体验 |
| --- | --- | --- |
| 独立工作台 | Planned | 减少从克隆到创建首张页面的准备步骤，简化项目创建和组织，让用户在本地修改后更快看到效果。 |
| UI 设计与原型 | Planned | 方便用户分组、比较和预览相关页面，简化跨页面组件复用。 |
| 原型工作流 | Exploring | 探索更灵活的方式来体验跨页面交互。 |
| 轻量可视化编辑 | Planned | 让简单调整无需每次都写代码或调用 Agent，并保持编辑结果与设计源文件一致。 |
| 编辑操作 | Exploring | 探索修改文字、字号、颜色、间距和基础样式，以及替换图片或图标。实现方案尚未确定。 |
| 设计资产管理 | Deferred | 暂缓集中管理项目内的图片、图标、字体、插画和可复用资源。目前仍通过普通文件组织这些素材。 |
| 设计分享 | Planned | 简化静态构建和自主部署，改善在线浏览体验，让用户更清楚地了解构建产物会公开哪些内容。 |

## 技术路线

| 领域 | 状态 | 发展方向 |
| --- | --- | --- |
| Portal Framework | Planned | 门户当前采用 HTML、CSS 和 JavaScript 模块，计划向 Vue 3、Vite 和 TypeScript 演进。改善模块划分和可维护性，简化开发与构建，控制依赖和产物体积，减少对特定托管环境的依赖。用户设计项目仍可自由选择技术栈。 |
| 原生 Web Components | Planned | 扩展项目级可复用组件，保持组件独立于门户框架、AI 工具和特定视觉风格。 |
| HTML Canvas Viewer | Planned | 优化多页面布局、加载、平移和缩放体验，改善大量画板下的响应速度。 |
| 画布集成 | Exploring | 评估可视化编辑如何与画布配合。是否进一步拆分组件取决于实际技术需求，目前不承诺用 Vue 重写画布。 |
| 构建与部署 | Planned | 保留现有部署路径，提高在不同静态托管和 Serverless 环境之间的可移植性。 |

### 部署环境与验证范围

| 环境 | 状态 | 验证情况 |
| --- | --- | --- |
| 静态 Web 服务器 | Available | 已通过本地 HTTP 服务验证生成的站点。子路径托管尚未验证。 |
| Cloudflare Workers | Available | 已有 Worker 实现和部署命令，已验证本地 Worker 行为。生产部署尚未验证。 |
| Cloudflare Pages、GitHub Pages、Vercel 及其他静态或 Serverless 环境 | Exploring | 兼容性及所需的平台适配尚未验证。 |

**工程质量**贯穿各项工作。保持清晰的模块边界，审查依赖，关注本地性能和构建体积，检查浏览器兼容性与可访问性。通过自动化测试保护模板兼容性、已有设计项目和源文件的可移植性。

## 长期愿景

**克隆 → 设计 → 迭代 → 预览 → 分享**

我们希望没有专业设计软件使用经验的人也能拥有自己的设计空间。你可以从复用一个组件开始，用编辑器修改文件，请 Agent 协助，或在未来直接调整视觉细节。是否分享、何时分享都由你决定。

本路线图不承诺提供完整的拖拽式或零代码编辑器、实时多人协作、高级分享权限、云端平台、专业矢量编辑、Figma 兼容或替代能力，也不承诺商业化功能。

## 社区反馈

独立的本地工作台适合你的设计流程吗？从克隆到做出第一张页面，哪一步最费力？哪些文件难找？哪些设计操作最需要简化？你希望优先改进什么，又想在哪里部署？

欢迎通过 [GitHub Issues](https://github.com/webszy/OpenDesignPortal/issues) 分享使用体验、设计案例、功能建议、问题报告或部署经验。反馈将帮助我们做出决策，但无法保证每条建议都会进入路线图。

## 路线图声明

> 本路线图描述 OpenDesignPortal 当前的发展方向，而非固定的功能交付计划。功能范围、开发优先级、技术架构及实现方案可能根据开发进展、技术验证和社区反馈进行调整。
