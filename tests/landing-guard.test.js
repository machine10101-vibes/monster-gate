/**
 * The landing page must never sit on a pulsing Gate with no loader and nothing loading.
 * That happened to a copy of the page from before the latest publish: its stylesheet kept its name, so the Gate
 * drew, but its three scripts had been renamed and the old files removed, so no script ran (reported from an iPad).
 * Then the same iPad, on the current build, kept refusing one module file, so the page still never began.
 * Pinned here: the loader is in the page itself; the page's inline guard reloads a stale copy, starts a current
 * page from one plain script (/landing-classic.js) when its module script will not start, and says so when
 * neither helps; the report says what each file returned; and a publish keeps the previous build's files.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { chunkFileName, landingPreloads, LANDING_CLASSIC_FILE } from '../vite.config.js';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const page = read('index.html');
const guardSource = (() => {
  const at = page.indexOf('// Landing guard.');
  assert.ok(at > 0, 'the page has its guard');
  const open = page.lastIndexOf('<script>', at);
  return page.slice(open + '<script>'.length, page.indexOf('</script>', at));
})();

/**
 * A page to run the guard in: just enough window and document, with the calls it makes written down.
 * `classic` is what happens to the plain script: 'ok' (it starts the page), 'refused', 'no-start' or 'late'
 * (loads, and the page starts a moment after). `refuse` is a pattern of script files that will not load.
 */
function guardPage({ search = '', build = 'aaa1111', latest = 'bbb2222', versionFails = false, world = '', classic = 'refused', refuse = null } = {}) {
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
  const added = [];
  let reloads = 0;
  const entry = 'https://monstergate.online/assets/index-NEW.js';
  const win = {
    location: {
      pathname: '/', search, hash: '', origin: 'https://monstergate.online',
      replace: (url) => replaced.push(url),
      reload: () => { reloads += 1; },
    },
    navigator: { userAgent: 'test iPad' },
    URL,
    // import(): refused whenever any file of the page is.
    Function: function () { return () => (refuse ? Promise.reject(new TypeError('Importing a module script failed.')) : Promise.resolve({})); },
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    addEventListener: (type, fn) => { listeners[type] = fn; },
    fetch: (url, opts = {}) => {
      url = String(url);
      fetched.push({ url, opts });
      if (url.startsWith('/version.json')) {
        if (versionFails) return Promise.reject(new Error('offline'));
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ build: latest }) });
      }
      if (/\/assets\/.*\.js$/.test(url)) {
        if (refuse && refuse.test(url)) return Promise.reject(new TypeError('Load failed'));
        const body = /index-NEW/.test(url) ? 'import{t as e}from"./base-AAAA.js";import"./cloud-BBBB.js";go()' : 'export{}';
        return Promise.resolve({ ok: true, status: 200, headers: { get: () => 'text/javascript' }, text: () => Promise.resolve(body) });
      }
      return Promise.resolve({ ok: true });
    },
  };
  const doc = {
    readyState: 'complete',
    querySelector: (sel) => {
      if (sel === 'meta[name="mg-build"]') return { getAttribute: () => build };
      if (sel === 'script[type="module"][src]') return { src: entry };
      return null;
    },
    getElementById: (id) => ({ hero, 'hero-tour-load': loader }[id] || null),
    createElement: (tag) => ({ tag }),
    head: {
      appendChild(el) {
        added.push(el);
        if (classic === 'refused') { el.onerror(); return; }
        if (classic === 'ok') win.__mgLandingBooted = true;
        el.onload();
      },
    },
    addEventListener() {},
  };
  const source = guardSource.replace("'%VITE_WORLD_URL%'", JSON.stringify(world || '%VITE_WORLD_URL%'));
  vm.runInNewContext(source, { window: win, document: doc, Date, JSON, Number, String, encodeURIComponent });
  const settle = async () => { for (let i = 0; i < 80; i++) await Promise.resolve(); };
  const missing = (url = 'https://monstergate.online/assets/index-OLD.js', el = { tagName: 'SCRIPT', type: 'module' }) => listeners.error({ target: { ...el, src: url, href: url } });
  /** Run the timers set so far (a timer that sets another leaves it for the next call). */
  const tick = (ms) => timers.splice(0).filter((t) => ms == null || t.ms === ms).forEach((t) => t.fn());
  const posts = () => fetched.filter((f) => /\/client-error$/.test(f.url)).map((f) => JSON.parse(f.opts.body));
  return { win, hero, loader, timers, listeners, fetched, replaced, added, settle, missing, tick, posts, reloads: () => reloads };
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
  assert.match(boot, /const tour = mountTour\(root, \{[\s\S]{0,400}?\}\);\s*\/\/[^\n]*\n\s*win\.__mgLandingBooted = true;/);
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
  p.tick();
  await p.settle();
  assert.equal(p.replaced.length, 1, 'one reload per load, however many files are missing');
  assert.deepEqual(p.added, [], 'a stale page is not started from the current plain script: its markup may differ');
});

test('a stylesheet of the page counts; a preload, a picture or another site\'s file does not', async () => {
  const css = guardPage();
  css.missing('https://monstergate.online/assets/index-OLD.css', { tagName: 'LINK', rel: 'stylesheet' });
  await css.settle();
  assert.equal(css.replaced.length, 1);
  for (const [url, el] of [
    // A preload is a hint. The iPad reported one failing, and the first guard reloaded the page for it.
    ['https://monstergate.online/assets/rolldown-runtime-4tVxZq34.js', { tagName: 'LINK', rel: 'modulepreload' }],
    ['https://monstergate.online/site/boss.jpg', { tagName: 'IMG' }],
    ['https://monstergate.online/brand/loading.mp4', { tagName: 'SOURCE' }],
    ['https://elsewhere.example/x.js', { tagName: 'SCRIPT', type: 'module' }],
    ['https://monstergate.online/assets/old.js', { tagName: 'SCRIPT', type: '' }],
    ['https://monstergate.online/landing-classic.js?b=aaa1111', { tagName: 'SCRIPT', type: '' }],
  ]) {
    const p = guardPage();
    p.missing(url, el);
    await p.settle();
    assert.deepEqual(p.replaced, [], url);
    assert.equal(p.fetched.length, 0, url);
    assert.deepEqual(p.added, [], url);
  }
});

test('the current page, its module script refused: one plain script starts it, with no reload', async () => {
  const p = guardPage({ build: 'bbb2222', classic: 'ok', refuse: /base-/, world: 'wss://world.example' });
  p.missing('https://monstergate.online/assets/rolldown-runtime-4tVxZq34.js', { tagName: 'LINK', rel: 'modulepreload' });
  p.missing('https://monstergate.online/assets/index-NEW.js');
  await p.settle();
  assert.equal(p.added.length, 1);
  assert.equal(p.added[0].tag, 'script');
  assert.equal(p.added[0].src, '/landing-classic.js?b=bbb2222', 'the fixed address, marked with the build so a stored copy of an older one is not used');
  assert.equal(p.added[0].type, undefined, 'a plain script, not a module');
  p.tick();
  await p.settle();
  assert.deepEqual(p.replaced, [], 'the page runs: nothing is reloaded');
  assert.equal(p.hero.classList.contains('tour-stuck'), false);
  // And World 1's log says what this browser got for each file.
  const [sent, ...more] = p.posts();
  assert.equal(more.length, 0);
  assert.deepEqual(sent, {
    note: 'landing-missing', what: '/assets/index-NEW.js', error: '', build: 'bbb2222', latest: 'bbb2222', attempt: 0,
    seen: ['preload /assets/rolldown-runtime-4tVxZq34.js', 'script /assets/index-NEW.js'],
    files: [
      { u: '/assets/index-NEW.js', s: 200, t: 'text/javascript', n: 63, c: 200, cn: 63 },
      { u: '/assets/base-AAAA.js', e: 'Load failed', ce: 'Load failed' },
      { u: '/assets/cloud-BBBB.js', s: 200, t: 'text/javascript', n: 8, c: 200, cn: 8 },
    ],
    imp: 'Importing a module script failed.',
    classic: 'ok',
    ua: 'test iPad',
  });
  const fresh = p.fetched.filter((f) => /index-NEW\.js$/.test(f.url));
  assert.deepEqual(fresh.map((f) => f.opts.cache), ['no-store', undefined], 'each file is asked for fresh, then as the browser has it stored');
});

test('the plain script may start the page a moment after it loads', async () => {
  const p = guardPage({ build: 'bbb2222', classic: 'late', refuse: /base-/, world: 'wss://world.example' });
  p.missing('https://monstergate.online/assets/index-NEW.js');
  await p.settle();
  p.tick(100);
  p.tick(100);
  p.win.__mgLandingBooted = true;
  p.tick(100);
  p.tick();
  await p.settle();
  assert.equal(p.posts()[0].classic, 'ok');
  assert.deepEqual(p.replaced, []);
});

test('when the plain script will not start it either: two reloads, then it says so and offers the way in', async () => {
  const first = guardPage({ build: 'bbb2222', refuse: /\.js$/, world: 'wss://world.example' });
  first.missing('https://monstergate.online/assets/index-NEW.js');
  await first.settle();
  first.tick();
  await first.settle();
  assert.deepEqual(first.replaced, ['/?fresh=1.bbb2222']);
  assert.equal(first.loader.querySelector('small').textContent, 'Trying again');
  assert.equal(first.posts()[0].classic, 'refused');

  // The same for a page that is still stale after its reloads, and for a plain script that loads but never starts.
  for (const opts of [{ build: 'bbb2222', refuse: /\.js$/ }, {}, { build: 'bbb2222', classic: 'no-start' }]) {
    const p = guardPage({ search: '?fresh=2.bbb2222', ...opts });
    p.missing();
    await p.settle();
    for (let i = 0; i < 40; i++) p.tick(100);
    p.tick();
    await p.settle();
    assert.deepEqual(p.replaced, [], 'no third reload');
    assert.equal(p.added.length, 1, 'the plain script was tried');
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
  }

  const second = guardPage({ search: '?fresh=1.bbb2222' });
  second.missing();
  await second.settle();
  assert.deepEqual(second.replaced, ['/?fresh=2.bbb2222'], 'a stale page gets its second reload');
});

test('a stale page that stays stale is started from the plain script after its reloads', async () => {
  const p = guardPage({ search: '?fresh=2.bbb2222', classic: 'ok' });
  p.missing();
  await p.settle();
  p.tick();
  await p.settle();
  assert.equal(p.added.length, 1);
  assert.deepEqual(p.replaced, []);
  assert.equal(p.hero.classList.contains('tour-stuck'), false);
});

test('a page whose script runs is left alone', async () => {
  const p = guardPage();
  p.win.__mgLandingBooted = true;
  p.missing();
  p.tick();
  await p.settle();
  assert.deepEqual(p.replaced, []);
  assert.equal(p.fetched.length, 0);
  assert.deepEqual(p.added, []);
  assert.equal(p.hero.classList.contains('tour-stuck'), false);
});

test('a script that never starts: a stale page is fetched again; a current one is started from the plain script', async () => {
  const stale = guardPage();
  const watch = stale.timers.find((t) => t.ms === 25000);
  assert.ok(watch, 'the guard watches for the page script to start');
  watch.fn();
  await stale.settle();
  assert.deepEqual(stale.replaced, ['/?fresh=1.bbb2222']);

  const current = guardPage({ build: 'bbb2222', classic: 'ok' });
  current.timers.find((t) => t.ms === 25000).fn();
  await current.settle();
  current.tick();
  await current.settle();
  assert.equal(current.added.length, 1);
  assert.deepEqual(current.replaced, []);
  assert.equal(current.hero.classList.contains('tour-stuck'), false);

  const neither = guardPage({ build: 'bbb2222' });
  neither.timers.find((t) => t.ms === 25000).fn();
  await neither.settle();
  neither.tick();
  await neither.settle();
  assert.deepEqual(neither.replaced, [], 'loading the same page again would only restart a slow download');
  assert.ok(neither.hero.classList.contains('tour-stuck'));
  assert.equal(neither.loader.querySelector('.hero-tour-actions').hidden, false);
});

test('with no word on the latest build it still tries again, then stops', async () => {
  const p = guardPage({ versionFails: true });
  p.missing();
  await p.settle();
  p.tick();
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
    note: 'landing-missing', what: '/assets/index-OLD.js', error: '', build: 'aaa1111', latest: 'bbb2222', attempt: 0,
    seen: ['script /assets/index-OLD.js', 'script /assets/visit-OLD.js'], ua: 'test iPad',
  });
  assert.ok(posts[0].opts.body.length <= 4000, 'World 1 keeps 4096 characters of a report');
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

test('the build makes the plain script, and the landing links no preloads', async () => {
  assert.equal(LANDING_CLASSIC_FILE, 'landing-classic.js');
  assert.match(guardSource, /CLASSIC = '\/landing-classic\.js'/);
  const vite = read('vite.config.js');
  assert.match(vite, /format: 'iife', entryFileNames: LANDING_CLASSIC_FILE, inlineDynamicImports: true/);
  assert.match(vite, /input: resolve\(rootDir, 'src\/site\/boot\.js'\)/, 'the same script as the page\'s module');
  assert.match(vite, /the plain script must not use module syntax/, 'the build fails rather than publish a plain script that cannot run');
  assert.match(vite, /plugins: \[versionJsonPlugin\(BUILD_STAMP\), landingClassicPlugin\(\)\]/);

  const deps = ['assets/base-x.js', 'assets/cloud-y.js'];
  assert.deepEqual(landingPreloads(deps, '/repo/index.html', 'html'), [], 'a failed preload was the first thing the iPad reported');
  assert.deepEqual(landingPreloads(deps, '/repo/play/index.html', 'html'), deps, 'the game keeps its preloads');
  assert.deepEqual(landingPreloads(deps, '/repo/admin.html', 'html'), deps);
  assert.deepEqual(landingPreloads(deps, '/repo/src/main.js', 'js'), deps);

  assert.equal(chunkFileName({ name: 'rolldown-runtime' }), 'assets/base-[hash].js', 'the file the iPad refused gets a new address');
  assert.equal(chunkFileName({ name: 'cloud' }), 'assets/[name]-[hash].js');
});

test('the page script runs once, whichever copy arrives first', () => {
  // Both copies are this one file: the module the page links and the plain script the guard adds. (The browser
  // check in agent-logs/ipad-landing loads both in one page and counts one tour frame.)
  const boot = read('src/site/boot.js');
  const body = boot.slice(boot.indexOf('export async function bootLanding('));
  const once = body.indexOf("if (host.__mgLandingStarted) return { forwarded: false, tour: false, already: true };");
  assert.ok(once > 0, 'a second copy does nothing');
  assert.ok(body.indexOf('host.__mgLandingStarted = true;') > once);
  for (const first of ['forwardRootToPlay(', 'trackVisit(', 'mountCountdown(', 'mountSignup(', 'mountTour(']) {
    assert.ok(body.indexOf(first) > once, `${first} comes after the run-once check`);
  }
});
