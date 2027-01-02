/**
 * The game's world, built whole in a headless browser for the scripts that must look at it (gen-roam-spots.mjs,
 * gen-gidra-posts.mjs). `withBuiltWorld(port, fn)` gives `fn` a page served by the project's own Vite, in which
 * `/scripts/built-world.page.js` builds the world, and closes both when it is done.
 *
 * Needs Playwright with a Chromium (PLAYWRIGHT_PATH may point at a Playwright install).
 */
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));

function findPlaywright() {
  for (const from of [process.env.PLAYWRIGHT_PATH, ROOT, '/opt/node22/lib/node_modules/', import.meta.url].filter(Boolean)) {
    try {
      return createRequire(/^file:|\/$/.test(from) ? from : `${from}/`)('playwright');
    } catch { /* try the next */ }
  }
  console.error('Playwright is needed: npm i -D playwright, or set PLAYWRIGHT_PATH.');
  return process.exit(1);
}

export async function withBuiltWorld(port, fn) {
  const playwright = findPlaywright();
  const { createServer } = await import('vite');
  const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, server: { host: '127.0.0.1', port, hmr: false, watch: { ignored: ['**/*'] } }, logLevel: 'error' });
  await vite.listen();
  const browser = await playwright.chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error('page error:', e.message));
    page.on('console', (m) => { if (m.type() === 'log' && m.text().startsWith('post:')) console.log(m.text()); });
    await page.goto(`http://127.0.0.1:${port}/admin/`, { waitUntil: 'domcontentloaded' }).catch(() => {});
    await fn(page);
  } finally {
    await browser.close();
    await vite.close();
  }
}
