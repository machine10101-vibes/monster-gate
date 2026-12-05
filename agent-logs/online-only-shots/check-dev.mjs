/**
 * Online-only checks (b) and (c), under the vite dev server.
 *   node agent-logs/online-only-shots/check-dev.mjs local    (c) developer-only local hunt
 *   node agent-logs/online-only-shots/check-dev.mjs online   (b) join a LOCAL World 1, drop it, hold
 *
 * (b) uses server/tests/lib/helpers.js startWorld (in-memory, test tokens) and never touches the
 * live world or database.
 */
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const MODE = process.argv[2] || 'local';
const PORT = MODE === 'online' ? 4319 : MODE === 'account' ? 4320 : 4318;
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);

const errors = [];
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  ${detail}` : ''}`); };

const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, server: { host: '127.0.0.1', port: PORT, strictPort: true } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let srv = null;

async function openHunter({ token = null, name = 'Dev', query = '?debug=1' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGEERROR', e.message); });
  page.on('console', (m) => { if (m.type() === 'error') console.log('console.error', m.text().slice(0, 200)); });
  await page.addInitScript((token) => {
    localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1');
    if (token) localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token }));
  }, token);
  await page.goto(`http://127.0.0.1:${PORT}/${query}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  const noGuestButton = await page.evaluate(() => !document.querySelector('#btn-guest, #pick-solo, #cs-play-solo'));
  check('dev server page has no guest / solo button either', noGuestButton);
  const ret = await page.evaluate(() => window.__game.playAsGuest());
  check('window.__game.playAsGuest() works under the vite dev server', ret === true, `returned ${ret}`);
  await page.evaluate((name) => {
    const g = window.__game;
    if (!g.roster.chars.length) g.roster.create({ name, look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; c.name = name; g.charSelect.selectedId = c.id; g.enterWorld(c);
  }, name);
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
  return { ctx, page };
}

const snap = (page) => page.evaluate(() => {
  const g = window.__game, p = g.player;
  return {
    time: +g.time.toFixed(3),
    pos: [+p.pos.x.toFixed(2), +p.pos.z.toFixed(2)],
    state: p.state,
    hp: p.hp,
    progress: JSON.stringify(g.progress.data),
    monsters: g.monsters.map((m) => `${m.serverId || m.kind || ''}:${Math.round(m.hp)}:${m.x.toFixed(1)},${m.z.toFixed(1)}`).join('|'),
    status: g.worldView?.status || '',
    held: !!g.worldHold?.held,
    holdKind: g.worldHold?.state?.kind,
    card: document.getElementById('world-hold') ? document.getElementById('world-hold').innerText.replace(/\s+/g, ' ').trim() : '',
    pill: document.getElementById('world-mode-pill')?.dataset.mode,
    hudInert: !!document.getElementById('hud')?.inert,
    panelInert: !!document.getElementById('panel')?.inert,
    camp: !!g.charSelect?.active,
    started: !!g.started,
  };
});

try {
  if (MODE === 'local') {
    const { page } = await openHunter({ name: 'Devlin' });
    const a = await snap(page);
    check('local hunt is not held (dev-only local hunt)', a.started && !a.held && a.status === '');
    // Move: hold W for a moment.
    await page.keyboard.down('KeyW');
    await page.waitForFunction((t0) => window.__game.time > t0 + 0.8, a.time, { timeout: 120000 });
    await page.keyboard.up('KeyW');
    const b = await snap(page);
    check('move: the hunter walked', Math.hypot(b.pos[0] - a.pos[0], b.pos[1] - a.pos[1]) > 0.3, `${a.pos} -> ${b.pos}`);
    // Attack once.
    const swung = await page.evaluate(() => { const g = window.__game, p = g.player; if (p.state !== 'attack') p.setState('idle'); p.tryAttack(g.items[g.sel]); return p.state; });
    check('attack: one swing started', swung === 'attack', `state ${swung}`);
    await page.waitForFunction((t0) => window.__game.time > t0 + 1.2, b.time, { timeout: 120000 });
    await page.screenshot({ path: `${HERE}/dev-local-hunt.png` });
    check('zero page errors', errors.length === 0, errors.join(' | '));
  } else if (MODE === 'account') {
    // The account path through start(): a plain URL (no mmo=1) and a remembered 'offline' mode.
    // Supabase and the Gate Pass check are not reachable here, so the harness builds the roster
    // with the dev entry, then swaps in an email wallet with the membership gate already passed
    // and performs enterWorld's character binding by hand. start() and everything after it
    // (requireWorldOne, the URL mark, ensureOnlineClient, the hold) run unmodified.
    const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
    srv = await startWorld({ tickMs: 50, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
    const ctx = await browser.newContext({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGEERROR', e.message); });
    await page.addInitScript(() => {
      localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1');
      localStorage.setItem('mg-world-mode', 'offline');
    });
    await page.goto(`http://127.0.0.1:${PORT}/?server=${encodeURIComponent(srv.url)}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
    const bind = (token) => page.evaluate((token) => {
      const g = window.__game;
      if (!g.roster) g.playAsGuest();
      if (!g.roster.chars.length) g.roster.create({ name: 'Annacct', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
      const c = g.roster.chars[0];
      if (token) localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token }));
      else localStorage.removeItem('monster-gate-account-session');
      g.wallet = { kind: 'email', address: 'acct:harness', userId: 'harness', email: 'ann@harness.test' };
      g.membershipGatePassed = true;
      g.cloudSyncing = false;
      g.character = c;
      g.progress.useCharacter(g.roster.charKey(c.id));
      g.rebindFromProgress();
      g.net.name = c.name;
      g.charSelect.close();
      return g.start();
    }, token);

    // No session token: sign-in, not a hunt.
    await bind(null);
    await page.waitForTimeout(1500);
    const so = await page.evaluate(() => ({ started: !!window.__game.started, title: !document.getElementById('title').classList.contains('hidden'), form: !document.getElementById('account-panel').classList.contains('hidden'), search: location.search, mode: localStorage.getItem('mg-world-mode') }));
    // The harness wallet still says "signed in", so the title shows its signed-in line and Sign out (openAccount is
    // unchanged account code); a real signed-out visitor has no wallet and gets the sign-in buttons (check-prod.mjs).
    check('no session token: start() refuses, returns to the title screens, no hunt starts', !so.started && so.title && !/mmo=1/.test(so.search), JSON.stringify(so));
    await page.screenshot({ path: `${HERE}/dev-account-no-token-signin.png` });
    await page.evaluate(() => { window.__game.closeAccount(); document.getElementById('title').classList.add('hidden'); });

    // With a session token: the plain URL becomes a World 1 URL and the hunt waits for World 1.
    await bind('ann');
    const first = await page.evaluate(() => ({ started: !!window.__game.started, search: location.search, held: window.__game.worldHold.sync(), status: window.__game.worldView?.status || '' }));
    check('start() marked the URL for World 1 and holds the hunt until it answers', first.started && /(^|[?&])mmo=1/.test(first.search) && (first.held || first.status === 'online'), JSON.stringify(first));
    await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held, null, { timeout: 120000 });
    const on = await snap(page);
    const you = await page.evaluate(() => ({ you: window.__game.mmo?.you?.name, guest: window.__game.mmo?.you?.guest, mode: localStorage.getItem('mg-world-mode'), social: window.__game.social?.mode }));
    check("remembered 'offline' + plain URL: the hunter is on World 1", on.status === 'online' && on.pill === 'online' && you.guest === false && you.mode === 'online', JSON.stringify(you));
    await page.waitForFunction((t0) => window.__game.time > t0 + 0.5, on.time, { timeout: 120000 });
    await page.screenshot({ path: `${HERE}/dev-account-joined.png` });
    check('zero page errors', errors.length === 0, errors.join(' | '));
  } else {
    const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
    srv = await startWorld({ tickMs: 50, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
    const { page } = await openHunter({ token: 'ann', name: 'Annhold', query: `?debug=1&server=${encodeURIComponent(srv.url)}` });
    // Hand the dev hunt to World 1: mark the URL and mount the client (the flow a signed-in hunter gets from enterWorld).
    await page.evaluate(async () => { const g = window.__game; history.replaceState({}, '', `${location.pathname}${location.search}&mmo=1`); g.hud.closePanel?.(); await g.ensureOnlineClient(); });
    await page.waitForFunction(() => window.__game?.worldView?.status === 'online', null, { timeout: 120000 });
    await page.waitForFunction(() => !window.__game.worldHold.held, null, { timeout: 60000 });
    const on = await snap(page);
    check('hunter joined World 1 (worldView.status online, hunt running)', on.status === 'online' && !on.held && on.pill === 'online', JSON.stringify({ status: on.status, held: on.held, pill: on.pill }));
    const t1 = on.time;
    await page.waitForFunction((t0) => window.__game.time > t0 + 0.5, t1, { timeout: 120000 });
    check('while online the game steps', true);
    await page.screenshot({ path: `${HERE}/dev-online-joined.png` });

    // World 1 goes away mid-hunt.
    const worldPort = srv.port;
    await srv.close();
    srv = null;
    await page.waitForFunction(() => window.__game.worldHold.held && window.__game.worldView.status !== 'online', null, { timeout: 120000 });
    const h0 = await snap(page);
    // Try to play through the hold: walk, swing, and wait.
    await page.keyboard.down('KeyW');
    // Real player input only (mouse and keys): attack clicks, evade, skills, hotbar, talk, menu keys.
    for (const [x, y] of [[40, 330], [600, 330], [320, 340], [20, 20]]) await page.mouse.click(x, y);
    for (const key of ['Space', 'KeyZ', 'KeyV', 'Digit1', 'Digit2', 'KeyF', 'KeyB', 'KeyM', 'KeyI', 'KeyE', 'Enter', 'Escape']) await page.keyboard.press(key);
    await page.mouse.click(40, 330);
    await page.waitForTimeout(9000);
    await page.keyboard.up('KeyW');
    await page.waitForFunction(() => !!document.getElementById('world-hold'), null, { timeout: 60000 });
    const h1 = await snap(page);
    console.log('held status :', h1.status, '| kind', h1.holdKind, '| pill', h1.pill);
    console.log('hold card   :', h1.card);
    check('connection lost: hunt is held behind the reconnect card', h1.held && /Connection lost/.test(h1.card) && /held/.test(h1.card) && /Reconnect now/.test(h1.card) && /Leave hunt/.test(h1.card));
    check('held: game clock did not advance in 9 s', h1.time === h0.time, `${h0.time} -> ${h1.time}`);
    check('held: hunter did not move with W held down', h1.pos[0] === h0.pos[0] && h1.pos[1] === h0.pos[1], `${h0.pos} -> ${h1.pos}`);
    const p0 = JSON.parse(h0.progress), p1 = JSON.parse(h1.progress);
    const changed = [...new Set([...Object.keys(p0), ...Object.keys(p1)])].filter((k) => JSON.stringify(p0[k]) !== JSON.stringify(p1[k]));
    for (const k of changed) console.log(`progress.${k}: ${JSON.stringify(p0[k]).slice(0, 160)} -> ${JSON.stringify(p1[k]).slice(0, 160)}`);
    check('held: progress (XP, gold, bag, kills, quests) is byte-identical', h1.progress === h0.progress, changed.join(','));
    check('held: monsters did not move or lose HP', h1.monsters === h0.monsters);
    check('held: HUD and panels take no input', h1.hudInert && h1.panelInert);
    await page.screenshot({ path: `${HERE}/dev-online-held.png` });

    // World 1 comes back on the same address: the hold lifts by itself and the hunt goes on.
    const { verifyToken } = await import(`${ROOT}/server/tests/lib/helpers.js`);
    const { createWorldServer } = await import(`${ROOT}/server/world.js`);
    const { openPersistence } = await import(`${ROOT}/server/store.js`);
    srv = await createWorldServer({ port: worldPort, persist: await openPersistence({ memory: true }), tickMs: 50, memory: true, verifyToken, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
    await page.click('#world-hold .wh-retry');
    await page.waitForFunction(() => window.__game.worldView.status === 'online' && !window.__game.worldHold.held, null, { timeout: 120000 });
    const r0 = await snap(page);
    await page.waitForFunction((t0) => window.__game.time > t0 + 0.5, r0.time, { timeout: 120000 });
    const r1 = await snap(page);
    check('World 1 back: hold lifted, card gone, game steps again', r1.status === 'online' && !r1.held && !r1.card && !r1.hudInert && r1.time > h1.time, `${h1.time} -> ${r1.time}`);
    await page.screenshot({ path: `${HERE}/dev-online-resumed.png` });
    await srv.close();
    srv = null;
    await page.waitForFunction(() => !!document.getElementById('world-hold'), null, { timeout: 120000 });

    // Leave hunt: back to the hunter camp, not into a local hunt.
    await page.click('#world-hold .wh-leave');
    await page.waitForFunction(() => !window.__game.started, null, { timeout: 60000 });
    await page.waitForTimeout(1500);
    const out = await snap(page);
    check('Leave hunt returns to the hunter camp and ends the hold', !out.started && out.camp && !out.held && !out.card, JSON.stringify({ started: out.started, camp: out.camp, held: out.held }));
    await page.screenshot({ path: `${HERE}/dev-online-left.png` });
    check('zero page errors', errors.length === 0, errors.join(' | '));
  }
} finally {
  await browser.close();
  await vite.close();
  if (srv) await srv.close();
}
console.log(failed ? `\n${failed} check(s) FAILED` : `\nall ${MODE} checks passed`);
process.exit(failed ? 1 : 0);
