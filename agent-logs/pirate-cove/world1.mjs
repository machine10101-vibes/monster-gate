// Two hunters on a local World 1 go through the gate under Blacktide Rock (Shellbeach) into Blacktide Cove. The check is that both
// screens show the same thing: the same crew in the same places, the same strokes, the same Pirate King doing the
// same attack at the same time, the same wards standing and falling, and that the walk in and the walk out are
// accepted by the server. The hunters fight their way in cave by cave, as players must.
// Run: node agent-logs/pirate-cove/world1.mjs   (OUT=dir for screenshots and the json; ROOT=tree to serve)
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/pirate-cove`;
const PORT = Number(process.env.PORT || 4362);
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const { createMonsters } = await import(`${ROOT}/server/content.js`);
const { PIRATE_COVE: V, inPirateCove, coveCrew, coveGuardId, coveWardDepth } = await import(`${ROOT}/src/data/pirateCove.js`);

// Only the cove's own monsters: the check is about them, and a short list keeps the software-rendered pages quick.
const monsters = createMonsters().filter((m) => inPirateCove(m.homeX ?? m.x, m.homeZ ?? m.z));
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
        if (m.type === 'error') window.__errs.push(m.code || m.message || 'error');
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
// level 60 and up, so every blow still lands (and is counted) but is weighed as a level 1 monster's lightest.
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

/** What this screen shows of the cove's monsters. */
const seen = (h) => h.page.evaluate(() => {
  const g = window.__game; const den = g.world.pirateCove;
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

const [ann, bea] = await Promise.all([openHunter('ann', 'Anncove'), openHunter('bea', 'Beacove')]);
const both = [ann, bea];

// 1. Stand at the gate in the cave mouth of Blacktide Rock.
const land = V.outer.landing;
await place(ann, land.x, land.z);
await place(bea, land.x + 1.5, land.z + 1.5);
await sleep(2500);
step('at-gate', { ann: { x: session('Anncove').x, z: session('Anncove').z, zone: session('Anncove').zone }, bea: { x: session('Beacove').x, z: session('Beacove').z } });
await shot(ann, 'w1-gate-ann.jpg', { at: [land.x + Math.sin(V.outer.gate.yaw) * 13 + 3, 6, land.z + Math.cos(V.outer.gate.yaw) * 13], to: [V.outer.gate.x, 5.5, V.outer.gate.z] });
await shot(bea, 'w1-gate-bea.jpg', { at: [land.x + Math.sin(V.outer.gate.yaw) * 13 + 3, 6, land.z + Math.cos(V.outer.gate.yaw) * 13], to: [V.outer.gate.x, 5.5, V.outer.gate.z] });

// 2. Walk in. The real entry: the client enters the den and reports the new place; the server takes the jump because
// the arrival spot is a den landing.
for (const h of both) {
  await h.page.evaluate(async () => { const g = window.__game; const { enterCave } = await import('/src/world/cave.js'); enterCave(g, g.world.pirateCove); g.mmo.view?.emitMove?.(); });
}
await sleep(4000);
for (const h of both) {
  const ses = session(h.name);
  const errs = await h.page.evaluate(() => window.__errs.splice(0));
  const here = await h.page.evaluate(() => ({ realm: window.__game.world.realm, x: window.__game.player.pos.x, z: window.__game.player.pos.z }));
  const ok = here.realm === 'cave' && Math.hypot(ses.x - V.spawn.x, ses.z - V.spawn.z) < 4 && !errs.length;
  step(`entered-${h.name}`, { client: here, server: { x: +ses.x.toFixed(1), z: +ses.z.toFixed(1), zone: ses.zone }, errs });
  if (!ok) problem(`${h.name} did not arrive in the cove on both sides`);
}

// 3. Both screens list the same crew in the same places.
await sleep(2000);
const [sa, sb] = await Promise.all(both.map(seen));
const count = (list) => list.reduce((n, m) => ({ ...n, [m.type]: (n[m.type] || 0) + 1 }), {});
// World 1 sends a hunter the monsters within its area of interest (96 m), so from the arrival point the far end of
// the cove is not on screen yet. What must hold: both screens show exactly what the server sends each of them.
const sent = both.map((h) => srv.world.nearbyMonsters(session(h.name)).length);
step('crew', { ann: count(sa), bea: count(sb), serverSendsEach: sent, inTheCove: count(monsters) });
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
const wardsOn = (h) => h.page.evaluate(() => window.__game.world.pirateCove.wards.map((w) => ({ crew: w.crew, shut: w.shut, left: w.left, drawn: +w.mat.uniforms.uShut.value.toFixed(2) })));
const live = (id) => srv.world.monsters.find((m) => m.id === id);
const standing = (crew) => coveCrew(crew).filter((i) => !live(coveGuardId(i)).dead).length;
const ward = (crew) => V.wards.find((w) => w.crew === crew);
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
  for (const i of coveCrew(crew)) {
    const m = live(coveGuardId(i));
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

// 4. The wards. All four stand on both screens; a hunter who runs at the first is held in front of it.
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
  await shot(bea, 'w1-ward-shut-bea.jpg', { at: [w.x - w.nx * 9 - w.nz * 2, 5, w.z - w.nz * 9 + w.nx * 2], to: [w.x, 3, w.z] });
}

// 5. Ann walks up to the first corsairs; Bea stands back and watches. Both screens must show the strokes.
const guard = monsters.find((m) => m.type === 'corsair');
await place(ann, guard.x + 1.2, guard.z + 2.2);
await place(bea, guard.x + 6, guard.z + 9);
await Promise.all(both.map((h) => startWatch(h, guard.id)));
await sleep(14000);
const [ga, gb] = await Promise.all(both.map(stopWatch));
const names = (run) => [...new Set(run.map((r) => r.s))];
step('corsair-strokes', { id: guard.id, ann: names(ga), bea: names(gb) });
for (const [who, run] of [['Ann', ga], ['Bea', gb]]) {
  if (!names(run).some((s) => /^wind/.test(s)) || !names(run).some((s) => /^strike/.test(s))) problem(`${who}'s screen never showed the corsair wind up and strike`);
}
await shot(bea, 'w1-corsair-bea.jpg', { at: [guard.x + 5, 5.5, guard.z + 8], to: [guard.x, 3, guard.z] });

// 6. A gunner of the Powder Store. Ann stands seven strides off, toward the middle of the cave; it must fire, not
// close, and both screens must show the aim and the shot.
const gunner = monsters.find((m) => m.type === 'gunner');
{
  const cave = V.caves[0];
  const dx = V.ox + cave.x - gunner.x; const dz = V.oz + cave.z - gunner.z; const d = Math.hypot(dx, dz);
  await place(ann, gunner.x + (dx / d) * 7, gunner.z + (dz / d) * 7);
  await place(bea, gunner.x + (dx / d) * 4 - (dz / d) * 6, gunner.z + (dz / d) * 4 + (dx / d) * 6);
  const before = hits['Anncove<-gunner'] || 0;
  await Promise.all(both.map((h) => h.page.evaluate((id) => {
    // Count the pistol balls this screen draws.
    const g = window.__game; window.__balls = 0;
    if (!g.__ballsCounted) { const spawn = g.spawnProjectile.bind(g); g.spawnProjectile = (o, ...r) => { if (o?.kind === 'pistolshot') window.__balls += 1; return spawn(o, ...r); }; g.__ballsCounted = true; }
  }, gunner.id)));
  await Promise.all(both.map((h) => startWatch(h, gunner.id)));
  await sleep(14000);
  const [pa, pb] = await Promise.all(both.map(stopWatch));
  const balls = await Promise.all(both.map((h) => h.page.evaluate(() => window.__balls)));
  const gs = live(gunner.id);
  step('gunner-shots', { id: gunner.id, ann: names(pa), bea: names(pb), ballsDrawn: balls, landedOnAnn: (hits['Anncove<-gunner'] || 0) - before, gap: +Math.hypot(gs.x - session('Anncove').x, gs.z - session('Anncove').z).toFixed(1) });
  for (const [who, run] of [['Ann', pa], ['Bea', pb]]) {
    if (!names(run).includes('windP') || !names(run).includes('strikeP')) problem(`${who}'s screen never showed the gunner aim and fire`);
  }
  if ((hits['Anncove<-gunner'] || 0) === before) problem('no shot from the gunner landed on a hunter standing in its line');
  await shot(bea, 'w1-gunner-bea.jpg', { at: [gunner.x + (dx / d) * 3 - (dz / d) * 7, 4.5, gunner.z + (dz / d) * 3 + (dx / d) * 7], to: [gunner.x + (dx / d) * 3.5, 2.6, gunner.z + (dz / d) * 3.5] });
}

// 7. The Powder Store is cleared. Its ward falls on both screens, and both hunters walk on.
{
  const w = ward(1);
  // One left standing: the ward still holds.
  const crew = coveCrew(1).map(coveGuardId);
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
  await shot(bea, 'w1-ward-open-bea.jpg', { at: [w.x - w.nx * 9 - w.nz * 2, 5, w.z - w.nz * 9 + w.nx * 2], to: [w.x, 3, w.z] });
  const through = [await tryThrough(ann, 1), await tryThrough(bea, 1)];
  step('ward-passed', { ann: through[0], bea: through[1] });
  if (through.some((t) => t.screen < 1 || t.server < 1)) problem('a hunter was held at a fallen ward');
}

// 8. The Crew's Quarters and the Hoard, in order: each ward falls only with its own crew.
for (const crew of [2, 3]) {
  await wardsAgree(`ward-${crew}-before`, crew);
  const held = await tryThrough(bea, crew);
  if (held.screen >= 0) problem(`Bea went through the standing ward of crew ${crew}`);
  await clearCrew(crew);
  await sleep(2500);
  await wardsAgree(`ward-${crew}-fallen`, crew);
  const through = [await tryThrough(ann, crew), await tryThrough(bea, crew)];
  step(`ward-${crew}-passed`, { heldBefore: held, ann: through[0], bea: through[1] });
  if (through.some((t) => t.screen < 1 || t.server < 1)) problem(`a hunter was held at the fallen ward of crew ${crew}`);
}

// 9. The beach. A drowned deckhand in the shallows.
const hand = monsters.find((m) => m.type === 'drownedpirate' && !m.crew);
await place(ann, hand.x + 1.2, hand.z + 2.2);
await place(bea, hand.x + 6, hand.z + 8);
await Promise.all(both.map((h) => startWatch(h, hand.id)));
await sleep(14000);
const [ha, hb] = await Promise.all(both.map(stopWatch));
step('deckhand-strokes', { id: hand.id, ann: names(ha), bea: names(hb) });
for (const [who, run] of [['Ann', ha], ['Bea', hb]]) {
  if (!names(run).some((s) => /^wind/.test(s)) || !names(run).some((s) => /^strike/.test(s))) problem(`${who}'s screen never showed the deckhand wind up and strike`);
}

// 10. The gangway: First Mate Ironjaw and his two guns. Both screens show him strike; then he falls and the last
// ward with him.
{
  const mate = monsters.find((m) => m.type === 'firstmate');
  await wardsAgree('gangway-before', 4);
  const held = await tryThrough(bea, 4);
  if (held.screen >= 0) problem('Bea went up the gangway past the First Mate\'s ward');
  await place(ann, mate.x + 1.2, mate.z + 2.6);
  await place(bea, mate.x + 6, mate.z + 8);
  await Promise.all(both.map((h) => startWatch(h, mate.id)));
  await sleep(14000);
  const [ma, mb] = await Promise.all(both.map(stopWatch));
  step('firstmate-strokes', { id: mate.id, ann: names(ma), bea: names(mb), heldBefore: held });
  for (const [who, run] of [['Ann', ma], ['Bea', mb]]) {
    if (!names(run).some((s) => /^wind/.test(s)) || !names(run).some((s) => /^strike/.test(s))) problem(`${who}'s screen never showed the First Mate wind up and strike`);
  }
  await shot(bea, 'w1-firstmate-bea.jpg', { at: [live(mate.id).x + 5, 5, live(mate.id).z + 8], to: [live(mate.id).x, 3.2, live(mate.id).z] });
  await clearCrew(4);
  await sleep(2500);
  await wardsAgree('gangway-fallen', 4);
}

// 11. Up onto the deck. The King fights Ann; Bea stands by the rail. The server's own run of states is the truth;
// each screen must be told exactly that run, and must play it.
const king = monsters.find((m) => m.type === 'pirateking');
const liveKing = () => srv.world.monsters.find((m) => m.id === king.id);
await place(ann, V.nest.x + 0.5, V.nest.z + 7);
await place(bea, V.nest.x + 6, V.nest.z + 10);
await sleep(3000);
await Promise.all(both.map((h) => h.page.evaluate((id) => { window.__told = { id, run: [] }; }, king.id)));
await Promise.all(both.map((h) => startWatch(h, king.id)));
const truth = [];
const poll = setInterval(() => { const st = liveKing()?.state || 'idle'; if (truth[truth.length - 1] !== st) truth.push(st); }, 10);
await sleep(40000);
clearInterval(poll);
await sleep(500);
const told = await Promise.all(both.map((h) => h.page.evaluate(() => window.__told.run)));
const [ka, kb] = await Promise.all(both.map(stopWatch));
const realms = await Promise.all(both.map((h) => h.page.evaluate(() => window.__game.world.realm)));
for (const h of both) console.log('realm changes', h.name, JSON.stringify(await h.page.evaluate(() => window.__realm.map((r) => `${r.to}@${r.at} hp ${r.hp} ${r.stack.split(' < ')[1] || ''}`))));
if (realms.some((r) => r !== 'cave')) problem(`a hunter was thrown out of the cove during the fight (${realms.join(', ')})`);
const winds = (run) => run.filter((st) => /wind$/.test(st));
/** The longest stretch of `part` found in order inside `whole`: how much of the truth a screen was told. */
const inOrder = (part, whole) => { let i = 0; for (const st of whole) if (part[i] === st) i += 1; return i; };
step('king-server', { attacks: winds(truth) });
step('king-told', { ann: winds(told[0]), bea: winds(told[1]) });
step('king-played', { ann: winds(ka.map((r) => r.s)), bea: winds(kb.map((r) => r.s)) });
if (winds(truth).length < 4) problem('the King barely attacked a hunter on his deck');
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
step('king-place', { ann: kingAt[0], bea: kingAt[1], server: { x: +liveKing().x.toFixed(1), y: liveKing().y, z: +liveKing().z.toFixed(1) }, deckY: V.deck.y });
for (const k of kingAt) if (!k || Math.abs(k.y - V.deck.y) > 0.3 || Math.hypot(k.x - V.ring.x, k.z - V.ring.z) > V.ring.r) problem('the King is off his deck on a screen');

// One picture of each screen at the same moment, while the King winds something up.
{
  const cam = { at: [V.nest.x + 7, V.deck.y + 9, V.nest.z + 16], to: [V.nest.x, V.deck.y + 1.5, V.nest.z + 2] };
  for (const h of both) { await h.page.evaluate((cam) => { window.__cam = cam; }, cam); await h.page.setViewportSize({ width: 1280, height: 720 }); }
  await sleep(6000);
  const t1 = Date.now() + 25000;
  let was = liveKing().state;
  while (Date.now() < t1) {
    const st = liveKing().state || '';
    if (/wind$/.test(st) && st !== was) break;
    was = st;
    await sleep(20);
  }
  const at = liveKing().state;
  await sleep(250);
  await Promise.all([ann.page.screenshot({ path: `${OUT}/w1-king-ann.jpg`, type: 'jpeg', quality: 80 }), bea.page.screenshot({ path: `${OUT}/w1-king-bea.jpg`, type: 'jpeg', quality: 80 })]);
  const shown = await Promise.all(both.map((h) => h.page.evaluate((id) => window.__game.monsters.find((x) => x && x.serverId === id)?.state, king.id)));
  step('king-picture', { server: at, ann: shown[0], bea: shown[1] });
  for (const h of both) { await h.page.setViewportSize({ width: 400, height: 225 }); await h.page.evaluate(() => { window.__cam = null; }); }
}

// 12. The crews come back. Both hunters stand in the Crew's Quarters, past the first ward, when the Powder Store's
// crew return together: the ward stands again on both screens, a hunter may still walk out through it, and is
// held when they turn round.
{
  const cave = V.caves[1];
  await place(ann, V.ox + cave.x, V.oz + cave.z);
  await place(bea, V.ox + cave.x + 2, V.oz + cave.z + 2);
  await sleep(1500);
  const before = standing(1);
  const t = srv.world.now();
  for (const i of coveCrew(1)) { const m = live(coveGuardId(i)); if (m.dead) m.respawnAt = Math.min(m.respawnAt || t, t); }
  await sleep(4000);
  step('crew-returns', { stoodBefore: before, standNow: standing(1), of: coveCrew(1).length });
  if (standing(1) !== coveCrew(1).length) problem('the Powder Store\'s crew did not all return together');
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
await place(ann, V.spawn.x, V.spawn.z);
await sleep(2500);
await ann.page.evaluate(() => { const g = window.__game; const den = g.world.pirateCove; den.cool = 0; g.player.pos.x = den.gateX; g.player.pos.z = den.exitZ + 0.6; });
await sleep(4000);
const out = await ann.page.evaluate(() => ({ realm: window.__game.world.realm, x: +window.__game.player.pos.x.toFixed(1), z: +window.__game.player.pos.z.toFixed(1), area: document.querySelector('#area, .area-name')?.textContent || '' }));
const errsOut = await ann.page.evaluate(() => window.__errs.splice(0));
const sesOut = session('Anncove');
step('left', { client: out, server: { x: +sesOut.x.toFixed(1), z: +sesOut.z.toFixed(1), zone: sesOut.zone }, errs: errsOut });
if (out.realm !== 'over' || Math.hypot(sesOut.x - land.x, sesOut.z - land.z) > 6 || errsOut.length) problem('Ann did not come out at Blacktide Rock on both sides');

step('blows-landed', hits);
if (!Object.keys(hits).some((k) => k.endsWith('pirateking'))) problem('no blow from the King landed on a hunter');
report.logs = { ann: [...new Set(ann.logs)].slice(0, 20), bea: [...new Set(bea.logs)].slice(0, 20) };
if (report.logs.ann.some((l) => l.startsWith('PAGEERROR')) || report.logs.bea.some((l) => l.startsWith('PAGEERROR'))) problem('a page threw an error');
writeFileSync(`${OUT}/world1-result.json`, JSON.stringify(report, null, 1));
console.log(report.problems.length ? `FAILED: ${report.problems.length} problem(s)` : 'ok: both screens agree');
if (report.logs.ann.length || report.logs.bea.length) console.log(JSON.stringify(report.logs));
await browser.close();
await vite.close();
await srv.close?.();
process.exit(report.problems.length ? 1 : 0);
