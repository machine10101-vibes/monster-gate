// The ten drops and the eight knights in the game's own menus. Two parts, on two pages at once:
//   sheets  buildSubject (what the forge, bag, vault, inspect, trade, loot, codex and portraits all draw) laid out in
//           contact sheets: each piece alone and on a hunter, each monster and its portrait
//   game    a guest who owns and wears each keep's kit: the bag, the gear sheet, codex pages and the character select
// Run: node agent-logs/throne-instances/ui.mjs <out-dir>     (under two minutes; PART=camp for the character select alone)
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = process.env.ROOT || fileURLToPath(new URL('../..', import.meta.url)).replace(/\/$/, '');
const OUT = process.argv[2] || '/tmp/throne-ui';
mkdirSync(OUT, { recursive: true });
const PORT = 4233;
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const problems = [];
const watch = (page, name) => {
  page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/503|Failed to load/.test(m.text())) problems.push(`${name}: ${m.text().slice(0, 300)}`); });
  return page.route((u) => /supabase\.co$|kleverscan|onrender/.test(u.hostname), (r) => r.fulfill({ status: 503, body: '' }));
};
const t0 = Date.now();

async function sheets() {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  await watch(page, 'sheets');
  await page.goto(`http://127.0.0.1:${PORT}/admin/`, { waitUntil: 'domcontentloaded' }).catch(() => {});
  const made = await page.evaluate(async () => {
    const THREE = await import('/node_modules/.vite/deps/three.js').catch(() => import('three'));
    const { buildSubject } = await import('/src/ui/catalog.js');
    const { gearById } = await import('/src/data/catalog.js');
    const { THRONE_GEAR } = await import('/src/data/throneGear.js');
    const T = 300;
    const cv = document.createElement('canvas'); cv.width = cv.height = T;
    const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.05;
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x3a4150);
    const key = new THREE.DirectionalLight(0xfff2dc, 2.6); key.position.set(3, 5, 4);
    const fill = new THREE.DirectionalLight(0xb8d0ff, 0.9); fill.position.set(-4, 2, -3);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a96ad, 1.25), key, fill);
    const cam = new THREE.PerspectiveCamera(28, 1, 0.05, 200);
    const shoot = (spec, yawAdd = 0, label = '') => {
      const s = buildSubject(spec, false);
      const dist = (s.radius / Math.sin((cam.fov * Math.PI) / 360)) * 1.04;
      cam.position.set(0, Math.sin(s.pitch) * dist, Math.cos(s.pitch) * dist); cam.lookAt(0, 0, 0);
      s.spin.rotation.y = s.yaw + yawAdd;
      scene.add(s.spin); renderer.render(scene, cam); scene.remove(s.spin);
      const t = document.createElement('canvas'); t.width = t.height = T;
      const g = t.getContext('2d'); g.drawImage(cv, 0, 0); g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(label, 6, 14);
      return t;
    };
    const lay = (tiles, cols) => {
      const sheet = document.createElement('canvas'); sheet.width = cols * T; sheet.height = Math.ceil(tiles.length / cols) * T;
      const g = sheet.getContext('2d'); tiles.forEach((t, i) => g.drawImage(t, (i % cols) * T, Math.floor(i / cols) * T));
      return sheet.toDataURL('image/jpeg', 0.9);
    };
    const gear = [];
    for (const { id } of THRONE_GEAR) {
      const g = gearById(id);
      if (g.type === 'weapon') {
        const look = { cls: g.cls || 'warrior' };
        gear.push(shoot({ kind: 'weapon', id }, 0, id), shoot({ kind: 'hunter', look, held: g.held }, 0, 'held'), shoot({ kind: 'hunter', look, held: g.held }, Math.PI, 'from behind'));
      } else {
        const armor = { [g.slot]: id };
        gear.push(shoot({ kind: 'armor', id }, 0, id), g.slot === 'cape' ? shoot({ kind: 'hunter', look: { cls: 'warrior' }, armor }, Math.PI, 'worn, from behind') : shoot({ kind: 'portrait', look: { cls: 'warrior' }, armor }, 0, 'worn'), shoot({ kind: 'hunter', look: { cls: 'warrior' }, armor }, 0, 'worn'));
      }
    }
    const { MONSTERS } = await import('/src/data/catalog.js');
    const { THRONE_HALLS } = await import('/src/data/throneHalls.js');
    const types = [...new Set(THRONE_HALLS.flatMap((V) => [...V.guards.map((q) => q[0]), V.boss]))];
    const foes = [];
    for (const id of types) if (MONSTERS.some((m) => m.id === id)) foes.push(shoot({ kind: 'monster', id }, 0, id), shoot({ kind: 'monsterPortrait', id }, 0, 'portrait'));
    return { gear: lay(gear, 6), foes: lay(foes, 4), types: types.length, foeTiles: foes.length };
  });
  for (const k of ['gear', 'foes']) writeFileSync(`${OUT}/sheet-${k}.jpg`, Buffer.from(made[k].split(',')[1], 'base64'));
  if (made.foeTiles !== made.types * 2) problems.push(`sheets: ${made.foeTiles / 2} of ${made.types} monsters are in the codex`);
  console.log('sheets', Date.now() - t0);
}

async function game() {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await watch(page, 'game');
  await page.addInitScript(() => { localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1'); });
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.evaluate(() => {
    const g = window.__game; g.playAsGuest();
    if (!g.roster.chars.length) g.roster.create({ name: 'Audit', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
  });
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
  // The menus are what is looked at: the world behind them is left standing so that a software-drawn page keeps up.
  await page.evaluate(() => { const g = window.__game; window.__loop = g.loop; g.loop = () => {}; });
  // A codex page turns its model on a canvas of its own: give it until something has been drawn there.
  const drawn = () => page.waitForFunction(() => {
    const cv = [...document.querySelectorAll('.cat-detail canvas')].sort((a, b) => b.width - a.width)[0];
    if (!cv) return false;
    const px = cv.getContext('2d')?.getImageData(cv.width >> 1, cv.height >> 1, 1, 1).data;
    return !!px && px[3] > 0;
  }, null, { timeout: 15000 }).catch(() => problems.push('game: a codex page never drew its model'));
  const shot = (n) => page.screenshot({ path: `${OUT}/game-${n}.jpg`, type: 'jpeg', quality: 85, timeout: 120000 });
  for (const [name, kit, lord, page2] of [
    ['dawn', ['juggernautmaul', 'dawnspiremantle', 'oathstar', 'juggernautring', 'aurelionstaff'], 'holyjuggernaut', 'juggernautmaul'],
    ['hell', ['shadowkinggreatsword', 'shadowkingshroud', 'eclipseheart', 'shadowkingring', 'malgrathdagger'], 'shadowking', 'shadowkingshroud'],
  ]) {
    const got = await page.evaluate(async ({ kit, lord }) => {
      const g = window.__game; const { gearById } = await import('/src/data/catalog.js');
      for (const s of ['strength', 'attack', 'defense', 'agility', 'spirit']) g.progress.data.xp[s] = 2e7;
      const refused = [];
      g.progress.data.kills[lord] = 3; g.progress.data.seen[lord] = true;
      for (const id of kit) {
        g.progress.data.crafted[id] = true;
        if (!g.progress.meetsReq(gearById(id))) refused.push(`${id}: levels`);
        else if (gearById(id).slot !== undefined || id === kit[0]) if (!g.progress.worn(id) && g.wearPiece(id) === false) refused.push(id);
      }
      g.itemsChanged?.();
      return { refused, held: g.player.heldKind, look: g.progress.armorLook(), seen: g.progress.seen(lord) };
    }, { kit, lord });
    console.log(name, JSON.stringify(got));
    if (got.refused.length) problems.push(`${name}: could not wear ${got.refused.join(', ')}`);
    if (process.env.PART === 'camp') continue;
    for (const panel of ['bag', 'gear']) {
      const id = await page.evaluate((p) => { const g = window.__game; g.hud.openPanel(p, g); return g.hud.panelId; }, panel);
      if (id !== panel) problems.push(`${name}: the ${panel} panel did not open`);
      await page.waitForTimeout(700); await shot(`${name}-${panel}`);
    }
    await page.evaluate(() => { const g = window.__game; g.hud.openPanel('catalog', g); });
    for (const [n, view] of [['lord', { type: 'monster', id: lord }], ['piece', { type: 'gear', id: page2 }]]) {
      const ok = await page.evaluate((view) => { const c = window.__game.catalog; c?.goto(view); return !!c; }, view);
      if (!ok) problems.push(`${name}: no codex to open`);
      await drawn(); await shot(`${name}-codex-${n}`);
    }
    await page.evaluate(() => window.__game.hud.closePanel?.());
  }
  // The camp dresses hunters from their saves, which ?debug=1 freezes: let this one be written, in this throwaway browser.
  await page.evaluate(async () => { (await import('/src/systems/saveio.js')).freezeSaves(false); const g = window.__game; g.progress.sessionOnly = false; g.loop = window.__loop; g.returnToCharacterSelect(); requestAnimationFrame((t) => g.loop(t)); });
  await page.waitForTimeout(8000); await shot('camp');
  console.log('game', Date.now() - t0);
}
await Promise.all([!process.env.PART && sheets().catch((e) => problems.push(`sheets: ${e.message.slice(0, 400)}`)), game().catch((e) => problems.push(`game: ${e.message.slice(0, 400)}`))]);
console.log(problems.length ? `PROBLEMS ${JSON.stringify([...new Set(problems)])}` : 'ok', 'total', Date.now() - t0);
await browser.close(); await vite.close(); process.exit(problems.length ? 1 : 0);
