[中文](README.zh-CN.md) · [Documentation](docs.md)

# OpenDesignPortal

**Design locally. Version with Git. Share when needed.**

OpenDesignPortal is a local-first design workspace for developers and coding agents. Keep requirements, design decisions, and working previews together in your own repository. Edit them with any editor or agent, then review every project in one portal.

## What “Open” means

Open the project folder and you can see how a design came together. The PRD explains what the product needs, the design spec records decisions, and ordinary HTML, CSS, and JavaScript show how the interface works. A teammate or agent can follow the same process and bring their own tools and design methods.

OpenDesign is an optional integration for teams that use it. You can create, edit, preview, build, and hand off projects without installing it.

## Design principles

- **Local first.** You control the files and choose who can see them. Local preview needs no account, hosted workspace, or AI service.
- **Agent-friendly.** Each app keeps its own instructions and design rules. Codex, Claude Code, Gemini CLI, Cursor, or any other agent with file access can use them.
- **Git history.** Review changes to requirements and design files together. Each app has its own directory and visual language.
- **Share by choice.** Hand off files locally or deploy a password-protected workspace to a Cloudflare Worker when you choose. Installing dependencies and deploying may require a network.

## Features

These are the capabilities in this repository.

- **Multi-project design workspace.** Each app under `projects/` is previewed from one portal.
- **Versioned PRD management.** A product requirements document can live in version directories, with older loose files kept as a legacy set.
- **Design screen preview and comparison.** Screens are grouped. A group can hold one screen at actual size or several versions side by side.
- **Native HTML-in-Canvas.** Supported browsers paint same-origin HTML into one canvas. Other browsers use an iframe layout.
- **Interactive prototypes.** A prototype entry opens in one iframe.
- **Native design components.** Define a component once and reuse it across screens. Preview the same local Icon, Button, Dialog and TabBar code with the project's design tokens. [Learn how to use components](docs.md#native-design-components).
- **Marketing asset management.** App Store, Google Play, and ad files are listed from each app.
- **Shared design resources.** Company-level material can live in `shared/` and be copied into the app that uses it.
- **Agent handoff.** Copy a screen prompt with project paths and verification steps. A configured Worker can also issue a time-limited link to that screen.
- **Password-protected sharing.** The deployed site uses one shared password. A signed link can grant access to one screen.
- **Optional serverless deployment.** One Cloudflare Worker can host the built site. Local design does not require it.

## Workflow

1. Create an app in the repository and record its requirements and design rules.
2. Edit screens, components, prototypes, and assets directly or with a coding agent.
3. Review the result locally, compare versions, and track changes in Git.
4. Build the workspace and hand off the project files or a screen prompt. Deploy only if you want to share online.

## Screenshots

![OpenDesignPortal home](homePage.png)

![A project workspace on the Screens view](portal.png)

## Start

### Start manually

Read [docs.md](docs.md) and follow Quick Start. The Chinese technical reference is [docs.zh-CN.md](docs.zh-CN.md).

### Start with a coding agent

Copy this prompt to a coding agent:

> Read `docs.md` and `AGENTS.md`. Inspect this repository, set up the local static preview, and verify that the portal opens. Leave optional integrations disabled. Do not deploy or publish without my explicit approval.

## Documentation

| Document | Role |
| --- | --- |
| [README.md](README.md) | Product introduction, English |
| [README.zh-CN.md](README.zh-CN.md) | Product introduction, Chinese |
| [docs.md](docs.md) | Technical reference and setup, English |
| [docs.zh-CN.md](docs.zh-CN.md) | Technical reference and setup, Chinese |
| [AGENTS.md](AGENTS.md) | Agent behavior for this repository |

## License

OpenDesignPortal is licensed under the [MIT License](LICENSE).
