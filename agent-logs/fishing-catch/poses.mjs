// A contact sheet of the landing of a fish, posed at chosen moments in the running game. node poses.mjs OUT [fish] [tool] [view]
import { createRequire } from 'node:module';
const ROOT = '/home/user/monster-gate';
const [OUT = '/tmp', list = 'trout:fishrod', view = 'front', us = '0.06,0.18,0.3,0.4,0.55,0.7,0.8,0.86,0.95', cls = 'warrior'] = process.argv.slice(2);
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const PORT = Number(process.env.PORT || 4391);
const SPOT = process.env.SPOT || '';
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await (await browser.newContext({ viewport: { width: 420, height: 460 } })).newPage();
  page.on('console', (m) => { if (process.env.LIST && m.text().startsWith('[[')) console.log(m.text()); });
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&photo=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.evaluate(() => window.__game.playAsGuest());
  await page.evaluate(async (cls) => {
    const g = window.__game;
    (await import('/src/systems/saveio.js')).freezeSaves(false); g.progress.sessionOnly = false;
    if (!g.roster.chars.length) g.roster.create({ name: 'Angler', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: cls });
    const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
  }, cls);
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 180000 });
  await page.waitForTimeout(1500);
  // The charter's deck is only drawn once aboard: step on as the voyage does.
  if (SPOT.startsWith('fish_charter')) {
    await page.evaluate(async () => { const g = window.__game; (await import('/src/world/cave.js')).enterCave(g, g.world.fishingCharter); });
    await page.waitForTimeout(4000);
  }
  console.log(await page.evaluate(([view, SPOT]) => {
    const g = window.__game; const p = g.player;
    document.querySelectorAll('body > *').forEach((e) => { if (e.tagName !== 'CANVAS' && !e.querySelector?.('canvas')) e.style.visibility = 'hidden'; });
    const st = document.createElement('style'); st.textContent = '#hud,.panel,.tutorial,.toast{visibility:hidden!important}'; document.head.append(st);
    const s = g.world.fishSpots.find((x) => x.id === SPOT || x.serverId === SPOT) || g.world.fishSpots.find((x) => x.kind !== 'net');
    console.log(JSON.stringify(g.world.fishSpots.slice(0, 14).map((x) => [x.id, x.serverId, x.kind, x.standX, x.standZ])));
    const face = Math.atan2(s.x - s.standX, s.z - s.standZ);
    p.pos.set(s.standX, g.world.heightAt(s.standX, s.standZ), s.standZ);
    window.__spot = s;
    window.__shot = { u: 0, fish: 'trout', tool: 'fishrod' };
    g.gather.session = null;
    g.gather.update = () => {
      const q = window.__shot;
      if (p.state !== 'gather') { p.beginGather(s.kind, s.standX, s.standZ, face); }
      p.gatherReady = true; p.stateT = 5;
      if (p.heldKind !== q.tool) p.setHeld(q.tool);
      p.gAnim = { name: q.name || 'catch', u: q.u, dip: q.dip || 0, fish: q.fish, at: [s.x, s.y, s.z] };
      if (p.haul?.hooked) g.gather.fline.haul(g.gather.tipWorld(), p.haul.hook); else g.gather.drawLine({ node: s }, s.x, s.z);
    };
    const orig = g.positionCamera.bind(g);
    const V = { front: [0.7, 2.6], left: [-1.5, 2.2], back: [Math.PI, 2.9], right: [1.6, 2.6], play: [2.6, 6.5], far: [0.9, 4.6], wide: [-1.3, 5], wide2: [1.9, 5] };
    g.positionCamera = (dt) => { orig(dt); const [a, d] = V[window.__view || view]; const y = p.pos.y;
      g.camera.position.set(p.pos.x + Math.sin(face + a) * d, y + (d > 3 ? 2.6 : 1.7), p.pos.z + Math.cos(face + a) * d); g.camera.lookAt(p.pos.x + Math.sin(face) * 0.3, y + 1.2, p.pos.z + Math.cos(face) * 0.3); g.camera.updateMatrixWorld(); };
    return { spot: s.id || s.serverId, dist: Math.hypot(s.x - s.standX, s.z - s.standZ), dy: p.pos.y - s.y, cls: g.progress.classId, item: g.items[0]?.id };
  }, [view, SPOT]));
  await page.waitForTimeout(3000);
  console.log('settled', JSON.stringify(await page.evaluate(() => { const g = window.__game; const p = g.player; const s = window.__spot; return { id: s.serverId, site: s.site, kind: s.kind, aboard: g.world.den === g.world.fishingCharter, at: [p.pos.x, p.pos.y, p.pos.z].map((v) => +v.toFixed(2)), water: s.y, stand: [s.standX, s.standZ], floor: g.world.heightAt(p.pos.x, p.pos.z) }; })));
  for (const row of list.split(',')) {
    const [fish, tool, v] = row.split(':');
    const shots = [];
    for (const u of us.split(',')) {
      const bite = u.startsWith('b');
      await page.evaluate(([u, fish, tool, bite, v]) => { if (v) window.__view = v; Object.assign(window.__shot, { u, fish, tool, name: bite ? 'bite' : 'catch' }); }, [Number(u.replace('b', '')), fish, tool, bite, v]);
      await page.waitForTimeout(900);
      shots.push((await page.screenshot()).toString('base64'));
    }
    const sheet = await browser.newPage({ viewport: { width: 420 * Math.min(5, shots.length), height: 460 * Math.ceil(shots.length / 5) } });
    await sheet.setContent(`<body style="margin:0;font-size:0">${shots.map((b) => `<img src="data:image/png;base64,${b}">`).join('')}</body>`);
    await sheet.waitForTimeout(300);
    await sheet.screenshot({ path: `${OUT}/${fish}-${tool}-${v || view}.png` });
    await sheet.close();
  }
} catch (e) { console.log('ERROR', e.message); } finally { await browser.close(); await vite.close(); process.exit(0); }
