/**
 * The real thing on a computer: open the game, close the whole browser with the game on screen, open the browser again
 * with its tabs restored, and see whether the Low graphics pop-up comes up. Needs a display:
 *   ROOT=<checkout> xvfb-run -a node agent-logs/restart-prompt/restore.mjs
 */
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const PORT = Number(process.env.PORT || 4251);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const vite = await createServer({ root: ROOT, cacheDir: path.join(tmpdir(), `mg-vite-${PORT}`), configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: null, fs: { strict: false } } });
await vite.listen();
const dir = mkdtempSync(path.join(tmpdir(), 'mg-restore-'));
const open = (extra = []) => chromium.launchPersistentContext(dir, { headless: false, viewport: null, args: ['--no-sandbox', '--window-size=1280,760', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-crash-restore-bubble', ...extra] });
const mark = () => { try { return JSON.parse(sessionStorage.getItem('mg-play-run') || 'null'); } catch { return null; } };
let c = await open();
let page = c.pages()[0];
await page.goto(`http://127.0.0.1:${PORT}/play/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => /"pid"/.test(sessionStorage.getItem('mg-play-run') || ''), null, { timeout: 90000 });
await sleep(7000); // Chrome saves its session every few seconds
const before = await page.evaluate(mark);
await (await c.newCDPSession(page)).send('Browser.close').catch(() => {});
await sleep(2500);
try { await c.close(); } catch { /* already gone */ }
c = await open(['--restore-last-session']);
await sleep(1500);
page = c.pages().find((p) => p.url().includes('/play/'));
if (!page) console.log('the tab was not restored');
else {
  await page.waitForFunction((old) => { if (document.querySelector('#low-gfx')) return true; try { const m = JSON.parse(sessionStorage.getItem('mg-play-run') || 'null'); return !!m?.pid && m.pid !== old; } catch { return false; } }, before.pid, { timeout: 90000 });
  console.log(JSON.stringify({ closedAt: before.stage, onScreen: !before.hidden, popup: await page.evaluate(() => !!document.querySelector('#low-gfx')), nav: await page.evaluate(() => performance.getEntriesByType('navigation')[0]?.type) }));
}
await c.close(); await vite.close(); rmSync(dir, { recursive: true, force: true });
process.exit(0);
