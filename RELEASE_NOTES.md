# OpenDesignPortal v0.1.0-preview.1 — First Public Preview

> **Local draft · Intended GitHub pre-release**
>
> This describes the local candidate. No release commit or tag has been selected. The default branch may still differ.
>
> **本地草稿 · 拟作为 GitHub 预发布版本**
>
> 以下内容描述本地候选版本。发布提交和标签尚未确定，远程默认分支的内容可能仍有差异。

[English](#first-public-preview) · [简体中文](#首次公开预览)

## First Public Preview

**Clone. Design. Share.**

OpenDesignPortal is an open-source, local-first UI design workspace you can customize and self-host. Clone the repository, design in your own project and choose what to share. You can work locally without an account, an AI service or an online design platform.

### Early Concept Preview

We’re sharing this concept to show the workflow and learn where it helps or gets in your way. Many core features are still in development. The architecture, features, design workflow and user experience may change substantially.

### Design Principles

Local First · Ownership · Git First · Open Web Standards · Agent Agnostic · Style Agnostic · Self-hosted

### Current Capabilities

- **Explore Daylist.** Follow a product brief to eight mobile screens. Compare related screens, try the interactive checklist and inspect the components behind it.
- **Design locally.** Create projects from a template. Edit HTML, CSS and JavaScript, reuse native Web Components and track changes with Git. You can also copy a screen-specific prompt for an agent of your choice.
- **Preview multiple screens.** Native HTML-in-Canvas rendering is **experimental**. The viewer uses individual frames when the browser lacks the API. Open a page or prototype to test interactions.
- **Share on your terms.** Build a static site locally. An optional configured Cloudflare Worker adds password access and signed links for one screen that expire after 24 hours.

### Getting Started

See the [README](https://github.com/webszy/OpenDesignPortal/blob/main/README.md) and [technical guide](https://github.com/webszy/OpenDesignPortal/blob/main/docs.md) for prerequisites. These links follow the default branch. To try this specific preview once published, clone its tag.

```sh
git clone --branch v0.1.0-preview.1 https://github.com/webszy/OpenDesignPortal.git
cd OpenDesignPortal
npm ci
npm run dev:static
```

Open the printed address and select **Demo · Daylist**. Keep the server running. In a second terminal at the repository root, run the following commands.

```sh
npm run create-project -- my-app
npm run build
```

Open `/my-app/` on the same server. The screens directory starts empty. Save the first UI example from the technical guide as `projects/my-app/preview/screens/home.html`, run `npm run build` again and refresh.

### What's Next

We plan to simplify setup and iteration, evolve the portal toward Vue 3, Vite and TypeScript, expand native components, improve the viewer and explore more hosting options. Lightweight visual editing is planned, with controls still under exploration. Design asset management is deferred. These directions have no fixed delivery dates.

### Known Limitations

- Editing requires working with source files. There is no built-in visual editor yet. Daylist’s checklist resets on reload.
- Canvas behavior depends on browser support. The dialog regression test missed a close event when closing with Escape and reopening immediately.
- A build can include **every project’s screens, assets and requirements**. Inspect the output before sharing. Static hosting alone provides no access control.
- Static HTTP serving and the Worker have been tested locally. Production deployment, subpath hosting, Cloudflare Pages, GitHub Pages and Vercel remain unverified.

### Feedback

What did you design, and where did you get stuck? Share examples, suggestions, deployment experiences and bug reports in [GitHub Issues](https://github.com/webszy/OpenDesignPortal/issues).

---

## 首次公开预览

**克隆、设计、分享。**

OpenDesignPortal 是一个属于你自己的开源、本地优先 UI 设计工作台，支持自定义和自主部署。克隆仓库后，你可以在自己的项目中直接开展设计，自行决定分享哪些内容。本地设计无需账号、AI 服务或在线设计平台。

### 早期概念预览

我们希望通过这次预览展示设计流程，了解哪些环节有帮助、哪些地方还不够顺手。许多核心功能仍在实现中，架构、功能、设计工作流和使用体验都可能发生较大变化。

### 设计理念

本地优先 · 设计所有权 · Git 优先 · 开放 Web 标准 · 不绑定特定 AI Agent · 不限制设计风格 · 自主部署

### 当前能力

- **体验 Daylist。** 从产品需求跳转到 8 张移动端画板，对比相关页面，试用交互清单，查看背后的组件实现。
- **在本地设计。** 从模板创建项目，编辑 HTML、CSS 和 JavaScript，复用原生 Web Components，并用 Git 记录变化。也可以复制当前页面的提示词，交给自己选择的 Agent。
- **预览多个页面。** 原生 HTML-in-Canvas 渲染属于**实验性能力**。浏览器缺少这一接口时，工作台会改用独立内嵌页面。请打开原页面或原型测试交互。
- **自主分享。** 在本地构建静态站点。按需配置 Cloudflare Worker 后，可通过密码控制访问，并为单个页面生成 24 小时有效的签名链接。

### 开始使用

先阅读[中文 README](https://github.com/webszy/OpenDesignPortal/blob/main/README.zh-CN.md) 和[中文技术文档](https://github.com/webszy/OpenDesignPortal/blob/main/docs.zh-CN.md)，完成环境准备。文档链接指向默认分支。此预览版本发布后，可按标签克隆对应代码。

```sh
git clone --branch v0.1.0-preview.1 https://github.com/webszy/OpenDesignPortal.git
cd OpenDesignPortal
npm ci
npm run dev:static
```

打开终端打印的地址，选择 **Demo · Daylist**。保持服务运行，在第二个终端进入仓库根目录，执行以下命令。

```sh
npm run create-project -- my-app
npm run build
```

在同一服务中打开 `/my-app/`。初始页面目录为空。将技术文档中的首个 UI 示例保存为 `projects/my-app/preview/screens/home.html`，再次运行 `npm run build` 并刷新查看。

### 未来方向

我们计划简化环境准备和设计迭代，推动门户向 Vue 3、Vite 和 TypeScript 演进，扩展原生组件，优化画布，并探索更多部署环境。轻量可视化编辑已列入规划，具体操作仍在探索。设计资产管理暂缓实施。以上方向没有固定交付日期。

### 已知限制

- 目前需要编辑源文件，尚无内置可视化编辑器。Daylist 交互清单会在刷新后重置。
- 画布体验取决于浏览器支持情况。在对话框回归测试中，按 Escape 关闭后立即重新打开时出现了关闭事件漏记。
- 构建产物可能包含**所有项目的画板、资源和需求文档**。分享前请检查完整产物。单纯的静态托管不提供访问控制。
- 静态 HTTP 服务和 Worker 已在本地验证。生产部署、子路径托管、Cloudflare Pages、GitHub Pages 和 Vercel 尚未验证。

### 反馈与参与

你设计了什么？在哪一步遇到了困难？欢迎通过 [GitHub Issues](https://github.com/webszy/OpenDesignPortal/issues) 分享设计案例、功能建议、部署经验或问题报告。
