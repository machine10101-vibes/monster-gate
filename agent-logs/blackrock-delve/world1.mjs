// Two hunters on a local World 1 walk off the King's Road into the bay of the Sundered Door (below Durnhal Hold) and
// through the gate into the Blackrock Delve. The check is that both screens show the same thing: the same dark dwarfs
// in the same places, the same blows and bolts, the same King doing the same attack at the same time, the same iron
// gates down and lifted, and that the walk to the door, the walk in and the walk out are accepted by the server. The
// hunters fight their way in hall by hall, as players must.
// Run: node agent-logs/blackrock-delve/world1.mjs   (OUT=dir for screenshots and the json; ROOT=tree to serve)
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/blackrock-delve`;
const PORT = Number(process.env.PORT || 4386);
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const { createMonsters } = await import(`${ROOT}/server/content.js`);
const { BLACK_DELVE: V, inBlackDelve, delveCrew, delveGuardId, DELVE_GATES, BLACK_ROCK_RING: RING } = await import(`${ROOT}/src/data/blackRock.js`);
const { casDenCell } = await import(`${ROOT}/src/data/casindoraDens.js`);
const { coveWardDepth } = await import(`${ROOT}/src/data/pirateCove.js`);
const SPAWN = { x: V.ox + V.spawn.x, z: V.oz + V.spawn.z };
const floorAt = (x, z) => casDenCell(x, z)?.floor ?? 2;
const RING_Y = floorAt(RING.x, RING.z);

// Only the delve's own monsters: the check is about them, and a short list keeps the software-rendered pages quick.
const monsters = createMonsters().filter((m) => inBlackDelve(m.homeX ?? m.x, m.homeZ ?? m.z));
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const srv = await startWorld({ monsters, tickMs: 50, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { serverMonsters: monsters.length, steps: [], problems: [] };
const problem = (text) => { report.problems.push(text); console.log('PROBLEM', text); };
const step = (name, data) => { report.steps.push({ name, ...data }); console.log(name, JSON.stringify(data)); };

async function openHunter(token, name) {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 225 } });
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
  await page.evaluate(async (name) => {
    const g = window.__game;
    (await import('/src/systems/saveio.js')).freezeSaves(false);
    g.progress.sessionOnly = false;
    if (!g.roster.chars.length) g.roster.create({ name, look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; c.name = name; g.charSelect.selectedId = c.id; g.enterWorld(c);
  }, name);
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
  await page.evaluate((token) => localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token })), token);
  await page.evaluate(async () => { const g = window.__game; history.replaceState({}, '', `${location.pathname}${location.search}&mmo=1`); g.hud.closePanel?.(); await g.ensureOnlineClient(); });
  await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held, null, { timeout: 120000 });
  // Count what the server refuses, and let a test camera be set.
  await page.evaluate(() => {
    const g = window.__game;
    window.__errs = [];
    const ws = g.mmo.ws;
    // Every frame the server sends: errors are kept, and so is each state it reports for the watched monster.
    const find = (o, id, d) => {
      if (!o || typeof o !== 'object' || d > 4) return null;
      if (o.id === id && typeof o.state === 'string') return o.state;
      for (const v of Array.isArray(o) ? o : Object.values(o)) { const r = find(v, id, d + 1); if (r) return r; }
      return null;
    };
    ws.addEventListener('message', (e) => {
      try {
        const m = JSON.parse(e.data);
        if (m.type === 'error') window.__errs.push(`${m.code || 'error'}: ${m.message || ''}`);
        const T = window.__told;
        if (T) { const st = find(m, T.id, 0); if (st && T.run[T.run.length - 1] !== st) T.run.push(st); }
      } catch { /* not a JSON frame */ }
    });
    // Who moves this hunter between the cave and the open world, and from where in the code.
    window.__realm = [];
    let realm = g.world.realm;
    Object.defineProperty(g.world, 'realm', { configurable: true, get: () => realm, set: (v) => { if (v !== realm) window.__realm.push({ to: v, hp: g.player?.hp, at: [Math.round(g.player?.pos.x), Math.round(g.player?.pos.z)], stack: new Error().stack.split('\n').slice(2, 7).map((l) => l.trim().replace(/http:\/\/[^/]+/, '')).join(' < ') }); realm = v; } });
    const orig = g.renderer.render.bind(g.renderer);
    g.renderer.render = (scene, cam) => {
      const c = window.__cam;
      if (c && cam === g.camera) { cam.position.set(...c.at); cam.lookAt(...c.to); cam.updateMatrixWorld(true); }
      return orig(scene, cam);
    };
  });
  return { ctx, page, logs, name };
}

const session = (name) => [...srv.world.players.values()].find((p) => p.name === name);
// Nobody dies: the check is about what is drawn, not about who wins. A new hunter has 20 health and this crew is
// level 72 and up, so every blow still lands (and is counted) but is weighed as a level 1 monster's lightest.
const hits = {};
const hurt = srv.world.hurtByMonster.bind(srv.world);
srv.world.hurtByMonster = (monster, target, damage, t, from) => {
  const k = `${target.name}<-${monster.type}`;
  hits[k] = (hits[k] || 0) + 1;
  return hurt({ ...monster, level: 1 }, target, 1, t, from);
};
setInterval(() => { for (const p of srv.world.players.values()) if (p.hp > 0) p.hp = p.maxHp || p.hp; }, 100).unref?.();

/** Put a hunter somewhere on both sides: on their own screen and in the server's session, so the next move is a step, not a jump. */
async function place(h, x, z) {
  const ses = session(h.name);
  const y = await h.page.evaluate(({ x, z }) => {
    const g = window.__game; const p = g.player;
    p.pos.x = x; p.pos.z = z; p.pos.y = g.world.heightAt(x, z); p.vel?.set?.(0, 0, 0);
    return p.pos.y;
  }, { x, z });
  if (ses) { ses.x = x; ses.z = z; ses.y = y; }
  await h.page.evaluate(() => window.__game.mmo.view?.emitMove?.());
}

/** What this screen shows of the delve's monsters. */
const seen = (h) => h.page.evaluate(() => {
  const g = window.__game; const den = g.world.blackrockDelve;
  return g.monsters.filter((m) => m && m.serverId && den.contains(m.x, m.z)).map((m) => ({ id: m.serverId, type: m.type, x: +m.x.toFixed(1), y: +m.y.toFixed(1), z: +m.z.toFixed(1), state: m.state, dead: !!m.dead, hp: Math.round(m.hp) }))
    .sort((a, b) => a.id.localeCompare(b.id));
});

/** Sample one monster's state on a screen every frame for a while, and return the run of states it went through. */
const startWatch = (h, id) => h.page.evaluate((id) => {
  const g = window.__game;
  const W = window.__watch = { id, run: [], on: true, tele: 0 };
  const tick = () => {
    if (!W.on) return;
    const m = g.monsters.find((x) => x && x.serverId === id);
    if (m) {
      const s = m.state;
      if (W.run[W.run.length - 1]?.s !== s) W.run.push({ s, x: +m.x.toFixed(1), z: +m.z.toFixed(1) });
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}, id);
const stopWatch = (h) => h.page.evaluate(() => { const W = window.__watch; W.on = false; return W.run; });

const shot = async (h, file, cam) => {
  await h.page.evaluate((cam) => { window.__cam = cam; }, cam);
  await h.page.setViewportSize({ width: 1280, height: 720 });
  await sleep(3500);
  await h.page.screenshot({ path: `${OUT}/${file}`, type: 'jpeg', quality: 80 });
  await h.page.setViewportSize({ width: 400, height: 225 });
  await h.page.evaluate(() => { window.__cam = null; });
};

const [ann, bea] = await Promise.all([openHunter('ann', 'Anndelve'), openHunter('bea', 'Beadelve')]);
const both = [ann, bea];

// 1. Off the King's Road and into the bay. Ann walks it from the road, a couple of strides at a time, as a run does;
// the server must take every step, and on her own screen it is all ground she can stand on, level with the gate.
const land = V.outer.landing;
const GY = V.outer.y;
await place(ann, land.x + 15, land.z);
await place(bea, land.x + 16, land.z + 2.5);
// Casindora's ground is streamed in: the walk starts once the tile under the bay has arrived on both screens.
await Promise.all(both.map((h) => h.page.waitForFunction(({ x, z, y }) => Math.abs(window.__game.world.heightAt(x, z) - y) < 0.6, { x: land.x, z: land.z, y: GY }, { timeout: 60000 })));
await place(ann, land.x + 15, land.z);
await place(bea, land.x + 16, land.z + 2.5);
await sleep(2000);
{
  const walk = [];
  for (let x = land.x + 15; x > land.x + 0.5; x -= 2) {
    await ann.page.evaluate(({ x, z }) => { const g = window.__game; const p = g.player; p.pos.x = x; p.pos.z = z; p.pos.y = g.world.heightAt(x, z); g.mmo.view?.emitMove?.(); }, { x, z: land.z });
    await sleep(450);
    const here = await ann.page.evaluate(() => { const g = window.__game; const p = g.player; return { x: +p.pos.x.toFixed(1), y: +p.pos.y.toFixed(1), water: g.world.isWater(p.pos.x, p.pos.z), ok: g.world.playable(p.pos.x, p.pos.z), free: g.world.walkable ? g.world.walkable(p.pos.x, p.pos.z) : true }; });
    const ses = session('Anndelve');
    walk.push({ ...here, server: +ses.x.toFixed(1) });
  }
  const errs = await ann.page.evaluate(() => window.__errs.splice(0));
  const foot = walk[walk.length - 1];
  step('road-to-door', { steps: walk.length, road: walk[0], door: foot, heights: [Math.min(...walk.map((w) => w.y)), Math.max(...walk.map((w) => w.y))], errs });
  if (errs.length) problem(`the server refused a step on the way to the door: ${errs.join(', ')}`);
  if (walk.some((w) => w.water || !w.ok)) problem('a step from the road to the door was water, or not ground, on the hunter\'s own screen');
  if (walk.some((w) => Math.abs(w.x - w.server) > 2.5)) problem('the server did not follow the hunter into the bay');
  if (walk.some((w) => Math.abs(w.y - GY) > 1.6)) problem(`the way from the road to the door is not level: ${walk.map((w) => w.y).join(' ')}`);
  // Bea, on the road, sees Ann at the door: the same place on her screen.
  const seenByBea = await bea.page.evaluate(() => { const g = window.__game; const r = [...(g.remotes?.values?.() || g.worldView?.remotes?.values?.() || [])].find((x) => /Anndelve/.test(x.name || x.state?.name || '')); return r ? { x: +(r.x ?? r.pos?.x).toFixed(1), y: +(r.y ?? r.pos?.y ?? NaN).toFixed(1) } : null; });
  step('seen-from-the-road', { bea: seenByBea });
}
await place(ann, land.x, land.z);
await place(bea, land.x + 1.5, land.z + 1.5);
await sleep(2500);
step('at-gate', { ann: { x: session('Anndelve').x, y: session('Anndelve').y, z: session('Anndelve').z, zone: session('Anndelve').zone }, bea: { x: session('Beadelve').x, z: session('Beadelve').z } });
await shot(ann, 'w1-door-ann.jpg', { at: [land.x + 12, GY + 6, land.z + 4.5], to: [V.outer.gate.x, GY + 4.4, V.outer.gate.z] });
await shot(bea, 'w1-door-bea.jpg', { at: [land.x + 12, GY + 6, land.z + 4.5], to: [V.outer.gate.x, GY + 4.4, V.outer.gate.z] });
await shot(bea, 'w1-road-bea.jpg', { at: [land.x + 30, GY + 13, land.z + 15], to: [V.outer.gate.x, GY + 4, V.outer.gate.z] });

// 2. Walk in. The real entry: the client enters the den and reports the new place; the server takes the jump because
// the arrival spot is a den landing.
for (const h of both) {
  await h.page.evaluate(async () => { const g = window.__game; const { enterCave } = await import('/src/world/cave.js'); enterCave(g, g.world.blackrockDelve); g.mmo.view?.emitMove?.(); });
}
await sleep(4000);
for (const h of both) {
  const ses = session(h.name);
  const errs = await h.page.evaluate(() => window.__errs.splice(0));
  const here = await h.page.evaluate(() => ({ realm: window.__game.world.realm, x: window.__game.player.pos.x, z: window.__game.player.pos.z }));
  const ok = here.realm === 'cave' && Math.hypot(ses.x - SPAWN.x, ses.z - SPAWN.z) < 4 && !errs.length;
  step(`entered-${h.name}`, { client: here, server: { x: +ses.x.toFixed(1), z: +ses.z.toFixed(1), zone: ses.zone }, errs });
  if (!ok) problem(`${h.name} did not arrive in the delve on both sides`);
}

// 3. Both screens list the same guard in the same places.
await sleep(2000);
const [sa, sb] = await Promise.all(both.map(seen));
const count = (list) => list.reduce((n, m) => ({ ...n, [m.type]: (n[m.type] || 0) + 1 }), {});
// World 1 sends a hunter the monsters within its area of interest (96 m), so from the arrival point the far end of
// the delve is not on screen yet. What must hold: both screens show exactly what the server sends each of them.
const sent = both.map((h) => srv.world.nearbyMonsters(session(h.name)).length);
step('crew', { ann: count(sa), bea: count(sb), serverSendsEach: sent, inTheDelve: count(monsters) });
if (sa.length !== sent[0] || sb.length !== sent[1]) problem(`screens show ${sa.length} and ${sb.length} monsters, the server sends ${sent.join(' and ')}`);
let apart = 0;
for (const a of sa) {
  const b = sb.find((m) => m.id === a.id);
  if (!b) { problem(`${a.id} is on Ann's screen only`); continue; }
  apart = Math.max(apart, Math.hypot(a.x - b.x, a.z - b.z), Math.abs(a.y - b.y));
}
step('crew-apart', { maxMetres: +apart.toFixed(2) });
if (apart > 1.5) problem(`a monster stands ${apart.toFixed(1)} m apart on the two screens`);

// What each screen says of the wards, and what the server knows of their crews.
const wardsOn = (h) => h.page.evaluate(() => window.__game.world.blackrockDelve.wards.map((w) => ({ crew: w.crew, shut: w.shut, left: w.left, drawn: +w.t.toFixed(2) })));
const live = (id) => srv.world.monsters.find((m) => m.id === id);
const standing = (crew) => delveCrew(crew).filter((i) => !live(delveGuardId(i)).dead).length;
const ward = (crew) => DELVE_GATES.find((w) => w.crew === crew);
const beside = (w, depth, side = 0) => [w.x + w.nx * depth - w.nz * side, w.z + w.nz * depth + w.nx * side];
/** Both screens must say of ward `crew` what the server's crew says. */
async function wardsAgree(label, crew) {
  const [a, b] = await Promise.all(both.map(wardsOn));
  const wa = a.find((w) => w.crew === crew);
  const wb = b.find((w) => w.crew === crew);
  const left = standing(crew);
  step(label, { ward: ward(crew).name, server: { standing: left }, ann: wa, bea: wb });
  if (wa.left !== left || wb.left !== left || wa.shut !== left > 0 || wb.shut !== left > 0) problem(`${label}: the screens say ${wa.left} and ${wb.left} of the crew stand, the server says ${left}`);
}
/** A hunter tries to step through a ward: set down in front of it, then moved to the far side as a run would. */
async function tryThrough(h, crew) {
  const w = ward(crew);
  await place(h, ...beside(w, -2));
  await sleep(800);
  await h.page.evaluate(([x, z]) => { const p = window.__game.player; p.pos.x = x; p.pos.z = z; }, beside(w, 2));
  await sleep(1200);
  const at = await h.page.evaluate(() => ({ x: window.__game.player.pos.x, z: window.__game.player.pos.z }));
  const ses = session(h.name);
  return { screen: +coveWardDepth(w, at.x, at.z).toFixed(2), server: +coveWardDepth(w, ses.x, ses.z).toFixed(2) };
}
/** Ann cuts down a whole crew through World 1's own attack path: each is left on its last point of health first. */
async function clearCrew(crew) {
  const fallen = [];
  for (const i of delveCrew(crew)) {
    const m = live(delveGuardId(i));
    if (m.dead) continue;
    await place(ann, m.x + 1, m.z + 1);
    for (let n = 0; n < 12 && !m.dead; n++) {
      m.hp = 1;
      const ses = session(ann.name);
      ses.x = m.x + 1; ses.z = m.z + 1;
      await ann.page.evaluate((id) => window.__game.mmo.attackMonster(id, 0), m.id);
      await sleep(500);
    }
    if (m.dead) fallen.push(m.id);
    else problem(`${m.id} would not fall`);
  }
  return fallen;
}

// QUICK=1 skips the walk through the halls (stages 4 to 9): the garrisons are cut down through the same attack path and the check goes straight to the King.
if (process.env.QUICK) { for (const c of [1, 2, 3]) await clearCrew(c); await sleep(2500); } else {
// 4. The iron gates. All three are down on both screens; a hunter who runs at the first is held in front of it.
await wardsAgree('wards-on-arrival', 1);
{
  const [a, b] = await Promise.all(both.map(wardsOn));
  step('wards-all', { ann: a.map((w) => `${w.crew}:${w.shut ? 'shut' : 'open'}`), bea: b.map((w) => `${w.crew}:${w.shut ? 'shut' : 'open'}`) });
  if ([...a, ...b].some((w) => !w.shut)) problem('a ward was open before any crew had fallen');
}
const heldAnn = await tryThrough(ann, 1);
step('ward-holds', heldAnn);
if (heldAnn.screen >= 0 || heldAnn.server >= 0) problem('Ann went through a standing ward');
{
  const w = ward(1);
  await place(bea, ...beside(w, -6, 1.5));
  await shot(bea, 'w1-ward-shut-bea.jpg', { at: [w.x - w.nx * 10 - w.nz * 2.5, floorAt(w.x, w.z) + 6, w.z - w.nz * 10 + w.nx * 2.5], to: [w.x, floorAt(w.x, w.z) + 3, w.z] });
}

// 5. Ann walks up to the first Ironbreaker; Bea stands back and watches. Both screens must show the strokes.
const guard = monsters.find((m) => m.type === 'darkdwarfaxe');
await place(ann, guard.x + 1.2, guard.z + 2.2);
await place(bea, guard.x + 6, guard.z + 9);
await Promise.all(both.map((h) => startWatch(h, guard.id)));
await sleep(14000);
const [ga, gb] = await Promise.all(both.map(stopWatch));
const names = (run) => [...new Set(run.map((r) => r.s))];
step('axe-strokes', { id: guard.id, ann: names(ga), bea: names(gb) });
for (const [who, run] of [['Ann', ga], ['Bea', gb]]) {
  if (!names(run).some((s) => /^wind/.test(s)) || !names(run).some((s) => /^strike/.test(s))) problem(`${who}'s screen never showed the Ironbreaker wind up and strike`);
}
await shot(bea, 'w1-axe-bea.jpg', { at: [live(guard.id).x + 4, floorAt(guard.x, guard.z) + 3.6, live(guard.id).z + 6.5], to: [live(guard.id).x, floorAt(guard.x, guard.z) + 1, live(guard.id).z] });

// 6. An arbalest of the Outer Watch. Ann stands seven strides off, down the gallery; it must shoot, not close, and
// both screens must show the aim and the bolt.
const hexer = monsters.find((m) => m.type === 'darkdwarfbolt');
{
  await place(ann, hexer.x, hexer.z + 7);
  await place(bea, hexer.x + 6, hexer.z + 4);
  const before = hits['Anndelve<-darkdwarfbolt'] || 0;
  await Promise.all(both.map((h) => h.page.evaluate(() => {
    // Count the bolts of shadow this screen draws.
    const g = window.__game; window.__balls = 0;
    if (!g.__ballsCounted) { const spawn = g.spawnProjectile.bind(g); g.spawnProjectile = (o, ...r) => { if (o?.kind === 'ironbolt') window.__balls += 1; return spawn(o, ...r); }; g.__ballsCounted = true; }
  })));
  await Promise.all(both.map((h) => startWatch(h, hexer.id)));
  await sleep(14000);
  const [pa, pb] = await Promise.all(both.map(stopWatch));
  const balls = await Promise.all(both.map((h) => h.page.evaluate(() => window.__balls)));
  const gs = live(hexer.id);
  step('arbalest-bolts', { id: hexer.id, ann: names(pa), bea: names(pb), boltsDrawn: balls, landedOnAnn: (hits['Anndelve<-darkdwarfbolt'] || 0) - before, gap: +Math.hypot(gs.x - session('Anndelve').x, gs.z - session('Anndelve').z).toFixed(1) });
  for (const [who, run] of [['Ann', pa], ['Bea', pb]]) {
    if (!names(run).includes('windP') || !names(run).includes('strikeP')) problem(`${who}'s screen never showed the arbalest aim and shoot`);
  }
  if (balls.some((n) => n < 1)) problem(`a screen drew no iron bolt (${balls.join(' and ')})`);
  if ((hits['Anndelve<-darkdwarfbolt'] || 0) === before) problem('no bolt from the arbalest landed on a hunter standing in its line');
  await shot(bea, 'w1-arbalest-bea.jpg', { at: [hexer.x + 6, floorAt(hexer.x, hexer.z) + 3.6, hexer.z + 5], to: [hexer.x, floorAt(hexer.x, hexer.z) + 1, hexer.z + 3] });
}

// 7. The Outer Watch is cleared. Its gate lifts on both screens, and both hunters walk on.
{
  const w = ward(1);
  // One left standing: the ward still holds.
  const crew = delveCrew(1).map(delveGuardId);
  for (const id of crew.slice(0, -1)) {
    const m = live(id);
    await place(ann, m.x + 1, m.z + 1);
    for (let n = 0; n < 12 && !m.dead; n++) { m.hp = 1; const ses = session(ann.name); ses.x = m.x + 1; ses.z = m.z + 1; await ann.page.evaluate((mid) => window.__game.mmo.attackMonster(mid, 0), id); await sleep(500); }
    if (!m.dead) problem(`${id} would not fall`);
  }
  await sleep(1200);
  await wardsAgree('ward-one-left', 1);
  await clearCrew(1);
  await sleep(2500);
  await wardsAgree('ward-fallen', 1);
  await place(bea, ...beside(w, -6, 1.5));
  await shot(bea, 'w1-ward-open-bea.jpg', { at: [w.x - w.nx * 10 - w.nz * 2.5, floorAt(w.x, w.z) + 6, w.z - w.nz * 10 + w.nx * 2.5], to: [w.x, floorAt(w.x, w.z) + 3, w.z] });
  const through = [await tryThrough(ann, 1), await tryThrough(bea, 1)];
  step('ward-passed', { ann: through[0], bea: through[1] });
  if (through.some((t) => t.screen < 1 || t.server < 1)) problem('a hunter was held at a fallen ward');
}

// 8. The Slag Halls: their gate lifts only with their own garrison.
for (const crew of [2]) {
  await wardsAgree(`ward-${crew}-before`, crew);
  const held = await tryThrough(bea, crew);
  if (held.screen >= 0) problem(`Bea went through the standing veil of crew ${crew}`);
  await clearCrew(crew);
  await sleep(2500);
  await wardsAgree(`ward-${crew}-fallen`, crew);
  const through = [await tryThrough(ann, crew), await tryThrough(bea, crew)];
  step(`ward-${crew}-passed`, { heldBefore: held, ann: through[0], bea: through[1] });
  if (through.some((t) => t.screen < 1 || t.server < 1)) problem(`a hunter was held at the fallen veil of crew ${crew}`);
}

// 9. The Underforge: Gorrim, the Slagmaster. Both screens show the captain strike; then the hall falls and the
// last veil with it.
{
  const mate = monsters.find((m) => m.type === 'slagmaster');
  await wardsAgree('last-veil-before', 3);
  const held = await tryThrough(bea, 3);
  if (held.screen >= 0) problem('Bea went past the Slagmaster\'s gate');
  await place(ann, mate.x + 1.2, mate.z + 2.6);
  await place(bea, mate.x + 6, mate.z + 8);
  await Promise.all(both.map((h) => startWatch(h, mate.id)));
  await sleep(14000);
  const [ma, mb] = await Promise.all(both.map(stopWatch));
  step('slagmaster-strokes', { id: mate.id, ann: names(ma), bea: names(mb), heldBefore: held });
  for (const [who, run] of [['Ann', ma], ['Bea', mb]]) {
    if (!names(run).some((s) => /^wind/.test(s)) || !names(run).some((s) => /^strike/.test(s))) problem(`${who}'s screen never showed the Slagmaster wind up and strike`);
  }
  await shot(bea, 'w1-slagmaster-bea.jpg', { at: [live(mate.id).x + 4.5, floorAt(mate.x, mate.z) + 4, live(mate.id).z + 7], to: [live(mate.id).x, floorAt(mate.x, mate.z) + 1.3, live(mate.id).z] });
  await clearCrew(3);
  await sleep(2500);
  await wardsAgree('last-veil-fallen', 3);
  const through = [await tryThrough(ann, 3), await tryThrough(bea, 3)];
  step('last-veil-passed', { ann: through[0], bea: through[1] });
  if (through.some((t) => t.screen < 1 || t.server < 1)) problem('a hunter was held at the fallen last veil');
}

}

// 11. Into the throne hall. The King fights Ann; Bea stands by. The server's own run of states is the truth;
// each screen must be told exactly that run, and must play it.
const king = monsters.find((m) => m.type === 'blackrockking');
const livePrince = () => srv.world.monsters.find((m) => m.id === king.id);
await place(ann, RING.x + 0.5, RING.z + 5);
await place(bea, RING.x + 7, RING.z + 9);
await sleep(3000);
await Promise.all(both.map((h) => h.page.evaluate((id) => { window.__told = { id, run: [] }; }, king.id)));
await Promise.all(both.map((h) => startWatch(h, king.id)));
const truth = [];
const poll = setInterval(() => { const st = livePrince()?.state || 'idle'; if (truth[truth.length - 1] !== st) truth.push(st); }, 10);
await sleep(40000);
clearInterval(poll);
await sleep(500);
const told = await Promise.all(both.map((h) => h.page.evaluate(() => window.__told.run)));
const [ka, kb] = await Promise.all(both.map(stopWatch));
const realms = await Promise.all(both.map((h) => h.page.evaluate(() => window.__game.world.realm)));
for (const h of both) console.log('realm changes', h.name, JSON.stringify(await h.page.evaluate(() => window.__realm.map((r) => `${r.to}@${r.at} hp ${r.hp} ${r.stack.split(' < ')[1] || ''}`))));
if (realms.some((r) => r !== 'cave')) problem(`a hunter was thrown out of the delve during the fight (${realms.join(', ')})`);
const winds = (run) => run.filter((st) => /wind$/.test(st));
/** The longest stretch of `part` found in order inside `whole`: how much of the truth a screen was told. */
const inOrder = (part, whole) => { let i = 0; for (const st of whole) if (part[i] === st) i += 1; return i; };
step('king-server', { attacks: winds(truth) });
step('king-told', { ann: winds(told[0]), bea: winds(told[1]) });
step('king-played', { ann: winds(ka.map((r) => r.s)), bea: winds(kb.map((r) => r.s)) });
if (winds(truth).length < 4) problem('the King barely attacked a hunter in his hall');
// A screen joins the stream a moment before or after the server's log starts, so the ends may differ by one.
for (const [who, run] of [['Ann', told[0]], ['Bea', told[1]]]) {
  const got = inOrder(winds(run), winds(truth));
  if (got < winds(run).length || winds(run).length < winds(truth).length - 2) problem(`${who} was told ${winds(run).length} wind-ups, ${got} of them in the server's order, of ${winds(truth).length}`);
}
if (winds(told[0]).join() !== winds(told[1]).join()) {
  const a = winds(told[0]); const b = winds(told[1]);
  if (Math.abs(a.length - b.length) > 1 || inOrder(a.slice(1, -1), b) < a.length - 2) problem('the two screens were told different attacks');
}
// What is drawn: a software-rendered page can skip a short state between frames, so every state played must be one
// the screen was told, in order, and most wind-ups must show.
for (const [who, run, heard] of [['Ann', ka, told[0]], ['Bea', kb, told[1]]]) {
  // The first sample is whatever he was already doing when the watch began, before the log of frames started.
  const played = winds(run.slice(1).map((r) => r.s));
  if (inOrder(played, winds(heard)) < played.length) problem(`${who}'s screen played a wind-up it was not told`);
  if (played.length < winds(heard).length * 0.6) problem(`${who}'s screen played ${played.length} of ${winds(heard).length} wind-ups`);
}
const kingAt = await Promise.all(both.map((h) => h.page.evaluate((id) => { const m = window.__game.monsters.find((x) => x && x.serverId === id); return m ? { x: +m.x.toFixed(1), y: +m.y.toFixed(1), z: +m.z.toFixed(1) } : null; }, king.id)));
step('king-place', { ann: kingAt[0], bea: kingAt[1], server: { x: +livePrince().x.toFixed(1), y: livePrince().y, z: +livePrince().z.toFixed(1) }, floorY: RING_Y });
for (const k of kingAt) if (!k || Math.abs(k.y - floorAt(k.x, k.z)) > 0.4 || Math.hypot(k.x - RING.x, k.z - RING.z) > RING.r + 0.5) problem('the King is off his floor or out of his ring on a screen');

// 11b. The mountain wakes. The King is brought under half his health and Ann stands off down the hall, so he has
// to reach her: the charge, the thrown block, the quake and the three fissures. The same rule: each screen is told
// the server's run of attacks, and plays it.
{
  livePrince().hp = Math.round(livePrince().maxHp * 0.4);
  await Promise.all(both.map((h) => h.page.evaluate((id) => { window.__told = { id, run: [] }; }, king.id)));
  await Promise.all(both.map((h) => startWatch(h, king.id)));
  const far = [];
  const pollFar = setInterval(() => { const st = livePrince()?.state || 'idle'; if (far[far.length - 1] !== st) far.push(st); }, 10);
  const pics = {};
  const standOff = async (i) => {
    const k = livePrince();
    // Twelve strides off, across the ring from wherever he stands (so there is always room), inside the hall's walls.
    let ux = RING.x - k.x; let uz = RING.z - k.z; const ul = Math.hypot(ux, uz);
    if (ul < 2) { ux = 0; uz = 1; } else { ux /= ul; uz /= ul; }
    const reach = i % 3 === 2 ? 7 : 12.5;
    let ax = k.x + ux * reach; let az = Math.max(V.oz + 44, k.z + uz * reach);
    const hx = V.ox + 75; const hz = V.oz + 50; const hd = Math.hypot(ax - hx, az - hz);
    if (hd > 21) { ax = hx + ((ax - hx) / hd) * 21; az = hz + ((az - hz) / hd) * 21; }
    await place(ann, ax, az);
  };
  for (let i = 0; i < 26; i++) {
    for (let n = 0; n < 20; n++) {
      // She keeps her distance as an archer would, stepping away again as he closes.
      if (n % 3 === 0) await standOff(i);
      await sleep(100);
      const st = livePrince().state || '';
      if (/wind$/.test(st)) pics[st] = true;
    }
  }
  clearInterval(pollFar);
  await sleep(500);
  const toldFar = await Promise.all(both.map((h) => h.page.evaluate(() => window.__told.run)));
  const [fa, fb] = await Promise.all(both.map(stopWatch));
  const kinds = [...new Set(winds(far))];
  step('king-far-server', { attacks: winds(far), kinds });
  step('king-far-told', { ann: winds(toldFar[0]), bea: winds(toldFar[1]) });
  step('king-far-played', { ann: winds(fa.map((r) => r.s)), bea: winds(fb.map((r) => r.s)) });
  for (const want of ['fissureswind', 'boulderwind', 'rushwind']) if (!kinds.includes(want)) problem(`the King never used ${want.slice(0, -4)} on a hunter standing off, under half health`);
  for (const [who, run] of [['Ann', toldFar[0]], ['Bea', toldFar[1]]]) {
    const got = inOrder(winds(run), winds(far));
    if (got < winds(run).length || winds(run).length < winds(far).length - 2) problem(`${who} was told ${winds(run).length} wind-ups standing off, ${got} of them in the server's order, of ${winds(far).length}`);
  }
  for (const [who, run, heard] of [['Ann', fa, toldFar[0]], ['Bea', fb, toldFar[1]]]) {
    const played = winds(run.slice(1).map((r) => r.s));
    if (inOrder(played, winds(heard)) < played.length) problem(`${who}'s screen played a wind-up it was not told, standing off`);
    if (played.length < winds(heard).length * 0.6) problem(`${who}'s screen played ${played.length} of ${winds(heard).length} wind-ups, standing off`);
    for (const want of ['fissureswind', 'boulderwind']) if (winds(heard).includes(want) && !played.includes(want)) problem(`${who}'s screen was told ${want} and never played it`);
  }
  const at = await Promise.all(both.map((h) => h.page.evaluate((id) => { const m = window.__game.monsters.find((x) => x && x.serverId === id); return m ? { x: +m.x.toFixed(1), y: +m.y.toFixed(1), z: +m.z.toFixed(1) } : null; }, king.id)));
  step('king-far-place', { ann: at[0], bea: at[1], server: { x: +livePrince().x.toFixed(1), z: +livePrince().z.toFixed(1) } });
  for (const k of at) if (!k || Math.abs(k.y - floorAt(k.x, k.z)) > 0.4 || Math.hypot(k.x - RING.x, k.z - RING.z) > RING.r + 0.5) problem('the King is off his floor or out of his ring on a screen after the far fight');
  livePrince().hp = livePrince().maxHp;
  await place(ann, RING.x + 0.5, RING.z + 5);
  await sleep(3000);
}

// One picture of each screen at the same moment, while the King winds something up.
{
  const kp = livePrince();
  const cam = { at: [kp.x + 7, RING_Y + 9, kp.z + 15], to: [kp.x, RING_Y + 1.5, kp.z + 2] };
  for (const h of both) { await h.page.evaluate((cam) => { window.__cam = cam; }, cam); await h.page.setViewportSize({ width: 1280, height: 720 }); }
  await sleep(6000);
  const t1 = Date.now() + 25000;
  let was = livePrince().state;
  while (Date.now() < t1) {
    const st = livePrince().state || '';
    if (/wind$/.test(st) && st !== was) break;
    was = st;
    await sleep(20);
  }
  const at = livePrince().state;
  await sleep(250);
  await Promise.all([ann.page.screenshot({ path: `${OUT}/w1-king-ann.jpg`, type: 'jpeg', quality: 80 }), bea.page.screenshot({ path: `${OUT}/w1-king-bea.jpg`, type: 'jpeg', quality: 80 })]);
  const shown = await Promise.all(both.map((h) => h.page.evaluate((id) => window.__game.monsters.find((x) => x && x.serverId === id)?.state, king.id)));
  step('king-picture', { server: at, ann: shown[0], bea: shown[1] });
  for (const h of both) { await h.page.setViewportSize({ width: 400, height: 225 }); await h.page.evaluate(() => { window.__cam = null; }); }
}

// 12. The guard come back. Both hunters stand in the Moonless Cloister, past the first veil, when the Drowned
// Gallery's guard return together: the veil stands again on both screens, a hunter may still walk out through it, and is
// held when they turn round.
{
  await place(ann, V.ox + 73, V.oz + 176);
  await place(bea, V.ox + 77, V.oz + 178);
  await sleep(1500);
  const before = standing(1);
  const t = srv.world.now();
  for (const i of delveCrew(1)) { const m = live(delveGuardId(i)); if (m.dead) m.respawnAt = Math.min(m.respawnAt || t, t); }
  await sleep(4000);
  step('crew-returns', { stoodBefore: before, standNow: standing(1), of: delveCrew(1).length });
  if (standing(1) !== delveCrew(1).length) problem('the Outer Watch\'s garrison did not all return together');
  await wardsAgree('ward-stands-again', 1);
  const w = ward(1);
  await place(bea, ...beside(w, 2));
  await sleep(800);
  await bea.page.evaluate(([x, z]) => { const p = window.__game.player; p.pos.x = x; p.pos.z = z; }, beside(w, -2.5));
  await sleep(1200);
  const outAt = await bea.page.evaluate(() => ({ x: window.__game.player.pos.x, z: window.__game.player.pos.z }));
  const back = await tryThrough(bea, 1);
  step('ward-one-way', { walkedOutTo: +coveWardDepth(w, outAt.x, outAt.z).toFixed(2), turnedBack: back });
  if (coveWardDepth(w, outAt.x, outAt.z) > -1.5) problem('Bea could not walk out through a standing ward');
  if (back.screen >= 0) problem('Bea walked back in through a standing ward');
}

// 13. Out again through the gate behind the arrival point.
await place(ann, SPAWN.x, SPAWN.z);
await sleep(2500);
await ann.page.evaluate(() => { const g = window.__game; const den = g.world.blackrockDelve; den.cool = 0; g.player.pos.x = den.gateX; g.player.pos.z = den.exitZ + 0.6; });
await sleep(4000);
const out = await ann.page.evaluate(() => ({ realm: window.__game.world.realm, x: +window.__game.player.pos.x.toFixed(1), z: +window.__game.player.pos.z.toFixed(1), area: document.querySelector('#area, .area-name')?.textContent || '' }));
const errsOut = await ann.page.evaluate(() => window.__errs.splice(0));
const sesOut = session('Anndelve');
step('left', { client: out, server: { x: +sesOut.x.toFixed(1), z: +sesOut.z.toFixed(1), zone: sesOut.zone }, errs: errsOut });
if (out.realm !== 'over' || Math.hypot(sesOut.x - land.x, sesOut.z - land.z) > 6 || errsOut.length) problem('Ann did not come out at the Sundered Door on both sides');

{
  const stood = await ann.page.evaluate(() => { const g = window.__game; const p = g.player; return { y: +p.pos.y.toFixed(1), water: g.world.isWater(p.pos.x, p.pos.z), ok: g.world.playable(p.pos.x, p.pos.z) }; });
  step('left-on-the-floor-of-the-bay', stood);
  if (stood.water || !stood.ok || Math.abs(stood.y - GY) > 1.2) problem('Ann came out of the delve off the floor of the bay');
}
step('blows-landed', hits);
if (!Object.keys(hits).some((k) => k.endsWith('blackrockking'))) problem('no blow from the King landed on a hunter');
report.logs = { ann: [...new Set(ann.logs)].slice(0, 20), bea: [...new Set(bea.logs)].slice(0, 20) };
if (report.logs.ann.some((l) => l.startsWith('PAGEERROR')) || report.logs.bea.some((l) => l.startsWith('PAGEERROR'))) problem('a page threw an error');
writeFileSync(`${OUT}/world1-result.json`, JSON.stringify(report, null, 1));
console.log(report.problems.length ? `FAILED: ${report.problems.length} problem(s)` : 'ok: both screens agree');
if (report.logs.ann.length || report.logs.bea.length) console.log(JSON.stringify(report.logs));
await browser.close();
await vite.close();
await srv.close?.();
process.exit(report.problems.length ? 1 : 0);
