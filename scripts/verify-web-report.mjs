#!/usr/bin/env node
/**
 * Zero-dependency headless Chrome CDP verifier & screenshotter for web reports.
 * Uses Node.js 22+ built-in WebSocket + fetch + local Chrome/Chromium binary.
 *
 * Usage:
 *   node verify-web-report.mjs --file ./report.html [--screenshots-dir /tmp/shots]
 *   node verify-web-report.mjs --dir ./dist [--screenshots-dir /tmp/shots]
 *   node verify-web-report.mjs --url https://example.pages.dev [--screenshots-dir /tmp/shots]
 *   Options:
 *     --allow-external   Skip flagging external network requests in local mode
 *     --chrome <path>    Override Chrome/Chromium executable path
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { spawn } from 'node:child_process';

const args = process.argv.slice(2);
function getArg(flag, fallback = null) {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}
const hasFlag = (flag) => args.includes(flag);

const fileArg = getArg('--file');
const dirArg = getArg('--dir');
const urlArg = getArg('--url');
const screenshotsDir = getArg('--screenshots-dir');
const allowExternal = hasFlag('--allow-external');
const chromeOverride = getArg('--chrome');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp'
};

function findChromeBinary() {
  const candidates = [
    chromeOverride,
    process.env.CHROME_BIN,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser'
  ].filter(Boolean);

  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }
  throw new Error('No Chrome/Chromium binary found. Pass --chrome <path> or set CHROME_BIN.');
}

function startStaticServer(rootDir, defaultFile = 'index.html') {
  return new Promise((resolve, reject) => {
    const absRoot = path.resolve(rootDir);
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = urlPath === '/' ? defaultFile : urlPath.replace(/^\/+/, '');
      const filePath = path.resolve(absRoot, rel);
      if (!filePath.startsWith(absRoot + path.sep) && filePath !== absRoot) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/` });
    });
  });
}

function launchChrome(chromeBin) {
  const tmpProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'tds-web-report-chrome-'));
  return new Promise((resolve, reject) => {
    const proc = spawn(
      chromeBin,
      [
        '--headless=new',
        '--remote-debugging-port=0',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-gpu',
        '--disable-extensions',
        '--disable-background-networking',
        '--window-size=1440,900',
        `--user-data-dir=${tmpProfile}`,
        'about:blank'
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );

    let stderrBuf = '';
    const timeout = setTimeout(() => {
      try { proc.kill('SIGKILL'); } catch {}
      reject(new Error(`Chrome startup timed out. stderr=${stderrBuf}`));
    }, 15000);

    proc.stderr.on('data', (chunk) => {
      stderrBuf += chunk.toString();
      const m = stderrBuf.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:(\d+)\/[^\s]+)/);
      if (m) {
        clearTimeout(timeout);
        resolve({ proc, port: parseInt(m[2], 10), tmpProfile });
      }
    });

    proc.on('exit', (code) => {
      clearTimeout(timeout);
      reject(new Error(`Chrome exited early (${code}). stderr=${stderrBuf}`));
    });
  });
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.code}: ${msg.error.message}`));
        else resolve(msg.result);
      } else if (msg.method && this.listeners.has(msg.method)) {
        for (const fn of this.listeners.get(msg.method)) fn(msg.params);
      }
    });
  }
  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }
  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  if (!fileArg && !dirArg && !urlArg) {
    console.error('Usage: node verify-web-report.mjs (--file <html-file> | --dir <dist-dir> | --url <https://...>) [--screenshots-dir <dir>] [--allow-external]');
    process.exit(2);
  }

  let staticSrv = null;
  let chrome = null;
  const isLocal = !urlArg;

  try {
    let targetUrl = urlArg;
    if (fileArg) {
      const absFile = path.resolve(fileArg);
      if (!fs.existsSync(absFile)) throw new Error(`File not found: ${absFile}`);
      staticSrv = await startStaticServer(path.dirname(absFile), path.basename(absFile));
      targetUrl = staticSrv.url;
    } else if (dirArg) {
      const absDir = path.resolve(dirArg);
      if (!fs.existsSync(absDir)) throw new Error(`Directory not found: ${absDir}`);
      staticSrv = await startStaticServer(absDir, 'index.html');
      targetUrl = staticSrv.url;
    }

    const headRes = await fetch(targetUrl);
    if (headRes.status !== 200) throw new Error(`Expected HTTP 200 for ${targetUrl}, got ${headRes.status}`);
    const htmlBytes = (await headRes.text()).length;
    const targetOrigin = new URL(targetUrl).origin;

    const chromeBin = findChromeBinary();
    chrome = await launchChrome(chromeBin);
    const pages = await (await fetch(`http://127.0.0.1:${chrome.port}/json/list`)).json();
    const pageTarget = pages.find((p) => p.type === 'page') || pages[0];
    if (!pageTarget?.webSocketDebuggerUrl) throw new Error('No Chrome page target found');

    const cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await cdp.ready;

    const consoleErrors = [];
    const pageErrors = [];
    const failedAssets = [];
    const externalRequests = [];

    cdp.on('Runtime.consoleAPICalled', (p) => {
      if (p.type === 'error') {
        consoleErrors.push((p.args || []).map((a) => a.value ?? a.description ?? '').join(' '));
      }
    });
    cdp.on('Runtime.exceptionThrown', (p) => {
      pageErrors.push(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || 'Uncaught exception');
    });
    cdp.on('Network.requestWillBeSent', (p) => {
      const reqUrl = p.request?.url || '';
      if (/^https?:\/\//i.test(reqUrl)) {
        try {
          const origin = new URL(reqUrl).origin;
          if (origin !== targetOrigin) externalRequests.push(reqUrl);
        } catch {}
      }
    });
    cdp.on('Network.responseReceived', (p) => {
      if (p.response?.status >= 400) {
        failedAssets.push(`${p.response.status} ${p.response.url}`);
      }
    });

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 2,
      mobile: false
    });

    await cdp.send('Page.navigate', { url: targetUrl });
    await sleep(1000);

    const evalJs = async (expression) => {
      const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (res.exceptionDetails) throw new Error(`Eval error: ${res.exceptionDetails.text}`);
      return res.result?.value;
    };

    const desktopCheck = await evalJs(`(() => ({
      title: document.title,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      hasEditorial: Boolean(document.getElementById('domain-scoreboard') && document.getElementById('view-table')),
      hasChartSvg: document.querySelectorAll('figure svg').length,
      hasThemeToggle: Boolean(document.getElementById('btn-theme'))
    }))()`);

    const savedShots = [];
    if (screenshotsDir) {
      fs.mkdirSync(screenshotsDir, { recursive: true });
      const shotLight = await cdp.send('Page.captureScreenshot', { format: 'png' });
      const pLight = path.join(screenshotsDir, 'desktop-light.png');
      fs.writeFileSync(pLight, Buffer.from(shotLight.data, 'base64'));
      savedShots.push(pLight);
    }

    // Smoke-check interactive controls when present
    let interaction = {};
    if (desktopCheck.hasEditorial) {
      interaction = await evalJs(`(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const domains = document.querySelectorAll('#domain-scoreboard .domain-row').length;
        const rows = document.querySelectorAll('#view-table tbody tr').length;
        document.querySelector('[data-toggle-domain]')?.click();
        await wait(60);
        const subdims = document.querySelectorAll('.subdim-row').length;
        document.querySelector('[data-view="cards"]')?.click();
        await wait(60);
        const cards = document.querySelectorAll('.loop-card').length;
        document.querySelector('[data-view="roadmap"]')?.click();
        await wait(60);
        const phaseCols = document.querySelectorAll('.phase-col').length;
        document.querySelector('[data-view="table"]')?.click();
        await wait(60);
        if (document.getElementById('btn-theme')) {
          document.getElementById('btn-theme').click();
          await wait(80);
        }
        document.querySelector('#view-table tbody tr')?.click();
        await wait(100);
        const drawerOpen = !document.getElementById('detail-drawer')?.hidden;
        return { archetype: 'editorial', domains, rows, subdims, cards, phaseCols, drawerOpen };
      })()`);

      if (screenshotsDir && desktopCheck.hasThemeToggle) {
        const shotDark = await cdp.send('Page.captureScreenshot', { format: 'png' });
        const pDark = path.join(screenshotsDir, 'desktop-dark-drawer.png');
        fs.writeFileSync(pDark, Buffer.from(shotDark.data, 'base64'));
        savedShots.push(pDark);
      }

      await evalJs(`document.getElementById('drawer-close')?.click(); document.querySelector('[data-toggle-domain]')?.click(); if (document.documentElement.getAttribute('data-theme') === 'dark') document.getElementById('btn-theme')?.click(); window.scrollTo(0, 0);`);
    } else if (desktopCheck.hasChartSvg > 0) {
      interaction = await evalJs(`(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const svgs = Array.from(document.querySelectorAll('figure svg'));
        const renderedSvgs = svgs.filter((s) => s.getBoundingClientRect().width > 50 && s.getBoundingClientRect().height > 30).length;
        const kpi = document.querySelector('.kpi[data-tip]');
        let tipPinned = false;
        if (kpi) {
          kpi.click();
          await wait(60);
          tipPinned = !document.getElementById('tip')?.hidden;
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        }
        return { archetype: 'chart', renderedSvgs, totalSvgs: svgs.length, tipPinned };
      })()`);
    }

    // Mobile 390x844 check
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true
    });
    await sleep(250);

    const mobileCheck = await evalJs(`(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      overflow: document.documentElement.scrollWidth > window.innerWidth
    }))()`);

    if (screenshotsDir) {
      const shotMob = await cdp.send('Page.captureScreenshot', { format: 'png' });
      const pMob = path.join(screenshotsDir, 'mobile-light.png');
      fs.writeFileSync(pMob, Buffer.from(shotMob.data, 'base64'));
      savedShots.push(pMob);
    }

    cdp.close();

    const report = {
      target: urlArg || path.resolve(fileArg || dirArg),
      httpStatus: 200,
      htmlBytes,
      desktopCheck,
      mobileCheck,
      interaction,
      consoleErrors,
      pageErrors,
      failedAssets,
      externalRequests,
      screenshots: savedShots
    };

    console.log(JSON.stringify(report, null, 2));

    const blockedExternal = isLocal && !allowExternal && externalRequests.length > 0;
    if (
      consoleErrors.length > 0 ||
      pageErrors.length > 0 ||
      failedAssets.length > 0 ||
      desktopCheck.overflow ||
      mobileCheck.overflow ||
      blockedExternal
    ) {
      if (blockedExternal) {
        console.error('[verify-web-report] Unexpected external requests in offline/local mode:', externalRequests);
      }
      process.exit(1);
    }
  } finally {
    if (chrome?.proc) {
      try { chrome.proc.kill('SIGTERM'); } catch {}
    }
    if (chrome?.tmpProfile) {
      try { fs.rmSync(chrome.tmpProfile, { recursive: true, force: true }); } catch {}
    }
    if (staticSrv?.server) {
      staticSrv.server.close();
    }
  }
}

run().catch((err) => {
  console.error('[verify-web-report] FAILED:', err.message || err);
  process.exit(1);
});
