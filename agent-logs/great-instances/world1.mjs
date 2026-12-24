// Two hunters on a local World 1 meet the bosses of one of the four great instances, one after another. The check is
// that both screens show the same boss in the same place using the same attacks, that its blows land on both hunters
// standing side by side, and that the priests' and moth-callers' bolts fly on both.
// Run: DEN=hollowmere|loomdeep|orrery|sangrave ONLY=type,type node agent-logs/great-instances/world1.mjs   (OUT=dir for the pictures and
// the json; about 20 s a boss after 25 s to start. ONLY=guards for the first host and a caster.) From giant-dens/world1.mjs.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/\/$/, '');
const OUT = process.env.OUT || `${ROOT}/agent-logs/great-instances`;
const DEN = process.env.DEN || 'hollowmere';
const PORT = Number(process.env.PORT || 4391);
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const { createMonsters } = await import(`${ROOT}/server/content.js`);
const { CAS_DENS } = await import(`${ROOT}/src/data/casindoraDens.js`);
const V = CAS_DENS[DEN];
const { greatBossesOf } = await import(`${ROOT}/src/data/greatBosses.js`);
const { GREAT_MOBS } = await import(`${ROOT}/src/data/greatMobs.js`);
const { GRAND_TYPES, GRAND_MOB_TYPES, grandDenOf } = await import(`${ROOT}/src/data/grandBosses.js`);
const bossesOf = (den) => [...greatBossesOf(den), ...GRAND_TYPES.filter((t) => grandDenOf(t) === den)];
const [SHOOTER, SHOT] = { hollowmere: ['bloodacolyte', 'bloodbolt'], loomdeep: ['mothcaller', 'mothbolt'], orrery: ['starreader', 'starbolt'], sangrave: ['redhandmaid', 'blooddrop'] }[DEN];
const TYPES = process.env.ONLY ? process.env.ONLY.split(',') : ['guards', ...bossesOf(DEN)];
const LOCAL = [...greatBossesOf('hollowmere'), ...greatBossesOf('loomdeep'), ...Object.keys(GREAT_MOBS), ...GRAND_TYPES, ...GRAND_MOB_TYPES];
const monsters = createMonsters().filter((m) => m.id.startsWith(`${DEN}_`));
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
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_TUNNEL_CONNECTION_FAILED/.test(m.text())) logs.push(`${m.type()} ${m.text()}`); });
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
      // Software rendering is slow: the world is drawn only for a picture, and everything else runs as usual.
      if (!c && window.__quiet) return undefined;
      if (c && cam === g.camera) { cam.position.set(...c.at); cam.lookAt(...c.to); cam.updateMatrixWorld(true); }
      return orig(scene, cam);
    };
  });
  return { ctx, page, logs, name };
}

const session = (name) => [...srv.world.players.values()].find((p) => p.name === name);
// Nobody dies: the check is about what is drawn. Every blow still lands and is counted, at a level 1 monster's lightest.
const hits = {};
const hurt = srv.world.hurtByMonster.bind(srv.world);
srv.world.hurtByMonster = (monster, target, damage, t, from) => {
  const k = `${target.name}<-${monster.id}`;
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

const seen = (h) => h.page.evaluate(() => window.__game.monsters.filter((m) => m && m.serverId && !m.dead).map((m) => ({ id: m.serverId, type: m.type, x: m.x, y: m.y, z: m.z })));
const strays = (h) => h.page.evaluate((LOCAL) => window.__game.monsters.filter((m) => m && !m.serverId && LOCAL.includes(m.type)).map((m) => m.type), LOCAL);

/** Every state this screen puts one monster into, taken where it is applied: a stroke is shorter than a slow frame. */
const startWatch = (h, id) => h.page.evaluate((id) => {
  const W = window.__watch = { id, run: [], on: true };
  const proto = Object.getPrototypeOf(window.__game.monsters.find((m) => m?.serverId === id));
  if (proto.__watched) return;
  proto.__watched = true;
  const apply = proto.applyServerAnimState;
  const state = proto.applyServerState;
  proto.applyServerState = function (st) { const was = this.dead; state.call(this, st); const w = window.__watch; if (this.serverId === w.id) (w.told ||= []).push([Math.round(performance.now()), st?.hp, st?.alive, st?.state, was, this.dead]); };
  proto.applyServerAnimState = function (...a) { apply.apply(this, a); const w = window.__watch; if (w.on && this.serverId === w.id) w.run.push({ s: this.state }); };
}, id);
const stopWatch = (h) => h.page.evaluate(() => { const W = window.__watch; W.on = false; return W.run; });

/** A picture straight off the game's canvas: the browser's own screenshot waits on frames this machine draws too slowly. */
const shot = async (h, file, cam) => {
  const url = await h.page.evaluate((cam) => {
    const g = window.__game; const r = g.renderer;
    window.__cam = cam;
    const was = [r.domElement.width, r.domElement.height, r.getPixelRatio()];
    r.setPixelRatio(1); r.setSize(1120, 630, false);
    const aspect = g.camera.aspect;
    g.camera.aspect = 16 / 9; g.camera.updateProjectionMatrix();
    r.setRenderTarget(null);
    r.render(g.scene, g.camera);
    const out = r.domElement.toDataURL('image/jpeg', 0.85);
    r.setPixelRatio(was[2]); r.setSize(was[0] / was[2], was[1] / was[2], false);
    g.camera.aspect = aspect; g.camera.updateProjectionMatrix();
    window.__cam = null;
    return out;
  }, cam);
  writeFileSync(`${OUT}/${file}`, Buffer.from(url.split(',')[1], 'base64'));
};

const both = await Promise.all([openHunter('ann', 'Annraid'), openHunter('bea', 'Bearaid')]);
const [ann, bea] = both;
for (const h of both) await h.page.evaluate(async (DEN) => {
  const g = window.__game;
  window.__shots = {};
  window.__quiet = true;
  const spawn = g.spawnProjectile.bind(g);
  g.spawnProjectile = (o, ...r) => { if (o?.owner === 'enemy') window.__shots[o.kind] = (window.__shots[o.kind] || 0) + 1; return spawn(o, ...r); };
  const { enterCave } = await import('/src/world/cave.js');
  const den = g.world.casDens.find((d) => d.kind === DEN);
  enterCave(g, den);
  // The hunters are set down past the wards for the check: the den keeps its wards but does not hold them.
  const tend = den.update.bind(den);
  den.update = (dt, at, game) => tend(dt, null, game);
}, DEN);
for (const p of srv.world.players.values()) p.zone = 'cave';
const aggro = new Map(monsters.map((m) => [m.id, m.aggro]));
const only = (id) => { for (const m of srv.world.monsters) if (aggro.has(m.id)) m.aggro = m.id === id ? aggro.get(m.id) : 0; };
only(null);
const live = (id) => srv.world.monsters.find((x) => x.id === id);

async function compare(name, list, cx, cz) {
  await place(ann, cx, cz); await place(bea, cx + 1.8, cz);
  for (const p of srv.world.players.values()) p.zone = 'cave';
  await sleep(3500);
  // A guard on his way back to his post is looked at again once he is there.
  let a, b, apart, wrong;
  for (let go = 0; go < 6; go++) {
    if (go) await sleep(1500);
    [a, b] = await Promise.all(both.map(seen));
    apart = 0; wrong = [];
    for (const m of list) {
      const p = a.find((x) => x.id === m.id), q = b.find((x) => x.id === m.id);
      if (!p || !q) { wrong.push(`${m.id} is missing from ${!p ? "Ann's" : "Bea's"} screen`); continue; }
      apart = Math.max(apart, Math.hypot(p.x - q.x, p.z - q.z), Math.abs(p.y - q.y));
      const s = live(m.id), off = Math.hypot(p.x - s.x, p.z - s.z);
      if (off > 1.5) wrong.push(`${m.id} is drawn ${off.toFixed(1)} from where World 1 has it`);
    }
    if (apart <= 1 && !wrong.length) break;
  }
  wrong.forEach(problem);
  if (wrong.length) {
    // What each screen was told of them, and what it has drawn instead.
    const ids = list.map((m) => m.id);
    for (const h of both) console.log(h.name, JSON.stringify(await h.page.evaluate((ids) => {
      const g = window.__game;
      const mine = g.monsters.filter((m) => m?.serverId);
      return { at: [g.player.pos.x, g.player.pos.z].map(Math.round), den: g.world.den?.kind, told: g.mmo.entities.monsters.filter((e) => ids.includes(e.id)).map((e) => [e.id, e.alive, e.hp, e.zone]), drawn: mine.filter((m) => ids.includes(m.serverId)).map((m) => [m.serverId, m.dead, m.state]), all: mine.length, twice: mine.length - new Set(mine.map((m) => m.serverId)).size, errors: window.__loadErrors || 0 };
    }, ids)));
  }
  const extra = (await Promise.all(both.map(strays))).flat();
  step(name, { types: list.map((m) => m.type), onEach: [a.length, b.length], apart: +apart.toFixed(2), localOnly: extra });
  if (apart > 1) problem(`${name}: a monster stands ${apart.toFixed(1)} apart on the two screens`);
  if (extra.length) problem(`${name}: a screen drew its own ${extra.join(', ')}`);
}

/** One monster fights Ann while Bea watches: what each screen showed it doing. */
async function fight(m, gap, ms, want) {
  const s = live(m.id);
  await place(ann, s.x, s.z + gap); await place(bea, s.x + 1.8, s.z + gap);
  for (const p of srv.world.players.values()) p.zone = 'cave';
  await sleep(1500);
  for (const h of both) await startWatch(h, m.id);
  const shots0 = await Promise.all(both.map((h) => h.page.evaluate(() => ({ ...window.__shots }))));
  only(m.id);
  const end = Date.now() + ms;
  for (let i = 0; Date.now() < end; i++) { const d = gap + (i % 8 > 4 ? 7 : 0); await place(ann, s.homeX ?? s.x, (s.homeZ ?? s.z) + d); await place(bea, (s.homeX ?? s.x) + 1.8, (s.homeZ ?? s.z) + d); await sleep(600); }
  only(null);
  const runs = await Promise.all(both.map(stopWatch));
  const shots1 = await Promise.all(both.map((h) => h.page.evaluate(() => ({ ...window.__shots }))));
  const states = runs.map((r) => [...new Set(r.map((x) => x.s))]);
  const key = `Annraid<-${m.id}`, key2 = `Bearaid<-${m.id}`;
  step(`${m.type} fights`, { ann: states[0], bea: states[1], hits: [hits[key] || 0, hits[key2] || 0], shots: shots1.map((x, i) => (x[SHOT] || 0) - (shots0[i][SHOT] || 0)) });
  for (const [i, who] of ['Ann', 'Bea'].entries()) {
    const got = want(states[i]);
    if (got !== true) problem(`${who}'s screen: ${m.type} ${got} (saw ${states[i].join(', ') || 'nothing'})`);
  }
  return { states, hits: [hits[key] || 0, hits[key2] || 0], shots: shots1.map((x, i) => (x[SHOT] || 0) - (shots0[i][SHOT] || 0)) };
}

for (const type of TYPES) {
  if (type === 'guards') {
    // A host may hold two halls, further apart than a hunter sees: they stand in the one with the caster.
    const eye = monsters.find((m) => m.type === SHOOTER && m.crew), host = monsters.filter((m) => m.crew === eye.crew);
    const first = host.filter((m) => Math.hypot(m.x - eye.x, m.z - eye.z) < 60), n = first.length;
    const cx = first.reduce((k, m) => k + m.x, 0) / n, cz = first.reduce((k, m) => k + m.z, 0) / n;
    await compare('first host', first, cx, cz + 4);
    const shooter = monsters.find((m) => m.type === SHOOTER);
    const sh = await fight(shooter, 7, 11000, (st) => (st.some((x) => /wind|strike|attack/i.test(x)) ? true : 'was never shown winding up or throwing'));
    if (sh.shots.some((k) => k < 1)) problem(`${SHOOTER}: a screen saw no ${SHOT} in flight (${sh.shots.join(', ')})`);
    continue;
  }
  const boss = monsters.find((m) => m.type === type);
  await compare(type, [boss], boss.x, boss.z + 7);
  const f = await fight(boss, 5, 14000, (st) => (st.filter((x) => /wind$/.test(x)).length >= 2 ? true : 'showed fewer than two different windups'));
  const shared = f.states[0].filter((x) => /wind$/.test(x) && f.states[1].includes(x));
  if (shared.length < 2) problem(`${type}: the two screens shared only ${shared.join(', ') || 'nothing'}`);
  if (f.hits.some((k) => k < 1)) problem(`${type}: blows landed ${f.hits.join(' and ')} times on the two hunters side by side`);
  if (process.env.SHOTS) {
    const s = live(boss.id), k = Math.max(1, (s.radius || 2) / 1.7);
    await shot(bea, `w1-${type}.jpg`, { at: [s.x + 9 * k, s.y + 5.5 * k, s.z + 12 * k], to: [s.x, s.y + 3.2 * k, s.z + 1] });
  }
}

for (const h of both) {
  const errs = await h.page.evaluate(() => window.__errs);
  if (errs.length) problem(`${h.name}: World 1 refused ${[...new Set(errs)].join('; ')}`);
  if (h.logs.length) problem(`${h.name}: ${[...new Set(h.logs)].slice(0, 5).join(' | ')}`);
  const realm = await h.page.evaluate(() => window.__realm);
  if (realm.some((r) => r.to !== 'cave')) problem(`${h.name} was moved out of the den: ${JSON.stringify(realm).slice(0, 300)}`);
}
writeFileSync(`${OUT}/world1-${DEN}${process.env.ONLY ? `-${TYPES[0]}` : ''}.json`, JSON.stringify(report, null, 1));
console.log(report.problems.length ? `PROBLEMS ${report.problems.length}` : 'NO PROBLEMS');
await browser.close();
await srv.close();
await vite.close();
process.exit(0);
