import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import {
  finishVideoAtEnd,
  LOAD_KEY_CHROMA,
  LOAD_KEY_HI,
  LOAD_KEY_LO,
  LOAD_MIN_MS,
  emberCount,
  lumaKeyRgba,
  lumaOf,
  INTRO_AT,
  mountLoading,
  nextTip,
  remainMinDisplay,
  setLoadProgress,
} from '../src/ui/boot.js';
import { consumeRotationRecovery, isRotationRecoveryPending, rememberRotationRecovery, screenOrientation } from '../src/engine/rotationRecovery.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = (rel) => readFileSync(join(root, rel), 'utf8');
const file = (rel) => join(root, rel);

function fakeNode(id) {
  const classes = new Set();
  const node = {
    id,
    style: { setProperty() {} },
    textContent: '',
    children: [],
    className: '',
    currentTime: 0,
    videoWidth: 672,
    videoHeight: 448,
    ended: false,
    loop: true,
    muted: false,
    playsInline: false,
    paused: false,
    listeners: {},
    classList: {
      add(...c) { c.forEach((x) => classes.add(x)); node.className = [...classes].join(' '); },
      remove(...c) { c.forEach((x) => classes.delete(x)); node.className = [...classes].join(' '); },
      toggle(c, on) {
        if (on ?? !classes.has(c)) classes.add(c);
        else classes.delete(c);
        node.className = [...classes].join(' ');
      },
      contains(c) { return classes.has(c); },
    },
    setAttribute() {},
    replaceChildren(...kids) { node.children = kids; },
    appendChild(c) { node.children.push(c); return c; },
    addEventListener(ev, fn) { node.listeners[ev] = fn; },
    play() { node.paused = false; node.listeners.play?.(); return Promise.resolve(); },
    pause() { node.paused = true; },
    parentElement: { setAttribute() {} },
  };
  return node;
}

function fakeDoc() {
  const map = {
    loading: fakeNode('loading'),
    'load-video': Object.assign(fakeNode('load-video'), { paused: true }),
    'load-freeze': Object.assign(fakeNode('load-freeze'), { getContext() { return { drawImage() { this.drawn = true; } }; } }),
    'load-tip': fakeNode('load-tip'),
    'load-embers': fakeNode('load-embers'),
    'load-fill': fakeNode('load-fill'),
    'load-text': fakeNode('load-text'),
  };
  return {
    map,
    getElementById(id) { return map[id] || null; },
    createElement() { return fakeNode(''); },
  };
}

test('boot helpers let the logo clip finish naturally and honor the min display', () => {
  assert.equal(remainMinDisplay(1000, 1200, 1500), 1300);
  assert.equal(remainMinDisplay(1000, 4000, 1500), 0);
  assert.equal(LOAD_MIN_MS, 1500);

  const playing = { currentTime: 3.6, ended: false, pause() { this.paused = true; } };
  assert.equal(finishVideoAtEnd(playing), false);
  assert.equal(playing.paused, undefined);
  assert.equal(playing.currentTime, 3.6);

  const ended = { currentTime: 6.2, ended: true, pause() { this.paused = true; } };
  assert.equal(finishVideoAtEnd(ended), true);
  assert.equal(ended.paused, true);
  assert.equal(ended.currentTime, 6.2, 'the final frame is not rewound');

  assert.equal(nextTip(0), 'A Monster Gate opened in the northern forest.');
  assert.equal(nextTip(5), nextTip(0));
  assert.equal(emberCount({ reduced: true }), 0);
  assert.equal(emberCount({ mobile: true }), 10);
  assert.equal(emberCount({}), 22);
});

test('loading screen mounts, tracks progress, and dismisses', async () => {
  const doc = fakeDoc();
  const ui = mountLoading(doc, { reduced: false, mobile: true, fadeMs: 0, now: 1000, setInterval: () => 0, clearInterval: () => {} });
  assert.ok(ui);
  assert.equal(doc.map['load-video'].loop, false);
  assert.equal(doc.map['load-video'].muted, true);
  assert.equal(doc.map.loading.classList.contains('video-playing'), false, 'the clip waits on its poster at the start');
  assert.equal(doc.map['load-video'].paused, true);
  assert.equal(doc.map['load-video'].autoplay, false);
  assert.equal(await ui.waitForStart({ timeoutMs: 5000 }), true, 'nothing waits on a clip that has not been asked to play');
  assert.equal(doc.map['load-fill'].style.width, '2%', 'progress is visible from the moment the screen mounts');
  assert.ok(doc.map['load-embers'].children.length > 0);
  assert.match(doc.map['load-tip'].textContent, /Monster Gate/);

  ui.setProgress(0.4, 'carving the gate');
  assert.equal(doc.map['load-fill'].style.width, '40%');
  assert.equal(doc.map['load-text'].textContent, 'carving the gate');
  ui.setProgress(0.49);
  assert.equal(doc.map['load-video'].paused, true, 'still on the poster just under halfway');
  ui.setProgress(INTRO_AT, 'halfway');
  assert.equal(INTRO_AT, 0.5);
  assert.equal(doc.map['load-video'].paused, false, 'the clip starts when the bar reaches halfway');
  assert.equal(doc.map.loading.classList.contains('video-playing'), true);

  doc.map['load-video'].currentTime = 3.7;
  assert.equal(doc.map.loading.classList.contains('held'), false, 'the clip keeps playing while progress changes');
  assert.equal(doc.map['load-video'].paused, false);
  const introDone = ui.waitForVideo({ timeoutMs: 1000 });

  doc.map['load-video'].currentTime = 6.2;
  doc.map['load-video'].ended = true;
  doc.map['load-video'].listeners.ended();
  assert.equal(doc.map.loading.classList.contains('held'), true);
  assert.equal(doc.map['load-video'].paused, true);
  assert.equal(doc.map['load-video'].currentTime, 6.2);
  assert.equal(doc.map.loading.classList.contains('frame-frozen'), true, 'the final decoded frame is captured to prevent the WebView poster appearing');
  await introDone;

  await ui.dismiss({ now: 4000, wait: () => 0 });
  assert.equal(doc.map.loading.classList.contains('fading'), true);
  assert.equal(doc.map.loading.classList.contains('hidden'), true);
});

test('every normal launch shows the splash even when stale seen markers exist', async () => {
  const values = new Map([
    ['mg-load-seen', '1'],
    ['mg-load-seen-at', '1000'],
    ['mg-load-in-progress', '1'],
  ]);
  const store = {
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
  const doc = fakeDoc();
  const ui = mountLoading(doc, { sessionStorage: store, reduced: true, fadeMs: 0 });
  assert.equal(doc.map.loading.classList.contains('hidden'), false, 'old session/local markers cannot suppress a real launch');
  assert.equal(values.get('mg-load-in-progress'), '1');
  await ui.dismiss({ wait: () => 0 });
  assert.equal(values.has('mg-load-in-progress'), false);
});

test('only an actual orientation-changing Enter World recovery may skip the splash', () => {
  const values = new Map();
  const storage = {
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
  rememberRotationRecovery(storage, 'hunter-1', 'portrait', 1000);
  assert.equal(isRotationRecoveryPending(storage, 'portrait', 2000), false, 'same orientation is a normal launch');
  assert.equal(isRotationRecoveryPending(storage, 'landscape', 2000), true, 'changed orientation is a rotation reload');
  const normal = fakeDoc();
  mountLoading(normal, { reduced: true });
  assert.equal(normal.map.loading.classList.contains('hidden'), false);
  const rotation = fakeDoc();
  mountLoading(rotation, { reduced: true, skip: true });
  assert.equal(rotation.map.loading.classList.contains('hidden'), true, 'rotation-only resume avoids replaying the splash');
  assert.deepEqual(consumeRotationRecovery(storage, 'landscape', 2000), { characterId: 'hunter-1' });
  assert.equal(isRotationRecoveryPending(storage, 'landscape', 2001), false, 'the one-shot handoff has been consumed');
});

test('rotation recovery is one-shot, short-lived, and only follows a real orientation change', () => {
  const values = new Map();
  const storage = {
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
  assert.equal(screenOrientation(390, 844), 'portrait');
  assert.equal(screenOrientation(844, 390), 'landscape');
  assert.equal(rememberRotationRecovery(storage, 'hunter-1', 'portrait', 1000), true);
  assert.equal(consumeRotationRecovery(storage, 'portrait', 2000), null, 'same-orientation fresh boots still require login');
  assert.equal(rememberRotationRecovery(storage, 'hunter-1', 'portrait', 1000), true);
  assert.deepEqual(consumeRotationRecovery(storage, 'landscape', 2000), { characterId: 'hunter-1' });
  assert.equal(consumeRotationRecovery(storage, 'landscape', 2001), null, 'handoff is consumed once');
  assert.equal(rememberRotationRecovery(storage, 'hunter-1', 'portrait', 1000), true);
  assert.equal(consumeRotationRecovery(storage, 'landscape', 122000), null, 'stale handoffs never bypass login');
});

test('video playback failure restores the poster and releases boot instead of leaving a black frame', async () => {
  const doc = fakeDoc();
  const ui = mountLoading(doc, { reduced: false, mobile: true, fadeMs: 0, setInterval: () => 0 });
  const waiting = ui.waitForVideo({ timeoutMs: 1000 });
  doc.map['load-video'].listeners.error();
  await waiting;
  assert.equal(doc.map.loading.classList.contains('video-failed'), true);
  assert.equal(doc.map.loading.classList.contains('video-playing'), false);
  assert.equal(doc.map.loading.classList.contains('held'), true);
});

test('reduced motion skips the clip and embers', () => {
  const doc = fakeDoc();
  mountLoading(doc, { reduced: true, fadeMs: 0 });
  assert.equal(doc.map.loading.classList.contains('reduced'), true);
  assert.equal(doc.map['load-video'].paused, true);
  assert.equal(doc.map['load-embers'].children.length, 0);
});

test('setLoadProgress clamps and writes the fill', () => {
  const fill = fakeNode('load-fill');
  const text = fakeNode('load-text');
  assert.equal(setLoadProgress(fill, text, 1.4, 'Ready'), 1);
  assert.equal(fill.style.width, '100%');
  assert.equal(setLoadProgress(fill, text, -2, 'x'), 0);
});

test('world loading begins without waiting for the intro clip to end', () => {
  const main = src('src/main.js');
  const boot = main.slice(main.indexOf('  // Start WebGL and world generation immediately alongside the branded intro.'), main.indexOf('  const bootSearch', main.indexOf('  // Start WebGL and world generation immediately alongside the branded intro.')));
  assert.doesNotMatch(boot, /await loadingScreen\\.waitForVideo/);
});

test('world loading paints visible progress before expensive world setup', () => {
  const main = src('src/main.js');
  const load = main.slice(main.indexOf('  async load() {'), main.indexOf('\n  }', main.indexOf('  async load() {')));
  assert.match(load, /progress\(0\.06, 'Preparing the world'\);[\s\S]*await new Promise\(\(resolve\) => requestAnimationFrame\(resolve\)\);[\s\S]*this\.world = new World/);
  const world = src('src/world/world.js');
  assert.match(world, /progress\(0\.1, 'Shaping the land'\)/);
});

test('MG-UI-20 loading stage fills the largest 3:2 box above the bar', () => {
  const theme = src('src/ui/theme.css');
  const stage = theme.slice(theme.indexOf('.load-stage {'), theme.indexOf('.load-glow'));
  assert.match(stage, /min\(92vw,\s*calc\(\(100dvh - var\(--load-chrome\)\) \* 1\.5\)\)/);
  assert.doesNotMatch(stage, /720px/);
  assert.match(theme, /#loading \{[\s\S]*--load-chrome:\s*128px/);
  assert.match(theme, /#loading #load-text \{[\s\S]*white-space:\s*nowrap/);
  assert.match(theme, /#loading #load-text \{[\s\S]*font-size:\s*14px/);
  assert.match(theme, /#load-tip \{[\s\S]*font-size:\s*15px/);
  assert.doesNotMatch(theme, /mix-blend-mode:\s*screen/);
  assert.match(theme, /mask-image:\s*radial-gradient\(ellipse 74% 84%/);
  assert.match(theme, /linear-gradient\(to right, transparent 0%, #000 10%/);
  assert.match(theme, /linear-gradient\(to bottom, transparent 0%, #000 8%/);
  assert.match(theme, /-webkit-mask-image:/);
  assert.match(theme, /mask-composite:\s*intersect/);
  assert.match(theme, /\.load-poster,\s*\n#load-video,\s*\n\.load-key,\s*\n\.load-freeze \{[\s\S]*background:\s*transparent/);
  assert.match(theme, /\.load-stage \{[\s\S]*background:\s*transparent/);
  assert.match(theme, /\.load-shell \{[\s\S]*background:\s*transparent/);
  assert.doesNotMatch(theme, /\.load-stage::after \{/);
});

test('luma key punches near-black and keeps logo faces and grout', () => {
  assert.equal(LOAD_KEY_LO, 22);
  assert.equal(LOAD_KEY_HI, 40);
  assert.equal(LOAD_KEY_CHROMA, 18);
  const px = (r, g, b, a = 255) => [r, g, b, a];
  const buf = Uint8ClampedArray.from([
    ...px(0, 0, 0),
    ...px(12, 12, 12),
    ...px(221, 189, 185),
    ...px(255, 255, 255),
    ...px(26, 7, 3),
    ...px(214, 88, 38),
    ...px(11, 9, 10),
  ]);
  lumaKeyRgba(buf);
  assert.equal(buf[3], 0, 'pure black surround');
  assert.equal(buf[7], 0, 'near-black surround');
  assert.equal(buf[8], 221);
  assert.equal(buf[11], 255, 'stone letter face stays opaque');
  assert.ok(lumaOf(buf[8], buf[9], buf[10]) >= 190);
  assert.equal(buf[12], 255);
  assert.equal(buf[15], 255, 'white stays opaque');
  assert.equal(buf[19], 255, 'dark red grout stays');
  assert.equal(buf[20], 214);
  assert.equal(buf[23], 255, 'gold .online stays');
  assert.equal(buf[27], 0, 'neutral dark outline-adjacent black keys out');
});

test('index.html loading markup has the clip, no extra title, bar below', () => {
  const html = src('play/index.html');
  const loading = html.slice(html.indexOf('id="loading"'), html.indexOf('id="title"'));
  assert.match(loading, /id="load-video"/);
  assert.match(loading, /id="load-key"/);
  assert.match(loading, /brand\/loading\.mp4/);
  assert.match(loading, /muted/);
  assert.doesNotMatch(loading, /autoplay/, 'the clip starts from boot.js at halfway, not from the markup');
  assert.match(loading, /playsinline/);
  assert.match(loading, /id="load-tip"/);
  assert.match(loading, /id="load-fill"/);
  assert.doesNotMatch(loading, /\sloop\b/);
  assert.doesNotMatch(loading, /<h1>/);
  assert.doesNotMatch(loading, /MONSTER\s*<em>GATE/);
  assert.doesNotMatch(loading, /load-vignette/);
  assert.ok(loading.indexOf('class="load-bar"') < loading.indexOf('id="load-text"'));
  assert.ok(loading.indexOf('id="load-text"') < loading.indexOf('id="load-tip"'));
  assert.ok(loading.indexOf('id="load-video"') < loading.indexOf('id="load-fill"'));
  assert.ok(loading.indexOf('id="load-fill"') < loading.indexOf('id="load-tip"'));
});

test('favicon, manifest, and social meta point at the brand drop', () => {
  const html = src('play/index.html');
  const manifest = JSON.parse(src('public/manifest.webmanifest'));
  const main = src('src/main.js');
  const theme = src('src/ui/theme.css');

  assert.match(html, /rel="icon" href="\.\.\/brand\/dragon\/favicon\.ico"/);
  assert.match(html, /favicon-32\.png/);
  assert.match(html, /favicon-16\.png/);
  assert.match(html, /apple-touch-icon\.png/);
  assert.match(html, /manifest\.webmanifest/);
  assert.match(html, /https:\/\/monstergate\.online\/brand\/og-monstergate\.jpg/);
  assert.match(html, /og:image:width" content="1200"/);
  assert.match(html, /twitter:card" content="summary_large_image"/);
  assert.match(html, /theme-color" content="#14060a"/);
  assert.doesNotMatch(html, /icon\.svg/);

  assert.equal(manifest.name, 'Monster Gate');
  assert.equal(manifest.display, 'fullscreen');
  assert.equal(manifest.theme_color, '#14060a');
  assert.ok(manifest.icons.some((i) => i.src.includes('icon-192.png')));
  assert.ok(manifest.icons.some((i) => i.src.includes('icon-512.png')));

  assert.doesNotMatch(main, /readResumeCharacter|rememberResumeCharacter|mg-resume-character/, 'a page restart must never auto-enter a saved hunter');
  assert.match(main, /clearSession\(\);/, 'fresh boot returns to the explicit login gate');
  assert.match(main, /if \(signed\) \{[\s\S]*?this\.openCharacterSelect\(\);/, 'successful email sign-in opens character selection');
  assert.match(main, /signedInWorldContinue\([\s\S]*?enterOnlineWorld\(\)/, 'World 1 sign-in keeps the hunter on World 1');
  assert.match(main, /mountLoading/);
  assert.match(main, /isRotationRecoveryPending/);
  assert.match(main, /mountLoading\(document, \{ skip: rotationReload \|\| inTourFrame \}\)/);
  assert.doesNotMatch(main, /await loadingScreen\.waitForVideo\(\)/, 'WebGL and world generation must start while the intro is playing');
  assert.match(main, /progress\(1, 'Ready'\);[\s\S]*if \(loadingScreen\) await loadingScreen\.dismiss\(\)/, 'the intro is awaited only after the world reports ready');
  assert.match(src('src/ui/boot.js'), /await this\.waitForVideo\(\)/, 'dismiss keeps the final intro frame visible until the world is ready');
  assert.match(main, /this\.safeBoot = isIOS\(\) \|\| isTablet\(\) \|\| !isDesktopGraphics\(\) \|\| killed/);
  assert.match(main, /const BOOT_KEY = 'mg-boot-v2'/);
  assert.match(main, /if \(this\.bootFrames >= 0\)/);
  assert.match(main, /this\.bootFrames === 1/);
  assert.match(main, /this\.enterImmersive\(\{ gesture: false, lock: false \}\)/);
  assert.doesNotMatch(main, /requestGameFullscreen\(true\)/);
  assert.doesNotMatch(main, /lock:\s*this\.isLandscape\(\)\s*&&\s*!tablet/, 'generic touch/click handler must not request orientation lock');
  const immersive = main.slice(main.indexOf('  syncImmersive()'), main.indexOf('  tuckChrome()'));
  assert.match(immersive, /scheduleResize\(\)/, 'orientation and viewport events coalesce renderer resizes');
  assert.doesNotMatch(immersive, /this\.tuckChrome\(\)/, 'orientation changes must not scroll or resize the document to hide browser chrome');
  assert.doesNotMatch(immersive, /setTimeout\(sync, 80\)|setTimeout\(sync, 350\)/, 'avoid repeated delayed resize passes after rotation');
  assert.doesNotMatch(main, /clearSkip/);
  assert.doesNotMatch(src('src/ui/boot.js'), /requestAnimationFrame|keySourceToCanvas\(video/);
  assert.match(theme, /#load-key \{ display: none !important; \}/);
  assert.match(theme, /#loading\.video-playing \.load-poster/);
  assert.match(src('src/ui/charselect.js'), /single-character/);
  assert.match(src('src/style.css'), /#charselect\.single-character \.cs-panel/);
  assert.match(theme, /#loading\.held \.load-glow/);
  assert.match(theme, /#loading\.held #load-video \{ opacity: 1; \}/);
  assert.match(theme, /#loading\.held \.load-poster \{ opacity: 0; \}/);
  assert.match(theme, /prefers-reduced-motion: reduce/);
  assert.match(theme, /mask-image:\s*radial-gradient/);
  assert.match(theme, /#loading \.load-bar \{[\s\S]*height:\s*26px/);
  assert.match(theme, /\.load-cap \{[\s\S]*rotate\(45deg\)/);
  assert.doesNotMatch(theme, /\.load-vignette/);
  assert.doesNotMatch(html, /load-vignette/);
  const stage = theme.slice(theme.indexOf('.load-stage {'), theme.indexOf('.load-glow'));
  assert.match(stage, /min\(92vw,\s*calc\(\(100dvh - var\(--load-chrome\)\) \* 1\.5\)\)/);
  assert.doesNotMatch(stage, /720px/);
  assert.match(theme, /#loading #load-text \{[\s\S]*white-space:\s*nowrap/);
  assert.match(theme, /#loading #load-text \{[\s\S]*overflow:\s*visible/);
  assert.match(src('src/world/world.js'), /Raising the mountains/);
  const loading = html.slice(html.indexOf('id="loading"'), html.indexOf('id="title"'));
  assert.ok(loading.indexOf('id="load-text"') > loading.indexOf('class="load-bar"'));
  assert.ok(loading.indexOf('id="load-text"') < loading.indexOf('id="load-tip"'));

  for (const rel of [
    'public/brand/loading.mp4',
    'public/brand/loading-poster.jpg',
    'public/brand/og-image.jpg',
    'public/brand/og-monstergate.jpg',
    'public/brand/icon-192.png',
    'public/brand/icon-512.png',
    'public/favicon.ico',
    'public/favicon-16.png',
    'public/favicon-32.png',
    'public/apple-touch-icon.png',
  ]) {
    assert.ok(existsSync(file(rel)), rel);
  }
});

test('loading video is served with a content-versioned poster and streams before its full download', () => {
  const html = src('play/index.html');
  const video = readFileSync(file('public/brand/loading.mp4'));
  const cacheKey = createHash('sha256').update(video).digest('hex').slice(0, 12);
  assert.ok(html.includes(`../brand/loading.mp4?v=${cacheKey}`), 'video URL must change when the clip changes');
  assert.equal(html.split(`../brand/loading-poster.jpg?v=${cacheKey}`).length - 1, 2, 'fallback and video share the poster version');
  const moov = video.indexOf('moov');
  const mdat = video.indexOf('mdat');
  assert.ok(moov > 0 && mdat > moov, 'MP4 metadata precedes the video payload');
});

test('every page asks for the dragon browser icon under a new file name, so browsers drop the old cached one', () => {
  for (const page of ['index.html', 'play/index.html', 'admin.html', 'reset-password/index.html']) {
    const html = src(page);
    const links = html.match(/<link rel="(?:icon|apple-touch-icon)"[^>]*>/g) || [];
    assert.ok(links.length > 0, `${page} has an icon`);
    for (const link of links) assert.match(link, /href="(?:\.\.?\/)brand\/dragon\/[\w-]+\.(?:ico|png)"/, `${page}: ${link}`);
  }
  const manifest = JSON.parse(src('public/manifest.webmanifest'));
  for (const icon of manifest.icons) assert.match(icon.src, /^brand\/dragon\/icon-\d+\.png$/);
  const png = (file) => readFileSync(new URL(`../${file}`, import.meta.url));
  for (const [file, size] of [['public/brand/dragon/favicon-16.png', 16], ['public/brand/dragon/favicon-32.png', 32], ['public/brand/dragon/favicon-48.png', 48], ['public/brand/dragon/apple-touch-icon.png', 180], ['public/brand/dragon/icon-192.png', 192], ['public/brand/dragon/icon-512.png', 512], ['public/favicon-32.png', 32], ['public/apple-touch-icon.png', 180]]) {
    const b = png(file);
    assert.equal(b.readUInt32BE(16), size, `${file} width`);
    assert.equal(b.readUInt32BE(20), size, `${file} height`);
  }
  // The icons at the old root paths (still fetched by browsers that probe /favicon.ico) are the same dragon.
  for (const f of ['favicon-16.png', 'favicon-32.png', 'apple-touch-icon.png']) {
    assert.ok(png(`public/${f}`).equals(png(`public/brand/dragon/${f}`)), f);
  }
  assert.ok(existsSync(file('public/brand/dragon/favicon.ico')));
});
