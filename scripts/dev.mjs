import { once } from "node:events";
import { createServer, STATUS_CODES } from "node:http";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import serveStatic from "serve-static";
import { prdContentDisposition } from "./prd-http.mjs";

const { values } = parseArgs({ options: { port: { type: "string", short: "p" } } });
const requestedPort = values.port ?? process.env.PORT;
const host = "127.0.0.1";
const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const serve = serveStatic(dist, { extensions: ["html", "htm"], fallthrough: false });

const server = createServer((request, response) => {
  const disposition = prdContentDisposition(new URL(request.url ?? "/", "http://127.0.0.1").pathname);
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

try {
  await listen(Number(requestedPort ?? 8787));
} catch (error) {
  if (error.code !== "EADDRINUSE" || requestedPort !== undefined) throw error;
  await listen(0);
}
console.log(`本地预览 http://${host}:${server.address().port}/`);
