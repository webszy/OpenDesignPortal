# <img src="portal/assets/app-icon-512.png" width="36" height="36" alt=""> OpenDesignPortal

**English** · [简体中文](README.zh-CN.md) · [Documentation](docs.md) · [MIT License](LICENSE)

**Clone. Design. Share.**

Your own open-source, local-first UI design workspace.

> **Early Preview**
>
> OpenDesignPortal is currently an early concept preview. Many core features are still under development. Its architecture, functionality, and user experience may evolve as the project develops.

## Vision

We want anyone to be able to clone a repository and have a design space of their own. Sketch out a screen in HTML, try a different layout, and compare the two in your browser. The designs, the decisions behind them, and the project data stay in files you control.

Choose the tools you like. You can work entirely on your computer, independent of any online design platform. When you want feedback, you can host the workspace yourself and decide who gets access.

## Screenshots

**Project home** · Search your projects and open a preview.

![An earlier view of the project search and a single project card](homePage.png)

**Screens** · Compare several UI designs side by side.

![Detail of an earlier canvas view showing the toolbar and four mobile screens](portal.png)

## Design Principles

- **Local First.** Once set up, you can design and preview locally without a workspace account.
- **Ownership.** Keep the source files and project data on your own machine. Move or back them up whenever you like.
- **Open Web Standards.** HTML, CSS, and JavaScript let you open and edit designs with familiar tools.
- **Git First.** Review what changed, compare alternatives, and return to an earlier design with Git.
- **Agent Agnostic.** Use your preferred editor or bring an AI assistant of your choice. AI is optional.
- **Self-hosted.** Decide whether to put your workspace online and control the deployment yourself.

## Current Capabilities

| Status | What you can expect |
| --- | --- |
| **Available** | Create multiple projects from a local template. Edit UI files in your editor, rebuild, and preview grouped screens and interactive prototypes in the browser. |
| **Available** | Keep design guidelines and versioned product requirements alongside your screens. Preview and reuse components such as buttons and dialogs across pages. |
| **Available** | Track source changes with Git. For optional AI assistance, copy a screen-specific prompt with the relevant file paths. |
| **Available** | Build a static site locally. A configured Cloudflare Worker adds password access to the workspace and signed links that share one screen for 24 hours. |
| **Experimental** | The HTML Canvas Viewer uses native HTML-in-Canvas to pan and zoom across screens. When the browser lacks that API, the workspace displays screens in individual frames. |
| **Planned** | Lightweight visual editing in the workspace and more hosting options. See the [roadmap](#roadmap). |

## Workflow

**Clone**

1. Clone [OpenDesignPortal](https://github.com/webszy/OpenDesignPortal) to your computer.
2. Install the dependencies and start the local workspace.

**Design**

3. Create a project and record its requirements and design guidelines.
4. Edit a screen in your project. Try a second layout in a separate file.
5. Rebuild and refresh the preview to compare the layouts. Refine the design and repeat.
6. Save milestones in Git if you want a version history.

**Share**

7. Optionally deploy the workspace under your own account. Give reviewers access to the workspace or send a time-limited link to one screen.

You can complete the entire design process locally. Deployment and sharing are optional.

## Getting Started

Follow the [Quick Start](docs.md#2-quick-start) to open your first local preview. Try changing the example timer from `25:00` to `15:00`, then rebuild and refresh to see the change.

## Roadmap

These are directions we’re exploring, with no fixed delivery dates.

- Make the standalone workspace easier to set up and the first screen easier to create.
- Evolve the portal framework toward Vue 3, Vite, and TypeScript.
- Expand the Web Components library and improve the HTML Canvas Viewer.
- Explore lightweight visual editing and better ways to organize design assets.
- Support more static hosting and serverless deployment environments.

[Read the full product and technical roadmap](ROADMAP.md#project-status)

## Feedback

We’re sharing this preview to show what we’ve built and learn how an open, local-first workflow fits real design projects. What did you try? Where did you get stuck? What would make your next iteration easier?

Share your experience, suggest an improvement, or report a bug in [GitHub Issues](https://github.com/webszy/OpenDesignPortal/issues). Your feedback will help shape what comes next.

## Documentation

The [technical guide](docs.md) covers installation, commands, project structure, and architecture. Go directly to [project management](docs.md#5-project-management), [authentication and sharing](docs.md#13-authentication-and-sharing), or [deployment](docs.md#14-deployment).

## License

OpenDesignPortal is licensed under the [MIT License](LICENSE).
