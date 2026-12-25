// One hunter on a local World 1 goes into a drill in Glassfall Vale. Pictures of the board, the reveal, the vale from
// several places, the HUD, raising colours, and the results.
// Run: ROOT=/home/user/monster-gate OUT=dir WEATHER=clear|snow MODE=skirmish node vale1.mjs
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
  await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held, null, { timeout: 120000 }).catch(async (e) => { console.log('NOT ONLINE', name, JSON.stringify(logs.slice(0, 6)), await page.evaluate(() => ({ status: window.__game?.worldView?.status, held: window.__game?.worldHold?.held, ws: window.__game?.mmo?.ws?.readyState }))); throw e; });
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
const t0 = Date.now();
const ann = await openHunter('ann', 'Annvale');
say('online', { s: (Date.now() - t0) / 1000 });
try {
  if (STEPS.includes('board')) {
    await ann.page.evaluate(() => { const g = window.__game; g.mmo.showPvpPanel?.({ tab: 'vale', away: true }); });
    await sleep(700);
    say('board', await ann.page.evaluate(() => ({ tab: document.querySelector('.col-tabs .on')?.textContent, vale: !!window.__game.mmo.you?.pvp_field, text: document.querySelector('[data-vale]')?.innerText.slice(0, 300) })));
    await snap(ann, `board-muster.jpg`);
    for (const part of ['record', 'stores']) {
      await ann.page.evaluate((part) => document.querySelector(`[data-part="${part}"]`)?.click(), part);
      await sleep(400);
      await snap(ann, `board-${part}.jpg`);
    }
    await ann.page.evaluate(() => document.querySelector('[data-part="muster"]')?.click());
  }
  // The drill.
  const ta = Date.now();
  await ann.page.evaluate(({ MODE, WEATHER }) => window.__game.mmo.coliseum.vale.drill(MODE, { skill: 'even', weather: WEATHER, side: 0 }), { MODE, WEATHER });
  await ann.page.waitForFunction(() => window.__game.mmo.coliseum.match?.field && window.__game.world.realm === 'colosseum', null, { timeout: 60000 });
  say('entered', { ms: Date.now() - ta, start: await ann.page.evaluate(() => window.__bf.find((m) => m.type === 'pvp_match_start')), pos: await ann.page.evaluate(() => { const p = window.__game.player.pos; return [p.x, p.y, p.z].map((n) => +n.toFixed(1)); }) });
  if (STEPS.includes('reveal')) { await sleep(2600); await snap(ann, `reveal-${WEATHER}.jpg`); }
  await ann.page.evaluate(() => { window.__quiet = true; });
  if (STEPS.includes('views')) {
    const at = (lx, y, lz) => [C.x + lx, C.y + y, C.z + lz];
    const views = {
      whole: { at: at(0, 150, 120), to: at(0, 0, 0) },
      emberhold: { at: at(-52, 16, -40), to: at(-78, 1, -78) },
      wakehold: { at: at(52, 16, 40), to: at(78, 1, 78) },
      gate: { at: at(24, 16, 30), to: at(0, 3, 0) },
      kilns: { at: at(WORKS[0].x + 16, 11, WORKS[0].z + 20), to: at(WORKS[0].x, 3, WORKS[0].z) },
      saltpans: { at: at(WORKS[1].x - 16, 11, WORKS[1].z - 20), to: at(WORKS[1].x, 3, WORKS[1].z) },
      crag: { at: at(-36, 22, 30), to: at(-62, 7, 62) },
      delve: { at: at(40, 18, -36), to: at(62, -4, -62) },
      eye: { at: at(-40, 3.4, -40), to: at(0, 5, 0) },
    };
    for (const [name, cam] of Object.entries(views)) await shot(ann, `view-${WEATHER}-${name}.jpg`, cam);
    say('views', { n: Object.keys(views).length, works: WORKS.map((w) => [w.id, w.x, w.z]) });
  }
  // Wait for the day to open, then walk to the Kilns' standard and raise.
  await ann.page.waitForFunction(() => window.__game.mmo.coliseum.match?.begun, null, { timeout: 60000 });
  say('opened', { s: (Date.now() - ta) / 1000 });
  if (STEPS.includes('raise')) {
    const k = WORKS.find((w) => w.id === 'kilns');
    await place(ann, C.x + k.x + 2, C.z + k.z + 1.5);
    await sleep(1200);
    await snap(ann, `hud-${WEATHER}-at-standard.jpg`);
    say('near', await ann.page.evaluate(() => { const v = window.__game.mmo.coliseum.vale; const n = v.near(); return n && { work: n.work.id, does: n.does, why: n.why }; }));
    await ann.page.evaluate(() => window.__game.tryTalk());
    await sleep(1500);
    await snap(ann, `hud-${WEATHER}-raising.jpg`);
    say('raising', await ann.page.evaluate(() => { const v = window.__game.mmo.coliseum.vale; const m = v.mine(); return m && { work: m.work.id, share: +m.share.toFixed(2) }; }));
    await sleep(4500);
    say('after', await ann.page.evaluate(() => ({ works: window.__game.mmo.coliseum.match.field.works, score: window.__game.mmo.coliseum.match.field.score, events: window.__bf.filter((m) => m.type === 'bf_event').map((m) => `${m.kind}:${m.work}:${m.team}`) })));
    await snap(ann, `hud-${WEATHER}-claimed.jpg`);
    await shot(ann, `view-${WEATHER}-kilns-claimed.jpg`, { at: [C.x + k.x + 12, C.y + 9, C.z + k.z + 16], to: [C.x + k.x, C.y + 4, C.z + k.z] });
  }
  if (STEPS.includes('play')) {
    // Let the soldiers fight it out with the tally hurried along, and look at the results.
    const match = [...srv.world.pvp.matches?.values?.() || []].find((m) => m.field) || null;
    say('match', { found: !!match, keys: Object.keys(srv.world.pvp || {}).slice(0, 30) });
    for (let i = 0; i < 6; i++) {
      await sleep(5000);
      say('tick', await ann.page.evaluate(() => { const m = window.__game.mmo.coliseum.match; const F = m?.field; const p = window.__game.player; return F && { score: F.score, works: F.works.map((w) => `${w.id}:${w.owner ?? '-'}${w.claim != null ? `>${w.claim}` : ''}`).join(' '), mates: F.mates.length, hp: p.hp, dead: p.dead, riseAt: F.riseAt ? Math.round(F.riseAt - performance.now()) : 0, remotes: window.__game.mmo.view?.remotes?.size }; }));
    }
    await snap(ann, `hud-${WEATHER}-mid.jpg`);
    if (match) { match.field.score[0] = match.field.goal ?? 99999; match.field.score[0] = 795; }
    await ann.page.waitForFunction(() => window.__game.mmo.coliseum.match?.result, null, { timeout: 90000 }).catch(() => say('no result'));
    await sleep(2500);
    await snap(ann, `results-${WEATHER}.jpg`);
    say('result', await ann.page.evaluate(() => ({ r: window.__bf.find((m) => m.type === 'pvp_result')?.field, pay: window.__bf.find((m) => m.type === 'bf_reward'), rec: window.__game.mmo.coliseum.vale.record })));
  }
} catch (e) { console.log('FAILED', e.stack); await ann.page.screenshot({ path: `${OUT}/failed.jpg`, type: 'jpeg', timeout: 60000 }).catch(() => {}); }
say('errs', { errs: await ann.page.evaluate(() => window.__errs).catch(() => null), logs: ann.logs.slice(0, 12) });
await browser.close(); await vite.close(); await srv.close?.(); process.exit(0);
