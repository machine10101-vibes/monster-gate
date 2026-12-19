// node agent-logs/vessel-shots/ingame.mjs <tag>: the charter vessel and the Windward Haven boats in the real game (guest, ?debug=1).
import { createRequire } from 'node:module';
const ROOT = new URL('../../', import.meta.url).pathname;
const OUT = process.env.OUT || `${ROOT}agent-logs/vessel-shots`;
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const tag = process.argv[2] || 'game';
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: 4392, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1100, height: 640 }, deviceScaleFactor: +(process.env.DSF || 1) });
const errs = []; page.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
await page.addInitScript(() => { localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1'); });
await page.goto('http://127.0.0.1:4392/play/?debug=1', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 300000 });
await page.evaluate(() => window.__game.playAsGuest());
await page.waitForTimeout(1500);
await page.evaluate(() => { const g = window.__game; if (!g.roster.chars.length) g.roster.create({ name: 'Angler', look: { skin: 1, hair: 1, style: 0, tunic: 2, beard: false }, classId: 'ranger' }); g.charSelect.hideForm?.(); g.enterWorld(g.roster.chars[0]); });
await page.waitForFunction(() => window.__game.started, null, { timeout: 120000 });
await page.waitForTimeout(3000);
const shot = async (name, setup, arg) => {
  await page.evaluate(setup, arg);
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${OUT}/${tag}-${name}.png` });
};
// Windward Haven: the two moored boats.
await shot('haven', () => { const g = window.__game; g.player.god = true; g.travelTo({ x: 686, z: -478 }); g.player.yaw = Math.PI / 2; g.cam.targetYaw = g.cam.yaw = -Math.PI / 2 - 0.35; g.cam.pitch = 0.38; g.cam.dist = g.cam.targetDist = 30; g.snapCamera(); });
// On the charter: step aboard as the voyage does.
// Book the charter as a player does: the crossing scene, then the charter deck.
const booked = await page.evaluate(async () => { const g = window.__game; g.addGold(200); const { startVoyage } = await import('/src/ui/voyage.js'); return startVoyage(g, 'fishing_charter'); });
await page.waitForTimeout(3500);
await page.screenshot({ path: `${OUT}/${tag}-crossing-1.png` });
await page.waitForTimeout(3000);
await page.screenshot({ path: `${OUT}/${tag}-crossing-2.png` });
await page.waitForFunction(() => !window.__game.voyage, null, { timeout: 30000 });
await page.waitForTimeout(1500);
const landed = await page.evaluate(() => { const g = window.__game; return { booked: true, realm: g.world.realm, onCharter: g.world.den === g.world.fishingCharter }; });
console.log('booked', booked, JSON.stringify(landed));
const views = [['charter-aft', 0, 0.42, 26], ['charter-bow', Math.PI, 0.4, 24], ['charter-side', Math.PI / 2, 0.3, 30], ['charter-deck', 0.4, 0.55, 12]];
for (const [name, yaw, pitch, dist] of views) await shot(name, (a) => { const g = window.__game; g.cam.targetYaw = a[0]; g.cam.yaw = a[0]; g.cam.pitch = a[1]; g.cam.dist = a[2]; g.cam.targetDist = a[2]; g.snapCamera(); }, [yaw, pitch, dist]);
console.log(JSON.stringify(await page.evaluate(() => { const g = window.__game; return { pos: [g.player.pos.x, g.player.pos.y, g.player.pos.z].map((v) => +v.toFixed(2)), realm: g.world.realm }; })), errs);
await browser.close(); await vite.close();
