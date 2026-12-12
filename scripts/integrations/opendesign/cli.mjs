import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { access, mkdtemp, open, readFile, realpath, rm, stat } from "node:fs/promises";
import { createConnection } from "node:net";
import { StringDecoder } from "node:string_decoder";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const entry = "Open Design.app/Contents/Resources/app/prebundled/daemon/daemon-cli.mjs";
const launcher = path.join(os.homedir(), "Library/Application Support/Open Design/launcher/channels/stable/namespaces/release-stable");
let selected;
let daemonEnv;

async function readVersion(file) {
  for (let dir = path.dirname(file); dir !== path.dirname(dir); dir = path.dirname(dir)) {
    try {
      const pkg = JSON.parse(await readFile(path.join(dir, "package.json"), "utf8"));
      if (/^(?:open-design(?:-packaged-app)?|@open-design\/daemon)$/.test(pkg.name) && pkg.version) return pkg.version;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
}

async function candidates() {
  const configured = process.env.OPEN_DESIGN_CLI || process.env.OD_BIN;
  if (configured) return [path.resolve(configured)];
  const paths = (process.env.PATH || "").split(path.delimiter).filter(Boolean).map(dir => path.join(dir, "od"));
  if (process.platform === "darwin") {
    try {
      const { active } = JSON.parse(await readFile(path.join(launcher, "runtime.json"), "utf8"));
      if (/^\d+[\w.-]*$/.test(active?.version)) paths.push(path.join(launcher, "versions", active.version, "payload", entry));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    paths.push(path.join("/Applications", entry), path.join(os.homedir(), "Applications", entry));
  }
  return paths;
}

function probe(command, prefix, args) {
  const result = spawnSync(command, [...prefix, ...args], { encoding: "utf8", timeout: 10000 });
  return result.status === 0 ? result.stdout : "";
}

// The desktop app publishes a random daemon port on this socket. The hash
// inputs are the running app's sidecar stamp, the same ones the CLI uses.
function packagedDaemonSocket() {
  const principal = String(process.getuid?.() ?? process.env.USER ?? "unknown");
  const stamp = ["channel=stable", "namespace=release-stable", "source=packaged", "mode=runtime", "app=daemon"].join("\n");
  const digest = createHash("sha256").update(`${principal}\n${stamp}`).digest("hex").slice(0, 32);
  const endpoint = path.join(os.tmpdir(), `od-sidecar-${principal}`, `${digest}.sock`);
  if (process.platform === "darwin" && Buffer.byteLength(endpoint) > 103) {
    return path.join("/tmp", `od-sidecar-${principal}`, `${digest}.sock`);
  }
  return endpoint;
}

function sidecarStatus(socketPath) {
  return new Promise((resolve) => {
    const socket = createConnection(socketPath);
    let buffer = "";
    const decoder = new StringDecoder("utf8");
    const timer = setTimeout(() => { socket.destroy(); resolve(null); }, 3000);
    const finish = (url) => { clearTimeout(timer); socket.destroy(); resolve(url); };
    socket.on("error", () => finish(null));
    socket.on("connect", () => socket.write(`${JSON.stringify({ type: "sidecar:status" })}\n`));
    socket.on("data", (chunk) => {
      buffer += decoder.write(chunk);
      const newline = buffer.indexOf("\n");
      if (newline < 0) return;
      try {
        const response = JSON.parse(buffer.slice(0, newline));
        const url = response?.result?.url ?? response?.url;
        finish(typeof url === "string" && /^https?:\/\//.test(url) ? url : null);
      } catch { finish(null); }
    });
  });
}

// Child processes must not inherit a stale URL. Callers can still override either value.
async function daemonLaunchEnv(refresh = false) {
  if (daemonEnv && !refresh) return daemonEnv;
  const env = {};
  const configuredSocket = process.env.OD_SIDECAR_CLIENT_ENDPOINT;
  const socket = configuredSocket || packagedDaemonSocket();
  if (!configuredSocket) {
    try { await access(socket); env.OD_SIDECAR_CLIENT_ENDPOINT = socket; }
    catch (error) { if (error.code !== "ENOENT") throw error; }
  }
  if (!process.env.OD_DAEMON_URL && (configuredSocket || env.OD_SIDECAR_CLIENT_ENDPOINT)) {
    const url = await sidecarStatus(configuredSocket || env.OD_SIDECAR_CLIENT_ENDPOINT);
    if (url) env.OD_DAEMON_URL = url;
  }
  daemonEnv = env;
  return env;
}

export async function resolveOpenDesignCli() {
  if (selected) return selected;
  const configured = process.env.OPEN_DESIGN_CLI || process.env.OD_BIN;
  for (const candidate of await candidates()) {
    let file;
    try {
      file = await realpath(candidate);
      if (file === "/usr/bin/od" || file === "/bin/od") throw new Error(`系统 od 不能用作 OpenDesign CLI：${file}`);
      const js = /\.[cm]?js$/i.test(file);
      await access(file, js ? constants.R_OK : constants.X_OK);
      const command = js ? process.execPath : file;
      const args = js ? [file] : [];
      const help = {
        project: ["project list", "project info", "project import-folder", "--name", "--json"],
        files: ["files list", "files read", "--json"],
        export: ["od export", "--project", "--format", "html", "--out"],
      };
      for (const [group, required] of Object.entries(help)) {
        const usage = probe(command, args, [group, "--help"]);
        if (!required.every(token => usage.includes(token))) throw new Error(`${file} 的 ${group} --help 未列出所需命令或参数`);
      }
      const version = await readVersion(file) || probe(command, args, ["--version"]).match(/\b\d+\.\d+\.\d+[\w.-]*/)?.[0] || "版本未提供";
      selected = { path: file, command, args, version };
      return selected;
    } catch (error) {
      if (configured) throw new Error(`OpenDesign CLI 配置无效：${candidate}。 ${error.message}`);
    }
  }
  throw new Error("找不到支持项目、文件及 HTML 导出的 OpenDesign CLI。请设置 OPEN_DESIGN_CLI 为可执行文件或 daemon-cli.mjs 的路径。");
}

function commandError(args, result) {
  if (result.error) return Object.assign(result.error, { ambiguous: result.error.code === "ETIMEDOUT" });
  const detail = (result.stderr || "").trim() || `退出状态 ${result.status ?? result.signal}`;
  if (/ECONNRESET|EPIPE|UND_ERR_SOCKET/.test(detail) || result.signal) {
    return Object.assign(new Error(`OpenDesign 命令中断：${detail}`), { ambiguous: true });
  }
  if (/ECONNREFUSED|fetch failed|EPERM/.test(detail)) {
    return new Error("无法连接 OpenDesign Daemon。请检查桌面应用和 OD_DAEMON_URL 或 OD_SIDECAR_CLIENT_ENDPOINT。");
  }
  return new Error(`OpenDesign ${args[0]} 失败：${detail}`);
}

// Minting an import token can miss the daemon's 800ms window and surface as
// "token missing" before any project is created. A dropped connection after
// the request is sent stays ambiguous and is not retried.
const retryableFailure = /token missing|ECONNREFUSED|timed out|desktop-auth-pending|fetch failed|EPERM|无法连接/;

// The packaged CLI exits immediately after stdout.write. A pipe can truncate
// large JSON responses and binary assets. A regular file descriptor is synchronous.
async function run(args, output) {
  const cli = await resolveOpenDesignCli();
  const temp = output ? null : await mkdtemp(path.join(os.tmpdir(), "opendesignportal-cli-"));
  const file = output || path.join(temp, "stdout");
  try {
    let failure;
    for (let attempt = 1; attempt <= 3; attempt++) {
      const handle = await open(file, "w", 0o600);
      let result;
      try {
        result = spawnSync(cli.command, [...cli.args, ...args], {
          stdio: ["ignore", handle.fd, "pipe"],
          encoding: "utf8",
          timeout: 120000,
          env: { ...process.env, ...await daemonLaunchEnv(attempt > 1) },
        });
      } finally {
        await handle.close();
      }
      if (!result.error && result.status === 0) return output ? undefined : await readFile(file, "utf8");
      failure = commandError(args, result);
      const retry = attempt < 3 && !failure.ambiguous && retryableFailure.test(`${failure.message}\n${result.stderr || ""}`);
      if (!retry) throw failure;
      await new Promise(resolve => setTimeout(resolve, 400 * attempt));
    }
    throw failure;
  } finally {
    if (temp) await rm(temp, { recursive: true, force: true });
  }
}

async function json(args) {
  const text = await run([...args, "--json"]);
  try { return JSON.parse(text); }
  catch { throw Object.assign(new Error(`OpenDesign ${args.slice(0, 2).join(" ")} 的 JSON 不完整或格式错误`), { ambiguous: true }); }
}

function rows(data, key) {
  const items = Array.isArray(data) ? data : data?.[key];
  if (!Array.isArray(items)) throw new Error(`OpenDesign 返回值缺少 ${key} 列表`);
  return items;
}

export function projectIdFrom(data) {
  const id = data?.project?.id ?? data?.id;
  if (typeof id !== "string" || !id.trim()) throw new Error("OpenDesign 返回值缺少项目 ID");
  return id;
}

function addDirectory(value, into) {
  if (typeof value === "string" && path.isAbsolute(value)) into.add(value);
}

// Folder identity lives in baseDir, userWorkingDir, and linkedDirs. resolvedDir
// is only an extra candidate: for some projects it is the daemon data directory.
function collectDirectories(record, into, includeResolved) {
  if (!record || typeof record !== "object") return;
  addDirectory(record.metadata?.baseDir, into);
  addDirectory(record.baseDir, into);
  addDirectory(record.metadata?.userWorkingDir, into);
  addDirectory(record.userWorkingDir, into);
  const linked = record.metadata?.linkedDirs ?? record.linkedDirs;
  if (Array.isArray(linked)) for (const item of linked) addDirectory(item, into);
  if (includeResolved) addDirectory(record.resolvedDir, into);
}

function registeredDirectories(info) {
  const dirs = new Set();
  collectDirectories(info, dirs, true);
  collectDirectories(info?.project, dirs, true);
  return [...dirs];
}

function hasUserDirectory(info) {
  const dirs = new Set();
  collectDirectories(info, dirs, false);
  collectDirectories(info?.project, dirs, false);
  return dirs.size > 0;
}

async function matches(directory, registered) {
  try { return await realpath(registered) === directory; }
  catch (error) { if (error.code === "ENOENT") return false; throw error; }
}

async function matchesAny(directory, registered) {
  for (const candidate of registered) if (await matches(directory, candidate)) return true;
  return false;
}

export async function verifyProject(id, directory, requireFolder) {
  const info = await json(["project", "info", id]);
  const registered = registeredDirectories(info);
  const local = await matchesAny(await realpath(directory), registered);
  if (projectIdFrom(info) !== id || (!local && (registered.length > 0 || requireFolder))) {
    throw new Error(`OpenDesign 项目 ${id} 与本地目录不匹配：${directory}`);
  }
  return local;
}

export async function findProjectIdByDirectory(directory) {
  const canonical = await realpath(directory);
  const projects = rows(await json(["project", "list"]), "projects");
  const found = new Set();
  for (const project of projects) {
    const id = projectIdFrom(project);
    let registered = registeredDirectories(project);
    if (!hasUserDirectory(project)) registered = registeredDirectories(await json(["project", "info", id]));
    if (await matchesAny(canonical, registered)) found.add(id);
  }
  if (found.size > 1) throw new Error("同一目录已关联多个 OpenDesign 项目，请在 project.json 中指定正确的 ID。");
  return [...found][0];
}

export async function importFolder(directory, name) {
  const result = await json(["project", "import-folder", directory, "--name", name]);
  try { return projectIdFrom(result); }
  catch (error) { throw Object.assign(error, { ambiguous: true }); }
}

export async function listProjectFiles(id) {
  const files = new Map();
  for (const item of rows(await json(["files", "list", id]), "files")) {
    if ([item?.type, item?.kind].some(kind => kind === "dir" || kind === "directory")) continue;
    const rel = (typeof item === "string" ? item : item?.path ?? item?.name);
    if (typeof rel !== "string" || !rel) throw new Error("OpenDesign 文件列表缺少相对路径");
    const normalized = rel.replace(/^\.\//, "");
    if (!normalized || /[\\\0]/.test(normalized) || /^[a-z]:/i.test(normalized) ||
        normalized.split("/").some(part => !part || part === "." || part === "..")) {
      throw new Error(`OpenDesign 文件列表含有无效相对路径：${rel}`);
    }
    files.set(normalized, item.size);
  }
  return files;
}

export function readProjectFile(id, rel, destination) {
  return run(["files", "read", id, rel], destination);
}

// `od export` writes the HTML to --out and also prints a status line on stdout.
// Those streams must stay apart; otherwise the status line overwrites the HTML.
export async function exportHtmlFile(id, rel, destination) {
  const output = path.resolve(destination);
  const temp = await mkdtemp(path.join(os.tmpdir(), "opendesignportal-export-"));
  try {
    await run(["export", rel, "--project", id, "--format", "html", "--out", output], path.join(temp, "stdout"));
    const info = await stat(output);
    if (!info.isFile() || info.size === 0) throw new Error(`导出没有生成 HTML：${rel}`);
    const head = await readFile(output, "utf8");
    if (head.startsWith("wrote ")) throw new Error(`导出文件被 CLI 状态行覆盖：${rel}`);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

if (import.meta.main ?? (process.argv[1] && pathToFileURL(await realpath(process.argv[1])).href === import.meta.url)) {
  try {
    const cli = await resolveOpenDesignCli();
    console.log(`OpenDesign CLI ${cli.version}\n${cli.path}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
