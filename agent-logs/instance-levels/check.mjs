// Two hunters on a local World 1 stand in the Frozen Throne while the guild master halves and then lowers its overall
// level: both screens have to show the same new level and health at once, a kill pays the new level's XP, and the
// Frozen Throne's gear the hunters wear has the new level's stats on both screens and on World 1.
// Run: node agent-logs/instance-levels/check.mjs   (OUT=dir for the picture; PORT=vite port)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/instance-levels`;
const PORT = Number(process.env.PORT || 4396);
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const { openPersistence } = await import(`${ROOT}/server/store.js`);
const { createMonsters } = await import(`${ROOT}/server/content.js`);
const { inIceDen } = await import(`${ROOT}/src/data/iceDen.js`);
const { GEAR } = await import(`${ROOT}/src/data/catalog.js`);
const { killXp } = await import(`${ROOT}/src/data/skillXp.js`);

let row = { version: 1, data: {} };
const persist = await openPersistence({ memory: true });
persist.loadStatOverrides = async () => row;
// The king and the two wolves nearest him: enough for the check, all in sight at once, and light to draw.
const ice = createMonsters().filter((m) => m.zone === 'cave' && inIceDen(m.x, m.z));
const king = ice.find((m) => m.type === 'yetiking');
const wolves = ice.filter((m) => m.type === 'giantsnowwolf').sort((a, b) => Math.hypot(a.x - king.x, a.z - king.z) - Math.hypot(b.x - king.x, b.z - king.z)).slice(0, 2);
// They keep still: the hunters here are new and would not last. Every balance World 1 loads,
// the one at start-up too, gives them their sight back. (0 would read as
// the default 12 m.)
const calm = () => { for (const m of [king, ...wolves]) m.aggro = 0.01; };
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const srv = await startWorld({ persist, monsters: [king, ...wolves], tickMs: 50, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let problems = 0;
const ok = (name, pass, data = {}) => { console.log(pass ? 'ok' : 'PROBLEM', name, JSON.stringify(data)); if (!pass) problems++; };

async function openHunter(token, name, classId) {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 360 } });
  const page = await ctx.newPage();
  const logs = [];
  page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') logs.push(`${m.type()} ${m.text()}`); });
  // The balance document the dashboard saved, as the game asks the database for it.
  await page.route('**/rest/v1/stat_overrides**', (r) => r.fulfill({ json: [{ data: row.data, version: row.version }] }));
  await page.addInitScript((token) => {
    localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1');
    localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token }));
  }, token);
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&server=${encodeURIComponent(srv.url)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.evaluate(() => window.__game.playAsGuest());
  await page.evaluate(async ({ name, classId }) => {
    const g = window.__game;
    (await import('/src/systems/saveio.js')).freezeSaves(false);
    g.progress.sessionOnly = false;
    if (!g.roster.chars.length) g.roster.create({ name, look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId });
    const c = g.roster.chars[0]; c.name = name; g.charSelect.selectedId = c.id; g.enterWorld(c);
  }, { name, classId });
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 60000 });
  await page.evaluate((token) => localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token })), token);
  await page.evaluate(async () => { const g = window.__game; history.replaceState({}, '', `${location.pathname}${location.search}&mmo=1`); g.hud.closePanel?.(); await g.ensureOnlineClient(); });
  await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held, null, { timeout: 60000 });
  await page.evaluate(() => {
    const g = window.__game;
    window.__errs = [];
    g.mmo.ws.addEventListener('message', (e) => { try { const m = JSON.parse(e.data); if (m.type === 'error') window.__errs.push(`${m.code || 'error'}: ${m.message || ''}`); } catch { /* not a JSON frame */ } });
    const orig = g.renderer.render.bind(g.renderer);
    g.renderer.render = (scene, cam) => {
      const c = window.__cam;
      if (c && cam === g.camera) { cam.position.set(...c.at); cam.lookAt(...c.to); cam.updateMatrixWorld(true); }
      return orig(scene, cam);
    };
    // The pictures show the hunters, not the chat box or the first-steps tutorial.
    const hide = document.createElement('style');
    hide.textContent = '#world-chat, :has(> .fr-head) { display: none !important; }';
    document.head.appendChild(hide);
    // High Attack, so the blow that has to land does.
    for (const stat of ['strength', 'attack', 'defense', 'agility', 'spirit']) g.progress.data.xp[stat] = 20_000_000;
  });
  return { ctx, page, logs, name };
}



const session = (name) => [...srv.world.players.values()].find((p) => p.name === name);
const seen = (h) => h.page.evaluate(() => Object.fromEntries(window.__game.monsters.filter((m) => m?.serverId && !m.dead).map((m) => [m.serverId, { level: m.level, maxHp: m.maxHp, armor: +m.armor.toFixed(3) }])));
async function until(fn, ms = 20000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(200)) if (await fn()) return true;
  return false;
}
const levels = async (want) => {
  let got = [];
  const pass = await until(async () => {
    got = await Promise.all([ann, bea].map(seen));
    return got.every((g) => [king, ...wolves].every((m) => g[m.id] && g[m.id].level === want(m) && g[m.id].maxHp === m.maxHp)) && JSON.stringify(got[0]) === JSON.stringify(got[1]);
  });
  return [pass, got[0]];
};
// The Yeti King's axe and one of his relics, worn by both.
const axe = GEAR.find((g) => g.monster === 'yetiking' && g.type === 'weapon' && !g.instance);
const relic = GEAR.find((g) => g.instance === 'ice' && g.bonus?.hp);
const worn = (h) => h.page.evaluate(() => { const g = window.__game; g.balanceChanged(); return { dmg: g.progress.weaponItem.dmg, bonusHp: g.progress.gearBonus.hp, maxHp: g.player.maxHp }; });
const world = () => ({ dmg: axe.item.dmg, bonusHp: relic.bonus.hp });
const gearIs = async (want) => {
  let got = [];
  const pass = await until(async () => { got = await Promise.all([ann, bea].map(worn)); return got.every((g) => g.dmg === want.dmg && g.bonusHp === want.bonusHp); });
  return [pass, got];
};
let ann; let bea;
try {
  [ann, bea] = await Promise.all([openHunter('ann', 'Annice', 'warrior'), openHunter('bea', 'Beaice', 'warrior')]);
  const post = wolves[0];
  calm();
  for (const [h, dx] of [[ann, 1.6], [bea, -1.6]]) {
    const at = await h.page.evaluate(async ({ x, z }) => {
      const g = window.__game;
      const { enterCave } = await import('/src/world/cave.js');
      enterCave(g, g.world.dens.find((d) => d.name === 'The Frozen Throne'));
      g.player.pos.set(x, g.world.heightAt(x, z), z);
      return { x, y: g.player.pos.y, z };
    }, { x: post.x + dx, z: post.z + 1.2 });
    Object.assign(session(h.name), at, { zone: 'cave' });
    await h.page.evaluate(() => window.__game.mmo.view?.emitMove?.());
  }
  const [first, was] = await levels((m) => (m === king ? 300 : 150));
  ok('both stand among the built-in monsters', first, was);

  for (const h of [ann, bea]) await h.page.evaluate(({ axe, slot, relic }) => { const d = window.__game.progress.data; d.weapon = axe; d.armor = { [slot]: relic }; }, { axe: axe.id, slot: relic.slot, relic: relic.id });
  const gearWas = world();
  const [wore, gear1] = await gearIs(gearWas);
  ok("both wear the king's axe and a relic of his", wore, { World1: gearWas, screens: gear1 });

  const save = async (level) => { row = { version: row.version + 1, data: { instances: { ice: { level } } } }; await srv.world.syncStatOverrides(); calm(); };
  await save(60);
  const [moved, now] = await levels((m) => (m === king ? 60 : 30));
  ok('level 60 is saved: both screens show it, the same', moved && now[king.id].maxHp < was[king.id].maxHp && now[king.id].armor < was[king.id].armor, now);
  const gearNow = world();
  const [follows, gear2] = await gearIs(gearNow);
  ok('the gear from there went down on both screens and on World 1 alike', follows && gearNow.dmg < gearWas.dmg && gearNow.bonusHp < gearWas.bonusHp && gear2[0].maxHp < gear1[0].maxHp, { World1: gearNow, screens: gear2 });
  ok('the bestiary follows', await until(() => bea.page.evaluate(async () => (await import('/src/data/instances.js')).bestiaryTuning('yetiking')?.level === 60)));
  await bea.page.evaluate((id) => { const g = window.__game; g.targeting.select('monster', g.monsters.find((e) => e.serverId === id)); }, king.id);
  const frame = () => bea.page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => !e.children.length && /^Lv \d+/.test((e.textContent || '').trim())).map((e) => e.textContent.trim()));
  ok("Bea's target frame reads the king's new level", await until(async () => (await frame()).includes('Lv 60')), { frame: await frame() });
  await bea.page.screenshot({ path: `${OUT}/target.jpg`, type: 'jpeg', quality: 82 });

  // One blow from Ann on a wolf with a sliver of health left.
  const p = session('Annice');
  const xp = () => ['strengthXp', 'attackXp', 'defenseXp', 'staminaXp', 'agilityXp', 'spiritXp'].reduce((n, k) => n + (p[k] || 0), 0);
  post.hp = 1;
  const before = xp();
  const dead = await until(async () => { await ann.page.evaluate((id) => { const g = window.__game; const m = g.monsters.find((e) => e.serverId === id); if (m && !m.dead) g.strikeMonster(m, 20, 0, 1, 0, false, 'melee'); }, post.id); return until(() => post.hp <= 0, 4000); });
  await until(() => xp() - before >= killXp(30) - 2, 4000);
  ok("the kill pays a level 30 monster's XP", dead && Math.abs(xp() - before - killXp(30)) <= 2, { got: xp() - before, want: killXp(30), at150: killXp(150), dead, ann: { hp: p.hp, zone: p.zone, x: p.x, z: p.z }, wolf: { hp: post.hp, x: post.x, z: post.z, zone: post.zone, aggro: post.aggro } });

  await save(300);
  const [back] = await levels((m) => (m === king ? 300 : 150)).then(async (r) => (r[0] ? r : [(await seen(bea))[king.id]?.level === 300, r[1]]));
  ok('and back to its own level', back && king.maxHp === was[king.id].maxHp);
  ok('and the gear too', (await gearIs(gearWas))[0], world());
  for (const h of [ann, bea]) {
    const errs = await h.page.evaluate(() => window.__errs);
    ok(`${h.name}: no refusals or page errors`, !errs.length && !h.logs.some((l) => l.startsWith('PAGEERROR')), { errs, logs: h.logs.filter((l) => l.startsWith('PAGEERROR')).slice(0, 3) });
  }
} catch (err) {
  ok('the check ran', false, { err: String(err.stack || err).slice(0, 600) });
} finally {
  await browser.close();
  await srv.close?.();
  await vite.close();
}
console.log(problems ? `${problems} PROBLEM(S)` : 'ALL OK');
process.exit(problems ? 1 : 0);
