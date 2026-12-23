/**
 * A page with some of the game's own modules on it, as window.KIT['/src/...'] (and KIT.three): one bundle, so a sheet
 * is drawn in seconds instead of asking a server for every file.
 */
import { createRequire } from 'node:module';
import { rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../..', import.meta.url));

export async function stage(mods, dir, query = '') {
  const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
  const { rolldown } = await import(`${ROOT}node_modules/rolldown/dist/index.mjs`);
  const three = `${ROOT}node_modules/three/build/three.module.js`;
  const entry = `${dir}/stage-${process.pid}.js`;
  const out = `${dir}/stage-${process.pid}.bundle.js`;
  writeFileSync(entry, `import * as THREE from '${three}';\n${mods.map((m, i) => `import * as M${i} from '${ROOT.replace(/\/$/, '')}${m}';`).join('\n')}\nwindow.KIT = { three: THREE, ${mods.map((m, i) => `'${m}': M${i}`).join(', ')} };\n`);
  const bundle = await rolldown({ input: entry, platform: 'browser', resolve: { alias: { three$: three } }, transform: { define: { 'import.meta.env.BASE_URL': '"/"', 'import.meta.env': '{}' } }, logLevel: 'silent' });
  await bundle.write({ file: out, format: 'esm', codeSplitting: false });
  await bundle.close?.();
  const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 400)));
  page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text().slice(0, 600)); else if (/^(loaded|drew)/.test(m.text())) console.log(m.text()); });
  const HOST = 'http://stage.local/';
  await page.route(`${HOST}**`, (r) => r.fulfill(r.request().url().includes('stage.js') ? { path: out, contentType: 'text/javascript' } : r.request().resourceType() === 'document' ? { body: '<!doctype html><canvas></canvas>', contentType: 'text/html' } : { status: 404, body: '' }));
  await page.goto(`${HOST}?${query}`);
  await page.addScriptTag({ url: `${HOST}stage.js`, type: 'module' });
  await page.waitForFunction(() => window.KIT, null, { timeout: 20000 });
  return { page, close: async () => { await browser.close(); for (const f of [entry, out]) rmSync(f, { force: true }); } };
}
