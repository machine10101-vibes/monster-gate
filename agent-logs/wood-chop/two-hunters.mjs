// One hunter chops a birch on a local World 1 while another watches: both screens must show the same side cuts.
// node agent-logs/wood-chop/two-hunters.mjs
import { createRequire } from 'node:module';
const ROOT = '/home/user/monster-gate';
const OUT = process.env.OUT || '/tmp';
const PORT = 4431;
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  ${detail}` : ''}`); };

let shift = 0;
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const srv = await startWorld({ monsters: [], tickMs: 50, now: () => Date.now() + shift, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function openHunter(token, name, cls) {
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
  await page.evaluate(([name, cls]) => {
    const g = window.__game;
    if (!g.roster.chars.length) g.roster.create({ name, look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: cls });
    const c = g.roster.chars[0]; c.name = name; g.charSelect.selectedId = c.id; g.enterWorld(c);
  }, [name, cls]);
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
  await page.evaluate((token) => sessionStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token })) || localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token })), token);
  await page.evaluate(async () => { const g = window.__game; history.replaceState({}, '', `${location.pathname}${location.search}&mmo=1`); g.hud.closePanel?.(); await g.ensureOnlineClient(); });
  const st = () => page.evaluate(() => ({ status: window.__game?.worldView?.status, held: window.__game?.worldHold?.held, market: window.__game?.mmo?.marketReady, guest: window.__game?.mmo?.you?.guest, started: window.__game?.started }));
  console.log(token, 'after mount', JSON.stringify(await st()));
  await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held, null, { timeout: 120000 }).catch(async (e) => { console.log(token, 'stuck', JSON.stringify(await st())); throw e; });
  await page.waitForFunction(() => window.__game.mmo?.marketReady, null, { timeout: 30000 }).catch(async () => { console.log(token, 'no market', JSON.stringify(await st())); });
  return { ctx, page };
}


const wait = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  const [ann, bea] = await Promise.all([openHunter('ann', 'Annaxe', 'warrior'), openHunter('bea', 'Beawatch', 'warrior')]);
  const node = [...srv.world.byNode.values()].find((n) => n.kind === 'chop' && n.type === 'birch' && n.ready);
  const put = (h, dx, dz) => h.page.evaluate(({ x, z }) => { const g = window.__game; const p = g.player; p.god = true; p.pos.set(x, g.world.heightAt(x, z), z); g.mmo.view?.emitMove?.(); }, { x: node.x + dx, z: node.z + dz });
  await put(ann, 1.6, 0); await put(bea, 3.4, 2.2);
  await wait(3500);
  // Ann walks up and chops as a hunter does: F on the tree, with her own hatchet.
  const began = await ann.page.evaluate((id) => { const g = window.__game; g.progress.data.crafted.ironhatchet = true; g.progress.data.crafted.copperhatchet = true; const node = g.world.treeNodes.find((n) => n.serverId === id) || g.world.worldTrees.byId.get(id); g.gather.gatherOnline = () => {}; /* the tree stays up while they watch */ const ok = node && g.gather.begin({ kind: 'chop', node }); return { ok, near: g.gather.near?.kind, session: g.gather.session?.kind, state: g.player.state, has: !!node }; }, node.id);
  console.log('began', JSON.stringify(began));
  const watch = (page, own, ms) => page.evaluate(({ own, ms }) => new Promise((done) => {
    const g = window.__game; const draw = g.renderer.render; g.renderer.render = () => {};
    const out = { frames: 0, held: null, sides: [], cuts: {}, worstLow: 0 }; const t0 = performance.now();
    const tick = () => {
      const b = own ? g.player : [...g.remotes.values()].find((r) => r?.body)?.body;
      if (b?.state === 'gather' && b.gatherReady && b.gAnim?.name === 'chop' && b.chopW > 0.99) {
        const m = b.model; out.frames++; out.held = b.heldKind;
        const d = b.gAnim.dip >= 0.5 ? 1 : 0;
        if (out.sides[out.sides.length - 1] !== d) out.sides.push(d);
        b.obj.updateMatrixWorld(true);
        const V = b.pos.constructor; const z = m.heldSlot.children[0].position.z;
        const at = (y) => b.pivot.worldToLocal(m.heldSlot.localToWorld(new V(0, y, 0.85 + z)));
        const eye = at(0); const bit = at(0.25);
        if (b.gAnim.u > 0.55 && b.gAnim.u < 0.75) (out.cuts[d] ||= []).push([+eye.x.toFixed(2), +(bit.x - eye.x).toFixed(2)]);
      }
      if (performance.now() - t0 < ms) requestAnimationFrame(tick); else { g.renderer.render = draw; done(out); }
    };
    tick();
  }), { own, ms });
  await wait(2500);
  const [a, b] = await Promise.all([watch(ann.page, true, 12000), watch(bea.page, false, 12000)]);
  console.log(JSON.stringify({ a, b }));
  // (World 1 lists a grove tree at its grove; the screen knows where the trunk is.)
  const off = await ann.page.evaluate((id) => { const g = window.__game; const n = g.world.treeNodes.find((t) => t.serverId === id); return Math.hypot(g.player.pos.x - n.x, g.player.pos.z - n.z); }, node.id);
  check('she stands within the axe\'s reach of the trunk', off > 0.95 && off < 1.45, off.toFixed(2));
  for (const [who, r] of [['her own screen', a], ["the other hunter's screen", b]]) {
    check(`${who}: swings alternate sides`, r.sides.length >= 4 && r.sides.every((s, i) => !i || s !== r.sides[i - 1]), r.sides.join(''));
    check(`${who}: the axe comes from its side with the edge turned to the trunk`, [0, 1].every((d) => r.cuts[d]?.length && r.cuts[d].every(([x, e]) => (d ? 1 : -1) * x > 0 && (d ? -1 : 1) * e > 0)), `${r.held}`);
  }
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
