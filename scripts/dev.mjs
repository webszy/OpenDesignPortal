import { once } from "node:events";
import { createServer, STATUS_CODES } from "node:http";
import { realpath } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import serveStatic from "serve-static";
import { prdContentDisposition } from "./prd-http.mjs";

const host = "127.0.0.1";
const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const serve = serveStatic(dist, { extensions: ["html", "htm"], fallthrough: false });

export const server = createServer((request, response) => {
  const { pathname } = new URL(request.url ?? "/", "http://127.0.0.1");
  // Local previews can hand off repository paths but cannot issue access tokens.
  if (request.method === "POST" && pathname === "/__portal/share") {
    response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    response.end(JSON.stringify({ localOnly: true }));
    return;
  }
  const disposition = prdContentDisposition(pathname);
  if (disposition) response.setHeader("Content-Disposition", disposition);
  serve(request, response, error => {
    if (response.headersSent) {
      response.destroy();
      return;
    }
    const status = error?.statusCode ?? 500;
    response.writeHead(status, error?.headers);
    response.end(STATUS_CODES[status]);
  });
});

async function listen(port) {
  server.listen(port, host);
  await once(server, "listening");
}

if (import.meta.main ?? (process.argv[1] && pathToFileURL(await realpath(process.argv[1])).href === import.meta.url)) {
  const { values } = parseArgs({ options: { port: { type: "string", short: "p" } } });
  const requestedPort = values.port ?? process.env.PORT;
  try {
    await listen(Number(requestedPort ?? 8787));
  } catch (error) {
    if (error.code !== "EADDRINUSE" || requestedPort !== undefined) throw error;
    await listen(0);
  }
  console.log(`本地预览 http://${host}:${server.address().port}/`);
}
