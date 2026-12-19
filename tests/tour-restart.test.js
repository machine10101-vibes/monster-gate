/**
 * iPad Safari and Brave restart a tab whose memory peaks, with no error to catch. On the owner's iPad the landing
 * loaded, showed for a second and went back to the Gate loader: the tour (the game's world in a frame, at High)
 * is the landing's heaviest part. Pinned here: a landing that ended while its tour loaded or ran is noticed on the
 * next load, which reports it and starts the tour light; a light tour that went the same way is not started by
 * itself again; leaving the page normally is not a restart; and the tour frame never reloads itself for a build.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { mountTour, readTourRun, TOUR_HEAVY_DAYS, TOUR_HEAVY_KEY, TOUR_RUN_KEY, tourTooHeavy } from '../src/site/tour.js';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

function storage(start = {}) {
  const data = new Map(Object.entries(start));
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
  };
}

function page(store) {
  const cls = () => { const set = new Set(); return { add: (...c) => c.forEach((x) => set.add(x)), remove: (...c) => c.forEach((x) => set.delete(x)), contains: (c) => set.has(c) }; };
  const el = (tag) => {
    const parts = new Map();
    const node = {
      tag, classList: cls(), style: {}, attrs: {}, hidden: false, listeners: {}, parentNode: null, children: [], textContent: '',
      setAttribute(k, v) { this.attrs[k] = v; },
      addEventListener(t, fn) { this.listeners[t] = fn; },
      querySelector(sel) { if (!parts.has(sel)) parts.set(sel, el(sel)); return parts.get(sel); },
      appendChild(c) { c.parentNode = this; this.children.push(c); },
      insertBefore(c) { c.parentNode = this; this.children.unshift(c); },
      remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((x) => x !== this); this.parentNode = null; },
    };
    if (tag === 'iframe') node.contentWindow = {};
    return node;
  };
  const hero = el('header');
  const stage = el('div');
  const root = { documentElement: el('html'), getElementById: (id) => ({ hero, 'hero-stage': stage }[id]), createElement: el };
  const on = {};
  const win = {
    location: { origin: 'https://x' },
    sessionStorage: store,
    addEventListener: (t, fn) => { (on[t] ||= []).push(fn); },
    removeEventListener: (t, fn) => { on[t] = (on[t] || []).filter((f) => f !== fn); },
  };
  const frames = () => stage.children.filter((c) => c.tag === 'iframe');
  const say = (type) => (on.message || []).forEach((fn) => fn({ origin: 'https://x', source: frames()[0].contentWindow, data: { type } }));
  const fire = (type) => (on[type] || []).forEach((fn) => fn({}));
  const loader = () => stage.children.find((c) => c.className === 'hero-tour-load');
  return { root, hero, stage, win, frames, say, fire, loader };
}

const opts = (p, extra = {}) => ({ win: p.win, creepMs: 1e9, firstWordMs: 1e9, stallMs: 1e9, now: () => 100000, ...extra });

test('a landing that is left normally leaves no mark, and the next one starts the full tour', () => {
  const store = storage();
  const p = page(store);
  const tour = mountTour(p.root, opts(p));
  assert.equal(p.frames()[0].src, '/play/?embed=tour');
  assert.equal(tour.lite, false);
  assert.deepEqual(readTourRun(store), { stage: 'loading', lite: false, t: 100000 }, 'marked while it loads');
  p.say('mg-tour-ready');
  assert.equal(readTourRun(store).stage, 'live', 'and while it runs');
  p.fire('pagehide');
  assert.equal(readTourRun(store), null, 'a link, a reload or the back/forward cache is not a restart');
  tour.stop();

  const next = page(store);
  let told = null;
  const again = mountTour(next.root, opts(next, { onRestart: (r) => { told = r; } }));
  assert.equal(next.frames()[0].src, '/play/?embed=tour');
  assert.equal(told, null);
  again.stop();
});

test('a landing that ended while its tour ran: the next load reports it and starts the tour light', () => {
  const store = storage({ [TOUR_RUN_KEY]: JSON.stringify({ stage: 'live', lite: false, t: 91000 }) });
  const p = page(store);
  let told = null;
  const tour = mountTour(p.root, opts(p, { onRestart: (r) => { told = r; } }));
  assert.deepEqual(told, { stage: 'live', lite: false, t: 91000, secs: 9 });
  assert.equal(tour.lite, true);
  assert.equal(p.frames()[0].src, '/play/?embed=tour&lite=1');
  assert.equal(readTourRun(store).lite, true, 'the mark now says the light tour runs');
  // Its retries stay light.
  p.say('mg-tour-failed');
  assert.equal(p.frames()[0].src, '/play/?embed=tour&lite=1&try=1');
  p.say('mg-tour-ready');
  assert.ok(p.hero.classList.contains('has-tour'));
  tour.stop();
});

test('the light tour went the same way: no tour by itself, the way in is offered, Try again still works', () => {
  const store = storage({ [TOUR_RUN_KEY]: JSON.stringify({ stage: 'loading', lite: true, t: 99000 }) });
  const p = page(store);
  let told = null;
  const tour = mountTour(p.root, opts(p, { onRestart: (r) => { told = r; } }));
  assert.equal(told.lite, true);
  assert.equal(p.frames().length, 0, 'no frame: it would restart the page again');
  assert.ok(p.hero.classList.contains('tour-stuck'));
  const loader = p.loader();
  assert.equal(loader.querySelector('b').textContent, 'The Gate is not opening');
  assert.equal(loader.querySelector('small').textContent, 'The 3D tour is too heavy for this device.');
  assert.equal(loader.querySelector('.hero-tour-actions').hidden, false);
  assert.equal(readTourRun(store), null, 'nothing runs, so nothing is marked');
  loader.querySelector('.hero-tour-retry').listeners.click();
  assert.equal(p.frames()[0].src, '/play/?embed=tour&lite=1', 'the visitor may still ask for the light tour');
  tour.stop();
});

test('without storage (private mode) the tour starts as before', () => {
  const p = page(null);
  p.win.sessionStorage = undefined;
  const tour = mountTour(p.root, opts(p));
  assert.equal(p.frames()[0].src, '/play/?embed=tour');
  assert.equal(readTourRun({ getItem: () => '{bad' }), null);
  tour.stop();
});

test('the landing tells World 1 of a restart through the page guard', () => {
  const boot = read('src/site/boot.js');
  assert.match(boot, /onRestart: \(run\) => win\.__mgLandingGuard\?\.note\?\.\('tour-restart', \{ stage: run\.stage, lite: !!run\.lite, secs: run\.secs \}\)/);
  const page = read('index.html');
  assert.match(page, /w\.__mgLandingGuard = \{ recover: recover, attempt: attempt, freshUrl: freshUrl, note: note \};/);
  assert.match(page, /var body = \{ note: 'landing-' \+ kind, build: mine \};/);
});

test('the light tour is Low with the light renderer; the full tour stays High', () => {
  const main = read('src/main.js');
  assert.match(main, /this\.tourLite = Showcase\.liteTour\(\);\s*this\.showcaseHigh = Showcase\.embedded\(\) && !this\.tourLite;/);
  assert.match(main, /this\.lightBoot = this\.showcaseHigh \? false : \(this\.tourLite \|\| bootQuality\.light\);/);
  assert.match(main, /this\.quality = this\.showcaseHigh \? defaultQuality\(\) : \(this\.tourLite \? \{ \.\.\.qualityById\('low'\) \} : bootQuality\.quality\);/);
});

test('the tour frame never reloads itself for a newer build', () => {
  const main = read('src/main.js');
  assert.match(main, /syncPublishedBuild\(\) \{[\s\S]{0,260}if \(this\.buildCheckBusy \|\| inTourFrame\) return;/);
  assert.match(main, /watchPublishedBuild\(\) \{\s*if \(this\.buildWatchTimer \|\| typeof window === 'undefined' \|\| inTourFrame\) return;/);
});

test('the device remembers that the full tour restarted a page, so later visits start light from the first', () => {
  const store = storage({ [TOUR_RUN_KEY]: JSON.stringify({ stage: 'live', lite: false, t: 97000 }) });
  const memory = storage();
  const p = page(store);
  const tour = mountTour(p.root, opts(p, { memory }));
  assert.deepEqual(JSON.parse(memory.data.get(TOUR_HEAVY_KEY)), { t: 100000 });
  p.fire('pagehide');
  tour.stop();

  // A later visit, in a new tab: no restart mark, but the device remembers.
  const fresh = storage();
  const later = page(fresh);
  let told = null;
  const again = mountTour(later.root, opts(later, { memory, onRestart: (r) => { told = r; }, now: () => 100000 + 86400000 }));
  assert.equal(later.frames()[0].src, '/play/?embed=tour&lite=1');
  assert.equal(told, null, 'nothing restarted this time: nothing to report');
  again.stop();

  // A restart under the light tour is not remembered as more than that.
  const lightStore = storage({ [TOUR_RUN_KEY]: JSON.stringify({ stage: 'live', lite: true, t: 99000 }) });
  const other = storage();
  const q = page(lightStore);
  const t3 = mountTour(q.root, opts(q, { memory: other }));
  assert.equal(other.data.has(TOUR_HEAVY_KEY), false);
  t3.stop();
});

test('the memory lasts TOUR_HEAVY_DAYS, then the full tour is tried again', () => {
  const memory = storage({ [TOUR_HEAVY_KEY]: JSON.stringify({ t: 1000 }) });
  assert.equal(tourTooHeavy(memory, 1000 + (TOUR_HEAVY_DAYS * 86400000) - 1), true);
  assert.equal(tourTooHeavy(memory, 1000 + TOUR_HEAVY_DAYS * 86400000), false);
  assert.equal(tourTooHeavy(storage({ [TOUR_HEAVY_KEY]: 'nope' }), 5), false);
  assert.equal(tourTooHeavy(null, 5), false);
  const p = page(storage());
  const tour = mountTour(p.root, opts(p, { memory, now: () => 1000 + TOUR_HEAVY_DAYS * 86400000 }));
  assert.equal(p.frames()[0].src, '/play/?embed=tour');
  tour.stop();
});
