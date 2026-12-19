// Landing tour restart check: a normal load, a load after a page that ended while its tour ran, and after the light
// tour went the same way. Serves a frozen build (site-new) with serve.mjs, as an iPad.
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
const state = (page) => page.evaluate(() => {
  const f = document.getElementById('hero-tour');
  let inner = null;
  try { const g = f?.contentWindow?.__game; inner = g ? { quality: g.quality?.id, light: !!g.lightBoot, high: !!g.showcaseHigh, lite: !!g.tourLite } : null; } catch {}
  return {
    src: f?.getAttribute('src') || null,
    hero: document.getElementById('hero').className,
    note: document.querySelector('#hero-tour-load small')?.textContent,
    run: sessionStorage.getItem('mg-tour-run'),
    inner,
  };
});
async function open(seed) {
  const ctx = await browser.newContext({ ...devices['iPad Pro 11 landscape'] });
  if (seed) {
    await ctx.addInitScript((run) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      sessionStorage.setItem('mg-tour-run', JSON.stringify({ ...run, t: Date.now() - 8000 }));
    }, seed);
  }
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:4402/', { waitUntil: 'domcontentloaded' });
  return { ctx, page };
}
async function untilLive(page, ms = 180000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const s = await state(page);
    if (/has-tour/.test(s.hero)) return s;
    await sleep(2000);
  }
  return state(page);
}
const reports = async () => (await (await fetch('http://127.0.0.1:4402/__log')).json()).filter((l) => l.startsWith('REPORT')).map((l) => JSON.parse(l.slice(7)));

console.log('\n== normal load');
{
  const { ctx, page } = await open(null);
  await sleep(3000);
  const loading = await state(page);
  check('the full tour is framed', loading.src === '/play/?embed=tour', loading.src);
  check('marked while it loads', JSON.parse(loading.run || '{}').stage === 'loading', loading.run);
  const live = await untilLive(page);
  check('it goes live at High', /has-tour/.test(live.hero) && live.inner?.quality === 'high' && live.inner.high && !live.inner.light, JSON.stringify(live));
  check('marked while it runs', JSON.parse(live.run || '{}').stage === 'live', live.run);
  await page.goto('about:blank');
  check('no report for a normal load', (await reports()).length === 0);
  await ctx.close();
}
console.log('\n== after a page that ended while its tour ran');
{
  const { ctx, page } = await open({ stage: 'live', lite: false });
  await sleep(3000);
  const s = await state(page);
  check('the light tour is framed', s.src === '/play/?embed=tour&lite=1', s.src);
  const live = await untilLive(page);
  check('it goes live at Low with the light renderer', /has-tour/.test(live.hero) && live.inner?.quality === 'low' && live.inner.light && live.inner.lite && !live.inner.high, JSON.stringify(live.inner));
  const r = (await reports()).find((x) => x.note === 'landing-tour-restart');
  check('World 1 is told, with the stage and the device', !!r && r.stage === 'live' && r.lite === false && r.secs >= 8 && r.build === 'abc1234' && r.dpr > 0 && /x/.test(r.screen), JSON.stringify(r));
  await page.screenshot({ path: `${S}/ipad/light-tour-live.png`, timeout: 120000 }).catch((e) => console.log('screenshot:', e.message));
  await ctx.close();
}
console.log('\n== after the light tour went the same way');
{
  const { ctx, page } = await open({ stage: 'loading', lite: true });
  await sleep(4000);
  const s = await state(page);
  check('no tour by itself', s.src === null && /tour-stuck/.test(s.hero), JSON.stringify(s));
  check('it says why and offers the way in', s.note === 'The 3D tour is too heavy for this device.' && await page.locator('.hero-tour-actions').isVisible(), s.note);
  await page.screenshot({ path: `${S}/ipad/too-heavy.png`, timeout: 120000 }).catch((e) => console.log('screenshot:', e.message));
  await page.click('.hero-tour-retry');
  await sleep(1500);
  check('Try again frames the light tour', (await state(page)).src === '/play/?embed=tour&lite=1');
  await ctx.close();
}
await browser.close();
srv.kill();
console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
