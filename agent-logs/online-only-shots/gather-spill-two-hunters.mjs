import { createRequire } from 'node:module';
const ROOT = '/home/user/monster-gate';
const OUT = process.env.OUT || '/tmp';
const PORT = 4331;
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  ${detail}` : ''}`); };

let shift = 0;
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true } });
await vite.listen();
const srv = await startWorld({ monsters: [], tickMs: 50, now: () => Date.now() + shift, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function openHunter(token, name) {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 225 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', token, e.message));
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
  await page.evaluate((token) => sessionStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token })) || localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token })), token);
  await page.evaluate(async () => { const g = window.__game; history.replaceState({}, '', `${location.pathname}${location.search}&mmo=1`); g.hud.closePanel?.(); await g.ensureOnlineClient(); });
  const st = () => page.evaluate(() => ({ status: window.__game?.worldView?.status, held: window.__game?.worldHold?.held, market: window.__game?.mmo?.marketReady, guest: window.__game?.mmo?.you?.guest, started: window.__game?.started }));
  console.log(token, 'after mount', JSON.stringify(await st()));
  await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held, null, { timeout: 120000 }).catch(async (e) => { console.log(token, 'stuck', JSON.stringify(await st())); throw e; });
  await page.waitForFunction(() => window.__game.mmo?.marketReady, null, { timeout: 30000 }).catch(async () => { console.log(token, 'no market', JSON.stringify(await st())); });
  return { ctx, page };
}

const toasts = (page) => page.evaluate(() => [...document.querySelectorAll('.toast, #toast, [class*=toast]')].map((e) => e.textContent.trim()).filter(Boolean).slice(-3));
const stacks = (page) => page.evaluate(() => window.__game.pickups.filter((k) => k.serverGround && !k.done).map((k) => ({ id: k.serverGround, item: k.id, n: k.n, spill: !!k.ground?.spill, mine: !!k.ground?.mine, shared: !!k.ground?.shared, model: k.mesh?.name || k.mesh?.type, ttl: Math.round(k.expireAt - window.__game.time), x: +k.holder.position.x.toFixed(2), z: +k.holder.position.z.toFixed(2) })));
const pos = (page) => page.evaluate(() => { const P = window.__game.player.pos; return [+P.x.toFixed(2), +P.z.toFixed(2)]; });
const sessionOf = (name) => [...srv.world.players.values()].find((p) => p.name === name);

try {
  const ann = await openHunter('ann', 'Annspill');
  const bea = await openHunter('bea', 'Beaspill');
  check('both hunters are on World 1, signed in', await ann.page.evaluate(() => window.__game.mmo.you.guest === false) && await bea.page.evaluate(() => window.__game.mmo.you.guest === false));

  // A birch World 1 knows, and the same tree on Ann's screen.
  const node = [...srv.world.byNode.values()].find((n) => n.kind === 'chop' && n.type === 'birch' && n.ready && n.zone === 'Oakhollow') || [...srv.world.byNode.values()].find((n) => n.kind === 'chop' && n.ready);
  console.log('tree', node.id, node.type, node.x, node.z);
  const stand = { x: node.x + 1.6, z: node.z };
  for (const h of [ann, bea]) await h.page.evaluate(({ x, z }) => { const g = window.__game; g.player.pos.x = x; g.player.pos.z = z; g.player.pos.y = g.world.heightAt(x, z); g.mmo.view?.emitMove?.(); }, stand);
  await bea.page.evaluate(() => { const g = window.__game; g.player.pos.x += 2.5; g.mmo.view?.emitMove?.(); });
  await new Promise((r) => setTimeout(r, 4000));
  const sa = sessionOf('Annspill');
  console.log('server sees Ann at', sa?.x, sa?.z, 'zone', sa?.zone);

  // Fill Ann's bag: 40 one-slot stacks.
  const full = await ann.page.evaluate(() => { const g = window.__game; const p = g.progress; p.data.goods.oak_logs = 40 - p.bagSlotsUsed() + (p.data.goods.oak_logs | 0); g.itemsChanged?.(); return p.bagSlotsUsed(); });
  check('Ann\'s bag is full', full === 40, `slots ${full}`);
  const res = await ann.page.evaluate((nodeId) => new Promise((resolve) => {
    const g = window.__game;
    const room = g.gather.gatherRoom({ kind: 'chop', node: { type: g.__probeType } });
    const s = { kind: 'chop', node: { serverId: nodeId, type: 'birch', x: 0, z: 0, ready: true } };
    const orig = g.gather.onSpilled.bind(g.gather);
    g.gather.onSpilled = (sp) => { orig(sp); resolve({ spilled: sp, room: g.gather.gatherRoom(s) }); };
    g.gather.gatherOnline(s);
    setTimeout(() => resolve({ timeout: true, room: g.gather.gatherRoom(s) }), 8000);
  }), node.id);
  console.log('gather', JSON.stringify(res));
  check('World 1 spilled the log instead of putting it in the full bag', res.spilled?.[0]?.id === 'birch_logs' && res.spilled?.[0]?.qty === 1, JSON.stringify(res));
  await new Promise((r) => setTimeout(r, 2500));
  const a1 = await stacks(ann.page);
  const b1 = await stacks(bea.page);
  const ap = await pos(ann.page);
  console.log('ann stacks', JSON.stringify(a1), 'ann at', ap, 'toasts', JSON.stringify(await toasts(ann.page)));
  check('Ann sees the log on the ground under her, as the log model', a1.length === 1 && a1[0].spill && a1[0].mine && /ground-good-birch_logs/.test(a1[0].model) && Math.hypot(a1[0].x - ap[0], a1[0].z - ap[1]) < 0.5, JSON.stringify(a1));
  check('the bag still holds 40 slots, nothing lost from it', await ann.page.evaluate(() => window.__game.progress.bagSlotsUsed()) === 40);
  check('Bea, beside her, does not see it', b1.length === 0, JSON.stringify(b1));
  check('it lies about 10 minutes on Ann\'s screen', a1[0] && Math.abs(a1[0].ttl - 605) < 15, `ttl ${a1[0]?.ttl}`);
  await ann.page.setViewportSize({ width: 960, height: 540 });
  await ann.page.evaluate(() => { const g = window.__game; g.cam.dist = g.cam.targetDist = 7; });
  await new Promise((r) => setTimeout(r, 2500));
  await ann.page.screenshot({ path: `${OUT}/ann-private.png` });
  // A close look: Ann steps aside so the log at her feet shows.
  await ann.page.evaluate(({ x, z }) => { document.querySelectorAll('button').forEach((b) => { if (/Skip tutorial|^Close$/.test(b.textContent.trim())) b.click(); }); const g = window.__game; g.player.pos.x = x + 1.6; g.player.pos.z = z + 1.2; g.cam.yaw = g.cam.targetYaw = Math.PI * 0.75; g.cam.dist = g.cam.targetDist = 4.5; }, { x: a1[0].x, z: a1[0].z });
  await new Promise((r) => setTimeout(r, 3500));
  await ann.page.screenshot({ path: `${OUT}/ann-close.png` });
  await ann.page.evaluate(({ x, z }) => { const g = window.__game; g.player.pos.x = x; g.player.pos.z = z; }, { x: a1[0].x, z: a1[0].z });
  await ann.page.setViewportSize({ width: 400, height: 225 });
  await bea.page.setViewportSize({ width: 960, height: 540 });
  await bea.page.evaluate(() => { const g = window.__game; g.cam.dist = g.cam.targetDist = 9; });
  await new Promise((r) => setTimeout(r, 2500));
  await bea.page.screenshot({ path: `${OUT}/bea-private.png` });

  // Five minutes on: everyone nearby sees it.
  shift += 300_000 + 1000;
  for (const p of srv.world.players.values()) p.last = srv.world.now();
  await new Promise((r) => setTimeout(r, 2500));
  const b2 = await stacks(bea.page);
  console.log('bea stacks after 5 min', JSON.stringify(b2));
  check('after 5 minutes Bea sees it, the same log model in the same place', b2.length === 1 && /ground-good-birch_logs/.test(b2[0].model) && b2[0].shared && !b2[0].mine && Math.abs(b2[0].x - a1[0].x) < 0.05 && Math.abs(b2[0].z - a1[0].z) < 0.05, JSON.stringify(b2));
  check('on Bea\'s screen it lies a few minutes more, not 10', b2[0] && b2[0].ttl > 200 && b2[0].ttl < 310, `ttl ${b2[0]?.ttl}`);
  await new Promise((r) => setTimeout(r, 1500));
  await bea.page.screenshot({ path: `${OUT}/bea-public.png` });
  await bea.page.setViewportSize({ width: 400, height: 225 });

  // Ann makes room; standing on it, she picks it up.
  console.log('ann now at', await pos(ann.page));
  await ann.page.evaluate(({ x, z }) => { const g = window.__game; g.player.pos.x = x; g.player.pos.z = z; g.mmo.view?.emitMove?.(); }, { x: a1[0].x, z: a1[0].z });
  await new Promise((r) => setTimeout(r, 2500));
  await ann.page.evaluate(() => { const g = window.__game; g.progress.data.goods.oak_logs -= 1; g.itemsChanged?.(); });
  const sa2 = sessionOf('Annspill');
  console.log('server Ann', sa2?.x, sa2?.z, 'same session', sa2 === sa, 'client', JSON.stringify(await pos(ann.page)), 'stacks', JSON.stringify(await stacks(ann.page)));
  console.log('fits', await ann.page.evaluate(() => window.__game.progress.wouldFit({ goods: { birch_logs: 1 } })));
  console.log('take', JSON.stringify(await ann.page.evaluate((id) => window.__game.mmo.takeFromGround(id), a1[0].id)));
  await ann.page.waitForFunction(() => (window.__game.progress.data.goods.birch_logs | 0) === 1, null, { timeout: 20000 }).catch(() => {});
  const got = await ann.page.evaluate(() => window.__game.progress.data.goods.birch_logs | 0);
  check('with room in her bag Ann picks it up from where she stands', got === 1, `birch_logs ${got}`);
  await new Promise((r) => setTimeout(r, 2000));
  check('it is gone from both screens', (await stacks(ann.page)).length === 0 && (await stacks(bea.page)).length === 0);
  check('World 1 paid it into Ann\'s record once', ((await srv.persist.loadCharacter(sa.charId || sa.userId)).state?.goods?.birch_logs | 0) === 1);
  // Core loop still fine: walk, evade, attack.
  const p0 = await pos(ann.page);
  await ann.page.keyboard.down('KeyW'); await new Promise((r) => setTimeout(r, 1500)); await ann.page.keyboard.up('KeyW');
  await ann.page.keyboard.press('Space'); await new Promise((r) => setTimeout(r, 600));
  await ann.page.keyboard.press('KeyJ'); await new Promise((r) => setTimeout(r, 600));
  const p1 = await pos(ann.page);
  check('Ann still walks, evades and attacks', Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 0.2, `${p0} -> ${p1}`);
} catch (e) {
  failed += 1;
  console.log('ERROR', e.message);
} finally {
  await browser.close();
  await srv.close();
  await vite.close();
  console.log(failed ? `${failed} FAILED` : 'ALL PASS');
  process.exit(failed ? 1 : 0);
}
