# OpenDesignPortal

一个前端开发基于openDesign搭建的UI展示面板。

我设计UI的原则是 AI First、Local First、Git First、Serverless First。

- 每个 App 位于 `projects/<app-name>/`，各自注册为独立的 OpenDesign 目录项目。
- 所有 App 共用一个 OpenDesignPortal。
- 仓库统一构建、统一部署。
- 只使用一个 Cloudflare Worker，用 Static Assets 托管 `dist/`。
- 设计预览使用原生 HTML、CSS 和 JavaScript。

`_template/` 是新项目脚手架，不是业务项目。`dist/` 由构建生成，不提交。

## 前端预览

![设计门户首页](./homePage.png)

![项目工作台的 Screens 视图](./portal.png)

## 目录

```text
.
├── README.md
├── AGENTS.md
├── .gitignore
├── package.json
├── wrangler.jsonc
├── worker/
│   ├── entry.js
│   ├── index.js
│   ├── session.js
│   └── share.js
├── components/
│   └── html-canvas/
│       ├── README.md
│       ├── html-canvas.js
│       ├── index.js
│       ├── renderer.js
│       ├── viewport-content.js
│       ├── cache-manager.js
│       ├── benchmark/
│       ├── styles.css
│       └── examples/
├── projects/
├── portal/
│   ├── index.html
│   ├── viewer.html
│   ├── viewer.js
│   ├── screen-prompt.js
│   ├── screen-label.js
│   ├── component-frame.js
│   ├── styles.css
│   ├── favicon.ico
│   └── assets/
├── shared/
│   ├── README.md
│   ├── design-systems/
│   ├── components/
│   ├── templates/
│   └── assets/
│       ├── icons/
│       ├── illustrations/
│       ├── images/
│       ├── fonts/
│       ├── animations/
│       └── sounds/
├── _template/
│   ├── README.md
│   ├── AGENTS.md
│   ├── DESIGN.md
│   ├── project.json
│   ├── references/
│   ├── prd/
│   │   └── v1.0/
│   │       └── version.json
│   └── preview/
│       ├── index.html
│       ├── screens/
│       ├── components/
│       ├── prototypes/
│       ├── assets/
│       └── marketing/
│           ├── app-store/
│           ├── google-play/
│           └── ads/
└── scripts/
    ├── build.mjs
    ├── catalog.mjs
    ├── create-project.mjs
    ├── dev.mjs
    ├── open-design-cli.mjs
    ├── prd-http.mjs
    ├── prd.mjs
    ├── preview-files.mjs
    ├── projects.mjs
    ├── publish.mjs
    ├── sync.mjs
    └── tests/
```

业务 App 放在 `projects/` 的直接子目录中。构建和全量同步通过各 App 的 `preview/index.html` 识别项目。

| 路径 | 用途 |
| --- | --- |
| `portal/` | 公司级设计预览门户的源文件 |
| `shared/` | 公司级规范、组件、模板和素材 |
| `_template/` | 新 App 的复制来源 |
| `projects/<app-name>/preview/` | 该 App 的可部署预览 |
| `projects/<app-name>/references/` | 原始参考，不参与构建 |
| `projects/<app-name>/prd/` | PRD 文档。正式版本放在 `v1.0/` 这类子目录。不参与 OpenDesign 同步，构建后列入工作台并复制到 `dist/` |
| `dist/` | 构建结果，门户在根，每个 App 在同名路径 |

## 命令

```bash
npm install
node scripts/open-design-cli.mjs
npm run create-project -- focus-timer
npm run sync -- focus-timer
npm run build
npm run dev
```

使用 pnpm 时，在仓库根目录运行 `pnpm run sync -- <app-name>` 同步该 App，再运行 `pnpm run build` 刷新工作台目录。

| 命令 | 行为 |
| --- | --- |
| `create-project -- <app-name>` | 在 `projects/<app-name>/` 从模板创建 App，按该目录查找或注册 Folder-backed Project，把 ID 保存到 App 的 `project.json`。重复执行会核对绑定。已有工作台也可用同一条命令绑定。 |
| `sync -- <app-name>` | 同步指定 App 的 HTML 和所需静态资源。 |
| `sync` 或 `sync -- --all` | 暂存并验证全部 App，通过后统一替换各项目的同步产物。 |
| `build` | 从本地预览生成 `dist/`、门户和设计预览工作台，写入设计资产清单，并检查页面链接和资源引用。 |
| `dev` | 构建后启动本机 Worker，支持登录和签发本机分享链接。 |
| `dev:static` | 仅预览本地静态文件，无登录及分享服务。 |
| `deploy` | 从本地预览构建，然后执行 `wrangler deploy`。 |
| `publish` 或 `publish -- <app-name>` | 先同步全部或指定 App，再构建并部署整个门户。任一步失败即停止。 |

项目名使用小写英文和连字符，例如 `focus-timer`。`html-canvas` 和 `assets` 是 Portal 的公共资源目录，不能用作项目名。已有目录只绑定，不覆盖。本次新建的目录在注册失败、且还没有 `project.json` 或 `.opendesignportal-binding.json` 时会删除。导入已经完成但配置没写完时保留目录，同一命令可以重试。项目 ID 属于注册时的 OpenDesign 实例，脚本通过项目详情核对目录绑定。

设计改动完成后，先运行单项目同步，再用 `npm run dev` 检查工作台、设计页和静态资源。提交 `project.json`、设计源文件和 `preview/synced/`（含生成清单）。CI 的 build、dev 和 deploy 都可以在没有 OpenDesign 的环境运行。仅在明确要求发布时执行 deploy 或 publish。

## 预览地址

在仓库根目录运行 `pnpm run dev`，打开终端打印的地址。服务默认监听 `127.0.0.1:8787`，默认端口被占用时会选择空闲端口。用 `pnpm run dev --port 8000` 可以指定端口。

本地目录地址会补上结尾斜线，HTML 页面可通过带或不带 `.html` 的路径打开。设计有更新时，在另一个终端运行对应项目的同步命令和 `pnpm run build`，再刷新浏览器。先按「密码」一节设置本机 `.dev.vars`。`npm run dev` 使用本机 Worker 签发链接，保留当前本机地址和端口。`npm run dev:static` 适用于无需登录的纯静态预览，复制分享链接需要 Worker。线上 HTML 地址遵循 `wrangler.jsonc` 中的 `auto-trailing-slash` 规则。

门户在站点根路径，App 在自己的路径下：

```text
/
/focus-timer/
/focus-timer/screens/home.html
```

预览页面用相对路径。不要在预览 HTML 里引用 `shared/`、`references/` 或其他 App。需要公共素材时，把选中的文件复制到该 App 的 `preview/assets/`。

门户卡片主标题来自 `project.json` 的 `name`，没有 `name` 时用 `slug`。`slug` 显示在名称下方。卡片不显示 `desc`。预览地址使用 `slug`，不随 `name` 改变。卡片右侧是蓝色的「打开预览」和它右边的图标。`<title>` 仍用作项目工作台的页面标题。图标会使用 `preview/assets/` 中第一个存在的 `icon.svg`、`icon.png`、`icon.webp`、`app-icon.svg` 或 `app-icon.png`。

构建会扫描 `preview/`、同步清单和 App 根目录的 `prd/`，生成设计资产清单，并把 `portal/viewer.html` 写成每个项目的预览工作台。所有项目共用这一套 Viewer。打开项目后默认进入 Screens。

Screens 左侧的 Page Groups 列出各组及页面数，可折叠。打开时选择清单顺序中的第一个有效组。Portal 只把当前组的 Screen HTML 转成 Artboard 交给 `components/html-canvas/`。切组时销毁上一组的画布，单页组以 100% 水平居中显示，多页组按宽度适配，并回到顶部。全屏 Loading 统计首屏可见页面，画布发出首次有效绘制的 `ready` 事件后收起。Screens 默认使用 `cached` 模式，每行 4 个画板。可见的设计页通过原生 HTML-in-Canvas 生成完整位图，随后释放 iframe。平移和缩放复用位图。滚轮、触控板和原生滚动条可连续浏览后续行。Ctrl 或 Command 加滚轮缩放，工具栏提供 Fit All、重置视图和打开原页面。Fit All 旁的 Copy URL 复制下拉框当前选中的 Screen。每个 Screen 标题栏右上角的 AI 按钮打开该画板的提示词弹窗。弹窗的 Copy URL 和 Copy Prompt 使用同一张设计稿的签名 HTML 链接，有效期 24 小时。浏览器没有该 API 时，Viewer 改为按设备尺寸排列 iframe，按钮仍在每张卡片的标题栏右侧。组件只接收 Artboard 和可选的操作按钮，不读取清单，也不知道栏目或提示词内容。Portal 负责读清单和映射。可复制的说明在 `components/html-canvas/README.md`。`examples/` 与 `benchmark/` 供本地验证和性能对照。

Prototypes 只用一个 iframe 打开原型入口。未配置时入口是 `prototypes/index.html`。`opendesignportal-pages` 里的字符串 `prototype` 可以指定另一个已经存在的 HTML，例如 `{ "prototype": "prototypes/index.html" }`。工作台也可以写 `<meta name="opendesignportal-prototype">`，项目配置优先。指定的文件不存在时这一栏为空，不会改去打开其他原型。单独放一个 `prototypes/purchase.html` 不会变成入口。

Components 是组件预览列表。每个 HTML 单独一张白色卡片，标题栏显示组件名称、实际尺寸和「在新窗口打开」，卡片内用 iframe 渲染组件。在 `opendesignportal-pages` 里同时写上 `width` 和 `height` 时，预览使用这组尺寸。只写一边或没写时，宽度是 390px，高度在加载后测量组件根元素，并在内容变化时更新。预览区上下各留 16px，留白在卡片上。图片、视频和 PDF 仍用文件列表，排在卡片下面。没有文件时显示空状态。

App Store、Google Play 和 Ads 是文件列表。列表显示名称和类型，按子目录分组，点击后在新窗口打开。没有文件时显示空状态。

PRD 排在 Screens 之前，打开项目后默认仍进入 Screens。每个项目的 `prd/` 可以按版本分子目录，例如 `prd/v1.0/`、`prd/v1.1/`。每个版本保存自己的完整文档、附件和页面依赖，构建时自动发现，并按版本号从新到旧排列，`v1.10` 在 `v1.9` 之前。可选的 `version.json` 提供版本号、发布日期和变更说明；没有它时用目录名作为版本号，日期和变更说明留空。工具栏右上角可以选择版本，默认打开最新版本并标为 Latest，只有一个版本时也显示版本号。地址可以用 `?version=v1.0#prd` 打开指定版本。还没有放进版本目录的文件保持原位，作为 Legacy 展示。

HTML 在主区域的 iframe 里阅读。一个版本里优先打开该版本的 `index.html`，没有它时打开第一份 HTML；有多份 HTML 时可以切换。Legacy 文档仍优先打开 `prd/index.html`。iframe 保留文档自己的样式、目录、图片和交互，不限制成手机尺寸，版本内的相对路径保持不变。Markdown、PDF、Word、Excel、TXT 等其他文件沿用文件列表，显示原始文件名、类型、图标、大小和下载按钮。点击文件名或下载按钮会下载原文件，不在页面里预览。HTML 和其他文件同时存在时，文档在上，附件列表在下。没有文件时显示空状态。CSS、JavaScript、图片和字体随页面复制，但不列入文档或附件。`version.json` 只作为版本信息，不列入文档。这些文件和依赖都走门户原有的密码保护，未登录时直接访问也不会返回内容。同步命令不读取、不覆盖 `prd/`。

项目根目录可用 `screens.config.js` 默认导出 Screens 数组。组的顺序取决于成员在清单中首次出现的位置。组内页面默认按配置数组顺序展示；未指定顺序的页面排在其后，再按文件名中的版本号排列。`group` 可指定页面组，优先于页面的 `opendesignportal-group` 元数据。两者都省略时，优先使用 `screens/` 下的一级子目录；平铺的 `home.html`、`home_v2.html`、`home_v10.html` 归入 `home` 组。其他独立页面各自成组。每项用 `file` 指定页面，可用 `annotations` 配置多个注释点，字段为百分比坐标 `x`、`y` 和文字 `text`。构建时此数组优先于内联的 `screens`。其他页面配置来自工作台 `preview/index.html` 里的 `opendesignportal-pages`。没有配置时，名称用文档标题或文件名，分组用子目录，设备默认是 Mobile；路径里的 `tablet` 或 `desktop` 会选择对应尺寸。Components 可以在同一条配置里写 `width` 和 `height` 来固定预览尺寸，高度可以小于一屏。可选的 `opendesignportal-default` 仍记录默认页面，但不会只打开这一页。工作台 `preview/index.html` 不会放进画布。

分类可以用 hash 打开。`/<app-name>/#screens` 打开第一个页面组。`/<app-name>/?group=home#screens` 打开 Home 版本对比。`/<app-name>/#screens/screens/home_v2.html` 会定位到包含该文件的组，并选中这一页。组链接可刷新或通过浏览器历史恢复。`#prd` 打开最新 PRD。`?version=v1.0#prd` 打开指定版本。`#prd/prd/index.html` 选中 Legacy 中的一份 HTML，`#prd/prd/v1.0/index.html` 选中该版本中的一份 HTML。`#preview` 等同于 `#screens`。需要导出的页面仍保留原来的公开地址，同名的不同设计分别列入清单。

| 路径 | 清单分组 | 工作台分类 |
| --- | --- | --- |
| `prd/`（App 根目录） | prd | PRD |
| `screens/` | screens | Screens |
| `prototypes/` | prototypes | Prototypes |
| `components/` | components | Components |
| `marketing/app-store/` | app-store | App Store |
| `marketing/google-play/` | google-play | Google Play |
| `marketing/ads/` | ads | Ads |
| 其他 HTML | screens | Screens |

可列入入口的文件是 HTML、SVG、常见位图、MP4、WebM 和 PDF。分类目录之外只列入 HTML。`.gitkeep` 不会部署。工作台页面 `preview/index.html` 不列入文件列表。

### Walk Earn 页面组性能记录

2026-12-10 在本机用 Chrome 158.0.8127.108 无头模式、1440 × 900 视口、DPR 1 和原生 HTML-in-Canvas 测试。12 个设计页面生成 11 个组，默认组为开屏页，`home` 组包含 `home.html` 和 `home_v2.html`。

| 测量项 | 优化前 · 全部页面 | 优化后 · 默认开屏页 | 优化后 · Home 两个版本 |
| --- | ---: | ---: | ---: |
| 活跃设计 iframe | 12 | 1 | 2 |
| 渲染进程 RSS 合计（MiB） | 815.1 | 541.1 | 617.5 |
| 导航至首次有效 Canvas 绘制（ms） | 406.8 | 68.8 | 156.0 |
| 平移、缩放期间帧率（帧/秒） | 9.4 | 60.0 | 18.1 |
| 帧间隔 P95（ms） | 133.3 | 16.7 | 66.8 |

每列独立启动 5 次浏览器，取各指标的中位数。使用本机静态服务和全新浏览器配置，从导航开始计时至组件发出 `ready`。收起 Loading、重置到 80% 缩放并回收 JS 垃圾后，采样该 Chrome 实例所有 renderer 进程的常驻内存。按住画布空白区，在 120 个 `requestAnimationFrame` 间隔中连续平移，每 5 帧交替滚轮放大或缩小。帧率取自实际帧间隔，包含设计页自身的动画开销。

在本地 Worker 中逐组核对了 Canvas 和后备 iframe 视图。首次导航只请求开屏设计，切换时旧 iframe 脱离文档并失去浏览上下文。连续切组后只有最终组更新进度。Home 的两个版本同时可见，原有页面深链、浏览器前进后退、Copy Prompt 和签名 HTML 地址均已通过浏览器验证。

### HTML-in-Canvas 兼容性和限制

- Chrome 157 及以上默认提供该 API。Chromium 147–156 和 Brave Stable 需要打开 `chrome://flags/#canvas-draw-element`。其他浏览器没有该 API，Screens 改为 iframe 排列。
- 画布同时写 `layoutsubtree` 和 `content="drawable"`。每个被绘制的元素是 canvas 的直接子节点，并带 `drawable`。Chrome 157 使用后面这一组；更早的 Chromium 只认识 `layoutsubtree` 和直接子节点。
- 绘制发生在 `paint` 事件里。平移、缩放、尺寸变化和 iframe 加载各调用一次 `requestPaint()`。`paint` 回调里不会再调用 `requestPaint()`。
- 平移和缩放写在 Canvas 变换上。iframe 保持清单里的 CSS 视口，媒体查询按这个尺寸计算。不把目标宽高和缩放变换叠在一起。
- 高分屏优先用 `ResizeObserver` 的 `device-pixel-content-box` 设置画布位图。不支持时用内容框乘 `devicePixelRatio`。`paint` 里先重置上下文，再用 `setTransform(zoom, 0, 0, zoom, pan * dpr)`，并在 `world * dpr` 处绘制。zoom 为 1 时，这和公开示例的设备像素网格一致。本环境没有用 Chrome 核对实际像素比例。
- Chrome 155 起，2D `drawElementImage()` 返回 `undefined`，命中测试由浏览器同步。更早的实现可能返回 `DOMMatrix`，只有这时才写入元素的 `transform`。
- 快照不包含跨域 iframe、跨域图片、`url()`、SVG `use`、系统颜色、已访问链接、拼写标记、待定自动填充和子像素抗锯齿。源元素自己的 CSS transform 不参与绘制。溢出按 border box 裁切。`display: none` 没有盒子，不能绘制。
- 元素在布局上叠在画布原点，看到的位置来自绘制变换。滚轮缩放只能收到画布所在文档里的 wheel。事件进入 iframe 内部文档时，父页面看不到，页面自己会滚动。空白画布、页面名称和中键可以平移。第一次绘制时如果还没有快照，`drawElementImage()` 会抛错；下一次重绘来自加载、尺寸变化或操作，不来自 `paint` 回调。

## 密码

全站共用一个密码，没有用户名、数据库或第三方登录。Worker 校验密码，通过后写入 HMAC Cookie，默认 30 天。Cookie 为 `HttpOnly`、`Secure`、`SameSite=Lax`、`Path=/`。已登录成员可以为构建清单中的单个 Screen 签发 24 小时链接。持有人（包括 Coding Agent）可通过 GET 或 HEAD 读取该设计稿，链接可转发。构建从 Screen 的引用中收集同项目的脚本、样式、图片、字体、媒体和动画数据，列入公开清单。PRD 整个目录、附件、Portal、组件及原型 HTML 继续需要登录。私有及分享页面使用 `Cache-Control: private, no-store`，分享页面使用 `Referrer-Policy: no-referrer`。

Worker 使用以下服务端配置。前两项必填，第三项用于签发和验证分享链接。

- `PORTAL_PASSWORD`：共享密码。
- `SESSION_SECRET` 用于会话 Cookie 的签名，是一段 Base32 随机串。
- `SHARE_SECRET` 使用独立的高强度随机密钥。轮换后，已有分享链接立即失效。单条分享链接到期前指向该地址当前发布的版本。

Cookie 的中间段是当前密码的 HMAC。修改 `PORTAL_PASSWORD` 或 `SESSION_SECRET` 后，已经发出的 Cookie 会立即失效，不需要清理数据库。密钥通过 Cloudflare Secrets 生效，不需要为了改密码重新部署代码。本次没有执行 `wrangler secret put`，也没有部署。

在仓库根目录生成 `SESSION_SECRET`。下面的命令读取 32 字节随机数，按 Base32 打印一行（56 个字符，末尾的 `=` 是填充）。把这一整行写入 `.dev.vars`，或在 `wrangler secret put SESSION_SECRET` 的提示里粘贴。

```bash
python3 -c 'import os,base64; print(base64.b32encode(os.urandom(32)).decode())'
```

本地在仓库根目录新建 `.dev.vars`，按以下名称填写本机专用值。这个文件已在 `.gitignore` 中，不要提交：

```bash
PORTAL_PASSWORD=
SESSION_SECRET=
SHARE_SECRET=
```

然后运行 `npm run dev`，用本机共享密码登录即可测试分享。

线上，在仓库根目录执行。命令会交互询问，不要把值写进命令行，也不要写进仓库：

```bash
npx wrangler secret put PORTAL_PASSWORD
npx wrangler secret put SESSION_SECRET
npx wrangler secret put SHARE_SECRET
```

修改密码时再次执行第一条。要让已登录的人全部退出，改密码或改 `SESSION_SECRET` 都可以。页面右上角的「退出」会清掉当前浏览器的 Cookie。

登录接口使用 Cloudflare Rate Limiting 绑定 `LOGIN_LIMIT`：每个 `CF-Connecting-IP` 每 60 秒 10 次。这是账号级计数，不是 Worker 进程内存。绑定缺失或调用失败时，登录会被拒绝，已有的有效会话仍可访问。限制写在 `wrangler.jsonc`，改动要随下一次部署生效。

`assets.run_worker_first` 为 `true`，进入站点的请求先经过 Worker。`workers_dev` 设为 `false`，`preview_urls` 设为 `false`，这份配置不发布 workers.dev 和 Preview URL。自定义域名不写入 `wrangler.jsonc`。

## 部署范围

Worker 名称是 `OpenDesignPortal`。`worker/entry.js` 载入构建生成的分享清单并调用 `worker/index.js`。清单位于 `worker/.generated/`，静态文件位于 `dist/`。设计稿通过脚本动态拼接文件名时，可以在 Screen 中用相对路径的 preload 明确列出依赖。

构建写入 `robots.txt` 和 `_headers`。`_headers` 为全部路径加上 `X-Robots-Tag: noindex`。`npm run deploy` 构建完成后直接执行 `wrangler deploy`。密码密钥需要按上一节单独写入，部署本身不会读取 `.dev.vars`。

不会进入 `dist/` 的内容：`DESIGN.md`、`AGENTS.md`、`README.md`、`project.json`、`references/`、`shared/`、`.od/`、环境变量和密钥，以及 `components/html-canvas/examples/`。构建只复制组件根目录的运行时 JS 模块和 `styles.css`。

Cloudflare Workers Builds 连接本仓库时：

- 构建命令：`npm run build`
- 部署命令：`npx wrangler deploy`
- 根目录：仓库根目录

这是一次统一部署。任意 App 的预览变更都会重新构建整个门户。线上访问由 Worker 校验。登录需要 `PORTAL_PASSWORD` 和 `SESSION_SECRET`，启用分享还需要 `SHARE_SECRET`。

## OpenDesign

在 OpenDesign 中打开具体的 App 目录，例如 `projects/<app-name>/`。

OpenDesign 会优先读取项目根目录的 `DESIGN.md`。模板把规范放在 App 根目录，把可运行的预览放在 `preview/`。

项目目录里的 OpenDesign 文件要提交，包括 `.od/`、`.od-manifest.json`、`.od-frames/` 和 `*.artifact.json`。不要手改这些文件。daemon 的数据库、缓存和运行配置不提交。`project.json` 是本仓库的注册记录，可以提交。

### CLI 与连接

运行 `node scripts/open-design-cli.mjs` 可离线查看选中的启动路径和版本，并检查本机 `project --help`、`files --help`、`export --help` 所列的能力。版本来自该入口向上找到的安装包 `package.json`。本机启动器活动版本为 0.27.3。`/Applications` 里的应用包可能更旧。

脚本优先使用 `OPEN_DESIGN_CLI` 或 `OD_BIN`。未设置时检查 PATH 中的 `od`，并跳过 macOS 系统命令 `/usr/bin/od` 和 `/bin/od`。随后读取启动器 `runtime.json` 的活动版本，使用该版本 payload 里的 `daemon-cli.mjs`，再回退到 `/Applications` 和用户 Applications 里的应用包。

```bash
export OPEN_DESIGN_CLI="$HOME/Library/Application Support/Open Design/launcher/channels/stable/namespaces/release-stable/versions/0.27.3/payload/Open Design.app/Contents/Resources/app/prebundled/daemon/daemon-cli.mjs"
```

`create-project` 和 `sync` 只调用官方 CLI。用户已设置的 `OD_DAEMON_URL` 和 `OD_SIDECAR_CLIENT_ENDPOINT` 会原样传给子进程。两者都未设置时，脚本查询桌面 Daemon 的 sidecar 状态，把当前本地 HTTP 地址和 socket 传给 CLI。桌面 Daemon 使用动态端口。sidecar 没有返回地址时，CLI 使用它自己的默认地址 `http://127.0.0.1:7456`。目录导入的桌面令牌由 CLI 通过 sidecar 申请。令牌缺失、连接被拒绝或短超时会重试几次。连接在请求发出后中断时不重试，并保留绑定暂存，避免再次 `import-folder`。

`import-folder` 每次都会新建项目。注册前按 `metadata.baseDir`、`metadata.userWorkingDir`、`metadata.linkedDirs` 和 `resolvedDir` 查找当前目录。已有唯一匹配则复用该 ID。匹配到多个 ID 时停止，并要求在 `project.json` 写明 `openDesignProjectId`。

项目与文件操作使用以下六条命令。[官方 CLI 源码](https://github.com/nexu-io/open-design/blob/main/apps/daemon/src/cli.ts)


```text
od project list --json
od project info PROJECT_ID --json
od project import-folder PATH --name NAME --json
od files list PROJECT_ID --json
od files read PROJECT_ID FILE_PATH
od export FILE_PATH --project PROJECT_ID --format html --out OUTPUT_PATH
```

### 导出与预览

- 位于 `preview/` 且静态依赖都能在其中解析的 HTML 直接使用原件。项目其他位置的独立 HTML 与所需依赖按项目相对路径复制，例如 `screens/home.html` 会出现在 `preview/synced/screens/home.html`。
- 其余页面使用官方 HTML export。必要的相对资源优先从已核对的目录读取，缺失的资源通过 `files read` 以二进制写入暂存文件。同步核验 HTML、CSS 和脚本中可静态解析的资源引用。对于通过 JavaScript 动态计算资源路径的设计，把页面与素材一起放在 `preview/` 的对应层级，并在浏览器中验证交互。
- `preview/synced/` 由脚本维护。同步会检查其中的生成清单和文件摘要。如果该目录已有手写文件，先把原件移到设计目录。工作台、`references/`、项目配置和 OpenDesign 元数据均排除在同步设计列表之外。
- 同步与注册使用项目锁。暂存和替换位于同一文件系统。单项失败时保留上一批预览。文件新增、变更与删除会反映在下一次成功的同步和构建中。
