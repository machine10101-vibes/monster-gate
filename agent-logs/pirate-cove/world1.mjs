// Two hunters on a local World 1 go through the Pirate Shore gate into Blacktide Cove. The check is that both
// screens show the same thing: the same crew in the same places, the same strokes, the same Pirate King doing the
// same attack at the same time, and that the walk in and the walk out are accepted by the server.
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
const { PIRATE_COVE: V, inPirateCove } = await import(`${ROOT}/src/data/pirateCove.js`);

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

// 1. Stand at the gate on Pirate Shore.
const land = V.outer.landing;
await place(ann, land.x, land.z);
await place(bea, land.x + 1.5, land.z + 1.5);
await sleep(2500);
step('at-gate', { ann: { x: session('Anncove').x, z: session('Anncove').z, zone: session('Anncove').zone }, bea: { x: session('Beacove').x, z: session('Beacove').z } });
await shot(ann, 'w1-gate-ann.jpg', { at: [land.x + 9, 7, land.z + 9], to: [V.outer.gate.x, 3, V.outer.gate.z] });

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

// 4. Ann walks up to the first corsairs; Bea stands back and watches. Both screens must show the strokes.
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

// 5. A drowned deckhand in the shallows.
const hand = monsters.find((m) => m.type === 'drownedpirate');
await place(ann, hand.x + 1.2, hand.z + 2.2);
await place(bea, hand.x + 6, hand.z + 8);
await Promise.all(both.map((h) => startWatch(h, hand.id)));
await sleep(14000);
const [ha, hb] = await Promise.all(both.map(stopWatch));
step('deckhand-strokes', { id: hand.id, ann: names(ha), bea: names(hb) });
for (const [who, run] of [['Ann', ha], ['Bea', hb]]) {
  if (!names(run).some((s) => /^wind/.test(s)) || !names(run).some((s) => /^strike/.test(s))) problem(`${who}'s screen never showed the deckhand wind up and strike`);
}

// 6. Up onto the deck. The King fights Ann; Bea stands by the rail. The server's own run of states is the truth;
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

// 7. Out again through the gate behind the arrival point.
await place(ann, V.spawn.x, V.spawn.z);
await sleep(2500);
await ann.page.evaluate(() => { const g = window.__game; const den = g.world.pirateCove; den.cool = 0; g.player.pos.x = den.gateX; g.player.pos.z = den.exitZ + 0.6; });
await sleep(4000);
const out = await ann.page.evaluate(() => ({ realm: window.__game.world.realm, x: +window.__game.player.pos.x.toFixed(1), z: +window.__game.player.pos.z.toFixed(1), area: document.querySelector('#area, .area-name')?.textContent || '' }));
const errsOut = await ann.page.evaluate(() => window.__errs.splice(0));
const sesOut = session('Anncove');
step('left', { client: out, server: { x: +sesOut.x.toFixed(1), z: +sesOut.z.toFixed(1), zone: sesOut.zone }, errs: errsOut });
if (out.realm !== 'over' || Math.hypot(sesOut.x - land.x, sesOut.z - land.z) > 6 || errsOut.length) problem('Ann did not come out on Pirate Shore on both sides');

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
