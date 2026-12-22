// Two hunters on a local World 1 stand side by side and put on the rare drops of the Sunless Court and the
// Blackrock Delve, piece by piece. The check is that both screens show the same thing: what a hunter wears and holds
// on their own screen is what the other hunter's screen draws on them (the same weapon id in the hand, the same
// armor set on every slot), for all twenty weapons and both sets, and that the server keeps the same record.
// It also opens the bag and the gear sheet on one screen and takes pictures of both screens.
// Run: node agent-logs/court-delve-drops/world1.mjs   (OUT=dir for screenshots and the json; PORT=vite port)
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/court-delve-drops`;
const PORT = Number(process.env.PORT || 4391);
mkdirSync(OUT, { recursive: true });
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const { COURT_DELVE_WEAPONS, COURT_DELVE_SETS } = await import(`${ROOT}/src/data/courtDelveGear.js`);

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

  // The two sets, one on each hunter, with each ruler's own weapon.
  const [court, delve] = COURT_DELVE_SETS;
  const courtPieces = court.pieces.map((p) => p[1]);
  const delvePieces = delve.pieces.map((p) => p[1]);
  const r1 = await wear(ann, [...courtPieces, 'noctyrgreatsword']);
  const r2 = await wear(bea, [...delvePieces, 'blackrockmaul']);
  if (r1.length || r2.length) problem(`could not put on: ${[...r1, ...r2].join(', ')}`);
  const sa = await agree(ann, bea, 'Regalia of the Sunless Court');
  const sb = await agree(bea, ann, 'Plate of the Dark Dwarf King');
  step('sets', { ann: sa, bea: sb });
  for (const [h, set, name] of [[ann, court, 'Ann'], [bea, delve, 'Bea']]) {
    const mine = await own(h);
    if (Object.values(mine.armor).filter((v) => v === set.id).length !== 5) problem(`${name} does not wear all five pieces of ${set.id}: ${JSON.stringify(mine.armor)}`);
  }
  const mid = [(A.x + B.x) / 2, ya + 1.1, A.z];
  const cam = { at: [mid[0], ya + 1.6, A.z + 4.6], to: mid };
  await shot(ann, 'w1-sets-ann.jpg', cam);
  await shot(bea, 'w1-sets-bea.jpg', cam);
  const back = { at: [mid[0], ya + 1.6, A.z - 4.6], to: mid };
  await shot(ann, 'w1-sets-back-ann.jpg', back);
  await shot(bea, 'w1-sets-back-bea.jpg', back);

  // Every weapon in turn: the Court's on Ann, the Delve's on Bea, both at once.
  const courtW = COURT_DELVE_WEAPONS.filter((w) => ['shadowguard', 'darkprince'].includes(w.monster)).map((w) => w.id);
  const delveW = COURT_DELVE_WEAPONS.filter((w) => ['slagmaster', 'blackrockking'].includes(w.monster)).map((w) => w.id);
  const weapons = [];
  for (let i = 0; i < (process.env.FX_ONLY ? 0 : courtW.length); i++) {
    const ra = await wear(ann, [courtW[i]]);
    const rb = await wear(bea, [delveW[i]]);
    if (ra.length || rb.length) problem(`could not put on: ${[...ra, ...rb].join(', ')}`);
    const a = await agree(ann, bea, courtW[i]);
    const b = await agree(bea, ann, delveW[i]);
    if (a.mine.weapon !== courtW[i]) problem(`Ann holds ${a.mine.weapon}, not ${courtW[i]}`);
    if (b.mine.weapon !== delveW[i]) problem(`Bea holds ${b.mine.weapon}, not ${delveW[i]}`);
    weapons.push({ ann: courtW[i], annSeenAs: a.theirs?.held, bea: delveW[i], beaSeenAs: b.theirs?.held, ok: a.ok && b.ok });
    if (i % 5 === 4) for (const h of [ann, bea]) await shot(h, `w1-weapons-${i < 5 ? 'captains' : 'rulers'}-${h === ann ? 'ann' : 'bea'}.jpg`, cam);
  }
  step('weapons', { weapons });

  // The four hit effects. Ann's blow sets each one off on a practice target between the hunters; Bea's screen has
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
  for (const type of ['shadowguard', 'slagmaster', 'darkprince', 'blackrockking']) {
    for (const h of both) await h.page.evaluate(() => { window.__fx = {}; });
    const fired = await ann.page.evaluate(async ({ type, at }) => {
      const g = window.__game;
      const { fireRareProc } = await import('/src/systems/rareProcs.js');
      const m = { practice: true, x: at[0], y: at[1], z: at[2], dead: false, hp: 1e6, maxHp: 1e6, afflict() {}, type: 'practice' };
      return fireRareProc(g, type, m, 40);
    }, { type, at: [mid[0], ya, A.z + 1.2] });
    if (process.env.FX_SHOTS) await bea.page.screenshot({ path: `${OUT}/w1-fx-${type}-bea.jpg`, type: 'jpeg', quality: 80, timeout: 180000 }).catch(() => {});
    await sleep(2500);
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
  await wear(ann, ['noctyrgreatsword']);
  await ann.page.setViewportSize({ width: 1280, height: 720 });
  for (const panel of ['bag', 'gear']) {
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
  writeFileSync(`${OUT}/world1-result.json`, JSON.stringify(report, null, 1));
  await browser.close().catch(() => {});
  await vite.close().catch(() => {});
  await srv.close?.().catch?.(() => {});
  process.exit(report.problems.length ? 1 : 0);
}
