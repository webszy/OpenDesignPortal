# OpenDesignPortal

本仓库的项目名称是 openDesignPortal。不要因为同步其他仓库、参考实现、部署配置或其他原因覆盖、替换或改写这个名称。

本文件是公司级 AI Agent 规范。进入某个 App 后，还要阅读该 App 的 `AGENTS.md` 和 `DESIGN.md`。公司级约束始终有效。产品与视觉决策以该 App 的 `DESIGN.md` 为准。

## 架构边界

- OpenDesignPortal 是独立的本地优先设计工作台。Open 指开放的知识、方法、设计过程和生态。项目的公开范围由用户决定，默认不上传设计，不引入必需的账号、云存储或 AI 服务。
- Core 负责项目、通用配置、设计文件、预览、构建、交接和访问控制。不能从 Core 导入具体集成，也不能在默认流程中探测第三方设计工具、调用其 API 或要求专属配置和数据格式。
- OpenDesign 是默认关闭的可选集成。专属逻辑放在 `scripts/integrations/opendesign/`。集成可以调用 Core，通过普通文件交付结果。集成不可用时，本地项目仍可创建、编辑、预览和构建。
- 保持 Agent-agnostic 和 Style-agnostic。允许任意能读写文件的 Coding Agent，通用提示词不强制特定命令行工具、模型或 Skill。设计风格由各 App 决定。Apple 和 Material 等设计体系将来只能作为可选扩展接入。
- 修改 Core 或集成边界后，运行 `npm test` 和 `npm run build`，确认没有适配器时的默认流程仍然可用。保留密码、限流、签名范围和私有路径过滤。

## 文档入口

- 产品介绍：`README.md`（英文）、`README.zh-CN.md`（中文）。
- English technical documentation: `docs.md`。
- Chinese technical documentation: `docs.zh-CN.md`。

职责划分：

- README 负责产品介绍。
- docs 负责技术参考和执行流程。
- 本文件负责 Agent 行为规范。
- 每个 App 自己的 `AGENTS.md` 和 `DESIGN.md` 继续负责该项目的约束。

不要把完整技术文档复制到本文件。安装、同步、构建和排障按对应语言的 docs 执行。部署和 `publish` 的授权要求仍以下面「预览与部署」为准，本段不放宽这些限制。

## 开始修改之前

1. 确认任务属于哪一个 App，或属于 `shared/`。
2. 阅读本文件。
3. 任务属于某个 App 时，先阅读该 App 的 `AGENTS.md` 和 `DESIGN.md`。
4. `DESIGN.md` 里标记为待填写的部分没有设计决策。不要自行补造色彩、字体、间距、圆角、阴影、图标、组件或交互规则。

## 上下文边界

- 每个 App 的设计上下文互相独立。不要把一个 App 的规范、文案或视觉决策带到另一个 App。
- 未经明确确认，不要修改其他 App，也不要修改 `shared/`。
- 已有公共规范、组件、素材或模板时，优先复用 `shared/`。
- 预览页面不能直接引用 `shared/`。确定要使用的公共文件，复制到该 App 的 `preview/assets/`，并在页面里使用相对路径。
- `_template/` 只作为脚手架。不要在模板里填写真实产品的设计规范。

## Component Reuse Protocol

创建或修改 Screen 和原型时遵循 Component Reuse First。**Reuse before extending. Extend before creating.**

1. **Discover**　读取当前页面的相对引用，确认组件版本。查看本 App 的 `preview/assets/components/v/<版本>/`、各组件 `README.md`、已有变体、`tokens.css`、预览和其他页面用法。旧项目没有该目录时先查找已有实现。
2. **Reuse**　职责相同就直接复用，禁止逐页重写 Button、Icon、Dialog 或 TabBar。遵守 Single Source of Truth，`preview/components/v/<版本>/` 中的示例直接运行页面使用的源码。
3. **Configure**　先用 HTML 属性、JavaScript 属性、变体、内容组合和 CSS 自定义属性处理差异，不复制整份实现。
4. **Extend**　检查所有引用该版本的页面，兼容扩展现有 API，同步更新文档和真实预览并执行回归。遇到破坏性变化时记录兼容性问题，不覆盖稳定实现。
5. **Create**　只有不存在同职责组件且需要跨页复用时才新建。单页简单内容可以使用普通 HTML 和 CSS。

- HTML-first、Framework-agnostic、Local-first、Style-agnostic。使用本地 HTML、CSS、ES Modules 和 Custom Elements，默认 Light DOM，样式限定在组件内。不得引入强制运行时框架、远程依赖或编译步骤，不把第三方设计体系固化进 Core。
- Version-aware Component Loading。每个独立文档显式选择一个版本的 `styles.css` 和 `index.js`。禁止用 `latest`，禁止在工作台全局注册项目组件或混加载同名实现。新项目起始版本为 `1`。修改组件后验证组件预览、引用页面与资源，原生交互可运行 `npm run test:components`。

## 预览与部署

- 可运行的设计文件放在该 App 的 `preview/` 中。界面在 `screens/`，组件预览在 `components/`，组件实现在 `assets/components/v/`，原型在 `prototypes/`，商店和广告素材在 `marketing/` 的对应目录。
- PRD 放在 App 根目录的 `prd/`，构建时直接扫描并复制到部署目录。HTML 在工作台内阅读，其他文档提供下载。页面依赖资源一并复制，但不列入文档列表。
- 正式 PRD 按版本放在 `prd/` 的独立子目录，例如 `prd/v1.0/` 和 `prd/v1.1/`。每个版本保存该版本的完整文档、附件和静态资源。不同版本不要互相覆盖。
- 每个版本可以有 `version.json`，字段是 `version`、`date` 和 `changelog`。没有该文件时，版本号用目录名，日期和变更说明留空，不要编造。
- 新项目的首个正式 PRD 使用 `v1.0`。正式需求变更时，基于上一版本新建目录，保留完整产品需求，并更新 `version.json`。已确认的历史版本不要覆盖。排版、错别字等非需求变更不必新建版本。不要因为每一次 AI 修改自动增加版本号。
- 尚未放入版本目录的既有 PRD 保持原文件不动。工作台把它作为 Legacy 版本展示。不要删除、覆盖或擅自迁移这些文档。
- 直接编辑 `preview/` 内的 HTML、CSS、JavaScript 和素材，保留相对路径。修改后运行 `npm run dev:static`。服务已经在运行时用 `npm run build` 更新并刷新，确认入口、页面链接和资源引用。登录与签名分享使用本地 Worker（`npm run dev`）。
- 旧版项目指令中要求建项绑定、每次修改后同步的步骤已取消。已有 `preview/synced/` 作为只读预览保留，勿用它存放手写设计或手改生成链接。
- 部署始终需要用户明确要求。未经授权不得运行 `npm run deploy`、`npm run publish` 或任何集成发布命令。默认发布使用当前工作树构建整个门户，不执行同步。
- 不要手改 `dist/`。构建会清空并重新生成它，并扫描 `preview/`、`preview/synced/` 与 App 根目录的 `prd/`。
- `references/` 只保存原始参考，不参与构建。不要覆盖其中的文件。

## 可选 OpenDesign 集成

- 只有用户选择该工具时才对具体 App 使用 `npm run opendesign:bind -- <app-name>`。需要刷新导出时，使用 `npm run opendesign:sync -- <app-name>`。保留旧 `openDesignProjectId`，不要编造 ID。
- 绑定及导出只使用官方 CLI，不通过 AI 或 MCP。导出先在临时目录检查，成功后再替换 `preview/synced/`。不得覆盖设计原件，失败时保留上次有效预览。提交导出物须包含 `.opendesignportal-sync.json`。
- 保留并提交项目已有的 `.od/`、`.od-manifest.json`、`.od-frames/` 和 `*.artifact.json`。不要手改。不得提交 daemon 的数据库、缓存或运行配置。

## 文件保护

- 提交时把当前变更全部纳入同一次提交，不要自行挑出一部分留下。`.gitignore` 已排除的文件除外。
- 每个 App 的 `project.json` 记录 `slug`、`name` 和 `desc`。保留未知字段。`slug` 与目录名、预览路径一致。不要把对话 ID 或第三方运行数据写进去。
- 不要把对话记录、密钥或本地环境文件写入仓库。
- 文件名和目录名使用语义明确的英文，多个单词用连字符。
- 新 App 用 `npm run create-project -- <app-name>` 创建在 `projects/<app-name>/`。默认只使用本地模板，预览网址使用 `/<app-name>/`。没有明确需求时，保持模板的目录层级。
