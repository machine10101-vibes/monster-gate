/**
 * The bag icons of the Sunless Court and Blackrock Delve rare weapons, drawn large on one sheet, beside a few older
 * rare-drop icons for comparison.   node agent-logs/court-delve-drops/icons.mjs <out.png>
 */
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const out = process.argv[2] || `${ROOT}agent-logs/court-delve-drops/icons.png`;
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const port = 4960 + Math.floor(Math.random() * 30);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 300)));
  await page.goto(`http://127.0.0.1:${port}/admin/`, { waitUntil: 'domcontentloaded' }).catch(() => {});
  const url = await page.evaluate(async () => {
    const { iconCanvas } = await import('/src/ui/icons.js');
    const { COURT_DELVE_WEAPONS } = await import('/src/data/courtDelveGear.js');
    const ids = [...COURT_DELVE_WEAPONS.map((w) => w.id), 'sobekarfangdagger', 'sobekarbow', 'yetikingaxe', 'volcanumwing', 'orcgreataxe'];
    const S = 6, T = 16 * S + 24, cols = 5;
    const cv = document.createElement('canvas');
    cv.width = cols * T;
    cv.height = Math.ceil(ids.length / cols) * (T + 14);
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#2a2f3a';
    g.fillRect(0, 0, cv.width, cv.height);
    ids.forEach((id, i) => {
      const x = (i % cols) * T + 12, y = Math.floor(i / cols) * (T + 14) + 8;
      g.fillStyle = '#1b1e26';
      g.fillRect(x - 4, y - 4, 16 * S + 8, 16 * S + 8);
      g.drawImage(iconCanvas(id), x, y, 16 * S, 16 * S);
      g.fillStyle = '#fff';
      g.font = '11px sans-serif';
      g.fillText(id, x - 4, y + 16 * S + 16);
    });
    return cv.toDataURL('image/png');
  });
  writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
  console.log('wrote', out);
} finally {
  await browser.close();
  await vite.close();
}
