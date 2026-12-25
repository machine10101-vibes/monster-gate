// Two hunters on a local World 1: the quartermasters by the Colosseum board, a purchase, a title on a nameplate, then a
// Skirmish in Glassfall Vale on opposite sides. The check is that both screens agree on the works, the tally, the
// soldiers and each other, and on how the day ended.
// Run: ROOT=/home/user/monster-gate OUT=dir node vale2.mjs
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
const ROOT = process.env.ROOT;
const OUT = process.env.OUT;
mkdirSync(OUT, { recursive: true });
const PORT = Number(process.env.PORT || 4391);
const WEATHER = process.env.WEATHER || 'clear';
const MODE = process.env.MODE || 'skirmish';
const STEPS = (process.env.STEPS || 'board,reveal,views,raise,play').split(',');
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const { WORKS, FIELD_CENTRE, FIELD, CAMPS } = await import(`${ROOT}/src/data/battlefield.js`);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const { xpForLevel } = await import(`${ROOT}/src/data/gathering.js`);
// The hunters are of an age for the vale (it opens at level 20): LEVEL sets it, on World 1 and on their own page.
const LEVEL = Number(process.env.LEVEL || 34);
const DSF = Number(process.env.DSF || 1);
const srv = await startWorld({ pvpLevelOf: undefined, monsters: [], tickMs: 50, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (name, data = {}) => console.log(name, JSON.stringify(data));

async function openHunter(token, name, view = { width: 1120, height: 630 }) {
  const ctx = await browser.newContext({ viewport: view, deviceScaleFactor: DSF });
  const page = await ctx.newPage();
  const logs = [];
  page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message}\n${(e.stack || '').split('\n').slice(0, 4).join('\n')}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_TUNNEL_CONNECTION_FAILED|Failed to load resource/.test(m.text())) logs.push(`${m.type()} ${m.text()}`); });
  await page.addInitScript((token) => {
    localStorage.setItem('mg-quality', 'medium'); localStorage.setItem('mg-quality-choice-v2', '1');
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
  await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held, null, { timeout: 240000 }).catch(async (e) => { console.log('NOT ONLINE', name, JSON.stringify(logs.slice(0, 6)), await page.evaluate(() => ({ status: window.__game?.worldView?.status, held: window.__game?.worldHold?.held, ws: window.__game?.mmo?.ws?.readyState }))); throw e; });
  const xp = Object.fromEntries(['strength', 'agility', 'stamina', 'attack', 'defense', 'spirit'].map((k) => [k, xpForLevel(LEVEL, k)]));
  const me = await page.evaluate((xp) => { const g = window.__game; for (const [k, n] of Object.entries(xp)) if (n > g.progress.xp(k)) g.progress.addXp(k, n - g.progress.xp(k), { raw: true }); return g.mmo.you.id; }, xp);
  const ses = srv.world.players.get(me);
  if (ses) for (const [k, n] of Object.entries(xp)) ses[`${k}Xp`] = n;
  await page.evaluate(() => {
    const g = window.__game;
    window.__errs = []; window.__bf = [];
    g.mmo.ws.addEventListener('message', (e) => {
      try {
        const m = JSON.parse(e.data);
        if (m.type === 'error') window.__errs.push(`${m.code || 'error'}: ${m.message || ''}`);
        if (/^bf_(event|reward|queue|rise|fallen)|^pvp_(result|match_start)/.test(m.type)) window.__bf.push(m.type === 'pvp_match_start' ? { type: m.type, field: m.field } : m);
      } catch { /* not JSON */ }
    });
    const orig = g.renderer.render.bind(g.renderer);
    g.renderer.render = (scene, cam) => {
      const c = window.__cam;
      if (!c && window.__quiet) return undefined;
      if (c && cam === g.camera) { cam.position.set(...c.at); cam.lookAt(...c.to); cam.updateMatrixWorld(true); }
      return orig(scene, cam);
    };
  });
  return { ctx, page, logs, name };
}
const session = (name) => [...srv.world.players.values()].find((p) => p.name === name);
/** The whole screen, UI and all. */
const snap = async (h, file) => { await h.page.evaluate(() => { window.__quiet = false; }); await sleep(900); await h.page.screenshot({ path: `${OUT}/${file}`, type: 'jpeg', quality: 82, timeout: 120000 }).catch((e) => console.log('snap failed', file, e.message)); await h.page.evaluate(() => { window.__quiet = true; }); };
/** The world alone, from a camera put anywhere. */
const shot = async (h, file, cam) => {
  const url = await h.page.evaluate((cam) => {
    const g = window.__game; const r = g.renderer;
    window.__cam = cam;
    const was = [r.domElement.width, r.domElement.height, r.getPixelRatio()];
    r.setPixelRatio(1); r.setSize(1120, 630, false);
    const aspect = g.camera.aspect, far = g.camera.far;
    g.camera.aspect = 16 / 9; g.camera.updateProjectionMatrix();
    r.setRenderTarget(null);
    r.render(g.scene, g.camera);
    const out = r.domElement.toDataURL('image/jpeg', 0.86);
    r.setPixelRatio(was[2]); r.setSize(was[0] / was[2], was[1] / was[2], false);
    g.camera.aspect = aspect; g.camera.far = far; g.camera.updateProjectionMatrix();
    window.__cam = null;
    return out;
  }, cam);
  writeFileSync(`${OUT}/${file}`, Buffer.from(url.split(',')[1], 'base64'));
};
async function place(h, x, z) {
  const ses = session(h.name);
  const y = await h.page.evaluate(({ x, z }) => {
    const g = window.__game; const p = g.player;
    p.pos.x = x; p.pos.z = z; p.pos.y = g.world.heightAt(x, z); p.vel?.set?.(0, 0, 0);
    return p.pos.y;
  }, { x, z });
  if (ses) { ses.x = x; ses.z = z; ses.y = y; }
  await h.page.evaluate(() => window.__game.mmo.view?.emitMove?.());
  return y;
}

const C = FIELD_CENTRE;
const { normalizeFieldRecord, STANDINGS } = await import(`${ROOT}/src/data/battlefield.js`);
const { COLOSSEUM_BOARD } = await import(`${ROOT}/src/world/colosseum.js`).catch(() => ({ COLOSSEUM_BOARD: { x: 446, z: 143.35 } }));
const report = { problems: [] };
const problem = (t) => { report.problems.push(t); console.log('PROBLEM', t); };
const t0 = Date.now();
const [ann, bea] = await Promise.all([openHunter('ann', 'Annvale'), openHunter('bea', 'Beavale')]);
say('online', { s: (Date.now() - t0) / 1000 });
const both = [ann, bea];
const fieldOf = (h) => h.page.evaluate(() => { const m = window.__game.mmo.coliseum.match; const F = m?.field; return F && { team: m.team, score: F.score, works: F.works.map((w) => `${w.id}:${w.owner ?? '-'}${w.claim != null ? `>${w.claim}` : ''}`).join(' '), raising: [...F.raising.keys()], fighters: [...m.fighters.values()].map((f) => `${f.id.slice(0, 6)}:${f.team}:${f.out ? 'x' : Math.round(f.hp)}`).sort().join(' ') }; });
const seenOf = (h) => h.page.evaluate(() => { const g = window.__game; const out = {}; for (const [id, row] of g.worldView.actors) out[id] = [+row.remote.x.toFixed(1), +row.remote.z.toFixed(1), row.name, row.title || null]; return out; });
try {
  /* ---- the quartermasters, a purchase and a title ---- */
  for (const [h, dx] of [[ann, -1.2], [bea, 1.2]]) await place(h, COLOSSEUM_BOARD.x + dx, COLOSSEUM_BOARD.z + 3.2);
  await sleep(1500);
  const by = await ann.page.evaluate(() => { const g = window.__game; return (g.ambient?.npcs || []).filter((n) => n.def?.service === 'vale').map((n) => ({ name: n.def.name, title: n.def.title, at: [+n.pos?.x?.toFixed?.(1), +n.pos?.z?.toFixed?.(1)], yaw: n.def.yaw })); });
  say('quartermasters', { by });
  if (by.length !== 2) problem('two quartermasters should stand by the board');
  await shot(ann, 'two-quartermasters.jpg', { at: [COLOSSEUM_BOARD.x, 3 + 4.2, COLOSSEUM_BOARD.z + 9], to: [COLOSSEUM_BOARD.x, 3 + 1.4, COLOSSEUM_BOARD.z] });
  const sa = session('Annvale'), sb = session('Beavale');
  sa.pvpField = normalizeFieldRecord({ marks: 320, laurels: 14, renown: [STANDINGS[3].at + 50, 500], wins: 25, raised: 31, defended: 12, fells: 40, feats: { firstcolours: Date.now(), veteran: Date.now() } });
  await ann.page.evaluate(() => { const g = window.__game; g.openColosseumBoard('stores'); g.mmo.pvpPanelAway = true; });
  await sleep(1500);
  await snap(ann, 'two-stores-before.jpg');
  await ann.page.evaluate(() => window.__game.mmo.coliseum.vale.buy('cinderboots'));
  await ann.page.waitForFunction(() => window.__game.mmo.coliseum.vale.bought, null, { timeout: 15000 });
  await sleep(1200);
  const bought = await ann.page.evaluate(() => { const g = window.__game; return { bought: g.mmo.coliseum.vale.bought, marks: g.mmo.coliseum.vale.record.marks, crafted: !!g.progress.data.crafted?.cinderboots, canWear: !!g.progress.crafted?.('cinderboots') }; });
  say('bought', bought);
  if (!bought.bought?.ok || !bought.crafted || bought.marks !== 280) problem(`buying the boots: ${JSON.stringify(bought)}`);
  await snap(ann, 'two-stores-after.jpg');
  await ann.page.evaluate(() => document.querySelector('[data-part="record"]')?.click());
  await sleep(500);
  await snap(ann, 'two-record.jpg');
  await ann.page.evaluate(() => window.__game.mmo.coliseum.vale.wear('veteran'));
  // The name is drawn again on Bea's next frame after World 1 tells her.
  const tw = Date.now();
  await bea.page.waitForFunction(() => /Veteran of the Vale/.test([...document.querySelectorAll('.nameplate')].find((p) => p.dataset.pname === 'Annvale')?.innerHTML || ''), null, { timeout: 20000 }).catch(() => {});
  say('title after', { ms: Date.now() - tw });
  const plate = await bea.page.evaluate(() => { const g = window.__game; const row = [...g.worldView.actors.values()].find((r) => r.name === 'Annvale'); const el = [...document.querySelectorAll('.nameplate')].find((p) => p.dataset.pname === 'Annvale'); return { title: row?.title || null, html: el?.innerHTML || null }; });
  say('title', plate);
  if (plate.title !== 'veteran' || !/Veteran of the Vale/.test(plate.html || '')) problem(`Bea should read Ann's title: ${JSON.stringify(plate)}`);
  await ann.page.evaluate(() => window.__game.mmo.hidePvpPanel());
  await snap(bea, 'two-title-on-nameplate.jpg');

  if (process.env.UNTIL !== 'title') {
  /* ---- the muster and the battle ---- */
  const tq = Date.now();
  await ann.page.evaluate(() => window.__game.mmo.coliseum.vale.enqueue('skirmish', 0));
  await bea.page.evaluate(() => window.__game.mmo.coliseum.vale.enqueue('skirmish', 1));
  await sleep(1200);
  say('queued', { ann: await ann.page.evaluate(() => window.__game.mmo.coliseum.vale.queue), bea: await bea.page.evaluate(() => window.__game.mmo.coliseum.vale.queue) });
  for (const h of both) await h.page.waitForFunction(() => window.__game.mmo.coliseum.match?.field && window.__game.world.realm === 'colosseum', null, { timeout: 90000 });
  say('mustered', { s: (Date.now() - tq) / 1000 });
  await sleep(2600);
  await snap(ann, 'two-reveal-ann.jpg');
  for (const h of both) await h.page.evaluate(() => { window.__quiet = true; });
  for (const h of both) await h.page.waitForFunction(() => window.__game.mmo.coliseum.match?.begun, null, { timeout: 60000 });
  const [fa, fb] = [await fieldOf(ann), await fieldOf(bea)];
  say('teams', { ann: fa.team, bea: fb.team });
  if (fa.team !== 0 || fb.team !== 1) problem('each hunter should fight for the company they asked for');
  // Neither is felled while the screens are compared: World 1 keeps both on their feet.
  const heal = setInterval(() => { for (const p of [session('Annvale'), session('Beavale')]) if (p && !p.pvpDead) { p.maxHp = 900; p.hp = 900; } }, 40);
  // Ann raises the Kilns; Bea stands a dozen metres off and watches.
  const k = WORKS.find((w) => w.id === 'kilns');
  await place(ann, C.x + k.x + 2, C.z + k.z + 1.5);
  await place(bea, C.x + k.x + 9, C.z + k.z + 8);
  await sleep(1500);
  await ann.page.evaluate(() => window.__game.tryTalk());
  await sleep(1800);
  const mid = [await fieldOf(ann), await fieldOf(bea)];
  say('raising', { ann: mid[0].raising, bea: mid[1].raising });
  if (!mid[0].raising.length || mid[0].raising.join() !== mid[1].raising.join()) problem(`both should see Ann raising: ${JSON.stringify(mid.map((m) => m.raising))}`);
  await Promise.all([snap(ann, 'two-raising-ann.jpg'), snap(bea, 'two-raising-bea.jpg')]);
  await sleep(4000);
  // Both screens, the same moment, three times over twelve seconds.
  for (let i = 0; i < 3; i++) {
    await sleep(4000);
    const [a, b, sa2, sb2] = await Promise.all([fieldOf(ann), fieldOf(bea), seenOf(ann), seenOf(bea)]);
    const same = a.works === b.works && Math.abs(a.score[0] - b.score[0]) <= 12 && Math.abs(a.score[1] - b.score[1]) <= 12;
    // The soldiers both of them can see, and where each screen puts them.
    const shared = Object.keys(sa2).filter((id) => sb2[id]);
    const apart = shared.map((id) => Math.hypot(sa2[id][0] - sb2[id][0], sa2[id][1] - sb2[id][1]));
    say('agree', { i, works: a.works, scoreA: a.score, scoreB: b.score, same, shared: shared.length, worst: +Math.max(0, ...apart).toFixed(2), fighters: a.fighters === b.fighters });
    if (!same) problem(`the two screens disagree on the works or the tally: ${JSON.stringify([a, b])}`);
    if (apart.some((d) => d > 3.5)) problem(`a fighter stands in two places: worst ${Math.max(...apart).toFixed(1)} m`);
  }
  const each = await Promise.all([seenOf(ann), seenOf(bea)]);
  const annAtBea = Object.values(each[1]).find((r) => r[2] === 'Annvale'), beaAtAnn = Object.values(each[0]).find((r) => r[2] === 'Beavale');
  const real = { ann: [session('Annvale').x, session('Annvale').z], bea: [session('Beavale').x, session('Beavale').z] };
  say('each other', { annAtBea, beaAtAnn, real, dead: [session('Annvale').pvpDead, session('Beavale').pvpDead] });
  if (!annAtBea || Math.hypot(annAtBea[0] - real.ann[0], annAtBea[1] - real.ann[1]) > 2) problem('Bea does not see Ann where she is');
  if (!beaAtAnn || Math.hypot(beaAtAnn[0] - real.bea[0], beaAtAnn[1] - real.bea[1]) > 2) problem('Ann does not see Bea where she is');
  await Promise.all([snap(ann, 'two-battle-ann.jpg'), snap(bea, 'two-battle-bea.jpg')]);
  const cam = { at: [C.x + k.x + 16, C.y + 11, C.z + k.z + 22], to: [C.x + k.x + 4, C.y + 3, C.z + k.z + 4] };
  await shot(ann, 'two-kilns-ann.jpg', cam); await shot(bea, 'two-kilns-bea.jpg', cam);
  clearInterval(heal);
  // The day is hurried to its end, and both are told the same.
  const match = [...srv.world.pvp.matches.values()].find((m) => m.field);
  match.field.score[0] = 796;
  for (const h of both) await h.page.waitForFunction(() => window.__game.mmo.coliseum.match?.result && window.__game.mmo.coliseum.match.field.reward, null, { timeout: 90000 });
  await sleep(2500);
  const ends = await Promise.all(both.map((h) => h.page.evaluate(() => { const m = window.__game.mmo.coliseum.match; return { won: m.result.won, score: m.result.field.score, pay: { marks: m.field.reward.marks, laurels: m.field.reward.laurels, renown: m.field.reward.renown, feats: m.field.reward.feats }, rec: window.__game.mmo.coliseum.vale.record }; })));
  say('ended', { ann: ends[0], bea: ends[1] });
  if (ends[0].won !== true || ends[1].won !== false || ends[0].score.join() !== ends[1].score.join()) problem('the two screens disagree on how the day ended');
  if (!(ends[0].pay.laurels > 0) || ends[1].pay.laurels) problem('a Skirmish won pays Laurels, and one lost does not');
  await Promise.all([snap(ann, 'two-results-ann.jpg'), snap(bea, 'two-results-bea.jpg')]);
  // Home again, and the record is kept.
  for (const h of both) await h.page.evaluate(() => window.__game.mmo.sendPvp('pvp_leave'));
  for (const h of both) await h.page.waitForFunction(() => window.__game.world.realm === 'over' && !window.__game.mmo.coliseum.match, null, { timeout: 30000 }).catch(() => problem(`${h.name} was not sent home`));
  const saved = await srv.world.persist.loadCharacter(sa.charId || sa.userId);
  say('home', { annSaved: saved?.state?.pvp?.field && { marks: saved.state.pvp.field.marks, laurels: saved.state.pvp.field.laurels, wins: saved.state.pvp.field.wins, title: saved.state.pvp.field.title }, crafted: !!saved?.state?.crafted?.cinderboots });
  }
} catch (e) { console.log('FAILED', e.stack); report.problems.push(String(e.message)); for (const h of both) await h.page.screenshot({ path: `${OUT}/failed-${h.name}.jpg`, type: 'jpeg', timeout: 60000 }).catch(() => {}); }
for (const h of both) say('errs', { who: h.name, errs: await h.page.evaluate(() => window.__errs).catch(() => null), logs: h.logs.slice(0, 10) });
say('PROBLEMS', { n: report.problems.length, list: report.problems });
await browser.close(); await vite.close(); await srv.close?.(); process.exit(0);
