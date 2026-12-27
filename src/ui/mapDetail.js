import { captureMapPhoto, mapPhotoMaxPx } from '../world/mapPhoto.js';
import { casTilesIn, paintCasGround } from '../world/mapGround.js';
import { buildCasPreview, casPreview, clearCasPreviews } from '../world/mapCasPreview.js';
import { W as TILE_W } from '../world/terrain.js';
import { CAS_ORIGIN, CAS_REGION, CAS_TILE } from '../data/casindora.js';

/**
 * The world map's close view. Past a little zoom the painted map gives way, square by square, to the world itself
 * seen from straight above: a photo of the real ground, buildings, trees and water where the world is built (all of
 * Noreldin and Falenstine, and the Casindora tiles built around the hunter), and the exact ground textures, roads,
 * rivers and lakes elsewhere on Casindora until a hunter has been there. Two levels of squares: wide ones while
 * moderately zoomed in, fine ones when close.
 *
 * Squares are made one at a time from the game loop (`game.mapDetailStep`), nearest the middle of the view first,
 * and kept for the rest of the session.
 */

/** [world units per square, screen pixels per world unit at which the level starts]. */
export const DETAIL_LEVELS = [
  { size: 160, from: 1.5 },
  { size: 40, from: 5 },
];
/** Pixels across one square's picture. */
const DETAIL_PX = 320;
/** Pictures kept for the session. */
const CACHE_MAX = 80;
/** Time per frame for painting unbuilt Casindora ground, in milliseconds. */
const PAINT_BUDGET = 5;
/** Painting Casindora's ground also runs between frames while the map is open, in slices this long (ms). */
const PUMP_SLICE = 8;

const cache = new Map();
/** Falenstine's country: a square of whole tiles. */
const FAL = { x: CAS_ORIGIN.x + CAS_REGION[0] * CAS_TILE, z: CAS_ORIGIN.z + CAS_REGION[1] * CAS_TILE, w: (CAS_REGION[2] - CAS_REGION[0]) * CAS_TILE };
/** World units past a square's edge whose unbuilt tiles are made for its photo. */
const EDGE = 4;

const overlaps = (ax, az, aw, bx, bz, bw) => ax < bx + bw && ax + aw > bx && az < bz + bw && az + aw > bz;

/** The lands built in the world that touch a square, as [x0, z0] corners (every land is one tile, TILE_W across). */
function landsIn(world, x0, z0, size) {
  const out = [];
  for (const l of world.lands || []) if (overlaps(x0, z0, size, l.x0, l.z0, TILE_W)) out.push([l.x0, l.z0]);
  return out;
}

/** True when the point lies on one of the given lands. */
const onLand = (lands, x, z) => lands.some(([lx, lz]) => x >= lx && z >= lz && x < lx + TILE_W && z < lz + TILE_W);

/**
 * How a square can be shown, or null for open sea (which the painted map already shows):
 * - kind 'photo': the built world covers it; 'preview': some of it is Casindora not built yet, photographed from its
 *   map previews (mapCasPreview.js), listed in `tiles`;
 * - `sea`: part of it lies in Casindora's grid with no land at all, painted as open water after the photo.
 */
export function squarePlan(world, x0, z0, size) {
  const lands = landsIn(world, x0, z0, size);
  // Falenstine's country, while it is not made: the painted map shows it (world.js showFar), and there is nothing closer.
  if (world.raised && !world.raised.has('casindora') && overlaps(x0, z0, size, FAL.x, FAL.z, FAL.w)) return null;
  const cas = world.casindora;
  const tiles = [];
  let sea = false;
  const inside = new Set(casTilesIn(x0, z0, size).map((t) => t.key));
  if (cas) {
    // A little past the square, so trees on the next tile that lean over its edge are in the picture too.
    for (const t of casTilesIn(x0 - EDGE, z0 - EDGE, size + EDGE * 2)) {
      const candidate = !cas.byKey || cas.byKey.has(t.key);
      if (candidate && !cas.tiles?.has(t.key)) {
        tiles.push(t);
        continue;
      }
      if (!inside.has(t.key)) continue;
      if (sea) continue;
      // The part of this tile inside the square: open wherever no land lies over it.
      const tx0 = Math.max(x0, CAS_ORIGIN.x + t.cx * CAS_TILE);
      const tz0 = Math.max(z0, CAS_ORIGIN.z + t.cz * CAS_TILE);
      const tx1 = Math.min(x0 + size, CAS_ORIGIN.x + (t.cx + 1) * CAS_TILE);
      const tz1 = Math.min(z0 + size, CAS_ORIGIN.z + (t.cz + 1) * CAS_TILE);
      for (let j = 0; j < 4 && !sea; j++)
        for (let i = 0; i < 4 && !sea; i++)
          if (!onLand(lands, tx0 + ((i + 0.5) / 4) * (tx1 - tx0), tz0 + ((j + 0.5) / 4) * (tz1 - tz0))) sea = true;
    }
  }
  if (!lands.length && !tiles.some((t) => inside.has(t.key))) return null;
  return { kind: tiles.length ? 'preview' : 'photo', tiles, sea };
}

/** The kind of picture a square gets: 'photo', 'preview' or null. */
export function chunkKind(world, x0, z0, size) {
  return squarePlan(world, x0, z0, size)?.kind ?? null;
}

function remember(key, entry) {
  cache.delete(key);
  cache.set(key, entry);
  while (cache.size > CACHE_MAX) {
    const old = cache.keys().next().value;
    cache.get(old)?.canvas.remove();
    cache.delete(old);
  }
}

/** Forget every picture (for tests, or after the world is rebuilt). */
export function clearMapDetail() {
  for (const e of cache.values()) e.canvas.remove();
  cache.clear();
}

/**
 * Mount the close view inside the map's zooming layer. `mapW`/`mapH` are the map's size in world units and `ox`/`oz`
 * its top-left corner. Returns { update(view), destroy() }.
 */
export function mountMapDetail({ game, fit, frame, mapW, mapH, ox, oz, onFrame }) {
  const layer = document.createElement('div');
  layer.className = 'playmap-detail';
  fit.appendChild(layer);
  let queue = [];
  let job = null;
  let lastView = null;
  let alive = true;

  // The layer is counter-scaled so squares are laid out in screen pixels. Placed in the zoomed map's own pixels, the
  // browser rounds each square to a whole pixel before zooming, which at 48x leaves 48-pixel gaps and shifts places.
  let layerW = 0;
  let layerH = 0;
  const sizeLayer = (view) => {
    const s = Number((view?.scale || 1).toFixed(3));
    layerW = (fit.offsetWidth || 1) * s;
    layerH = (fit.offsetHeight || 1) * s;
    layer.style.width = `${layerW}px`;
    layer.style.height = `${layerH}px`;
    layer.style.transform = `scale(${1 / s})`;
  };
  const place = (canvas, x0, z0, size) => {
    // Shared edges round the same way, so neighbours meet without a hairline.
    const l = Math.round(((x0 - ox) / mapW) * layerW);
    const t = Math.round(((z0 - oz) / mapH) * layerH);
    const r = Math.round(((x0 + size - ox) / mapW) * layerW);
    const b = Math.round(((z0 + size - oz) / mapH) * layerH);
    canvas.style.left = `${l}px`;
    canvas.style.top = `${t}px`;
    canvas.style.width = `${r - l}px`;
    canvas.style.height = `${b - t}px`;
  };

  /** Screen pixels per world unit at the current zoom. */
  const ppu = (view) => ((fit.offsetWidth || 1) * view.scale) / mapW;

  /** The world rectangle in view, from where the zoomed map sits inside its frame. */
  const visibleRect = () => {
    const f = fit.getBoundingClientRect();
    const r = frame.getBoundingClientRect();
    if (!f.width || !f.height) return null;
    const u0 = Math.max(0, (r.left - f.left) / f.width);
    const u1 = Math.min(1, (r.right - f.left) / f.width);
    const v0 = Math.max(0, (r.top - f.top) / f.height);
    const v1 = Math.min(1, (r.bottom - f.top) / f.height);
    if (u1 <= u0 || v1 <= v0) return null;
    return { x0: ox + u0 * mapW, x1: ox + u1 * mapW, z0: oz + v0 * mapH, z1: oz + v1 * mapH };
  };

  const update = (view) => {
    if (!alive) return;
    lastView = view;
    sizeLayer(view);
    const world = game.world;
    const k = ppu(view);
    const level = [...DETAIL_LEVELS].reverse().find((l) => k >= l.from);
    const rect = level && world?.realm === 'over' ? visibleRect() : null;
    const want = new Set();
    queue = [];
    if (rect) {
      const cx = (rect.x0 + rect.x1) / 2;
      const cz = (rect.z0 + rect.z1) / 2;
      // The wide squares stay underneath while the fine ones come in.
      for (const lv of DETAIL_LEVELS) {
        if (lv.from > level.from) continue;
        const fine = lv === level;
        const s = lv.size;
        for (let z = Math.floor(rect.z0 / s) * s; z < rect.z1; z += s) {
          for (let x = Math.floor(rect.x0 / s) * s; x < rect.x1; x += s) {
            const key = `${s}:${x}:${z}`;
            const have = cache.get(key);
            if (!fine && !have) continue;
            if (have) {
              want.add(key);
              place(have.canvas, x, z, s);
              if (!have.canvas.isConnected || have.canvas.parentNode !== layer) layer.appendChild(have.canvas);
              // Only flat ground painted when a preview could not be made is taken again.
              if (!fine || have.kind !== 'ground') continue;
            }
            const plan = squarePlan(world, x, z, s);
            if (!plan) continue;
            queue.push({ key, x0: x, z0: z, size: s, ...plan, d: Math.hypot(x + s / 2 - cx, z + s / 2 - cz) });
          }
        }
      }
      queue.sort((a, b) => a.d - b.d);
    }
    kick();
    for (const [key, e] of cache) if (!want.has(key) && e.canvas.parentNode === layer) e.canvas.remove();
    layer.classList.toggle('fine', !!level && level.size === DETAIL_LEVELS[DETAIL_LEVELS.length - 1].size);
  };

  const finish = (item, canvas) => {
    canvas.className = `playmap-detail-sq ${item.kind} s${item.size}`;
    place(canvas, item.x0, item.z0, item.size);
    const old = cache.get(item.key);
    old?.canvas.remove();
    remember(item.key, { canvas, kind: item.kind });
    layer.appendChild(canvas);
  };

  /** Advance the preview being made for up to `budget` ms. */
  const runJob = (budget) => {
    const t0 = performance.now();
    while (job && performance.now() - t0 < budget) {
      let r;
      try {
        r = job.it.next();
      } catch (e) {
        console.error('map preview', e);
        job.item.failed = true;
        job = null;
        break;
      }
      if (r.done) {
        if (r.value) finish(job.item, job.canvas);
        job = null;
      }
    }
  };

  const ready = (item) => item.kind === 'photo' || item.tiles.every((t) => casPreview(t.key));

  /** Make the previews of the nearest square still missing some, a step at a time. */
  const startPreview = () => {
    if (job) return;
    const item = queue.find((q) => q.kind === 'preview' && !q.failed && !ready(q));
    if (!item) return;
    const world = game.world;
    job = {
      item,
      it: (function* previews() {
        for (const t of item.tiles) {
          if (casPreview(t.key)) continue;
          const made = yield* buildCasPreview(world, t.cx, t.cz);
          if (!made) {
            item.failed = true;
            return false;
          }
        }
        return false;
      })(),
    };
  };

  // Previews are made from tile data alone, so they need not wait for frames: a short slice between frames keeps
  // them coming in quickly even when the game draws slowly behind the open map.
  let pumping = false;
  const pump = () => {
    if (!alive) {
      pumping = false;
      return;
    }
    startPreview();
    runJob(PUMP_SLICE);
    if (!job) startPreview();
    if (job) setTimeout(pump, 0);
    else pumping = false;
  };
  const kick = () => {
    if (pumping || !alive) return;
    if (!job && !queue.some((q) => q.kind === 'preview' && !q.failed && !ready(q))) return;
    pumping = true;
    setTimeout(pump, 0);
  };

  /** Paint flat ground (or open water) over the parts of a picture that `keep` does not keep. */
  const paintOver = (item, canvas, keep) => {
    const it = paintCasGround(game.world, item.x0, item.z0, item.size, canvas, keep);
    let r = it.next();
    while (!r.done) r = it.next();
    return r.value;
  };

  /** One step of work from the game loop. Returns true when the frame's lighting must be put back (a photo). */
  const step = () => {
    if (!alive) return false;
    onFrame?.();
    runJob(PAINT_BUDGET);
    kick();
    // One picture per frame, the nearest square that is ready for it.
    const i = queue.findIndex((q) => q.failed || ready(q));
    if (i < 0) return false;
    const [item] = queue.splice(i, 1);
    if (cache.has(item.key) && cache.get(item.key).kind !== 'ground') return false;
    const S = Math.min(DETAIL_PX, mapPhotoMaxPx(game));
    if (S < 64) return false;
    const canvas = document.createElement('canvas');
    canvas.width = S;
    canvas.height = S;
    const lands = landsIn(game.world, item.x0, item.z0, item.size);
    if (item.failed) {
      // No preview could be made: the ground's own textures, flat, keeping nothing.
      item.kind = 'ground';
      canvas.width = canvas.height = DETAIL_PX;
      try {
        if (paintOver(item, canvas, null)) finish(item, canvas);
      } catch (e) {
        console.error('map ground', e);
      }
      return false;
    }
    let ok = false;
    try {
      const extras = item.tiles.map((t) => casPreview(t.key)).filter(Boolean);
      ok = captureMapPhoto(game, item.x0, item.z0, item.size, canvas, extras);
      if (ok && item.sea) {
        const covered = lands.concat(item.tiles.map((t) => [CAS_ORIGIN.x + t.cx * CAS_TILE, CAS_ORIGIN.z + t.cz * CAS_TILE]));
        paintOver(item, canvas, (x, z) => onLand(covered, x, z));
      }
    } catch (e) {
      console.error('map photo', e);
      ok = false;
    }
    if (ok) finish(item, canvas);
    return true;
  };

  game.mapDetailStep = step;
  return {
    update,
    /** Re-run the last view, e.g. after the map was laid out. */
    refresh: () => lastView && update(lastView),
    destroy() {
      alive = false;
      if (game.mapDetailStep === step) game.mapDetailStep = null;
      // The previews are only for an open map; the pictures made from them are kept.
      clearCasPreviews();
      for (const e of cache.values()) if (e.canvas.parentNode === layer) e.canvas.remove();
      layer.remove();
    },
    get pending() {
      return queue.length + (job ? 1 : 0);
    },
  };
}
