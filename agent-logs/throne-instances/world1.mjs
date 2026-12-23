// Two hunters on a local World 1 walk across a keep's courtyard, through its monster gate and into its throne instance:
// KIND=dawnthrone (the Holy Juggernaut) or hellthrone (the Shadow King). The check is that both screens show the same
// thing: the same knights in the same places, the same strokes and bolts, the same lord doing the same attack at the
// same time, the same wards standing and falling, and that the walk in and the walk out are accepted by the server.
// The hunters fight their way in hall by hall, as players must.
// Run: KIND=hellthrone node agent-logs/throne-instances/world1.mjs   (OUT=dir for pictures and the json; ROOT=tree to serve)
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/throne-instances`;
const PORT = Number(process.env.PORT || 4376);
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const { createMonsters } = await import(`${ROOT}/server/content.js`);
const { THRONE_HALLS } = await import(`${ROOT}/src/data/throneHalls.js`);
const KIND = process.env.KIND || 'dawnthrone';
const V = THRONE_HALLS.find((h) => h.kind === KIND);
const HOLY = KIND === 'dawnthrone';
const GUARD = HOLY ? 'holythroneguard' : 'demonthroneguard';
const CASTER = HOLY ? 'holylightbearer' : 'demonhellcaster';
const MARSHAL = HOLY ? 'dawnmarshal' : 'hellmarshal';
const { serverAnimState } = await import(`${ROOT}/src/entities/serverAnim.js`);
const { coveWardDepth } = await import(`${ROOT}/src/data/pirateCove.js`);

// Only the instance's own monsters: the check is about them, and a short list keeps the software-rendered pages quick.
const monsters = createMonsters().filter((m) => V.inside(m.homeX ?? m.x, m.homeZ ?? m.z));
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
  await page.evaluate((kind) => {
    const g = window.__game;
    window.__den = () => g.world.throneDens.find((d) => d.kind === kind);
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
  }, KIND);
  return { ctx, page, logs, name };
}

const session = (name) => [...srv.world.players.values()].find((p) => p.name === name);
// Nobody dies: the check is about what is drawn, not about who wins. A new hunter has 20 health and this crew is
// level 68 and up, so every blow still lands (and is counted) but is weighed as a level 1 monster's lightest.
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

/** What this screen shows of the hall's monsters. */
const seen = (h) => h.page.evaluate(() => {
  const g = window.__game; const den = window.__den();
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

const [ann, bea] = await Promise.all([openHunter('ann', 'Annthrone'), openHunter('bea', 'Beathrone')]);
const both = [ann, bea];

// 1. Across the hallyard. Ann walks from the gatehouse round the fountain to the gate, a couple of strides at a time,
// as a run does; the server must take every step.
const land = V.outer.landing;
const gate = V.outer.gate;
const yard = (f, r) => [gate.x + Math.sin(gate.yaw) * f + Math.cos(gate.yaw) * r, gate.z + Math.cos(gate.yaw) * f - Math.sin(gate.yaw) * r];
const path = [[26, 10], [24, 10], [22, 10], [20, 10], [18, 10], [16, 10], [14, 10], [12, 10], [10, 9.5], [8, 8.5], [6, 7], [4.5, 5], [4, 3], [3.6, 1], [3.6, 0]].map(([f, r]) => yard(f, r));
await place(ann, ...path[0]);
await place(bea, ...yard(5, 5));
await sleep(2000);
{
  const walk = [];
  for (const [x, z] of path.slice(1)) {
    const here = await ann.page.evaluate(({ x, z }) => { const g = window.__game; const p = g.player; const to = { x, z }; const hit = g.world.resolve(to, 0.35); p.pos.x = x; p.pos.z = z; p.pos.y = g.world.heightAt(x, z); g.mmo.view?.emitMove?.(); return { hit: !!hit, ok: g.world.playable(x, z), x, z }; }, { x, z });
    await sleep(450);
    const ses = session(ann.name);
    walk.push({ ...here, off: +Math.hypot(ses.x - x, ses.z - z).toFixed(1) });
  }
  const errs = await ann.page.evaluate(() => window.__errs.splice(0));
  step('across-the-courtyard', { steps: walk.length, blocked: walk.filter((w) => w.hit).map((w) => [Math.round(w.x), Math.round(w.z)]), furthestOff: Math.max(...walk.map((w) => w.off)), errs });
  if (errs.length) problem(`the server refused a step in the hallyard: ${errs.join(', ')}`);
  if (walk.some((w) => w.hit || !w.ok)) problem('something in the hallyard stands in the way to the gate');
  if (walk.some((w) => w.off > 2.5)) problem('the server did not follow the hunter across the hallyard');
}
await place(ann, land.x, land.z);
await place(bea, land.x + 1.5, land.z + 1.5);
await sleep(2500);
const outGround = await ann.page.evaluate(([x, z]) => window.__game.world.heightAt(x, z), [land.x, land.z]);
step('at-gate', { ann: { x: session(ann.name).x, z: session(ann.name).z, zone: session(ann.name).zone }, bea: { x: session(bea.name).x, z: session(bea.name).z } });
{
  const y = session(ann.name).y;
  const [cx, cz] = yard(15, 9);
  await shot(bea, `w1-${KIND}-gate.jpg`, { at: [cx, y + 7, cz], to: [gate.x, y + 4, gate.z] });
}

// 2. Walk in. The real entry: the client enters the den and reports the new place; the server takes the jump because
// the arrival spot is a den landing.
for (const h of both) {
  await h.page.evaluate(async () => { const g = window.__game; const { enterCave } = await import('/src/world/cave.js'); enterCave(g, window.__den()); g.mmo.view?.emitMove?.(); });
}
await sleep(4000);
for (const h of both) {
  const ses = session(h.name);
  const errs = await h.page.evaluate(() => window.__errs.splice(0));
  const here = await h.page.evaluate(() => ({ realm: window.__game.world.realm, x: window.__game.player.pos.x, z: window.__game.player.pos.z }));
  const ok = here.realm === 'cave' && Math.hypot(ses.x - V.spawn.x, ses.z - V.spawn.z) < 4 && !errs.length;
  step(`entered-${h.name}`, { client: here, server: { x: +ses.x.toFixed(1), z: +ses.z.toFixed(1), zone: ses.zone }, errs });
  if (!ok) problem(`${h.name} did not arrive in the hall on both sides`);
}

// 3. Both screens list the same guard in the same places.
await sleep(2000);
const [sa, sb] = await Promise.all(both.map(seen));
const count = (list) => list.reduce((n, m) => ({ ...n, [m.type]: (n[m.type] || 0) + 1 }), {});
// World 1 sends a hunter the monsters within its area of interest (96 m), so from the arrival point the far end of
// the hall is not on screen yet. What must hold: both screens show exactly what the server sends each of them.
const sent = both.map((h) => srv.world.nearbyMonsters(session(h.name)).length);
step('crew', { ann: count(sa), bea: count(sb), serverSendsEach: sent, inTheInstance: count(monsters) });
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
const wardsOn = (h) => h.page.evaluate(() => window.__den().wards.map((w) => ({ crew: w.crew, shut: w.shut, left: w.left, drawn: +w.mat.uniforms.uShut.value.toFixed(2) })));
const live = (id) => srv.world.monsters.find((m) => m.id === id);
const standing = (crew) => V.crew(crew).filter((i) => !live(V.guardId(i)).dead).length;
const ward = (crew) => V.wards.find((w) => w.crew === crew);
const beside = (w, depth, side = 0) => [w.x + w.nx * depth - w.nz * side, w.z + w.nz * depth + w.nx * side];
/** Both screens must say of ward `crew` what the server's crew says. */
async function wardsAgree(label, crew) {
  // A screen recounts every quarter second of its own clock, which runs up to 2.5 s late on a page drawn at 3 frames
  // a second: give it time to catch up before calling it a disagreement.
  let wa; let wb; let left;
  for (const until = Date.now() + 8000; ;) {
    const [a, b] = await Promise.all(both.map(wardsOn));
    wa = a.find((w) => w.crew === crew);
    wb = b.find((w) => w.crew === crew);
    left = standing(crew);
    if ((wa.left === left && wb.left === left) || Date.now() > until) break;
    await sleep(250);
  }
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
  for (const i of V.crew(crew)) {
    const m = live(V.guardId(i));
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

// 4. The wards. All three stand on both screens; a hunter who runs at the first is held in front of it.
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
  await shot(bea, `w1-${KIND}-ward-shut-bea.jpg`, { at: [w.x - w.nx * 9 - w.nz * 2, 5, w.z - w.nz * 9 + w.nx * 2], to: [w.x, 3, w.z] });
}

// 5. Ann walks up to the first throne guard; Bea stands back and watches. Both screens must show the strokes.
const guard = monsters.find((m) => m.type === GUARD);
await place(ann, guard.x + 1.2, guard.z + 2.2);
await place(bea, guard.x + 6, guard.z + 9);
await Promise.all(both.map((h) => startWatch(h, guard.id)));
await sleep(14000);
const [ga, gb] = await Promise.all(both.map(stopWatch));
const names = (run) => [...new Set(run.map((r) => r.s))];
step('guard-strokes', { id: guard.id, ann: names(ga), bea: names(gb) });
for (const [who, run] of [['Ann', ga], ['Bea', gb]]) {
  if (!names(run).some((s) => /^wind/.test(s)) || !names(run).some((s) => /^strike/.test(s))) problem(`${who}'s screen never showed the throne guard wind up and strike`);
}
await shot(bea, `w1-${KIND}-guard-bea.jpg`, { at: [guard.x + 5, 5.5, guard.z + 8], to: [guard.x, 3, guard.z] });

// 6. A caster of the second hall. Ann stands seven strides off, down the hall; it must throw, not close, and
// both screens must show the aim and the bolt.
const caster = monsters.find((m) => m.type === CASTER);
{
  await place(ann, caster.x, caster.z + 7);
  await place(bea, caster.x + 6, caster.z + 4);
  const before = hits[`Annthrone<-${CASTER}`] || 0;
  await Promise.all(both.map((h) => h.page.evaluate(() => {
    // Count the bolts this screen draws.
    const g = window.__game; window.__balls = 0;
    if (!g.__ballsCounted) { const spawn = g.spawnProjectile.bind(g); g.spawnProjectile = (o, ...r) => { if (/^(light|hell)bolt$/.test(o?.kind)) window.__balls += 1; return spawn(o, ...r); }; g.__ballsCounted = true; }
  })));
  await Promise.all(both.map((h) => startWatch(h, caster.id)));
  await sleep(14000);
  const [pa, pb] = await Promise.all(both.map(stopWatch));
  const balls = await Promise.all(both.map((h) => h.page.evaluate(() => window.__balls)));
  const gs = live(caster.id);
  step('caster-bolts', { id: caster.id, ann: names(pa), bea: names(pb), boltsDrawn: balls, landedOnAnn: (hits[`Annthrone<-${CASTER}`] || 0) - before, gap: +Math.hypot(gs.x - session('Annthrone').x, gs.z - session('Annthrone').z).toFixed(1) });
  for (const [who, run] of [['Ann', pa], ['Bea', pb]]) {
    if (!names(run).includes(serverAnimState(CASTER, 'windup')) || !names(run).includes(serverAnimState(CASTER, 'attack'))) problem(`${who}'s screen never showed the caster aim and throw`);
  }
  if (balls.some((n) => n < 1)) problem(`a screen drew no bolt (${balls.join(' and ')})`);
  if ((hits[`Annthrone<-${CASTER}`] || 0) === before) problem('no bolt from the caster landed on a hunter standing in its line');
  await shot(bea, `w1-${KIND}-caster-bea.jpg`, { at: [caster.x + 7, 4.8, caster.z + 5], to: [caster.x, 3.2, caster.z + 3] });
}

// 7. The first hall is cleared. Its ward falls on both screens, and both hunters walk on.
{
  const w = ward(1);
  // One left standing: the ward still holds.
  const crew = V.crew(1).map(V.guardId);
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
  await shot(bea, `w1-${KIND}-ward-open-bea.jpg`, { at: [w.x - w.nx * 9 - w.nz * 2, 5, w.z - w.nz * 9 + w.nx * 2], to: [w.x, 3, w.z] });
  const through = [await tryThrough(ann, 1), await tryThrough(bea, 1)];
  step('ward-passed', { ann: through[0], bea: through[1] });
  if (through.some((t) => t.screen < 1 || t.server < 1)) problem('a hunter was held at a fallen ward');
}

// 8. The second hall: its ward falls only with its own guard.
for (const crew of [2]) {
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

// 9. The third hall and its marshal. Both screens show the marshal strike; then the hall falls and the
// last ward with it.
{
  const mate = monsters.find((m) => m.type === MARSHAL);
  await wardsAgree('last-ward-before', 3);
  const held = await tryThrough(bea, 3);
  if (held.screen >= 0) problem('Bea went past the marshal\'s ward');
  await place(ann, mate.x + 1.2, mate.z + 2.6);
  await place(bea, mate.x + 6, mate.z + 8);
  await Promise.all(both.map((h) => startWatch(h, mate.id)));
  await sleep(14000);
  const [ma, mb] = await Promise.all(both.map(stopWatch));
  step('marshal-strokes', { id: mate.id, ann: names(ma), bea: names(mb), heldBefore: held });
  for (const [who, run] of [['Ann', ma], ['Bea', mb]]) {
    if (!names(run).some((s) => /^wind/.test(s)) || !names(run).some((s) => /^strike/.test(s))) problem(`${who}'s screen never showed the marshal wind up and strike`);
  }
  await shot(bea, `w1-${KIND}-marshal-bea.jpg`, { at: [live(mate.id).x + 5, 5, live(mate.id).z + 8], to: [live(mate.id).x, 3.4, live(mate.id).z] });
  await clearCrew(3);
  await sleep(2500);
  await wardsAgree('last-ward-fallen', 3);
  const through = [await tryThrough(ann, 3), await tryThrough(bea, 3)];
  step('last-ward-passed', { ann: through[0], bea: through[1] });
  if (through.some((t) => t.screen < 1 || t.server < 1)) problem('a hunter was held at the fallen last ward');
}

// 11. Into the throne hall. The lord fights Ann; Bea stands by. The server's own run of states is the truth;
// each screen must be told exactly that run, and must play it.
const king = monsters.find((m) => m.type === V.boss);
const liveLord = () => srv.world.monsters.find((m) => m.id === king.id);
await place(ann, V.nest.x + 0.5, V.nest.z + 7);
await place(bea, V.nest.x + 6, V.nest.z + 10);
await sleep(3000);
await Promise.all(both.map((h) => h.page.evaluate((id) => { window.__told = { id, run: [] }; }, king.id)));
await Promise.all(both.map((h) => startWatch(h, king.id)));
const truth = [];
const poll = setInterval(() => { const st = liveLord()?.state || 'idle'; if (truth[truth.length - 1] !== st) truth.push(st); }, 10);
await sleep(40500);
const told = await Promise.all(both.map((h) => h.page.evaluate(() => window.__told.run)));
// The server's log runs until both screens are read: stopped sooner, it misses an attack the screens already have.
clearInterval(poll);
const [ka, kb] = await Promise.all(both.map(stopWatch));
const realms = await Promise.all(both.map((h) => h.page.evaluate(() => window.__game.world.realm)));
for (const h of both) console.log('realm changes', h.name, JSON.stringify(await h.page.evaluate(() => window.__realm.map((r) => `${r.to}@${r.at} hp ${r.hp} ${r.stack.split(' < ')[1] || ''}`))));
if (realms.some((r) => r !== 'cave')) problem(`a hunter was thrown out of the hall during the fight (${realms.join(', ')})`);
const winds = (run) => run.filter((st) => /wind$/.test(st));
/** The longest stretch of `part` found in order inside `whole`: how much of the truth a screen was told. */
const inOrder = (part, whole) => { let i = 0; for (const st of whole) if (part[i] === st) i += 1; return i; };
step('lord-server', { attacks: winds(truth) });
step('lord-told', { ann: winds(told[0]), bea: winds(told[1]) });
step('lord-played', { ann: winds(ka.map((r) => r.s)), bea: winds(kb.map((r) => r.s)) });
if (winds(truth).length < 4) problem('the lord barely attacked a hunter in his hall');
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
step('lord-place', { ann: kingAt[0], bea: kingAt[1], server: { x: +liveLord().x.toFixed(1), y: liveLord().y, z: +liveLord().z.toFixed(1) }, floorY: V.floor });
for (const k of kingAt) if (!k || Math.abs(k.y - V.floor) > 0.3 || Math.hypot(k.x - V.ring.x, k.z - V.ring.z) > V.ring.r) problem('the lord is off his floor or out of his ring on a screen');

// One picture of each screen at the same moment, while the lord winds something up.
{
  const cam = { at: [V.nest.x + 7, V.floor + 9, V.nest.z + 16], to: [V.nest.x, V.floor + 1.5, V.nest.z + 2] };
  for (const h of both) { await h.page.evaluate((cam) => { window.__cam = cam; }, cam); await h.page.setViewportSize({ width: 1280, height: 720 }); }
  await sleep(6000);
  const t1 = Date.now() + 25000;
  let was = liveLord().state;
  while (Date.now() < t1) {
    const st = liveLord().state || '';
    if (/wind$/.test(st) && st !== was) break;
    was = st;
    await sleep(20);
  }
  const at = liveLord().state;
  await sleep(250);
  await Promise.all([ann.page.screenshot({ path: `${OUT}/w1-${KIND}-lord-ann.jpg`, type: 'jpeg', quality: 80 }), bea.page.screenshot({ path: `${OUT}/w1-${KIND}-lord-bea.jpg`, type: 'jpeg', quality: 80 })]);
  const shown = await Promise.all(both.map((h) => h.page.evaluate((id) => window.__game.monsters.find((x) => x && x.serverId === id)?.state, king.id)));
  step('lord-picture', { server: at, ann: shown[0], bea: shown[1] });
  for (const h of both) { await h.page.setViewportSize({ width: 400, height: 225 }); await h.page.evaluate(() => { window.__cam = null; }); }
}

const second = V.halls.find((h) => h.crew === 2);
// 12. The guard come back. Both hunters stand in the second hall, past the first ward, when the first
// hall's guard return together: the ward stands again on both screens, a hunter may still walk out through it, and is
// held when they turn round.
{
  await place(ann, V.ox + second.x + 9, V.oz + second.z - 12);
  await place(bea, V.ox + second.x + 11, V.oz + second.z - 12);
  await sleep(1500);
  const before = standing(1);
  const t = srv.world.now();
  for (const i of V.crew(1)) { const m = live(V.guardId(i)); if (m.dead) m.respawnAt = Math.min(m.respawnAt || t, t); }
  await sleep(4000);
  step('crew-returns', { stoodBefore: before, standNow: standing(1), of: V.crew(1).length });
  if (standing(1) !== V.crew(1).length) problem('the first hall\'s guard did not all return together');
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
await ann.page.evaluate(() => { const g = window.__game; const den = window.__den(); den.cool = 0; g.player.pos.x = den.gateX; g.player.pos.z = den.exitZ + 0.6; });
await sleep(4000);
const out = await ann.page.evaluate(() => ({ realm: window.__game.world.realm, x: +window.__game.player.pos.x.toFixed(1), z: +window.__game.player.pos.z.toFixed(1), area: document.querySelector('#area, .area-name')?.textContent || '' }));
const errsOut = await ann.page.evaluate(() => window.__errs.splice(0));
const sesOut = session('Annthrone');
step('left', { client: out, server: { x: +sesOut.x.toFixed(1), z: +sesOut.z.toFixed(1), zone: sesOut.zone }, errs: errsOut });
if (out.realm !== 'over' || Math.hypot(sesOut.x - land.x, sesOut.z - land.z) > 6 || errsOut.length) problem('Ann did not come out in the courtyard on both sides');

{
  const dry = await ann.page.evaluate(() => { const g = window.__game; const p = g.player; return { y: +p.pos.y.toFixed(1), wading: !!p.wading, water: g.world.isWater(p.pos.x, p.pos.z) }; });
  step('left-standing', dry);
  if (dry.wading || dry.water || Math.abs(dry.y - outGround) > 0.6) problem('Ann came out of the hall into water, or not on the courtyard floor');
}
step('blows-landed', hits);
if (!Object.keys(hits).some((k) => k.endsWith(V.boss))) problem('no blow from the lord landed on a hunter');
report.logs = { ann: [...new Set(ann.logs)].slice(0, 20), bea: [...new Set(bea.logs)].slice(0, 20) };
if (report.logs.ann.some((l) => l.startsWith('PAGEERROR')) || report.logs.bea.some((l) => l.startsWith('PAGEERROR'))) problem('a page threw an error');
writeFileSync(`${OUT}/world1-${KIND}.json`, JSON.stringify(report, null, 1));
console.log(report.problems.length ? `FAILED: ${report.problems.length} problem(s)` : 'ok: both screens agree');
if (report.logs.ann.length || report.logs.bea.length) console.log(JSON.stringify(report.logs));
await browser.close();
await vite.close();
await srv.close?.();
process.exit(report.problems.length ? 1 : 0);
