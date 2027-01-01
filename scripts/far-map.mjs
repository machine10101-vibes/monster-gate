/**
 * Writes what a hunter's game shows of the continent it has not made (src/world/farMap.js, src/data/farPlaces.js): each
 * one's picture on the world map, and where its people and landmarks stand. The world is built whole in a browser and the
 * finished map cut up. Run it again after changing either continent; tests/continent-loading.test.js says when the list is
 * out of date.
 *
 *   node scripts/far-map.mjs      (needs Playwright's Chromium)
 */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const PORT = Number(process.env.PORT) || 4173;

const blank = {
  name: 'blank-page',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.url !== '/blank.html') return next();
      res.setHeader('content-type', 'text/html');
      res.end('<!doctype html><body></body>');
    });
  },
};
const vite = await createServer({ root, configFile: false, logLevel: 'error', server: { port: PORT, strictPort: true, hmr: false, watch: null }, plugins: [blank] });
await vite.listen();
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/blank.html`);
const got = await page.evaluate(async () => {
  const { World } = await import('/src/world/world.js');
  const { defaultQuality } = await import('/src/engine/quality.js');
  const { FAR_MAPS } = await import('/src/world/farMap.js');
  const { listFarPlaces } = await import('/scripts/far-places.mjs');
  const { NPC_DEFS } = await import('/src/entities/ambient.js');
  const world = new World(defaultQuality());
  await world.build(() => {}, { both: true });
  // Casindora's side of the map is painted in idle moments after the build.
  while (!world.casMapDone) await new Promise((ok) => setTimeout(ok, 100));
  const pictures = {};
  for (const [id, far] of Object.entries(FAR_MAPS)) {
    // Gidra's picture is drawn from its ground alone (scripts/gidra-map.mjs).
    if (id === 'gidra') continue;
    const c = document.createElement('canvas');
    c.width = far.w;
    c.height = far.h;
    c.getContext('2d').drawImage(world.minimapCanvas, world.minimapOrigin.x - far.x, world.minimapOrigin.z - far.z);
    pictures[id] = c.toDataURL('image/webp', 0.9).split(',')[1];
  }
  return { pictures, places: listFarPlaces(world, NPC_DEFS) };
});
await browser.close();
await vite.close();

const files = { noreldin: 'far-noreldin.webp', casindora: 'far-falenstine.webp' };
for (const [id, data] of Object.entries(got.pictures)) writeFileSync(new URL(`../src/assets/${files[id]}`, import.meta.url), Buffer.from(data, 'base64'));
writeFileSync(
  new URL('../src/data/farPlaces.data.js', import.meta.url),
  `/** Written by scripts/far-map.mjs. Do not edit by hand. */\nexport const FAR = ${JSON.stringify(got.places, null, 1).replace(/\n\s{3,}/g, ' ')};\n`,
);
console.log(Object.entries(got.pictures).map(([id, d]) => `${id} ${Math.round((d.length * 3) / 4 / 1024)} KB`).join(', '));
process.exit(0);
