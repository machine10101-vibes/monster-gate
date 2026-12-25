// The Leatherworking menu, the Leatherman Trainer, the forge's Plates tab and the bag, in the running game.
// Run: OUT=dir node agent-logs/leatherworking/menus.mjs   (about a minute: the world loads once in software)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/leatherworking`;
const PORT = Number(process.env.PORT || 4711);
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now();
const say = (...a) => console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s`, ...a);
let bad = 0;
const ok = (name, pass, data = '') => { if (!pass) bad++; say(pass ? 'ok  ' : 'FAIL', name, typeof data === 'string' ? data : JSON.stringify(data)); };
try {
  const page = await (await browser.newContext({ viewport: { width: 1180, height: 760 } })).newPage();
  page.on('pageerror', (e) => ok('page error', false, e.message.slice(0, 300)));
  await page.addInitScript(() => { localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1'); });
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 200000 });
  say('loaded');
  await page.evaluate(async () => {
    const g = window.__game;
    g.playAsGuest();
    if (!g.roster.chars.length) g.roster.create({ name: 'Annhide', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'ranger' });
    const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
    g.worldHold?.release?.(); g._forceLocal = true;
    const { xpForLevel } = await import('/src/data/gathering.js');
    const p = g.progress;
    Object.assign(p.data.xp, { leatherworking: xpForLevel(24), smithing: xpForLevel(24), agility: xpForLevel(24) });
    p.data.gold = 5000;
    Object.assign(p.data.materials, { cowhide: 9, boarhide: 6, wolfpelt: 4, tigerskin: 12, tigerclaw: 4 });
    for (const [id, n] of Object.entries({ copper_bar: 6, iron_bar: 4, cow_leather: 14, boar_leather: 6, wolf_leather: 2, copper_plate: 5, iron_plate: 4 })) p.addGood(id, n);
    p.data.seen = { ...p.data.seen, tiger: true };
    p.learnPattern('cow_strider');
    p.save();
    // Only the menus matter here: the world behind them is not drawn again.
    const r = g.renderer.render.bind(g.renderer); g.renderer.render = (s, cam) => { if (cam !== g.camera) r(s, cam); };
  });
  await page.waitForTimeout(500);
  const shot = async (name, el = '#panel') => { await page.waitForTimeout(3500); await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 84 }); };
  const open = (id, view) => page.evaluate(({ id, view }) => { const g = window.__game; g.hud.closePanel(); if (view) Object.assign(g, view); g.hud.openPanel(id, g); }, { id, view });
  const texts = (sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].map((x) => x.textContent.replace(/\s+/g, ' ').trim()).slice(0, 40), sel);
  const drawn = () => page.evaluate(() => { const cs = [...document.querySelectorAll('#panel-body canvas')].filter((c) => c.width && c.getBoundingClientRect().top < innerHeight); return [cs.filter((c) => { try { const x = c.getContext('2d'); if (!x) return true; const d = x.getImageData(0, 0, c.width, c.height).data; return d.some((v, i) => i % 4 === 3 && v > 0); } catch { return true; } }).length, cs.length]; });
  for (const [tag, w, h] of [['pc', 1180, 760], ['phone', 844, 390]]) {
    await page.setViewportSize({ width: w, height: h });
    const mid = () => page.evaluate(() => { const v = document.querySelector('#panel-body .cf-view'); if (v && innerHeight < 500) v.scrollIntoView({ block: 'start' }); });
    await open('leatherworking', { _leatherView: { tab: 'tan', tan: null, kind: 'all', show: 'can', pick: null, limit: 48 } }); await shot(`${tag}-tan`); ok(`${tag} tan`, (await drawn())[0] > 3, { drawn: await drawn() });
    await open('leatherworking', { _leatherView: { tab: 'craft', tan: null, kind: 'all', show: 'can', pick: 'cowstriderjerkin', limit: 48 } }); await mid(); await shot(`${tag}-craft`); ok(`${tag} craft`, (await drawn())[0] > 3, { drawn: await drawn() });
    await open('leatherworking', { _leatherView: { tab: 'craft', tan: null, kind: 'monster', show: 'all', pick: 'tigerleatherchest', limit: 48 } }); await shot(`${tag}-monster`);
    await page.evaluate(() => { const g = window.__game; const n = g.ambient.npcs.find((x) => x.def.service === 'forge'); g.player.respawn(n.x ?? n.pos?.x ?? n.group.position.x, (n.z ?? n.pos?.z ?? n.group.position.z) + 1.5); g.hud.closePanel(); g.openForge(); });
    await page.evaluate(() => [...document.querySelectorAll('#panel-body button')].find((b) => /^Plates/.test(b.textContent.trim()))?.click()); await shot(`${tag}-plates`);
    await open('leatherTrainer', { trainerOpen: { npcName: 'Haldor Tawney' } }); await mid(); await shot(`${tag}-trainer`);
    await open('bag'); await shot(`${tag}-bag`);
  }
  // Tan and craft with the real buttons.
  await page.setViewportSize({ width: 1180, height: 760 });
  await open('leatherworking', { _leatherView: { tab: 'tan', tan: 'boar', kind: 'all', show: 'can', pick: null, limit: 48 } });
  say('buttons', await texts('#panel-body button'));
  const before = await page.evaluate(() => [__game.progress.count('boarhide'), __game.progress.good('boar_leather')]);
  await page.evaluate(() => [...document.querySelectorAll('#panel-body button')].find((b) => /^Tan all/.test(b.textContent.trim()))?.click());
  const tanned = await page.waitForFunction(() => __game.progress.count('boarhide') === 0, null, { timeout: 30000 }).then(() => true, () => false);
  ok('tanning from the menu', tanned, { before, after: await page.evaluate(() => [__game.progress.count('boarhide'), __game.progress.good('boar_leather'), __game.player.castAnim || __game.player.gAnim?.name || null]) });
  await open('leatherworking', { _leatherView: { tab: 'craft', tan: null, kind: 'monster', show: 'can', pick: 'tigerleatherhelm', limit: 48 } });
  await page.evaluate(() => [...document.querySelectorAll('#panel-body button')].find((b) => /^Craft\b(?!.*(armor|crafted))/.test(b.textContent.trim()) && !b.disabled)?.click());
  ok('monster armor crafted from the menu', await page.waitForFunction(() => __game.progress.crafted('tigerleatherhelm'), null, { timeout: 30000 }).then(() => true, () => false), await texts('#panel-body button'));
} catch (e) { ok('ran', false, String(e.stack || e).slice(0, 600)); } finally { say(bad ? `${bad} PROBLEMS` : 'ALL PASS'); await browser.close(); await vite.close(); process.exit(bad ? 1 : 0); }
