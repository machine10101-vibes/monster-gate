/**
 * Makes the portraits of everybody who lives in an instance (public/faces), and the list of them
 * (src/ui/monsterFaces.data.js). To draw one in the game its whole model has to be built first, up to a second each, so
 * a window with many faces stood still for as long. Run it after changing a monster's model: it makes only those that
 * changed. tests/monster-faces*.test.js say when one is out of date.
 *
 *   node scripts/monster-faces.mjs [--all] [type ...]      (needs Playwright's Chromium)
 */
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { FACES } from '../src/ui/monsterFaces.data.js';
import { allFaces, facePrint } from './face-print.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const dir = new URL('../public/faces/', import.meta.url);
const all = process.argv.includes('--all');
const asked = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const types = await allFaces();
const prints = Object.fromEntries(types.map((t) => [t, asked.length && !asked.includes(t) ? FACES[t] : facePrint(t)]));
const todo = types.filter((t) => (asked.length ? asked.includes(t) : all || prints[t] !== FACES[t] || !existsSync(new URL(`${t}.webp`, dir))));

if (todo.length) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const { createServer } = await import('vite');
  const PORT = Number(process.env.PORT) || 4174;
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
  mkdirSync(dir, { recursive: true });
  let bytes = 0;
  for (const type of todo) {
    const data = await page.evaluate(async (id) => {
      const { renderThumbNow } = await import('/src/ui/catalog.js');
      return renderThumbNow({ kind: 'monsterPortrait', id }, 128, 1).toDataURL('image/webp', 0.86).split(',')[1];
    }, type);
    const file = Buffer.from(data, 'base64');
    bytes += file.length;
    writeFileSync(new URL(`${type}.webp`, dir), file);
  }
  await browser.close();
  await vite.close();
  console.log(`${todo.length} made, ${Math.round(bytes / 1024)} KB: ${todo.join(', ')}`);
} else console.log('All of them are up to date.');

// One that nobody shows any more goes.
for (const f of existsSync(dir) ? readdirSync(dir) : []) if (f.endsWith('.webp') && !prints[f.slice(0, -5)]) rmSync(new URL(f, dir));
writeFileSync(
  new URL('../src/ui/monsterFaces.data.js', import.meta.url),
  `/** Written by scripts/monster-faces.mjs. Do not edit by hand. The print of the model each picture was made of. */\nexport const FACES = ${JSON.stringify(prints, null, 2)};\n`,
);
process.exit(0);
