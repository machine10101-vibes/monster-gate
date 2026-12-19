import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const require = createRequire('/home/user/monster-gate/');
const { chromium, devices } = require('playwright');
const S = process.env.SCRATCH; // a folder holding ipad/serve.mjs and site-new (a build with VITE_BUILD_ID=abc1234)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch();
const look = (page) => page.evaluate(() => {
  const el = document.querySelector('.hero-tour-load'); const r = el?.getBoundingClientRect();
  return {
    url: location.pathname + location.search,
    booted: !!window.__mgLandingBooted,
    hero: document.getElementById('hero').className,
    bar: el ? { shown: getComputedStyle(el).opacity !== '0' && getComputedStyle(el).display !== 'none', top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight, text: el.innerText.replace(/\s+/g, ' ').trim(), buttons: !el.querySelector('.hero-tour-actions').hidden } : null,
    frames: document.querySelectorAll('iframe.hero-tour').length,
  };
});
let failed = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); if (!ok) failed += 1; };
for (const mode of (process.env.MODES || 'fresh,stale-once,stale-always').split(',')) {
  const srv = spawn('node', [`${S}/ipad/serve.mjs`, `${S}/site-new`, '4402'], { env: { ...process.env, MODE: mode }, stdio: 'inherit' });
  await sleep(700);
  const ctx = await browser.newContext({ ...devices['iPad Pro 11 landscape'] });
  const page = await ctx.newPage();
  console.log(`\n== ${mode}`);
  await page.goto('http://127.0.0.1:4402/', { waitUntil: 'domcontentloaded' });
  await sleep(600);
  await sleep(mode === 'stale-always' ? 22000 : 14000);
  const end = await look(page);
  const log = await (await fetch('http://127.0.0.1:4402/__log')).json();
  console.log('   end:', JSON.stringify(end));
  console.log('   server:', log.filter((l) => !/^404 \/(site|brand)/.test(l)).join(' | ').slice(0, 900));
  if (mode === 'fresh') {
    check('the page boots and frames the tour', end.booted && end.frames === 1);
    check('no reload, no report', log.filter((l) => /^(STALE|CURRENT) /.test(l)).length === 1 && !log.some((l) => l.startsWith('REPORT')));
  } else if (mode === 'stale-once') {
    check('the stale copy is replaced by the current page', log.some((l) => l.startsWith('STALE /')) && log.some((l) => /^CURRENT \/\?fresh=1\.abc1234/.test(l)));
    check('which then boots and frames the tour', end.booted && end.frames === 1 && end.bar?.shown !== undefined);
    check('and the address is clean again', end.url === '/', end.url);
    check('World 1 is told once', log.filter((l) => l.startsWith('REPORT')).length === 1, log.find((l) => l.startsWith('REPORT'))?.slice(0, 200));
  } else {
    const loads = log.filter((l) => /^STALE \/\?fresh=/.test(l));
    check('two reloads, no more', loads.length === 2 && end.url === '/?fresh=2.abc1234', loads.join(' , '));
    check('then it says so and offers the way in', !end.booted && /tour-stuck/.test(end.hero) && end.bar?.shown && end.bar.buttons && /not opening/i.test(end.bar.text), JSON.stringify(end.bar));
    await page.screenshot({ path: `${S}/ipad/stale-always-after.png`, timeout: 120000 });
    const before = log.length;
    await page.click('.hero-tour-retry');
    await sleep(1500);
    const log2 = await (await fetch('http://127.0.0.1:4402/__log')).json();
    check('Try again loads the page afresh', log2.slice(before).some((l) => /^STALE \/\?fresh=0\./.test(l)), log2.slice(before).filter((l) => /^STALE/.test(l)).join(' , '));
  }
  await ctx.close();
  srv.kill();
  await sleep(300);
}
{
  // With scripts off entirely, the page is only its own markup and styles: the bar must already be there.
  const srv = spawn('node', [`${S}/ipad/serve.mjs`, `${S}/site-new`, '4402'], { env: { ...process.env, MODE: 'fresh' }, stdio: 'inherit' });
  await sleep(700);
  const ctx = await browser.newContext({ ...devices['iPad Pro 11 landscape'], javaScriptEnabled: false });
  const page = await ctx.newPage();
  console.log('\n== no script at all');
  await page.goto('http://127.0.0.1:4402/', { waitUntil: 'load' });
  await sleep(500);
  const bar = await page.locator('#hero-tour-load').boundingBox();
  const vis = await page.locator('#hero-tour-load').isVisible();
  check('the bar is in the page itself, under the Gate, before any script', vis && bar && bar.y > 834 * 0.6 && bar.y + bar.height <= 834, JSON.stringify(bar));
  await page.screenshot({ path: `${S}/ipad/bar-before-script.png`, timeout: 120000 });
  await ctx.close(); srv.kill();
}
await browser.close();
console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
