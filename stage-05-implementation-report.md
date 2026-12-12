# Stage 05 Implementation Report

OpenDesignPortal · Native Design Components · 2026-12-12 启动

**本地验收通过。** Demo 的 8 张 Screen 和 7 个既有组件预览在迁移前后逐像素一致。新建项目自带 4 个可交互的组件示例。浏览器实测确认，修改一份 Button 实现和它的设计变量，重建并刷新后，两个独立 Screen、一个原型和一个组件预览都读到了修改。独立加载其他版本的测试页面保持原样。

从仓库根目录运行 `npm run dev:static`，在终端打印的地址打开 `/demo/#components`。技术参考见[中文文档](docs.zh-CN.md#原生设计组件)和[英文文档](docs.md#native-design-components)。

## 1. Current Component Architecture Audit

审计基于任务开始时的工作树，含 Stage 04 和更早的未提交变更。仓库只有 Demo 一个 App。没有找到独立的门户产品 PRD，Demo 和模板的 `prd/v1.0/` 只有版本元数据。范围依据 Stage 05 需求、[Stage 04 报告](stage-04-implementation-report.md)、仓库规则和 [Daylist 设计规范](projects/demo/DESIGN.md) 确定。没有改动历史需求。

| 检查项 | 修改前的实际情况 |
| --- | --- |
| 组件存储和展示 | `preview/components/` 有 7 份独立 HTML。`preview/index.html` 配置尺寸和顺序。构建生成清单，Viewer 使用独立 iframe 卡片。没有版本化组件运行代码 |
| 页面资源 | 8 张手机画板通过相对路径加载 `assets/daylist.css` 和本地插画。按钮、底栏和大部分图标直接写在 HTML 内 |
| 可复用资产 | Daylist 已有颜色、字体、阴影变量和成熟样式。`shared/` 没有现成实现。`components/html-canvas/` 是门户的画布渲染器 |
| 重复实现 | 5 张页面和一个组件样例重复整段导航结构与 SVG。状态栏图标、勾选图标、主要操作和图标按钮也多处重复 |
| 预览差异 | Screens 用缓存画布或 iframe 后备，Components 用实时 iframe，Prototypes 用独立入口 iframe。旧页面和样例共用 CSS，但各自维护 HTML。Demo 没有已有 Dialog 和原型入口 |
| 浏览器能力 | 现有同源 HTTP 文档能运行 ES Modules 和 Custom Elements。本次以 Chrome 实际加载、操作和重载验证 |
| 交付和解耦 | 静态服务与 Worker 都使用 `dist/`。已有构建能递归识别本地脚本和 CSS。Stage 04 的可选适配器继续独立，默认流程没有调用它 |

## 2. 实现与目录

代码位于 `_template/preview/` 和 `projects/demo/preview/`。每个项目保有独立文件。同一项目的 Screen 和预览只引用本项目中的一份实现。

```text
preview/
  assets/components/v/1/
    index.js
    styles.css
    tokens.css
    icon/       index.js  styles.css  README.md  paths.js
    button/     index.js  styles.css  README.md
    dialog/     index.js  styles.css  README.md
    tabbar/     index.js  styles.css  README.md
  components/v/1/
    icon.html   button.html   dialog.html   tabbar.html
    preview.css preview.js
```

每个入口使用原生 ES Modules、Custom Elements 和 Light DOM。组件内使用原生按钮、模态对话框和内联 SVG。`odp-tabbar-item` 是 TabBar 的子项，复用 Button 的原生控件行为。没有引入 UI 框架、远程字体、图标服务、编译器或新的 npm 依赖。

## 3. Design Tokens

`styles.css` 导入同目录的 `tokens.css` 和四份限定作用域的组件样式。模板使用可替换的脚手架默认值。Demo 将原来 `daylist.css` 的变量移至 [v1 设计变量](projects/demo/preview/assets/components/v/1/tokens.css)，保留 `--primary`、`--font`、`--shadow` 等名称，并映射到 `--odp-*`。颜色、字体、间距、圆角、边框、阴影、控件尺寸、悬停、按下、焦点和禁用状态可以在项目内调整。

Demo 沿用 52px 主按钮、56px 悬浮按钮、83px 底栏和文字式删除操作。`daylist.css` 保留页面布局和特定场景的变量覆盖。加载状态采用静态标记，遵守 Demo 对持续动画的限制。

## 4. 公开 API

| 组件与契约 | 内容和配置 | 行为 |
| --- | --- | --- |
| [Icon](projects/demo/preview/assets/components/v/1/icon/README.md) | `name`、`size`、`color`、`stroke-width`、`class`、`aria-label`，`.name` 和 `.size` | 从 `paths.js` 选择本地 SVG。默认继承文字颜色并作为装饰隐藏。带名称时暴露图像语义。未知名称显示问号和 `data-unknown` |
| [Button](projects/demo/preview/assets/components/v/1/button/README.md) | `variant` 有 primary、secondary、outline、ghost、danger。`size` 有 sm、md、lg。支持 `icon`、前后内容、`full-width`、`disabled`、`loading`、`aria-label` | `.variant`、`.size`、`.disabled`、`.loading`、`focus()`、`click()`。内部 `type="button"`，只冒泡原生点击，不自动提交。无名称的纯图标操作不可触发 |
| [Dialog](projects/demo/preview/assets/components/v/1/dialog/README.md) | 标题、描述、正文和 `footer`，`data-close` 标记动作。支持 `close-label`、ARIA 名称与描述、`backdrop-close` | `open()`、`close(value)`、`.isOpen`、`.backdropClose`、`odp-open`、`odp-close`。结果在 `detail.value`。原生模态管理焦点、遮罩和 Escape，组件不修改页面滚动样式 |
| [TabBar](projects/demo/preview/assets/components/v/1/tabbar/README.md) | `active`、`layout="inline"`、`aria-label`。子项支持 `value`、`icon`、文字、纯图标名称和 `disabled` | `.active` 和子项 `.value`。变化时冒泡 `odp-change`，提供 `detail.previous` 和 `detail.value`。采用导航地标和 `aria-current="page"`。页面决定路由 |

## 5. Components 预览和版本隔离

`/demo/#components` 在原卡片布局中提供版本分组和四个跳转按钮。详情包含名称、用途、交互示例、变体、状态、公开 API、用法和相对源码位置。原有七张固定尺寸卡片继续可用。

预览直接引用 `../../../assets/components/v/1/styles.css` 和 `../../../assets/components/v/1/index.js`。`preview.js` 把 `template#usage` 中的示例放进当前文档。Viewer 从 iframe 读取示例与元数据，以文本显示代码。Icon 列表直接来自本地形状表。没有截图替身或门户内部组件副本。

独立 Screen、原型和卡片各有自己的 Document 和注册表。入口先检查所有标签，已注册相同实现时跳过，冲突时在注册前报错。构建将显式入口版本带入清单，并拒绝可识别的版本路径冲突。不使用 `latest`。仅交付 `v/1`，测试过程中创建的其他版本随临时项目一起清理。

## 6. Screen 复用和保留项

| 组件 | 已迁移的 Screen | 消除的重复 |
| --- | --- | --- |
| Icon | Onboarding、Today、All Tasks、Add Task、Task Detail、Calendar、Settings、Empty State | 43 处直接图标引用和底栏子项中的 20 处图标使用统一实现。保留不同状态栏图标的原始比例 |
| Button | Onboarding、Today、Add Task、Task Detail、Calendar、Empty State | 10 个通用操作，含主按钮、导航文字、删除、月份切换和悬浮按钮 |
| TabBar | Today、All Tasks、Calendar、Settings、Empty State | 每张页面仅声明目标、图标、文案和当前项。消除逐页复制的原生按钮、SVG、选中样式和底栏实现 |
| Dialog | Demo 的交互组件预览 | 原页面没有弹窗。没有给静态设计稿新增删除流程或持久化操作 |

原有 PrimaryButton、TabBar、Checkbox 和 EmptyState 预览直接复用相应实现。日历日期格、筛选分段和优先级、分类芯片各自表达业务选择状态，保留原有结构。Onboarding 的品牌标记保留原始矢量。原型链路使用临时项目验证，没有给 Demo 添加虚构的原型。

## 7. 初始化与 Agent 交接

`create-project` 原有的本地复制、占位符替换和原子改名已经能生成全部资产，无需另设安装或升级脚本。重复建项保留用户编辑。测试验证了修改一个项目的变量不会改变另一项目。没有自动迁移历史 App。

根指令、模板指令、Demo 指令与 Copy Prompt 均采用 **Discover → Reuse → Configure → Extend → Create**。先读当前版本与契约，直接复用同职责实现。可配置的差异优先由属性或内容处理。扩展时评估所有调用方、更新文档与预览、执行回归，保留稳定 API。只有出现没有等价实现的跨页需求时才创建组件。旧预览没有显式入口时，提示词要求核对实际引用。

## 8. 构建和访问边界

静态输出保留相对路径。Demo 的 8 张 Screen 引用同一入口。现有共享依赖扫描识别了 v1 的 12 个运行文件，包含模块、样式、变量和图标。按现有分享策略，这些被 Screen 引用的静态依赖可以匿名读取。没有按目录放行资产。组件 HTML、预览辅助文件、未引用文件、PRD 和其他页面仍受保护，组件 README 不进入构建。

Worker 的密码、限流、会话、签名和私有路径过滤逻辑均未修改。构建和使用组件无需 OpenDesign。没有运行真实绑定、导出、发布或线上部署。

## 9. 文件清单

仅列 Stage 05 相对任务开始时的变化。其他未提交内容保留。

| 变更 | 文件 |
| --- | --- |
| 新增 | 第 2 节所列 22 个文件各一套，分别位于 `_template/preview/` 和 `projects/demo/preview/` 下，共 44 个文件 |
| 新增 | `scripts/tests/native-components.browser.mjs`、`stage-05-implementation-report.md` |
| 修改门户与构建 | `portal/viewer.js`、`portal/styles.css`、`portal/screen-prompt.js`、`scripts/build.mjs`、`scripts/catalog.mjs`、`scripts/preview-files.mjs` |
| 修改测试 | `package.json`、`scripts/tests/catalog.test.mjs`、`scripts/tests/independent.test.mjs`、`scripts/tests/portal-fixture.mjs`、`scripts/tests/screen-prompt.test.mjs`、`components/html-canvas/tests/run-portal.mjs` |
| 修改文档 | `AGENTS.md`、`README.md`、`README.zh-CN.md`、`docs.md`、`docs.zh-CN.md`、`_template/AGENTS.md`、`_template/README.md`、`projects/demo/AGENTS.md`、`projects/demo/README.md` |
| 修改 Demo 入口和布局 | `projects/demo/preview/index.html`、`projects/demo/preview/assets/daylist.css` |
| 修改 `projects/demo/preview/screens/` | `onboarding.html`、`today.html`、`all-tasks.html`、`add-task.html`、`task-detail.html`、`calendar.html`、`settings.html`、`empty-state.html` |
| 修改 `projects/demo/preview/components/` | `tabbar.html`、`task-item.html`、`checkbox.html`、`primary-button.html`、`progress-card.html`、`priority-badge.html`、`empty-state.html` |
| 删除 | 无 |

双语技术文档第 15 节已更新进度。没有改动 `shared/`、PRD、`DESIGN.md`、绑定 ID、已有导出物或依赖锁文件。

## 10. 测试与验收

本机使用 Node.js 24.19.0、npm 12.2.0、Chrome 158.0.8127.108。默认沙箱拒绝回环监听，获得本机执行许可后用真实 HTTP 和无头 Chrome 完成验证。

| 实际执行 | 结果 | 证据 |
| --- | --- | --- |
| `npm test` | Passed 60/60 | 含无适配器建项、重复创建、变量隔离、版本冲突、提示词、资源扫描、PRD、会话、签名和可选适配器回归 |
| `npm run test:components` | Passed 7/7 | Node 汇总含父测试及 6 个子场景。实际操作鼠标、键盘、焦点、禁用与忙碌态、模态、导航、重复挂载、同文档冲突和独立版本重载 |
| `npm run test:canvas` | Passed | 单元 14/14、集成 16/16、浏览器端到端 37/37、门户 22/22。含画布、iframe 后备、静态与签名提示词、剪贴板及匿名打开签名 HTML |
| `npm run build` | Passed | Demo 共 19 个预览，检查 51 个页面与资源文件。组件依赖齐全，README 未打包 |
| `npm run dev:static -- --port 0` | Passed | 通过本地 HTTP 打开 Demo、组件卡片与原页面，检查宽屏和窄屏预览 |
| Demo 迁移前后对照 | Passed | 同一 Chrome、390 × 844、DPR 1。8 张页面和 7 个原有组件文档分别截图并逐像素比对。首次发现搜索图标伸缩差异，修正后每对差异均为 0 像素 |
| 本地 Worker 与 Demo 实测 | Passed | 临时随机密钥登录，依次渲染 8 组画布。匿名签名 Today 正常加载 12 个组件依赖。相同签名访问 Settings、版本化组件、预览 JS 和 CSS、旧组件、工作台、组件 README 共 7 个路径均返回 401。无外站请求或页面异常 |
| `node --check`、`git diff --check` | Passed | 另查新增组件资产的行尾空白。无语法与空白错误 |
| lint、typecheck | Not Implemented | 仓库没有相应 npm 脚本 |
| 生产部署、其他浏览器和真实辅助技术 | Not Verified | 未部署。实际交互覆盖 Chrome，尚未在 Safari、Firefox、真机或屏幕阅读器上重复验证 |

各套件存在重叠，数量不相加。临时测试项目没有复制可选集成，没有把测试版本放入正式资产。

## 11. 剩余边界与结论

静态扫描仅检查能识别的引用。动态拼接的导入和资源地址需要额外验证。缓存画布展示静态快照，实际交互请使用 Components、原页面或原型。修改资产后需要重新构建并刷新。不同项目的源码独立维护，模板更新不会自动传播到旧项目。

**Stage 05 达到本地交付标准。** 已验证同一组件定义、真实预览、多页面复用、共享设计变量、文档级版本隔离和 Agent 复用顺序。没有进入 Stage 06。
