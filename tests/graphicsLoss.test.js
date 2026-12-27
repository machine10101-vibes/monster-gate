/**
 * When the browser loses its graphics for a moment it wipes every 2D canvas. src/engine/graphicsLoss.js puts the
 * kept ones back and has the rest painted again. These run it with stand-in canvases and a clock of their own.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  REPAINT_AGAIN_MS,
  REPAINT_MS,
  graphicsRestored,
  keepCanvas,
  keepPainted,
  keptStats,
  onGraphicsRestored,
  resetGraphicsLoss,
  restoreKept,
  watchCanvas,
  watchPage,
} from '../src/engine/graphicsLoss.js';

/** A clock the test moves. */
function fakeClock() {
  let now = 0;
  let seq = 0;
  const jobs = new Map();
  return {
    set(fn, ms) { jobs.set(++seq, { at: now + ms, fn }); return seq; },
    clear(id) { jobs.delete(id); },
    advance(ms) {
      const until = now + ms;
      for (;;) {
        const due = [...jobs.entries()].filter(([, j]) => j.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        jobs.delete(due[0]);
        now = due[1].at;
        due[1].fn();
      }
      now = until;
    },
  };
}

/** A canvas as far as this module can tell: pixels that can be read, written and wiped, and events. */
function fakeCanvas(w = 2, h = 2, fill = 7) {
  const listeners = new Map();
  const canvas = {
    width: w,
    height: h,
    pixels: new Uint8ClampedArray(w * h * 4).fill(fill),
    reads: 0,
    getContext(kind) {
      assert.equal(kind, '2d');
      return {
        getImageData: () => { canvas.reads++; return { width: w, height: h, data: canvas.pixels.slice() }; },
        putImageData: (image) => { canvas.pixels.set(image.data); },
      };
    },
    addEventListener(type, fn) { (listeners.get(type) || listeners.set(type, []).get(type)).push(fn); },
    fire(type) { for (const fn of listeners.get(type) || []) fn({ type }); },
    wipe() { canvas.pixels.fill(0); },
    ink() { return canvas.pixels.reduce((n, v) => n + (v ? 1 : 0), 0); },
  };
  return canvas;
}

test('a kept canvas gets its pixels back, and its texture is sent again', () => {
  resetGraphicsLoss(fakeClock());
  const canvas = fakeCanvas();
  const texture = { image: canvas, needsUpdate: false };
  assert.equal(keepPainted(texture), texture, 'gives the texture back, to wrap where it is made');
  assert.deepEqual({ count: keptStats().count, bytes: keptStats().bytes }, { count: 1, bytes: 16 });

  canvas.wipe();
  assert.equal(canvas.ink(), 0);
  assert.equal(restoreKept(), 1);
  assert.equal(canvas.ink(), 16);
  assert.equal(texture.needsUpdate, true);
});

test('pixels the painter already holds are kept as they are, not read back', () => {
  resetGraphicsLoss(fakeClock());
  const canvas = fakeCanvas(2, 2, 0);
  const image = { width: 2, height: 2, data: new Uint8ClampedArray(16).fill(9) };
  keepCanvas(canvas, image);
  assert.equal(canvas.reads, 0);
  restoreKept();
  assert.equal(canvas.pixels[0], 9);

  // Pixels of another size are not this canvas's: read its own.
  const other = fakeCanvas(2, 2, 5);
  keepCanvas(other, { width: 4, height: 4, data: new Uint8ClampedArray(64) });
  assert.equal(other.reads, 1);
  other.wipe();
  restoreKept();
  assert.equal(other.pixels[0], 5);
});

test('keeping a canvas again keeps how it looks now; two textures of one canvas are both sent again', () => {
  resetGraphicsLoss(fakeClock());
  const canvas = fakeCanvas(2, 2, 1);
  const a = keepPainted({ image: canvas, needsUpdate: false });
  const b = keepPainted({ image: canvas, needsUpdate: false });
  keepPainted(a);
  assert.equal(keptStats().count, 1);
  canvas.pixels.fill(3);
  keepCanvas(canvas);
  canvas.wipe();
  restoreKept();
  assert.equal(canvas.pixels[0], 3);
  assert.ok(a.needsUpdate && b.needsUpdate);
});

test('the browser handing one kept canvas back puts its pixels in at once', () => {
  const clock = fakeClock();
  resetGraphicsLoss(clock);
  const canvas = fakeCanvas();
  keepCanvas(canvas);
  canvas.wipe();
  canvas.fire('contextrestored');
  assert.equal(canvas.ink(), 16, 'before any timer');
});

test('what is not a canvas, or cannot be read, is left alone', () => {
  resetGraphicsLoss(fakeClock());
  assert.equal(keepCanvas(null), null);
  assert.equal(keepPainted(null), null);
  const video = { image: { videoWidth: 4 } };
  assert.equal(keepPainted(video), video);
  const sealed = { width: 2, height: 2, getContext: () => { throw new Error('no'); } };
  assert.equal(keepCanvas(sealed), sealed);
  const none = { width: 0, height: 0, getContext: () => null };
  keepCanvas(none);
  assert.equal(keptStats().count, 0);
  assert.equal(restoreKept(), 0);
});

test('a burst of canvases coming back paints once, after the last of them, in order', () => {
  const clock = fakeClock();
  resetGraphicsLoss(clock);
  const canvas = fakeCanvas();
  keepCanvas(canvas);
  const told = [];
  onGraphicsRestored((info) => told.push(['screen', info.why, canvas.ink()]), 10);
  onGraphicsRestored(() => told.push(['caches']), 0);

  canvas.wipe();
  graphicsRestored('webgl');
  clock.advance(REPAINT_MS - 10);
  graphicsRestored('2d');
  clock.advance(REPAINT_MS - 10);
  assert.deepEqual(told, [], 'still waiting for the last of them');
  clock.advance(10);
  // Caches are emptied before the screen is painted, and the kept pixels are back before either.
  assert.deepEqual(told, [['caches'], ['screen', '2d', 16]]);
  // The browser said when its 2D canvases were back, so that was all of them: no second painting.
  clock.advance(60_000);
  assert.equal(told.length, 2);
  assert.equal(keptStats().passes, 1);
});

test('a browser that never says its 2D canvases are back gets a second painting a little later', () => {
  const clock = fakeClock();
  resetGraphicsLoss(clock);
  const told = [];
  onGraphicsRestored((info) => told.push(info.why));
  graphicsRestored('webgl');
  clock.advance(REPAINT_MS);
  assert.deepEqual(told, ['webgl']);
  clock.advance(REPAINT_AGAIN_MS);
  assert.deepEqual(told, ['webgl', 'webgl-again']);
  clock.advance(60_000);
  assert.equal(told.length, 2, 'and then no more');

  // Graphics lost again before the second painting: it starts over, and is not painted twice at once.
  graphicsRestored('webgl');
  clock.advance(REPAINT_MS + 100);
  graphicsRestored('webgl');
  clock.advance(REPAINT_MS);
  assert.deepEqual(told.slice(2), ['webgl', 'webgl']);
  clock.advance(REPAINT_AGAIN_MS);
  assert.deepEqual(told.slice(4), ['webgl-again']);
});

test('one painter failing does not stop the others, and a painter can stop being told', () => {
  const clock = fakeClock();
  resetGraphicsLoss(clock);
  const warn = console.warn;
  console.warn = () => {};
  try {
    let n = 0;
    onGraphicsRestored(() => { throw new Error('broken painter'); }, 1);
    const stop = onGraphicsRestored(() => n++, 2);
    graphicsRestored();
    clock.advance(REPAINT_MS);
    assert.equal(n, 1);
    stop();
    clock.advance(REPAINT_AGAIN_MS);
    assert.equal(n, 1);
  } finally {
    console.warn = warn;
  }
});

test('the page and a renderer off screen are watched for graphics coming back', () => {
  const clock = fakeClock();
  resetGraphicsLoss(clock);
  let n = 0;
  onGraphicsRestored(() => n++);
  const heard = [];
  const doc = { addEventListener: (type, fn, capture) => heard.push({ type, fn, capture }) };
  watchPage(doc);
  watchPage(doc);
  // Neither event bubbles: both are caught on the way down.
  assert.deepEqual(heard.map((h) => [h.type, h.capture]), [['webglcontextrestored', true], ['contextrestored', true]]);
  heard[0].fn();
  clock.advance(REPAINT_MS);
  assert.equal(n, 1);

  const off = fakeCanvas();
  watchCanvas(off);
  watchCanvas(off);
  off.fire('webglcontextrestored');
  clock.advance(REPAINT_MS);
  assert.equal(n, 2, 'once, though it was watched twice');
  watchPage(null);
  watchCanvas(null);
});
