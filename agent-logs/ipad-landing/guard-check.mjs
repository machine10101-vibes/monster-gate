import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
const require = createRequire('/home/user/monster-gate/');
const { chromium, devices } = require('playwright');
const S = process.env.SCRATCH; // a folder holding ipad/serve.mjs and site-new (a build with VITE_BUILD_ID=abc1234 and MG_WORLD_URL=ws://127.0.0.1:4402)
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
for (const mode of (process.env.MODES || 'fresh,stale-once,stale-always,refuse-base,refuse-scripts').split(',')) {
  const srv = spawn('node', [`${S}/ipad/serve.mjs`, `${S}/site-new`, '4402'], { env: { ...process.env, MODE: mode }, stdio: 'inherit' });
  await sleep(700);
  const ctx = await browser.newContext({ ...devices['iPad Pro 11 landscape'] });
  const page = await ctx.newPage();
  console.log(`\n== ${mode}`);
  await page.goto('http://127.0.0.1:4402/', { waitUntil: 'domcontentloaded' });
  await sleep({ fresh: 9000, 'stale-once': 14000, 'stale-always': 24000, 'refuse-base': 14000, 'refuse-scripts': 40000 }[mode]);
  const end = await look(page);
  const log = await (await fetch('http://127.0.0.1:4402/__log')).json();
  const reports = log.filter((l) => l.startsWith('REPORT')).map((l) => JSON.parse(l.slice(7)));
  const loads = log.filter((l) => /^(STALE|CURRENT) \/\?fresh=/.test(l));
  console.log('   end:', JSON.stringify(end));
  console.log('   server:', log.filter((l) => !/^404 \/(site|brand)|^REPORT/.test(l)).join(' | ').slice(0, 700));
  if (reports[0]) console.log('   report:', JSON.stringify(reports[0]).slice(0, 900));
  if (mode === 'fresh') {
    check('the page boots from its module script and frames the tour', end.booted && end.frames === 1);
    check('no reload, no plain script, no report', log.filter((l) => /^(STALE|CURRENT) /.test(l)).length === 1 && !log.some((l) => /^(REPORT|CLASSIC)/.test(l)));
    // Both copies of the page script in one page (a module that is only slow): the second does nothing.
    await page.addScriptTag({ url: '/landing-classic.js' });
    await sleep(2500);
    const twice = await look(page);
    check('the plain script on top of a running page changes nothing', twice.booted && twice.frames === 1 && !/tour-stuck/.test(twice.hero), JSON.stringify(twice));
  } else if (mode === 'stale-once') {
    check('the stale copy is replaced by the current page', log.some((l) => l.startsWith('STALE /')) && log.some((l) => /^CURRENT \/\?fresh=1\.abc1234/.test(l)));
    check('which boots and frames the tour', end.booted && end.frames === 1);
    check('and the address is clean again', end.url === '/', end.url);
    check('World 1 is told once', reports.length === 1 && reports[0].note === 'landing-missing');
  } else if (mode === 'stale-always') {
    check('two reloads, no more', loads.length === 2, loads.join(' , '));
    check('then the plain script starts the page all the same', end.booted && end.frames === 1 && !/tour-stuck/.test(end.hero) && log.some((l) => l.startsWith('CLASSIC')), end.hero);
  } else if (mode === 'refuse-base') {
    check('no reload: the plain script starts the page', loads.length === 0 && log.some((l) => l.startsWith('CLASSIC')) && end.booted && end.frames === 1 && !/tour-stuck/.test(end.hero), `${end.hero} | ${end.bar?.text}`);
    const r = reports[0] || {};
    const base = (r.files || []).find((f) => /base-/.test(f.u));
    check('the report names the refused file and says the plain script worked', r.classic === 'ok' && !!base && !!base.e && (r.files || []).some((f) => f.s === 200) && !!r.imp && r.imp !== 'ok', JSON.stringify({ classic: r.classic, imp: r.imp, base }));
  } else {
    check('two reloads, no more', loads.length === 2, loads.join(' , '));
    check('then it says so and offers the way in', !end.booted && /tour-stuck/.test(end.hero) && end.bar?.shown && end.bar.buttons && /not opening/i.test(end.bar.text), JSON.stringify(end.bar));
    check('the last report says the plain script was refused too', reports.length >= 1 && reports[reports.length - 1].classic === 'refused', JSON.stringify(reports.map((r) => [r.attempt, r.classic])));
    await page.screenshot({ path: `${S}/ipad/stale-always-after.png`, timeout: 120000 });
  }
  if (mode === 'refuse-base') await page.screenshot({ path: `${S}/ipad/refused-file-recovered.png`, timeout: 120000 }).catch(() => {});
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
