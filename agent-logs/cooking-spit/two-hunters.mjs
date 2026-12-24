// One hunter lights a fire and cooks for real on a local World 1 while another watches, then both cook on the same fire.
// Is it the same rotisserie, the same fish and the same hold-up on both screens? node two-hunters.mjs OUT
import { createRequire } from 'node:module';
const ROOT = '/home/user/monster-gate';
const [OUT = '/tmp'] = process.argv.slice(2);
const PORT = Number(process.env.PORT || 4395);
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
let failed = 0;
const t0 = Date.now();
const check = (name, ok, detail = '') => { if (!ok) failed += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${detail}`); };
const say = (...a) => console.log(`[${Math.round((Date.now() - t0) / 1000)}s]`, ...a);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false } });
await vite.listen();
const srv = await startWorld({ monsters: [], tickMs: 50, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const open = async (token, name) => {
  const page = await (await browser.newContext({ viewport: { width: 520, height: 400 } })).newPage();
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
    // Software drawing is ten times slower than the game: draw only what is photographed, so the cooking runs at real speed.
    const draw = g.renderer.render.bind(g.renderer);
    window.__draw = false;
    g.renderer.render = (...a) => { if (window.__draw) draw(...a); };
    if (!g.roster.chars.length) g.roster.create({ name, look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; c.name = name; g.charSelect.selectedId = c.id; g.enterWorld(c);
  }, name);
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
  await page.evaluate(async (token) => {
    localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token }));
    const g = window.__game; history.replaceState({}, '', `${location.pathname}${location.search}&mmo=1`); g.hud.closePanel?.(); await g.ensureOnlineClient();
  }, token);
  await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held && window.__game.mmo?.marketReady, null, { timeout: 120000 });
  say(name, 'is in');
  return page;
};
try {
  const [ann, bea] = await Promise.all([open('ann', 'Anncook'), open('bea', 'Beacook')]);
  // Open ground near where Ann stands; Bea a few steps off.
  const spot = await ann.evaluate(() => {
    const g = window.__game; const p = g.player.pos;
    for (let r = 6; r < 60; r += 1.5) for (let k = 0; k < 12; k++) {
      const x = p.x + Math.cos(k / 2) * r; const z = p.z + Math.sin(k / 2) * r;
      // Nothing standing within a few steps, for the pictures.
      if (g.world.resolve({ x, z }, 3.6)) continue;
      const ok = [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2], [2.6, 0]].every(([a, b]) => g.gather.clearForFire(x + a, z + b, g.world.heightAt(x, z)) && Math.abs(g.world.heightAt(x + a, z + b) - g.world.heightAt(x, z)) < 0.15);
      if (ok) return [x, z];
    }
    return null;
  });
  say('spot', JSON.stringify(spot));
  const put = (page, dx, dz) => page.evaluate(([x, z]) => { const g = window.__game; g.player.pos.set(x, g.world.heightAt(x, z), z); }, [spot[0] + dx, spot[1] + dz]);
  await put(ann, 0, 0); await put(bea, 2.6, 0);
  await ann.waitForTimeout(1500);
  for (const h of srv.world.players.values()) Object.assign(h, { x: spot[0], z: spot[1] });
  await ann.waitForTimeout(2000);
  const watch = (page) => page.evaluate(() => {
    const g = window.__game;
    window.__log = { me: [], other: [] };
    const V = new g.player.pos.constructor(); const H = V.clone();
    const orig = g.positionCamera.bind(g);
    window.__look = null;
    g.positionCamera = (dt) => {
      orig(dt);
      for (const who of ['me', 'other']) {
        const b = who === 'me' ? g.player : g.mmo.hunterFigures()[0];
        if (!b) continue;
        const log = window.__log[who];
        const a = b.state === 'gather' ? b.gAnim : null;
        const name = a?.name || b.state;
        let e = log.at(-1);
        if (!e || e.name !== name || (a && a.u < e.u - 0.5)) { e = { name, fish: a?.fish || '', at: performance.now(), u: 0, spit: 0, food: 0, haul: 0, top: -9, seat: null, turn: 0, n: 0 }; log.push(e); }
        e.n += 1; e.held = b.heldKind; e.ms = Math.round(performance.now() - e.at); e.u = a?.u || 0; e.fish = a?.fish || e.fish;
        const s = b.spit;
        if (s?.root.visible && s.root.scale.y > 0.98) { e.spit += 1; e.seat = [s.seat.mid.x, s.seat.mid.y, s.seat.mid.z, s.root.rotation.y].map((v) => +v.toFixed(2)); }
        if (s?.food?.root.visible && a?.name === 'cook') { e.food += 1; e.turn = Math.max(e.turn, s.bar.rotation.x); }
        if (b.haul?.root.visible) e.haul += 1;
        if (a?.name === 'serve') { b.model.offhand.getWorldPosition(V); b.model.head.getWorldPosition(H); e.top = Math.max(e.top, V.y - H.y); }
      }
      if (window.__look) { const [x, y, z, dx, dy, dz] = window.__look; g.camera.position.set(x + dx, y + dy, z + dz); g.camera.lookAt(x, y + 1, z); g.camera.updateMatrixWorld(); }
    };
    const st = document.createElement('style'); g.renderer.domElement.dataset.main = '1'; st.textContent = '*{visibility:hidden!important} canvas[data-main]{visibility:visible!important}'; document.head.append(st);
  });
  await watch(ann); await watch(bea);
  const shoot = async (name) => { await Promise.all([[ann, 'ann'], [bea, 'bea']].map(async ([p, n]) => { await p.evaluate(() => new Promise((r) => { window.__draw = true; requestAnimationFrame(() => requestAnimationFrame(r)); })); await p.screenshot({ path: `${OUT}/two-${name}-${n}.png` }); await p.evaluate(() => { window.__draw = false; }); })); };
  // Ann lights a fire with logs from her bag, as any hunter does.
  const lit = await ann.evaluate(async (wood) => {
    const g = window.__game; const R = Math.random; Math.random = () => 0.02;
    g.journal.hasTool = () => true; g.progress.addGood(wood, 1);
    const lvl = g.progress.level.bind(g.progress); g.progress.level = (k) => (k === 'firemaking' ? 99 : lvl(k));
    const ok = g.gather.light(wood);
    for (let i = 0; i < 80 && !g.gather.fires.length; i++) await new Promise((r) => setTimeout(r, 100));
    Math.random = R;
    const f = g.gather.fires[0];
    return { ok, fire: f && [f.x, f.y, f.z], life: f?.life };
  }, process.env.WOOD || 'worldheart_logs');
  check('Ann lights a campfire', !!lit.fire, JSON.stringify(lit));
  await bea.waitForFunction(() => window.__game.gather.fires.length > 0, null, { timeout: 8000 });
  const [fx, fy, fz] = lit.fire;
  for (const p of [ann, bea]) await p.evaluate(([x, y, z]) => { window.__look = [x, y, z, 2.2, 2.1, 2.2]; }, [fx, fy, fz]);
  // The first drawing compiles every shader: have it done before the clock matters.
  await shoot('warm');
  say('drawn');
  const start = (page, id, n, luck) => page.evaluate(([id, n, luck]) => {
    const g = window.__game; g.progress.addGood(id, n);
    // One dice decides cooked or burnt; the rest of the game keeps its own.
    const fin = g.gather.finishCook.bind(g.gather); g.gather.finishCook = (...a) => { const R = Math.random; Math.random = () => luck; try { return fin(...a); } finally { Math.random = R; } };
    return { ok: g.gather.cook(id, n), raw: g.progress.good(id), cooked: g.progress.good(`cooked_${id}`), burnt: g.progress.good(`burnt_${id}`) };
  }, [id, n, luck]);
  const uOf = (page) => page.evaluate(() => { const p = window.__game.player; return [p.gAnim?.name, p.gAnim?.u || 0]; });
  const until = async (page, name, u, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { const [n, at] = await uOf(page); if (n === name && at >= u) return true; await page.waitForTimeout(30); } return false; };
  say('cook', JSON.stringify(await start(ann, 'trout', 2, 0.99)));
  await until(ann, 'cook', 0.5); await shoot('turning');
  await until(ann, 'serve', 0.36); await shoot('held');
  await ann.waitForFunction(() => !window.__game.gather.session, null, { timeout: 40000 });
  await ann.waitForTimeout(1200);
  const A = await ann.evaluate(() => ({ log: window.__log.me, raw: window.__game.progress.good('trout'), cooked: window.__game.progress.good('cooked_trout'), spit: !!window.__game.player.spit, haul: !!window.__game.player.haul }));
  const B = await bea.evaluate(() => ({ log: window.__log.other, spit: !!window.__game.mmo.hunterFigures()[0]?.spit }));
  const seq = (log) => log.filter((e) => e.name === 'cook' || e.name === 'serve');
  for (const [n, l] of [['ann', A.log], ['bea', B.log]]) for (const e of seq(l)) say(n, JSON.stringify(e));
  const names = (l) => seq(l).map((e) => `${e.name}:${e.fish}`).join(' ');
  check('both trout were cooked and are in the bag', A.raw === 0 && A.cooked === 2, `${A.raw} raw, ${A.cooked} cooked`);
  check('on the cook\'s screen: turned, served, turned, served', names(A.log) === 'cook:trout serve:cooked_trout cook:trout serve:cooked_trout', names(A.log));
  check('the watcher saw the very same', names(B.log) === names(A.log), names(B.log));
  for (const [n, l] of [['cook', A.log], ['watcher', B.log]]) {
    const cooks = seq(l).filter((e) => e.name === 'cook'); const serves = seq(l).filter((e) => e.name === 'serve');
    check(`${n}: the fish turned on the spit`, cooks.every((e) => e.food > 5 && e.turn > 9), cooks.map((e) => `${e.food} frames, ${(e.turn / 6.283).toFixed(1)} turns`).join('; '));
    check(`${n}: it was held up over the head and put away`, serves.every((e) => e.haul > 5 && e.top > 0.3 && e.u > 0.85), serves.map((e) => `${e.top.toFixed(2)} over the head`).join('; '));
  }
  const sa = seq(A.log)[0].seat; const sb = seq(B.log)[0].seat;
  check('the spit stands in the same place on both screens', sa && sb && sa.every((v, i) => Math.abs(v - sb[i]) < 0.06), `${sa} | ${sb}`);
  check('it is taken down afterwards', !A.spit && !A.haul && !B.spit);
  // Both on one fire, Bea's burning.
  await ann.evaluate(() => { window.__log.me = []; window.__log.other = []; }); await bea.evaluate(() => { window.__log.me = []; window.__log.other = []; });
  await start(ann, 'lobster', 3, 0.99); await until(ann, 'cook', 0.2);
  await ann.waitForTimeout(400);
  say('bea cooks', JSON.stringify(await start(bea, 'salmon', 2, 0.001)));
  await until(bea, 'cook', 0.45); await shoot('together');
  await until(bea, 'serve', 0.36); await shoot('burnt');
  const near = await bea.evaluate(() => { const g = window.__game; const a = g.player; const b = g.mmo.hunterFigures()[0]; const f = (s) => [s.seat.mid.x, s.seat.mid.z, s.root.rotation.y]; return { mine: a.spit && f(a.spit), theirs: b.spit && f(b.spit), gap: Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) }; });
  check('two cooks stand across the fire from each other', near.gap > 1.4 && near.gap < 2.4, `${near.gap.toFixed(2)} apart ${JSON.stringify(near)}`);
  const seen = await ann.evaluate(() => window.__log.other.filter((e) => e.fish).map((e) => `${e.name}:${e.fish}`));
  check('Ann saw Bea\'s salmon burn', seen.includes('cook:salmon') && seen.includes('serve:burnt_salmon'), seen.join(' '));
  // Walking off in the middle: nothing left behind, nothing lost.
  await until(ann, 'cook', 0.4);
  const mid = await ann.evaluate(() => { const g = window.__game; return { raw: g.progress.good('lobster'), done: g.progress.good('cooked_lobster'), x: g.player.pos.x, z: g.player.pos.z }; });
  await ann.keyboard.down('KeyS'); await ann.waitForTimeout(1200); await ann.keyboard.up('KeyS'); await ann.waitForTimeout(700);
  const gone = await ann.evaluate(() => { const g = window.__game; return { raw: g.progress.good('lobster'), done: g.progress.good('cooked_lobster'), session: !!g.gather.session, spit: !!g.player.spit, haul: !!g.player.haul, x: g.player.pos.x, z: g.player.pos.z, held: g.player.heldKind }; });
  check('walking off stops it, keeps the fish, and clears the rotisserie', !gone.session && !gone.spit && !gone.haul && gone.raw === mid.raw && gone.done === mid.done && Math.hypot(gone.x - mid.x, gone.z - mid.z) > 0.3, JSON.stringify(gone));
  check('and from the other screen too', await bea.evaluate(() => !window.__game.mmo.hunterFigures()[0]?.spit));
  const states = await ann.evaluate(async () => { const g = window.__game; const seen = new Set(); const t = setInterval(() => seen.add(g.player.state), 10); g.player.tryRoll(new g.player.pos.constructor(0, 0, 1)); await new Promise((r) => setTimeout(r, 1200)); g.player.tryAttack(g.items[0]); await new Promise((r) => setTimeout(r, 900)); clearInterval(t); return [...seen]; });
  check('evade and attack still work', states.includes('roll') && states.includes('attack'), states.join(','));
} catch (e) { failed += 1; console.log('ERROR', e.message); }
await browser.close(); await vite.close(); await srv.close?.();
say(failed ? `${failed} FAILED` : 'ALL PASS'); process.exit(failed ? 1 : 0);
