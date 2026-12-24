// Two hunters on a local World 1 stand side by side and put on the gear of Castle Hollowmere (Ann) and the Loomdeep
// (Bea). The check is that what a hunter wears and holds on their own screen is what the other hunter's screen draws on
// them, for every suit, trinket and weapon, that the server keeps the same record, and that both screens draw each of
// the twenty hit effects alike. Taken from pit-sphinx/world1-gear.mjs.
// Run: PART=suits|weapons|effects|panels node agent-logs/great-instances/world1-gear.mjs   (all without PART;
// HALLS=grand for the gear of the Starfall Orrery (Ann) and Castle Sangrave (Bea) instead;
// PAIRS=0-25 for some of the fifty pairs of weapons;
// OUT=dir for the pictures and the json; PORT=vite port)
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/great-instances`;
const PORT = Number(process.env.PORT || 4391);
mkdirSync(OUT, { recursive: true });
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const { GEAR } = await import(`${ROOT}/src/data/catalog.js`);
const { GREAT_SETS, GREAT_WEAPONS, GREAT_TRINKETS } = await import(`${ROOT}/src/data/greatGear.js`);
const { GREAT_BOSSES, GREAT_TYPES, greatBossesOf } = await import(`${ROOT}/src/data/greatBosses.js`);
const G = await import(`${ROOT}/src/data/grandGear.js`);
const { GRAND_TYPES, grandDenOf } = await import(`${ROOT}/src/data/grandBosses.js`);
const GRAND = process.env.HALLS === 'grand';
const [HALL, DEEP] = GRAND ? ['orrery', 'sangrave'] : ['hollowmere', 'loomdeep'];
const SETS = GRAND ? G.GRAND_SUITS : GREAT_SETS, WEAPONS = GRAND ? [...G.GRAND_WEAPONS, ...G.GRAND_FORGED_WEAPONS] : GREAT_WEAPONS, TRINKETS = GRAND ? G.GRAND_TRINKETS : GREAT_TRINKETS;
const from = (list, den) => list.filter((g) => (GRAND ? grandDenOf(g.monster) : GREAT_BOSSES[g.monster].den) === den);
/** The weapon that goes with a suit: of the same boss, or of any where that one leaves none. */
const armOf = (set) => (GRAND ? (WEAPONS.find((w) => w.monster === set.monster) || WEAPONS[0]).id : set.id.replace(/set2?$/, TIER_ARM[set.tier]));
const doing = (part) => !process.env.PART || process.env.PART.split(',').includes(part);
const TIER_ARM = { metal: 'sword', leather: 'bow', cloth: 'staff' };
/** A suit, the weapon that suits it and the trinkets of the same boss. */
const outfit = (set) => set && { id: set.id, tier: set.tier, ids: [armOf(set), ...set.pieces.map((p) => p[1]), ...TRINKETS.filter((t) => t.monster === set.monster).map((t) => t.id)] };

const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
// No monsters: the check is about the hunters, and an empty world keeps the software-rendered pages quick.
const srv = await startWorld({ monsters: [], tickMs: 50, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { steps: [], problems: [] };
const problem = (text) => { report.problems.push(text); console.log('PROBLEM', text); };
const step = (name, data) => { report.steps.push({ name, ...data }); console.log(name, JSON.stringify(data)); };

async function openHunter(token, name, classId) {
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
  await page.evaluate(async ({ name, classId }) => {
    const g = window.__game;
    (await import('/src/systems/saveio.js')).freezeSaves(false);
    g.progress.sessionOnly = false;
    if (!g.roster.chars.length) g.roster.create({ name, look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId });
    const c = g.roster.chars[0]; c.name = name; g.charSelect.selectedId = c.id; g.enterWorld(c);
  }, { name, classId });
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
  await page.evaluate((token) => localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token })), token);
  await page.evaluate(async () => { const g = window.__game; history.replaceState({}, '', `${location.pathname}${location.search}&mmo=1`); g.hud.closePanel?.(); await g.ensureOnlineClient(); });
  await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held, null, { timeout: 120000 });
  await page.evaluate(() => {
    const g = window.__game;
    window.__errs = [];
    g.mmo.ws.addEventListener('message', (e) => { try { const m = JSON.parse(e.data); if (m.type === 'error') window.__errs.push(m.code || m.message || 'error'); } catch { /* not a JSON frame */ } });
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
    // Levels for every requirement on the rare drops, so the pieces go on the way a levelled hunter's would.
    for (const stat of ['strength', 'attack', 'defense', 'agility', 'spirit']) g.progress.data.xp[stat] = 20_000_000;
  });
  return { ctx, page, logs, name };
}

const session = (name) => [...srv.world.players.values()].find((p) => p.name === name);
setInterval(() => { for (const p of srv.world.players.values()) if (p.hp > 0) p.hp = p.maxHp || p.hp; }, 100).unref?.();

async function place(h, x, z, yaw) {
  const ses = session(h.name);
  const y = await h.page.evaluate(({ x, z, yaw }) => {
    const g = window.__game; const p = g.player;
    p.pos.x = x; p.pos.z = z; p.pos.y = g.world.heightAt(x, z); p.vel?.set?.(0, 0, 0);
    if (p.facing) { p.facing.x = Math.sin(yaw); p.facing.z = Math.cos(yaw); }
    return p.pos.y;
  }, { x, z, yaw });
  if (ses) { ses.x = x; ses.z = z; ses.y = y; }
  await h.page.evaluate(() => window.__game.mmo.view?.emitMove?.());
  return y;
}

/** Give the hunter these pieces (as a World 1 drop would) and put them on through the game's own wear path. */
const wear = (h, ids) => h.page.evaluate(async (ids) => {
  const g = window.__game;
  const { gearById } = await import('/src/data/catalog.js');
  const refused = [];
  for (const id of ids) {
    g.progress.data.crafted[id] = true;
    if (!g.progress.meetsReq(gearById(id))) refused.push(`${id}: levels`);
    else if (!g.progress.worn(id) && g.wearPiece(id) === false) refused.push(id);
  }
  g.itemsChanged?.();
  return refused;
}, ids);

/** What the hunter's own screen draws on them. */
const own = (h) => h.page.evaluate(() => {
  const g = window.__game; const p = g.player;
  return { weapon: g.progress.data.weapon, held: p.heldKind, armor: Object.fromEntries(Object.entries(g.progress.armorLook()).filter(([, v]) => v)) };
});

/** What this screen draws on the other hunter. */
const other = (h, name) => h.page.evaluate((name) => {
  const g = window.__game;
  const r = [...(g.remotes?.values?.() || [])].find((x) => x.name === name);
  if (!r) return null;
  const b = r.body;
  return { held: b.wantHeld, inHand: b.heldKind, armor: Object.fromEntries(Object.entries(r.portraitArmor || {}).filter(([, v]) => v)), x: +r.x.toFixed(1), z: +r.z.toFixed(1) };
}, name);

const shot = async (h, file, cam) => {
  await h.page.evaluate((cam) => { window.__cam = cam; }, cam);
  await h.page.setViewportSize({ width: 1280, height: 720 });
  await sleep(4000);
  await h.page.screenshot({ path: `${OUT}/${file}`, type: 'jpeg', quality: 82, timeout: 180000 });
  await h.page.setViewportSize({ width: 400, height: 225 });
  await h.page.evaluate(() => { window.__cam = null; });
};

const same = (a, b) => JSON.stringify(Object.entries(a || {}).sort()) === JSON.stringify(Object.entries(b || {}).sort());

try {
  const [ann, bea] = await Promise.all([openHunter('ann', 'Anndrops', 'warrior'), openHunter('bea', 'Beadrops', 'warrior')]);
  const both = [ann, bea];
  const start = await ann.page.evaluate(() => { const p = window.__game.player.pos; return { x: p.x, z: p.z }; });
  const A = { x: start.x, z: start.z };
  const B = { x: start.x + 2.2, z: start.z };
  const ya = await place(ann, A.x, A.z, Math.PI / 2);
  await place(bea, B.x, B.z, -Math.PI / 2);
  // Each screen draws the other hunter where that hunter stands on their own.
  let met = {};
  for (let i = 0; i < 30; i++) {
    await sleep(500);
    met = { ann: await other(bea, 'Anndrops'), bea: await other(ann, 'Beadrops') };
    if (met.ann && met.bea && Math.abs(met.ann.x - A.x) < 0.4 && Math.abs(met.bea.x - B.x) < 0.4) break;
  }
  step('meet', { ...met, annAt: A, beaAt: B });
  if (!met.ann || !met.bea) problem('the hunters do not see each other');
  else if (Math.abs(met.ann.x - A.x) > 0.4 || Math.abs(met.bea.x - B.x) > 0.4) problem(`the hunters are drawn in the wrong place: ${JSON.stringify(met)}`);

  /** Wait until the watcher's screen draws on the wearer what the wearer's own screen does. */
  async function agree(wearer, watcher, label) {
    let mine = null, theirs = null;
    for (let i = 0; i < 40; i++) {
      await sleep(500);
      mine = await own(wearer);
      theirs = await other(watcher, wearer.name);
      if (theirs && theirs.held === mine.held && same(theirs.armor, mine.armor)) break;
    }
    const ses = session(wearer.name);
    const server = { weapon: ses?.gear?.weapon || ses?.weapon || null, armor: Object.fromEntries(Object.entries(ses?.gear?.armor || ses?.armor || {}).filter(([, v]) => v)) };
    const ok = !!theirs && theirs.held === mine.held && same(theirs.armor, mine.armor);
    if (!ok) problem(`${label}: ${wearer.name}'s screen shows ${JSON.stringify(mine)}, ${watcher.name}'s screen shows ${JSON.stringify(theirs)}`);
    if (server.weapon !== mine.weapon) problem(`${label}: the server holds weapon ${server.weapon}, the hunter ${mine.weapon}`);
    return { ok, mine, theirs, server };
  }

  const mid = [(A.x + B.x) / 2, ya + 1.1, A.z];
  const cam = { at: [mid[0], ya + 1.6, A.z + 4.6], to: mid };
  const back = { at: [mid[0], ya + 1.6, A.z - 4.6], to: mid };
  const hall = from(SETS, HALL).map(outfit), brood = from(SETS, DEEP).map(outfit);
  for (let i = 0; doing('suits') && i < Math.max(hall.length, brood.length); i++) {
    const pair = [[ann, bea, hall[i % hall.length]], [bea, ann, brood[i % brood.length]]];
    const refused = (await Promise.all(pair.map(([h, , o]) => wear(h, o.ids)))).flat();
    if (refused.length) problem(`could not put on: ${refused.join(', ')}`);
    const row = [];
    for (const [h, watcher, o] of pair) {
      row.push((await agree(h, watcher, o.id)).ok);
      const mine = await own(h);
      if (Object.values(mine.armor).filter((v) => v === o.id).length < 5) problem(`${h.name} does not wear ${o.id} on every slot: ${JSON.stringify(mine.armor)}`);
    }
    step(`suits ${pair.map((p) => p[2].id).join(' and ')}`, { agree: row });
    if ((process.env.SHOTS || '').split(',').includes(String(i))) { await shot(ann, `w1-suits-${i}-ann.jpg`, cam); await shot(bea, `w1-suits-${i}-bea.jpg`, back); }
  }

  // Every weapon in turn: the castle's on Ann, the hive's on Bea, both at once.
  const courtW = from(WEAPONS, HALL).map((g) => g.id), delveW = from(WEAPONS, DEEP).map((g) => g.id);
  const weapons = [];
  const [lo, hi] = (process.env.PAIRS || `0-${courtW.length}`).split('-').map(Number);
  for (let i = lo; i < (doing('weapons') ? Math.min(hi, courtW.length) : 0); i++) {
    const ra = await wear(ann, [courtW[i]]);
    const rb = await wear(bea, [delveW[i % delveW.length]]);
    const held = delveW[i % delveW.length];
    if (ra.length || rb.length) problem(`could not put on: ${[...ra, ...rb].join(', ')}`);
    const a = await agree(ann, bea, courtW[i]);
    const b = await agree(bea, ann, held);
    if (a.mine.weapon !== courtW[i]) problem(`Ann holds ${a.mine.weapon}, not ${courtW[i]}`);
    if (b.mine.weapon !== held) problem(`Bea holds ${b.mine.weapon}, not ${held}`);
    weapons.push({ ann: courtW[i], annSeenAs: a.theirs?.held, bea: held, beaSeenAs: b.theirs?.held, ok: a.ok && b.ok });
    console.log(`pair ${i}`, courtW[i], a.theirs?.held, held, b.theirs?.held, a.ok && b.ok);
  }
  step('weapons', { pairs: weapons.length, disagree: weapons.filter((w) => !w.ok) });

  // The twenty hit effects. Ann's blow sets each one off on a practice target between the hunters; Bea's screen has
  // to play the same effect at the same spot. Counted by what each screen's effects layer is asked to draw.
  for (const h of both) await h.page.evaluate(() => {
    const g = window.__game; const v = g.vfx;
    window.__fx = {};
    for (const k of ['ring', 'prism', 'spark', 'glow']) {
      const orig = v[k]?.bind(v);
      if (orig) v[k] = (...a) => { window.__fx[k] = (window.__fx[k] || 0) + 1; return orig(...a); };
    }
    // The practice target is not a World 1 monster: the bonus blow is left out, the effect is not.
    const strike = g.strikeMonster.bind(g);
    g.strikeMonster = (m, ...rest) => (m?.practice ? undefined : strike(m, ...rest));
  });
  const fxSeen = [];
  for (const type of doing('effects') ? (GRAND ? GRAND_TYPES : GREAT_TYPES) : []) {
    for (const h of both) await h.page.evaluate(() => { window.__fx = {}; });
    const fired = await ann.page.evaluate(async ({ type, at }) => {
      const g = window.__game;
      const { fireRareProc } = await import('/src/systems/rareProcs.js');
      const m = { practice: true, x: at[0], y: at[1], z: at[2], dead: false, hp: 1e6, maxHp: 1e6, afflict() {}, type: 'practice' };
      return fireRareProc(g, type, m, 40);
    }, { type, at: [mid[0], ya, A.z + 1.2] });
    if (process.env.FX_SHOTS) await bea.page.screenshot({ path: `${OUT}/w1-fx-${type}-bea.jpg`, type: 'jpeg', quality: 80, timeout: 180000 }).catch(() => {});
    await sleep(1600);
    const a = await ann.page.evaluate(() => window.__fx);
    const b = await bea.page.evaluate(() => window.__fx);
    fxSeen.push({ type, fired, ann: a, bea: b });
    if (!fired) problem(`${type}: the hit effect did not fire`);
    const total = (o) => Object.values(o).reduce((n, v) => n + v, 0);
    if (!total(a)) problem(`${type}: nothing was drawn on the striker's screen`);
    if (!total(b)) problem(`${type}: nothing was drawn on the other hunter's screen`);
    else if (JSON.stringify(a) !== JSON.stringify(b)) problem(`${type}: the two screens drew different effects: ${JSON.stringify(a)} against ${JSON.stringify(b)}`);
  }
  step('hit-effects', { fxSeen });

  // The bag and the gear sheet on Ann's screen, with the pieces in them.
  if (doing('panels')) await wear(ann, hall.find((o) => o.id === 'dukeset').ids);
  await wear(ann, ['dukesword']);
  await ann.page.setViewportSize({ width: 1280, height: 720 });
  for (const panel of doing('panels') ? ['bag', 'gear'] : []) {
    const opened = await ann.page.evaluate((panel) => { const g = window.__game; try { g.hud.openPanel(panel, g); return g.hud.panelId; } catch (e) { return `error: ${e.message}`; } }, panel);
    await sleep(5000);
    await ann.page.screenshot({ path: `${OUT}/w1-${panel}-ann.jpg`, type: 'jpeg', quality: 82, timeout: 180000 });
    step(`panel-${panel}`, { opened });
    if (opened !== panel) problem(`the ${panel} panel did not open: ${opened}`);
  }
  await ann.page.evaluate(() => window.__game.hud.closePanel?.());
  await ann.page.setViewportSize({ width: 400, height: 225 });

  const errs = { ann: await ann.page.evaluate(() => window.__errs), bea: await bea.page.evaluate(() => window.__errs) };
  const pageErrors = [...ann.logs, ...bea.logs].filter((l) => /PAGEERROR/.test(l));
  step('errors', { errs, pageErrors: pageErrors.slice(0, 6) });
  if (errs.ann.length || errs.bea.length) problem(`the server refused something: ${JSON.stringify(errs)}`);
  if (pageErrors.length) problem(`a page threw: ${pageErrors[0]}`);
  console.log(report.problems.length ? `${report.problems.length} problem(s)` : 'ok: both screens agree');
} catch (e) {
  problem(`the check itself failed: ${e.stack || e.message}`);
} finally {
  writeFileSync(`${OUT}/world1-gear${process.env.PART ? `-${process.env.PART}` : ''}.json`, JSON.stringify(report, null, 1));
  await browser.close().catch(() => {});
  await vite.close().catch(() => {});
  await srv.close?.().catch?.(() => {});
  process.exit(report.problems.length ? 1 : 0);
}
