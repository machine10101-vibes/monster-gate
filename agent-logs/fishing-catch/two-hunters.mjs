// One hunter fishes for real on a local World 1 while another watches: does every haul land by hand on both screens?
// node two-hunters.mjs OUT [spot id]
import { createRequire } from 'node:module';
const ROOT = '/home/user/monster-gate';
const [OUT = '/tmp', SPOT = 'fish_lake_2'] = process.argv.slice(2);
const PORT = Number(process.env.PORT || 4395);
const SECS = Number(process.env.SECS || 50);
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${detail}`); };
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false } });
await vite.listen();
const srv = await startWorld({ monsters: [], tickMs: 50, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
// The angler's saved record: the tools owned and the level reached, so World 1 grants the fish itself.
const load = srv.persist.loadCharacter.bind(srv.persist);
const tools = Object.fromEntries(['fishnet', 'fishrod', 'large_net', 'large_reel', 'ocean_reel', 'lobster_pot', 'crab_pot'].map((t) => [t, true]));
srv.persist.loadCharacter = async (...a) => { const row = await load(...a); if (row?.state) { row.state.journal = { ...(row.state.journal || {}), ownedTools: tools }; row.state.xp = { ...(row.state.xp || {}), fishing: 5e6 }; } return row; };
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const open = async (token, name) => {
  const page = await (await browser.newContext({ viewport: { width: 400, height: 300 } })).newPage();
  page.on('pageerror', (e) => check(`${name} has no page errors`, false, e.message));
  await page.addInitScript((token) => {
    localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1');
    localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token }));
  }, token);
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&server=${encodeURIComponent(srv.url)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.evaluate(() => window.__game.playAsGuest());
  await page.evaluate((name) => {
    const g = window.__game;
    if (!g.roster.chars.length) g.roster.create({ name, look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; c.name = name; g.charSelect.selectedId = c.id; g.enterWorld(c);
  }, name);
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
  await page.evaluate(async (token) => {
    localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token }));
    const g = window.__game; history.replaceState({}, '', `${location.pathname}${location.search}&mmo=1`); g.hud.closePanel?.(); await g.ensureOnlineClient();
  }, token);
  await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held && window.__game.mmo?.marketReady, null, { timeout: 120000 });
  return page;
};
try {
  const [ann, bea] = await Promise.all([open('ann', 'Annfish'), open('bea', 'Beafish')]);
  const spot = await ann.evaluate((id) => { const s = window.__game.world.fishSpots.find((x) => x.serverId === id); return { x: s.standX, z: s.standZ, kind: s.kind, fx: s.x, fz: s.z }; }, SPOT);
  const put = (page, dx, dz) => page.evaluate(([x, z]) => { const g = window.__game; g.player.pos.set(x, g.world.heightAt(x, z), z); }, [spot.x + dx, spot.z + dz]);
  // The charter is its own realm: step aboard. World 1 refuses a jump across the map, so once both screens stand at the
  // spot (and no message from the village is still on its way) stand both hunters there in its own records too.
  const charter = SPOT.startsWith('fish_charter');
  if (charter) for (const p of [ann, bea]) await p.evaluate(async () => { const g = window.__game; (await import('/src/world/cave.js')).enterCave(g, g.world.fishingCharter); });
  await put(ann, 0, 0); await put(bea, spot.kind === 'net' ? 0 : -1.5, spot.kind === 'net' ? -2 : -1.8);
  await ann.waitForTimeout(1500);
  for (const h of srv.world.players.values()) Object.assign(h, { x: spot.x, z: spot.z - 1 }, charter ? { zone: 'cave', charterActive: true } : {});
  await ann.waitForTimeout(3000);
  for (const h of srv.world.players.values()) check(`World 1 has ${h.name} at the spot`, Math.hypot(h.x - spot.x, h.z - spot.z) < 4, `${h.zone} ${h.x.toFixed(1)} ${h.z.toFixed(1)}`);
  const watch = (page, mine) => page.evaluate(([mine, face]) => {
    const g = window.__game; const log = window.__log = [];
    const body = () => (mine ? g.player : g.worldView.hunters ? [...g.worldView.hunters.values()][0]?.body : null) || (!mine && (g.remotes || g.worldView.remotes)?.values?.().next().value?.body) || null;
    window.__body = body;
    // Software drawing is ten times slower than the game: draw only what is photographed, so the hunt runs at real speed.
    const draw = g.renderer.render.bind(g.renderer);
    g.renderer.render = (...a) => { if (window.__draw) draw(...a); };
    let last = '';
    const orig = g.positionCamera.bind(g);
    g.positionCamera = (dt) => {
      orig(dt); const b = body(); if (!b) return;
      const a = b.gAnim; const n = b.state === 'gather' && a ? a.name : b.state;
      if (n !== last) { log.push([+(performance.now() / 1000).toFixed(2), n, a?.fish || '', +(a?.u || 0).toFixed(2)]); last = n; }
      if (n === 'catch') { const e = log.at(-1); e[4] = Math.max(e[4] || 0, a.u); if (b.haul?.root.visible) e[5] = (e[5] || 0) + 1; }
      g.camera.position.set(b.pos.x + Math.sin(face - 1.0) * 3.2, b.pos.y + 2, b.pos.z + Math.cos(face - 1.0) * 3.2); g.camera.lookAt(b.pos.x + Math.sin(face) * 0.4, b.pos.y + 1.2, b.pos.z + Math.cos(face) * 0.4); g.camera.updateMatrixWorld();
    };
    const st = document.createElement('style'); st.textContent = '*{visibility:hidden!important} body canvas{visibility:visible!important}'; document.head.append(st);
    return !!body();
  }, [mine, Math.atan2(spot.fx - spot.x, spot.fz - spot.z)]);
  check('both screens have the angler', await watch(ann, true) && await watch(bea, false));
  const before = await ann.evaluate(async (id) => {
    const g = window.__game; const { FISH } = await import('/src/data/gathering.js');
    g.gather.fishingTool ??= null; g.gather.canUseFishingTool = () => true;
    // No slipped hooks: the hauls are what is looked at.
    const run = g.gather.run.bind(g.gather); g.gather.run = (...a) => { const R = Math.random; Math.random = () => 0.02; try { return run(...a); } finally { Math.random = R; } };
    const cid = g.gather.gatherOnline.bind(g.gather); window.__asked = 0; g.gather.gatherOnline = (...a) => { if (!a[0].serverPending) window.__asked += 1; return cid(...a); };
    const s = g.world.fishSpots.find((x) => x.serverId === id);
    const fish = FISH[s.catches[0]];
    const lvl = g.progress.level.bind(g.progress); g.progress.level = (k) => (k === 'fishing' ? Math.max(fish.level, lvl(k)) : lvl(k));
    const e = [...Object.keys(FISH)].reduce((n, f) => n + g.progress.good(f), 0);
    return { began: g.gather.begin({ kind: s.kind, node: s, spot: s, fish, x: s.x, y: s.y, z: s.z }), n: e };
  }, SPOT);
  console.log('begin', JSON.stringify(before));
  const t0 = Date.now(); let shot = 0;
  while (Date.now() - t0 < SECS * 1000) {
    const u = await ann.evaluate(() => { const a = window.__game.player.gAnim; return a?.name === 'catch' ? a.u : -1; });
    if (u >= 0 && shot < 5) { shot += 1; await Promise.all([[ann, 'ann'], [bea, 'bea']].map(async ([p, n]) => { await p.evaluate(() => new Promise((r) => { window.__draw = true; requestAnimationFrame(() => requestAnimationFrame(r)); })); await p.screenshot({ path: `${OUT}/${SPOT}-${shot}-${n}.png` }); await p.evaluate(() => { window.__draw = false; }); })); } else await ann.waitForTimeout(120);
  }
  const A = await ann.evaluate(async () => { const { FISH } = await import('/src/data/gathering.js'); const g = window.__game; return { log: window.__log, asked: window.__asked, n: Object.keys(FISH).reduce((n, f) => n + g.progress.good(f), 0), slip: g.gather.session?.slip, phase: g.gather.session?.phase }; });
  const B = await bea.evaluate(() => window.__log);
  console.log('ann', JSON.stringify(A)); console.log('bea', JSON.stringify(B));
  const done = (log) => log.filter((e) => e[1] === 'catch' && e[4] > 0.93);
  check('fish were caught', A.n - before.n > 0, `${A.n - before.n} in the bag`);
  check('every fish in the bag was landed by hand on the hunter\'s own screen', Math.abs(done(A.log).length - (A.n - before.n)) <= 1, `${done(A.log).length} landed`);
  check('the watcher saw the same landings', Math.abs(done(B).length - done(A.log).length) <= 1 && done(B).every((e) => e[5] > 0), `${done(B).length} seen`);
  // Core loop: walking away ends it cleanly, then an evade and an attack.
  const p0 = await ann.evaluate(() => { const p = window.__game.player.pos; return [p.x, p.z]; });
  await ann.keyboard.down('KeyS'); await ann.waitForTimeout(1500); await ann.keyboard.up('KeyS');
  const after = await ann.evaluate(() => { const g = window.__game; const p = g.player; return { x: p.pos.x, z: p.pos.z, session: !!g.gather.session, haul: !!p.haul, held: p.heldKind }; });
  check('walking off puts the tool away and leaves no fish', !after.session && !after.haul && Math.hypot(after.x - p0[0], after.z - p0[1]) > 0.3, JSON.stringify(after));
  const states = await ann.evaluate(async () => { const g = window.__game; const seen = new Set(); const t = setInterval(() => seen.add(g.player.state), 10); g.keys?.add?.('Space'); g.player.tryRoll(new g.player.pos.constructor(0, 0, 1)); await new Promise((r) => setTimeout(r, 1200)); g.player.tryAttack(g.items[0]); await new Promise((r) => setTimeout(r, 900)); clearInterval(t); return [...seen]; });
  check('evade and attack still work', states.includes('roll') && states.includes('attack'), states.join(','));
} catch (e) { failed += 1; console.log('ERROR', e.message); }
await browser.close(); await vite.close(); await srv.close?.();
console.log(failed ? `${failed} FAILED` : 'ALL PASS'); process.exit(failed ? 1 : 0);
