// Two hunters on a local World 1. Ann shears a sheep the way a player does; World 1 rolls it, pays it and saves it. Bea
// stands by and must see Ann kneel with the shears, the same sheep go bare, and Ann spinning and in the robes she sewed.
// Without shears, World 1 refuses.
// Run: node agent-logs/weaving/check.mjs   (OUT=dir for the pictures; PORT=vite port). Two to three minutes: the pages draw in software.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/weaving`;
const PORT = Number(process.env.PORT || 4401);
mkdirSync(OUT, { recursive: true });
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);

const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
// No monsters: the check is about the hunters, and an empty world keeps the software-rendered pages quick.
const srv = await startWorld({ monsters: [], tickMs: 50, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { steps: [], problems: [] };
const problem = (text) => { report.problems.push(text); console.log('PROBLEM', text); };
const step = (name, data) => { report.steps.push({ name, ...data }); console.log(name, JSON.stringify(data)); };

async function openHunter(token, name, classId) {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 360 } });
  const page = await ctx.newPage();
  const logs = [];
  page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') logs.push(`${m.type()} ${m.text()}`); });
  await page.addInitScript((token) => {
    localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1');
    localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token }));
  }, token);
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&server=${encodeURIComponent(srv.url)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.evaluate(() => window.__game.playAsGuest());
  await page.evaluate(async ({ name, classId }) => {
    const g = window.__game;
    (await import('/src/systems/saveio.js')).freezeSaves(false);
    g.progress.sessionOnly = false;
    if (!g.roster.chars.length) g.roster.create({ name, look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId });
    const c = g.roster.chars[0]; c.name = name; g.charSelect.selectedId = c.id; g.enterWorld(c);
  }, { name, classId });
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 60000 });
  await page.evaluate((token) => localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token })), token);
  await page.evaluate(async () => { const g = window.__game; history.replaceState({}, '', `${location.pathname}${location.search}&mmo=1`); g.hud.closePanel?.(); await g.ensureOnlineClient(); });
  await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held, null, { timeout: 60000 });
  await page.evaluate(() => {
    const g = window.__game;
    window.__errs = [];
    g.mmo.ws.addEventListener('message', (e) => { try { const m = JSON.parse(e.data); if (m.type === 'error') window.__errs.push(m.code || m.message || 'error'); } catch { /* not a JSON frame */ } });
    const orig = g.renderer.render.bind(g.renderer);
    g.renderer.render = (scene, cam) => {
      const c = window.__cam;
      if (c && cam === g.camera) { cam.position.set(...c.at); cam.lookAt(...c.to); cam.updateMatrixWorld(true); }
      return orig(scene, cam);
    };
    // The pictures show the hunters, not the chat box or the first-steps tutorial.
    const hide = document.createElement('style');
    hide.textContent = '#world-chat, :has(> .fr-head) { display: none !important; }';
    document.head.appendChild(hide);
    // Levels for every requirement on the rare drops, so the pieces go on the way a levelled hunter's would.
    for (const stat of ['strength', 'attack', 'defense', 'agility', 'spirit']) g.progress.data.xp[stat] = 20_000_000;
  });
  return { ctx, page, logs, name };
}


try {
  const [a, b] = await Promise.all([openHunter('ann', 'Annweave', 'mage'), openHunter('bea', 'Beawatch', 'warrior')]);
  const ok = (name, pass, data = {}) => { step(name, { pass: !!pass, ...data }); if (!pass) problem(name); };
  const until = (page, fn, arg, ms = 30000) => page.waitForFunction(fn, arg, { timeout: ms, polling: 50 }).then(() => true, () => false);
  const ID = 'sheep_meadow_0';
  const node = srv.world.byNode.get(ID);
  // World 1 refuses a hunter who jumps across the map, so they are put down there on the server first.
  const stand = async (h, dx, dz) => {
    Object.assign([...srv.world.players.values()].find((p) => p.name === h.name), { x: node.x + dx, z: node.z + dz, y: node.y, zone: node.zone });
    await h.page.evaluate(({ x, z }) => window.__game.player.respawn(x, z), { x: node.x + dx, z: node.z + dz });
  };
  for (const h of [a, b]) await h.page.setViewportSize({ width: 240, height: 200 }); // small pages draw faster in software
  await stand(a, 1.6, 1.4); await stand(b, 4.5, 3.5);
  ok('they see each other', await until(b.page, () => [...window.__worldView.actors.values()].some((r) => r.name === 'Annweave')) && await until(a.page, () => window.__worldView.actors.size > 0));
  await sleep(1500);

  ok('no shears, no shearing', await a.page.evaluate(() => { const g = window.__game, near = g.gather.findTarget()?.kind; g.gather.interact(); return near === 'shear' && !g.gather.session; }));

  await srv.persist.saveCharacter([...srv.world.players.values()].find((p) => p.name === 'Annweave').userId, { journal: { ownedTools: { shears: true } } }, { immediate: true });
  await a.page.evaluate(() => { window.__game.journal.grantTool('shears'); });
  // Bea's page watches every frame for Ann at the sheep.
  await b.page.evaluate((ID) => {
    window.__saw = { pose: false, held: false, bare: false, spin: false };
    const t = setInterval(() => {
      const g = window.__game, r = [...window.__worldView.actors.values()].find((x) => x.name === 'Annweave')?.remote, act = r?._act || r?.act || {};
      const p = r?.body || r?.player || r;
      if (p?.gAnim?.name === 'shear' || act.g?.[0] === 'shear') window.__saw.pose = true;
      if (p?.heldKind === 'shears') window.__saw.held = true;
      if (String(p?.castAnim || act.ca || '').startsWith('spin-')) window.__saw.spin = true;
      const n = g.world.sheepNodes.find((s) => s.id === ID);
      if (n.ready === false && !n.full.visible && n.dead.visible) window.__saw.bare = true;
    }, 40);
    window.__stopSaw = () => clearInterval(t);
  }, ID);
  let tries = 0;
  while (node.ready && tries++ < 10) {
    await a.page.evaluate(() => { const g = window.__game; if (!g.gather.session) g.gather.interact(); });
    await until(a.page, () => window.__game.progress.good('meadow_fleece') > 0, null, 9000);
  }
  const got = await until(a.page, () => window.__game.progress.good('meadow_fleece') === 1 && window.__game.progress.xp('weaving') > 0, null, 8000);
  const user = [...srv.world.players.values()].find((p) => p.name === 'Annweave');
  const saved = (await srv.persist.loadCharacter(user.charId || user.userId))?.state;
  ok('World 1 pays one fleece and saves it', got && saved?.goods?.meadow_fleece === 1 && saved?.xp?.weaving > 0, { misses: tries - 1, client: await a.page.evaluate(() => [window.__game.progress.good('meadow_fleece'), window.__game.progress.xp('weaving')]), saved: [saved?.goods?.meadow_fleece, saved?.xp?.weaving] });
  ok('the sheep is bare on Ann\'s screen', await until(a.page, (ID) => { const n = window.__game.world.sheepNodes.find((s) => s.id === ID); return !n.full.visible && n.dead.visible; }, ID, 8000));
  await until(b.page, () => window.__saw.bare, null, 8000);

  // Spinning, from the menu; then the robes go on.
  await a.page.evaluate(() => { const g = window.__game; g.gather.cancel?.(false); g._weaveView = { tab: 'spin' }; g.progress.addGood('meadow_fleece', 4); g.hud.openPanel('weaving', g); });
  await a.page.evaluate(() => [...document.querySelectorAll('.cf-weave button')].find((x) => /^Spin all/.test(x.textContent.trim())).click());
  ok('fleece spins into wool in the menu', await until(a.page, () => window.__game.progress.good('meadow_wool') >= 3, null, 30000), { wool: await a.page.evaluate(() => window.__game.progress.good('meadow_wool')) });
  await until(b.page, () => window.__saw.spin, null, 5000);
  const saw = await b.page.evaluate(() => { window.__stopSaw(); return window.__saw; });
  ok('Bea sees the kneel, the shears, the bare sheep and the spinning', saw.pose && saw.held && saw.bare && saw.spin, saw);
  await a.page.evaluate(() => { const g = window.__game; g.hud.closePanel(); for (const [slot, id] of Object.entries({ helm: 'meadowhat', chest: 'meadowrobe', arms: 'meadowgloves', legs: 'meadowtrousers', boots: 'meadowslippers', cape: 'meadowcloak' })) { g.progress.data.crafted[id] = true; g.progress.data.armor[slot] = id; } g.progress.save(); g.applyGear(); });
  ok('Bea sees the robes', await until(b.page, () => { const r = [...window.__worldView.actors.values()].find((x) => x.name === 'Annweave'); return r?.last?.armor?.chest === 'meadowrobes' && r.last.armor.cape === 'meadowcloak'; }, null, 25000), { armor: await b.page.evaluate(() => [...window.__worldView.actors.values()][0]?.last?.armor) });
  await b.page.evaluate(() => { const r = [...window.__worldView.actors.values()][0].last; window.__cam = { at: [r.x + 1.6, r.y + 2.1, r.z + 4], to: [r.x - 0.4, r.y + 0.9, r.z] }; });
  await b.page.setViewportSize({ width: 900, height: 640 }); await sleep(1500);
  await b.page.screenshot({ path: `${OUT}/bea-sees-ann.jpg`, type: 'jpeg', quality: 82, timeout: 60000 });

  await a.page.evaluate(() => { const g = window.__game; g.hud.openPanel('bag', g); });
  await a.page.evaluate(() => document.querySelector('#panel-body .bag-tab[data-bag-tab="tools"]').click());
  ok('the shears are drawn in the Tools tab', await until(a.page, () => { const c = document.querySelector('#panel-body .bag-cell[aria-label^="Wool Shears"] canvas'); if (!c?.width) return false; const d = c.getContext('2d')?.getImageData(0, 0, c.width, c.height).data; return !!d && d.some((v, i) => i % 4 === 3 && v > 0); }, null, 15000));
  for (const h of [a, b]) { const bad = h.logs.filter((l) => l.startsWith('PAGEERROR')); ok(`${h.name}: no page errors`, !bad.length, { bad }); }
} catch (err) {
  problem(String(err?.stack || err));
} finally {
  console.log(report.problems.length ? `${report.problems.length} PROBLEMS` : 'ALL PASS');
  await browser.close(); await srv.close(); await vite.close();
  process.exit(report.problems.length ? 1 : 0);
}
