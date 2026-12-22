// Two hunters on a local World 1 visit the three Casindora war camps (Ashfang, Emberjaw, Sandtusk). The check is that
// both screens show the same raiders in the same places, the same windups and strikes, the same shots, and the same
// fall when one is cut down. Every raider type is watched through a fight.
// Run: node agent-logs/casindora-dark-raiders/world1.mjs   (OUT=dir for the screenshots and the json)
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/\/$/, '');
const OUT = process.env.OUT || `${ROOT}/agent-logs/casindora-dark-raiders`;
const PORT = Number(process.env.PORT || 4391);
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const { createMonsters } = await import(`${ROOT}/server/content.js`);
const CAMPS = process.env.CAMP ? [process.env.CAMP] : ['cas-ashfang', 'cas-emberjaw', 'cas-sandtusk'];
// ORCS=1 watches the orcs of the camp as well, to tell a fault of the raiders from one the camps always had.
const WATCHED = process.env.ORCS ? /^(dark|orc)/ : /^dark/;
const RANGED = { darkelfmage: 'moonbolt', darkdwarfcannoneer: 'cannonball', darkdwarfhunter: 'hunterbolt' };

// Only the three camps, to keep the software-rendered pages quick.
const monsters = createMonsters().filter((m) => CAMPS.some((c) => m.id.startsWith(`wild_${c}_`)));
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
const strays = (h) => h.page.evaluate(() => window.__game.monsters.filter((m) => m && !m.serverId && /^(dark(elf|dwarf)|orc)/.test(m.type)).map((m) => m.type));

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
for (const h of both) await h.page.evaluate(() => {
  const g = window.__game;
  window.__shots = {};
  window.__quiet = true;
  const spawn = g.spawnProjectile.bind(g);
  g.spawnProjectile = (o, ...r) => { if (o?.owner === 'enemy') window.__shots[o.kind] = (window.__shots[o.kind] || 0) + 1; return spawn(o, ...r); };
});
// Everyone but the raider being watched is held at its post, so one fight is seen at a time.
const aggro = new Map(monsters.map((m) => [m.id, m.aggro]));
const only = (id) => { for (const m of srv.world.monsters) if (aggro.has(m.id)) m.aggro = m.id === id ? aggro.get(m.id) : 0; };
only(null);
const done = new Set();
for (const camp of CAMPS) {
  const crew = monsters.filter((m) => m.id.startsWith(`wild_${camp}_`));
  const cx = crew.reduce((n, m) => n + m.x, 0) / crew.length;
  const cz = crew.reduce((n, m) => n + m.z, 0) / crew.length;
  const settle = async () => {
    await place(ann, cx, cz); await place(bea, cx + 3, cz + 3);
    await Promise.all(both.map((h) => h.page.waitForFunction(({ x, z, y }) => Math.abs(window.__game.world.heightAt(x, z) - y) < 0.8, { x: crew[0].homeX ?? crew[0].x, z: crew[0].homeZ ?? crew[0].z, y: crew[0].y }, { timeout: 90000 })));
    await place(ann, cx, cz); await place(bea, cx + 3, cz + 3);
  };
  await settle();
  await sleep(3000);
  const [a, b] = await Promise.all(both.map(seen));
  let apart = 0;
  for (const m of crew) {
    const p = a.find((x) => x.id === m.id), q = b.find((x) => x.id === m.id);
    if (!p || !q) { problem(`${m.id} is missing from ${!p ? "Ann's" : "Bea's"} screen`); continue; }
    apart = Math.max(apart, Math.hypot(p.x - q.x, p.z - q.z), Math.abs(p.y - q.y));
    const land = await ann.page.evaluate(({ x, z }) => window.__game.world.heightAt(x, z), p);
    if (Math.abs(p.y - land) > 0.7) problem(`${m.id} stands ${(p.y - land).toFixed(2)} off the ground`);
  }
  const extra = (await Promise.all(both.map(strays))).flat();
  step(camp, { types: crew.map((m) => m.type), onEach: [a.length, b.length], apart: +apart.toFixed(2), localOnly: extra });
  if (apart > 1) problem(`${camp}: a raider stands ${apart.toFixed(1)} apart on the two screens`);
  if (extra.length) problem(`${camp}: a screen drew its own ${extra.join(', ')}`);
  await shot(ann, `w1-${camp}.jpg`, { at: [cx + 13, crew[0].y + 8, cz + 13], to: [cx, crew[0].y + 1, cz] });

  for (const m of crew) {
    if (done.has(m.type) || !WATCHED.test(m.type)) continue;
    done.add(m.type);
    const live = srv.world.monsters.find((x) => x.id === m.id);
    const ranged = RANGED[m.type];
    const gap = ranged ? 6 : 1.6;
    await place(ann, live.x + gap, live.z); await place(bea, live.x + 4, live.z + 7);
    const shots0 = await Promise.all(both.map((h) => h.page.evaluate(() => ({ ...window.__shots }))));
    const key = `Annraid<-${m.id}`;
    const hit0 = hits[key] || 0;
    await Promise.all(both.map((h) => startWatch(h, m.id)));
    only(m.id);
    let struck = false;
    for (let i = 0; i < 24 && !struck; i++) { await sleep(500); struck = (hits[key] || 0) > hit0 + 1; }
    await sleep(300);
    const runs = (await Promise.all(both.map(stopWatch))).map((r) => [...new Set(r.map((x) => x.s))]);
    const shots = await Promise.all(both.map((h, i) => h.page.evaluate(({ k, was }) => (window.__shots[k] || 0) - was, { k: ranged || '-', was: shots0[i][ranged] || 0 })));
    const stroke = ranged || m.type === 'orcwarlock' ? 'cast' : 'bite';
    step(m.type, { ann: runs[0], bea: runs[1], drawn: ranged ? shots : undefined, landedOnAnn: (hits[key] || 0) - hit0, gap: +Math.hypot(live.x - session('Annraid').x, live.z - session('Annraid').z).toFixed(1) });
    runs.forEach((r, i) => { if (!r.includes('windup') || !r.includes(stroke)) problem(`${both[i].name}'s screen never showed the ${m.type} wind up and strike`); });
    if (ranged && shots.some((n) => n < 1)) problem(`a screen drew no ${ranged}`);
    if ((hits[key] || 0) === hit0) problem(`no blow from the ${m.type} landed on a hunter standing still`);
    // Cut down through World 1's own attack path; both screens must show the fall.
    for (let n = 0; n < 10 && !live.dead; n++) {
      live.hp = 1;
      await place(ann, live.x + 1, live.z + 1);
      await ann.page.evaluate((id) => window.__game.mmo.attackMonster(id, 0), m.id);
      await sleep(400);
    }
    const fell = await Promise.all(both.map((h) => h.page.waitForFunction((id) => { const x = window.__game.monsters.find((y) => y?.serverId === id); return !x || !!x.dead; }, m.id, { timeout: 8000 }).then(() => true, () => false)));
    if (fell.includes(false)) step('fall-trace', { server: { hp: live.hp, dead: live.dead, state: live.state }, screens: await Promise.all(both.map((h) => h.page.evaluate((id) => ({ now: Math.round(performance.now()), copies: window.__game.monsters.filter((m) => m?.serverId === id).map((m) => ({ hp: m.hp, dead: m.dead, state: m.state })), told: (window.__watch.told || []).slice(-12) }), m.id))) });
    if (!live.dead || fell.includes(false)) problem(`the ${m.type} did not fall on both screens (server ${live.dead}, screens ${fell})`);
    only(null);
  }
}
if (!process.env.CAMP && done.size !== 6) problem(`only ${[...done]} were watched`);
const errs = await Promise.all(both.map((h) => h.page.evaluate(() => window.__errs)));
report.errors = { ann: [...new Set(errs[0])], bea: [...new Set(errs[1])], logs: [...new Set(both.flatMap((h) => h.logs))] };
console.log('server refusals', JSON.stringify(report.errors));
if (report.errors.logs.some((l) => l.startsWith('PAGEERROR'))) problem('a page threw an error');
writeFileSync(`${OUT}/world1.json`, JSON.stringify(report, null, 1));
console.log(report.problems.length ? `PROBLEMS ${report.problems.length}` : 'ALL OK');
await browser.close();
await vite.close();
process.exit(report.problems.length ? 1 : 0);
