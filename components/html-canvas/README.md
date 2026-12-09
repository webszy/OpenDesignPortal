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
  viewer.fitAll();
</script>
```

同目录的 `examples/basic.html` 就是这个调用。`setArtboards()` 和 `fitAll()` 可以在元素插入文档之前调用，组件会在连接后执行。元素还没有尺寸时，`fitAll()` 会等到第一次有效尺寸再适配。

本地打开示例时，用一个静态服务器把 `examples/` 作为页面目录，这样 `./screens/home.html` 是同源地址。直接用 `file://` 打开时，浏览器通常不允许把本地 HTML 画进 Canvas。

## Artboard

```javascript
{
  id: "home",
  name: "Home",
  src: "./screens/home.html",
  width: 390,
  height: 844,
  x: 0,
  y: 0
}
```

| 字段 | 说明 |
| --- | --- |
| `id` | 稳定标识。省略时用 `src`。重复的 `id` 会丢掉后面一条。 |
| `name` | 画在页面上方的名称。 |
| `src` | 同源相对地址。允许 `./` 开头。拒绝绝对 URL、`//`、以 `/` 开头的路径、`..` 和查询串。 |
| `width` / `height` | CSS 像素。小于 200 或大于 4000 时分别回退到 390 和 844。 |
| `x` / `y` | 可选。两个都是有限数字时按给定坐标放置。缺一个或都缺时，按行自动排列，行宽 2400，间距 64。名称栏高 28px，与页面间隔 6px，布局为这两项留出 34px。自动排列从原点开始，不绕开已经写了坐标的画板。 |

`src` 无法通过检查时不创建 iframe，状态为 `error`，名称上标出无法加载。

## 公开 API

自定义元素：

| 方法 | 行为 |
| --- | --- |
| `setArtboards(artboards)` | 替换全部画板并重新布局。用户还没拖动或缩放时会重新 Fit。 |
| `getArtboards()` | 返回副本：`id`、`name`、`src`、`width`、`height`、`x`、`y`、`status`。`status` 是 `loading`、`ready` 或 `error`。 |
| `fitAll()` | 按全部画板及标题的边界适配当前容器，通常四周至少留 48px，最高放大到 3 倍。需要总览时可以缩到 0.5 倍以下。 |
| `setZoom(zoom)` | 以当前视口中心缩放。 |
| `getZoom()` | 当前缩放。 |
| `resetView()` | 缩放回到 1，并把内容原点放到内边距处。 |
| `select(id)` | 用描边标出一块画板。可选。 |
| `setActions(actions)` | 在每块画板名称栏右上角挂上宿主提供的按钮。按钮在画布外的覆盖层里，跟随平移，尺寸不随缩放改变，点击不开始拖动。`create(artboard)` 返回一个元素。不传或传空数组时没有按钮。组件不处理按钮点击。 |
| `destroy()` | 断开观察器、定时器和事件，移除 Canvas。元素还在文档里时，之后再调用 `setArtboards()` 会重新挂载。 |

事件：

- `view`：`detail` 为 `{ zoom, panX, panY }`。
- `status`：某一块画板的加载结果，形状与 `getArtboards()` 的一项相同。
- `loadingstart`：一轮画板加载开始。`detail` 为 `{ total, loaded, failed, settled, indeterminate }`。`loaded` 是已成功的数量，`failed` 是失败的数量，`settled` 是两者之和。`total` 为 0 时 `indeterminate` 为 true，这时没有可显示的百分比。
- `loadingprogress`：一块画板成功或失败时派发，形状与 `loadingstart` 相同。单块失败计入 `failed`，不阻止其余画板。
- `ready`：每一块都已成功或失败，Fit 已经应用到有效尺寸，并且之后至少有一次绘制把当前画板画进 Canvas。形状与 `loadingstart` 相同。
- `error`：上述条件在 20 秒内没有完成。`detail.reason` 为 `"timeout"`，其余字段与 `loadingstart` 相同。已经失败的画板保持各自的错误状态。
- `unsupported`：当前浏览器没有 HTML-in-Canvas。组件不会自己改成 iframe 列表。

这些事件只描述加载进度，不包含界面。宿主自己决定要不要显示加载层。替换画板或调用 `destroy()` 会结束上一轮加载，旧的 iframe 回调不会再改进度。

`renderer.js` 的 `createHtmlCanvas(container, artboards, options)` 返回同样的操作，外加 `canvas`。`options` 可以带 `selectedId`、`ariaLabel`、`onViewChange`、`onStatus`、`onLoadingStart`、`onLoadingProgress`、`onReady`、`onError` 和 `actions`。加载回调的参数与上表事件的 `detail` 相同。`actions` 的形状与 `setActions()` 相同。`supportsHtmlInCanvas()` 用于在创建前判断 API。布局函数 `layoutArtboards`、`artboardTitleBox`、`artboardActionBox`、`fitView`、`resetView`、`zoomAt` 不依赖 DOM。名称文字保持 13px，操作按钮保持传入的 CSS 尺寸。平移时两者跟着页面走，缩放不改变它们的屏幕尺寸。按钮右边缘对齐页面，并在名称栏里垂直居中。

画布操作：拖动画布、名称或中键平移；在画布所在文档里滚轮缩放；容器尺寸变化时按设备像素重绘。操作按钮上的按下不会开始平移。

## 浏览器兼容性

- Chrome 157 及以上默认提供该 API。
- Chromium 147–156 和 Brave Stable 需要打开 `chrome://flags/#canvas-draw-element`。
- 其他浏览器没有该 API。`supportsHtmlInCanvas()` 返回 `false`，并派发 `unsupported`。
- 画布同时写 `layoutsubtree` 和 `content="drawable"`。每个被绘制的元素是 canvas 的直接子节点，并带 `drawable`。
- Chrome 155 起，2D `drawElementImage()` 返回 `undefined`。更早的实现可能返回 `DOMMatrix`，只有这时才写入元素的 `transform`。

这些结论来自 html-in-canvas.dev 的 API 记录和 WICG explainer。本仓库的检查没有在 Chrome 里截图核对像素。

## 已知限制

- 使用 Light DOM，不用 Shadow DOM。原生 API 绘制的是 canvas 的直接子节点；Shadow root 里的节点不在那棵子树上。关键样式写在元素的 inline style 上。宿主页面如果用 `!important` 命中这些节点，仍可能改到它们。
- 快照不包含跨域 iframe、跨域图片、`url()`、SVG `use`、系统颜色、已访问链接、拼写标记、待定自动填充和子像素抗锯齿。
- 源节点自己的 CSS transform 不参与绘制。溢出按 border box 裁切。`display: none` 没有盒子，不能绘制。
- 平移和缩放写在 Canvas 变换上。iframe 保持传入的 CSS 尺寸，媒体查询按这个尺寸计算。
- 高分屏优先用 `ResizeObserver` 的 `device-pixel-content-box`。不支持时用内容框乘 `devicePixelRatio`。`paint` 里使用 `setTransform(zoom, 0, 0, zoom, pan * dpr)`，并在 `world * dpr` 处绘制。这个比例还没有在 Chrome 里核对。
- `paint` 回调里不会调用 `requestPaint()`。第一次绘制如果还没有快照，`drawElementImage()` 会抛错并被忽略，下一次重绘来自加载、尺寸变化或操作。
- 滚轮事件进入 iframe 内部文档后，外层页面收不到，页面自己会滚动。
- iframe 加载后按文档导航的 HTTP 状态判断成功与失败。浏览器未提供状态码时，组件才读取同源 URL 确认状态。404 等错误会显示在对应画板上，并计入 `failed`。
- 自动排列不会为已经指定 `x`/`y` 的画板让位。

## 集成到其他项目

1. 复制 `html-canvas/` 目录。可以不复制 `examples/` 和这份 README。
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
