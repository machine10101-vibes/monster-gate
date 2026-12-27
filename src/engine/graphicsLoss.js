/**
 * What the game does when the browser loses its graphics for a moment (its graphics process restarts, a driver
 * resets, a phone takes a tab's memory back).
 *
 * The 3D view comes back by itself: three.js is given a new WebGL context and sends everything again. But the
 * browser also wipes every picture painted on a 2D canvas, and nothing paints those again: the hot bar's items, the
 * portraits, the skill pictures, the minimap, and the painted signs, floors and maps that are textures in the world.
 * A hunter is left with an empty hot bar and a black minimap until they load the page again.
 *
 * So, when graphics come back:
 *   1. every canvas given to keepCanvas / keepPainted gets its pixels back (they were copied when it was painted), and
 *      a texture made from it is sent to the graphics card again;
 *   2. everything that said onGraphicsRestored is told, in the order it asked: caches of painted pictures are
 *      emptied first, then the screen is painted again.
 *
 * Nothing here needs a browser to load, so the Node tests can read it.
 */

/** How long after the last sign of graphics coming back the painting waits: the canvases come back one by one. */
export const REPAINT_MS = 160;
/**
 * A second painting, in a browser that does not say when it has given its 2D canvases back (no `contextrestored`
 * event was seen): there, one of them may still have been wiped when the first painting was done.
 */
export const REPAINT_AGAIN_MS = 1500;

const listeners = [];
/** canvas -> { image, textures } for every canvas whose pixels are kept. The canvas is not held: when the world lets go of it, so does this. */
let snaps = new WeakMap();
/** WeakRefs to those canvases, to walk them. */
let refs = new Set();
const watched = new WeakSet();
let timer = 0;
let again = 0;
let passes = 0;
let saw2d = false;
let clock = {
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (id) => clearTimeout(id),
};

const hold = (thing) => (typeof WeakRef === 'function' ? new WeakRef(thing) : { deref: () => thing });

function context2d(canvas) {
  try {
    return canvas?.getContext?.('2d') || null;
  } catch {
    return null;
  }
}

/** Put one kept canvas's pixels back, and have its textures sent again. False when it is not kept or would not take them. */
export function restoreCanvas(canvas) {
  const snap = snaps.get(canvas);
  if (!snap) return false;
  const ctx = context2d(canvas);
  if (!ctx) return false;
  try {
    ctx.putImageData(snap.image, 0, 0);
  } catch {
    return false;
  }
  for (const ref of snap.textures) {
    const texture = ref.deref();
    if (texture) texture.needsUpdate = true;
    else snap.textures.delete(ref);
  }
  return true;
}

/**
 * Keep a painted canvas's pixels, so they can be put back when the browser wipes it. For a canvas that is painted
 * once and then only read (a den's map, a sign); call it again after painting it anew. `image`: its pixels as an
 * ImageData, when the painter already has them, to save reading them back.
 */
export function keepCanvas(canvas, image = null) {
  if (!canvas || typeof canvas.getContext !== 'function' || !(canvas.width > 0) || !(canvas.height > 0)) return canvas;
  let pixels = image && image.width === canvas.width && image.height === canvas.height ? image : null;
  if (!pixels) {
    try {
      pixels = context2d(canvas)?.getImageData(0, 0, canvas.width, canvas.height) || null;
    } catch {
      pixels = null;
    }
  }
  if (!pixels) return canvas;
  const had = snaps.get(canvas);
  if (had) {
    had.image = pixels;
    return canvas;
  }
  snaps.set(canvas, { image: pixels, textures: new Set() });
  refs.add(hold(canvas));
  // The browser says when it has given this canvas back: put its pixels in again at once.
  canvas.addEventListener?.('contextrestored', () => {
    restoreCanvas(canvas);
    graphicsRestored('2d');
  });
  return canvas;
}

/** Keep the pixels of the canvas a texture was made from (THREE.CanvasTexture). Gives the texture back. */
export function keepPainted(texture, image = null) {
  const canvas = texture?.image;
  keepCanvas(canvas, image);
  const snap = canvas && snaps.get(canvas);
  if (snap && ![...snap.textures].some((ref) => ref.deref() === texture)) snap.textures.add(hold(texture));
  return texture;
}

/** Put every kept canvas's pixels back. Gives how many took them. */
export function restoreKept() {
  let n = 0;
  for (const ref of [...refs]) {
    const canvas = ref.deref();
    if (!canvas) {
      refs.delete(ref);
      continue;
    }
    if (restoreCanvas(canvas)) n++;
  }
  return n;
}

/**
 * Be told when graphics have come back and the pictures need painting again. `order`: lower is told sooner; caches
 * of painted pictures empty themselves at 0, what paints the screen from them comes after. Gives a function that
 * stops the telling.
 */
export function onGraphicsRestored(fn, order = 10) {
  const entry = { fn, order };
  listeners.push(entry);
  listeners.sort((a, b) => a.order - b.order);
  return () => {
    const i = listeners.indexOf(entry);
    if (i >= 0) listeners.splice(i, 1);
  };
}

function repaint(why) {
  passes++;
  const info = { why, pass: passes, kept: restoreKept() };
  for (const { fn } of [...listeners]) {
    try {
      fn(info);
    } catch (err) {
      // One painter failing must not leave the rest of the screen blank.
      console.warn('graphics repaint', err);
    }
  }
}

/**
 * Graphics have come back (or look to have): paint everything again, shortly. Called many times in a burst as the
 * browser hands the canvases back, it paints once after the last of them. Where the browser never said a 2D canvas
 * was back, it paints once more a little later (REPAINT_AGAIN_MS).
 */
export function graphicsRestored(why = 'restored') {
  if (why === '2d') saw2d = true;
  if (timer) clock.clear(timer);
  if (again) clock.clear(again);
  again = 0;
  timer = clock.set(() => {
    timer = 0;
    const told = saw2d;
    saw2d = false;
    repaint(why);
    if (told) return;
    again = clock.set(() => {
      again = 0;
      repaint(`${why}-again`);
    }, REPAINT_AGAIN_MS);
  }, REPAINT_MS);
}

/** Watch one canvas that is not on the page (a renderer of pictures off screen) for its graphics coming back. */
export function watchCanvas(canvas, why = 'webgl') {
  if (!canvas?.addEventListener || watched.has(canvas)) return;
  watched.add(canvas);
  canvas.addEventListener('webglcontextrestored', () => graphicsRestored(why));
}

/**
 * Watch the page: the game's own canvas getting its WebGL context back, and any 2D canvas on the page being handed
 * back by the browser. Neither event bubbles, so they are caught on the way down.
 */
export function watchPage(doc = typeof document !== 'undefined' ? document : null) {
  if (!doc?.addEventListener || watched.has(doc)) return;
  watched.add(doc);
  doc.addEventListener('webglcontextrestored', () => graphicsRestored('webgl'), true);
  doc.addEventListener('contextrestored', () => graphicsRestored('2d'), true);
}

/** How many canvases have their pixels kept, and how much memory that is. For the device report and for tests. */
export function keptStats() {
  let count = 0;
  let bytes = 0;
  for (const ref of [...refs]) {
    const canvas = ref.deref();
    const snap = canvas && snaps.get(canvas);
    if (!snap) {
      refs.delete(ref);
      continue;
    }
    count++;
    bytes += snap.image?.data?.length || 0;
  }
  return { count, bytes, passes };
}

/** For tests: forget everything, and take a clock to run by. */
export function resetGraphicsLoss(testClock = null) {
  if (timer) clock.clear(timer);
  if (again) clock.clear(again);
  timer = 0;
  again = 0;
  passes = 0;
  saw2d = false;
  listeners.length = 0;
  snaps = new WeakMap();
  refs = new Set();
  clock = testClock || { set: (fn, ms) => setTimeout(fn, ms), clear: (id) => clearTimeout(id) };
}
