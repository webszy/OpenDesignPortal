# {{APP_TITLE}}

本文件只约束 `{{APP_SLUG}}`。先遵守仓库根目录 `AGENTS.md`，再遵守本文件。产品与视觉决策以本目录的 `DESIGN.md` 为准。

## 开始修改之前

修改本项目之前，先阅读：

1. 仓库根目录 `AGENTS.md`
2. 本文件
3. 本目录 `DESIGN.md`

`DESIGN.md` 里仍是待填写的条目没有设计决策。不要自行补造具体规范。缺少决策时先询问负责人。

## 工作边界

- 设计产出只放在 `projects/{{APP_SLUG}}/`。
- 不把其他 App 的设计上下文带进本项目。
- 未经明确确认，不修改其他 App，也不修改 `shared/`。
- 优先复用 `shared/` 里已经存在的规范、组件、素材和模板。预览要使用这些文件时，复制到 `preview/assets/`。
- 不覆盖 `references/` 中的原始参考素材。
- 项目目录里的 OpenDesign 文件要提交，包括 `.od/`、`.od-manifest.json`、`.od-frames/` 和 `*.artifact.json`。不要手改这些文件。daemon 的数据库、缓存和运行配置不提交。`project.json` 保存本 App 的 slug、name、desc 与 OpenDesign 项目 ID。slug 与目录名一致。

## 预览

- 界面放在 `preview/screens/`。
- 组件放在 `preview/components/`。
- 原型放在 `preview/prototypes/`。
- 商店与广告物料放在 `preview/marketing/` 的对应目录。
- PRD 放在项目根目录 `prd/`。同步不会读取或覆盖这个目录。构建把它列入工作台的 PRD 栏目。HTML 在栏目里阅读，其他文档提供下载。

## PRD 版本

- 首个正式 PRD 使用 `prd/v1.0/`。目录里放完整文档，例如 `index.html`，并可写 `version.json`。
- `version.json` 只记录 `version`、`date` 和 `changelog`。没有该文件时，版本号用目录名，日期和变更说明留空，不要编造。
- 正式需求变更时，基于上一版本新建目录，例如 `prd/v1.1/`。新版本保留完整产品需求，不是只记录修改部分，并更新 `version.json`。
- 已确认的历史 PRD 不要覆盖。排版、错别字等非需求变更不必新建版本。不要因为每一次 AI 修改自动增加版本号。
- 尚未放入版本目录的既有文档保持原位。工作台把它作为 Legacy 展示。不要删除、覆盖或擅自迁移。
- 页面使用相对路径，并且只引用本 App `preview/` 里的文件。
- 不要手改 `dist/`，不要手写工作台文件列表。构建会扫描预览目录、`preview/synced/` 和 `prd/` 并更新入口。
- 设计修改完成后，执行 `npm run sync -- {{APP_SLUG}}`，再运行 `npm run dev` 或 `npm run build`，在浏览器里确认入口、链接和资源引用。
- 同步不得覆盖原始设计文件。失败时保留上一份 `preview/synced/`。
- 不要部署，也不要运行 `npm run publish`，除非收到明确指令。

文件名和目录名使用语义明确的英文。没有明确需求时，不新增目录层级。
