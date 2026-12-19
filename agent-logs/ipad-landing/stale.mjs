import { createRequire } from 'node:module';
const require = createRequire('/home/user/monster-gate/');
const { chromium, devices } = require('playwright');
const [url, out] = process.argv.slice(2);
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPad Pro 11 landscape'] });
const page = await ctx.newPage();
const bad = []; page.on('requestfailed', (r) => bad.push(r.url())); page.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(Number(process.env.WAIT || 6000));
const state = await page.evaluate(() => ({
  url: location.href,
  gate: getComputedStyle(document.querySelector('.hero-loadgate')).display,
  bar: (() => { const el = document.querySelector('.hero-tour-load'); if (!el) return null; const r = el.getBoundingClientRect(); return { opacity: getComputedStyle(el).opacity, top: Math.round(r.top), h: Math.round(r.height), text: el.innerText.replace(/\s+/g, ' ').trim() }; })(),
  frame: !!document.querySelector('iframe.hero-tour'),
  heroClass: document.getElementById('hero').className,
}));
console.log(JSON.stringify({ state, bad: bad.slice(0, 6), errs: errs.slice(0, 4) }, null, 1));
if (out) await page.screenshot({ path: out });
await browser.close();
