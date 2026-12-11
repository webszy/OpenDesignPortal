# OpenDesignPortal

本仓库的项目名称是 openDesignPortal。不要因为同步其他仓库、参考实现、部署配置或其他原因覆盖、替换或改写这个名称。

本文件是公司级 AI Agent 规范。进入某个 App 后，还要阅读该 App 的 `AGENTS.md` 和 `DESIGN.md`。公司级约束始终有效。产品与视觉决策以该 App 的 `DESIGN.md` 为准。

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

## 预览与部署

- 可运行的设计文件放在该 App 的 `preview/` 中：界面在 `screens/`，组件在 `components/`，原型在 `prototypes/`，商店和广告素材在 `marketing/` 的对应目录。
- PRD 放在 App 根目录的 `prd/`。这些文件不参与 OpenDesign 导出和同步，构建时扫描并复制到部署目录。HTML 在工作台内阅读，其他文档提供下载。页面依赖资源一并复制，但不列入文档列表。
- 正式 PRD 按版本放在 `prd/` 的独立子目录，例如 `prd/v1.0/` 和 `prd/v1.1/`。每个版本保存该版本的完整文档、附件和静态资源。不同版本不要互相覆盖。
- 每个版本可以有 `version.json`，字段是 `version`、`date` 和 `changelog`。没有该文件时，版本号用目录名，日期和变更说明留空，不要编造。
- 新项目的首个正式 PRD 使用 `v1.0`。正式需求变更时，基于上一版本新建目录，保留完整产品需求，并更新 `version.json`。已确认的历史版本不要覆盖。排版、错别字等非需求变更不必新建版本。不要因为每一次 AI 修改自动增加版本号。
- 尚未放入版本目录的既有 PRD 保持原文件不动。工作台把它作为 Legacy 版本展示。不要删除、覆盖或擅自迁移这些文档。
- 已在 `preview/` 中独立运行的 HTML 使用原件。其他位置的独立 HTML 连同依赖复制，需导出的页面由官方 CLI 写入 `preview/synced/`。不要手工维护这些副本，也不要手工改工作台里的链接。
- 设计修改完成后，执行对应项目的同步命令：`npm run sync -- <app-name>`。然后运行 `npm run dev` 或 `npm run build`，在浏览器里确认预览入口、页面链接和资源引用。
- 同步使用本机 OpenDesign CLI 做确定性的文件导出，不使用 AI 模型，也不通过 MCP 完成构建或部署。
- 同步先写到独立临时目录，检查通过后才替换该项目的 `preview/synced/`。提交同步产物时一并保留其中的 `.opendesignportal-sync.json` 清单。失败时保留上一份有效预览。同步不得覆盖原始设计文件。
- `npm run build` 和 `npm run deploy` 不需要 OpenDesign daemon。`npm run publish` 会依次执行 sync、build、deploy，任一步失败即停止。不要部署，也不要运行 publish，除非用户明确要求。
- 不要手改 `dist/`。构建会清空并重新生成它，并扫描 `preview/`、`preview/synced/` 与 App 根目录的 `prd/`。
- `references/` 只保存原始参考，不参与构建。不要覆盖其中的文件。

## 文件保护

- 提交时把当前变更全部纳入同一次提交，不要自行挑出一部分留下。`.gitignore` 已排除的文件除外。
- 项目目录里的 OpenDesign 文件要提交，包括 `.od/`、`.od-manifest.json`、`.od-frames/` 和 `*.artifact.json`。不要手改这些文件。daemon 的数据库、缓存和运行配置不提交。注册和读取项目只使用官方 CLI。
- 每个 App 的 `project.json` 记录 `slug`、`name`、`desc` 和 OpenDesign 项目 ID。`slug` 与目录名、预览路径一致。不要把对话 ID 或 daemon 数据写进去。
- 不要把对话记录、密钥或本地环境文件写入仓库。
- 文件名和目录名使用语义明确的英文，多个单词用连字符。
- 新 App 用 `npm run create-project -- <app-name>` 创建在 `projects/<app-name>/`。OpenDesign 绑定该 App 目录，预览网址使用 `/<app-name>/`。没有明确需求时，保持模板的目录层级。
