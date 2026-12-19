/**
 * The landing page must never sit on a pulsing Gate with no loader and nothing loading.
 * That happened to a copy of the page from before the latest publish: its stylesheet kept its name, so the Gate
 * drew, but its three scripts had been renamed and the old files removed, so no script ran (reported from an iPad).
 * Three parts are pinned here: the loader is in the page itself, the page's inline guard reloads a copy whose
 * scripts are missing (and says so when that does not help), and a publish keeps the previous build's files.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const page = read('index.html');
const guardSource = (() => {
  const at = page.indexOf('// Landing guard.');
  assert.ok(at > 0, 'the page has its guard');
  const open = page.lastIndexOf('<script>', at);
  return page.slice(open + '<script>'.length, page.indexOf('</script>', at));
})();

/** A page to run the guard in: just enough window and document, with the calls it makes written down. */
function guardPage({ search = '', build = 'aaa1111', latest = 'bbb2222', versionFails = false, world = '' } = {}) {
  const made = (tag = 'div') => {
    const classes = new Set();
    const parts = new Map();
    const node = {
      tag, textContent: '', hidden: true, listeners: {},
      classList: { add: (c) => classes.add(c), contains: (c) => classes.has(c) },
      querySelector(sel) { if (!parts.has(sel)) parts.set(sel, made(sel)); return parts.get(sel); },
      addEventListener(type, fn) { this.listeners[type] = fn; },
    };
    return node;
  };
  const hero = made('header');
  const loader = made('div');
  const timers = [];
  const listeners = {};
  const fetched = [];
  const replaced = [];
  let reloads = 0;
  const win = {
    location: {
      pathname: '/', search, hash: '', origin: 'https://monstergate.online',
      replace: (url) => replaced.push(url),
      reload: () => { reloads += 1; },
    },
    navigator: { userAgent: 'test iPad' },
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    addEventListener: (type, fn) => { listeners[type] = fn; },
    fetch: (url, opts = {}) => {
      fetched.push({ url: String(url), opts });
      if (String(url).startsWith('/version.json')) {
        if (versionFails) return Promise.reject(new Error('offline'));
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ build: latest }) });
      }
      return Promise.resolve({ ok: true });
    },
  };
  const doc = {
    readyState: 'complete',
    querySelector: (sel) => (sel === 'meta[name="mg-build"]' ? { getAttribute: () => build } : null),
    getElementById: (id) => ({ hero, 'hero-tour-load': loader }[id] || null),
    addEventListener() {},
  };
  const source = guardSource.replace("'%VITE_WORLD_URL%'", JSON.stringify(world || '%VITE_WORLD_URL%'));
  vm.runInNewContext(source, { window: win, document: doc, Date, JSON, Number, String, encodeURIComponent });
  const settle = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
  const missing = (url = 'https://monstergate.online/assets/index-OLD.js', el = { tagName: 'SCRIPT', type: 'module' }) => listeners.error({ target: { ...el, src: url, href: url } });
  return { win, hero, loader, timers, listeners, fetched, replaced, settle, missing, reloads: () => reloads };
}

test('the loader is in the page itself, under the Gate, before any script has arrived', () => {
  assert.match(page, /<header class="hero tour-loading" id="hero">/);
  assert.match(page, /<div class="hero-tour-load" id="hero-tour-load" role="status">\s*<b>Opening the Gate<\/b><i><u><\/u><\/i><small>Loading the 3D tour<\/small>\s*<span class="hero-tour-actions" hidden>\s*<button type="button" class="btn play hero-tour-retry">Try again<\/button>\s*<a class="btn ghost hero-tour-enter" href="\/play\/">Enter the Gate<\/a>/);
  assert.ok(page.indexOf('id="hero-tour-load"') > page.indexOf('class="hero-loadgate"'), 'inside the hero stage, after the Gate');
  // Like the Gate, it waits for the site styles, so it is never seen as bare text in a corner.
  assert.match(page, /\.hero-tour-load\{display:none\}<\/style>/);
  assert.match(read('src/site/site.css'), /\.hero-tour-load \{[^}]*display: grid;/);
});

test('the page script takes over the page\'s loader, and tells the guard it runs', async () => {
  const { mountTour } = await import('../src/site/tour.js');
  const el = (tag) => {
    const parts = new Map();
    const set = new Set();
    return {
      tag, style: {}, attrs: {}, hidden: false, listeners: {}, parentNode: null, children: [],
      classList: { add: (...c) => c.forEach((x) => set.add(x)), remove: (...c) => c.forEach((x) => set.delete(x)), contains: (c) => set.has(c) },
      setAttribute(k, v) { this.attrs[k] = v; },
      addEventListener(t, fn) { this.listeners[t] = fn; },
      querySelector(sel) { if (!parts.has(sel)) parts.set(sel, el(sel)); return parts.get(sel); },
      appendChild(c) { c.parentNode = this; this.children.push(c); },
      insertBefore(c) { c.parentNode = this; this.children.unshift(c); },
      remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((x) => x !== this); this.parentNode = null; },
    };
  };
  const hero = el('header');
  const stage = el('div');
  const own = el('div');
  stage.appendChild(own);
  let created = 0;
  const root = {
    documentElement: el('html'),
    getElementById: (id) => ({ hero, 'hero-stage': stage, 'hero-tour-load': own }[id]),
    createElement: (tag) => { if (tag !== 'iframe') created += 1; return el(tag); },
  };
  const win = { location: { origin: 'https://x' }, addEventListener() {}, removeEventListener() {} };
  const tour = mountTour(root, { win, creepMs: 1e9 });
  assert.equal(created, 0, 'no second loader is made');
  assert.equal(stage.children.filter((c) => c === own).length, 1, 'the page\'s loader stays, once');
  assert.equal(stage.children[0].tag, 'iframe', 'the tour frame goes in before it');
  assert.ok(own.querySelector('.hero-tour-retry').listeners.click, 'its Try again button is wired');
  tour.stop();

  const boot = read('src/site/boot.js');
  assert.match(boot, /const tour = mountTour\(root, \{ win \}\);\s*\/\/[^\n]*\n\s*win\.__mgLandingBooted = true;/);
  assert.match(boot, /searchParams\.delete\('fresh'\)/, 'the guard\'s mark leaves the address once the page runs');
  assert.match(boot, /safely\(\(\) => mountCountdown\(/, 'the countdown cannot stop the tour from mounting');
  assert.match(boot, /safely\(\(\) => mountSignup\(/, 'nor can the account form');
});

test('the guard is inline and comes before the page\'s own script', () => {
  assert.match(page, /<meta name="mg-build" content="__MG_BUILD__" \/>/);
  assert.ok(page.indexOf('// Landing guard.') < page.indexOf('src="/src/site/boot.js"'));
  assert.doesNotMatch(guardSource, /=>|\bconst\b|\blet\b|`/, 'plain old script: it must run where newer syntax does not');
  // `fresh` must stay on the landing: the keys that move a visitor to /play/ do not include it.
  assert.doesNotMatch(page.slice(0, page.indexOf('// Landing guard.')), /'fresh'/);
});

test('a copy of the page whose scripts are gone fetches the current page', async () => {
  const p = guardPage({ search: '?ref=ABCD' });
  p.missing();
  await p.settle();
  assert.ok(p.fetched.some((f) => f.url.startsWith('/version.json?t=') && f.opts.cache === 'no-store'));
  assert.ok(p.fetched.some((f) => f.url === '/' && f.opts.cache === 'reload'), 'past the browser\'s stored copy');
  assert.deepEqual(p.replaced, ['/?ref=ABCD&fresh=1.bbb2222'], 'once, with the visitor\'s referral kept');
  assert.equal(p.loader.querySelector('small').textContent, 'Fetching the latest version');
  p.missing('https://monstergate.online/assets/cloud-OLD.js');
  p.timers.forEach((t) => t.fn());
  await p.settle();
  assert.equal(p.replaced.length, 1, 'one reload per load, however many files are missing');
});

test('a stylesheet or preload of the page counts; a picture or another site\'s file does not', async () => {
  const css = guardPage();
  css.missing('https://monstergate.online/assets/index-OLD.css', { tagName: 'LINK', rel: 'stylesheet' });
  await css.settle();
  assert.equal(css.replaced.length, 1);
  for (const [url, el] of [
    ['https://monstergate.online/site/boss.jpg', { tagName: 'IMG' }],
    ['https://monstergate.online/brand/loading.mp4', { tagName: 'SOURCE' }],
    ['https://elsewhere.example/x.js', { tagName: 'SCRIPT', type: 'module' }],
    ['https://monstergate.online/assets/old.js', { tagName: 'SCRIPT', type: '' }],
  ]) {
    const p = guardPage();
    p.missing(url, el);
    await p.settle();
    assert.deepEqual(p.replaced, [], url);
    assert.equal(p.fetched.length, 0, url);
  }
});

test('after two reloads it stops, says so and offers the way in', async () => {
  const second = guardPage({ search: '?fresh=1.bbb2222' });
  second.missing();
  await second.settle();
  assert.deepEqual(second.replaced, ['/?fresh=2.bbb2222']);

  const p = guardPage({ search: '?fresh=2.bbb2222' });
  p.missing();
  await p.settle();
  p.timers.forEach((t) => t.fn());
  assert.deepEqual(p.replaced, [], 'no third reload');
  assert.ok(p.hero.classList.contains('tour-stuck') && p.hero.classList.contains('tour-loading'));
  assert.equal(p.loader.querySelector('b').textContent, 'The Gate is not opening');
  assert.equal(p.loader.querySelector('small').textContent, 'This page could not finish loading.');
  assert.equal(p.loader.querySelector('.hero-tour-actions').hidden, false);
  // Try again starts the count over.
  p.loader.querySelector('.hero-tour-retry').listeners.click();
  assert.equal(p.replaced.length, 1);
  assert.match(p.replaced[0], /^\/\?fresh=0\.\d+$/);
  // Once the page's own script runs, the button is its: the guard leaves it alone.
  p.win.__mgLandingBooted = true;
  p.loader.querySelector('.hero-tour-retry').listeners.click();
  assert.equal(p.replaced.length, 1);
});

test('a page whose script runs is left alone', async () => {
  const p = guardPage();
  p.win.__mgLandingBooted = true;
  p.missing();
  p.timers.forEach((t) => t.fn());
  await p.settle();
  assert.deepEqual(p.replaced, []);
  assert.equal(p.fetched.length, 0);
  assert.equal(p.hero.classList.contains('tour-stuck'), false);
});

test('a script that never starts: a stale page is fetched again, a current one says so without reloading', async () => {
  const stale = guardPage();
  const watch = stale.timers.find((t) => t.ms === 25000);
  assert.ok(watch, 'the guard watches for the page script to start');
  watch.fn();
  await stale.settle();
  assert.deepEqual(stale.replaced, ['/?fresh=1.bbb2222']);

  const current = guardPage({ build: 'bbb2222' });
  current.timers.find((t) => t.ms === 25000).fn();
  await current.settle();
  current.timers.forEach((t) => t.fn());
  assert.deepEqual(current.replaced, [], 'loading the same page again would only restart a slow download');
  assert.ok(current.hero.classList.contains('tour-stuck'));
  assert.equal(current.loader.querySelector('.hero-tour-actions').hidden, false);
});

test('with no word on the latest build it still tries again, then stops', async () => {
  const p = guardPage({ versionFails: true });
  p.missing();
  await p.settle();
  assert.deepEqual(p.replaced, ['/?fresh=1.aaa1111']);
  assert.equal(p.loader.querySelector('small').textContent, 'Trying again');
});

test('World 1\'s log is told once, with the build, the file and the browser', async () => {
  const p = guardPage({ world: 'wss://world.example/' });
  p.missing();
  p.missing('https://monstergate.online/assets/visit-OLD.js');
  await p.settle();
  const posts = p.fetched.filter((f) => f.url === 'https://world.example/client-error');
  assert.equal(posts.length, 1);
  assert.equal(posts[0].opts.method, 'POST');
  assert.deepEqual(JSON.parse(posts[0].opts.body), {
    note: 'landing-missing', what: 'https://monstergate.online/assets/index-OLD.js', error: '', build: 'aaa1111', latest: 'bbb2222', attempt: 0, ua: 'test iPad',
  });
  const quiet = guardPage();
  quiet.missing();
  await quiet.settle();
  assert.equal(quiet.fetched.some((f) => /client-error/.test(f.url)), false, 'no World 1 address in the build: nothing is sent');
});

test('restored whole from the back/forward cache while still broken, the page starts over', () => {
  const p = guardPage();
  p.listeners.pageshow({ persisted: false });
  assert.equal(p.reloads(), 0);
  p.listeners.pageshow({ persisted: true });
  assert.equal(p.reloads(), 1);
  p.win.__mgLandingBooted = true;
  p.listeners.pageshow({ persisted: true });
  assert.equal(p.reloads(), 1, 'a running page handles this itself (src/site/boot.js)');
});

test('a publish keeps the previous build\'s files for one more publish', () => {
  const pages = read('.github/workflows/publish-pages.yml');
  const keep = pages.indexOf('previous_dir="$RUNNER_TEMP/monster-gate-previous-assets"');
  const wipe = pages.indexOf('find "$publish_dir" -mindepth 1 -maxdepth 1 ! -name .git');
  const list = pages.indexOf('cp "$build_files" "$publish_dir/assets/.build-files"');
  const back = pages.indexOf('if [ ! -e "$publish_dir/assets/$name" ]; then cp -a "$file" "$publish_dir/assets/$name"; fi');
  assert.ok(keep > 0 && keep < wipe, 'the last build\'s files are set aside before the site is replaced');
  assert.ok(wipe < list && list < back, 'then this build is listed and the last one\'s files are put back');
  assert.match(pages, /done < "\$publish_dir\/assets\/\.build-files"/, 'only the last build\'s own files: two builds at most');
  assert.doesNotMatch(pages, /\bcp -[a-z]*n[a-z]* /, 'no cp -n: newer coreutils fail the step on a skipped file');
});
