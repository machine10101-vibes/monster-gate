/**
 * A local World 1 with real browsers and stand-in hunters, kept running so matches can be played and looked at by hand.
 * Run: PORT=4391 WHO=ann,bea node agent-logs/pvp-coliseums/match.mjs    then talk to PORT+1:
 * Everybody is level 20, the least the Colosseum takes; LEVEL=ann:19,bea:45 makes them another.
 * MONSTERS=1 leaves the world's own monsters in it. SCALE=2 takes the computers' pictures at twice the size.
 * CUP=every,call,rest,wait (seconds) holds the Colosseum Cup that often instead of twice an hour.
 *   POST /eval?who=ann          run the body in that hunter's page and give back what it returns
 *   POST /world                 run the body here (srv, bots, pick, sleep in scope)
 *   GET  /shot?who=ann&file=x.jpg&w=1280&h=720&wait=800
 */
import http from 'node:http';
import { createRequire } from 'node:module';
const ROOT = process.env.ROOT || new URL('../../', import.meta.url).pathname.replace(/\/$/, '');
const PORT = Number(process.env.PORT || 4391);
const WHO = (process.env.WHO || 'ann,bea').split(',').filter(Boolean);
/** Hunters who play on a phone. */
const PHONES = (process.env.PHONE || '').split(',').filter(Boolean);
/** CLS=ann:paladin gives them another class. */
const CLS = { ann: 'warrior', bea: 'ranger', cal: 'mage', ...Object.fromEntries((process.env.CLS || '').split(',').filter(Boolean).map((x) => x.split(':'))) };
const LOOK = { ann: { skin: 1, hair: 1, style: 2, tunic: 0, beard: false }, bea: { skin: 2, hair: 3, style: 1, tunic: 2, beard: false }, cal: { skin: 0, hair: 2, style: 0, tunic: 3, beard: true } };
const { chromium, devices } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld, open, hello } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const { encode } = await import(`${ROOT}/server/protocol.js`);
const { ARENAS, ARENA_CENTRE, arenaBlocked, arenaById } = await import(`${ROOT}/src/data/arenas.js`);
const { xpForLevel } = await import(`${ROOT}/src/data/gathering.js`);
const LEVEL = Object.fromEntries((process.env.LEVEL || '').split(',').filter(Boolean).map((x) => x.split(':')));
/** What a hunter of the level asked for has trained: told to World 1, and to their own page. */
const trained = (who) => Object.fromEntries(['strength', 'agility', 'stamina', 'attack', 'defense', 'spirit'].map((s) => [s, xpForLevel(Number(LEVEL[who]) || 20, s)]));
const raise = (who, id) => { const s = srv.world.players.get(id); for (const [stat, xp] of Object.entries(trained(who))) s[`${stat}Xp`] = xp; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let next = null;
/** The next match is fought in this coliseum (its id), so each can be looked at in turn. */
const pick = (id) => { next = ARENAS.findIndex((a) => a.id === id); };
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { fs: { strict: false }, host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const [every, callMs, restMs, waitMs] = (process.env.CUP || '').split(',').map((s) => Number(s) * 1000 || undefined);
const srv = await startWorld({ pvpCup: { every, callMs, restMs, waitMs }, pvpLevelOf: undefined, ...(process.env.MONSTERS ? {} : { monsters: [] }), tickMs: 50, pvpCountdownMs: Number(process.env.COUNT || 9000), allowedOrigins: [`http://127.0.0.1:${PORT}`], arenaRandom: () => (next === null || next < 0 ? Math.random() : (next + 0.5) / ARENAS.length) });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pages = {};
async function hunter(who) {
  const ctx = await browser.newContext(PHONES.includes(who) ? { ...devices['iPhone 13'] } : { viewport: { width: 480, height: 270 }, deviceScaleFactor: Number(process.env.SCALE || 1) });
  const page = await ctx.newPage();
  const logs = [];
  page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message} ${String(e.stack).split('\n')[1] || ''}`));
  page.on('console', (m) => { if (m.type() === 'error') logs.push(`error ${m.text()}`); });
  await page.addInitScript((token) => {
    localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1');
    localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token }));
  }, who);
  await page.goto(`http://127.0.0.1:${PORT}/play/?debug=1&server=${encodeURIComponent(srv.url)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.evaluate(() => window.__game.playAsGuest());
  await page.evaluate(async ({ name, cls, look }) => {
    const g = window.__game;
    (await import('/src/systems/saveio.js')).freezeSaves(false);
    g.progress.sessionOnly = false;
    if (!g.roster.chars.length) g.roster.create({ name, look, classId: cls });
    const c = g.roster.chars[0]; c.name = name; g.charSelect.selectedId = c.id; g.enterWorld(c);
  }, { name: who[0].toUpperCase() + who.slice(1), cls: CLS[who] || 'warrior', look: LOOK[who] || LOOK.ann });
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
  await page.evaluate((token) => localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token })), who);
  await page.evaluate(async () => { const g = window.__game; history.replaceState({}, '', `${location.pathname}${location.search}&mmo=1`); g.hud.closePanel?.(); await g.ensureOnlineClient(); });
  await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held, null, { timeout: 120000 });
  // The live site boots with friends and parties online; a debug page has to be told once it is.
  await page.evaluate(async () => { const g = window.__game; g.social?.uiOff?.(); g.social = null; (await import('/src/social/index.js')).attachSocial(g, '?mmo=1'); });
  await page.evaluate(() => {
    window.__frames = [];
    window.__game.mmo.ws.addEventListener('message', (e) => { try { const m = JSON.parse(e.data); if (/^(pvp|finder|error)/.test(m.type)) window.__frames.push(m); } catch { /* not JSON */ } });
  });
  raise(who, await page.evaluate((xp) => {
    const g = window.__game;
    for (const [id, n] of Object.entries(xp)) if (n > g.progress.xp(id)) g.progress.addXp(id, n - g.progress.xp(id), { raw: true });
    return g.mmo.you.id;
  }, trained(who)));
  pages[who] = { page, logs };
  console.log(who, 'is online');
}

/** A hunter with no screen: signs up, says yes, walks and strikes as told. */
const bots = {};
async function bot(who) {
  const ws = await open(srv.url, { origin: `http://127.0.0.1:${PORT}` });
  const b = bots[who] = { ws, frames: [], match: null, send: (type, data = {}) => ws.send(encode(type, data)) };
  ws.on('message', (raw) => {
    const m = JSON.parse(String(raw));
    if (/^(pvp|finder|error)/.test(m.type)) b.frames.push(m);
    if (m.type === 'pvp_match_found') setTimeout(() => b.send('pvp_confirm', { proposal_id: m.proposal_id, accept: true }), b.wait ?? 600);
    if (m.type === 'pvp_match_start') b.match = m;
    if (m.type === 'pvp_match_end') b.match = null;
  });
  const w = await hello(ws, who, { name: who[0].toUpperCase() + who.slice(1) });
  b.id = w.you.id;
  raise(who, b.id);
  return b;
}
const session = (id) => srv.world.players.get(id) || [...srv.world.players.values()].find((p) => p.name?.toLowerCase() === id);
/** Stand a fighter somewhere, on World 1's side; browsers are moved by their own hunter. */
const stand = (who, lx, lz, yaw = 0) => { const s = session(who); Object.assign(s, { x: ARENA_CENTRE.x + lx, z: ARENA_CENTRE.z + lz, y: ARENA_CENTRE.y, yaw }); srv.world.dirty.add(s.id); };

/** Stand-ins that walk at whoever is nearest on the other team and strike, until told to stop. Names in `idle` only stand. */
let brains = null;
const fightOn = (idle = []) => {
  clearInterval(brains);
  brains = setInterval(() => {
    for (const [who, b] of Object.entries(bots)) {
      const s = b.match && srv.world.players.get(b.id);
      if (!s || idle.includes(who) || s.pvpDead || (s.hp ?? 0) <= 0) continue;
      const foes = b.match.fighters.filter((f) => f.team !== b.match.team).map((f) => srv.world.players.get(f.id)).filter((f) => f && !f.pvpDead && f.hp > 0);
      const foe = foes.sort((p, q) => Math.hypot(p.x - s.x, p.z - s.z) - Math.hypot(q.x - s.x, q.z - s.z))[0];
      if (!foe) continue;
      const d = Math.hypot(foe.x - s.x, foe.z - s.z);
      const yaw = Math.atan2(foe.x - s.x, foe.z - s.z);
      b.n = (b.n || 0) + 1;
      if (d < 2.4) {
        if (b.n % 9 === 0) { b.send('pvp_attack', { target_id: foe.id }); b.send('move', { x: s.x, y: s.y, z: s.z, yaw, move: 0, anim: 'attack', attack_u: 0.3, held: 'iron_sword' }); }
        continue;
      }
      // Round whatever is in the way: the first turn off the straight line that is open ground.
      for (const turn of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
        const x = s.x + Math.sin(yaw + turn) * 0.5;
        const z = s.z + Math.cos(yaw + turn) * 0.5;
        if (arenaBlocked(arenaById(b.match.arena), x, z, 0.45)) continue;
        b.send('move', { x, y: s.y, z, yaw: yaw + turn, move: 1, anim: 'run', held: 'iron_sword' });
        break;
      }
    }
  }, 110);
};
const restNow = () => clearInterval(brains);

const body = (req) => new Promise((r) => { let s = ''; req.on('data', (d) => { s += d; }); req.on('end', () => r(s)); });
const AsyncFunction = (async () => {}).constructor;
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const P = pages[u.searchParams.get('who') || WHO[0]];
  if (!P) { res.statusCode = 503; res.end('"not here yet"'); return; }
  try {
    let out;
    if (u.pathname === '/eval') out = await P.page.evaluate(`(async () => { const g = window.__game; ${await body(req)} })()`);
    else if (u.pathname === '/world') out = await new AsyncFunction('srv', 'bots', 'bot', 'pick', 'sleep', 'session', 'stand', 'pages', 'fightOn', 'restNow', await body(req))(srv, bots, bot, pick, sleep, session, stand, pages, fightOn, restNow);
    else if (u.pathname === '/logs') out = P.logs;
    else if (u.pathname === '/shot') {
      const w = Number(u.searchParams.get('w') || 1280);
      const h = Number(u.searchParams.get('h') || 720);
      await P.page.setViewportSize({ width: w, height: h });
      await sleep(Number(u.searchParams.get('wait') || 900));
      await P.page.screenshot({ path: u.searchParams.get('file'), type: 'jpeg', quality: 86, timeout: 60000 });
      if (!u.searchParams.get('keep') && !PHONES.includes(u.searchParams.get('who'))) await P.page.setViewportSize({ width: 480, height: 270 });
      out = 'ok';
    }
    res.end(JSON.stringify(out ?? null));
  } catch (err) { res.statusCode = 500; res.end(String(err.stack || err).slice(0, 1500)); }
}).listen(PORT + 1, '127.0.0.1');
await Promise.all(WHO.map(hunter));
console.log('ready');
