# {{APP_TITLE}}

这里是独立的产品设计项目 `{{APP_SLUG}}`。在这里定义需求、维护设计规范、创作页面与组件、制作交互原型并迭代设计方案。默认采用 Design Workspace Mode。先遵守仓库根目录的 `AGENTS.md`，再遵守本文件。项目规则不能放宽全局安全、授权和框架边界。

## 开始修改之前

修改本项目之前，先阅读：

1. 仓库根目录 `AGENTS.md`
2. 本文件
3. 本目录的 [README.md](README.md)、[project.json](project.json) 和 [DESIGN.md](DESIGN.md)
4. 相关版本的 [PRD](prd/)、已有页面及组件说明

先理解用户希望完成的任务和使用场景，确定本次涉及的页面、状态及交互。需求以用户确认的内容和相应 PRD 为依据，视觉与组件约束以本项目 `DESIGN.md` 为准。保持现有页面和组件的一致性。

`DESIGN.md` 里仍是待填写的条目没有设计决策。不要自行补造具体规范。缺少决策时先询问负责人。

项目可用于 Web 或移动端应用、管理系统、SaaS、数据可视化、网站等界面设计。模板不限定产品类型、字体、配色、布局或设计系统。自带组件和设计变量是可调整的起点。

## 工作边界

- 设计产出只放在 `projects/{{APP_SLUG}}/`。
- 不修改门户框架、全局样式、公共画布、脚手架或构建脚本。框架无法满足需求时说明限制和项目内可行方案。
- 不把其他 App 的设计上下文带进本项目。
- 未经明确确认，不修改其他 App，也不修改 `shared/`。
- 优先复用 `shared/` 里已经存在的规范、组件、素材和模板。预览要使用这些文件时，复制到 `preview/assets/`。
- 不覆盖 `references/` 中的原始参考素材。
- `project.json` 的通用字段是 `slug`、`name` 和 `desc`。slug 与目录名一致。保留已有扩展字段和工具元数据。
- 用编辑器直接维护本地 HTML、CSS、JavaScript 和原生 Web Components。AI 辅助可选。不得擅自引入运行时框架、CDN、外部 API 或第三方服务。

## Component Reuse Protocol

Reuse before extending. Extend before creating.

1. Discover — 先核对 Screen 使用的版本、本项目 `preview/assets/components/v/` 下的实现、组件 README、变体、`tokens.css` 和已有页面。
2. Reuse — 直接复用已有 Button、Icon、Dialog、TabBar。使用组件的每个文档显式加载同一版本的 `styles.css` 和 `index.js` 模块，新项目从 `1` 开始，不使用 `latest`。
3. Configure — 先调整属性、变体、内容组合或 CSS 自定义属性。禁止复制组件实现。
4. Extend — 检查所有调用方，兼容扩展，更新 README 和同源预览，回归相关页面。破坏性变更先记录影响，保留稳定实现。
5. Create — 仅当没有同职责组件且需要复用时新建。优先使用本地原生 HTML、CSS 和 JS，单页简单内容无需组件化。

## 设计文件

- 在 [preview/screens/](preview/screens/) 创建独立 HTML 页面。页面专用样式随页面维护，复用样式、图片、脚本等放在 [preview/assets/](preview/assets/)。
- [preview/index.html](preview/index.html) 保存工作台标题和可选页面配置。构建自动发现页面。只在需要指定标签、顺序、分组或入口时调整相应配置。
- 组件预览放在 `preview/components/`。`v/1/` 里的示例和页面共用 `preview/assets/components/v/1/` 的源码。样式入口是 `styles.css`，设计变量在 `tokens.css`。默认值可覆盖，产品规范以 `DESIGN.md` 为准。
- 原型放在 `preview/prototypes/`，默认入口为该目录下的 `index.html`，需要时创建。
- 商店与广告物料放在 `preview/marketing/` 的对应目录。
- PRD 放在项目根目录 `prd/`。构建把它列入工作台的 PRD 栏目。HTML 在栏目里阅读，其他文档提供下载。

## PRD 版本

- 首个正式 PRD 使用 `prd/v1.0/`。目录里放完整文档，例如 `index.html`，并可写 `version.json`。
- `version.json` 只记录 `version`、`date` 和 `changelog`。没有该文件时，版本号用目录名，日期和变更说明留空，不要编造。
- 正式需求变更时，基于上一版本新建目录，例如 `prd/v1.1/`。新版本保留完整产品需求，不是只记录修改部分，并更新 `version.json`。
- 已确认的历史 PRD 不要覆盖。排版、错别字等非需求变更不必新建版本。不要因为每一次 AI 修改自动增加版本号。
- 尚未放入版本目录的既有文档保持原位。工作台把它作为 Legacy 展示。不要删除、覆盖或擅自迁移。

## 本地验证与交付

- 页面使用相对路径，只引用本 App `preview/` 内的资源。不要手写工作台文件列表。
- 在仓库根目录运行 `npm run dev:static`，从首页进入 `/{{APP_SLUG}}/`，确认入口、链接和资源。服务已启动时运行 `npm run build` 后刷新页面。
- 在工作台确认页面分组、标签和内容符合需求，检查资源请求和组件显示。在新窗口打开原页面或进入原型验证交互。修改组件时检查 `/{{APP_SLUG}}/#components` 和受影响的页面。
- 检查差异，确认没有新增不必要的网络依赖、改动无关项目或带入敏感数据。交付时列出修改路径、预览入口、检查结果和未验证项。
- 具体命令、组件引用和排障见仓库根目录 `docs.zh-CN.md` 或 `docs.md` 的第 2、7、16、17 节。
- 不要手改 `dist/`、`worker/.generated/` 和已有的 `preview/synced/`。构建只需本地项目文件。
- 未经用户明确要求，不部署、不发布、不上传项目文件。

文件名和目录名使用语义明确的英文。没有明确需求时，不新增目录层级。
