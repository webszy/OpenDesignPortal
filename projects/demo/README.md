# Demo · Daylist

Daylist 是一款虚构的个人任务规划工具。Alex 每天需要在工作和生活琐事之间安排时间。打开 Today 能看到下一件要做的事和今天的进度，想提前安排明天的任务时再去查看完整清单和日历。

这是 OpenDesignPortal 的示例设计项目。页面、插画、组件和交互逻辑都在本地，可用普通代码编辑器修改。人物和任务均为虚构。

## 先体验一次

按[快速开始](../../docs.md#2-quick-start)或[中文技术文档](../../docs.zh-CN.md)准备环境。在仓库根目录运行 `npm run dev:static`，打开终端打印的地址，选择 **Demo · Daylist**。

| Portal 入口 | 可以看到什么 | 对应源文件 |
| --- | --- | --- |
| PRD · `/demo/#prd` | 从 Alex 的使用场景跳到相关画板，查看原型验收步骤和视觉规范摘要 | [产品简报](prd/v1.0/daylist-brief.html) |
| Screens · `/demo/` | 8 张 390 × 844 静态稿。依次查看引导与空状态、今日清单与任务详情及新增、全部任务与日历、设置。选中分组后用 Fit All 比较组内页面 | [页面](preview/screens/)和[分组配置](preview/index.html) |
| Prototypes · `/demo/#prototypes` | 试用 Today 清单。勾选第一项，切到 Completed 再点一次撤销。用 Add task 添加一项，在 Pending 中找到它，此时进度为 2 of 7 | [页面](preview/prototypes/index.html)和[交互逻辑](preview/prototypes/checklist.js) |
| Components · `/demo/#components` | 试用 Icon、Button、Dialog、TabBar 四个原生组件，对照七个固定尺寸的视觉样例 | [预览](preview/components/)和[v1 实现](preview/assets/components/v/1/) |

各张静态稿展示独立状态。只有原型里的清单支持上述操作，刷新或点 Reset demo 即可恢复初始数据。没有账号、提醒服务或任务持久化。完整[设计规范](DESIGN.md)在仓库内阅读。

## 动手改一处设计

1. 打开 [today.html](preview/screens/today.html)，把 `Good morning, Alex` 改为自己的问候语。原型有独立的 HTML 和示例数据，静态稿的文字不会自动同步过去。
2. 在 [daylist.css](preview/assets/daylist.css) 查看 `.screen-body` 的内边距，在 [tokens.css](preview/assets/components/v/1/tokens.css) 查看主色 `--primary`。改共享样式后检查其他页面是否溢出，并复查组件预览。
3. 保持本地服务运行，在另一终端的仓库根目录执行 `npm run build`，刷新 `/demo/#screens/screens/today.html`。检查文字、图标和布局，再用 Git 比较源文件变化。不要手改 `dist/`。

**复用组件**　从 [Button 用法](preview/assets/components/v/1/button/README.md)和[真实示例](preview/components/v/1/button.html)开始。在 `preview/screens/` 下的页面保留以下版本引用各一次，按钮放在正文中。

```html
<link rel="stylesheet" href="../assets/components/v/1/styles.css">
<script type="module" src="../assets/components/v/1/index.js"></script>
<odp-button icon="plus" size="sm">Add task</odp-button>
```

优先用属性和样式变量调整。修改 [Button 实现](preview/assets/components/v/1/button/index.js)会影响同版本的使用者，请同时检查原型和引用页面。按钮触发弹窗的逻辑可参考原型。

**增加画板**　复制 `today.html` 为同目录的 `tomorrow.html`，修改标题、日期和任务。在 `preview/index.html` 的 `opendesignportal-pages` 中向 `screens` 追加下列条目，保留合法的 JSON 逗号。重新构建，在 03 Planning 查看新稿。

```json
{ "file": "screens/tomorrow.html", "label": "Tomorrow", "group": "03 Planning", "order": 9, "device": "mobile" }
```

## 开始自己的项目与分享

在仓库根目录执行 `npm run create-project -- my-app`，重新构建后打开 `/my-app/`。可以保留 Daylist 作为参考。详见[项目管理](../../docs.md#5-project-management)。本项目的名称和路径来自 [project.json](project.json)，请保留扩展字段。原始参考和 `preview/synced/` 中的既有导出保持只读。

如需 AI 协助，可让任意支持本地文件的 Agent 阅读[全局规则](../../AGENTS.md)、[项目规则](AGENTS.md)和[设计规范](DESIGN.md)，只修改目标项目，并汇报预览结果。手动编辑和本地预览无需 AI 或在线设计服务。

分享是可选的。静态构建包含工作树内各项目的预览、资源和 PRD。只公开 Demo 时，使用仅含 Demo 的独立副本构建，逐项检查产物后再按[部署说明](../../docs.md#14-deployment)操作。普通静态托管可直接访问文件，请勿放入私人内容。

## 素材与许可

图标来自本项目的 [SVG 路径](preview/assets/components/v/1/icon/paths.js)，应用标识和[插画](preview/assets/illustrations/)位于 [本地素材目录](preview/assets/)。字体使用系统字体栈，未分发字体文件。复用本仓库代码和配套文件时请保留 [MIT 许可及版权声明](../../LICENSE)。
