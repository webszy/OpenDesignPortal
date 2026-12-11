import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const modules = new Set(['index.js', 'html-canvas.js', 'renderer.js', 'viewport-content.js', 'virtualizer.js', 'cache-manager.js', 'resolution-manager.js']);
export async function serve({baseline, phase2, port = 0} = {}) {
  const server = http.createServer(async (req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    const [folder, file] = pathname.slice(1).split('/');
    let target;
    if (/^\/(alpha|beta)\/home\.html$/.test(pathname)) {
      res.writeHead(200, {'Content-Type':'text/html','Cache-Control':'no-store'});
      res.end(`<style>body{margin:0;background:${folder==='alpha'?'#124578':'#983214'}}</style>`);
      return;
    }
    if (['/review.js','/e2e.js'].includes(pathname)) target = path.join(here, '../tests', file || folder);
    if (/^\/fixtures\/(complex|dynamic|broken|slow|timeout)\.html$/.test(pathname)) {
      if (file === 'slow.html' || file === 'timeout.html') {
        const timer = setTimeout(() => res.end('<!doctype html><body style="margin:0;background:teal">Slow board'), file === 'slow.html' ? 300 : 22000);
        res.on('close', () => clearTimeout(timer));
        return;
      }
      target = path.join(here, '../tests/fixtures', file);
    }
    if (modules.has(file) && folder === 'phase2' && phase2) target = path.join(phase2, file);
    if (['/current/examples/basic.html','/current/examples/screens/home.html','/current/examples/screens/wallet.html','/current/styles.css'].includes(pathname)) target = path.join(here,'..',pathname.slice('/current/'.length));
    if (pathname === '/') target = path.join(here, 'index.html');
    if (['/lod.js', '/quality.html', '/verify.js', '/acceptance.js'].includes(pathname)) target = path.join(here, pathname.slice(1));
    if (/^\/fixtures\/board-\d+\.html$/.test(pathname)) target = path.join(here, 'fixture.html');
    if (modules.has(file) && folder === 'current') target = path.join(here, '..', file);
    if (modules.has(file) && folder === 'baseline' && baseline) target = path.join(baseline, file);
    try {
      if (!target) throw new Error('unknown fixture');
      const content = await readFile(target);
      res.writeHead(200, { 'Content-Type': target.endsWith('.js') ? 'text/javascript' : target.endsWith('.css') ? 'text/css' : 'text/html', 'Cache-Control': 'no-store' });
      res.end(content);
    } catch { res.writeHead(404).end(); }
   });
  await new Promise((resolve,reject) => server.once('error',reject).listen(port,'127.0.0.1',resolve));
  return {url:`http://127.0.0.1:${server.address().port}`, close:() => { server.closeAllConnections(); return new Promise(resolve=>server.close(resolve)); }};
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const {url} = await serve({baseline:process.argv[2], port:Number(process.env.PORT || 18790)});
  console.log(`Benchmark at ${url}/`);
}
