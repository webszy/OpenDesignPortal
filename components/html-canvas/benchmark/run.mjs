// Chrome DevTools Protocol over private pipes, against the local benchmark server.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const executable = process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base = `http://127.0.0.1:${process.env.PORT || 18790}/`;
const output = process.argv[2] || 'benchmark-results.json';
const counts = (process.env.COUNTS || '12,20,50,100').split(',').map(Number);
const results = [];
const lod = process.argv.includes('--lod');
const contentCounters = ['hits', 'misses', 'captureMs', 'prepareMs', 'captures', 'evictions', 'fallbacks', 'upgrades', 'downgrades'];

function connect(chrome) {
  let id = 0;
  let buffer = '';
  const pending = new Map();

  function rejectAll(message) {
    for (const request of pending.values()) request.reject(Error(message));
    pending.clear();
  }
  chrome.once('exit', () => rejectAll('Chrome exited'));
  chrome.once('error', error => rejectAll(error.message));
  chrome.stdio[4].setEncoding('utf8').on('data', chunk => {
    buffer += chunk;
    let end;
    while ((end = buffer.indexOf('\0')) >= 0) {
      const message = JSON.parse(buffer.slice(0, end));
      buffer = buffer.slice(end + 1);
      if (message.method === 'Inspector.targetCrashed') rejectAll('Chrome renderer crashed');
      const request = pending.get(message.id);
      if (!request) continue;
      pending.delete(message.id);
      if (message.error) request.reject(Error(message.error.message));
      else request.resolve(message.result);
    }
  });
  return async function send(method, params = {}, sessionId) {
    const key = ++id;
    let timer;
    try {
      return await new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(Error(`Timeout: ${method}`)), 30000);
        pending.set(key, { resolve, reject });
        chrome.stdio[3].write(JSON.stringify({ id: key, method, params, sessionId }) + '\0');
      });
    } finally {
      clearTimeout(timer);
      pending.delete(key);
    }
  };
}

async function run(count, impl, dpr = 1) {
  const profile = await mkdtemp(path.join(tmpdir(), 'artboard-bench-'));
  const chrome = spawn(executable, [
    '--headless=new', '--remote-debugging-pipe', `--user-data-dir=${profile}`, '--no-first-run',
    '--no-proxy-server', '--disable-background-networking',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const send = connect(chrome);
  let sessionId;
  const page = (method, params) => send(method, params, sessionId);
  const rows = [];
  let before = {};

  async function evaluate(expression) {
    const response = await page('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (response.exceptionDetails) throw Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
    return response.result.value;
  }
  async function until(expression) {
    const deadline = Date.now() + 25000;
    while (!await evaluate(expression)) {
      if (Date.now() > deadline) throw Error(`Timeout waiting for ${expression}`);
      await delay(20);
    }
  }
  async function settle() {
    await evaluate('bench.settle()');
  }
  async function drag(distance, steps = 5) {
    const mouse = (type, y) => page('Input.dispatchMouseEvent', {
      type, x: 12, y, button: 'middle', buttons: type === 'mouseReleased' ? 0 : 4, clickCount: 1,
    });
    await mouse('mousePressed', 455);
    for (let i = 1; i <= steps; i++) {
      await mouse('mouseMoved', 455 - distance * i / steps);
      await delay(16);
    }
    await mouse('mouseReleased', 455 - distance);
  }
  async function rendererRSS() {
    let rendererRSSMiB = null;
    if (process.platform === 'darwin' || process.platform === 'linux') {
      const { processInfo } = await send('SystemInfo.getProcessInfo');
      const pids = processInfo.filter(p => p.type === 'renderer').map(p => p.id);
      const rss = execFileSync('ps', ['-o', 'rss=', '-p', pids.join(',')], { encoding: 'utf8' });
      rendererRSSMiB = rss.trim().split(/\s+/).reduce((sum, kb) => sum + Number(kb), 0) / 1024;
    }
    return rendererRSSMiB;
  }
  async function measure(name, action) {
    await evaluate('bench.start()');
    await action();
    const timing = await evaluate('bench.end()');
    const after = await evaluate('bench.stats()');
    const heap = await page('Runtime.getHeapUsage');
    const rendererRSSMiB = await rendererRSS();
    const row = {
      name, ...timing, heapMiB: heap.usedSize / 1048576, rendererRSSMiB, active: after.activeIframes,
      bytes: after.bytes ?? 0, entries: after.entries ?? 0, pending: after.pending ?? 0,
    };
    for (const key of ['drawImage', 'drawElementImage', 'mounts', ...contentCounters]) {
      row[key] = (after[key] ?? 0) - (before[key] ?? 0);
    }
    row.hitRate = row.hits + row.misses ? row.hits / (row.hits + row.misses) : null;
    if (name === 'initial') row.readyMs = after.readyMs;
    if (name === 'initial' || name === 'pressure') row.peakIframes = after.peakIframes ?? after.activeIframes;
    rows.push(row);
    before = after;
    return row;
  }

  try {
    const { product } = await send('Browser.getVersion');
    const { targetInfos } = await send('Target.getTargets');
    const { targetId } = targetInfos.find(t => t.type === 'page');
    ({ sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }));
    await page('Page.enable');
    await page('Performance.enable');
    await page('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: dpr, mobile: false });
    await page('Page.navigate', { url: `${base}?count=${count}&impl=${impl}&manualStart${lod ? "&lod" : ""}` });
    await until('!!window.bench');
    if (lod) {
      await until('!!window.lod');
      for (const zoom of [0.1, 0.25, 0.5, 1, 2]) {
        const sample = await evaluate(`lod.measure(${zoom})`);
        assert.equal(sample.zoom, zoom);
        assert.equal(sample.active + sample.fallbacks, 0);
        assert.ok(sample.bytes <= 64 * 1048576);
        assert.equal(sample.pixels * 4, sample.bytes);
        rows.push({ ...sample, rendererRSSMiB: await rendererRSS() });
      }
      const destroyed = await evaluate('lod.destroy()');
      assert.equal(destroyed.pixels + destroyed.active + destroyed.reserved, 0);
      return { product, count, impl, dpr, destroyed, scenarios: rows };
    }
    const initial = await measure('initial', async () => {
      await evaluate('bench.load()');
      await until('bench.stats().ready');
    });
    if (impl === 'current') {
      assert.equal(initial.captures, 4);
      assert.equal(initial.active, 0);
    }
    const numRows = Math.ceil(count / 4);
    await measure('down', async () => {
      for (let i = 1; i < numRows; i++) {
        await drag(438);
        await settle();
      }
    });
    const finalY = await evaluate('bench.stats().view.panY');
    assert.ok(Math.abs(finalY - (48 - 438 * (numRows - 1))) < 1);
    const revisit = await measure('return', async () => {
      await evaluate('bench.reset()');
      await settle();
    });
    if (impl === 'current') {
      assert.equal(revisit.mounts, 0);
      assert.equal(revisit.hits, 4);
    }
    await measure('rapid', async () => {
      for (let i = 0; i < 4; i++) {
        await drag(438, 1);
        await drag(-438, 1);
      }
      await settle();
    });
    await measure('panZoom', async () => {
      for (let i = 0; i < 16; i++) {
        await evaluate(`bench.zoom(${1 + (i % 8) * 0.025})`);
        await delay(16);
      }
      await drag(60);
      await evaluate('bench.reset()');
      await settle();
    });
    const update = await measure('oneUpdate', async () => {
      await evaluate('bench.update()');
      await until('bench.stats().ready');
      await settle();
    });
    if (impl === 'current') assert.equal(update.captures, 1);
    const cpu = async () => (await page('Performance.getMetrics')).metrics.find(m => m.name === 'ProcessTime').value;
    const cpuStart = await cpu();
    const idleStart = performance.now();
    await delay(2000);
    const idleRendererCpuPercent = 100 * (await cpu() - cpuStart) / ((performance.now() - idleStart) / 1000);
    // Only the page-wide DOM and native draw counters survive a new viewer.
    for (const key of contentCounters) before[key] = 0;
    const pressure = await measure('pressure', async () => {
      await evaluate('bench.load(2*1024*1024)');
      await until('bench.stats().ready');
      for (let i = 1; i < 3; i++) {
        await drag(438);
        await settle();
      }
      await evaluate('bench.reset()');
      await settle();
    });
    if (impl === 'current') {
      assert.ok(pressure.evictions > 0 || pressure.downgrades > 0);
      assert.ok(pressure.bytes <= 2 * 1024 * 1024);
      assert.equal(pressure.pending + pressure.active, 0);
    }
    const destroy = await measure('destroy', async () => {
      await evaluate('bench.destroy()');
      await settle();
    });
    assert.equal(destroy.active + destroy.entries + destroy.pending, 0);
    return { product, count, impl, idleRendererCpuPercent, scenarios: rows };
  } finally {
    if (chrome.pid && chrome.exitCode === null && chrome.signalCode === null) {
      const exited = once(chrome, 'exit');
      chrome.kill();
      await exited;
    }
    await rm(profile, { force: true, recursive: true, maxRetries: 3 });
  }
}
for (const count of counts) {
  for (const dpr of lod ? [1, 2] : [1]) {
    for (const impl of ['baseline', 'current']) {
      console.log(`Measuring ${count} ${impl} DPR ${dpr}`);
      results.push(await run(count, impl, dpr));
      await writeFile(output, JSON.stringify(results, null, 2) + '\n');
    }
  }
}
