import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCENES, sceneIndex, shouldShowShowcase, wrapIndex } from '../src/landing/showcaseScenes.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const html = read('play/index.html');
const main = read('src/main.js');
const tour = read('src/landing/showcase.js');
const css = read('src/landing/showcase.css');

test('the tour announces the beta and ends on it', () => {
  assert.match(html, /class="sc-seal"[^>]*>.*Beta coming soon/);
  assert.equal(SCENES.at(-1).id, 'beta');
  assert.match(SCENES.at(-1).title, /Beta is coming soon/);
  assert.ok(SCENES.length >= 6);
  assert.equal(new Set(SCENES.map((s) => s.id)).size, SCENES.length);
  for (const s of SCENES) {
    assert.ok(s.title && s.text && s.action && s.rail, s.id);
    for (const k of ['x', 'z', 'yaw', 'pitch', 'dist']) assert.ok(Number.isFinite(s.cam[k]), `${s.id} cam.${k}`);
    assert.ok(s.hour >= 0 && s.hour < 24);
  }
});

test('the tour is the landing hero, framed from /; Enter goes to the title card, where Play opens the login', () => {
  assert.ok(html.indexOf('id="showcase"') > html.indexOf('id="title"'));
  assert.ok(html.indexOf('id="showcase"') < html.indexOf('id="charselect"'));
  assert.match(html, /id="sc-enter"[^>]*type="button">Enter the Gate</);
  assert.match(html, /id="btn-play" class="start" type="button">Play</);
  assert.match(css, /body\.mg-showcase #title \{ display: none !important; \}/);
  assert.match(tour, /window\.top\.location\.assign\('\/play\/'\)/);
  assert.doesNotMatch(tour, /signin=1/);
  assert.match(main, /Showcase\.wanted\(\) && this\.world\?\.realm === 'over' && this\.showcase\.open\(\)\)\) document\.getElementById\('title'\)\.classList\.remove\('hidden'\)/);
  assert.match(main, /if \(!Showcase\.embedded\(\)\) clearSession\(\)/);
});

test('the landing frames the tour lazily and never loads the game itself', () => {
  const site = read('src/site/tour.js');
  const boot = read('src/site/boot.js');
  assert.match(site, /TOUR_SRC = '\/play\/\?embed=tour'/);
  assert.doesNotMatch(site + boot, /from '\.\.\/main\.js'|new WebSocket|landing\/showcase/);
  assert.match(boot, /mountTour\(root, \{\s*win,/);
  assert.doesNotMatch(boot, /canShowTour|startGate|paintPoster/);
});

test('a hunt or the character screen closes the tour', () => {
  assert.match(main, /this\.showcase\?\.active && \(this\.started \|\| this\.charSelect\?\.active \|\| this\.world\?\.realm !== 'over'\)\) this\.showcase\.close\(false\)/);
  const at = main.indexOf('this.showcase.frame(dt)');
  assert.ok(at > 0 && at < main.indexOf('this.titleFlyover(dt);'));
});

test('the tour stages puppets only: nothing it shows can fight, earn or reach the server', () => {
  assert.match(tour, /m\.puppet = true/);
  assert.doesNotMatch(tour, /\.takeHit\(|\.die\(|\.send\(|fetch\(|WebSocket|localStorage/);
});

test('only the landing frame (or ?tour=1 / ?scene=N) opens the tour', () => {
  assert.equal(shouldShowShowcase({}), false);
  assert.equal(shouldShowShowcase({ search: '?signin=1' }), false);
  assert.equal(shouldShowShowcase({ embedded: true }), true);
  assert.equal(shouldShowShowcase({ search: '?tour=1' }), true);
  assert.equal(shouldShowShowcase({ search: '?scene=3' }), true);
  assert.equal(shouldShowShowcase({ search: '?tour=0&scene=3' }), false);
});

function fakeTourPage() {
  const cls = () => { const set = new Set(); return { add: (...c) => c.forEach((x) => set.add(x)), remove: (...c) => c.forEach((x) => set.delete(x)), contains: (c) => set.has(c) }; };
  const el = (tag) => {
    const parts = new Map();
    const node = {
      tag, classList: cls(), style: {}, attrs: {}, hidden: false, listeners: {}, parentNode: null, children: [],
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
  const handlers = [];
  const win = { location: { origin: 'https://x' }, addEventListener: (t, fn) => handlers.push(fn), removeEventListener() {} };
  const frames = () => stage.children.filter((c) => c.tag === 'iframe');
  const say = (type, extra = {}) => { const f = frames()[0]; handlers.forEach((fn) => fn({ origin: 'https://x', source: f.contentWindow, data: { type, ...extra } })); };
  return { root, hero, stage, win, frames, say };
}

test('the tour is the only hero: a failed or stalled frame is reloaded, then the loader offers Try again and Enter', async (t) => {
  const { mountTour } = await import('../src/site/tour.js');
  // Mock timers: the stall timers and the test must not race on a slow machine (a real 40 ms sleep against two
  // 20 ms stalls ended at the very moment the second stall fired, so a busy runner sometimes saw it already stuck).
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const page = fakeTourPage();
  let stuck = 0;
  const tour = mountTour(page.root, { win: page.win, stallMs: 20, firstWordMs: 20, creepMs: 5, retries: 2, onStuck: () => { stuck += 1; } });
  assert.ok(tour);
  assert.ok(page.root.documentElement.classList.contains('tour-pending'));
  assert.equal(page.frames().length, 1);
  assert.equal(page.frames()[0].src, '/play/?embed=tour');
  page.say('mg-tour-failed');
  assert.equal(page.frames().length, 1, 'one frame at a time');
  assert.equal(page.frames()[0].src, '/play/?embed=tour&try=1');
  t.mock.timers.tick(19);
  assert.equal(page.frames()[0]?.src, '/play/?embed=tour&try=1', 'not stalled yet');
  t.mock.timers.tick(1); // stalls: second retry
  assert.equal(page.frames()[0]?.src, '/play/?embed=tour&try=2');
  page.say('mg-tour-failed');
  assert.equal(stuck, 1);
  assert.equal(page.frames().length, 0);
  assert.ok(page.hero.classList.contains('tour-stuck'));
  assert.ok(page.root.documentElement.classList.contains('tour-pending'), 'the old hero never comes back');
  const loader = page.stage.children.find((c) => c.className === 'hero-tour-load');
  assert.equal(loader.querySelector('.hero-tour-actions').hidden, false);
  loader.querySelector('.hero-tour-retry').listeners.click();
  assert.equal(page.frames()[0].src, '/play/?embed=tour');
  page.say('mg-tour-ready');
  assert.ok(page.hero.classList.contains('has-tour'));
  t.mock.timers.tick(100);
  assert.equal(page.frames().length, 1, 'a live tour is never torn down');
  tour.stop();
  const site = read('src/site/tour.js');
  assert.match(site, /href="\/play\/">Enter the Gate</);
  assert.doesNotMatch(site, /canShowTour|clearPending|onGone/);
});

test('the tour loader keeps moving between the game\'s milestones, never backwards, and shows its phase', async () => {
  const { mountTour } = await import('../src/site/tour.js');
  const page = fakeTourPage();
  const tour = mountTour(page.root, { win: page.win, creepMs: 5 });
  const loader = page.stage.children.find((c) => c.className === 'hero-tour-load');
  const fill = loader.querySelector('u');
  const width = () => parseFloat(fill.style.width);
  assert.equal(width(), 4);
  await new Promise((r) => setTimeout(r, 120)); // still downloading: no word from the frame yet
  assert.ok(width() > 4.5 && width() < 18.1, `creeps while downloading: ${width()}`);
  page.say('mg-tour-progress', { p: 0.5, t: 'Raising the mountains' });
  assert.equal(width(), 50);
  assert.equal(loader.querySelector('small').textContent, 'Raising the mountains');
  page.say('mg-tour-progress', { p: 0.3 });
  assert.equal(width(), 50, 'never backwards');
  await new Promise((r) => setTimeout(r, 120));
  assert.ok(width() > 50 && width() <= 64, `creeps toward, not past, the next milestone: ${width()}`);
  page.say('mg-tour-ready');
  assert.equal(width(), 100);
  tour.stop();
});

test('the tour frame skips the unseen intro clip and reports as soon as the game code arrives', () => {
  assert.match(main, /mountLoading\(document, \{ skip: rotationReload \|\| inTourFrame \}\)/);
  assert.match(main, /if \(inTourFrame\) \{\s+try \{ window\.parent\.postMessage\(\{ type: 'mg-tour-progress', p: 0\.08/);
  assert.match(main, /postMessage\(\{ type: 'mg-tour-progress', p, t \}/);
  const at = html.indexOf('id="load-video"');
  const drop = html.indexOf("if (src) src.remove();");
  assert.ok(at > 0 && drop > at, 'the clip is dropped right after the video is parsed');
});

test('inside the tour frame the game never leaves for the admin ledger and reports a failed start', () => {
  assert.match(main, /const sendingToLedger = typeof location !== 'undefined' && !inTourFrame && isAdminAccount\(readAccount\(\)\)/);
  assert.match(main, /if \(!inTourFrame && isAdminAccount\(readAccount\(\)\)\) \{\s+location\.replace\(adminHref\(\)\);/);
  assert.match(main, /function showBootGlFail\(\) \{\s+tellTourFailed\(\);/);
  assert.match(main, /if \(glDeadAtBoot\) tellTourFailed\(\);/);
  assert.match(main, /game\.load\(\)\.catch\(\(e\) => \{[\s\S]*?tellTourFailed\(\);[\s\S]*?Failed to load/);
});

test('scene jumps and wrapping', () => {
  assert.equal(sceneIndex('1'), 0);
  assert.equal(sceneIndex('beta'), SCENES.length - 1);
  assert.equal(sceneIndex('99'), null);
  assert.equal(sceneIndex(null), null);
  assert.equal(wrapIndex(-1, 7), 6);
  assert.equal(wrapIndex(7, 7), 0);
});

test('fighters attack with their own class skills, and every tour skill is a real one of that class', async () => {
  const { CLASSES, SKILLS } = await import('../src/data/skills.js');
  const kit = tour.match(/const CLASS_KIT = \{[\s\S]*?\n\};/)[0];
  for (const cls of Object.keys(CLASSES)) {
    const own = new Set([...CLASSES[cls].trainer.map((s) => s.id), ...Object.values(CLASSES[cls].paths || {}).flatMap((p) => JSON.stringify(p).match(/"id":"([a-z]+)"/g) || []).map((m) => m.slice(6, -1))]);
    const line = kit.match(new RegExp(`${cls}: \\{[^\\n]*skills: \\[([^\\]]*)\\]`));
    assert.ok(line, cls);
    const ids = line[1].split(',').map((s) => s.trim().replace(/'/g, ''));
    assert.ok(ids.length >= 4, cls);
    for (const id of ids) {
      assert.ok(SKILLS[id], `${cls} ${id} exists`);
      assert.ok(own.has(id), `${id} belongs to ${cls}`);
    }
  }
  // The rotation casts them unprompted, through the game's own cast pose and effect.
  assert.match(tour, /if \(!f\.cast && f\.skillCd <= 0\) f\.cast = \{ id: this\.nextSkill\(a\), T \}/);
  assert.match(tour, /a\.h\.playSkill\(id, yaw\)/);
  assert.match(tour, /playRemoteSkillFx\(this\.game, a\.h, id\)/);
});

test('a press acts on what is under it, and the tour never scrolls the landing page', () => {
  assert.match(tour, /if \(tap && e\.type === 'pointerup'\) this\.tap\(e\.clientX, e\.clientY\)/);
  assert.match(tour, /const a = this\.pick\(cx, cy\)/);
  assert.match(tour, /groundAt\(cx, cy\)/);
  assert.doesNotMatch(tour, /scrollIntoView/);
});

test('the glow pass is the tour\'s alone, optional, and not for phones', () => {
  assert.match(main, /if \(this\.showcase\?\.active && this\.showcase\.post\) this\.showcase\.post\.render\(\);\s+else this\.renderer\.render\(this\.scene, this\.camera\);/);
  assert.match(tour, /if \(this\.post \|\| this\.lite \|\| this\.game\.input\?\.touch \|\| this\.reduced/);
  assert.match(tour, /import\('\.\/showcasePost\.js'\)/);
});

test('the old hero is gone: no poster, crystal backdrop or visible copy, and nothing lifts tour-pending', () => {
  const page = read('index.html');
  const boot = read('src/site/boot.js');
  const siteCss = read('src/site/site.css');
  assert.match(page, /<html lang="en" class="tour-pending">/);
  assert.doesNotMatch(page, /classList\.remove\('tour-pending'\)|hero-poster|hero-canvas|hero-vignette|hero-gate-link/);
  assert.match(page, /\.hero-copy\{visibility:hidden\}/);
  assert.match(siteCss, /\n\.hero-copy \{\s+position: absolute;\s+width: 1px;/);
  assert.doesNotMatch(boot + read('src/site/tour.js'), /remove\([^)]*'tour-pending'/);
});

test('tour monsters fight with their own AI, for show only', () => {
  const mon = read('src/entities/monsters.js');
  // The hook sits inside the puppet branch: only a puppet the tour drives runs its AI there.
  assert.match(mon, /if \(this\.puppet\) \{\s+\/\/[^\n]*\n\s+if \(this\.drive\?\.\(dt\)\) return;/);
  assert.match(tour, /m\.drive = \(dt\) => this\.runAI\(a, dt\)/);
  // While the AI runs the monster is briefly not a puppet, and always a puppet again afterwards.
  assert.match(tour, /m\.puppet = false;\s+try \{[^}]*?else m\.update\(dt\);[\s\S]*?\} finally \{\s+m\.puppet = true;\s+m\.game = real;/);
  // Now and then a boss does its signature attack, drawn by the same code as in the game; its marks hurt only the tour's hunters.
  assert.match(tour, /if \(a\.sig \|\| \(a\.sigIn <= 0 && this\.startSignature\(a, T\)\)\) this\.runSignature\(a, dt\);/);
  assert.match(tour, /inMark\(k, h\.x, h\.z\)\)\) this\.hit\(a, h,/);
  // What the AI sees: a stand-in quarry, no network or World 1 link, shots that are drawn only.
  const guard = tour.match(/guardGame\(a\) \{[\s\S]*?\n  \}/)[0];
  for (const k of ['player:', 'net: null', 'remotes: null', 'mmo: null', 'spawnProjectile:']) assert.ok(guard.includes(k), k);
  assert.match(tour, /spawnProjectile\(\{ \.\.\.o, owner: 'enemy', cosmetic: true, homing: 0, dmg: 0 \}\)/);
  // The Darksycle Dragon's tour moves are its own (it has no breath), and dragons take flight early.
  assert.doesNotMatch(tour.match(/darksycle: \{[^\n]*/)[0], /breath/);
  assert.match(tour, /if \(FLYERS\.has\(a\.m\.type\)\) a\.m\.skyCd = rnd\(2\.5, 4\)/);
});

test('the tour camera never looks through a tree or a wall', () => {
  // From inside foliage the whole view goes dark: the view swings aside instead.
  assert.match(tour, /this\.user\.yaw \+ this\.dodgeYaw\(c, c\.yaw \+ sway \+ this\.user\.yaw, pitch, step\)/);
  assert.match(tour, /if \(!w\.free\(ox \+ Math\.sin\(yaw\) \* ch \* r, oz \+ Math\.cos\(yaw\) \* ch \* r, 0\.9\)\) return false;/);
});

test('while the tour loads, the Gate holds still on black, lit by a red light pulsing behind it, its whirlpool turning', async () => {
  const page = read('index.html');
  const siteCss = read('src/site/site.css');
  const { statSync } = await import('node:fs');
  const bytes = (f) => statSync(new URL(`../public/site/${f}`, import.meta.url)).size;
  // Light behind, still stone, a shade over the stone, and the whirlpool in the opening.
  assert.match(page, /class="hero-loadgate" aria-hidden="true">\s*<div class="hero-loadgate-art">\s*<i class="hero-loadgate-light"><\/i>\s*<img class="hero-loadgate-stone" src="\.\/site\/gate-loading\.webp" width="2000" height="2000"[^>]*>\s*<i class="hero-loadgate-shade"><\/i>\s*<div class="hero-loadgate-rift">\s*<img class="hero-loadgate-swirl" src="\.\/site\/gate-rift-1\.webp"[^>]*>\s*<img class="hero-loadgate-swirl back" src="\.\/site\/gate-rift-2\.webp"/);
  assert.ok(bytes('gate-loading.webp') > 60000 && bytes('gate-loading.webp') < 200000, `gate image is ${bytes('gate-loading.webp')} bytes`);
  for (const f of ['gate-rift-1.webp', 'gate-rift-2.webp', 'gate-shade.png', 'gate-opening.png']) {
    assert.ok(bytes(f) > 2000 && bytes(f) < 60000, `${f} is ${bytes(f)} bytes`);
  }
  // Hidden unless the tour is pending, from first paint and in the stylesheet.
  assert.match(page, /\.hero-loadgate\{display:none\}/);
  assert.match(siteCss, /\.hero-loadgate \{ display: none; \}\s*html\.tour-pending \.hero-loadgate \{\s*display: block;/);
  assert.match(siteCss, /html\.tour-pending \.hero-loadgate \{[\s\S]*?background: #000;/);
  // The Gate itself never pulses: no animation on the art or the stone.
  const rule = (sel) => siteCss.match(new RegExp(`\\n${sel.replace(/[.]/g, '\\.')} \\{([^}]*)\\}`))?.[1] ?? '';
  assert.doesNotMatch(rule('.hero-loadgate-art'), /animation/);
  assert.doesNotMatch(rule('.hero-loadgate-stone'), /animation/);
  assert.doesNotMatch(siteCss, /lg-pulse|hero-loadgate-glow/);
  // The light pulses; the shade lifts in step, so the Gate shows at the peak and is black at the trough.
  assert.match(rule('.hero-loadgate-light'), /radial-gradient[\s\S]*animation: lg-light 3\.4s ease-in-out infinite;/);
  assert.match(rule('.hero-loadgate-shade'), /background: #000;[\s\S]*mask: url\('\/site\/gate-shade\.png'\)[\s\S]*animation: lg-shade 3\.4s ease-in-out infinite;/);
  assert.match(rule('.hero-loadgate-rift'), /mask: url\('\/site\/gate-opening\.png'\)[\s\S]*animation: lg-light 3\.4s ease-in-out infinite;/);
  assert.match(siteCss, /@keyframes lg-light \{ 0%, 100% \{ opacity: 0; \} 50% \{ opacity: 1; \} \}/);
  assert.match(siteCss, /@keyframes lg-shade \{ 0%, 100% \{ opacity: 1; \} 50% \{ opacity: 0\.15; \} \}/);
  // The whirlpool spins continuously, two layers in opposite directions.
  assert.match(siteCss, /@keyframes lg-spin \{ from \{ rotate: 0deg; \} to \{ rotate: 360deg; \} \}/);
  assert.match(rule('.hero-loadgate-swirl'), /animation: lg-spin 7s linear infinite reverse;/);
  assert.match(rule('.hero-loadgate-swirl.back'), /animation: lg-spin 9s linear infinite;/);
  assert.match(siteCss, /prefers-reduced-motion: reduce\) \{\s*\.hero-loadgate-light, \.hero-loadgate-rift \{ animation: none;/);
  assert.match(siteCss, /html\.tour-pending \.hero\.has-tour \.hero-loadgate \{ opacity: 0; \}/);
});

test('the loading art comes from a finer build of the same Gate; the placed Gate is unchanged', async () => {
  const { buildRuneGate } = await import('../src/world/runeGate.js');
  const count = (built) => built.solid.attributes.position.count;
  const placed = buildRuneGate();
  assert.equal(count(placed), 26400);
  assert.equal(placed.glow.attributes.position.count, 1136);
  assert.equal(count(buildRuneGate(1)), 26400);
  const fine = buildRuneGate(2);
  assert.ok(count(fine) > count(placed) * 3, 'finer voxels, more carved detail');
  placed.solid.computeBoundingBox();
  fine.solid.computeBoundingBox();
  for (const axis of ['x', 'y', 'z']) {
    assert.ok(Math.abs(placed.solid.boundingBox.max[axis] - fine.solid.boundingBox.max[axis]) < 0.25, `same size on ${axis}`);
  }
  const src = readFileSync(new URL('../src/world/runeGate.js', import.meta.url), 'utf8');
  assert.match(src, /const built = buildRuneGate\(spec\.detail\);/);
  assert.doesNotMatch(readFileSync(new URL('../src/world/world.js', import.meta.url), 'utf8'), /placeRuneGate\([^)]*detail/);
});

test('the first scene shows the whole Gate from open ground, not through the trees before it', () => {
  const gate = SCENES[0];
  assert.equal(gate.id, 'gate');
  // Stood well back and up (the old view sat 22 m out and 2 m up, looking from the south through the woods)
  // so the arch, the rift and its guards all fit; the phone stands further back still.
  assert.ok(gate.cam.dist >= 26 && gate.cam.lift >= 4.5, JSON.stringify(gate.cam));
  assert.ok(gate.cam.narrow > 1, 'a narrow screen stands further back');
  assert.ok(gate.cam.yaw > 0.5 && gate.cam.yaw < 1.1, 'seen from the south-east, where the ground is open');
  // The swing of the slow sway stays inside that open arc.
  assert.ok(gate.cam.yaw - gate.cam.sway > 0.5 && gate.cam.yaw + gate.cam.sway < 1.2);
});

test('back from the game restarts the landing, so its own loader shows (never the game\'s loading screen)', () => {
  const boot = read('src/site/boot.js');
  assert.match(boot, /addEventListener\?\.\('pageshow', \(event\) => \{\s*if \(event\?\.persisted\)/);
  // The tour frame inside a restored landing page must not reload itself and flash the game's loading screen.
  assert.match(html, /addEventListener\('pageshow'[\s\S]*?embed=tour[\s\S]*?window\.parent !== window\) return;[\s\S]*?location\.reload\(\)/);
  assert.ok(html.indexOf('embed=tour') < html.indexOf('location.reload()'));
});

test('the landing says it accepts crypto and flashes each coin\'s logo in turn', async () => {
  const page = read('index.html');
  const siteCss = read('src/site/site.css');
  const { existsSync, statSync } = await import('node:fs');
  // The coins the Gate Pass really takes (supabase/functions/_shared/payChains.js).
  const chains = read('supabase/functions/_shared/payChains.js');
  const coins = [['klv', 'Klever', 'KLV'], ['cro', 'Cronos', 'CRO'], ['sol', 'Solana', 'SOL'], ['dash', 'Dash', 'DASH']];
  for (const [id, name, sym] of coins) {
    assert.match(chains, new RegExp(`id: '${id}', symbol: '${sym}', name: '${name}'`));
    assert.match(page, new RegExp(`<figure class="coin coin-${id}"><img src="\\./site/coin-${id}\\.webp"[^>]*><figcaption>${sym}</figcaption>`));
    assert.match(page, new RegExp(`<li class="coin-${id}"><img src="\\./site/coin-${id}\\.webp"[^>]*><span>${name} <b>${sym}</b></span></li>`));
    const file = new URL(`../public/site/coin-${id}.webp`, import.meta.url);
    assert.ok(existsSync(file) && statSync(file).size < 20000, `coin-${id}.webp`);
  }
  assert.match(page, /<h2 id="crypto-title">Crypto integrated<\/h2>/);
  assert.match(page, /<a href="#crypto">Crypto integrated: KLV · CRO · SOL · DASH<\/a>/);
  assert.ok(page.indexOf('id="crypto"') > page.indexOf('id="pass"') && page.indexOf('id="crypto"') < page.indexOf('id="play"'));
  // One at a time: the same 8 s loop, each coin starting 2 s after the one before, each lit for a quarter of it.
  assert.match(siteCss, /\.coin-stage \.coin \{[\s\S]*?animation: coin-flash 8s ease-in-out infinite;/);
  assert.match(siteCss, /\.coin-cro \{ animation-delay: -6s; \}[\s\S]*?\.coin-sol \{ animation-delay: -4s; \}[\s\S]*?\.coin-dash \{ animation-delay: -2s; \}/);
  assert.match(siteCss, /@keyframes coin-flash \{[\s\S]*?22% \{ opacity: 1;[\s\S]*?25% \{ opacity: 0;[\s\S]*?100% \{ opacity: 0;/);
  // Reduced motion: no flashing, the full list stays.
  assert.match(siteCss, /prefers-reduced-motion: reduce\) \{\s*\.coin-stage \{ display: none; \}/);
});

test('both launch offers sit over the tour, unboxed, where a phone can see them (the tour takes every touch)', () => {
  const page = read('index.html');
  const siteCss = read('src/site/site.css');
  assert.match(page, /<aside class="hero-promo" aria-label="Launch offers">\s*<a class="promo-pass" href="#join"><b>Free 10-day Gate Pass<\/b><span>with every new account<\/span><\/a>\s*<a class="promo-crypto" href="#crypto"><b>Crypto integrated<\/b>/);
  // All four logos sit under "Crypto integrated", still (the section below is where they flash).
  const coins = page.match(/<span class="promo-coins">([\s\S]*?)<\/span>/)[1];
  for (const [id, name] of [['klv', 'Klever'], ['cro', 'Cronos'], ['sol', 'Solana'], ['dash', 'Dash']]) assert.match(coins, new RegExp(`<img src="\\./site/coin-${id}\\.webp"[^>]*alt="${name}"`));
  assert.ok(page.indexOf('class="hero-promo"') > page.indexOf('class="hero-loadgate"') && page.indexOf('class="hero-promo"') < page.indexOf('class="hero-copy"'));
  // Above the tour frame (z-index 3) and its loader; hidden only while the tour is still loading.
  assert.match(siteCss, /\.hero-promo \{\s*position: absolute;\s*z-index: 6;/);
  assert.match(siteCss, /html\.tour-pending \.hero:not\(\.has-tour\) \.hero-promo \{ visibility: hidden; \}/);
  // No box, no background: plain text with a dark edge.
  const link = siteCss.match(/\.hero-promo a \{([^}]*)\}/)[1];
  assert.doesNotMatch(link, /background|border|box-shadow/);
  assert.match(link, /text-shadow:/);
  // A phone: crypto and its logos in the top right corner, the free pass under the Beta row; a wide screen centres
  // both in the top bar.
  assert.match(siteCss, /\.hero-promo \{ top: 16px; left: 12px; right: 12px;/);
  assert.match(siteCss, /\.hero-promo \.promo-crypto \{ position: absolute; top: 0; right: 0; justify-items: end;/);
  assert.match(siteCss, /\.hero-promo \.promo-pass \{ position: absolute; top: 100px; left: 0; \}/);
  assert.match(siteCss, /@media \(min-width: 1400px\) \{\s*\.hero-promo \{ top: 14px; left: calc\(50% - 26px\);/);
});

test('on a phone the tour\'s information panel is a drop-down, shut by default, so the world keeps the screen', () => {
  const sc = read('src/landing/showcase.js');
  const scCss = read('src/landing/showcase.css');
  assert.match(html, /<button id="sc-fold" class="sc-fold" type="button" aria-expanded="true" aria-controls="sc-body"/);
  // Everything under the title is in the body that folds; the kicker and title stay as the bar.
  assert.match(html, /<h2 id="sc-title"><\/h2>\s*<div id="sc-body" class="sc-body">\s*<p id="sc-text"[\s\S]*?<p id="sc-note"[^>]*><\/p>\s*<\/div>\s*<\/section>/);
  assert.match(sc, /PHONE_QUERY = '\(max-width: 760px\), \(orientation: portrait\)'/);
  assert.match(sc, /setFold\(!!globalThis\.matchMedia\?\.\(PHONE_QUERY\)\?\.matches\)/);
  assert.match(sc, /cap\.classList\.toggle\('folded', shut\)[\s\S]*?aria-expanded', String\(!shut\)/);
  // The toggle exists only in the phone layout; wide screens never fold.
  assert.match(scCss, /\n\.sc-fold \{ display: none; \}/);
  const phone = scCss.slice(scCss.indexOf('@media (max-width: 760px), (orientation: portrait)'), scCss.indexOf('/* Phones on their side'));
  assert.match(phone, /\.sc-fold \{\s*display: block;/);
  assert.match(phone, /\.sc-caption\.folded \.sc-body \{ display: none; \}/);
});

test('the tour moves on once per scene and plays on forever: a far cut can never leave the red flash up', async () => {
  const { AUTO_ADVANCE_S, VEIL_MAX_S, tourTick } = await import('../src/landing/showcaseScenes.js');
  // Simulate the tour at 60 frames a second with nobody touching it, including the 380 ms far cut and its flash.
  const step = 1 / 60;
  let hold = 0;
  let index = 0;
  let veilUntil = -1;
  let cutAt = -1;
  let cutTo = -1;
  let starts = 0;
  let veilOnFor = 0;
  let longestVeil = 0;
  const seen = [];
  for (let t = 0; t < SCENES.length * 2 * (AUTO_ADVANCE_S + 2); t += step) {
    const veiled = t < veilUntil;
    veilOnFor = veiled ? veilOnFor + step : 0;
    longestVeil = Math.max(longestVeil, veilOnFor);
    if (cutAt >= 0 && t >= cutAt) {
      index = cutTo;
      hold = 0;
      seen.push(index);
      cutAt = -1;
      veilUntil = t + 0.9;
    }
    const tick = tourTick({ hold, idle: 10 + t, step, veiled, veilFor: veilOnFor });
    if (tick.liftVeil) veilUntil = -1;
    hold = tick.hold;
    if (tick.advance) {
      starts += 1;
      // Every cut is treated as a far one here: the flash goes up and the scene changes 380 ms later.
      cutTo = wrapIndex(index + 1, SCENES.length);
      cutAt = t + 0.38;
      veilUntil = Infinity;
    }
  }
  assert.equal(starts, seen.length + (cutAt >= 0 ? 1 : 0), 'every cut that starts lands; none is started over');
  assert.ok(seen.length >= SCENES.length + 2, `the tour came back round to the start (${seen.length} cuts)`);
  assert.equal(seen[SCENES.length - 1], 0, 'after the last scene it starts again at the first');
  assert.ok(longestVeil < 1.5, `the flash lifts (${longestVeil.toFixed(2)} s)`);
  // A flash that somehow stays up is lifted after VEIL_MAX_S, and the tour carries on.
  const stuck = tourTick({ hold: AUTO_ADVANCE_S, idle: 10, step, veiled: true, veilFor: VEIL_MAX_S + 0.1 });
  assert.deepEqual(stuck, { hold: 0, advance: true, liftVeil: true });
  const covered = tourTick({ hold: AUTO_ADVANCE_S, idle: 10, step, veiled: true, veilFor: 0.2 });
  assert.equal(covered.advance, false, 'no new cut while one is under way');
  // A visitor touching the tour still holds it back.
  assert.equal(tourTick({ hold: AUTO_ADVANCE_S - 1, idle: 0.5, step }).advance, false);
});

test('the tour wires the auto-advance through tourTick and never restarts a cut already under way', () => {
  assert.match(tour, /const tick = tourTick\(\{/);
  assert.match(tour, /if \(tick\.liftVeil\) veil\.classList\.remove\('on'\);/);
  assert.match(tour, /this\.hold = tick\.hold;\s+if \(tick\.advance\) this\.go\(this\.index \+ 1\);/);
  assert.match(tour, /if \(!instant && n === this\.cutTo && this\.el\('sc-veil'\)\?\.classList\.contains\('on'\)\) return;/);
  // The flash is lifted even if the scene throws or the tour closed while the cut was waiting.
  assert.match(tour, /\} finally \{\s+setTimeout\(\(\) => \{ if \(my === this\.seq\) veil\?\.classList\.remove\('on'\); \}, 900\);/);
  assert.match(tour, /if \(!this\.active\) \{\s+veil\?\.classList\.remove\('on'\);/);
});

test('on the landing page the wheel, an upright swipe and the page keys over the tour scroll the page below it', async () => {
  const site = read('src/site/tour.js');
  const { tourKeyScroll } = await import('../src/site/tour.js');
  // Inside the frame: caught ahead of the game's wheel zoom and handed to the page.
  assert.match(tour, /globalThis\.addEventListener\?\.\('wheel', \(e\) => \{\s+if \(!this\.embedded\) return;\s+e\.preventDefault\(\);\s+e\.stopImmediatePropagation\(\);/);
  assert.match(tour, /\{ capture: true, passive: false \}/);
  assert.match(tour, /const sdy = e\.screenY - drag\.sy;/);
  assert.match(tour, /\} else if \(drag\.axis === 'y'\) \{\s+this\.scrollPage\(-sdy\);\s+return;/);
  assert.match(tour, /if \(this\.embedded && PAGE_KEYS\.has\(k\)\) \{\s+this\.post2Page\(\{ type: 'mg-tour-key', key: k \}\);/);
  assert.match(tour, /type: 'mg-tour-scroll', dy: n/);
  // On the page: only from its own frame, and bounded.
  assert.match(site, /type === 'mg-tour-scroll'[\s\S]*?win\.scrollBy\?\.\(\{ top: Math\.max\(-4000, Math\.min\(4000, dy\)\)/);
  assert.match(site, /e\.origin !== win\.location\.origin \|\| e\.source !== frame\.contentWindow/);
  assert.equal(tourKeyScroll('PageDown', 1000), 850);
  assert.equal(tourKeyScroll('PageUp', 1000), -850);
  assert.equal(tourKeyScroll('ArrowDown'), 80);
  assert.equal(tourKeyScroll('Home'), 'start');
  assert.equal(tourKeyScroll('End'), 'end');
  assert.equal(tourKeyScroll('ArrowLeft'), 0, 'left and right still turn the tour\'s pages');
});
