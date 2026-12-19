// iPad memory check: the landing starts light on a device that remembers a full-tour restart; the game page marks
// what it does, reports a restart, and asks in a pop-up before loading whether to use Low (only the tap lowers them).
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
async function game(seed, offer) {
  const ctx = await browser.newContext({ ...devices['iPad Pro 11'] });
  await ctx.addInitScript(({ seed, offer }) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    if (seed) sessionStorage.setItem('mg-play-run', JSON.stringify({ ...seed, t: Date.now() - 20000 }));
    if (offer) localStorage.setItem('mg-low-offer', JSON.stringify(offer));
  }, { seed, offer });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:4402/play/', { waitUntil: 'domcontentloaded' });
  return { ctx, page };
}
const popup = (page) => until(page, () => !!document.getElementById('low-gfx'), 60000);
console.log('\n== game page after a restart while it was still loading');
{
  const { ctx, page } = await game({ stage: 'boot' });
  check('the pop-up asks before anything is built', await popup(page) && await page.evaluate(() => !window.__game));
  check('the offer waits on the device until answered', await page.evaluate(() => !!localStorage.getItem('mg-low-offer')));
  if (!process.env.NO_SHOT) await page.screenshot({ path: `${S}/ipad/low-popup.png`, timeout: 120000 }).catch((e) => console.log('screenshot:', e.message));
  await page.evaluate(() => document.getElementById('low-gfx-low').click());
  const booted = await until(page, () => !!window.__game?.quality);
  const after = await page.evaluate(() => ({ q: window.__game?.quality?.id, light: !!window.__game?.lightBoot, saved: localStorage.getItem('mg-quality'), offer: localStorage.getItem('mg-low-offer'), popup: !!document.getElementById('low-gfx') }));
  check('Use Low graphics: the game is built at Low, saved as the player\'s choice, and the pop-up goes', booted && after.q === 'low' && after.saved === 'low' && after.offer === null && !after.popup, JSON.stringify(after));
  const reps = await reports();
  const restart = reps.find((x) => x.note === 'play-restart' && x.stage === 'boot');
  const answer = reps.find((x) => x.note === 'low-offer');
  check('World 1 is told of the restart and of the answer', !!restart && !!answer && answer.pick === 'low' && answer.stage === 'boot', JSON.stringify(answer));
  await ctx.close();
}
console.log('\n== an offer still waiting after its mark was written over');
{
  const { ctx, page } = await game(null, { stage: 'entering', t: Date.now() - 60000 });
  check('the pop-up still asks', await popup(page));
  await page.evaluate(() => document.getElementById('low-gfx-keep').click());
  const booted = await until(page, () => !!window.__game?.quality);
  const after = await page.evaluate(() => ({ q: window.__game?.quality?.id, offer: localStorage.getItem('mg-low-offer') }));
  check('Keep my graphics: High stays and the question is answered', booted && after.q === 'high' && after.offer === null, JSON.stringify(after));
  await ctx.close();
}
console.log('\n== an already-Low player is not asked');
{
  const ctx = await browser.newContext({ ...devices['iPad Pro 11'] });
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('mg-quality', 'low');
    localStorage.setItem('mg-quality-choice-v2', '1');
    sessionStorage.setItem('mg-play-run', JSON.stringify({ stage: 'world', t: Date.now() - 5000, q: 'low' }));
  });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:4402/play/', { waitUntil: 'domcontentloaded' });
  const booted = await until(page, () => !!window.__game?.quality);
  check('no pop-up, the game boots at Low', booted && !(await page.evaluate(() => !!document.getElementById('low-gfx'))) && (await page.evaluate(() => window.__game.quality.id)) === 'low');
  await ctx.close();
}
await browser.close();
srv.kill();
console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
