[中文](docs.zh-CN.md) · [Product overview](README.md) · [MIT License](LICENSE)

# OpenDesignPortal

> **Early Preview · Clone. Design. Share.** This guide covers the current implementation. Native canvas rendering is experimental. The architecture and workflow may change. Planned features are outside this walkthrough. Start with the [local demo](#2-quick-start).

This file is the execution reference for humans and coding agents. Product positioning is in [README.md](README.md). Agent behavior rules are in [AGENTS.md](AGENTS.md). An app's own `AGENTS.md` and `DESIGN.md` still govern that app.

Facts below come from this repository. Historical measurements keep their original date, machine, and scope. They are not a performance promise.

## Contents

1. [Overview](#1-overview)
   - [Requirements](#requirements)
2. [Quick Start](#2-quick-start)
   - [Create your first project](#create-your-first-project)
   - [Create your first UI](#create-your-first-ui)
   - [Daily design workflow](#daily-design-workflow)
   - [AI-assisted design (optional)](#ai-assisted-design-optional)
   - [Build and share](#build-and-share)
3. [Architecture](#3-architecture)
4. [Repository Structure](#4-repository-structure)
5. [Project Management](#5-project-management)
6. [Optional OpenDesign Integration](#6-opendesign-integration)
7. [Design Assets](#7-design-assets)
   - [Native Design Components](#native-design-components)
8. [PRD Management](#8-prd-management)
9. [HTML Canvas](#9-html-canvas)
10. [Commands](#10-commands)
11. [Configuration](#11-configuration)
12. [Local Development](#12-local-development)
13. [Authentication and Sharing](#13-authentication-and-sharing)
14. [Deployment](#14-deployment)
15. [Testing and Benchmarks](#15-testing-and-benchmarks)
   - [Known limitations](#known-limitations)
16. [Troubleshooting](#16-troubleshooting)
17. [Agent Guide](#17-agent-guide)

## 1. Overview

OpenDesignPortal is an open-source, local-first UI design workspace. Each app lives under `projects/`. Design directly in these files, preview them in the portal and choose whether to self-host. No AI service or third-party design tool is required.

The project name in [AGENTS.md](AGENTS.md) remains `openDesignPortal`, and the product remains OpenDesignPortal. The locked Wrangler 4.171.0 rejects uppercase Worker names. Only the deployment identifier in `wrangler.jsonc` uses lowercase `opendesignportal`.

Design preview pages are HTML, CSS, and JavaScript. The portal does not add an application framework to those pages.

| Principle | What it means in this repo |
| --- | --- |
| Agent Agnostic | Agents read `docs.md` or `docs.zh-CN.md`, `AGENTS.md`, and the target app's `AGENTS.md` and `DESIGN.md`. |
| Local First | Requirements, specs, screens, and assets stay in the app directory. |
| Git First | Commit source files and generated sync output that the project rules require. Do not commit secrets or `dist/`. |
| Self-hosted | Optional hosting is one Worker plus static assets. Local design does not require a deploy. |

After installation you can edit and preview local files without an account, an external AI service, or a published site. Dependency downloads, remote assets you choose to use, and deployment may require a network.

### Requirements

Use a terminal, Git, Node.js **22.12.0+** (the minimum declared by locked Wrangler 4.171.0), npm with lockfile v3 support, a text editor and a browser. The root package pins neither npm nor a Node engine. This walkthrough was tested on macOS arm64 with Git 2.55.0, Node 24.19.0, npm 12.2.0 and Chrome 159. Other platforms have not been verified here. Check `git --version`, `node -v` and `npm -v` before starting.

Cloning and a fresh install normally need network access. Install dev dependencies too. The build uses `parse5` and the static server uses `serve-static`. The same install includes Wrangler for Worker tasks and `playwright-core` for browser tests. Neither a hosting account nor a separate CLI install is needed for static preview. With local dependencies and assets you can disconnect and keep editing, building and previewing. Remote fonts, APIs, hosted tools and deployment still need connectivity.

## 2. Quick Start

**Clone.** In a parent directory where `OpenDesignPortal/` does not already exist, clone the repository and enter its root.

```bash
git clone https://github.com/webszy/OpenDesignPortal.git
cd OpenDesignPortal
```

**Start locally.** Run each command from this root. `npm ci` installs from `package-lock.json` and replaces any existing `node_modules/`. After it succeeds, the second command builds the portal and keeps a local server running.

```bash
npm ci
npm run dev:static
```

Open the printed address, normally `http://127.0.0.1:8787/`. If that port is busy, use the port printed instead. Open **Demo** at `/demo/`. Look for the Daylist onboarding screen and switch to **02 Today** in Page Groups. This is a UI demo with sample data. Keep this terminal running. Use a second terminal at the same repository root for all commands below. Stop the server with Ctrl+C.

### Create your first project

```bash
npm run create-project -- my-app
npm run build
```

The first command copies the local template into `projects/my-app/`. The second rebuilds the site. Refresh `/` and open **My App** at `/my-app/`. An empty Screens tab is expected. The Components tab already has examples. See the [project tree](#4-repository-structure) for the generated files. You add `home.html` in the next step.

Use lowercase ASCII letters, digits and single hyphens between words. Start with a letter. See section 5 for reserved names. Keep the folder and `project.json` slug identical. Edit `name` and `desc` there for the card title and search, and `preview/index.html` for the document title. Rebuild after changes. Repeating creation checks an existing app without overwriting it. There is no rename or delete command.

### Create your first UI

**Design.** Read the root `AGENTS.md` and the generated app’s `AGENTS.md` and `DESIGN.md`. The following exercise defines a timer mockup with a single break action. It does not count down. Save the entire example as **`projects/my-app/preview/screens/home.html`**. The filename and location are sufficient for discovery. The title supplies the page label. No registration, extra metadata or CDN is required.

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Focus timer</title>
  <link rel="stylesheet" href="../assets/components/v/1/styles.css">
  <script type="module" src="../assets/components/v/1/index.js"></script>
  <style>
    main { font-family: var(--odp-font); text-align: center; }
    output { display: block; margin: var(--odp-space-lg); font-size: 3rem; }
  </style>
</head>
<body>
  <main>
    <h1>Focus timer</h1>
    <output id="duration">25:00</output>
    <odp-button id="pause">Take a break</odp-button>
  </main>
  <script type="module">
    document.querySelector("#pause").addEventListener("click", () => {
      document.querySelector("#duration").textContent = "05:00";
    });
  </script>
</body>
</html>
```

The CSS uses the template’s tokens. Load the stylesheet and module from the **same version** in each document. The module registers `odp-button` and the inline script handles its click. For a local image, put your file at `preview/assets/cover.png` and use `<img src="../assets/cover.png" alt="Cover">` from this screen. Adjust the relative path for nested screens. Keep all referenced files inside this app’s `preview/`.

1. Run `npm run build`. Look for `my-app` in the build summary. Refresh `/my-app/#screens` and select **Focus timer**. The preview should show `25:00`.
2. Use **Open in new window** to test the original page at `/my-app/screens/home.html`. Click **Take a break** and expect `05:00`. The cached canvas shows a snapshot.
3. Change `25:00` to `15:00` in the source, save, run `npm run build` again and refresh the viewer. Check the new value. The server does not watch for changes. Leave it running while you rebuild.

### Daily design workflow

- Keep the brief in `prd/v1.0/` and decisions in `DESIGN.md`. For a new approved requirement version, preserve the old directory and put the full updated document in `prd/v1.1/`. See section 8.
- Compare `home.html` and `home_v2.html` in the same group under `preview/screens/`. Pan and zoom where supported. For a clickable flow use `preview/prototypes/index.html` and open `/my-app/#prototypes`.
- Check `/my-app/#components` before adding controls. Configure existing components first. For a new reusable component, keep implementation, exports, styles, README and the live example in sync (see section 7).
- Run `git status --short` to include new files in your review and `git diff -- projects/my-app` to inspect tracked edits. Review the entire tree for sensitive files before committing a milestone. Use a separate slug for each project and switch via `/`.

### AI-assisted design (optional)

Use any agent with local file access. Give it a specific change, review the result in the portal and describe the next iteration. Check what the tool sends off-device before sharing private files. Example prompt for a fresh project:

> Read the root AGENTS.md, then AGENTS.md, DESIGN.md and project.json under projects/my-app/. Inspect component READMEs, tokens and existing screens. Create only projects/my-app/preview/screens/home.html following the timer example in docs.md. Stop if it already exists. Reuse the local v1 button and styles. Ask about missing design decisions. Leave other apps, shared files and the portal framework untouched. Build and verify the page, local assets and break button in the browser. Report changed paths, checks and any failures. Do not deploy or commit.

### Build and share

**Share only if you choose.** Local design is complete at this point.

- **Local preview.** `npm run dev:static` serves only on loopback, without authentication. A localhost link will not give someone else access.
- **Static build.** `npm run build` replaces `dist/` with the portal, all discovered project previews, assets and PRDs. It also writes `worker/.generated/share-files.json`. Hosting `dist/` alone provides no password checks or signed access.
- **Self-hosting.** The implemented deployment target is Cloudflare Workers with static assets. Review every project, including private PRDs, business data, credentials and nonpublic resources. Remove sensitive material from deployable content before proceeding. Some screen assets are public (section 13). Verify the account, domain and secrets (sections 11 and 14). Only with explicit authorization run `npm run deploy`. Sign in at your configured domain, open `/my-app/`, select a screen and copy its 24-hour link. Test the link in a signed-out browser. Treat it as a transferable credential.

## 3. Architecture

### Current architecture

**Core** reads project files directly. The project creator copies the local scaffold. The build discovers previews and PRDs, generates the portal and app pages in `dist/`, and writes `worker/.generated/share-files.json`. The static server and the authenticated Worker use the same build. Handoff can use project files and Copy Prompt without a deployment.

**Integrations** can use Core file and locking helpers. Core never imports a specific adapter. The optional [OpenDesign integration](#6-opendesign-integration) produces local HTML and assets in `preview/synced/`. Build reads existing output without checking the external project ID, connecting to a daemon, or starting an export. Keep project data portable across agents and styles. Each app sets its own design rules.

| Piece | Role |
| --- | --- |
| `portal/` | Source of the company portal and the shared project viewer. |
| `projects/<app>/preview/` | That app's runnable design files. |
| `scripts/build.mjs` | Deletes and regenerates `dist/`, writes the catalog into each project viewer, checks screen references. |
| `scripts/projects.mjs`, `scripts/create-project.mjs` | Project discovery, field validation, locks, and local scaffolding. |
| `scripts/integrations/opendesign/` | Optional CLI discovery, folder binding, export, and publishing after sync. |
| `components/html-canvas/` | Browser component that paints same-origin HTML. The portal is one host. The component does not know about catalogs or login. |
| `worker/` | Password session, rate limit, and signed screen links. `worker/entry.js` loads the generated share manifest and calls `worker/index.js`. |
| `wrangler.jsonc` | Worker name, asset binding, and login rate-limit binding. It does not store a custom domain. |

`assets.run_worker_first` is `true`, so a deployed request enters the Worker before static assets. `npm run dev:static` does not run that Worker.

Build copies the html-canvas runtime modules and `styles.css` into `dist/html-canvas/`. It does not copy `components/html-canvas/examples/` or `components/html-canvas/benchmark/`.

Build reads `project.json` for metadata. It does not copy that file, `DESIGN.md`, `AGENTS.md`, `README.md`, `references/`, `shared/`, `.od/`, environment files, or secrets into `dist/`.

### Planned architecture

Vue 3, Vite and TypeScript for the portal, visual editing and broader asset management are development directions. The current portal uses HTML, CSS and JavaScript modules. It discovers files at build time. No Vue toolchain or asset database is required.

## 4. Repository Structure

Selected paths after the tutorial. For normal design tasks, edit only the target app under `projects/`. The portal, canvas engine, scripts, Worker, template and tests belong to the framework.

```text
.
├── README.md
├── README.zh-CN.md
├── docs.md
├── docs.zh-CN.md
├── AGENTS.md
├── package.json
├── wrangler.jsonc
├── homePage.png
├── portal.png
├── worker/
│   ├── entry.js
│   ├── index.js
│   ├── session.js
│   └── share.js
├── components/html-canvas/
│   ├── tests/
│   └── benchmark/
├── portal/
├── shared/
├── _template/
├── projects/
│   ├── demo/
│   └── my-app/
│       ├── project.json
│       ├── AGENTS.md
│       ├── DESIGN.md
│       ├── README.md
│       ├── prd/
│       ├── references/
│       └── preview/
│           ├── index.html
│           ├── screens/home.html
│           ├── assets/components/v/1/
│           ├── components/v/1/
│           ├── prototypes/
│           └── marketing/
├── scripts/
│   ├── create-project.mjs
│   ├── build.mjs
│   ├── dev.mjs
│   ├── tests/
│   └── integrations/opendesign/
└── dist/
```

`_template/` is the scaffold for a new app. It is not a product app. `dist/` is build output and is gitignored.

| Path | Role |
| --- | --- |
| `portal/` | Portal home and the shared viewer source. |
| `shared/` | Company-level specs, components, templates, and assets. Not published. |
| `_template/` | Copied by `create-project`. |
| `projects/<app>/preview/` | Deployable preview for that app. |
| `projects/<app>/references/` | Original references. Not part of the build. |
| `projects/<app>/prd/` | PRD documents and resources copied into `dist/` at build time. |
| `dist/` | Generated site. Portal at the root, each app at `/<slug>/`. |

An app is a direct child of `projects/` that contains `preview/index.html`. Hidden directories and the reserved names in [Project Management](#5-project-management) are skipped.

`shared/README.md`, `_template/README.md`, and `components/html-canvas/README.md` are the local notes for those trees.

| Source | What it is |
| --- | --- |
| `portal/index.html`, `portal/i18n.js` | Project search and shared Chinese/English navigation labels. |
| `portal/viewer.html`, `portal/viewer.js`, `portal/styles.css` | Shared project viewer. |
| `portal/screen-prompt.js`, `portal/screen-label.js`, `portal/component-frame.js` | Screen prompt, labels, and component measurement. |
| `portal/favicon.ico`, `portal/assets/` | Icon, logo, and web manifest. |
| `scripts/*.mjs` | Local project, catalog, PRD, preview, build, and deployment scripts. |
| `scripts/integrations/opendesign/` | `cli.mjs`, `bind.mjs`, `binding.mjs`, `sync.mjs`, `publish.mjs`, and the historical `check-local-binding.mjs` diagnostic. |
| `scripts/tests/` | Node tests named in [Commands](#10-commands). |
| `shared/design-systems/`, `shared/components/`, `shared/templates/`, `shared/assets/` | Company material. Asset folders are `icons/`, `illustrations/`, `images/`, `fonts/`, `animations/`, and `sounds/`. Not deployed. |
| `components/html-canvas/` | Build copies only `index.js`, `renderer.js`, `viewport-content.js`, `virtualizer.js`, `cache-manager.js`, `resolution-manager.js`, `html-canvas.js`, and `styles.css` into `dist/html-canvas/`. |

## 5. Project Management

### Name rules

`scripts/projects.mjs` accepts a slug that matches `^[a-z][a-z0-9]*(-[a-z0-9]+)*$`.

Reserved slugs: `shared`, `portal`, `scripts`, `_template`, `dist`, `node_modules`.

Also rejected because they collide with portal asset directories: `assets`, `html-canvas`.

Example slug: `my-app`. That name is only an example. It is not an app shipped in this repository.

### `project.json`

New projects use three fields. For example, `{"slug":"my-app","name":"My App","desc":""}`.

| Field | Rule |
| --- | --- |
| `slug` | Must equal the directory name. The preview URL is `/<slug>/`. |
| `name` | Portal card title. If empty, the slug is used. The workbench document title still comes from `preview/index.html` `<title>`. |
| `desc` | Stored on the project record. The portal card does not render `desc`. |

Existing projects need no migration. If `project.json` is absent, build uses the directory slug as the name. It accepts legacy `description` and the page description as fallbacks for `desc`. Additional fields, including historical integration IDs, are ignored by Core and left untouched.

### Create a local project

```bash
npm run create-project -- my-app
```

The command validates the slug and takes the project lock. For a new app, it copies `_template/` into `projects/.opendesignportal-create-*/`, replaces `{{APP_SLUG}}` and `{{APP_TITLE}}` in Markdown, HTML, and JSON, then renames the prepared directory to `projects/<app-name>/`. Edit files here directly. A valid existing directory is checked and left unchanged. Errors stop the command without deleting an existing app.

### Locks and temporary directories

| Path | Meaning |
| --- | --- |
| `.opendesignportal-<slug>.lock/` | Directory lock for create, bind, and sync. An empty lock left by a dead process can be removed, then the command retried. |
| `projects/.opendesignportal-create-*/` | Scaffold temp dir. Removed when create finishes. Gitignored. |
| `projects/<app>/preview/.opendesignportal-sync-*/` | Optional adapter staging directory. Removed after a successful replace or a failed stage. Gitignored. |
| `projects/<app>/preview/.opendesignportal-previous/` | Previous `preview/synced/` during replacement. Removed after success. Gitignored. |
| `projects/<app>/.opendesignportal-binding.json` | Pending project id if `project.json` was not renamed into place. Gitignored. Do not delete it while an import result is unverified. |

Staging and the final rename stay on the same filesystem. One failed app does not replace that app's previous `preview/synced/`. A multi-app sync stages every selected app first, then renames. If a later rename fails, completed renames in that run are rolled back to the previous synced directories.

## 6. OpenDesign Integration

This adapter is off by default. For ordinary HTML projects, continue to [Design Assets](#7-design-assets). Install the external tool and start its local daemon only if you want to import or export with it. Use a single app directory such as `projects/my-app/` in OpenDesign. It reads that app's `DESIGN.md`. Keep the repository root outside the binding.

Run the optional adapter scripts directly with Node.js from the repository root. The portal no longer exposes these commands or the `sync` alias in `package.json`.

```bash
node scripts/integrations/opendesign/cli.mjs
node scripts/integrations/opendesign/bind.mjs my-app
node scripts/integrations/opendesign/sync.mjs my-app
npm run build
```

Binding requires an existing app. The adapter verifies or writes `openDesignProjectId` in `project.json` and preserves other fields. Never invent an ID or store a conversation ID or a daemon path. If an import succeeds but saving the ID is interrupted, keep `.opendesignportal-binding.json` and retry the bind after checking the previous result.

`import-folder` always creates a new OpenDesign project. Before calling it, the script looks for the current directory in `metadata.baseDir`, `metadata.userWorkingDir`, `metadata.linkedDirs`, and `resolvedDir`. One match is reused. Several matches stop the command and require `openDesignProjectId` in `project.json`.

The project id belongs to the OpenDesign instance that registered it. Later commands check that the id still points at this directory.

Commit OpenDesign project files: `.od/`, `.od-manifest.json`, `.od-frames/`, and `*.artifact.json`. Do not hand-edit them. Do not commit the daemon database, cache, or runtime config.

### CLI discovery

```bash
node scripts/integrations/opendesign/cli.mjs
```

This prints the selected entry path and the version read from the nearest package whose name is `open-design`, `open-design-packaged-app`, or `@open-design/daemon`. It does not register a project.

Search order:

1. `OPEN_DESIGN_CLI` or `OD_BIN`, if set. An invalid value fails immediately.
2. `od` on `PATH`, skipping macOS `/usr/bin/od` and `/bin/od`.
3. On macOS, `runtime.json` under `~/Library/Application Support/Open Design/launcher/channels/stable/namespaces/release-stable`, then that version's `daemon-cli.mjs`.
4. `/Applications/Open Design.app/.../daemon-cli.mjs`, then the same path under the user `Applications` folder.

The selected binary must list these capabilities in `--help`:

```text
od project list --json
od project info PROJECT_ID --json
od project import-folder PATH --name NAME --json
od files list PROJECT_ID --json
od files read PROJECT_ID FILE_PATH
od export FILE_PATH --project PROJECT_ID --format html --out OUTPUT_PATH
```

Source reference used by this repository: [open-design daemon CLI](https://github.com/nexu-io/open-design/blob/main/apps/daemon/src/cli.ts).

A previous copy of the root README recorded one machine's active launcher as 0.27.3 and showed that version in an example path. The script does not pin a version. Read the version it prints.

### Daemon connection

The adapter uses the official CLI for binding and export. It needs no AI model or MCP server. Its environment overrides apply only to the adapter.

| Variable | Effect |
| --- | --- |
| `OD_DAEMON_URL` | Passed through to the CLI when already set. |
| `OD_SIDECAR_CLIENT_ENDPOINT` | Passed through when already set. |
| Neither set | The script asks the desktop sidecar socket for the current local HTTP URL and passes that URL and socket to the CLI. The desktop daemon uses a dynamic port. |

If the sidecar does not return a URL, this repository does not set `OD_DAEMON_URL`. The CLI then uses its own default. A previous README described that default as `http://127.0.0.1:7456`. This repository does not hardcode that address.

Folder import tokens are requested by the CLI through the sidecar. Missing token, connection refused, and short timeouts retry up to three times. A connection that drops after the request is sent is not retried, and the binding file is kept so the script does not call `import-folder` again.

Large CLI stdout is written to a temp file under the OS temp directory (`opendesignportal-cli-*` or `opendesignportal-export-*`) because a pipe can truncate it. Export status text is kept off the HTML file.

### Optional OpenDesign sync

```bash
node scripts/integrations/opendesign/sync.mjs my-app
node scripts/integrations/opendesign/sync.mjs --all
```

Omitting the slug or using `--all` selects only apps with an existing ID or a pending binding. Ordinary local projects are skipped. Use `node scripts/integrations/opendesign/bind.mjs my-app` to register an app first.

| Sync | Behavior |
| --- | --- |
| Preconditions | The app has `preview/index.html` and the official CLI can reach the matching instance. |
| Reads | The OpenDesign file list and file bytes, plus local files under the app. |
| Writes | `projects/<app>/preview/synced/` after a staged check. Also `preview/synced/.opendesignportal-sync.json`. May update `project.json` when binding. |
| Does not | Edit original design HTML in `preview/`, read or overwrite `prd/`, or deploy. |
| Failure | The previous `preview/synced/` stays. The stage directory is removed. The command prints `错误：` and exits non-zero. |
| Check | The log line `已同步 <slug>：原地使用 N，复制 N，导出 N`. Then `npm run build` or `npm run dev:static` and open the app in a browser. |

Rules:

- HTML already under `preview/` whose static dependencies also resolve inside the app is used in place. It is not exported.
- Standalone HTML elsewhere in the app is copied, with its dependencies, to the same relative path under `preview/synced/`. Example: `screens/home.html` becomes `preview/synced/screens/home.html`.
- Other pages use `od export`. Relative assets that are missing locally are read with `files read` into the stage directory. HTML, CSS, and script references that can be parsed statically are checked. A page that builds asset URLs in JavaScript should live under `preview/` with its assets, and be checked in a browser.
- `preview/synced/` must be generated. If it has no manifest, or the file hashes do not match `.opendesignportal-sync.json`, sync stops and asks you to move those files out. It does not silently relocate handwritten files.
- The workbench `preview/index.html`, `references/`, `project.json`, `DESIGN.md`, `AGENTS.md`, `README.md`, dot-directories such as `.od/`, and `*.artifact.json` are outside the sync design list.
- Commit `preview/synced/` together with `.opendesignportal-sync.json`.
- Sync does not overwrite the original design files.

A link back to the workbench from an exported page is rewritten to a short HTML redirect toward the project viewer. The workbench file itself is not copied as a design page.

Build turns a synced page that also has a public path into a small redirect from the original public URL to `synced/…`, so old links keep working without publishing daemon-dependent bytes at the original path.

The historical `check-local-binding.mjs` diagnostic targets `projects/walk-earn/` and stays outside normal project tests. It writes reports to a temporary directory by default. Set `CANVAS_ACCEPTANCE_DIR` to choose an output directory.

## 7. Design Assets

### Where files go

| Kind | Path inside the app |
| --- | --- |
| Screens | `preview/screens/` |
| Component previews | `preview/components/` |
| Native component sources and tokens | `preview/assets/components/v/<version>/` |
| Prototypes | `preview/prototypes/` |
| Store and ads | `preview/marketing/app-store/`, `google-play/`, `ads/` |
| Page assets | `preview/assets/` |
| Original references | `references/` |
| PRD | `prd/` at the app root |

Preview HTML uses relative paths inside that app's `preview/`. Do not reference `shared/`, `references/`, or another app. Copy a chosen shared file into `preview/assets/` first.

`shared/` is not deployed. Do not change it without an explicit request. `_template/` stays a scaffold. Do not fill it with a real product's design decisions.

### Native Design Components

**Design once. Reuse across screens.** A new project gets its own copy of version `1` from `_template/`. It can run offline over local HTTP after setup. The components use ordinary HTML, CSS, ES modules, Light DOM custom elements and browser events. No framework, component compiler, CDN, account or integration is required.

```text
preview/
  assets/components/v/1/
    index.js               custom element definitions
    styles.css             imports tokens and scoped component styles
    tokens.css             local design values
    icon/                  index.js, styles.css, README.md, paths.js
    button/                index.js, styles.css, README.md
    dialog/                index.js, styles.css, README.md
    tabbar/                index.js, styles.css, README.md
  components/v/1/          icon.html, button.html, dialog.html, tabbar.html,
                           preview.css, preview.js
  screens/
  prototypes/
```

**Component Version.** Load both files from the chosen version in the screen's document. For `preview/screens/home.html` or `preview/prototypes/index.html` use the following markup. Adjust the number of `../` segments for deeper files.

```html
<link rel="stylesheet" href="../assets/components/v/1/styles.css">
<script type="module" src="../assets/components/v/1/index.js"></script>
<odp-button variant="secondary" icon="plus">Add</odp-button>
<odp-icon name="settings" size="20" aria-label="Settings"></odp-icon>
```

The project viewer keeps each preview in its own document. Each document has its own custom element registry. Loading the same implementation twice is safe. A conflicting definition throws before the new set is registered. The build records direct versioned entry references for Copy Prompt and checks that detected `index.js`, `styles.css`, `tokens.css` and the versioned example path agree. This check covers explicit local references, not dynamically constructed imports. Use a fixed directory, never `latest`. Git tracks edits. There is no automatic version upgrade.

Running `create-project` again leaves existing projects intact. To adopt these components in an older project, inspect its current equivalents first. Copy the two matching version directories from the scaffold only where absent, reconcile any existing code by hand, and adapt the local tokens to confirmed project decisions. Never link to `_template/`, `shared/` or another project's files at runtime.

**Design Tokens.** Each version carries CSS custom properties for colors, fonts, spacing, radius, borders, shadows, dimensions, focus and other interaction states. The scaffold provides editable defaults. Demo maps Daylist's established `--primary`, `--font` and other values in its own `tokens.css`. Change shared values there. For a single instance set a documented property such as `style="--odp-button-height: 52px"` on the host. Keep page layout in the project stylesheet.

| Element | Use | Local contract |
| --- | --- | --- |
| `odp-icon` | Use `name`, `size`, `color` and `stroke-width`. A labeled icon is an image. Unlabeled icons are decorative. Unknown names show a question mark. | [Icon](./_template/preview/assets/components/v/1/icon/README.md) |
| `odp-button` | Choose a variant and `sm`, `md` or `lg`. The native `type="button"` emits a single click. Label icon-only actions. `loading` and `disabled` block activation. | [Button](./_template/preview/assets/components/v/1/button/README.md) |
| `odp-dialog` | Compose a heading, body and footer. Use `open()`, `close(value)`, `odp-open`, `odp-close` and optional `backdrop-close`. | [Dialog](./_template/preview/assets/components/v/1/dialog/README.md) |
| `odp-tabbar` | Give each `odp-tabbar-item` a value. Set `active` and handle `odp-change` in the screen. The navigation component owns selection only. | [TabBar](./_template/preview/assets/components/v/1/tabbar/README.md) |

**Preview and extend.** Open `/<app>/#components` after `npm run dev:static`. Rebuild with `npm run build` and reload after editing. A version section shows interactive examples, variants, states, API, usage and the project-relative implementation path. The viewer reads text from the same-origin frame. `preview.js` inserts a clone of `template#usage` into that frame so the displayed example runs against the actual project code. The viewer never registers the project's elements in its own document.

1. Inspect the selected version, local component READMEs, variants, tokens and other consumers. Reuse existing components. Configure attributes, properties, content and CSS variables first.
2. For a compatible extension, edit that project's implementation and scoped styles. Update its README and example. Verify every affected screen. Document breaking changes and keep the stable implementation intact.
3. Only create a new component for a recurring need with no equivalent. Add `<name>/index.js`, `styles.css` and `README.md` in that version. Include the class in the version entry and import the styles in its stylesheet. Use a project-specific element name and scope all selectors.
4. Add `preview/components/v/<version>/<name>.html` using the same entry paths and the existing example pattern. Provide a title, `description`, `odp-variants`, `odp-states` and `odp-api` meta tags, `template#usage` and a measured `data-component-root`. Keep `preview.js` and `preview.css` local to the examples. Other component previews still use their existing cards.

**Build and handoff.** The existing build copies the runtime files to `dist/<app>/assets/components/v/1/` and the examples to `dist/<app>/components/v/1/`. Hand off the screen with its relative dependencies and include local READMEs separately when needed. The Worker serves only the existing public dependency list for shareable screens. The list follows literal module imports and CSS imports, including local SVG definitions in `icon/paths.js`. It does not make entire version directories public. Example HTML and preview-only helpers still require a session. Component READMEs stay out of the build. Static development has no authentication.

### Page catalog

The build scans `preview/`, `preview/synced/`, and the app's `prd/`. It writes `portal/viewer.html` over each app's `preview/index.html` in `dist/` only. Source `preview/index.html` stays the workbench config. Every app uses the same viewer.

Opening a project lands on Screens.

| Path | Catalog group | Viewer tab |
| --- | --- | --- |
| `prd/` at the app root | prd | PRD |
| `screens/` | screens | Screens |
| `prototypes/` | prototypes | Prototypes |
| `components/` | components | Components |
| `marketing/app-store/` | app-store | App Store |
| `marketing/google-play/` | google-play | Google Play |
| `marketing/ads/` | ads | Ads |
| Other HTML | screens | Screens |

App Store and Google Play display HTML boards in separate canvases grouped by folder or configured group. Copied store links require sign-in. Ads retain their file list.

App Store also reads numbered PNGs from `preview/marketing/app-store/<locale>/` at their original dimensions. Within each language, `1.png`, `1-a.png`, and `1-b.png` share a row. The next number starts a new row. Use single-letter suffixes a–z. Matching SVGs are editable sources and do not appear as boards.


Listed extensions: HTML, SVG, common bitmaps, MP4, WebM, and PDF. Outside a category directory, only HTML is listed. `.gitkeep` is not deployed. `preview/index.html` is not a canvas page.

Portal card:

- Title: `project.json` `name`, otherwise the slug.
- Subtitle: slug.
- `desc` is not shown on the card. The home search field still matches `name`, `slug`, and `desc`. Its placeholder is `搜索名称、slug 或简介`.
- The preview href is the slug.
- Icon: the first file that exists in `preview/assets/` among `icon.svg`, `icon.png`, `icon.webp`, `icon.jpg`, `icon.jpeg`, `app-icon.svg`, `app-icon.png`. With no icon, the card shows a monogram of the name.
- The trailing control reads `打开预览` and uses the accent color `#2563EB`, followed by an icon.

### Screens, groups, annotations, and links

`screens.config.js` at the app root may default-export the Screens array. That array replaces the inline `screens` list from `preview/index.html`. Other page settings still come from the JSON script `#opendesignportal-pages`.

| Key | Effect |
| --- | --- |
| `file` | Path relative to `preview/`, such as `screens/today.html`. |
| `label` | Viewer label. |
| `group` or `section` | Screen group. Wins over `<meta name="opendesignportal-group">`. |
| `order` | Sort key. Group order follows the first time a group appears in the sorted list. |
| `device` | `mobile` (390×844), `tablet` (768×1024), or `desktop` (1440×900). |
| `annotations` | `{ x, y, text }` with `x` and `y` as percentages from 0 to 100. |
| `description` | Caption under that screen. Whitespace collapses, and the text is kept to 240 characters. A blank value leaves the layout unchanged. |
| `width` and `height` | On a component, both are required to lock the preview size. Screen sizes below 200 or above 4000 are rejected by the catalog size helper. Component sizes may be shorter than a screen. |
| `prototype` | String path of the prototype entry. |

If `group` is omitted, a first-level directory under `screens/` becomes the group. Flat files such as `home.html`, `home_v2.html`, and `home_v10.html` share the `home` group. Any other standalone file is its own group. Inside a group, configured order comes first. Unordered files follow, then filename version order.

If `device` is omitted, `scripts/catalog.mjs` reads the path. A token `desktop` or `wide` selects desktop. A token `tablet` or `ipad` selects tablet. Every other path is mobile.

If `label` is omitted, the catalog uses the page meta `opendesignportal-label`, then the document `<title>` when that title is not the same as the filename, otherwise a readable form of the filename. Hyphens and underscores become spaces. A word that is all lowercase or all uppercase is capitalized; a mixed-case word is kept. A label that appears more than once in the same list is followed by the file path in parentheses.

`<meta name="opendesignportal-default" content="screens/today.html">` records a default file. The viewer still opens the first group in catalog order. It does not open only that default file. A missing default or a missing configured file produces a build warning, not a failed build.

`<meta name="opendesignportal-prototype">` can set the prototype entry. The `prototype` field in page config wins. If the file is missing, the Prototypes tab is empty. A lone `prototypes/purchase.html` does not become the entry. The default entry is `prototypes/index.html` when that file exists.

Hash routes:

| URL | Opens |
| --- | --- |
| `/<app>/#screens` | First screen group |
| `/<app>/?group=home#screens` | The `home` comparison group |
| `/<app>/#screens/screens/home_v2.html` | The group that contains that file, with that file selected |
| `/<app>/#prd` | Latest PRD version |
| `/<app>/?version=v1.0#prd` | That PRD version |
| `/<app>/#prd/prd/index.html` | A legacy HTML file |
| `/<app>/#prd/prd/v1.0/index.html` | An HTML file inside that version |
| `/<app>/#preview` | Same as `#screens` |

Group links survive refresh and browser history.

Screens behavior in the viewer:

- The left Page Groups list shows each group and its page count. It can be collapsed.
- The first valid group in catalog order is selected on open.
- Only the current group's screen HTML is passed to `components/html-canvas/` as artboards.
- Changing groups destroys the previous canvas.
- A one-page group is centered at 100% width. A multi-page group is fit to width and scrolled to the top.
- The loading layer counts the first visible pages and hides after the canvas emits `ready`.
- Screens use `render-mode="cached"`. Automatic layout uses 4 columns.
- Wheel, trackpad, and the native scrollbar move through later rows. Ctrl or Command plus wheel zooms. The toolbar has Fit All, reset, and open-original.
- Use the AI button on an artboard to open its prompt. **Copy Prompt** includes the project, screen file, task, editing rules, and verification steps. Static preview and failed signing both leave you with repository paths and no share URL.
- With a session and successful signing, the prompt includes a 24-hour link to that screen. **Copy URL** requires a signed link. The toolbar uses the selected screen and the dialog uses the current artboard.
- If the browser has no HTML-in-Canvas API, the viewer lays out iframes at the catalog device size. The buttons stay on the card titles.
- A screen `description` is drawn under that artboard at 12px, at most two lines. The caption keeps its CSS size while the page zooms. Screens without a description keep the previous spacing. The iframe fallback shows the same caption under the frame.
- The canvas component receives artboards and optional action buttons. It does not read the catalog.

Components:

- One white card per HTML file. The bar shows the name, the pixel size, and open-in-new-window.
- Both `width` and `height` in page config fix the iframe. Otherwise the width is 390 and the height is measured from the component root after load, including later resizes.
- The card padding is 16px above and below the iframe. That padding is on the card, not inside the component document.
- Images, video, and PDF in the components folder stay in a file list under the cards.

Ads use a file list. Store categories use the grouped previews described above.

### What not to hand-edit

| Path | Why |
| --- | --- |
| `dist/` | Deleted and rebuilt. |
| `worker/.generated/` | Share manifest written by the build. |
| `preview/synced/**` | Owned by sync. Hand edits fail the next sync until the files are moved out. |
| `.od/`, `.od-manifest.json`, `.od-frames/`, `*.artifact.json` | Written by OpenDesign. |
| Portal links inside generated viewers | The build rewrites `dist/<app>/index.html`. |

## 8. PRD Management

PRD files live in `projects/<app>/prd/`. Sync does not read or overwrite them. The build copies them into `dist/<app>/prd/` and lists them in the viewer.

| Rule | Behavior |
| --- | --- |
| Version directory | `prd/v1.0/`, `prd/v1.1/`, and so on. Each directory is a full copy of that version: documents, attachments, and static assets. Do not overwrite a confirmed historical version. |
| First version | `v1.0`. |
| Requirement change | Copy the previous version to a new directory, keep the full requirements, and update `version.json`. |
| Non-requirement edits | Typos and formatting do not require a new version. Do not bump the version on every agent edit. |
| `version.json` | Optional. Fields are `version`, `date`, and `changelog`. If the file is absent, the version label is the directory name and the date and changelog stay empty. Do not invent them. |
| Sort | Newer version numbers first. `v1.10` sorts before `v1.9`. |
| Legacy | Files that are not inside a version directory stay where they are and appear as Legacy. Do not delete, overwrite, or migrate them unless asked. |
| Viewer | PRD is a tab before Screens. Opening a project still starts on Screens. The toolbar picks a version. The newest is labeled Latest. A single version still shows its number. |
| HTML | Read in an iframe at the document's own layout, not a phone frame. Prefer that version's `index.html`, otherwise the first HTML file. Several HTML files can be switched. Legacy prefers `prd/index.html`. |
| Other documents | Markdown, PDF, Word, Excel, TXT, and similar files are a download list: original name, type, icon, size, and a download button. They are not previewed in the page. |
| Dependencies | CSS, JavaScript, images, and fonts used by an HTML PRD are copied with the page and omitted from the document list. `version.json` is metadata only. |
| Auth | PRD files use the same password gate as the rest of the private site. A screen share token does not open them. |

`version.json` is not a listed document. Download responses set a content disposition for non-HTML PRD files.

## 9. HTML Canvas

The implementation notes, public API, and reproduction steps are in [components/html-canvas/README.md](components/html-canvas/README.md). This section records how the portal uses it and the limits that affect design files.

The renderer uses the browser's HTML-in-Canvas API. It does not use html2canvas or another canvas framework.

| Mode | Behavior |
| --- | --- |
| `cached` | Default for Screens. A same-origin page is snapshotted to a bitmap, then the iframe is released. Pan and zoom reuse the bitmap. Nearby rows can be prepared while budget remains. |
| `live` | Keeps the visible HTML running. Leaving the viewport ends that iframe. Used when a static bitmap cannot be captured. |
| `unsupported` | The component emits `unsupported` and does not build an iframe gallery itself. The portal host then shows device-sized iframes. |

Cached capture waits for fonts and the document, requests a native paint, and stores an `ImageBitmap`. Continuous animation in a design page is frozen at the first completed snapshot because the iframe is released. Do not rely on timers or infinite CSS animation for a screen that must be reviewed in cached mode.

Artboard `src` must be a same-origin relative URL. Absolute URLs, protocol-relative URLs, root-relative paths, `..`, and query strings are rejected.

Automatic layout uses a 64px gap and 4 columns unless the host changes it. The label row is 28px, with 6px between the label and the page.

### Compatibility and limits

- **Experimental.** The viewer checks `requestPaint` and `drawElementImage` at runtime. If unsupported, the portal falls back to frames. Browser observations below are historical and do not guarantee compatibility.
- The canvas sets both `layoutsubtree` and `content="drawable"`. Each painted element is a direct child of the canvas and is marked `drawable`. Chrome 157 uses the latter pair. Older Chromium builds only understand `layoutsubtree` and a direct child. The component uses Light DOM because a shadow root is not part of that child tree.
- Painting happens in the `paint` event. Pan, zoom, size changes, and iframe loads each call `requestPaint()` once. The `paint` callback does not call `requestPaint()` again.
- Pan and zoom are canvas transforms. The iframe keeps the catalog CSS viewport, so media queries use that size. The target width and the zoom transform are not stacked.
- High-DPI setup prefers `ResizeObserver` `device-pixel-content-box`. Otherwise the content box is multiplied by `devicePixelRatio`. `paint` resets the context, then uses `setTransform(zoom, 0, 0, zoom, pan * dpr)` and draws at `world * dpr`. Pixel checks in the component notes covered DPR 1 and DPR 2 on Chrome 158.0.8127.108. An earlier note in the root README said this environment had not been checked against Chrome for the device-pixel ratio. The later component note is the one that records the DPR 1 and 2 check.
- From Chrome 155, 2D `drawElementImage()` returns `undefined` and hit testing is synchronous. Older implementations may return a `DOMMatrix`. Only then is the element's `transform` written.
- On Chrome 158.0.8127.108, passing an `ElementImage` to `drawImage()` or `createImageBitmap()` throws `TypeError`. Passing it to another OffscreenCanvas `drawElementImage()` throws `InvalidStateError`. The final `ImageBitmap` can be drawn with OffscreenCanvas 2D `drawImage()`.
- A snapshot omits cross-origin iframes, cross-origin images, `url()`, SVG `use`, system colors, visited links, spelling markers, pending autofill, and subpixel antialiasing. A source element's own CSS transform is not painted. Overflow is clipped to the border box. `display: none` has no box and cannot be painted.
- Elements are laid out at the canvas origin. The visible position comes from the draw transform.
- Wheel events that enter an iframe's document are not seen by the parent, so the page scrolls itself. Empty canvas, the page name, and the middle button can pan.
- The first paint can throw from `drawElementImage()` when no snapshot exists yet. The error is ignored. The next paint comes from load, resize, or a user action, not from the `paint` callback.
- Iframe success uses the navigation HTTP status. If the browser does not expose a status, the component reads the same-origin URL. A 404 is drawn on that artboard and counted as failed.
- One HTML request has a 20 second limit. If first-screen paint progress does not change for 21 seconds, the component emits `error` with `detail.reason` of `"timeout"`.
- Automatic layout does not move artboards that already have `x` and `y`.

Cache and resolution defaults used by the component:

| Setting | Default |
| --- | --- |
| `cache-bytes` | 67108864 |
| `capture-concurrency` | 2 |
| `columns` | 4 |
| `overscan-rows` | 1 row above and below |
| `max-live-iframes` | 4 |
| `resolution-levels` | 0.25, 0.5, 1, 2 |
| `max-resolution-scale` | 2 |
| `resolution-upgrade-delay` | 250 ms |
| `adaptive-resolution` | true |

A 390×844 CSS design becomes bitmaps of 98×211, 195×422, 390×844, and 780×1688 at those four levels. The iframe stays 390×844 CSS pixels.

Official references cited by the component notes: [Chrome concepts](https://developer.chrome.com/docs/web-platform/html-in-canvas/concepts), [Chrome 2D API](https://developer.chrome.com/docs/web-platform/html-in-canvas/2d), and the [WICG proposal](https://github.com/WICG/html-in-canvas).

## 10. Commands

All commands run from the repository root (`.`). Append npm options after `--`. For Node scripts append arguments directly. Use one argument alternative at a time. A dash means no additional argument is needed. The build effects below include replacing `dist/` and writing `worker/.generated/share-files.json`.

For the exact entry points and chained commands, see [package.json](package.json). Tests use local fixtures. The browser suites need a Chrome installation or a compatible executable selected via `CHROME_BIN`.

### Everyday design

| Command | Purpose | Directory | Arguments | Output | Side effects |
| --- | --- | --- | --- | --- | --- |
| `npm ci` | Install locked dependencies | `.` | — | Installation summary | Replaces node_modules/ |
| `npm run create-project -- my-app` | Create project | `.` | `my-app` | My App | New projects/my-app/ only |
| `npm run dev:static` | Preview locally | `.` | `--port N / -p N` | Loopback URL | Build + HTTP server |

### Build, Worker development and deployment

| Command | Purpose | Directory | Arguments | Output | Side effects |
| --- | --- | --- | --- | --- | --- |
| `npm run build` | Generate site | `.` | — | Project and file counts | Replaces dist/ and share manifest |
| `npm run dev` | Test login locally | `.` | `--port N` | Worker URL | Build + local Wrangler state |
| `npm run deploy` | Deploy all apps | `.` | — | Wrangler result | Build + remote update, approval required |

### Tests and maintenance

| Command | Purpose | Directory | Arguments | Output | Side effects |
| --- | --- | --- | --- | --- | --- |
| `npm test` | Repository tests | `.` | — | Node test summary | Temporary fixtures |
| `npm run test:components` | Component interactions | `.` | — | Browser assertions | Temporary apps and server |
| `npm run test:canvas` | Run four suites | `.` | — | Combined exit status | All four effects below |
| `npm run test:canvas:unit` | Renderer and cache | `.` | — | Node test summary | No report file |
| `npm run test:canvas:integration` | Integration and groups | `.` | — | Node test summary | Local tests |
| `npm run test:canvas:e2e` | Canvas in browser | `.` | — | Case results | Writes canvas-e2e.json |
| `npm run test:canvas:portal` | Viewer and local Worker | `.` | — | Case results | Build + canvas-portal.json |
| `npm run test:canvas:virtualization` | Viewport smoke test | `.` | — | Browser metrics | Writes virtualization-smoke.json |
| `npm run test:canvas:acceptance` | Device checks | `.` | `--headed` | devices.json or headed.json | Report directory and screenshots |

### Benchmarks

| Command | Purpose | Directory | Arguments | Output | Side effects |
| --- | --- | --- | --- | --- | --- |
| `npm run benchmark:canvas` | Compare baseline | `.` | `--stress` | Measurements | Writes canvas-benchmark.json by default |
| `npm run benchmark:canvas:stress` | 200 boards by default | `.` | — | Measurements | Writes canvas-benchmark-stress.json |
| `npm run benchmark:canvas:regression` | Regression runs | `.` | `--job=pilot --counts=12 --repeats=1 --resume` | Run data | Writes reports and checksums |
| `npm run benchmark:canvas:report` | Summarize saved runs | `.` | — | CSV, JSON, Markdown | Overwrites summaries |

### Optional integration only

| Command | Purpose | Directory | Arguments | Output | Side effects |
| --- | --- | --- | --- | --- | --- |
| `node scripts/integrations/opendesign/cli.mjs` | Check optional CLI | `.` | — | Version and path | Probes local CLI |
| `node scripts/integrations/opendesign/bind.mjs` | Register folder | `.` | `my-app` | Binding status | External registration + local metadata |
| `node scripts/integrations/opendesign/sync.mjs` | Export designs | `.` | `my-app / --all` | Sync status | Replaces synced/ on success |
| `node scripts/integrations/opendesign/publish.mjs` | Sync then deploy | `.` | `my-app / --all` | Deployment status | Remote update of entire site, approval required |
| `node scripts/integrations/opendesign/check-local-binding.mjs` | Historical walk-earn only | `.` | — | opendesign.json | Temporary export and report |

For `create-project`, replace the example slug in place. For the optional sync and publish scripts, omitting the slug selects all eligible projects. See section 6 before using them. The historical diagnostic requires a project absent from this checkout.

Run report-producing scripts in a disposable checkout. Output files can overwrite previous runs. Acceptance and regression scripts default to `components/html-canvas/benchmark/reports/phase01-03-full-regression/`. Set `CANVAS_ACCEPTANCE_DIR` to a fresh path. The two legacy review benchmarks require Git object `2b43946`. Check `git cat-file -t 2b43946` first. This object is absent in the tested clone.

### Side effects

| Command | Writes | Failure |
| --- | --- | --- |
| `create-project` | A new `projects/<slug>/` only if absent. | See [Project Management](#5-project-management). Exit code 1. |
| `node scripts/integrations/opendesign/bind.mjs` | External folder registration and local binding fields. | Check pending registration before retrying. |
| `node scripts/integrations/opendesign/sync.mjs` | `preview/synced/`, binding files, locks, and staging directories. | Previous synced preview kept. Exit code 1. |
| `build` | Deletes `dist/`, then recreates it. Writes `worker/.generated/share-files.json`. | Broken screen references exit 1 after printing `错误：`. Warnings for a missing default page, missing page-config file, or missing prototype do not fail the build. |
| `dev` | Same as build, then a local Wrangler process. | Wrangler prints bind or config errors. Missing `PORTAL_PASSWORD` or `SESSION_SECRET` makes the Worker return the config error page. |
| `dev:static` | Same as build, then a Node static server. | If port 8787 is busy and no port was requested, it listens on an ephemeral port and prints that URL. A requested busy port fails. |
| `deploy` | Build, then remote `wrangler deploy`. | Non-zero wrangler status stops the process. Does not read `.dev.vars` into production secrets. |
| `node scripts/integrations/opendesign/publish.mjs` | Adapter sync followed by a full portal deployment. | Stops on a failed step or no eligible projects. |

All deployment and publishing commands change the remote Worker. Run them only on explicit request.

`npm run dev -- --port 8000` appends `--port 8000` to the Wrangler invocation. `npm run dev:static -- --port 8000` is handled by `scripts/dev.mjs`. `PORT` also sets that static port.

## 11. Configuration

### `wrangler.jsonc`

| Field | Value in this repo |
| --- | --- |
| `name` | `opendesignportal` |
| `main` | `worker/entry.js` |
| `compatibility_date` | `2026-12-05` |
| `workers_dev` | `false` |
| `preview_urls` | `false` |
| `assets.directory` | `./dist` |
| `assets.binding` | `ASSETS` |
| `assets.html_handling` | `auto-trailing-slash` |
| `assets.not_found_handling` | `none` |
| `assets.run_worker_first` | `true` |
| `ratelimits[0]` | Name `LOGIN_LIMIT`, namespace `1001`, 10 requests per 60 seconds |

The custom domain is not stored in this file. `workers_dev: false` and `preview_urls: false` mean this config does not publish a workers.dev hostname or a Preview URL. A hostname is attached outside this file, when someone deploys with that account setting.

The rate limit is an account-level counter keyed by `CF-Connecting-IP` in the Worker. It is not memory inside one isolate. A missing or throwing limiter fails closed: login is rejected, and an already valid session can still be used.

### Secrets

The Worker reads:

| Name | Required | Use |
| --- | --- | --- |
| `PORTAL_PASSWORD` | Yes, for any Worker request | The single shared password. There is no username, database, or third-party login. |
| `SESSION_SECRET` | Yes | HMAC key for the session cookie. Use a random value, for example a Base32 string. |
| `SHARE_SECRET` | Required to issue or verify share links | Separate random secret. Rotating it invalidates existing share links immediately. |

With Python 3 (optional), generate a 32-byte Base32 `SESSION_SECRET` (56 characters, including padding `=`):

```bash
python3 -c 'import os,base64; print(base64.b32encode(os.urandom(32)).decode())'
```

Local file, repository root, gitignored:

```bash
PORTAL_PASSWORD=
SESSION_SECRET=
SHARE_SECRET=
```

The file name is `.dev.vars`. Do not commit it. `.env` and `.env.*` are also gitignored.

Only with explicit approval and after [checking the target Worker](#14-deployment), use Wrangler to enter production secrets interactively. Keep secret values out of command arguments and the repository.

```bash
npx wrangler secret put PORTAL_PASSWORD
npx wrangler secret put SESSION_SECRET
npx wrangler secret put SHARE_SECRET
```

Changing `PORTAL_PASSWORD` or `SESSION_SECRET` invalidates cookies already issued. No database cleanup is required. Changing a secret does not by itself redeploy code. Changing the rate-limit block in `wrangler.jsonc` takes effect on the next deploy.

### Optional OpenDesign environment

`OPEN_DESIGN_CLI`, `OD_BIN`, `OD_DAEMON_URL`, and `OD_SIDECAR_CLIENT_ENDPOINT` are optional overrides. See [OpenDesign Integration](#6-opendesign-integration).

### Page config

`projects/<app>/preview/index.html` holds:

- `<title>` for the workbench document title.
- `<meta name="description">`.
- `<meta name="opendesignportal-default">`.
- `<meta name="opendesignportal-prototype">`.
- `<script id="opendesignportal-pages" type="application/json">`.

`projects/<app>/screens.config.js` overrides the screens array when it default-exports an array.

Per-file meta `opendesignportal-label`, `opendesignportal-group`, `opendesignportal-device`, and `opendesignportal-order` are read and then overridden by `#opendesignportal-pages`.

## 12. Local Development

For local login, fill the three values in `.dev.vars` (section 11), run `npm run dev -- --port 54431` on a free port, open the printed URL and enter `PORTAL_PASSWORD`. Test a signed link without a session. Use only disposable local values.

Two local servers exist. They are not interchangeable.

| | `npm run dev` | `npm run dev:static` |
| --- | --- | --- |
| Process | Wrangler local Worker | `scripts/dev.mjs` |
| Auth | Password, session cookie, share links | None |
| Bind address | `127.0.0.1`. The script does not pass `--port`. Wrangler prints the URL. Its usual local port is 8787. | `127.0.0.1:8787`, or another free port if 8787 is taken and you did not pass `--port` |
| Share links | Issued for the current local origin and port | Not available |
| Copy Prompt | Repository paths and a 24-hour URL if signing succeeds | Paths only, with Copy URL disabled in the dialog |
| When to use | Login and share-link checks | Looking at static preview files |

The static server answers `POST /__portal/share` with `{"localOnly":true}`. This response lets the viewer offer file paths without issuing a token or granting access to any URL.

`scripts/dev.mjs` serves `dist/` with `serve-static` extensions `html` and `htm`, so `/<app>/screens/home` and `/<app>/screens/home.html` both resolve. That middleware redirects a directory URL to a trailing slash. Deployed HTML follows `auto-trailing-slash` in `wrangler.jsonc`.

Each local server builds once at startup and does not watch source files. After editing an app, run `npm run build` in a second terminal and reload. Only projects that need a fresh external export require the optional sync step before rebuilding.

Portal URL shape:

```text
/
/<app-name>/
/<app-name>/screens/home.html
```

Preview pages use relative paths.

CI can install, create, test, build, run the local Worker, and deploy from checked-in files without OpenDesign. A remote deployment still needs authorization and Cloudflare credentials.

## 13. Authentication and Sharing

One password protects the deployed site and the local Worker.

| Item | Value |
| --- | --- |
| Cookie name | `opendesignportal_session` |
| Lifetime | 30 days |
| Flags | `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/` |
| Login | `POST /__portal/login` |
| Logout | `POST /__portal/logout`. The viewer button clears the current browser cookie. |
| Rate limit | `LOGIN_LIMIT`, 10 attempts per 60 seconds per `CF-Connecting-IP` |
| Share issue | `POST /__portal/share` on the Worker while logged in. `Origin` must be this site. |
| Share use | `GET` or `HEAD` with the `share` query on one screen URL |
| Share lifetime | 24 hours |
| Cache | Private and shared responses use `Cache-Control: private, no-store`. Shared responses also set `Referrer-Policy: no-referrer`. |

The cookie's middle segment is an HMAC of the current password. Changing the password or `SESSION_SECRET` invalidates old cookies.

A logged-in viewer can issue a link for one screen that is in the build manifest. The holder, including a coding agent, can read that screen with GET or HEAD. The link can be forwarded. Until it expires, it points at whatever is currently published at that URL.

The build collects same-project scripts, styles, images, fonts, media, and animation data referenced by shareable screens and puts those assets on the public list, together with `/favicon.ico`, `/assets/app-icon-512.png`, and `/assets/portal.webmanifest`. A public asset response that is HTML is not served. PRD files, the portal shell, component HTML, and prototype HTML still require a session.

`assets.run_worker_first` sends requests through the Worker first.

Build also writes:

- `dist/robots.txt` with `User-agent: *` and `Disallow: /`.
- `dist/_headers` setting `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet`, `Referrer-Policy: same-origin`, and `X-Content-Type-Options: nosniff` on `/*`.

## 14. Deployment

Deployment is optional and remote. Do not run it without an explicit request.

**Verify the target before publishing.** The configured Worker identifier changed to lowercase `opendesignportal`. Check the intended Cloudflare account, live Worker name, custom domain, and secret bindings. A different name may target a different Worker. The local config change gives no assurance that any deployment, domain, or secret has been migrated.

| Command | Effect |
| --- | --- |
| `npm run deploy` | `node scripts/build.mjs --deploy`. Builds, then `wrangler deploy` from `node_modules/.bin/wrangler`. |
| `node scripts/integrations/opendesign/publish.mjs my-app` | Sync that app through the adapter, then build and deploy the **entire portal**. |
| `node scripts/integrations/opendesign/publish.mjs` or `node scripts/integrations/opendesign/publish.mjs --all` | Sync all apps with an ID or pending binding, then build and deploy the entire portal. Stops if none qualify or any step fails. |

Use `npm run deploy` with no extra arguments. This deploys the entire current workspace without external sync. A slug passed to the optional adapter limits sync only.

The deploy command does not upload `.dev.vars`. Production passwords must already be secrets, or login returns the config error page.

Cloudflare Workers Builds, if connected to this repository, uses:

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Root directory: the repository root

Login on the deployed site needs `PORTAL_PASSWORD` and `SESSION_SECRET`. Share links also need `SHARE_SECRET`.

`worker/.generated/share-files.json` lists the screen URLs and public asset URLs for that build. A screen that computes asset names in script can declare those files with a relative preload so the reference scan can see them.

## 15. Testing and Benchmarks

**Preview check (2026-12-15).** In a disposable copy, `npm test`, `npm run test:canvas` and `npm run test:canvas:virtualization` passed. The dialog event sequence in `npm run test:components` failed on the first run and passed on a separate rerun. Record both results if this recurs. No live deployment was tested.

### Stage 05 · 2026-12-12

New projects and Demo have independent v1 native components. Demo reuses them across eight screens. Run `npm run test:components` to exercise real interactions, repeat mounting, version conflicts, independent documents and edits followed by a rebuild and reload. The extra version exists only in a temporary fixture. `npm run test:canvas` also checks a signed page in a fresh browser context. See the [Stage 05 Implementation Report](stage-05-implementation-report.md).

### Stage 04 · 2026-12-12

Project creation and the default build and publishing paths now use local files. The optional adapter owns external binding and export. Copy Prompt can hand off a screen through its repository path without a signing service. See the [Stage 04 Implementation Report](stage-04-implementation-report.md) for the dependency audit, compatibility notes, test results, and verification limits.

Run `npm test` for repository tests and `npm run build` to check the local catalog and references.

### Browser suites

Tests and benchmarks are local. They do not deploy. Several browser suites need Chrome. `CHROME_BIN` can point at a Chrome binary for the virtualization smoke test. `CANVAS_SMOKE_RESULTS` can name its JSON output.

`npm run test:canvas` runs unit, integration, e2e, and portal in sequence and preserves a failing status. It does not stop the later suites when an earlier one fails.

`npm run test:canvas:acceptance -- --headed` is the headed acceptance entry. `CANVAS_ACCEPTANCE_DIR` selects a fresh measurement directory. For regression jobs only, `--resume` skips completed rounds for the same workspace, browser, script, and arguments. A failed round stays in that directory. A new audit uses a new directory.

Example regression command: `npm run benchmark:canvas:regression -- --job=pilot`. Choose one of `pilot`, `matrix` (default), `budget`, `soak` or `lod`. Use `npm run benchmark:canvas:report` with a complete set of saved inputs.

Environment names used by those scripts and by [components/html-canvas/benchmark/README.md](components/html-canvas/benchmark/README.md): `CANVAS_ACCEPTANCE_DIR`, `CANVAS_E2E_RESULTS`, `CANVAS_SMOKE_RESULTS`, `CANVAS_PORTAL_RESULTS`, `CANVAS_COUNTS`, `CANVAS_RESULTS`, `CANVAS_PHASE2`, `CANVAS_RESUME`, and `PORT`.

### Historical page-group record

Recorded on 2026-12-10 with headless Chrome 158.0.8127.108, a 1440×900 viewport, DPR 1, and native HTML-in-Canvas. The subject was the Walk Earn design set that existed for that measurement: 12 screens became 11 groups. The default group was the splash screen. The `home` group contained `home.html` and `home_v2.html`. Walk Earn is not an app in the current tree. These numbers describe that run only.

| Measurement | Before, all pages | After, default splash | After, two Home versions |
| --- | ---: | ---: | ---: |
| Active design iframes | 12 | 1 | 2 |
| Renderer RSS total (MiB) | 815.1 | 541.1 | 617.5 |
| Navigation to first valid canvas paint (ms) | 406.8 | 68.8 | 156.0 |
| Pan and zoom frame rate (frames/s) | 9.4 | 60.0 | 18.1 |
| Frame interval P95 (ms) | 133.3 | 16.7 | 66.8 |

Each column was a fresh browser, five starts, median of each metric. Timing used a local static server and a new browser profile, from navigation until the component emitted `ready`. RSS was sampled from every renderer process of that Chrome instance after the loading layer closed, the view reset to 80% zoom, and JS garbage was collected. Pan was a continuous drag on empty canvas across 120 `requestAnimationFrame` gaps, alternating wheel zoom every 5 frames. The frame rate includes animation cost inside the design pages.

The same note said the local Worker was checked group by group for canvas and iframe fallback. The first navigation requested only the splash. Switching detached the old iframe. After several switches, only the final group updated progress. Both Home versions were visible together. Deep links, back and forward, Copy Prompt, and signed HTML URLs were checked in a browser.

### Other recorded runs

Full tables, hardware, and reproduction commands stay in:

- [components/html-canvas/benchmark/README.md](components/html-canvas/benchmark/README.md) — 2026-12-10, arm64 macOS 27.0.1, headless Chrome 158.0.8127.108, baseline commit `2b43946`, 260×340 boards, viewport 1280×900, component viewport 1200×465, DPR 1.
- [components/html-canvas/benchmark/lod-results.md](components/html-canvas/benchmark/lod-results.md) — 2026-12-11, headless Chrome 158.0.8127.108, cached mode, 64 MiB budget, concurrency 2.
- [components/html-canvas/benchmark/virtualization-results.md](components/html-canvas/benchmark/virtualization-results.md) — Apple M4, headless Chrome 158.0.8127.108. The frozen baseline archive is `components/html-canvas/benchmark/baselines/phase03-before-virtualization.tar.gz`, SHA-256 `fcbf72b0bb052a50c40c97654fffeba668609e940150a0ddfcde261c06b8548f`, Git HEAD `2b439466cb28930795f7d017beb967f615b794e9` plus uncommitted files at freeze time.
- [components/html-canvas/benchmark/reports/phase01-03-full-regression/](components/html-canvas/benchmark/reports/phase01-03-full-regression/) — saved regression artifacts, including Walk Earn screenshots from that run.

Those reports include Walk Earn because that was the fixture. Do not treat a missing `projects/walk-earn` directory as a failed product feature.

Component benchmark summary from the 2026-12-10 independent-component run. The arrow is old path to cached path. The idle-CPU column and the remaining Phase 02 notes stay in the linked benchmark file.

| Boards | First paint ms | Iframes after first paint | Renderer RSS after browse (MiB) | Pan/zoom FPS | P95 ms |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 12 | 52 → 107 | 12 → 0 | 531.5 → 526.0 | 60.0 → 60.0 | 16.7 → 16.7 |
| 20 | 94 → 105 | 20 → 0 | 544.5 → 530.1 | 60.0 → 60.0 | 16.8 → 16.7 |
| 50 | 148 → 115 | 50 → 0 | 592.0 → 530.9 | 60.0 → 60.0 | 16.7 → 16.8 |
| 100 | 310 → 120 | 100 → 0 | 660.9 → 533.0 | 60.0 → 60.0 | 16.7 → 16.8 |

Walk Earn Home group, same day, same 12 screens, median of three runs:

| Home, two versions | Old | Cached |
| --- | ---: | ---: |
| First valid paint ms | 83.6 | 161.6 |
| Active iframes after first paint | 2 | 0 |
| Zoom FPS | 7.5 | 60.0 |
| Zoom P95 ms | 266.7 | 16.8 |
| `drawElementImage` during zoom | 124 | 0 |
| `drawImage` during zoom | 0 | 62 |
| Renderer RSS before zoom (MiB) | 650.0 | 647.6 |

The sum of first-valid-paint times across 11 groups was 748.7 ms old and 1,006.6 ms cached. Most groups had one page, so the first capture added time when switching groups.

### Known limitations

- Editing is file-based. There is no built-in visual editor, real-time coediting, user directory or per-project access control. Git history requires your own commits. Assets live in folders. External dependencies can break offline use.
- Native painting is experimental. Test interaction in the original HTML page. The local Worker and static server were exercised locally. Production deployment, GitHub Pages, Vercel and subpath hosting are **not verified**.

## 16. Troubleshooting

| Symptom | What to check |
| --- | --- |
| `npm ci` fails | Run `node -v` and `npm -v`, verify `package-lock.json` is present and check registry connectivity. If the lock and package disagree, use matching versions from the same checkout. Retry `npm ci` with dev dependencies. |
| Server fails to start | Run `npm run build` separately to isolate errors. For an occupied explicit port, try `npm run dev:static -- --port 8000` on a free port. Open the printed URL. |
| Missing app or stale preview | Check `projects/my-app/preview/index.html` and the slug. Run `npm run build`, confirm the app count and reload `/` with search cleared. Edit sources, never `dist/`. |
| Missing page or assets | Open `/my-app/screens/home.html` directly. Inspect Network for 404s, check exact case and relative paths, then check the Screens group and any `screens.config.js` overrides. |
| Plain component text | Open `/my-app/#components`. Verify both v1 entries return 200, the script uses `type="module"` and the page console has no module errors. Use HTTP instead of `file://`. |
| Hosted assets return 404 or login HTML | Check the request path against `dist/`. Serve from the domain root. Compare signed and logged-in access with `worker/.generated/share-files.json`. Correct source references and rebuild before an authorized redeploy. |
| `<slug> 被锁定` | Wait for the current project operation. If that process is gone, remove the empty `.opendesignportal-<slug>.lock` directory and retry. |
| Build prints `错误：` and exits 1 | A screen reference does not resolve, or a synced manifest entry is missing. The message includes the path. |
| Build warns about a default page or prototype | The meta or page-config path is not in the catalog. The build still finishes. |
| Local Worker shows a config error | `.dev.vars` needs `PORTAL_PASSWORD` and `SESSION_SECRET`. Share also needs `SHARE_SECRET`. |
| Login returns 429 | The `LOGIN_LIMIT` binding counted 10 attempts in 60 seconds for that IP. |
| Login returns 503 | The limiter binding is missing or threw. This fails closed. |
| Copy Prompt contains only file paths | Expected in static preview. To issue a signed URL, use the authenticated Worker and check `SHARE_SECRET`. |
| Blank canvas | Check the original URL and console. Without native support, expect the portal iframe fallback after `unsupported`. |
| A screen looks clipped or missing images in the canvas | See the snapshot limits in [HTML Canvas](#9-html-canvas). Cross-origin images, `url()` assets, and `display: none` content are not painted. |
| `npm run dev` and `dev:static` disagree about ports | They are different servers. See [Local Development](#12-local-development). |

### Optional OpenDesign integration only

| Symptom | What to check |
| --- | --- |
| `找不到支持项目、文件及 HTML 导出的 OpenDesign CLI` | Install OpenDesign, or set `OPEN_DESIGN_CLI` to `daemon-cli.mjs` or a compatible `od`. Run `node scripts/integrations/opendesign/cli.mjs`. |
| `系统 od 不能用作 OpenDesign CLI` | `PATH` resolved to `/usr/bin/od` or `/bin/od`. Set `OPEN_DESIGN_CLI`. |
| `无法连接 OpenDesign Daemon` | Open the desktop app. Confirm `OD_DAEMON_URL` or `OD_SIDECAR_CLIENT_ENDPOINT` if you overrode them. |
| `同一目录已关联多个 OpenDesign 项目` | Put the correct `openDesignProjectId` in that app's `project.json`. |
| `上次导入结果未确认` | If OpenDesign shows the project, write its id into `project.json`. If it does not, remove `.opendesignportal-binding.json` and retry. Do not remove the binding file when an import may have succeeded. |
| `同步目录含有新增或手工修改的文件` | `preview/synced/` does not match its manifest. Move the handmade files out. Do not edit synced output in place. |

## 17. Agent Guide

Read [AGENTS.md](AGENTS.md) before editing. For an app task, also read that app's `AGENTS.md` and `DESIGN.md`. Unfilled `DESIGN.md` entries are not decisions. Do not invent colors, type, spacing, radius, shadow, icons, components, or interaction rules for those blanks.

Do not deploy, publish, or run `wrangler secret put` unless the user explicitly asks. Do not commit secrets, `.dev.vars`, or conversation logs.

**Quick reference.** Follow the root and app rules first. For `my-app` use `projects/my-app/preview/screens/home.html` and the two matching v1 imports in [Create your first UI](#create-your-first-ui). Keep changes out of `portal/`, `components/html-canvas/`, `scripts/`, `worker/`, `_template/` and unrelated projects. Verify `/my-app/#screens` and the original page. For component edits run `npm run test:components`. For authorized Core or integration boundary changes run `npm test` and `npm run build`. Report failed or skipped checks separately.

### Edit and verify an app

Use the [Component Reuse Protocol](AGENTS.md#component-reuse-protocol) for screens and prototypes. Copy Prompt includes the detected component entry when available. For a historical page follow its actual imports. Keep the receiving codebase's own conventions when implementing a handoff elsewhere.

1. For a fresh checkout, run `npm ci` from the repository root. For a new project, replace `my-app` in `npm run create-project -- my-app` with the requested slug. Existing projects can be edited directly.
2. Read the app rules, `project.json` if present, the relevant `prd/` version, and the existing preview files. Check `preview/index.html` for page settings and `screens.config.js` for screen overrides. Keep each app's visual decisions separate.
3. Make scoped source edits within that app. Put runnable files in [Design Assets](#7-design-assets) locations. Use relative paths under `preview/`. Keep original references and historical requirements intact.
4. Start `npm run dev:static` or rebuild with `npm run build` and reload a running server. Open `/` and `/<app-name>/`. Verify the affected tabs, links, and asset requests in a browser. For login and signed sharing, use `npm run dev` with local secrets.
5. For handoff, open the screen's AI button and copy the prompt. A local recipient needs access to the referenced HTML and assets. Treat signed links as temporary access credentials. Do not log or commit them.
6. If asked to commit, include the full current change except gitignored files, including generated exports and their manifest when present.

### Generated files and optional tools

Never hand-edit `dist/`, `worker/.generated/`, or `preview/synced/`. A prompt can point at a generated preview for reference. Change its original source. Only when the user chooses external export, follow [OpenDesign Integration](#6-opendesign-integration). Preserve tool metadata and rebuild after a successful export.

### PRD versions

Put a new formal requirements version in a new `prd/vX.Y/` directory with the full document set. Update `version.json` with confirmed details. Leave legacy files in place. Do not invent a date or changelog. Do not bump a version for formatting.

### Actions that need an explicit yes

- `npm run deploy`
- `node scripts/integrations/opendesign/publish.mjs`
- `npx wrangler secret put …`
- Editing another app or `shared/`
- Deleting an app directory, a PRD version, or a lock that might still be live
- Force-pushing, or any other remote Git operation the user did not ask for
