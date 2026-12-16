[English](docs.md) · [产品介绍](README.zh-CN.md) · [MIT 许可证](LICENSE)

# OpenDesignPortal

> **早期概念预览 · 克隆、设计、分享。** 本指南介绍当前可用实现。原生画布渲染仍属实验性能力，架构和使用方式可能变化。规划中的功能不属于操作步骤。首次使用请从[本地演示](#2-快速开始)开始。

本文件是给人和 Coding Agent 执行的技术参考。产品定位在 [README.zh-CN.md](README.zh-CN.md)。Agent 行为规范在 [AGENTS.md](AGENTS.md)。某个 App 自己的 `AGENTS.md` 和 `DESIGN.md` 仍然约束该 App。

下文以本仓库的代码和配置为准。历史测量保留原来的日期、机器和适用范围。它们不是性能承诺。

## 目录

1. [概述](#1-概述)
   - [环境要求](#环境要求)
2. [快速开始](#2-快速开始)
   - [创建第一个设计项目](#创建第一个设计项目)
   - [创建第一个 UI 设计](#创建第一个-ui-设计)
   - [日常设计工作流](#日常设计工作流)
   - [AI 辅助设计（可选）](#ai-辅助设计可选)
   - [构建与分享](#构建与分享)
3. [架构](#3-架构)
4. [仓库结构](#4-仓库结构)
5. [项目管理](#5-项目管理)
6. [可选的 OpenDesign 集成](#6-opendesign-集成)
7. [设计资产](#7-设计资产)
   - [原生设计组件](#原生设计组件)
8. [PRD 管理](#8-prd-管理)
9. [HTML Canvas](#9-html-canvas)
10. [命令](#10-命令)
11. [配置](#11-配置)
12. [本地开发](#12-本地开发)
13. [认证与分享](#13-认证与分享)
14. [部署](#14-部署)
15. [测试与性能记录](#15-测试与性能记录)
   - [已知限制](#已知限制)
16. [故障排查](#16-故障排查)
17. [Agent 指南](#17-agent-指南)

## 1. 概述

OpenDesignPortal 是一个开源、本地优先的 UI 设计工作台。每个项目都在 `projects/` 下有独立目录。你可以直接在项目文件中设计，在门户预览，自行决定是否部署。无需 AI 服务或第三方设计工具。

[AGENTS.md](AGENTS.md) 规定仓库项目名称为 `openDesignPortal`，产品名称为 OpenDesignPortal。锁定的 Wrangler 4.171.0 拒绝含大写字母的 Worker 名称，所以 `wrangler.jsonc` 仅使用小写部署标识 `opendesignportal`。项目与产品名称保持不变。

设计预览页是 HTML、CSS 和 JavaScript。门户不会给这些页面再加一层应用框架。

| 原则 | 在本仓库中的含义 |
| --- | --- |
| Agent Agnostic | Agent 阅读 `docs.md` 或 `docs.zh-CN.md`、`AGENTS.md`，以及目标 App 的 `AGENTS.md` 和 `DESIGN.md`。 |
| Local First | 需求、规范、设计稿和素材留在 App 目录里。 |
| Git First | 提交源文件，以及项目规则要求提交的同步产物。不要提交密钥或 `dist/`。 |
| Self-hosted | 可选托管是一个 Worker 加静态资源。本地设计不需要部署。 |

安装完成后，编辑文件和本地预览无需账号、外部 AI 服务或已部署的站点。下载依赖、加载自行引用的远程资源以及部署可能需要网络。

### 环境要求

准备终端、Git、Node.js **22.12.0 或更高版本**（锁定的 Wrangler 4.171.0 声明的最低版本）、支持 v3 锁文件的 npm、文本编辑器和浏览器。根包未指定 npm 版本或 Node 引擎版本。本次在 macOS arm64、Git 2.55.0、Node 24.19.0、npm 12.2.0 和 Chrome 159 下验证流程，其他平台本次未验证。开始前用 `git --version`、`node -v` 和 `npm -v` 检查环境。

克隆和首次安装通常需要联网。安装时请包含开发依赖。构建使用 `parse5`，静态服务使用 `serve-static`。同一次安装还会装入 Worker 相关的 Wrangler 和浏览器测试用的 `playwright-core`。静态预览无需托管账号，也无需单独安装 CLI。依赖和资源都在本地时，可以断网继续编辑、构建和预览。远程字体、API、在线工具和部署仍需网络。

## 2. 快速开始

**克隆。** 在没有同名 `OpenDesignPortal/` 文件夹的父目录中执行以下命令，下载仓库并进入根目录。

```bash
git clone https://github.com/webszy/OpenDesignPortal.git
cd OpenDesignPortal
```

**本地启动。** 以下命令均在仓库根目录执行。`npm ci` 根据 `package-lock.json` 安装依赖，会替换已有的 `node_modules/`。安装成功后，第二条命令构建门户并持续运行本地服务。

```bash
npm ci
npm run dev:static
```

打开终端打印的地址，通常为 `http://127.0.0.1:8787/`。如果该端口被占用，以实际输出为准。点击 **Demo** 进入 `/demo/`，检查 Daylist 引导页，再从 Page Groups 切换到 **02 Today**。这里展示的是使用示例数据的界面。保留该终端，在第二个终端进入同一仓库根目录执行后续命令。结束时用 Ctrl+C 停止服务。

### 创建第一个设计项目

```bash
npm run create-project -- my-app
npm run build
```

第一条命令把本地模板复制到 `projects/my-app/`，第二条重建站点。刷新 `/`，点击 **My App** 进入 `/my-app/`。此时静态 UI 栏目为空，组件栏目已有示例。生成的文件见[项目目录树](#4-仓库结构)，其中 `home.html` 在下一步手动创建。

标识必须以小写英文字母开头，只能使用小写英文字母和数字，单词间可用一个连字符分隔。保留名见第 5 节。目录名与 `project.json` 中的 slug 必须一致。可修改 `name` 和 `desc` 调整卡片名称和搜索信息，文档标题在 `preview/index.html` 中修改。改完重新构建。重复建项会校验已有项目，不会覆盖。当前没有重命名或删除项目的命令。

### 创建第一个 UI 设计

**设计。** 阅读根目录 `AGENTS.md` 及新项目的 `AGENTS.md` 和 `DESIGN.md`。本例设计一个计时器界面，点击按钮可切换到休息时长，不执行倒计时。把完整示例保存为 **`projects/my-app/preview/screens/home.html`**。构建会按路径发现页面，用标题作为页面名称，无需注册、额外元数据或 CDN。

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Focus timer</title>
  <link rel="stylesheet" href="../assets/components/v/1/styles.css">
  <script type="module" src="../assets/components/v/1/index.js"></script>
  <style>
    main { font-family: var(--odp-font); text-align: center; }
    output { display: block; margin: var(--odp-space-lg); font-size: 3rem; }
  </style>
</head>
<body>
  <main>
    <h1>Focus timer</h1>
    <output id="duration">25:00</output>
    <odp-button id="pause">Take a break</odp-button>
  </main>
  <script type="module">
    document.querySelector("#pause").addEventListener("click", () => {
      document.querySelector("#duration").textContent = "05:00";
    });
  </script>
</body>
</html>
```

CSS 复用模板里的设计变量。每个文档加载**同一版本**的样式表与模块。模块注册 `odp-button`，内联脚本处理点击。需要图片时，先把文件放到 `preview/assets/cover.png`，再在本页写 `<img src="../assets/cover.png" alt="Cover">`。页面目录加深时相应调整相对路径。引用的文件都放在本项目 `preview/` 内。

1. 运行 `npm run build`，确认构建摘要包含 `my-app`。刷新 `/my-app/#screens`，选择 **Focus timer**，预览应显示 `25:00`。
2. 点击**在新窗口打开**，在原页面 `/my-app/screens/home.html` 测试交互。点击 **Take a break**，应显示 `05:00`。缓存画布展示的是快照。
3. 在源文件中把 `25:00` 改为 `15:00`，保存，再运行 `npm run build` 并刷新工作台，核对新值。服务不会自动监听文件变化，无需重启。

### 日常设计工作流

- 在 `prd/v1.0/` 维护需求，在 `DESIGN.md` 记录设计决策。正式需求变更时保留旧目录，在 `prd/v1.1/` 保存完整新版，详见第 8 节。
- 把 `home.html` 和 `home_v2.html` 放在同一目录中对比，浏览器支持时可在画布平移和缩放。把交互流程入口放在 `preview/prototypes/index.html`，打开 `/my-app/#prototypes` 体验。
- 添加控件前先看 `/my-app/#components`，优先配置已有组件。确需新增可复用组件时，同步维护实现、模块入口、样式、README 和真实预览，详见第 7 节。
- 用 `git status --short` 检查新增文件，用 `git diff -- projects/my-app` 查看已跟踪文件的修改。提交阶段性成果前检查整个工作树有无敏感内容。不同项目使用独立标识，从 `/` 切换。

### AI 辅助设计（可选）

可以使用任意能操作本地文件的 Agent。用自然语言说明需求，在门户检查效果，再提出下一轮修改。处理私人文件前先确认工具会向外发送哪些数据。新项目提示词示例：

> 阅读根目录 AGENTS.md 和 projects/my-app/ 下的 AGENTS.md、DESIGN.md、project.json，检查组件 README、设计变量和已有页面。只新建 projects/my-app/preview/screens/home.html，按 docs.zh-CN.md 的计时器示例实现。文件已存在时停止。复用本地 v1 按钮和样式，设计决策缺失时先询问。不要修改其他项目、共享文件或门户框架。构建后在浏览器验证页面、本地资源和休息按钮。报告修改路径、检查结果和失败项。不要部署或提交。

### 构建与分享

**按需分享。** 到这里已可以独立完成本地设计。

- **本地预览。** `npm run dev:static` 仅监听回环地址，无登录保护。把本机地址发给别人无法让对方访问。
- **静态构建。** `npm run build` 重新生成 `dist/`，包含门户、所有发现的项目预览、资源和 PRD，并写入 `worker/.generated/share-files.json`。单独托管 `dist/` 没有密码校验或签名访问控制。
- **自主部署。** 已实现的路径是 Cloudflare Workers 配合静态资源。逐个检查所有项目中的私人 PRD、敏感业务信息、凭证和非公开资源。先从待部署内容中排除敏感材料。部分页面资源可公开访问（第 13 节）。核对账号、域名和密钥（第 11、14 节）。仅在明确授权后运行 `npm run deploy`。在配置好的域名登录，打开 `/my-app/`，选择页面并复制 24 小时链接。在未登录的浏览器中检查链接，将它视为可转交的访问凭证。

## 3. 架构

### 当前架构

**Core** 直接读取项目文件。创建命令复制本地模板。构建发现预览和 PRD，在 `dist/` 生成门户与各 App 工作台，并写入 `worker/.generated/share-files.json`。静态服务器和带认证的 Worker 使用同一份构建结果。可以直接交付项目文件和 Copy Prompt，无需部署。

**Integration** 可复用 Core 的文件处理和项目锁。Core 不导入具体适配器。可选的 [OpenDesign 集成](#6-opendesign-集成)把 HTML 和资源输出到本地 `preview/synced/`。构建读取已有产物，无需验证外部项目 ID、连接 daemon 或发起导出。项目文件可供不同 Agent 和设计体系使用，各 App 自行决定视觉规范。

| 部分 | 职责 |
| --- | --- |
| `portal/` | 公司门户和共用项目工作台的源文件。 |
| `projects/<app>/preview/` | 该 App 可运行的设计文件。 |
| `scripts/build.mjs` | 删除并重新生成 `dist/`，把清单写入每个项目工作台，并检查页面引用。 |
| `scripts/projects.mjs`、`scripts/create-project.mjs` | 项目发现、字段校验、目录锁和本地脚手架。 |
| `scripts/integrations/opendesign/` | 可选的 CLI 发现、目录绑定、导出和同步后发布。 |
| `components/html-canvas/` | 在浏览器里绘制同源 HTML 的组件。门户是它的一个宿主。组件不了解清单或登录。 |
| `worker/` | 密码会话、速率限制和签名的设计稿链接。`worker/entry.js` 载入生成的分享清单并调用 `worker/index.js`。 |
| `wrangler.jsonc` | Worker 名称、资源绑定和登录速率限制绑定。这里不保存自定义域名。 |

`assets.run_worker_first` 为 `true`，所以部署后的请求先进入 Worker，再访问静态资源。`npm run dev:static` 不运行这个 Worker。

构建把 html-canvas 的运行时模块和 `styles.css` 复制到 `dist/html-canvas/`。它不复制 `components/html-canvas/examples/` 或 `components/html-canvas/benchmark/`。

构建会读取 `project.json` 中的项目信息。该文件、`DESIGN.md`、`AGENTS.md`、`README.md`、`references/`、`shared/`、`.od/`、环境文件和密钥都不会复制到 `dist/`。

### 规划架构

门户框架向 Vue 3、Vite 和 TypeScript 演进、可视化编辑和更完整的资产管理均为开发方向。当前门户使用 HTML、CSS 和 JavaScript 模块，在构建时发现文件，无需 Vue 工具链或资产数据库。

## 4. 仓库结构

以下列出完成教程后的主要路径。日常设计只编辑 `projects/` 下的目标项目。门户、画布引擎、脚本、Worker、模板和测试属于框架维护范围。

```text
.
├── README.md
├── README.zh-CN.md
├── docs.md
├── docs.zh-CN.md
├── AGENTS.md
├── package.json
├── wrangler.jsonc
├── homePage.png
├── portal.png
├── worker/
│   ├── entry.js
│   ├── index.js
│   ├── session.js
│   └── share.js
├── components/html-canvas/
│   ├── tests/
│   └── benchmark/
├── portal/
├── shared/
├── _template/
├── projects/
│   ├── demo/
│   └── my-app/
│       ├── project.json
│       ├── AGENTS.md
│       ├── DESIGN.md
│       ├── README.md
│       ├── prd/
│       ├── references/
│       └── preview/
│           ├── index.html
│           ├── screens/home.html
│           ├── assets/components/v/1/
│           ├── components/v/1/
│           ├── prototypes/
│           └── marketing/
├── scripts/
│   ├── create-project.mjs
│   ├── build.mjs
│   ├── dev.mjs
│   ├── tests/
│   └── integrations/opendesign/
└── dist/
```

`_template/` 是新 App 的脚手架，不是产品 App。`dist/` 是构建输出，已被 Git 忽略。

| 路径 | 职责 |
| --- | --- |
| `portal/` | 门户首页和共用工作台的源文件。 |
| `shared/` | 公司级规范、组件、模板和素材。不会发布。 |
| `_template/` | 由 `create-project` 复制。 |
| `projects/<app>/preview/` | 该 App 可部署的预览。 |
| `projects/<app>/references/` | 原始参考。不参与构建。 |
| `projects/<app>/prd/` | 构建时复制到 `dist/` 的 PRD 文档与资源。 |
| `dist/` | 生成的站点。门户在根路径，每个 App 在 `/<slug>/`。 |

一个 App 是 `projects/` 的直接子目录，并且包含 `preview/index.html`。隐藏目录和 [项目管理](#5-项目管理) 中的保留名称会被跳过。

`shared/README.md`、`_template/README.md` 和 `components/html-canvas/README.md` 是这些目录自己的说明。

| 源文件 | 内容 |
| --- | --- |
| `portal/index.html`、`portal/i18n.js` | 项目搜索与门户共用的中英文导航文案。 |
| `portal/viewer.html`、`portal/viewer.js`、`portal/styles.css` | 共用的项目工作台。 |
| `portal/screen-prompt.js`、`portal/screen-label.js`、`portal/component-frame.js` | 设计稿提示词、标签和组件尺寸测量。 |
| `portal/favicon.ico`、`portal/assets/` | 图标、标志和 web manifest。 |
| `scripts/*.mjs` | 本地项目、清单、PRD、预览、构建和部署脚本。 |
| `scripts/integrations/opendesign/` | `cli.mjs`、`bind.mjs`、`binding.mjs`、`sync.mjs`、`publish.mjs`，以及历史诊断脚本 `check-local-binding.mjs`。 |
| `scripts/tests/` | [命令](#10-命令) 中列出的 Node 测试。 |
| `shared/design-systems/`、`shared/components/`、`shared/templates/`、`shared/assets/` | 公司级素材。资源子目录是 `icons/`、`illustrations/`、`images/`、`fonts/`、`animations/` 和 `sounds/`。不会部署。 |
| `components/html-canvas/` | 构建只把 `index.js`、`renderer.js`、`viewport-content.js`、`virtualizer.js`、`cache-manager.js`、`resolution-manager.js`、`html-canvas.js` 和 `styles.css` 复制到 `dist/html-canvas/`。 |

## 5. 项目管理

### 名称规则

`scripts/projects.mjs` 接受匹配 `^[a-z][a-z0-9]*(-[a-z0-9]+)*$` 的 slug。

保留 slug：`shared`、`portal`、`scripts`、`_template`、`dist`、`node_modules`。

同时拒绝与门户资源目录冲突的名字：`assets`、`html-canvas`。

示例 slug：`my-app`。这只是名称示例，不是本仓库自带的 App。

### `project.json`

新项目使用三个字段，例如 `{"slug":"my-app","name":"My App","desc":""}`。

| 字段 | 规则 |
| --- | --- |
| `slug` | 必须与目录名一致。预览地址是 `/<slug>/`。 |
| `name` | 门户卡片标题。为空时使用 slug。工作台文档标题仍来自 `preview/index.html` 的 `<title>`。 |
| `desc` | 保存在项目记录里。门户卡片不显示 `desc`。 |

已有项目无需迁移。缺少 `project.json` 时，构建用目录名作为项目名。`desc` 为空时依次使用旧字段 `description` 和页面简介。Core 忽略并保留额外字段，包括历史集成 ID。

### 创建本地项目

```bash
npm run create-project -- my-app
```

命令校验 slug 并取得项目锁。新建时，先把 `_template/` 复制到 `projects/.opendesignportal-create-*/`，替换 Markdown、HTML 和 JSON 中的 `{{APP_SLUG}}` 与 `{{APP_TITLE}}`，再改名为 `projects/<app-name>/`。可以直接在这个目录里编辑文件。有效的已有目录只做校验，保持原样。出错时命令停止，不删除已有 App。

### 锁和临时目录

| 路径 | 含义 |
| --- | --- |
| `.opendesignportal-<slug>.lock/` | 创建、绑定和同步使用的目录锁。进程已死时留下的空锁可以删除，然后重试。 |
| `projects/.opendesignportal-create-*/` | 脚手架临时目录。创建结束后删除。已被 Git 忽略。 |
| `projects/<app>/preview/.opendesignportal-sync-*/` | 可选适配器的同步暂存目录。成功替换或暂存失败后删除。已被 Git 忽略。 |
| `projects/<app>/preview/.opendesignportal-previous/` | 替换期间上一份 `preview/synced/`。成功后删除。已被 Git 忽略。 |
| `projects/<app>/.opendesignportal-binding.json` | `project.json` 尚未就位时暂存的项目 ID。已被 Git 忽略。导入结果还没确认时不要删除。 |

暂存和最终改名在同一个文件系统上。某一个 App 失败时，不会替换该 App 上一份 `preview/synced/`。多 App 同步会先暂存全部选中的 App，再改名。后面的改名失败时，这次已经改名的目录会回滚到上一份同步结果。

## 6. OpenDesign 集成

适配器默认关闭。直接编辑 HTML 的项目可跳到[设计资产](#7-设计资产)。只有需要用 OpenDesign 导入或导出时，才需安装该工具并启动本机 daemon。在 OpenDesign 中只打开目标 App 目录，例如 `projects/my-app/`。它会读取该 App 的 `DESIGN.md`。不要绑定整个仓库。

从仓库根目录直接用 Node.js 运行可选集成脚本。门户的 `package.json` 不再提供这些命令或 `sync` 别名。

```bash
node scripts/integrations/opendesign/cli.mjs
node scripts/integrations/opendesign/bind.mjs my-app
node scripts/integrations/opendesign/sync.mjs my-app
npm run build
```

绑定前先确保 App 已存在。适配器在 `project.json` 中验证或写入 `openDesignProjectId`，保留其他字段。不要编造 ID、写入对话 ID 或 daemon 路径。导入成功但保存 ID 时中断，应保留 `.opendesignportal-binding.json`，核实上次结果后重试绑定命令。

`import-folder` 每次都会新建 OpenDesign 项目。调用之前，脚本在 `metadata.baseDir`、`metadata.userWorkingDir`、`metadata.linkedDirs` 和 `resolvedDir` 中查找当前目录。唯一匹配则复用。匹配到多个 ID 时停止，并要求在 `project.json` 中写明 `openDesignProjectId`。

项目 ID 属于注册它的那个 OpenDesign 实例。之后的命令会核对这个 ID 是否仍指向该目录。

要提交的 OpenDesign 项目文件：`.od/`、`.od-manifest.json`、`.od-frames/` 和 `*.artifact.json`。不要手改这些文件。不要提交 daemon 的数据库、缓存或运行配置。

### CLI 发现

```bash
node scripts/integrations/opendesign/cli.mjs
```

它打印选中的入口路径，以及从最近一层、名称是 `open-design`、`open-design-packaged-app` 或 `@open-design/daemon` 的包中读到的版本。它不注册项目。

查找顺序：

1. 已设置的 `OPEN_DESIGN_CLI` 或 `OD_BIN`。值无效会立即失败。
2. `PATH` 中的 `od`，并跳过 macOS 的 `/usr/bin/od` 和 `/bin/od`。
3. 在 macOS 上，读取 `~/Library/Application Support/Open Design/launcher/channels/stable/namespaces/release-stable` 下的 `runtime.json`，再使用该版本的 `daemon-cli.mjs`。
4. `/Applications/Open Design.app/.../daemon-cli.mjs`，然后是用户 `Applications` 目录中的同一路径。

选中的程序必须在 `--help` 中列出这些能力：

```text
od project list --json
od project info PROJECT_ID --json
od project import-folder PATH --name NAME --json
od files list PROJECT_ID --json
od files read PROJECT_ID FILE_PATH
od export FILE_PATH --project PROJECT_ID --format html --out OUTPUT_PATH
```

本仓库引用的源码位置：[open-design daemon CLI](https://github.com/nexu-io/open-design/blob/main/apps/daemon/src/cli.ts)。

旧版根 README 曾把某一台机器的活动启动器记为 0.27.3，并在示例路径里写了这个版本。脚本不固定版本。以它打印出来的版本为准。

### Daemon 连接

适配器通过官方 CLI 绑定和导出，无需 AI 模型或 MCP 服务。以下环境变量仅作用于该适配器。

| 变量 | 作用 |
| --- | --- |
| `OD_DAEMON_URL` | 已经设置时原样传给 CLI。 |
| `OD_SIDECAR_CLIENT_ENDPOINT` | 已经设置时原样传给 CLI。 |
| 两者都未设置 | 脚本向桌面 sidecar socket 查询当前本地 HTTP 地址，并把该地址和 socket 传给 CLI。桌面 daemon 使用动态端口。 |

sidecar 没有返回地址时，本仓库不设置 `OD_DAEMON_URL`。CLI 随后使用它自己的默认地址。旧 README 把这个默认值写成 `http://127.0.0.1:7456`。本仓库没有把该地址写死。

目录导入令牌由 CLI 通过 sidecar 申请。令牌缺失、连接被拒绝和短超时最多重试三次。请求发出后连接中断则不重试，并保留绑定文件，避免再次调用 `import-folder`。

CLI 的大量标准输出会写到系统临时目录中的文件（`opendesignportal-cli-*` 或 `opendesignportal-export-*`），因为管道可能截断它。导出时的状态文本不会写进 HTML 文件。

### 可选的 OpenDesign 同步

```bash
node scripts/integrations/opendesign/sync.mjs my-app
node scripts/integrations/opendesign/sync.mjs --all
```

不传参数或传入 `--all` 时，只处理已有 ID 或存在待恢复绑定的 App，跳过普通本地项目。新接入的项目先运行 `node scripts/integrations/opendesign/bind.mjs my-app` 完成注册。

| 同步 | 行为 |
| --- | --- |
| 前置条件 | App 有 `preview/index.html`，官方 CLI 能连接对应实例。 |
| 读取 | OpenDesign 文件列表和文件字节，以及 App 内的本地文件。 |
| 写入 | 暂存检查通过后的 `projects/<app>/preview/synced/`，以及 `preview/synced/.opendesignportal-sync.json`。绑定时可能更新 `project.json`。 |
| 不会 | 修改 `preview/` 里的原始设计 HTML，读取或覆盖 `prd/`，或部署。 |
| 失败 | 保留上一份 `preview/synced/`。暂存目录被删除。命令打印 `错误：` 并以非零状态退出。 |
| 检查 | 日志行 `已同步 <slug>：原地使用 N，复制 N，导出 N`。然后运行 `npm run build` 或 `npm run dev:static`，在浏览器中打开该 App。 |

规则：

- 已经在 `preview/` 中、并且静态依赖也能在该 App 内解析的 HTML，直接使用原件，不导出。
- App 其他位置的独立 HTML 连同依赖，按相同相对路径复制到 `preview/synced/`。例如 `screens/home.html` 变成 `preview/synced/screens/home.html`。
- 其余页面使用 `od export`。本地缺失的相对资源通过 `files read` 写入暂存目录。可以静态解析的 HTML、CSS 和脚本引用会被检查。用 JavaScript 拼资源地址的页面，应和素材一起放在 `preview/` 的对应层级，并在浏览器里验证。
- `preview/synced/` 必须是生成的。如果没有清单，或者文件摘要与 `.opendesignportal-sync.json` 不一致，同步会停止，并要求先把这些文件移出。它不会悄悄搬走手写文件。
- 工作台 `preview/index.html`、`references/`、`project.json`、`DESIGN.md`、`AGENTS.md`、`README.md`、`.od/` 这类点目录，以及 `*.artifact.json`，都不在同步设计列表中。
- 提交 `preview/synced/` 时一并提交 `.opendesignportal-sync.json`。
- 同步不覆盖原始设计文件。

导出页面如果链回工作台，会被写成一个指向项目工作台的短 HTML 跳转。工作台文件本身不会被当作设计页复制。

如果同步页同时有一条公开路径，构建会在原来的公开地址放一个小跳转，指向 `synced/…`。这样旧链接仍然可用，又不会在原路径发布依赖 daemon 的字节。

历史诊断脚本 `check-local-binding.mjs` 仍针对 `projects/walk-earn/`，不参与普通项目测试。报告默认写入临时目录，也可以通过 `CANVAS_ACCEPTANCE_DIR` 指定输出目录。

## 7. 设计资产

### 文件放在哪里

| 种类 | App 内路径 |
| --- | --- |
| 界面 | `preview/screens/` |
| 组件预览 | `preview/components/` |
| 原生组件源码和设计变量 | `preview/assets/components/v/<版本>/` |
| 原型 | `preview/prototypes/` |
| 商店和广告 | `preview/marketing/app-store/`、`google-play/`、`ads/` |
| 页面素材 | `preview/assets/` |
| 原始参考 | `references/` |
| PRD | App 根目录的 `prd/` |

预览 HTML 使用该 App `preview/` 内的相对路径。不要引用 `shared/`、`references/` 或其他 App。要使用公共素材时，先把选定文件复制到 `preview/assets/`。

`shared/` 不会部署。没有明确要求时不要修改它。`_template/` 只作为脚手架。不要在里面填写真实产品的设计决策。

### 原生设计组件

**一次定义，多页复用。** 新项目从 `_template/` 获得独立的版本 `1`。完成安装后可以通过本地 HTTP 离线使用。组件使用 HTML、CSS、ES Modules、Light DOM 自定义元素和浏览器事件，无需框架、组件编译器、CDN、账号或集成。

```text
preview/
  assets/components/v/1/
    index.js               注册自定义元素
    styles.css             引入本版本的变量和组件样式
    tokens.css             项目设计变量
    icon/                  index.js、styles.css、README.md、paths.js
    button/                index.js、styles.css、README.md
    dialog/                index.js、styles.css、README.md
    tabbar/                index.js、styles.css、README.md
  components/v/1/          icon.html、button.html、dialog.html、tabbar.html、
                           preview.css、preview.js
  screens/
  prototypes/
```

**组件版本。** 每张 Screen 显式引用同一版本的样式和模块。`preview/screens/home.html` 和 `preview/prototypes/index.html` 可以直接使用这段代码。目录更深时相应增加 `../`。

```html
<link rel="stylesheet" href="../assets/components/v/1/styles.css">
<script type="module" src="../assets/components/v/1/index.js"></script>
<odp-button variant="secondary" icon="plus">Add</odp-button>
<odp-icon name="settings" size="20" aria-label="Settings"></odp-icon>
```

每个独立预览文档有自己的 Custom Elements 注册表。同一实现重复加载不会重复注册。已有同名元素使用其他实现时，新入口在注册前报错。构建会为 Copy Prompt 记录直接引用的版本入口，并核对能静态识别的 `index.js`、`styles.css`、`tokens.css` 与版本化示例路径是否一致。动态拼接的路径需在浏览器中核对。使用固定目录，不使用 `latest`。Git 记录修改历史，工作台不会自动升级版本。

重复运行 `create-project` 保留已有项目。旧项目接入时，先查找同职责的现有组件。只在相应目录缺失时从模板复制配套的两个版本目录。已有实现需要人工核对兼容性，设计变量遵守本项目已确认的设计决策。运行时不得引用模板、`shared/` 或其他项目。

**设计变量。** 每个版本的 `tokens.css` 使用 CSS 自定义属性管理颜色、字体、间距、圆角、边框、阴影、尺寸、焦点和其他交互状态。模板提供可替换的默认值。Demo 使用自己的 Daylist `--primary`、`--font` 等变量。公共值在该版本统一维护。单个实例可在宿主元素上写 `style="--odp-button-height: 52px"` 等文档列出的覆盖项。页面布局继续由项目样式表负责。

| 元素 | 用法 | 模板契约 |
| --- | --- | --- |
| `odp-icon` | 设置 `name`、`size`、`color` 和 `stroke-width`。带名称的图标具有图像语义，默认作为装饰。未知名称显示问号。 | [Icon](./_template/preview/assets/components/v/1/icon/README.md) |
| `odp-button` | 选择变体和 `sm`、`md`、`lg` 尺寸。内部 `type="button"` 只触发一次原生点击。纯图标按钮须提供名称。`loading` 和 `disabled` 阻止触发。 | [Button](./_template/preview/assets/components/v/1/button/README.md) |
| `odp-dialog` | 组合标题、正文和页脚。调用 `open()`、`close(value)`，监听 `odp-open`、`odp-close`。可选 `backdrop-close`。 | [Dialog](./_template/preview/assets/components/v/1/dialog/README.md) |
| `odp-tabbar` | 为每个 `odp-tabbar-item` 指定值。通过 `active` 设置选中项。页面监听 `odp-change` 并决定如何切换内容。 | [TabBar](./_template/preview/assets/components/v/1/tabbar/README.md) |

**预览与扩展。** 运行 `npm run dev:static`，打开 `/<app>/#components`。修改后运行 `npm run build` 并刷新。版本分组展示真实交互、变体、状态、API、用法和项目相对源码路径。工作台从同源 iframe 读取文本。`preview.js` 将 `template#usage` 的内容克隆到当前预览文档，页面上的用法示例直接运行项目实现。工作台自身不注册项目组件。

1. 确认组件版本，查看本项目组件 README、变体、变量与其他引用页面。先复用，再用 HTML 属性、JS 属性、内容组合和 CSS 自定义属性调整。
2. 兼容扩展时修改项目自己的实现和限定作用域的样式。同步更新组件 README 和预览，回归所有引用页面。破坏性修改先记录影响，保留稳定实现。
3. 没有同职责组件且需要跨页复用时，在对应版本下创建 `<name>/index.js`、`styles.css` 和 `README.md`。在版本入口引入并注册类，在版本样式表导入样式。元素名称使用项目命名空间，选择器限定在组件内。
4. 在 `preview/components/v/<版本>/<name>.html` 中按现有示例加载同一入口。提供标题、`description`、`odp-variants`、`odp-states` 和 `odp-api` 元数据、`template#usage` 以及带 `data-component-root` 的测量根节点。`preview.js` 和 `preview.css` 只供示例使用。其他组件预览保留原有卡片。

**构建和交付。** 构建沿用项目相对路径，运行文件进入 `dist/<app>/assets/components/v/1/`，示例进入 `dist/<app>/components/v/1/`。本地交付页面时附带相对依赖，必要时另外提供源码目录的 README。Worker 沿用可分享页面的公开依赖清单，递归识别静态模块和 CSS 引用，包括 `icon/paths.js` 中的本地 SVG。不会公开整个版本目录。示例 HTML 和仅供预览的辅助文件仍需会话。组件 README 不进入构建。静态开发服务本身不鉴权。

### 页面清单

构建扫描 `preview/`、`preview/synced/` 和该 App 的 `prd/`。它只在 `dist/` 里用 `portal/viewer.html` 覆盖每个 App 的 `preview/index.html`。源文件 `preview/index.html` 仍然是工作台配置。所有 App 共用这一套 Viewer。

打开项目后进入 Screens。

| 路径 | 清单分组 | 工作台分类 |
| --- | --- | --- |
| App 根目录的 `prd/` | prd | PRD |
| `screens/` | screens | Screens |
| `prototypes/` | prototypes | Prototypes |
| `components/` | components | Components |
| `marketing/app-store/` | app-store | App Store |
| `marketing/google-play/` | google-play | Google Play |
| `marketing/ads/` | ads | Ads |
| 其他 HTML | screens | Screens |

App Store 和 Google Play 各自使用独立画布，按目录或配置分组展示 HTML 画板。复制的商店链接需要登录访问。广告保留文件列表。

App Store 也按原始尺寸展示 `preview/marketing/app-store/<语言代码>/` 下的编号 PNG。每种语言独立分组，按数字升序排列。同一排从左到右依次为 `1.png`、`1-a.png`、`1-b.png` 等，下一编号另起一排。变体后缀支持单个字母 a–z。同名 SVG 供编辑使用，不单独展示。


可列入的扩展名：HTML、SVG、常见位图、MP4、WebM 和 PDF。分类目录之外只列入 HTML。`.gitkeep` 不会部署。`preview/index.html` 不会进入画布。

门户卡片：

- 标题：`project.json` 的 `name`，否则是 slug。
- 副标题：slug。
- 卡片不显示 `desc`。首页搜索仍匹配 `name`、`slug` 和 `desc`。占位文案是 `搜索名称、slug 或简介`。
- 预览地址使用 slug。
- 图标：`preview/assets/` 中第一个存在的 `icon.svg`、`icon.png`、`icon.webp`、`icon.jpg`、`icon.jpeg`、`app-icon.svg` 或 `app-icon.png`。没有图标时，卡片显示名称的字母标记。
- 末尾控件文案是 `打开预览`，使用强调色 `#2563EB`，后面有一个图标。

### 页面、分组、注释和链接

App 根目录的 `screens.config.js` 可以默认导出 Screens 数组。该数组替换 `preview/index.html` 里内联的 `screens` 列表。其他页面设置仍来自 JSON 脚本 `#opendesignportal-pages`。

| 键 | 作用 |
| --- | --- |
| `file` | 相对 `preview/` 的路径，例如 `screens/today.html`。 |
| `label` | 工作台标签。 |
| `group` 或 `section` | 页面组。优先于 `<meta name="opendesignportal-group">`。 |
| `order` | 排序。组的顺序取决于该组在排好序的列表里第一次出现的位置。 |
| `device` | `mobile`（390×844）、`tablet`（768×1024）或 `desktop`（1440×900）。 |
| `annotations` | `{ x, y, text }`。`x` 和 `y` 是 0 到 100 的百分比。 |
| `description` | 显示在该页面下方的说明。空白会折叠，文本保留 240 个字符。空字符串不改变布局。 |
| `width` 和 `height` | 组件上两项都写才锁定预览尺寸。清单的尺寸辅助函数会拒绝小于 200 或大于 4000 的屏幕尺寸。组件尺寸可以短于一屏。 |
| `prototype` | 原型入口的字符串路径。 |

省略 `group` 时，`screens/` 下的一级目录成为组。`home.html`、`home_v2.html`、`home_v10.html` 这类平铺文件归入 `home` 组。其他独立文件各自成组。组内先按配置顺序，然后是未指定顺序的文件，再按文件名中的版本号排列。

省略 `device` 时，`scripts/catalog.mjs` 读取路径。路径中的词 `desktop` 或 `wide` 选择 desktop。词 `tablet` 或 `ipad` 选择 tablet。其余路径是 mobile。

省略 `label` 时，清单依次使用页面的 `opendesignportal-label` 元数据、与文件名不同的文档 `<title>`，否则使用文件名的可读形式。连字符和下划线变成空格。全小写或全大写的词会把首字母大写，大小写混合的词保持原样。同一列表里重复的标签会在括号中附上文件路径。

`<meta name="opendesignportal-default" content="screens/today.html">` 记录默认文件。工作台仍打开清单顺序中的第一组，而不是只打开这个默认文件。默认页缺失，或配置指向不存在的文件，构建给出警告，但不会失败。

`<meta name="opendesignportal-prototype">` 可以指定原型入口。页面配置里的 `prototype` 字段优先。文件不存在时，Prototypes 这一栏为空。单独的 `prototypes/purchase.html` 不会变成入口。存在 `prototypes/index.html` 时，它是默认入口。

Hash 路由：

| URL | 打开 |
| --- | --- |
| `/<app>/#screens` | 第一个页面组 |
| `/<app>/?group=home#screens` | `home` 对比组 |
| `/<app>/#screens/screens/home_v2.html` | 包含该文件的组，并选中该文件 |
| `/<app>/#prd` | 最新 PRD 版本 |
| `/<app>/?version=v1.0#prd` | 该 PRD 版本 |
| `/<app>/#prd/prd/index.html` | Legacy 中的一份 HTML |
| `/<app>/#prd/prd/v1.0/index.html` | 该版本中的一份 HTML |
| `/<app>/#preview` | 与 `#screens` 相同 |

组链接可以刷新，也可以通过浏览器历史恢复。

工作台中的 Screens：

- 左侧 Page Groups 列出每组及页面数，可以折叠。
- 打开时选择清单顺序中的第一个有效组。
- 只有当前组的 Screen HTML 会作为 Artboard 交给 `components/html-canvas/`。
- 切换组时销毁上一组的画布。
- 单页组以 100% 水平居中。多页组按宽度适配并回到顶部。
- 全屏 Loading 统计首屏可见页面，画布发出 `ready` 后收起。
- Screens 使用 `render-mode="cached"`。自动布局每行 4 个画板。
- 滚轮、触控板和原生滚动条可以浏览后续行。Ctrl 或 Command 加滚轮缩放。工具栏有 Fit All、重置视图和打开原页面。
- 点击画板标题的 AI 按钮打开提示词。**Copy Prompt** 包含项目、页面文件、任务、编辑约束和验证步骤。静态预览或签名失败时，仍可复制带仓库路径的提示词，不附加分享地址。
- 已登录且签名成功时，提示词会附上该页面的 24 小时链接。**Copy URL** 需要签名链接。工具栏使用当前选中的页面，弹窗使用对应的画板。
- 浏览器没有 HTML-in-Canvas API 时，工作台按清单中的设备尺寸排列 iframe。按钮仍在卡片标题上。
- Screen 的 `description` 画在该页面下方，12px，最多两行。页面缩放时说明保持 CSS 尺寸。没有说明的页面保持原来的间距。浏览器没有 HTML-in-Canvas 时，iframe 列表在每个页面下方显示同一段说明。
- 画布组件接收 Artboard 和可选的操作按钮。它不读取清单。

Components：

- 每个 HTML 文件一张白色卡片。标题栏显示名称、像素尺寸和「在新窗口打开」。
- 页面配置里同时写了 `width` 和 `height` 时，iframe 使用这组尺寸。否则宽度是 390，高度在加载后测量组件根元素，内容变化时更新。
- 卡片在 iframe 上下各留 16px。留白在卡片上，不在组件文档里。
- 组件目录中的图片、视频和 PDF 仍排在卡片下面的文件列表里。

广告使用文件列表，商店分类使用上文的分组预览。

### 不要手改的文件

| 路径 | 原因 |
| --- | --- |
| `dist/` | 会被删除并重新构建。 |
| `worker/.generated/` | 构建写入的分享清单。 |
| `preview/synced/**` | 由同步拥有。手改会导致下一次同步失败，直到这些文件被移出。 |
| `.od/`、`.od-manifest.json`、`.od-frames/`、`*.artifact.json` | 由 OpenDesign 写入。 |
| 生成工作台里的门户链接 | 构建会重写 `dist/<app>/index.html`。 |

## 8. PRD 管理

PRD 文件位于 `projects/<app>/prd/`。同步不读取、不覆盖它们。构建把它们复制到 `dist/<app>/prd/`，并列入工作台。

| 规则 | 行为 |
| --- | --- |
| 版本目录 | `prd/v1.0/`、`prd/v1.1/` 等。每个目录是该版本的完整副本：文档、附件和静态资源。不要覆盖已确认的历史版本。 |
| 首个版本 | `v1.0`。 |
| 需求变更 | 把上一版本复制到新目录，保留完整需求，并更新 `version.json`。 |
| 非需求修改 | 错别字和排版不必新建版本。不要因为每一次 Agent 修改自动增加版本号。 |
| `version.json` | 可选。字段是 `version`、`date` 和 `changelog`。没有该文件时，版本号用目录名，日期和变更说明留空。不要编造。 |
| 排序 | 较新的版本号在前。`v1.10` 排在 `v1.9` 之前。 |
| Legacy | 没有放进版本目录的文件保持原位，并作为 Legacy 展示。没有要求时不要删除、覆盖或迁移。 |
| 工作台 | PRD 是 Screens 之前的一栏。打开项目后仍进入 Screens。工具栏可以选择版本。最新版本标为 Latest。只有一个版本时也显示版本号。 |
| HTML | 在 iframe 中按文档自己的版式阅读，不限制成手机尺寸。优先打开该版本的 `index.html`，否则打开第一份 HTML。有多份 HTML 时可以切换。Legacy 优先打开 `prd/index.html`。 |
| 其他文档 | Markdown、PDF、Word、Excel、TXT 及同类文件是下载列表：原始文件名、类型、图标、大小和下载按钮。不在页面里预览。 |
| 依赖 | HTML PRD 使用的 CSS、JavaScript、图片和字体会随页面复制，但不列入文档列表。`version.json` 只作为版本信息。 |
| 认证 | PRD 与站点其他私有内容使用同一套密码。设计稿分享令牌不能打开它们。 |

`version.json` 不是列出的文档。非 HTML 的 PRD 下载会设置 content disposition。

## 9. HTML Canvas

实现说明、公开 API 和复现步骤在 [components/html-canvas/README.md](components/html-canvas/README.md)。本节记录门户如何使用它，以及会影响设计文件的限制。

渲染使用浏览器原生 HTML-in-Canvas。不使用 html2canvas，也不使用其他 Canvas 框架。

| 模式 | 行为 |
| --- | --- |
| `cached` | Screens 的默认模式。同源页面被快照成位图，然后释放 iframe。平移和缩放复用位图。预算还有余量时可以准备邻近行。 |
| `live` | 保持可见 HTML 继续运行。离开视口会结束该 iframe。无法捕获静态位图时使用。 |
| `unsupported` | 组件发出 `unsupported`，自己不会排成 iframe 画廊。门户宿主随后按设备尺寸显示 iframe。 |

缓存捕获会等待字体和文档，请求一次原生绘制，并保存 `ImageBitmap`。设计页里的持续动画会停在第一次完成的快照上，因为 iframe 已被释放。需要在 cached 模式里评审的页面，不要依赖定时器或无限 CSS 动画。

Artboard 的 `src` 必须是同源相对地址。绝对 URL、协议相对 URL、以 `/` 开头的路径、`..` 和查询串都会被拒绝。

除非宿主改掉配置，自动布局的间距是 64px，每行 4 个。名称栏高 28px，名称和页面之间是 6px。

### 兼容性和限制

- **实验性能力。** 工作台运行时检测 `requestPaint` 和 `drawElementImage`。缺少支持时，门户改用内嵌页面。下方浏览器记录来自历史测试，不代表兼容性承诺。
- 画布同时写 `layoutsubtree` 和 `content="drawable"`。每个被绘制的元素是 canvas 的直接子节点，并带 `drawable`。Chrome 157 使用后面这一组。更早的 Chromium 只认识 `layoutsubtree` 和直接子节点。组件使用 Light DOM，因为 shadow root 不在那棵子树上。
- 绘制发生在 `paint` 事件里。平移、缩放、尺寸变化和 iframe 加载各调用一次 `requestPaint()`。`paint` 回调里不会再调用 `requestPaint()`。
- 平移和缩放写在 Canvas 变换上。iframe 保持清单里的 CSS 视口，媒体查询按这个尺寸计算。目标宽高和缩放变换不会叠在一起。
- 高分屏优先用 `ResizeObserver` 的 `device-pixel-content-box`。不支持时用内容框乘 `devicePixelRatio`。`paint` 里先重置上下文，再用 `setTransform(zoom, 0, 0, zoom, pan * dpr)`，并在 `world * dpr` 处绘制。组件说明里的像素核对覆盖了 Chrome 158.0.8127.108 上的 DPR 1 和 DPR 2。更早的根 README 曾写本环境没有用 Chrome 核对设备像素比。以后来的组件说明为准，它记录了 DPR 1 和 2 的核对。
- Chrome 155 起，2D `drawElementImage()` 返回 `undefined`，命中测试由浏览器同步完成。更早的实现可能返回 `DOMMatrix`。只有这时才写入元素的 `transform`。
- 在 Chrome 158.0.8127.108 上，把 `ElementImage` 直接传给 `drawImage()` 或 `createImageBitmap()` 会抛出 `TypeError`。交给另一张 OffscreenCanvas 的 `drawElementImage()` 会抛出 `InvalidStateError`。最终的 `ImageBitmap` 可以用 OffscreenCanvas 2D 的 `drawImage()` 绘制。
- 快照不包含跨域 iframe、跨域图片、`url()`、SVG `use`、系统颜色、已访问链接、拼写标记、待定自动填充和子像素抗锯齿。源元素自己的 CSS transform 不参与绘制。溢出按 border box 裁切。`display: none` 没有盒子，不能绘制。
- 元素在布局上叠在画布原点。看到的位置来自绘制变换。
- 滚轮事件进入 iframe 内部文档后，父页面看不到，页面自己会滚动。空白画布、页面名称和中键可以平移。
- 第一次绘制如果还没有快照，`drawElementImage()` 会抛错并被忽略。下一次重绘来自加载、尺寸变化或用户操作，不来自 `paint` 回调。
- iframe 是否成功，使用导航的 HTTP 状态。浏览器没有提供状态码时，组件才读取同源 URL。404 会画在对应画板上，并计入失败。
- 单个 HTML 请求有 20 秒时限。首屏绘制进度连续 21 秒没有变化时，组件发出 `error`，`detail.reason` 为 `"timeout"`。
- 自动排列不会为已经指定 `x` 和 `y` 的画板让位。

组件使用的缓存和分辨率默认值：

| 设置 | 默认值 |
| --- | --- |
| `cache-bytes` | 67108864 |
| `capture-concurrency` | 2 |
| `columns` | 4 |
| `overscan-rows` | 上下各 1 行 |
| `max-live-iframes` | 4 |
| `resolution-levels` | 0.25、0.5、1、2 |
| `max-resolution-scale` | 2 |
| `resolution-upgrade-delay` | 250 毫秒 |
| `adaptive-resolution` | true |

390×844 CSS 像素的设计稿在这四档分别得到 98×211、195×422、390×844 和 780×1688 的位图。iframe 始终使用 390×844 CSS 像素。

组件说明引用的官方资料：[Chrome 概念说明](https://developer.chrome.com/docs/web-platform/html-in-canvas/concepts)、[Chrome 2D 接口](https://developer.chrome.com/docs/web-platform/html-in-canvas/2d) 和 [WICG 提案](https://github.com/WICG/html-in-canvas)。

## 10. 命令

所有命令均在仓库根目录（`.`）运行。npm 命令的额外参数写在 `--` 后，Node 脚本直接追加参数。斜线分隔的参数选其一。破折号表示无需额外参数。下表的构建包括重建 `dist/` 和写入 `worker/.generated/share-files.json`。

各命令的脚本入口和执行顺序见 [package.json](package.json)。测试使用本地样例。浏览器测试需要安装 Chrome，或用 `CHROME_BIN` 指定兼容的可执行文件。

### 日常设计

| 命令 | 用途 | 执行目录 | 参数 | 输出 | 副作用 |
| --- | --- | --- | --- | --- | --- |
| `npm ci` | 安装锁定的依赖 | `.` | — | 安装摘要 | 替换 node_modules/ |
| `npm run create-project -- my-app` | 创建项目 | `.` | `my-app` | My App | 仅新建 projects/my-app/ |
| `npm run dev:static` | 本地预览 | `.` | `--port N / -p N` | 回环地址 | 构建并启动 HTTP 服务 |

### 构建、Worker 开发与部署

| 命令 | 用途 | 执行目录 | 参数 | 输出 | 副作用 |
| --- | --- | --- | --- | --- | --- |
| `npm run build` | 生成站点 | `.` | — | 项目与文件统计 | 重建 dist/ 和分享清单 |
| `npm run dev` | 本地验证登录 | `.` | `--port N` | Worker 地址 | 构建并写入本地 Wrangler 状态 |
| `npm run deploy` | 部署全部项目 | `.` | — | Wrangler 结果 | 构建并更新远端，需授权 |

### 测试与维护

| 命令 | 用途 | 执行目录 | 参数 | 输出 | 副作用 |
| --- | --- | --- | --- | --- | --- |
| `npm test` | 仓库测试 | `.` | — | Node 测试摘要 | 临时测试项目 |
| `npm run test:components` | 组件交互 | `.` | — | 浏览器断言 | 临时项目和服务 |
| `npm run test:canvas` | 依次运行四组测试 | `.` | — | 综合退出状态 | 包含下方四项副作用 |
| `npm run test:canvas:unit` | 渲染与缓存 | `.` | — | Node 测试摘要 | 不生成报告文件 |
| `npm run test:canvas:integration` | 集成与分组 | `.` | — | Node 测试摘要 | 本地测试 |
| `npm run test:canvas:e2e` | 浏览器画布 | `.` | — | 用例结果 | 写入 canvas-e2e.json |
| `npm run test:canvas:portal` | 工作台与本地 Worker | `.` | — | 用例结果 | 构建并写入 canvas-portal.json |
| `npm run test:canvas:virtualization` | 视口冒烟测试 | `.` | — | 浏览器指标 | 写入 virtualization-smoke.json |
| `npm run test:canvas:acceptance` | 设备验收 | `.` | `--headed` | devices.json 或 headed.json | 写入报告目录和截图 |

### 性能测量

| 命令 | 用途 | 执行目录 | 参数 | 输出 | 副作用 |
| --- | --- | --- | --- | --- | --- |
| `npm run benchmark:canvas` | 对比基线 | `.` | `--stress` | 测量结果 | 默认写入 canvas-benchmark.json |
| `npm run benchmark:canvas:stress` | 默认 200 个画板 | `.` | — | 测量结果 | 写入 canvas-benchmark-stress.json |
| `npm run benchmark:canvas:regression` | 回归测量 | `.` | `--job=pilot --counts=12 --repeats=1 --resume` | 运行数据 | 写入报告和校验值 |
| `npm run benchmark:canvas:report` | 汇总已有运行 | `.` | — | CSV、JSON、Markdown | 覆盖汇总文件 |

### 仅限可选集成

| 命令 | 用途 | 执行目录 | 参数 | 输出 | 副作用 |
| --- | --- | --- | --- | --- | --- |
| `node scripts/integrations/opendesign/cli.mjs` | 检查可选 CLI | `.` | — | 版本和路径 | 探测本机 CLI |
| `node scripts/integrations/opendesign/bind.mjs` | 注册目录 | `.` | `my-app` | 绑定状态 | 外部注册并写入本地元数据 |
| `node scripts/integrations/opendesign/sync.mjs` | 导出设计 | `.` | `my-app / --all` | 同步结果 | 成功后替换 synced/ |
| `node scripts/integrations/opendesign/publish.mjs` | 同步后部署 | `.` | `my-app / --all` | 部署状态 | 远端整站更新，需授权 |
| `node scripts/integrations/opendesign/check-local-binding.mjs` | 仅适用历史 walk-earn 项目 | `.` | — | opendesign.json | 临时导出和报告 |

建项命令中的示例标识直接替换即可。可选同步和发布脚本省略标识时会选择所有符合条件的项目，使用前先看第 6 节。历史诊断脚本所需项目不在本仓库中。

建议在临时副本运行会写报告的脚本，避免覆盖已有结果。验收与回归脚本默认写入 `components/html-canvas/benchmark/reports/phase01-03-full-regression/`。用 `CANVAS_ACCEPTANCE_DIR` 指定新目录。两个旧版 review 基准依赖 Git 对象 `2b43946`，先运行 `git cat-file -t 2b43946` 检查。本次克隆中缺少该对象。

### 副作用

| 命令 | 写入 | 失败 |
| --- | --- | --- |
| `create-project` | 仅在目录不存在时新建 `projects/<slug>/`。 | 见[项目管理](#5-项目管理)。退出码 1。 |
| `node scripts/integrations/opendesign/bind.mjs` | 外部目录注册和本地绑定字段。 | 重试前检查待确认的注册结果。 |
| `node scripts/integrations/opendesign/sync.mjs` | `preview/synced/`、绑定文件、锁和暂存目录。 | 保留上一份同步预览。退出码 1。 |
| `build` | 删除 `dist/` 后重建。写入 `worker/.generated/share-files.json`。 | 设计稿引用损坏时，打印 `错误：` 后以状态 1 退出。默认页、页面配置文件或原型缺失只产生警告，不会让构建失败。 |
| `dev` | 与 build 相同，然后启动本地 Wrangler 进程。 | Wrangler 打印绑定或配置错误。缺少 `PORTAL_PASSWORD` 或 `SESSION_SECRET` 时，Worker 返回配置错误页。 |
| `dev:static` | 与 build 相同，然后启动 Node 静态服务器。 | 8787 被占用且没有指定端口时，改听一个临时端口并打印该地址。指定的端口被占用则失败。 |
| `deploy` | 构建，然后远程执行 `wrangler deploy`。 | wrangler 非零状态会停止进程。不会把 `.dev.vars` 读成生产密钥。 |
| `node scripts/integrations/opendesign/publish.mjs` | 集成同步后部署整个门户。 | 任一步失败或无可同步项目时停止。 |

所有部署和发布命令都会改变远程 Worker。仅在用户明确要求时运行。

`npm run dev -- --port 8000` 会把 `--port 8000` 追加到 Wrangler 命令。`npm run dev:static -- --port 8000` 由 `scripts/dev.mjs` 处理。`PORT` 也可以设置这个静态端口。

## 11. 配置

### `wrangler.jsonc`

| 字段 | 本仓库中的值 |
| --- | --- |
| `name` | `opendesignportal` |
| `main` | `worker/entry.js` |
| `compatibility_date` | `2026-12-05` |
| `workers_dev` | `false` |
| `preview_urls` | `false` |
| `assets.directory` | `./dist` |
| `assets.binding` | `ASSETS` |
| `assets.html_handling` | `auto-trailing-slash` |
| `assets.not_found_handling` | `none` |
| `assets.run_worker_first` | `true` |
| `ratelimits[0]` | 名称 `LOGIN_LIMIT`，namespace `1001`，每 60 秒 10 次 |

自定义域名不写在这个文件里。`workers_dev: false` 和 `preview_urls: false` 表示这份配置不发布 workers.dev 主机名，也不发布 Preview URL。主机名在本文件之外，由实际部署时的账号设置附加。

速率限制是 Worker 里按 `CF-Connecting-IP` 计数的账号级计数器。它不是单个 isolate 里的内存。绑定缺失或调用抛错时失败关闭：登录被拒绝，已经有效的会话仍可使用。

### 密钥

Worker 读取：

| 名称 | 是否必需 | 用途 |
| --- | --- | --- |
| `PORTAL_PASSWORD` | 任何 Worker 请求都需要 | 唯一的共享密码。没有用户名、数据库或第三方登录。 |
| `SESSION_SECRET` | 需要 | 会话 Cookie 的 HMAC 密钥。使用随机值，例如 Base32 随机串。 |
| `SHARE_SECRET` | 签发或校验分享链接时需要 | 独立的随机密钥。轮换后，已有分享链接立即失效。 |

使用 Python 3（可选）生成 32 字节的 Base32 `SESSION_SECRET`（56 个字符，包含填充 `=`）：

```bash
python3 -c 'import os,base64; print(base64.b32encode(os.urandom(32)).decode())'
```

本地文件放在仓库根目录，已被 Git 忽略：

```bash
PORTAL_PASSWORD=
SESSION_SECRET=
SHARE_SECRET=
```

文件名是 `.dev.vars`。不要提交。`.env` 和 `.env.*` 也被 Git 忽略。

得到明确授权且核对过[目标 Worker](#14-部署)后，才可通过 Wrangler 交互写入生产密钥。不要把密钥写入命令参数或仓库。

```bash
npx wrangler secret put PORTAL_PASSWORD
npx wrangler secret put SESSION_SECRET
npx wrangler secret put SHARE_SECRET
```

修改 `PORTAL_PASSWORD` 或 `SESSION_SECRET` 会使已经发出的 Cookie 失效。不需要清理数据库。修改密钥本身不会重新部署代码。修改 `wrangler.jsonc` 里的速率限制块，要到下一次部署才生效。

### 可选的 OpenDesign 环境变量

`OPEN_DESIGN_CLI`、`OD_BIN`、`OD_DAEMON_URL` 和 `OD_SIDECAR_CLIENT_ENDPOINT` 是可选覆盖。见 [OpenDesign 集成](#6-opendesign-集成)。

### 页面配置

`projects/<app>/preview/index.html` 包含：

- 工作台文档标题用的 `<title>`。
- `<meta name="description">`。
- `<meta name="opendesignportal-default">`。
- `<meta name="opendesignportal-prototype">`。
- `<script id="opendesignportal-pages" type="application/json">`。

`projects/<app>/screens.config.js` 在默认导出数组时，覆盖 screens 数组。

单文件上的 `opendesignportal-label`、`opendesignportal-group`、`opendesignportal-device` 和 `opendesignportal-order` 会被读取，然后由 `#opendesignportal-pages` 覆盖。

## 12. 本地开发

验证本地登录时，在 `.dev.vars` 中填写第 11 节的三个值，选择空闲端口运行 `npm run dev -- --port 54431`。打开输出的网址，用 `PORTAL_PASSWORD` 登录，再用未登录的窗口检查签名链接。仅使用临时本地测试值。

本地有两套服务器。它们不能互相替代。

| | `npm run dev` | `npm run dev:static` |
| --- | --- | --- |
| 进程 | Wrangler 本地 Worker | `scripts/dev.mjs` |
| 认证 | 密码、会话 Cookie、分享链接 | 无 |
| 绑定地址 | `127.0.0.1`。脚本不传 `--port`。Wrangler 打印 URL。它常用的本地端口是 8787。 | `127.0.0.1:8787`；如果 8787 被占用且没有传 `--port`，则改用空闲端口 |
| 分享链接 | 按当前本机来源和端口签发 | 不可用 |
| Copy Prompt | 本地路径，签名成功时附加 24 小时链接 | 仅本地路径，弹窗禁用 Copy URL |
| 适用场景 | 检查登录和分享链接 | 查看静态预览文件 |

静态服务器对 `POST /__portal/share` 返回 `{"localOnly":true}`，让工作台提供本地文件交付。此响应不会签发令牌或授予任何 URL 的访问权限。

`scripts/dev.mjs` 用 `serve-static` 提供 `dist/`，扩展名是 `html` 和 `htm`，所以 `/<app>/screens/home` 和 `/<app>/screens/home.html` 都能打开。该中间件会把目录地址重定向到带结尾斜线的地址。部署后的 HTML 遵循 `wrangler.jsonc` 里的 `auto-trailing-slash`。

两个本地服务器都只在启动时构建一次，不监视源文件。修改 App 后，在另一个终端运行 `npm run build`，然后刷新浏览器。仅当需要更新外部导出结果时，才在构建前执行可选同步。

门户地址形式：

```text
/
/<app-name>/
/<app-name>/screens/home.html
```

预览页面使用相对路径。

CI 可以在没有 OpenDesign 的情况下基于仓库文件安装依赖、创建项目、测试、构建、运行本地 Worker 和部署。远程部署仍需授权和 Cloudflare 凭据。

## 13. 认证与分享

部署站点和本地 Worker 共用一个密码。

| 项目 | 值 |
| --- | --- |
| Cookie 名 | `opendesignportal_session` |
| 有效期 | 30 天 |
| 标志 | `HttpOnly`、`Secure`、`SameSite=Lax`、`Path=/` |
| 登录 | `POST /__portal/login` |
| 退出 | `POST /__portal/logout`。工作台按钮清除当前浏览器的 Cookie。 |
| 速率限制 | `LOGIN_LIMIT`，每个 `CF-Connecting-IP` 每 60 秒 10 次 |
| 签发分享 | 在 Worker 登录后 `POST /__portal/share`。`Origin` 必须是当前站点。 |
| 使用分享 | 在一张设计稿 URL 上用 `share` 查询参数做 `GET` 或 `HEAD` |
| 分享有效期 | 24 小时 |
| 缓存 | 私有页和分享页使用 `Cache-Control: private, no-store`。分享页同时设置 `Referrer-Policy: no-referrer`。 |

Cookie 的中间段是当前密码的 HMAC。修改密码或 `SESSION_SECRET` 会使旧 Cookie 失效。

已登录的工作台可以为构建清单中的一张设计稿签发链接。持有人，包括 Coding Agent，可以用 GET 或 HEAD 读取该设计稿。链接可以转发。到期前，它指向该地址当前发布的内容。

构建会收集可分享设计稿引用的同项目脚本、样式、图片、字体、媒体和动画数据，把这些资源放进公开清单，并加上 `/favicon.ico`、`/assets/app-icon-512.png` 和 `/assets/portal.webmanifest`。公开资源如果是 HTML，则不会被提供。PRD、门户外壳、组件 HTML 和原型 HTML 仍然需要会话。

`assets.run_worker_first` 让请求先经过 Worker。

构建还会写入：

- `dist/robots.txt`，内容是 `User-agent: *` 和 `Disallow: /`。
- `dist/_headers`，为 `/*` 设置 `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet`、`Referrer-Policy: same-origin` 和 `X-Content-Type-Options: nosniff`。

## 14. 部署

部署是可选的远程操作。没有明确要求时不要运行。

**发布前核对目标。** 仓库中的 Worker 标识已改为小写 `opendesignportal`。请先核对目标 Cloudflare 账号、线上 Worker 名称、自定义域名和密钥绑定。若名称不一致，部署可能指向另一个 Worker。不能据此认定已有部署、域名或密钥已经迁移。

| 命令 | 作用 |
| --- | --- |
| `npm run deploy` | `node scripts/build.mjs --deploy`。先构建，再用 `node_modules/.bin/wrangler` 执行 `wrangler deploy`。 |
| `node scripts/integrations/opendesign/publish.mjs my-app` | 通过适配器同步指定 App，然后构建并部署**整个门户**。 |
| `node scripts/integrations/opendesign/publish.mjs` 或 `node scripts/integrations/opendesign/publish.mjs --all` | 同步有 ID 或待恢复绑定的所有 App，随后构建并部署整站。没有可同步项目或任一步失败时停止。 |

运行 `npm run deploy` 时不追加参数。此命令部署当前工作树中的整个门户，不做外部同步。可选适配器的项目标识只限定同步范围。

部署命令不会上传 `.dev.vars`。生产密码必须已经是密钥，否则登录会返回配置错误页。

如果 Cloudflare Workers Builds 连接了本仓库，使用：

- 构建命令：`npm run build`
- 部署命令：`npx wrangler deploy`
- 根目录：仓库根目录

部署后的登录需要 `PORTAL_PASSWORD` 和 `SESSION_SECRET`。分享链接还需要 `SHARE_SECRET`。

`worker/.generated/share-files.json` 列出该次构建的设计稿 URL 和公开资源 URL。设计稿如果用脚本拼接资源名，可以用相对路径的 preload 把这些文件标出来，让引用扫描能够看到。

## 15. 测试与性能记录

**预览验证（2026-12-15）。** 在隔离副本中，`npm test`、`npm run test:canvas` 和 `npm run test:canvas:virtualization` 通过。`npm run test:components` 的对话框事件顺序断言首次失败，单独重跑通过。若再次遇到，请保留两次结果。本次未验证线上部署。

### Stage 05 · 2026-12-12

新项目与 Demo 各自维护 v1 原生组件。Demo 的八张页面已复用本项目的组件。`npm run test:components` 验证真实交互、重复挂载、版本冲突、独立文档和修改源码后的构建与重载。额外版本只在临时测试目录中存在。`npm run test:canvas` 还会在独立匿名浏览器上下文中打开签名页面。详见 [Stage 05 实施报告](stage-05-implementation-report.md)。

### Stage 04 · 2026-12-12

项目创建、默认构建和发布流程使用本地文件。外部绑定与导出由可选适配器负责。没有签名服务时，Copy Prompt 可通过仓库路径交付页面。[Stage 04 实施报告](stage-04-implementation-report.md)记录了依赖审计、兼容性说明、测试结果和未验证项。

运行 `npm test` 执行仓库测试，运行 `npm run build` 检查本地清单和资源引用。

### 浏览器测试

测试和性能记录都在本地。它们不部署。若干浏览器套件需要 Chrome。`CHROME_BIN` 可以为虚拟化冒烟测试指定 Chrome 可执行文件。`CANVAS_SMOKE_RESULTS` 可以指定它的 JSON 输出。

`npm run test:canvas` 依次运行 unit、integration、e2e 和 portal，并保留失败状态。前面的套件失败时，后面的套件仍会运行。

`npm run test:canvas:acceptance -- --headed` 是有界面的验收入口。`CANVAS_ACCEPTANCE_DIR` 选择一个新的测量目录。仅回归测量脚本的 `--resume` 会跳过同一工作区、浏览器、脚本和参数下已经完成的轮次。失败轮次留在该目录。新的审计使用新目录。

回归示例为 `npm run benchmark:canvas:regression -- --job=pilot`。可选 `pilot`、`matrix`（默认）、`budget`、`soak` 或 `lod`。输入结果齐全后用 `npm run benchmark:canvas:report` 汇总。

这些脚本和 [components/html-canvas/benchmark/README.md](components/html-canvas/benchmark/README.md) 使用的环境变量名：`CANVAS_ACCEPTANCE_DIR`、`CANVAS_E2E_RESULTS`、`CANVAS_SMOKE_RESULTS`、`CANVAS_PORTAL_RESULTS`、`CANVAS_COUNTS`, `CANVAS_RESULTS`, `CANVAS_PHASE2`, `CANVAS_RESUME` 和 `PORT`。

### 历史页面组记录

记录于 2026-12-10，使用无头 Chrome 158.0.8127.108、1440×900 视口、DPR 1 和原生 HTML-in-Canvas。对象是那次测量时存在的 Walk Earn 设计稿：12 个页面生成 11 个组。默认组是开屏页。`home` 组包含 `home.html` 和 `home_v2.html`。当前目录树里没有 Walk Earn 这个 App。这些数字只描述那一次运行。

| 测量项 | 优化前 · 全部页面 | 优化后 · 默认开屏页 | 优化后 · Home 两个版本 |
| --- | ---: | ---: | ---: |
| 活跃设计 iframe | 12 | 1 | 2 |
| 渲染进程 RSS 合计（MiB） | 815.1 | 541.1 | 617.5 |
| 导航至首次有效 Canvas 绘制（ms） | 406.8 | 68.8 | 156.0 |
| 平移、缩放期间帧率（帧/秒） | 9.4 | 60.0 | 18.1 |
| 帧间隔 P95（ms） | 133.3 | 16.7 | 66.8 |

每列独立启动 5 次浏览器，取各指标的中位数。使用本机静态服务和全新浏览器配置，从导航开始计时至组件发出 `ready`。收起 Loading、重置到 80% 缩放并回收 JS 垃圾后，采样该 Chrome 实例所有 renderer 进程的常驻内存。按住画布空白区，在 120 个 `requestAnimationFrame` 间隔中连续平移，每 5 帧交替滚轮放大或缩小。帧率包含设计页自身的动画开销。

同一份记录还写明，已在本地 Worker 中逐组核对 Canvas 和后备 iframe。首次导航只请求开屏设计。切换时旧 iframe 脱离文档。连续切组后只有最终组更新进度。Home 的两个版本同时可见。页面深链、浏览器前进后退、Copy Prompt 和签名 HTML 地址均已通过浏览器验证。

### 其他已记录的运行

完整表格、硬件和复现命令保留在：

- [components/html-canvas/benchmark/README.md](components/html-canvas/benchmark/README.md)：2026-12-10，arm64 macOS 27.0.1，无头 Chrome 158.0.8127.108，基线提交 `2b43946`，260×340 画板，浏览器视口 1280×900，组件视口 1200×465，DPR 1。
- [components/html-canvas/benchmark/lod-results.md](components/html-canvas/benchmark/lod-results.md)：2026-12-11，无头 Chrome 158.0.8127.108，cached 模式，64 MiB 预算，并发 2。
- [components/html-canvas/benchmark/virtualization-results.md](components/html-canvas/benchmark/virtualization-results.md)：Apple M4，无头 Chrome 158.0.8127.108。冻结基线归档是 `components/html-canvas/benchmark/baselines/phase03-before-virtualization.tar.gz`，SHA-256 为 `fcbf72b0bb052a50c40c97654fffeba668609e940150a0ddfcde261c06b8548f`，Git HEAD 为 `2b439466cb28930795f7d017beb967f615b794e9`，冻结时还包含未提交文件。
- [components/html-canvas/benchmark/reports/phase01-03-full-regression/](components/html-canvas/benchmark/reports/phase01-03-full-regression/)：已保存的回归产物，包括那次运行的 Walk Earn 截图。

这些报告包含 Walk Earn，是因为当时的夹具是它。不要把缺少 `projects/walk-earn` 目录理解成当前产品功能损坏。

下面是 2026-12-10 独立组件运行的摘要。箭头表示旧路径到 cached 路径。空闲 CPU 一列和该次运行的其余说明留在所链接的 benchmark 文件中。

| 画板 | 首绘 ms | 首绘后 iframe | 浏览后 renderer RSS（MiB） | 平移缩放 FPS | P95 ms |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 12 | 52 → 107 | 12 → 0 | 531.5 → 526.0 | 60.0 → 60.0 | 16.7 → 16.7 |
| 20 | 94 → 105 | 20 → 0 | 544.5 → 530.1 | 60.0 → 60.0 | 16.8 → 16.7 |
| 50 | 148 → 115 | 50 → 0 | 592.0 → 530.9 | 60.0 → 60.0 | 16.7 → 16.8 |
| 100 | 310 → 120 | 100 → 0 | 660.9 → 533.0 | 60.0 → 60.0 | 16.7 → 16.8 |

同一天、同一套 12 个页面的 Walk Earn Home 组，三次结果的中位数：

| Home 两个版本 | 旧版 | cached |
| --- | ---: | ---: |
| 首次有效绘制 ms | 83.6 | 161.6 |
| 首绘后活跃 iframe | 2 | 0 |
| 缩放 FPS | 7.5 | 60.0 |
| 缩放 P95 ms | 266.7 | 16.8 |
| 缩放期间 `drawElementImage` 次数 | 124 | 0 |
| 缩放期间 `drawImage` 次数 | 0 | 62 |
| 缩放前 renderer RSS（MiB） | 650.0 | 647.6 |

11 个组的首次有效绘制耗时相加，旧版中位数 748.7 ms，cached 中位数 1,006.6 ms。多数分组只有一个页面，所以首次捕获会增加切组时间。

### 已知限制

- 当前通过文件编辑，未提供内置可视化编辑器、实时协同、用户目录或按项目授权。Git 历史需要自行提交。素材按目录组织。外部依赖可能导致离线预览不完整。
- 原生画布绘制属于实验性能力，请在原始 HTML 页面测试交互。已验证本机 Worker 和静态服务。生产部署、GitHub Pages、Vercel 和子路径托管均为**未验证**。

## 16. 故障排查

| 现象 | 检查 |
| --- | --- |
| `npm ci` 失败 | 检查 `node -v`、`npm -v`、`package-lock.json` 和包仓库网络。若锁文件与包清单不匹配，使用同一检出版本的文件，包含开发依赖重新执行 `npm ci`。 |
| 本地服务无法启动 | 单独运行 `npm run build` 排查构建错误。指定端口被占用时，选空闲端口，例如 `npm run dev:static -- --port 8000`，打开打印的地址。 |
| 项目缺失或修改不生效 | 核对 `projects/my-app/preview/index.html` 和标识。编辑源文件，勿改 `dist/`。运行 `npm run build` 核对项目数，在 `/` 清空搜索并刷新。 |
| 页面或资源缺失 | 直接打开 `/my-app/screens/home.html`。在网络面板查 404，核对文件名大小写与相对路径，再检查分组及 `screens.config.js` 覆盖配置。 |
| 组件只显示文字 | 打开 `/my-app/#components`，检查 v1 两个入口均返回 200、脚本使用 `type="module"`，页面控制台无模块错误。用 HTTP 访问，勿直接打开 `file://`。 |
| 部署后资源报 404 或返回登录页 | 比对请求路径与 `dist/`，确认从域名根路径提供站点。对照 `worker/.generated/share-files.json` 比较签名访问和登录访问。修正源文件引用并重建，获授权后再部署。 |
| `<slug> 被锁定` | 等待当前项目操作结束。那个进程已经不在时，删除空的 `.opendesignportal-<slug>.lock` 目录后重试。 |
| 构建打印 `错误：` 并以状态 1 退出 | 设计稿引用无法解析，或同步清单中的文件缺失。信息里包含路径。 |
| 构建警告默认页或原型 | meta 或页面配置的路径不在清单中。构建仍会完成。 |
| 本地 Worker 显示配置错误 | `.dev.vars` 需要 `PORTAL_PASSWORD` 和 `SESSION_SECRET`。分享还需要 `SHARE_SECRET`。 |
| 登录返回 429 | `LOGIN_LIMIT` 绑定统计到该 IP 在 60 秒内已有 10 次尝试。 |
| 登录返回 503 | 限制器绑定缺失或抛错。这是失败关闭。 |
| Copy Prompt 只有文件路径 | 静态预览的预期行为。需要签名链接时，请使用已登录的 Worker 并检查 `SHARE_SECRET`。 |
| 画布空白 | 检查原页面地址和控制台。浏览器缺少原生支持时，门户收到 `unsupported` 后应回退到 iframe。 |
| 画布里的页面被裁切或缺少图片 | 见 [HTML Canvas](#9-html-canvas) 的快照限制。跨域图片、`url()` 资源和 `display: none` 的内容不会被绘制。 |
| `npm run dev` 和 `dev:static` 的端口不一致 | 它们是两套服务器。见 [本地开发](#12-本地开发)。 |

### 仅适用于可选的 OpenDesign 集成

| 现象 | 检查 |
| --- | --- |
| `找不到支持项目、文件及 HTML 导出的 OpenDesign CLI` | 安装 OpenDesign，或把 `OPEN_DESIGN_CLI` 设为 `daemon-cli.mjs` 或兼容的 `od`。运行 `node scripts/integrations/opendesign/cli.mjs`。 |
| `系统 od 不能用作 OpenDesign CLI` | `PATH` 解析到了 `/usr/bin/od` 或 `/bin/od`。设置 `OPEN_DESIGN_CLI`。 |
| `无法连接 OpenDesign Daemon` | 打开桌面应用。如果覆盖过地址，确认 `OD_DAEMON_URL` 或 `OD_SIDECAR_CLIENT_ENDPOINT`。 |
| `同一目录已关联多个 OpenDesign 项目` | 把正确的 `openDesignProjectId` 写入该 App 的 `project.json`。 |
| `上次导入结果未确认` | OpenDesign 里已经有该项目时，把 ID 写入 `project.json`。确认没有注册时，删除 `.opendesignportal-binding.json` 后重试。导入可能已经成功时，不要删除绑定文件。 |
| `同步目录含有新增或手工修改的文件` | `preview/synced/` 与清单不一致。把手写文件移出。不要在原地修改同步产物。 |

## 17. Agent 指南

修改前阅读 [AGENTS.md](AGENTS.md)。任务属于某个 App 时，还要阅读该 App 的 `AGENTS.md` 和 `DESIGN.md`。`DESIGN.md` 里待填写的条目没有设计决策。不要为这些空白编造色彩、字体、间距、圆角、阴影、图标、组件或交互规则。

用户没有明确要求时，不要部署、发布，也不要运行 `wrangler secret put`。不要提交密钥、`.dev.vars` 或对话记录。

**速查。** 以根目录和项目规范为准。目标为 `my-app` 时使用 `projects/my-app/preview/screens/home.html`，按[创建第一个 UI 设计](#创建第一个-ui-设计)加载同一版本的两项 v1 入口。设计任务不改 `portal/`、`components/html-canvas/`、`scripts/`、`worker/`、`_template/` 或无关项目。核对 `/my-app/#screens` 和原始页面。改组件后运行 `npm run test:components`。经授权修改 Core 或集成边界后运行 `npm test` 和 `npm run build`。分别报告失败项和跳过项。

### 编辑并验证 App

页面与原型遵守[组件复用顺序](AGENTS.md#component-reuse-protocol)。能识别版本时，Copy Prompt 会带上相应入口。历史文件以实际引用为准。交接给独立代码库时，遵循接收方的技术栈和规范。

1. 首次检出后在仓库根目录运行 `npm ci`。新项目用目标标识替换 `npm run create-project -- my-app` 中的 `my-app`。已有项目可以直接编辑。
2. 阅读 App 规范、已有的 `project.json`、对应版本的 `prd/` 和现有预览文件。查阅 `preview/index.html` 中的页面设置及 `screens.config.js` 中的页面覆盖配置。各 App 的视觉决策相互独立。
3. 仅在目标 App 内修改任务涉及的源文件。把可运行文件放到[设计资产](#7-设计资产)中列出的目录。`preview/` 内使用相对路径。保护原始参考和历史需求。
4. 启动 `npm run dev:static`。已有服务运行时执行 `npm run build` 并刷新浏览器。打开 `/` 和 `/<app-name>/`，验证受影响的栏目、链接和资源请求。检查登录和签名分享时，使用本地密钥运行 `npm run dev`。
5. 交付时点击页面上的 AI 按钮并复制提示词。本地接收方需要能够读取对应的 HTML 和资源。签名链接属于临时访问凭据，不写入日志或提交记录。
6. 用户要求提交时，除 Git 忽略的文件外，把当前变更全部纳入同一次提交。如有导出产物，同时提交产物和清单。

### 生成文件和可选工具

不要手改 `dist/`、`worker/.generated/` 或 `preview/synced/`。提示词可能指向用于对照的生成预览，编辑时应修改原始源文件。仅当用户选择外部导出时，按 [OpenDesign 集成](#6-opendesign-集成)操作。保留工具元数据，导出成功后再构建。

### 处理 PRD 版本

新的正式需求版本放在新的 `prd/vX.Y/` 目录，包含完整文档，并按实际情况更新 `version.json`。Legacy 文件留在原位。不要编造日期或变更说明。不要为了排版而增加版本号。

### 需要明确同意的操作

- `npm run deploy`
- `node scripts/integrations/opendesign/publish.mjs`
- `npx wrangler secret put …`
- 修改另一个 App 或 `shared/`
- 删除 App 目录、PRD 版本，或可能仍在使用的锁
- 强制推送，或用户没有要求的其他远程 Git 操作
