import { serve } from '../benchmark/server.mjs';

import { chromium } from 'playwright-core';

function options() {
  const executablePath = process.env.CHROME_BIN;
  return {channel:executablePath ? undefined : 'chrome',executablePath,headless:true,
    args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']};
}
export const openBrowser = ({headed=false}={}) => chromium.launch({...options(),headless:!headed});
export async function openBenchmarkBrowser({headed=false}={}) {
  const server = await chromium.launchServer({...options(),headless:!headed});
  const browser = await chromium.connect(server.wsEndpoint());
  return {browser, launchArgs:server.process().spawnargs, async close() {
    // A frozen renderer must not hold subsequent measurements open.
    const child = server.process();
    const exited = child.exitCode !== null || child.signalCode !== null ? Promise.resolve() : new Promise(resolve => child.once('exit',resolve));
    const timeout = setTimeout(() => child.kill('SIGKILL'), 8000);
    try {
      void browser.close().catch(() => {});
      void server.close().catch(() => {});
      await exited;
    } finally { clearTimeout(timeout); }

  }};
}
export {serve};
