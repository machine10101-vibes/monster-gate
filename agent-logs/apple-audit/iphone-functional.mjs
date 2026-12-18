// Functional check on emulated iPhones and an iPad, against a local World 1.
// Every action is a real touch (CDP touch events), not a game API call:
// title scroll, stick move, attack, evade, quest tracker, talking to a village NPC,
// bag and options panels, and sound coming back after iOS suspends it.
// Run: node agent-logs/apple-audit/iphone-functional.mjs   (OUT=dir for screenshots)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const ROOT = new URL('../../', import.meta.url).pathname.replace(/\/$/, '');
const OUT = process.env.OUT || '/tmp/iphone-functional';
mkdirSync(OUT, { recursive: true });
const PORT = 4351;
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium, devices } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const MAC_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
const want = (process.argv[2] || 'all').split(',');
const DEV = [
  ['iphone-se-land', devices['iPhone SE landscape'], 'ann'],
  ['iphone-15-land', devices['iPhone 15 Pro landscape'], 'bea'],
  ['iphone-15max-land', devices['iPhone 15 Pro Max landscape'], 'cal'],
  ['ipad-pro-land', { ...devices['iPad Pro 11 landscape'], userAgent: MAC_UA }, 'dan'],
].filter(([n]) => want.includes('all') || want.includes(n));

let failed = 0;
const check = (dev, name, ok, detail = '') => { if (!ok) failed += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  [${dev}] ${name}${detail ? `  ${detail}` : ''}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const srv = await startWorld({ monsters: [], tickMs: 50, tokens: ['ann', 'bea', 'cal', 'dan'], allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

try {
  for (const [dev, preset, token] of DEV) {
    const ctx = await browser.newContext({ ...preset, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
    await page.addInitScript(() => { localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1'); });
    const cdp = await ctx.newCDPSession(page);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
    const tap = async (x, y, hold = 60) => { await touch('touchStart', [[x, y]]); await wait(hold); await touch('touchEnd', []); };
    const center = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); if (!r.width) return null; return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
    const tapSel = async (sel, hold) => { const c = await center(sel); if (!c) return false; await tap(c[0], c[1], hold); return true; };
    const swipe = async (x, y0, y1, steps = 14) => { await touch('touchStart', [[x, y0]]); for (let i = 1; i <= steps; i++) await touch('touchMove', [[x, y0 + ((y1 - y0) * i) / steps]]); await touch('touchEnd', []); };
    try {
      await page.goto(`http://127.0.0.1:${PORT}/play/?debug=1&server=${encodeURIComponent(srv.url)}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
      await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 300000 });
      await wait(1500);
      const W = await page.evaluate(() => [innerWidth, innerHeight]);
      check(dev, 'the page runs as iOS with touch', await page.evaluate(() => document.body.classList.contains('ios') && document.body.classList.contains('touch')));

      // Title: Create an account reachable, scrolling the card with a finger if needed.
      const btnBottom = () => page.evaluate(() => document.getElementById('btn-account-create').getBoundingClientRect().bottom);
      if ((await btnBottom()) > W[1]) await swipe(W[0] / 2, W[1] * 0.75, W[1] * 0.25);
      await wait(400);
      check(dev, 'title: Create an account is on screen (scrolling the card if needed)', (await btnBottom()) <= W[1], `bottom ${Math.round(await btnBottom())} / ${W[1]}`);

      // Enter the world as a hunter and join World 1.
      await page.evaluate(() => window.__game.playAsGuest());
      await page.evaluate((name) => { const g = window.__game; if (!g.roster.chars.length) g.roster.create({ name, look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' }); const c = g.roster.chars[0]; c.name = name; g.charSelect.selectedId = c.id; g.enterWorld(c); }, `Ios${token}`);
      await page.waitForFunction(() => window.__game?.started, null, { timeout: 300000 });
      await wait(3000);
      await page.evaluate(() => document.querySelectorAll('button').forEach((b) => { if (/Skip tutorial/.test(b.textContent)) b.click(); }));
      await page.evaluate((t) => localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: t })), token);
      await page.evaluate(async () => { const g = window.__game; history.replaceState({}, '', `${location.pathname}${location.search}&mmo=1`); g.hud.closePanel?.(); await g.ensureOnlineClient(); });
      await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held, null, { timeout: 120000 });
      check(dev, 'joined World 1 signed in', await page.evaluate(() => window.__game.mmo.you.guest === false));
      await page.evaluate(() => { const g = window.__game; g.__states = []; const o = g.player.setState.bind(g.player); g.player.setState = (s, ...a) => { g.__states.push(s); return o(s, ...a); }; });
      const sess = () => [...srv.world.players.values()].find((p) => p.name === `Ios${token}`);

      // Stick: a finger held low on the left walks the hunter, and World 1 sees it.
      const p0 = await page.evaluate(() => [window.__game.player.pos.x, window.__game.player.pos.z]);
      const s0 = { x: sess()?.x, z: sess()?.z };
      const sx = Math.round(W[0] * 0.16), sy = Math.round(W[1] * 0.72);
      await touch('touchStart', [[sx, sy]]);
      for (let i = 1; i <= 8; i++) await touch('touchMove', [[sx, sy - i * 7]]);
      await wait(1800);
      const stickSeen = await page.evaluate(() => window.__game.input.stick.id !== null);
      await touch('touchEnd', []);
      await wait(1500);
      const p1 = await page.evaluate(() => [window.__game.player.pos.x, window.__game.player.pos.z]);
      const moved = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      const s1 = { x: sess()?.x, z: sess()?.z };
      check(dev, 'stick: the touch grabbed the stick', stickSeen);
      check(dev, 'stick: the hunter walked', moved > 1, `moved ${moved.toFixed(2)}`);
      check(dev, 'stick: World 1 saw the move', Math.hypot(s1.x - s0.x, s1.z - s0.z) > 1, `server moved ${Math.hypot(s1.x - s0.x, s1.z - s0.z).toFixed(2)}`);

      // Attack and evade buttons.
      await page.evaluate(() => { window.__game.__states.length = 0; });
      await tapSel('#tb-attack', 250);
      await wait(700);
      check(dev, 'attack button swings', (await page.evaluate(() => window.__game.__states)).includes('attack'), JSON.stringify(await page.evaluate(() => window.__game.__states)));
      await wait(900);
      await page.evaluate(() => { window.__game.__states.length = 0; });
      await tapSel('#tb-evade');
      await wait(500);
      check(dev, 'evade button rolls', (await page.evaluate(() => window.__game.__states)).includes('roll'), JSON.stringify(await page.evaluate(() => window.__game.__states)));
      await wait(1200);

      // Quest tracker opens and closes with a tap.
      const qOpen = () => page.evaluate(() => document.getElementById('quest').classList.contains('open'));
      const q0 = await qOpen();
      await tapSel('#quest-toggle');
      await wait(400);
      const q1 = await qOpen();
      await tapSel('#quest-toggle');
      await wait(400);
      check(dev, 'quest tracker toggles with a tap', q1 !== q0 && (await qOpen()) === q0);

      // Village: walk up to Mira, tap Talk, tap through, take an offer if one shows.
      const j0 = await page.evaluate(() => JSON.stringify(window.__game.journal.state));
      await page.evaluate(() => { const g = window.__game; const n = g.ambient.npcs.find((x) => x.id === 'npc-guild'); g.player.pos.x = n.x; g.player.pos.z = n.z + 1.6; g.player.pos.y = g.world.heightAt(g.player.pos.x, g.player.pos.z); g.mmo.view?.emitMove?.(); });
      await page.waitForFunction(() => !document.getElementById('tb-talk').classList.contains('hidden'), null, { timeout: 10000 }).catch(() => {});
      const talkShown = await center('#tb-talk');
      check(dev, 'village: the Talk button shows beside Mira', !!talkShown);
      await tapSel('#tb-talk');
      await wait(700);
      const dlgOpen = await page.evaluate(() => !document.getElementById('dialog').classList.contains('hidden'));
      check(dev, 'village: tapping Talk opens Mira\'s dialog', dlgOpen, await page.evaluate(() => document.getElementById('dlg-name').textContent));
      await page.screenshot({ path: `${OUT}/${dev}-dialog.png` });
      for (let i = 0; i < 8; i++) {
        if (await page.evaluate(() => document.getElementById('dialog').classList.contains('hidden'))) break;
        const choice = await center('#dlg-choices:not(.hidden) .dlg-choice');
        if (choice) await tap(choice[0], choice[1]); else await tapSel('#dialog');
        await wait(500);
      }
      const dlgClosed = await page.evaluate(() => document.getElementById('dialog').classList.contains('hidden'));
      const j1 = await page.evaluate(() => JSON.stringify(window.__game.journal.state));
      check(dev, 'village: tapping through closes the dialog', dlgClosed);
      check(dev, 'quest progress: talking to Mira moved the journal on', j1 !== j0, await page.evaluate(() => window.__game.journal.tracker(window.__game.quest)?.text || JSON.stringify(window.__game.journal.tracker(window.__game.quest)).slice(0, 120)));

      // Bag and Settings from the menu buttons; options search is 16px (no iOS zoom).
      for (const [panel, label] of [['bag', 'Inventory'], ['settings', 'Settings > Options']]) {
        await tapSel(`.mbtn[data-panel="${panel}"]`);
        await wait(1200);
        const open = await page.evaluate(() => !document.getElementById('panel').classList.contains('hidden'));
        if (panel === 'settings') { await tapSel('#gm-options'); await wait(1200); }
        const rect = await page.evaluate(() => { const r = document.querySelector('#panel .panel-card').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); });
        const fit = rect[1] >= -1 && rect[3] <= W[1] + 1 && rect[0] >= -1 && rect[2] <= W[0] + 1;
        check(dev, `${label} opens from its button and fits the screen`, open && fit, `open ${open} card ${rect} screen ${W}`);
        await page.screenshot({ path: `${OUT}/${dev}-${panel}.png` });
        if (panel === 'settings') {
          const fs = await page.evaluate(() => { const e = document.querySelector('.opt-search'); return e ? getComputedStyle(e).fontSize : null; });
          check(dev, 'options search box is 16px (no iOS focus zoom)', fs === '16px', `${fs} panel ${await page.evaluate(() => window.__game.hud.panelId)}`);
        }
        await tapSel('#panel-close');
        await wait(600);
        check(dev, `${label} closes with its X`, await page.evaluate(() => document.getElementById('panel').classList.contains('hidden')));
      }

      // Sound: iOS suspends the context on lock; the next touch brings it back.
      await tap(W[0] * 0.6, W[1] * 0.3);
      await wait(300);
      const a0 = await page.evaluate(async () => { const c = window.__game.audio.ctx; if (!c) return 'none'; await c.suspend(); return c.state; });
      await tap(W[0] * 0.6, W[1] * 0.3);
      await wait(600);
      const a1 = await page.evaluate(() => window.__game.audio.ctx?.state);
      check(dev, 'sound comes back on the next touch after a suspend', a0 === 'suspended' && a1 === 'running', `${a0} -> ${a1}`);
      await page.screenshot({ path: `${OUT}/${dev}-hud.png` });
      check(dev, 'no page errors', errs.length === 0, errs.join(' | '));
    } catch (e) {
      check(dev, 'run finished', false, e.message.slice(0, 200));
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  await srv.close?.();
  await vite.close();
}
console.log(failed ? `FAILED ${failed}` : 'ALL PASS');
process.exit(failed ? 1 : 0);
