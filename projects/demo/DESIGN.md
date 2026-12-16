# Daylist

本文件是 `demo` 的设计规范。界面文案使用英文。这是 OpenDesignPortal 的公开演示项目，包含示例需求、静态界面、组件、交互原型和 Design-to-Code 预览，不包含后端、账号或真实任务存储。

## 产品定位

Daylist — Make room for what matters.

一款简单、轻量、舒适的个人任务工具，用来记录每日任务、查看待办，并让一天的安排保持清晰。

## 目标用户

想用一个安静的列表管理个人事务的人。演示人物 Alex Lin、联系人 Maya 和任务数据均为虚构示例。

## 设计原则

- 现代极简。参考 Linear、Things 3 和 Apple Reminders 的清晰程度，不复制其中任何一件产品的界面。
- 一个画面只强调当前任务。标题、进度和列表的层级必须能在一扫之间分开。
- 大面积使用 Background 和 Surface。强调色只用于当前选择、主按钮、进度和进行中的操作。
- 不使用大面积渐变、玻璃拟态、纹理或装饰性插画细节。
- 不使用持续动画和定时器。状态栏时间固定为 9:41。
- 每个 Screen 是独立 HTML。每个 Component 只展示组件本身。

## 色彩系统

| Token | 值 | 用途 |
| --- | --- | --- |
| Primary | `#6366F1` | 主按钮、选中项、进度、当前 Tab、链接式操作 |
| Primary Soft | `#EEF2FF` | 选中芯片、插画底、Primary 的浅底 |
| Background | `#F8F9FC` | 页面背景 |
| Surface | `#FFFFFF` | 卡片、列表、输入框、TabBar |
| Text Primary | `#18181B` | 标题和正文 |
| Text Secondary | `#71717A` | 日期、辅助说明、未选中 Tab |
| Border | `#E4E4E7` | 卡片、输入框、分割线 |
| Success | `#22C55E` | 已完成勾选 |
| Danger | `#EF4444` | 高优先级和删除 |
| Danger Soft | `#FEF2F2` | 高优先级徽章底 |
| Neutral Soft | `#F4F4F5` | 低优先级徽章底、分段控件轨道 |

不新增其他彩色。分类不使用独立色点。

## 字体系统

使用系统界面字体，不加载网络字体：

`-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif`

| 样式 | 字号 / 行高 | 字重 | 用途 |
| --- | --- | --- | --- |
| Large title | 34 / 40 | 700 | 页面主标题。字距 `-0.03em` |
| Title | 22 / 28 | 700 | Onboarding 产品名、空状态标题 |
| Body | 16 / 22 | 600 | 任务标题、按钮 |
| Body regular | 16 / 22 | 400 | 说明文字 |
| Caption | 13 / 18 | 600 | 日期、分组、元信息 |
| Micro | 12 / 16 | 600 | 优先级徽章、日历星期 |

## 间距与布局

基准是 4 的倍数。页面左右内边距 20px。进度卡片内边距 12px 16px。任务行内边距 8px 14px。同组任务间距 8px。分组标题上边距 14px。Today 把六条任务和悬浮按钮放在同一屏里，所以进度卡片和任务行比普通卡片更紧。

Screen 画板固定为 390 × 844 CSS px。页面根节点使用这个尺寸，不用 `100vh`。内容用纵向 flex 排进这个画板，底部栏贴底。超出的内容不使用持续滚动动画；设计稿本身必须放进 844px 内。

状态栏高 54px。有 TabBar 的页面，TabBar 高 83px，其中含底部 Home Indicator。没有 TabBar 的页面，Home Indicator 单独放在底部 34px 区域内。

## 圆角与阴影

基础圆角是 16px，用于卡片、输入框、主按钮和悬浮按钮。

| 元素 | 圆角 |
| --- | --- |
| 卡片、输入框、主按钮、悬浮按钮 | 16px |
| 分段控件内的选中块 | 12px |
| 优先级徽章、勾选圆、头像 | 全圆 |

阴影只使用一层轻阴影：

`0 1px 2px rgba(24, 24, 27, 0.04), 0 8px 20px rgba(24, 24, 27, 0.04)`

主按钮和悬浮按钮可以额外使用 Primary 的浅投影：`0 8px 20px rgba(99, 102, 241, 0.28)`。不做多层投影。

## 图标规范

线性图标。24 × 24 视口，描边 1.75px，圆角端点和连接。默认颜色是 Text Primary，未选中 Tab 是 Text Secondary，选中 Tab 和主操作是 Primary。图标是本地 SVG，不使用图标字体或外部 CDN。

## 组件规范

组件 HTML 只包含组件本身，不使用整页高度，不设置 `100vh` 或 `min-height`。

| 组件 | 文件 | 尺寸 | 规则 |
| --- | --- | --- | --- |
| TabBar | `components/tabbar.html` | 390 × 83 | Today、Tasks、Calendar、Settings。演示件选中 Today |
| TaskItem | `components/task-item.html` | 350 × 59 | 勾选、标题、时间和分类、优先级徽章 |
| Checkbox | `components/checkbox.html` | 148 × 32 | 并排展示未完成和已完成 |
| PrimaryButton | `components/primary-button.html` | 350 × 52 | 实心 Primary，白色 16px 标签 |
| ProgressCard | `components/progress-card.html` | 350 × 86 | 完成数和 4px 进度条 |
| PriorityBadge | `components/priority-badge.html` | 248 × 28 | High、Medium、Low 三个徽章 |
| EmptyState | `components/empty-state.html` | 350 × 316 | 插画、两行说明、添加按钮。不含页面框架 |

勾选圆直径 22px，描边 1.5px，颜色 `#D4D4D8`。1.5px 的 Border 贴在 Surface 上几乎看不见，所以空心勾选不用 Border。已完成填充 Success，内部是白色对勾。

优先级徽章：

- High：Danger 字色，Danger Soft 底
- Medium：Primary 字色，Primary Soft 底
- Low：Text Secondary 字色，Neutral Soft 底

## 交互规范

静态页面展示独立的设计状态，列表中的任务为各场景选取的样例，不保存任务。按钮、输入框和筛选器表达结构与选中态，不连接后端。

- Today 的悬浮按钮是 56px 的 16px 圆角方钮，位于 TabBar 上方右侧 20px。
- All Tasks 的筛选选中 All。
- Add Task 展示一条已填好的示例，而不是空表单。
- Calendar 中，有任务的日期在数字下显示 4px 圆点。选中日期是 Primary 实心圆。
- 删除使用文字按钮，不用大面积红色块。

### Today 交互原型

`preview/prototypes/index.html` 单独演示当天任务的添加、完成、撤销和筛选。起始数据与 Today 一致。通过 v1 Dialog 添加任务，只填写标题，默认归入 Personal，优先级为 Medium。原型复用页面样式和组件，允许窄屏重排。刷新或选择 Reset demo 即恢复初始状态。静态稿里的完整表单、日历和设置不属于这一交互流程。

## 平台适配规范

所有 Screen 按 390 × 844 的手机画板设计，并在工作台中标记为 mobile。组件按上表的实际尺寸预览，不拉成整屏。

页面只引用本 App `preview/` 内的相对路径。样式表是 `preview/assets/daylist.css`。插画、Logo 和图标放在 `preview/assets/`。
