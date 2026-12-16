# OpenDesignPortal

本仓库的项目名称是 openDesignPortal。不要因为同步其他仓库、参考实现、部署配置或其他原因覆盖、替换或改写这个名称。

本文件是全仓库生效的公司级 Agent 规范。无论采用哪种模式，进入某个 App 前都要阅读该项目的 `AGENTS.md` 和 `DESIGN.md`。

## 产品与原则

**Clone. Design. Share.** OpenDesignPortal 是开源、本地优先、可自主部署的独立 UI 设计工作台。克隆仓库后，用户直接在项目内定义需求、创作、迭代和预览界面。Open 指开放的知识、方法、设计过程和生态。公开范围由用户决定。

- **Local First**　环境准备完成后，使用本地依赖和素材即可完成设计与预览。不得要求账号、云存储、在线设计平台或 AI 服务。
- **Ownership**　源文件、项目数据和工作空间由用户掌握。默认不上传，保护原件和未提交改动。
- **Open Web Standards**　优先使用浏览器能直接加载的 HTML、CSS、JavaScript 和 Web Components。
- **Git First**　让源文件便于比较、评审和迭代。保留历史版本，遵守下方文件保护规则。
- **Agent Agnostic**　编辑器可独立完成设计。AI 仅作辅助，允许任意能读写本地文件的 Agent。
- **Style Agnostic**　各项目自行选择视觉风格，不向所有项目强加同一设计语言或 UI 库。
- **Self-hosted**　用户自行决定是否部署与分享。当前提供静态构建和可选的 Cloudflare Worker 部署路径。

## 工作模式

根据任务目标判断，无需用户声明模式。若任务同时涉及两种模式，分别确认授权范围和验证对象。

- **Mode A · Design Workspace Mode（设计工作台）**　设计某个产品、创建项目或页面、调整样式、维护需求与规范、制作原型、复用或开发项目组件、迭代方案、验证预览及准备分享时，默认采用此模式。仅修改目标设计项目。准备分享不代表获准部署。
- **Mode B · Portal Development Mode（门户开发）**　用户明确要求开发、修复或维护 OpenDesignPortal 本身时采用。包括门户功能、项目发现和加载、画布引擎、公共基础组件、脚手架、构建、部署机制和测试。只修改任务涉及的模块。架构调整需要明确授权。

例如，修改某个产品的按钮属于 A，修复所有项目共用的预览器属于 B。若 A 遇到框架限制，说明限制、影响及项目内可行的方案，继续完成可独立处理的部分。不得自行转入 B 或改动全局样式。

## 目录与影响范围

以下路径相对仓库根目录，App 指一个设计项目。模式表示可在对应任务中编辑源码，读取参考文件和运行已有命令不等于修改源码的授权。

| 路径 | 用途与影响 | 可修改范围 |
| --- | --- | --- |
| `projects/<slug>/` | 独立产品的配置、需求、规范和设计文件 | A，仅目标项目。B 如需改动真实项目也须明确授权，测试优先用临时项目 |
| `projects/<slug>/preview/assets/components/v/`、`projects/<slug>/preview/components/` | 项目组件实现和同源示例，可能影响本项目多个页面 | A，遵守组件复用协议并回归引用方 |
| `shared/`，含 `shared/components/` | 跨项目的公共设计资源，后续复制者可能受影响 | A 或 B 均须明确获准修改公共资源。已有项目副本不会自动更新 |
| `portal/`，含 `portal/styles.css` | 门户首页、工作台、导航和全局样式，影响所有项目 | B，隔离门户 UI 与设计稿的样式、组件注册 |
| `components/html-canvas/` | 公共 HTML Canvas Viewer，影响所有画布宿主 | B，保留公开 API，验证渲染、交互和不支持原生能力时的回退 |
| `_template/` | 新项目脚手架，不会回写存量项目 | B，验证生成结果，不写入真实产品决策、模型或供应商配置 |
| `scripts/` 下的建项、目录扫描、开发和构建脚本，`package.json` 及锁文件 | 影响本地命令、依赖与整站产物 | B，保持已有项目、路径和配置兼容 |
| `scripts/tests/`、`components/html-canvas/tests/`、`components/html-canvas/benchmark/` | 自动化验证和性能记录 | B，隔离测试数据，避免覆盖历史报告 |
| `worker/`、`wrangler.jsonc` | 整站访问控制、资源和部署配置 | B，保留安全边界。修改部署机制不代表获准上线 |
| `scripts/integrations/opendesign/` | 可选适配器，涉及外部绑定和导出 | B 维护实现。A 仅在用户选择后按下方约定调用 |
| `dist/`、`worker/.generated/`、已有的项目 `preview/synced/` | 构建或导出产物，下一次生成可能替换 | 两种模式均不得手改 |

## 早期预览约束

当前为 **Early Preview（早期概念预览）**，许多核心能力仍在开发。区分已实现、实验性和规划中。原生 HTML-in-Canvas 属于实验性实现，接口及体验可能变化。不得承诺未经验证的浏览器或部署环境兼容性。

Vue 3 + Vite + TypeScript 迁移、画布后续优化、可视化编辑器与更完整的设计资产管理属于发展方向。仅按明确任务逐步推进。发现架构问题时记录复现条件、影响和建议，勿借普通维护提前改造。预览阶段仍须保护已有项目、验证兼容性并如实报告失败。

## 架构边界

- Core 负责项目、通用配置、设计文件、预览、构建、交接和访问控制。不能从 Core 导入具体集成，也不能在默认流程中探测第三方设计工具、调用其 API 或要求专属配置和数据格式。
- OpenDesign 是默认关闭的可选集成。专属逻辑放在 `scripts/integrations/opendesign/`。集成可以调用 Core，通过普通文件交付结果。集成不可用时，本地项目仍可创建、编辑、预览和构建。
- OpenDesign、Claude Code、Codex 等均可选。通用提示词不强制特定工具、模型或 Skill。普通设计任务不得自动启用集成。未经授权不接入外部 API、CDN 或在线服务。Apple 和 Material 等设计体系只能作为可选扩展接入。
- 修改 Core 或集成边界后，运行 `npm test` 和 `npm run build`，确认没有适配器时的默认流程仍然可用。保留密码、限流、签名范围和私有路径过滤。

## 文档职责与层级

| 文档 | 职责 |
| --- | --- |
| [README.md](README.md)、[README.zh-CN.md](README.zh-CN.md) | 产品介绍与公开说明 |
| [docs.md](docs.md)、[docs.zh-CN.md](docs.zh-CN.md) | 安装、使用、命令、架构、验证、排障和部署 |
| 根目录 `AGENTS.md`（本文件） | 全局工程规范、工作模式、安全与操作边界 |
| 项目 `AGENTS.md`、`README.md` | 前者约束本项目内的 Agent 操作，后者指导用户设计与预览 |
| 项目 `prd/`、`DESIGN.md` | 分别定义产品需求、视觉设计与组件约束 |

项目规则可以细化全局要求，不能放宽安全、授权和框架边界。执行细节查对应语言的技术文档，不在规则文件重复维护完整手册。

## A 模式工作流

1. 确认用户目标、项目标识和目录，阅读本文件。新项目按下方「文件保护」建项，已有项目直接使用。
2. 阅读目标项目的 `AGENTS.md`、`DESIGN.md`、`project.json`、相关 PRD、现有页面和组件说明。待填写项没有设计决策。不要补造色彩、字体、间距、圆角、阴影、图标、组件或交互规则。
3. 确定要改的文件和受影响页面。按下方组件复用协议维护项目源文件。构建自动发现页面，只在确需调整标题、分组、顺序或入口时更新已有配置，不手写生成清单。
4. 按「预览与部署」从门户打开目标项目，验证页面、依赖与交互。组件改动还要检查示例和引用页面。普通设计任务按影响范围验证，无需每次运行整套框架测试。
5. 核对差异，报告修改路径、预览入口、验证结果和未验证项。不得改动无关项目。

## B 模式工作流

1. 确认问题、授权范围和受影响模块，先检查实现、调用方及已有测试。保留历史项目字段、URL、组件版本和只读导出兼容性。
2. 在既有模块边界内做必要修改。优先复用现有依赖，不擅自添加 React、Vue、构建工具或远程运行时。确需变更依赖时说明用途和影响，保持相关清单与锁文件一致。
3. 为行为变更补充回归验证。遵守「架构边界」的构建和测试要求。门户 UI 检查首页及项目入口，画布改动按影响运行 `npm run test:canvas`，组件交互检查 `npm run test:components`。模板修改在隔离副本中建项并验证名称、链接和预览。
4. 接口或流程变化时，在授权范围内同步对应文档，标记实验性限制。报告测试、兼容性风险和范围外待办。文档任务按需检查链接与示例，不借机改代码。

## 上下文边界

- 每个 App 的设计上下文互相独立。不要把一个 App 的规范、文案或视觉决策带到另一个 App。
- 未经明确确认，不要修改其他 App，也不要修改 `shared/`。
- 已有公共规范、组件、素材或模板时，优先复用 `shared/`。
- 预览页面不能直接引用 `shared/`。确定要使用的公共文件，复制到该 App 的 `preview/assets/`，并在页面里使用相对路径。
- `_template/` 只作为脚手架。不要在模板里填写真实产品的设计规范。

## Component Reuse Protocol

门户 UI 与项目 UI 独立演进。公共画布负责预览，跨页设计组件由项目维护，跨项目资源按上方规则复用。禁止让设计稿依赖门户内部样式或未来的框架选型。

创建或修改 Screen 和原型时遵循 Component Reuse First。**Reuse before extending. Extend before creating.**

1. **Discover**　读取当前页面的相对引用，确认组件版本。查看本 App 的 `preview/assets/components/v/<版本>/`、各组件 `README.md`、已有变体、`tokens.css`、预览和其他页面用法。旧项目没有该目录时先查找已有实现。
2. **Reuse**　职责相同就直接复用，禁止逐页重写 Button、Icon、Dialog 或 TabBar。遵守 Single Source of Truth，`preview/components/v/<版本>/` 中的示例直接运行页面使用的源码。
3. **Configure**　先用 HTML 属性、JavaScript 属性、变体、内容组合和 CSS 自定义属性处理差异，不复制整份实现。
4. **Extend**　检查所有引用该版本的页面，兼容扩展现有 API，同步更新文档和真实预览并执行回归。遇到破坏性变化时记录兼容性问题，不覆盖稳定实现。
5. **Create**　只有不存在同职责组件且需要跨页复用时才新建。单页简单内容可以使用普通 HTML 和 CSS。

- HTML-first、Framework-agnostic、Local-first、Style-agnostic。使用本地 HTML、CSS、ES Modules 和 Custom Elements，默认 Light DOM，样式限定在组件内。不得引入强制运行时框架、远程依赖或编译步骤，不把第三方设计体系固化进 Core。
- Version-aware Component Loading。使用组件的每个独立文档显式选择一个版本的 `styles.css` 和 `index.js`。禁止用 `latest`，禁止在工作台全局注册项目组件或混加载同名实现。新项目起始版本为 `1`。修改组件后验证组件预览、引用页面与资源，原生交互运行 `npm run test:components`。

## 预览与部署

- 可运行的设计文件放在该 App 的 `preview/` 中。界面在 `screens/`，组件预览在 `components/`，组件实现在 `assets/components/v/`，原型在 `prototypes/`，商店和广告素材在 `marketing/` 的对应目录。
- PRD 放在 App 根目录的 `prd/`，构建时直接扫描并复制到部署目录。HTML 在工作台内阅读，其他文档提供下载。页面依赖资源一并复制，但不列入文档列表。
- 正式 PRD 按版本放在 `prd/` 的独立子目录，例如 `prd/v1.0/` 和 `prd/v1.1/`。每个版本保存该版本的完整文档、附件和静态资源。不同版本不要互相覆盖。
- 每个版本可以有 `version.json`，字段是 `version`、`date` 和 `changelog`。没有该文件时，版本号用目录名，日期和变更说明留空，不要编造。
- 新项目的首个正式 PRD 使用 `v1.0`。正式需求变更时，基于上一版本新建目录，保留完整产品需求，并更新 `version.json`。已确认的历史版本不要覆盖。排版、错别字等非需求变更不必新建版本。不要因为每一次 AI 修改自动增加版本号。
- 尚未放入版本目录的既有 PRD 保持原文件不动。工作台把它作为 Legacy 版本展示。不要删除、覆盖或擅自迁移这些文档。
- 直接编辑 `preview/` 内的 HTML、CSS、JavaScript 和素材，保留相对路径。修改后运行 `npm run dev:static`。服务已经在运行时用 `npm run build` 更新并刷新，确认入口、页面链接和资源引用。登录与签名分享使用本地 Worker（`npm run dev`）。
- 旧版项目指令中要求建项绑定、每次修改后同步的步骤已取消。已有 `preview/synced/` 作为只读预览保留，勿用它存放手写设计或手改生成链接。
- 部署始终需要用户明确要求。未经授权不得运行 `npm run deploy` 或任何集成发布命令。默认发布使用当前工作树构建整个门户，不执行同步。
- 部署前检查所有项目、PRD、业务数据、凭证及非公开资源。单独托管静态文件没有内置登录或签名保护。Worker 的部分页面依赖公开可读，单页签名链接可转发。按技术文档核对访问范围。
- 不要手改 `dist/`。构建会清空并重新生成它，并扫描 `preview/`、`preview/synced/` 与 App 根目录的 `prd/`。
- `references/` 只保存原始参考，不参与构建。不要覆盖其中的文件。

## 可选 OpenDesign 集成

- 只有用户选择该工具时才对具体 App 使用 `node scripts/integrations/opendesign/bind.mjs <app-name>`。需要刷新导出时，使用 `node scripts/integrations/opendesign/sync.mjs <app-name>`。保留旧 `openDesignProjectId`，不要编造 ID。
- 绑定及导出只使用官方 CLI，不通过 AI 或 MCP。导出先在临时目录检查，成功后再替换 `preview/synced/`。不得覆盖设计原件，失败时保留上次有效预览。提交导出物须包含 `.opendesignportal-sync.json`。
- 保留并提交项目已有的 `.od/`、`.od-manifest.json`、`.od-frames/` 和 `*.artifact.json`。不要手改。不得提交 daemon 的数据库、缓存或运行配置。

## 文件保护

- 提交时把当前变更全部纳入同一次提交，不要自行挑出一部分留下。`.gitignore` 已排除的文件除外。
- 每个 App 的 `project.json` 记录 `slug`、`name` 和 `desc`。保留未知字段。`slug` 与目录名、预览路径一致。不要把对话 ID 或第三方运行数据写进去。
- 不要把对话记录、密钥或本地环境文件写入仓库。
- 文件名和目录名使用语义明确的英文，多个单词用连字符。
- 新 App 用 `npm run create-project -- <app-name>` 创建在 `projects/<app-name>/`。默认只使用本地模板，预览网址使用 `/<app-name>/`。没有明确需求时，保持模板的目录层级。
