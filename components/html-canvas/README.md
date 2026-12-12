# HTML Canvas

把多个同源 HTML 页面画进同一个 Canvas。这个目录不依赖 OpenDesignPortal、OpenDesign、Cloudflare 或某种清单格式。复制整个 `html-canvas/` 目录即可在别的静态页面里使用。

渲染使用浏览器原生 HTML-in-Canvas。不使用 html2canvas，也不使用其他 Canvas 框架。

`examples/basic.html` 只给本地打开验证。不要把它放进正式站点导航，也不要把它复制进生产构建。

## 引入

页面需要一个自定义元素，并引用本目录的样式和入口。样式只作用于 `html-canvas`，不改宿主页面上的其他元素。

```html
<link rel="stylesheet" href="./components/html-canvas/styles.css">
<html-canvas id="viewer"></html-canvas>
<script type="module">
  import "./components/html-canvas/index.js";
</script>
```

`index.js` 会注册 `<html-canvas>`。底层函数在 `renderer.js`。不使用自定义元素时，可以直接调用 `createHtmlCanvas(container, artboards)`。容器需要有尺寸。

## 最小示例

```html
<html-canvas id="viewer"></html-canvas>
<script type="module">
  import "./components/html-canvas/index.js";

  const viewer = document.querySelector("#viewer");
  viewer.setArtboards([
    {
      id: "home",
      name: "Home",
      src: "./screens/home.html",
      width: 390,
      height: 844,
    },
    {
      id: "wallet",
      name: "Wallet",
      src: "./screens/wallet.html",
      width: 390,
      height: 844,
    },
  ]);
  viewer.fitWidth();
</script>
```

同目录的 `examples/basic.html` 就是这个调用。`setArtboards()`、`fitWidth()` 和 `fitAll()` 均可在连接前调用。组件获得有效尺寸后执行适配。

本地打开示例时，用一个静态服务器把 `examples/` 作为页面目录，这样 `./screens/home.html` 是同源地址。直接用 `file://` 打开时，浏览器通常不允许把本地 HTML 画进 Canvas。

## Artboard

```javascript
{
  id: "home",
  name: "Home",
  src: "./screens/home.html",
  width: 390,
  height: 844,
  description: "Optional caption shown under this screen.",
  x: 0,
  y: 0
}
```

| 字段 | 说明 |
| --- | --- |
| `id` | 稳定标识。省略时用 `src`。重复的 `id` 会丢掉后面一条。 |
| `name` | 画在页面上方的名称。 |
| `description` | 可选。画在页面下方，12px，最多两行，超出省略。空白会折叠，超过 240 个字符会截断。空字符串不占高度。字号不随缩放改变，平移时跟着页面走。 |
| `src` | 同源相对地址。允许 `./` 开头。拒绝绝对 URL、`//`、以 `/` 开头的路径、`..` 和查询串。 |
| `version` / `sourceVersion` | 可选的内容版本，例如构建摘要。相同地址的 HTML、字体、样式或图片发生变化后，宿主可以更新版本或显式刷新。 |
| `width` / `height` | CSS 像素。小于 200 或大于 4000 时分别回退到 390 和 844。 |
| `x` / `y` | 可选。两个都是有限数字时按给定坐标放置。自动布局间距 64px。默认每行 4 个，可配置 `columns`、`rowGap` 和 `columnGap`。名称栏高 28px，与页面间隔 6px，布局为这两项留出 34px。有说明时，页面下方再留出 8px 间隔和 36px 文字区。自动排列从原点开始，不绕开已经写了坐标的画板。 |

`src` 无法通过检查时状态为 `error`，画板内显示加载错误。

## 公开 API

自定义元素：

| 方法 | 行为 |
| --- | --- |
| `setArtboards(artboards)` | 按 ID 对齐画板。源、内容版本和渲染尺寸相同的画板复用已有缓存。用户还没拖动或缩放时会重新 Fit。 |
| `getArtboards()` | 返回副本：`id`、`name`、`src`、`width`、`height`、`x`、`y`、`status`、`resourceState`。有说明时带 `description`。`status` 是 `loading`、`ready` 或 `error`。 |
| `fitWidth()` | 根据布局宽度适配可用空间并回到顶部。初始视图使用此模式。 |
| `setLayout(options)` | 更新列数、间距及 `overscanRows`。保留有效的内容位图。 |
| `fitAll()` | 按全部画板及标题的边界适配当前容器，通常四周至少留 48px，最高放大到 3 倍。需要总览时可以缩到 0.5 倍以下。 |
| `setZoom(zoom)` | 以当前视口中心缩放。 |
| `refreshArtboard(id)` | 让单个画板失效。如果位于视口中就重新加载，否则推迟到下次进入。 |
| `getStats()` | 返回模式、iframe 挂载数、待处理数、命中与未命中、位图尺寸估算、淘汰与绘制计数。自定义元素销毁后返回 `null`。 |
| `getZoom()` | 当前缩放。 |
| `resetView()` | 缩放回到 1，并把内容原点放到内边距处。 |
| `select(id)` | 用描边标出一块画板。可选。 |
| `setActions(actions)` | 在每块画板名称栏右上角挂上宿主提供的按钮。按钮在画布外的覆盖层里，跟随平移，尺寸不随缩放改变，点击不开始拖动。`create(artboard)` 返回一个元素。不传或传空数组时没有按钮。组件不处理按钮点击。 |
| `destroy()` | 断开观察器、定时器和事件，移除 Canvas。元素还在文档里时，之后再调用 `setArtboards()` 会重新挂载。 |

事件：

- `view`：`detail` 为 `{ zoom, panX, panY }`。
- `status`：某一块画板的加载结果，形状与 `getArtboards()` 的一项相同。
- `loadingstart`：一轮画板加载开始。`detail` 为 `{ total, loaded, failed, settled, indeterminate }`。`loaded` 是已成功的数量，`failed` 是失败数量，`settled` 包含完成、失败和 Live 主动延后的占位数量。`total` 为 0 时 `indeterminate` 为 true，这时没有可显示的百分比。
- `loadingprogress`：首屏范围或其合成进度变化时派发，形状与 `loadingstart` 相同。单块失败计入 `failed`，不阻止其余画板。
- `ready`：视图已有有效尺寸，当前可见画板的内容或错误提示已完成一次合成。`total` 统计当前视口中的画板。Live 总览达到实例上限时，`deferred` 记录有固定占位的数量，也计入 `settled`。形状与 `loadingstart` 相同。
- `error`：单个 HTML 请求有 20 秒时限。首屏绘制进度连续 21 秒没有变化时触发此事件。`detail.reason` 为 `"timeout"`，其余字段与 `loadingstart` 相同。已经失败的画板保持各自的错误状态。
- `unsupported`：当前浏览器没有 HTML-in-Canvas。组件不会自己改成 iframe 列表。

宿主可用这些事件显示首次加载层。滚动进入未缓存区域时，组件在设计页位置绘制静态骨架，同时在对应标题上标记 `aria-busy`。替换画板或调用 `destroy()` 会结束上一轮加载，旧的 iframe 回调不会再改进度。

`renderer.js` 的 `createHtmlCanvas(container, artboards, options)` 返回同样的操作，外加 `canvas`。`options` 可以带 `selectedId`、`ariaLabel`、`onViewChange`、`onStatus`、`onLoadingStart`、`onLoadingProgress`、`onReady`、`onError` 和 `actions`。加载回调的参数与上表事件的 `detail` 相同。`actions` 的形状与 `setActions()` 相同。`supportsHtmlInCanvas()` 用于在创建前判断 API。布局函数 `layoutArtboards`、`artboardTitleBox`、`artboardDescriptionBox`、`artboardActionBox`、`fitView`、`resetView`、`zoomAt` 不依赖 DOM。名称文字保持 13px，说明文字保持 12px，操作按钮保持传入的 CSS 尺寸。平移时它们跟着页面走，缩放不改变它们的屏幕尺寸。按钮右边缘对齐页面，并在名称栏里垂直居中。说明左边缘对齐页面，位于页面下沿 8px 处。 |

### 连续滚动和虚拟化

普通滚轮、触控板和原生纵向滚动条都可浏览后续行。拖动或中键平移，Ctrl / Command 加滚轮缩放。函数控制器还支持 `panBy(dx, dy)`，单位为视口 CSS 像素。

| 配置 | 元素属性 | 默认值 |
| --- | --- | ---: |
| `columns` | `columns` | 4 |
| `rowGap` / `columnGap` | `row-gap` / `column-gap` | 64 CSS px |
| `overscanRows` | `overscan-rows` | 上下各 1 行，0 表示关闭 |
| `maxLiveIframes` | `max-live-iframes` | 4 |

滚动容器使用视口大小的 sticky 图层，后续行占用的高度由一个空元素提供。世界坐标经缩放和平移得到视口 CSS 坐标，主 Canvas 的物理尺寸再乘以 DPR。`view` 事件中的 `panY` 已包含原生滚动偏移，外部标注可直接使用 `boardY × zoom + panY`。布局变动时建立行索引，滚动时通过行边界查找可见板及相邻行。可见板保留标题和操作按钮，离开视口即移除。

`getArtboards()` 返回完整布局。`resourceState` 可为 `unmounted`、`queued`、`loading`、`ready`、`cached`、`error` 或 `deferred`。Live 总览优先分配聚焦板和可见板，超过实例上限的画板保留占位。原生位图不可用时，cached 请求回退到 Live，实际 iframe 数也受 `concurrency` 限制。

定向浏览器验收可运行 `npm run test:canvas:virtualization`。`CHROME_BIN` 可指定 Chrome 可执行文件，`CANVAS_SMOKE_RESULTS` 可指定结果 JSON。测试使用本机回环端口。见 [虚拟化验收记录](benchmark/virtualization-results.md)。

## 静态快照与实时预览

```html
<html-canvas render-mode="cached" cache-bytes="67108864" capture-concurrency="2"></html-canvas>
```

在连接元素前设置以上属性。函数接口接收对应的 `mode`、`cacheBytes` 和 `concurrency` 选项。默认 `live`，宿主可以选择 `cached` 预览静态设计。`cached` 在有余量时也预载邻近画板。`live` 保留可见 HTML 的动态内容和原生交互，离开视口会结束该 iframe 的运行状态。

- 每个组件实例持有自己的内存缓存。键包含画板 ID、解析后的源 URL、内容版本、CSS 宽高、源的 DPR、分辨率等级和实际位图宽高。
- 缺失的可见画板默认最多同时准备两个。临时 Canvas 按完整画板创建，iframe 保持原始 CSS 尺寸。字体和文档就绪后，请求原生 paint，在下一帧用 `captureElementImage()` 获取 `ElementImage`，在同一 Canvas 上执行 `drawElementImage()`，再用 `createImageBitmap(canvas)` 建立独立位图。完成后移除 iframe 和临时 Canvas，释放原生快照。
- `changedElements` 将原生绘制通知映射回当前挂载的 drawable。浏览器缺少该属性时，按来源 Canvas 的 paint 通知更新。静态画板冻结在第一次完成的快照，动画后续帧随 iframe 一起释放。未挂载页面由 `refreshArtboard(id)`、版本、源或尺寸变化触发更新。
- 相机和选中状态的更新合并到 `requestAnimationFrame`。主 Canvas 用 `drawImage()` 合成可见位图，叠加选中框。标题和按钮是独立的 DOM 覆盖层。
- 每板保留一张主位图。相机移动时先合成已有图，缺图才加载 HTML。高清替换完成之前仍绘制旧图。升级采样来自原始 HTML，降级通过 `createImageBitmap(bitmap, {resizeWidth, resizeHeight, resizeQuality: 'high'})` 下采样。新内容版本、不同源或显式刷新会取消旧任务并释放旧内容。
- 卸载、替换、淘汰和销毁均释放对应资源。浏览器已接收的异步位图操作会在返回时检查取消信号，关闭迟到的结果并归还其预算。

### 自适应分辨率

| 创建选项 | 元素属性 | 默认值 |
| --- | --- | --- |
| `adaptiveResolution` | `adaptive-resolution` | `true`；传 `false` 时按 DPR 选择固定目标，不预加载邻域 |
| `resolutionLevels` | `resolution-levels` | `[0.25, 0.5, 1, 2]`；属性使用逗号分隔 |
| `maxResolutionScale` | `max-resolution-scale` | `2` |
| `resolutionUpgradeDelay` | `resolution-upgrade-delay` | `250` 毫秒 |
| `cacheBytes` | `cache-bytes` | `67108864` 字节 |
| `concurrency` | `capture-concurrency` | `2` 个生成任务 |

目标为 `zoom × devicePixelRatio`。选择能覆盖需求的最低等级，再应用最大倍率和预算。390 × 844 CSS px 的设计稿在四档分别得到 98 × 211、195 × 422、390 × 844、780 × 1688 像素的位图，iframe 始终使用 390 × 844 CSS px。跨显示器引起源 DPR 变化时，可见画板重新采样，以反映 CSS 分辨率媒体查询或 `image-set()` 的变化。

连续操作期间优先合成，稳定后再升级。降一级时保留约 10% 迟滞区，例如 0.5× 位图要在需求降到 0.225× 以下或等于该值时才降到 0.25×。调度顺序为可见缺图、聚焦板升级、其余可见板升级、相邻行低清预载（沿滚动方向优先）、空闲降级。预载只使用剩余空间。退出加载范围会取消 HTML 任务。

预算优先让所有可见画板都有一张图，然后分配清晰度，优先满足聚焦画板。若最低配置等级仍超预算，按相同比例逐档减半。空间不足时先对远处再对邻域位图降采样，再按这两个区域的 LRU 淘汰。可见非聚焦画板按剩余预算降档。极小预算连每板 1 × 1 像素及工作空间都容不下时，画板显示预算不足，视口缩小时重试。

每张位图按 `width × height × 4` 字节计费。原生加载任务为临时 Canvas 和目标位图预留两份目标尺寸，降采样预留一份，同时保留旧图。`getStats()` 提供 `resolutions`、`pixels`、`bytes`、`reservedBytes`、`peakAccountedBytes`、`upgrades`、`downgrades`、`interacting` 和 `qualityJobs`。浏览器文档、原生快照内部表示、主 Canvas 和 GPU 分配另计。专项测量见 [Phase 03 基准报告](benchmark/lod-results.md)。

## 浏览器兼容性

组件按 `requestPaint()`、`drawElementImage()`、`captureElementImage()` 和 `createImageBitmap()` 的实际能力选择路径。基础 API 缺失时派发 `unsupported`，由宿主提供预览。仅独立位图能力缺失时使用虚拟化 `live`。单板捕获失败时保留对应的实时画板，`getStats()` 报告 `fallbacks` 和当前视口的有效模式 `live` 或 `mixed`。

Chrome 158.0.8127.108 默认设置的像素验证覆盖 DPR 1 和 2。画板大于初始视口，释放 iframe 后扩大容器，仍能绘出完整顶部和底部。该版本把 `ElementImage` 直接传给 `drawImage()` 或 `createImageBitmap()` 会抛出 `TypeError`，交给另一张 OffscreenCanvas 的 `drawElementImage()` 会抛出 `InvalidStateError`。OffscreenCanvas 2D 可用 `drawImage()` 绘制最终的 `ImageBitmap`。

官方资料见 [Chrome 概念说明](https://developer.chrome.com/docs/web-platform/html-in-canvas/concepts)、[Chrome 2D 接口](https://developer.chrome.com/docs/web-platform/html-in-canvas/2d) 和 [WICG 提案](https://github.com/WICG/html-in-canvas)。测试方法与完整数据见 [本地基准报告](benchmark/README.md)。

## 已知限制

- 使用 Light DOM，不用 Shadow DOM。原生 API 绘制的是 canvas 的直接子节点；Shadow root 里的节点不在那棵子树上。关键样式写在元素的 inline style 上。宿主页面如果用 `!important` 命中这些节点，仍可能改到它们。
- 快照不包含跨域 iframe、跨域图片、`url()`、SVG `use`、系统颜色、已访问链接、拼写标记、待定自动填充和子像素抗锯齿。
- 源节点自己的 CSS transform 不参与绘制。溢出按 border box 裁切。`display: none` 没有盒子，不能绘制。
- 平移和缩放写在 Canvas 变换上。iframe 保持传入的 CSS 尺寸，媒体查询按这个尺寸计算。
- 高分屏优先用 `ResizeObserver` 的 `device-pixel-content-box`。不支持时用内容框乘 `devicePixelRatio`。`paint` 里使用 `setTransform(zoom, 0, 0, zoom, pan * dpr)`，并在 `world * dpr` 处绘制。已在 DPR 1 和 2 核对底部像素。
- `paint` 回调里不会调用 `requestPaint()`。第一次绘制如果还没有快照，`drawElementImage()` 会抛错并被忽略，下一次重绘来自加载、尺寸变化或操作。
- 滚轮事件进入 iframe 内部文档后，外层页面收不到，页面自己会滚动。
- iframe 加载后按文档导航的 HTTP 状态判断成功与失败。浏览器未提供状态码时，组件才读取同源 URL 确认状态。404 等错误会显示在对应画板上，并计入 `failed`。
- 自动排列不会为已经指定 `x`/`y` 的画板让位。

## 集成到其他项目

1. 复制 `html-canvas/` 目录。运行时只需根目录的 JS 模块和 `styles.css`。
2. 页面引入 `styles.css` 和 `index.js`。
3. 由项目自己读取业务数据，映射成上面的 Artboard，再调用 `setArtboards()`。
4. 给 `<html-canvas>` 一个有宽高的容器。组件本身是 `width/height: 100%`。
5. 项目自己决定 API 不存在时显示什么。监听 `unsupported` 即可。

组件不读取项目清单，不发登录请求，也不关心页面属于哪个栏目。

## 释放资源

页面要拆掉这块画布时调用 `destroy()`。从文档移除 `<html-canvas>` 也会在 `disconnectedCallback` 里释放 Canvas、ResizeObserver、定时器和事件监听。两种方式做一次即可。`destroy()` 可以重复调用。

```javascript
viewer.destroy();
viewer.remove();
```
