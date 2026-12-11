# HTML-in-Canvas 本地性能对照

Phase 03 使用冻结的 Phase 02 工作区组件作为对照，记录不同缩放比例及 DPR 的实际像素与帧时间。见 [LOD 专项报告](lod-results.md)。下列数据来自 Phase 02。

2026 年 12 月 10 日，在 arm64 macOS 27.0.1、无头 Chrome 158.0.8127.108 默认开关下测量。基线使用 `2b43946` 的组件。工作区已有按页面组加载的 Portal，基线组件仍会挂载传入的全部画板，按 2400px 行宽排版。本次增加了组件内逐板虚拟化和位图合成。

## 独立组件

每个规模、实现各启用一个新的 Chrome 临时配置。两个实现访问同一回环服务器、同一份静态 HTML，以完全相同的四列坐标摆放 260×340 CSS 像素的画板。浏览器视口为 1280×900，组件视口为 1200×465，DPR 为 1。对照首载统一使用 `resetView()`，第一行有 4 个可见画板。Portal 实际使用的 Fit All 另有验证。

表内按「旧版 → cached」列出。首绘时间取组件创建开始到 `ready`，包括首次可见内容的准备与绘制。RSS 在纵向浏览到最后一行后取样，单位 MiB。空闲 CPU 取单板更新结束后两秒内页面渲染进程 `ProcessTime` 的增量，100% 对应一个 CPU 核心。

| 画板 | 首绘 ms | 首绘后 iframe | 浏览后 renderer RSS | 平移缩放 FPS | 平移缩放 P95 ms | 空闲 CPU % |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 12 | 52 → 107 | 12 → 0 | 531.5 → 526.0 | 60.0 → 60.0 | 16.7 → 16.7 | 0.22 → 0.17 |
| 20 | 94 → 105 | 20 → 0 | 544.5 → 530.1 | 60.0 → 60.0 | 16.8 → 16.7 | 0.27 → 0.17 |
| 50 | 148 → 115 | 50 → 0 | 592.0 → 530.9 | 60.0 → 60.0 | 16.7 → 16.8 | 0.52 → 0.22 |
| 100 | 310 → 120 | 100 → 0 | 660.9 → 533.0 | 60.0 → 60.0 | 16.7 → 16.8 | 0.95 → 0.20 |

- 四种规模首次可见的 4 个画板分两批加载，峰值 2 个 iframe。回到第一行时，4/4 命中，新增 iframe、原生内容绘制和缓存生成次数均为 0。
- 100 板连续平移缩放期间，原生 `drawElementImage()` 从 3400 次降至 0 次，新版调用 `drawImage()` 88 次。静态样例的两条路径均约 60 FPS，本轮在该样例上体现出的收益集中于原生绘制次数、内存和空闲 CPU。
- 单板版本更新，旧版分别重新挂载 12、20、50、100 个 iframe，新版各挂载 1 个并生成 1 张位图。2 MiB 压力场景每种规模均淘汰 8 张，结束时保留 2,095,968 字节。销毁后 DOM 中 iframe、缓存条目和待办均为 0。
- 额外的 DPR 2 Fit All 测试同时显示 100 块画板。4 MiB 预算下生成 100 张位图，合计 4,193,512 字节，峰值 2 个 iframe，首绘约 2.49 秒。每板均需首次加载，且预算分摊后的静态总览在放大时会损失细节。

### 指标口径

[64 条逐场景记录](results.csv) 包含四种规模和新旧两条路径。`down` 使用真实中键拖动，逐行向下并等待当前行准备完毕；`return` 回到首行；`rapid` 快速上下往返四次；`panZoom` 连续缩放并平移；`oneUpdate` 更新一个源版本；`pressure` 在新的 2 MiB 实例中向下浏览再返回；`destroy` 释放组件并等待帧调度清空。

- `fps` 与 `p95` 根据场景内相邻 rAF 的时间戳计算。`ms` 包括测试驱动和等待时间，`readyMs` 来自组件事件。此处帧率测量反映主线程帧调度，未测显示器最终呈现时间。短场景的 P95 样本较少。
- `active` 是场景结束时 DOM 的 iframe 数量，`mounts` 是场景内新建数。`drawElementImage` 与 `drawImage` 直接计数浏览器 2D 原型方法。
- `hits` 和 `misses` 在画板进入加载范围时计数。同一画板在当前视口多次合成只产生一次进入查询。`hitRate` 为 `hits / (hits + misses)`，没有查询时留空。
- `captureMs` 是本场景成功捕获的原生绘制和创建位图的累计耗时；`prepareMs` 从挂载 HTML 到位图可用，包含加载、字体和等待绘制。两个并发画板的用时分别计入。`heapMiB` 来自 CDP 的 V8 已使用堆，`rendererRSSMiB` 对该 Chrome 实例的 renderer RSS 求和，包含共享页；`bytes` 是缓存位图按 RGBA 像素宽高的估算。三项分别报告。GPU 独占显存未采集。

## Walk Earn 实际页面

同一份本地 Portal、同一份 `screens.config.js` 和同一套 12 个设计页面。仅替换 HTML-in-Canvas 组件。每次新开 Chrome 配置，依次打开 11 个页面组。在 Home 双版本组完成首绘后，以 Fit All 缩放值为起点，连续 31 帧在 100% 至 114% 的相对比例之间缩放。新旧顺序交错，以下为三次结果的中位数。

| Home 双版本组 | 旧版 | cached |
| --- | ---: | ---: |
| 首次有效绘制 ms | 83.6 | 161.6 |
| 首绘后活跃 iframe | 2 | 0 |
| 缩放 FPS | 7.5 | 60.0 |
| 缩放 P95 帧间隔 ms | 266.7 | 16.8 |
| 缩放期间 drawElementImage 次数 | 124 | 0 |
| 缩放期间 drawImage 次数 | 0 | 62 |
| 缩放前 renderer RSS（MiB） | 650.0 | 647.6 |

11 组的首次有效绘制耗时相加，旧版中位数 748.7 ms，cached 中位数 1,006.6 ms。当前项目的多数分组只有一个页面，首次捕获和等待原生绘制会增加切组时间。Home 两张静态快照共占 2,633,280 字节；后续缩放直接复用它们。本地 Worker 另行验证了各组的按钮命中位置、Copy Prompt 对应的原始 HTML 签名地址、快速切组、刷新恢复和切换至 Components。

## 复现

在仓库根目录准备旧组件快照并启动回环服务器。只测试当前实现时，可以直接运行 `node components/html-canvas/benchmark/server.mjs`。

```sh
baseline_dir=$(mktemp -d)
git archive 2b43946 components/html-canvas | tar -x -C "$baseline_dir"
node components/html-canvas/benchmark/server.mjs "$baseline_dir/components/html-canvas"
```

在浏览器打开 `http://127.0.0.1:18790/` 可选择画板数量、Fit All、单板更新、查看指标或销毁。**Verify snapshot pixels** 检查小视口之外的底部像素、显式刷新、销毁时迟到的位图释放和实际 live 回退绘制。另一个终端可运行四种规模的自动对照。

```sh
node components/html-canvas/benchmark/run.mjs /tmp/artboard-results.json
```

`CHROME_BIN` 可指定 Chrome 可执行文件，`COUNTS=12,20` 可缩小规模，`PORT` 可指定回环端口。单次结果受本机负载影响。离线静态样例省去了远程字体、图片下载及登录开销。

## Phase 01–03 完整验收

在仓库根目录运行。`regression.mjs` 校验 `baselines/phase03-before-virtualization.tar.gz` 的 SHA-256，向同一个本地测试服务注册冻结组件和当前组件。每次独立重复都启动新 Chrome 进程、临时 profile 和组件实例。相同规模的全部 HTML 位于同一数据集合。每个场景后原子写入 `reports/phase01-03-full-regression/runs/`。

```sh
npm run test:canvas
npm run test:canvas:virtualization
npm run test:canvas:acceptance
npm run test:canvas:acceptance -- --headed
npm run benchmark:canvas:regression -- --job=matrix
npm run benchmark:canvas:regression -- --job=budget
npm run benchmark:canvas:regression -- --job=soak
npm run benchmark:canvas:regression -- --job=lod
node components/html-canvas/benchmark/summarize-regression.mjs
```

`CANVAS_ACCEPTANCE_DIR` 可指定新的测量目录。配套功能测试的 JSON 输出由 `CANVAS_E2E_RESULTS`、`CANVAS_SMOKE_RESULTS` 和 `CANVAS_PORTAL_RESULTS` 指定。`--resume` 跳过已有完整轮次，适用于同一工作区、浏览器、测量脚本和参数下中断后的续跑。已有失败应保留在原轮次。新一轮审计使用新的目录。`--counts=50,100` 和 `--repeats=1` 用于单独诊断。完整矩阵默认三个独立进程轮次，固定种子 20261211。压力运行和功能测试应错开执行。

主矩阵以 100% 和相机位置 (48, 48) 起步。顺向和反向每帧移动四分之一行。A 通过画布 wheel 处理器移动相机，B 通过 `panBy()` 移至相同坐标，并在每步核验终点。Fit Width 在 A 上使用等价的公开缩放和平移操作。B07 单独采样 30 帧缩放和松手后的实际位图恢复。B11 静止 30 秒，关闭基准的 rAF 采样器和 100 ms 队列采样器。各项原生调用和 HTML 导航记录来自浏览器。其他场景包含相机稳定及队列结算时间。候选原生滚动条与滚轮另有功能测试。

比较表以独立轮次的中位数和中位绝对偏差（MAD）汇总，并保存配对差值和有效样本数。同规模、DPR、场景的三轮都超过绝对和相对门槛才标记持续退化。P95/P99 门槛为 4 ms 及 20%，Long Tasks 为 2 次及 20%，加载完成为 40 ms 及 25%，高清恢复为 100 ms 及 25%。零分母的命中率留空。空闲 CPU 为 CDP renderer ProcessTime / 实际秒数，可与进程 RSS、位图 RGBA 估算分别查看。

主矩阵在同规模、同 DPR 下串行执行 A/B 的活动场景。每个重复拥有单独的浏览器进程；已结算的实例留在静止页面。该组最多六个实例共同进入同一个 30 秒空闲窗口，各自以 CDP 读取自己的 CPU，再逐个执行销毁。稳定判断使用五个连续帧，核验 iframe、pending、qualityJobs、预留字节和已完成的缓存及绘制计数。预算矩阵和十分钟混合压力分别串行运行。

长时压力单独安排为三轮。每轮同时运行 100 板和 200 板两个独立 Chrome 进程，共用测试机，各自持续至少 600 秒。每轮都重新启动两个进程。固定种子混合真实滚动容器、缩放、Fit、平移和版本替换，放大和总览后留出 650 ms 以跨过 LOD 防抖。每 5 秒按进程分别记录资源与 Long Tasks。这段双客户端压力数据独立于单活动客户端的 A/B 性能比较。

要在新目录复现报告，在仓库根目录设置 `CANVAS_ACCEPTANCE_DIR`，然后将功能证据写入同一目录。完整的 A/B、预算、长时、LOD 命令见上文。生成报告前，先跑完各独立作业。

```sh
export CANVAS_ACCEPTANCE_DIR="$(mktemp -d)"
export CANVAS_E2E_RESULTS="$CANVAS_ACCEPTANCE_DIR/e2e.json"
export CANVAS_SMOKE_RESULTS="$CANVAS_ACCEPTANCE_DIR/virtualization.json"
export CANVAS_PORTAL_RESULTS="$CANVAS_ACCEPTANCE_DIR/portal-extended.json"
git status --short > "$CANVAS_ACCEPTANCE_DIR/worktree-before.txt"
npm run test:canvas:unit > "$CANVAS_ACCEPTANCE_DIR/unit.log"
npm run test:canvas:integration > "$CANVAS_ACCEPTANCE_DIR/integration.log"
node --test scripts/tests/*.test.mjs > "$CANVAS_ACCEPTANCE_DIR/repository-tests.log"
npm run build > "$CANVAS_ACCEPTANCE_DIR/build.log"
npm run test:canvas:e2e
npm run test:canvas:virtualization
node components/html-canvas/tests/run-portal.mjs
npm run test:canvas:acceptance
npm run test:canvas:acceptance -- --headed
node components/html-canvas/tests/check-local-binding.mjs
```

目录绑定检查通过官方 CLI 读取配置 ID 与目录 ID，并把一页 HTML 导出到临时目录。配置错误会记录为 FAIL。历史首轮 `portal.json` 可以与扩展检查并存。全新报告以 `portal-extended.json` 为准。`npm run benchmark:canvas:report` 从保存的数据重建 CSV、逐项 JSON、`TEST-MATRIX.md` 和 `MEASUREMENTS.md`。
