// iPad memory check: the landing starts light on a device that remembers a full-tour restart; the game page marks
// what it does, reports a restart, and offers Low graphics on its title screen (only the player's tap lowers them).
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const require = createRequire('/home/user/monster-gate/');
const { chromium, devices } = require('playwright');
const S = process.env.SCRATCH;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (name, ok, more = '') => { if (!ok) failed += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${more ? '  ' + more : ''}`); };
const srv = spawn('node', [`${S}/ipad/serve.mjs`, `${S}/site-new`, '4402'], { env: { ...process.env, MODE: 'fresh' }, stdio: 'inherit' });
await sleep(700);
const browser = await chromium.launch();
const reports = async () => (await (await fetch('http://127.0.0.1:4402/__log')).json()).filter((l) => l.startsWith('REPORT')).map((l) => JSON.parse(l.slice(7)));
const until = async (page, fn, ms = 150000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await page.evaluate(fn).catch(() => false)) return true; await sleep(1500); } return false; };

console.log('\n== landing on a device that remembers a full-tour restart');
{
  const ctx = await browser.newContext({ ...devices['iPad Pro 11'] });
  await ctx.addInitScript(() => localStorage.setItem('mg-tour-heavy', JSON.stringify({ t: Date.now() - 3600000 })));
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:4402/', { waitUntil: 'domcontentloaded' });
  await sleep(3000);
  const src = await page.evaluate(() => document.getElementById('hero-tour')?.getAttribute('src'));
  check('a new visit starts the light tour from the first', src === '/play/?embed=tour&lite=1', src);
  check('no restart report: nothing restarted', !(await reports()).some((r) => r.note === 'landing-tour-restart'));
  await ctx.close();
}
console.log('\n== game page: normal load');
{
  const ctx = await browser.newContext({ ...devices['iPad Pro 11'] });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:4402/play/', { waitUntil: 'domcontentloaded' });
  const titled = await until(page, () => JSON.parse(sessionStorage.getItem('mg-play-run') || '{}').stage === 'title');
  const run = await page.evaluate(() => JSON.parse(sessionStorage.getItem('mg-play-run') || 'null'));
  check('the title screen marks its stage with the renderer\'s size and counts', titled && run.q === 'high' && run.dpr > 0 && /^\d+x\d+$/.test(run.px) && run.tex >= 0, JSON.stringify(run));
  check('no offer and no report on a normal load', await page.locator('#crash-note').isHidden() && !(await reports()).some((r) => r.note === 'play-restart'));
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })));
  check('leaving the page clears the mark', await page.evaluate(() => sessionStorage.getItem('mg-play-run') === null));
  await ctx.close();
}
console.log('\n== game page after a restart while entering the world');
{
  const ctx = await browser.newContext({ ...devices['iPad Pro 11'] });
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    sessionStorage.setItem('mg-play-run', JSON.stringify({ stage: 'entering', t: Date.now() - 4000, q: 'high', dpr: 2, px: '1668x2388', tex: 180, geo: 820, calls: 300 }));
  });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:4402/play/', { waitUntil: 'domcontentloaded' });
  const shown = await until(page, () => { const el = document.getElementById('crash-note'); return !!el && !el.classList.contains('hidden') && el.offsetHeight > 0; });
  check('the title screen offers Low graphics', shown);
  const r = (await reports()).find((x) => x.note === 'play-restart');
  check('World 1 is told what the page was doing', !!r && r.stage === 'entering' && r.q === 'high' && r.secs >= 4 && r.build === 'abc1234' && r.px === '1668x2388', JSON.stringify(r));
  const before = await page.evaluate(() => window.__game?.quality?.id);
  check('nothing is lowered until the player taps', before === 'high', before);
  if (!process.env.NO_SHOT) await page.screenshot({ path: `${S}/ipad/crash-offer.png`, timeout: 120000 }).catch((e) => console.log('screenshot:', e.message));
  // A script click: Playwright's own click waits on the software-rendered page's frames for minutes here.
  await page.evaluate(() => document.getElementById('crash-low').click());
  await sleep(800);
  const after = await page.evaluate(() => ({ q: window.__game?.quality?.id, saved: localStorage.getItem('mg-quality'), hidden: document.getElementById('crash-note').classList.contains('hidden') }));
  check('Use Low graphics sets and keeps Low, and the offer goes', after.q === 'low' && after.saved === 'low' && after.hidden, JSON.stringify(after));
  await ctx.close();
}
await browser.close();
srv.kill();
console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
