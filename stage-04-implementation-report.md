# Stage 04 Implementation Report

2026-12-12 · OpenDesignPortal · OpenDesign Decoupling

**结论**　Core 已解除对 OpenDesign 的运行依赖。移除适配器后，新建项目、直接编辑、构建、静态 HTTP 内容交付和 Worker 单页签名均通过测试。**完整验收仍有未验证项**。本次环境禁止监听本机端口，无法确认真实浏览器预览与剪贴板交互。远端部署未执行。

## 1. OpenDesign Dependency Audit

审计基于修改前的工作树，包括尚未提交的文件。仓库没有独立的 Portal 产品 PRD。模板和 Demo 的 `prd/v1.0/` 只有版本元数据。本阶段以用户提供的 Stage 04 需求为范围，进度记录续写在中英文技术文档第 15 节。原有 Phase 01–03 测量与报告保持原样。

| 依赖 | 原位置和用途 | 是否阻塞独立运行 | 核心归属与处理 |
| --- | --- | --- | --- |
| Runtime | `scripts/projects.mjs` 在加载时导入 `open-design-cli.mjs`。CLI 探测可执行文件、桌面应用、sidecar 和 daemon | 缺模块会影响构建。只有建项和同步实际调用工具 | Core 保留项目发现与锁。通信、探测和调用隔离至适配器 |
| Build | `scripts/build.mjs` 导入项目模块，并消费已有 `preview/synced/` 和 Portal 清单 | 导入链间接依赖 CLI 文件。构建本身不需要服务 | 去掉反向导入。Core 继续按普通文件读取本地预览和已有快照 |
| Installation | `package.json`、npm 与 pnpm 锁文件没有 OpenDesign 包。旧 `create-project.mjs` 强制注册，失败可回删新目录 | 安装不阻塞，建项阻塞 | Core 只用本地模板、占位符替换、校验及原子改名。绑定单独执行 |
| Configuration | `project.json` 内的 `openDesignProjectId`、注册暂存文件、`OPEN_DESIGN_CLI` 和 `OD_*` | 新建和同步需要有效外部环境 | Core 只提取通用元数据。适配器验证历史 ID 和可选配置 |
| Data | `preview/`、`prd/`、`preview/synced/.opendesignportal-sync.json`、工具元数据与专属源格式 | 普通 HTML 可直接使用。专属源格式重新导出需要工具 | 保留 Portal 路由与去重、私有文件过滤及资源校验。格式转换隔离 |
| UI | `portal/index.html` 使用命令行建项提示。`viewer.js` 要求先签名再复制提示词 | 静态预览没有签名服务，原来不能复制提示词 | 更新空状态和交接操作。保留页面布局、查看器、签名链接校验 |
| Workflow | `scripts/publish.mjs` 先强制调用 `sync.mjs`，后者向 CLI 查询项目 | 阻塞整站发布，未绑定项目会影响混合工作区 | 默认发布只构建和部署。可选发布保留同步失败中止行为 |
| Agent | 根规则、模板与 Demo 的说明要求绑定和修改后同步。页面还原提示词缺少文件上下文 | 约束了其他 Agent 的工作流 | 通用指令改为读写源文件、遵循 App 设计决策、验证预览。按需提供签名 URL |
| Documentation | 双语 README、docs 从产品定位到快速开始都假设用户使用 OpenDesign | 用户易被引导先安装工具 | 改为独立工作台定位。专属配置、导出和排障集中在可选集成说明 |
| CI/CD | 无仓库 CI 工作流。旧同步测试把创建等同于注册，浏览器套件硬编码缺失的 Walk Earn。独立诊断脚本调用 CLI | 自动验收依赖旧项目。Worker 自身无工具依赖 | 分开测试 Core 与适配器，保留历史用例，新增临时项目。历史诊断移入适配器 |

## 2. 架构变化

原来建项同时执行脚手架、CLI 探测与外部注册。构建通过项目模块加载 CLI。发布先执行外部同步。

现在命令入口决定是否运行集成。Core 不导入具体适配器，适配器复用 Core 的项目锁、路径与资源检查。两者通过本地文件交接，无插件注册中心或常驻服务。

| 默认入口 | 读取和写入 |
| --- | --- |
| 建项 | 从 `_template/` 创建 `projects/<slug>/`，写入通用配置、项目指令和预览结构 |
| 编辑和预览 | 任意可读写文件的编辑器或 Agent 修改指定项目。静态服务器只绑定回环地址，提供已构建文件 |
| 构建 | 直接从 `preview/` 和 `prd/` 生成 `dist/` 与 `worker/.generated/share-files.json` |
| 交付 | 本地路径和普通文件可直接交接。登录后的 Worker 可按清单签发 24 小时单页链接 |
| 部署 | 用户明确授权后才构建并部署整站。普通建项、编辑、预览和构建不上传文件 |

## 3. 文件变更

以下清单只记录 Stage 04 所做的变更。工作树在本阶段开始前已有未提交的画布、说明、锁文件及 Demo 等改动，这些内容已保留。

| 变更 | 文件 |
| --- | --- |
| 新增 | `scripts/integrations/opendesign/bind.mjs`、`binding.mjs`、`publish.mjs`（均在适配器目录） |
| 新增 | `scripts/tests/independent.test.mjs`、`scripts/tests/portal-fixture.mjs`、`stage-04-implementation-report.md` |
| 迁移，移除旧路径 | `scripts/open-design-cli.mjs` → `scripts/integrations/opendesign/cli.mjs` |
| 迁移，移除旧路径 | `scripts/sync.mjs` → `scripts/integrations/opendesign/sync.mjs` |
| 迁移，移除旧路径 | `components/html-canvas/tests/check-local-binding.mjs` → `scripts/integrations/opendesign/check-local-binding.mjs` |
| 修改核心与配置 | `scripts/projects.mjs`、`scripts/create-project.mjs`、`scripts/build.mjs`、`scripts/dev.mjs`、`scripts/preview-files.mjs`、`scripts/publish.mjs`、`package.json`、`wrangler.jsonc` |
| 修改界面 | `portal/index.html`、`portal/viewer.js`、`portal/screen-prompt.js` |
| 修改验证 | `scripts/tests/screen-prompt.test.mjs`、`scripts/tests/sync.test.mjs`、`components/html-canvas/tests/run-portal.mjs`、`components/html-canvas/benchmark/summarize-regression.mjs` |
| 修改文档与进度 | `AGENTS.md`、`README.md`、`README.zh-CN.md`、`docs.md`、`docs.zh-CN.md` |
| 修改模板与 Demo 指令 | `_template/AGENTS.md`、`_template/README.md`、`projects/demo/AGENTS.md`、`projects/demo/README.md` |

没有删除设计资产、改动 Demo 的设计源文件、历史绑定或现有导出清单。未修改 `shared/`、Worker 鉴权和签名实现，未升级依赖或变更锁文件。

## 4. Core 的职责

- 建项与构建共用项目字段读取和校验。新建目录只在准备就绪后落位。已有项目仅做校验，重复运行保留已有内容。
- 沿用 Screens、Components、Prototypes、各类营销素材和 PRD 的发现、排序、预览路由、版本与下载规则。原始参考、工具元数据和配置不进入预览目录。
- Copy Prompt 提供当前画板、任务、尺寸、项目相对路径、项目规范、源文件编辑要求和预览步骤。静态预览返回本地交接标记。无法签名时仍可复制文本，弹窗禁用 Copy URL，不生成无签名的替代链接。
- 密码会话、限流、单页签名范围、静态依赖白名单及 PRD 访问限制保持不变。没有引入强制账号、云端存储或模型服务。

## 5. 可选适配器的职责

| 显式入口 | 作用 |
| --- | --- |
| `npm run opendesign:check` | 定位并检查官方 CLI |
| `npm run opendesign:bind -- <slug>` | 核对或注册已存在的 App 目录，保存外部 ID，处理上次中断的绑定 |
| `npm run opendesign:sync -- <slug>` | 对已绑定项目执行文件读取、复制和 HTML 导出。保留原地使用、暂存、指纹校验和回滚 |
| `npm run sync -- <slug>` | 保留旧 npm 同步别名。无参数或 `--all` 只处理存在 ID 或待恢复绑定的项目 |
| `npm run opendesign:publish -- <slug>` | 仅在获授权后使用。先同步指定项目，再构建并部署整站。无参数或 `--all` 处理全部已绑定项目。无可同步项目、同步或构建失败时停止 |

专属环境变量和 sidecar 仅由适配器读取。保留针对历史 Walk Earn 数据集的单独诊断脚本，默认输出到临时目录。没有诊断结果时，性能汇总不再把绑定和导出列作默认检查。

## 6. 历史项目兼容

- 不需要迁移。项目目录、URL、`project.json`、历史 ID、额外字段和旧 PRD 原地保留。没有配置文件的历史项目仍可从 `preview/index.html` 发现。
- 构建可读取已有快照。原路径若有对应导出物，仍保留重定向，避免公开依赖本地服务的原件。不会自动刷新快照。缺失或损坏的已声明文件仍会使构建失败，防止错误交付。
- 需要重新导出专属源文件时才使用适配器。手写 HTML 与依赖应直接放入 `preview/` 的对应目录。不要覆盖已有 `preview/synced/`。
- 曾直接调用旧脚本路径的自动化应改用上表中的 npm 命令。旧 `npm run publish -- <slug>` 和 `npm run publish -- --all` 现在会在部署前拒绝参数，防止未同步就发布。依赖同步的自动化应使用 `opendesign:publish`。

## 7. 默认流程

在仓库根目录使用 npm 和 Node.js 22.12.0 或以上版本。首次安装和创建项目可按以下顺序执行。

```bash
npm ci
npm run create-project -- focus-timer
```

编辑 `projects/focus-timer/preview/screens/home.html`，将资源放在同项目的 `preview/assets/`。执行 `npm run dev:static`，在终端打印的地址进入 `/focus-timer/`。服务运行期间再次编辑后，执行 `npm run build` 并刷新。无需登录或同步。

需要验证登录和签名时，按[技术文档](docs.zh-CN.md#11-配置)准备本地 Worker 密钥并运行 `npm run dev`。默认 `deploy` 和不带参数的 `publish` 都只使用本地文件构建并部署整个门户。

## 8. 验收环境与实际执行结果

宿主机为 macOS，Node.js 24.19.0，npm 12.2.0，Wrangler 4.171.0。宿主机装有 Open Design.app，因此没有把宿主机描述为未安装环境。没有启动、停止或卸载该应用。

独立验收使用干净的临时目录，未复制适配器、原有依赖、生成目录、用户环境或服务配置。用独立 HOME、TMPDIR 和最小 PATH，清空环境后从 npm 缓存离线安装。额外在 Node 权限模式下禁止建项、构建、静态请求验证进程读取桌面应用目录和创建子进程，并在发生外连时中止。已断言无法访问该应用、无集成模块、无专属环境变量。没有启动或模拟 OpenDesign 服务。

| 实际执行的命令或检查 | 结果 | 证据和边界 |
| --- | --- | --- |
| `npm ci --offline --no-audit --no-fund` | Passed | 独立安装 100 个包。npm 12 按默认策略阻止 esbuild、fsevents、workerd 的安装脚本。后续构建与 Wrangler 打包均成功 |
| `npm run create-project -- agent-check`、权限隔离下的 `node scripts/create-project.mjs sandbox-test` | Passed | 新配置只有 slug、name 和 desc。直接写入设计文件，再次建项未改动源文件。旧 Demo 也可重复校验 |
| `npm run build`、权限隔离下的 `node scripts/build.mjs` | Passed | 工作树的 Demo 有 15 个预览文件，检查了 33 个页面和资源文件。隔离副本有 3 个项目，检查了 39 个文件 |
| `npm test` | Passed | 57/57，含依赖边界、模块循环、无适配器建项和交付、旧快照、提示词、PRD、会话、分享和适配器回归 |
| `node --test scripts/tests/*.test.mjs`，移除适配器的临时副本 | Passed | 选取 independent、prd、screen-prompt、session、share 五个测试文件，21/21。与仓库测试有重叠 |
| 权限隔离下的进程内 HTTP 检查 | Passed | 12 个 GET 与 1 个 POST 返回 200。逐字节比较首页、Demo、Screen、组件、原型、营销、PRD 与附件，检查下载头和本地交接标记。使用真实 Node HTTP 解析和静态中间件，不需要监听端口 |
| Worker 入口和生成的分享清单 | Passed | 直接调用生产请求处理函数，使用临时密钥、本地文件资源绑定和测试限流绑定。登录后签发单页链接，访客可读目标原文，挪用令牌访问其他页面、PRD、原型、组件和营销文件均返回 401 |
| `npm run test:canvas` | 部分通过，命令退出 1 | unit 14/14，integration 16/16。e2e 和 portal 在绑定回环端口时遇到 `listen EPERM`，浏览器断言未运行 |
| `npm run dev:static -- --port 0`、`npm run dev -- --port 0` | Not Verified | 两者前置构建成功。静态监听和 Wrangler 本地调试端口均被沙箱拦截。浏览器策略也禁止直接打开本地文件 |
| `./node_modules/.bin/wrangler deploy --dry-run --outdir <临时目录>` | Passed | 最终独立副本读取 92 个资源文件，生成 Worker 包，识别 ASSETS 和 LOGIN_LIMIT，未上传 |
| `node --check`、`git diff --check` | Passed | 检查核心、适配器、Worker、Viewer 和相关测试的语法与变更空白 |
| lint、typecheck、仓库 CI | Not Implemented | 当前仓库没有对应脚本或工作流 |
| 真实 OpenDesign 注册与导出、线上部署 | Not Verified | 适配器回归使用独立 CLI 夹具，发布顺序测试使用隔离的 Wrangler 记录程序。未触达真实服务或云端 |

## 9. 剩余风险

- Wrangler 原配置的 `OpenDesignPortal` 含大写字母，实测被锁定版本拒绝。只将 Worker 的服务标识调整为 `opendesignportal`。项目名 `openDesignPortal` 与产品名 OpenDesignPortal 保持不变。真实发布前需核对目标账号、现有 Worker、域名及密钥绑定。没有执行线上迁移。
- 当前环境无法验证真实 TCP 访问、浏览器渲染、剪贴板和浏览器请求记录。可在允许回环监听且安装 Chrome 的环境中复跑 `npm run test:canvas`。没有 Walk Earn 时，Portal 套件会自动创建临时项目，不要求额外的私有仓库。
- 已验证进程级隔离，未在物理卸载 OpenDesign 的独立主机上重复完整浏览器测试。第三方专属格式的再次导出仍需对应工具。

## 10. Stage 04 判定

默认路径不再由 OpenDesign 决定。开发者可以在没有适配器、配置或可用 OpenDesign 服务的项目副本中创建、编辑、生成预览并交付设计资产。架构和本地文件交付目标已实现。真实浏览器链路和线上部署保留为 **Not Verified**，不标记为全项通过。没有进入 Stage 05。
