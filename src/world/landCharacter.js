import { clamp, hash2, smoothstep, valueNoise } from '../engine/voxel.js';
import { TILE } from '../engine/materials.js';
import { W, WATER_Y, ZONE } from './terrain.js';
import { lookOf } from './landBlend.js';

/**
 * What tells one land of Noreldin from the next, drawn into the ground.
 *
 * The green lands were one lawn from Harefield to Hayfield, the desert one flat sheet, the snow one flat grey and
 * the ash one flat black. Here each land's ground takes its own character: drifts of the flowers it is known for,
 * dunes with a lit face and a shaded one, snow scoured into ridges with a trodden road through it, veins of ember
 * in the ash, turf creeping back over bare rock, and crops of their own colour in the fields.
 *
 * It is the drawn ground only (`land.look`). Heights, zones and what may be walked, dug or gathered are the plan's
 * and stay as they are, and every choice hangs on world position alone, so every player sees the same land.
 */

/**
 * The flowers of each land, in the order its drifts choose from. `cover` is how much of its open grass they take,
 * `shade` how far they grow in under trees (0 keeps to open ground).
 */
export const MEADOWS = {
  harefield: { kinds: ['poppy', 'daisy', 'cornflower'], cover: 0.42 },
  northleas: { kinds: ['daisy', 'buttercup', 'thrift'], cover: 0.3 },
  goldmead: { kinds: ['buttercup', 'goldenrod', 'buttercup', 'daisy'], cover: 0.46, shade: 0.5 },
  brookside: { kinds: ['foxglove', 'lupin', 'daisy'], cover: 0.36, shade: 0.4 },
  eastleas: { kinds: ['cornflower', 'daisy', 'lupin'], cover: 0.4 },
  southford: { kinds: ['buttercup', 'daisy', 'poppy'], cover: 0.26 },
  longacre: { kinds: ['poppy', 'cornflower', 'daisy'], cover: 0.32 },
  hayfield: { kinds: ['daisy', 'poppy', 'buttercup'], cover: 0.24 },
  gilantreNw: { kinds: ['lupin', 'daisy', 'buttercup'], cover: 0.3 },
  gilantreNe: { kinds: ['poppy', 'daisy'], cover: 0.26 },
  gilantreSw: { kinds: ['daisy', 'foxglove', 'cornflower'], cover: 0.3 },
  gilantreSe: { kinds: ['cornflower', 'buttercup'], cover: 0.26 },
  silverrunNorth: { kinds: ['bluebell', 'ramsons', 'foxglove'], cover: 0.36, shade: 1 },
  silverrunWest: { kinds: ['ramsons', 'bluebell', 'lupin'], cover: 0.32, shade: 1 },
  silverrunEast: { kinds: ['bluebell', 'moonstar', 'ramsons'], cover: 0.38, shade: 1 },
  silverrunRiver: { kinds: ['bluebell', 'foxglove'], cover: 0.32, shade: 1 },
  silverrunPeak: { kinds: ['heather', 'bluebell'], cover: 0.36, shade: 1 },
  seawind: { kinds: ['thrift', 'daisy', 'thrift'], cover: 0.42 },
  darkbough: { kinds: ['foxglove', 'bluebell'], cover: 0.28, shade: 1 },
  mossmere: { kinds: ['ramsons', 'bluebell', 'moonstar'], cover: 0.32, shade: 1 },
  rimewood: { kinds: ['gentian', 'heather'], cover: 0.32, shade: 1 },
  pinestrand: { kinds: ['heather', 'thrift', 'heather'], cover: 0.36, shade: 0.9 },
  elmshade: { kinds: ['bluebell', 'foxglove', 'ramsons'], cover: 0.36, shade: 1 },
  coldridge: { kinds: ['heather', 'gentian'], cover: 0.36, shade: 0.9 },
  silverleaf: { kinds: ['moonstar', 'lupin'], cover: 0.36, shade: 0.8 },
  mistneck: { kinds: ['lantana', 'moonstar'], cover: 0.26, shade: 0.7 },
  lagoon: { kinds: ['lantana', 'moonstar'], cover: 0.22, shade: 0.7 },
  sunken: { kinds: ['lantana', 'foxglove'], cover: 0.22, shade: 0.7 },
  canopy: { kinds: ['foxglove', 'lantana'], cover: 0.22, shade: 0.7 },
  tigerwood: { kinds: ['lantana', 'goldenrod'], cover: 0.24, shade: 0.7 },
  shellbeach: { kinds: ['lantana', 'thrift'], cover: 0.24, shade: 0.7 },
  pirateshore: { kinds: ['lantana', 'daisy'], cover: 0.22, shade: 0.7 },
  fernreach: { kinds: ['foxglove', 'lantana'], cover: 0.22, shade: 0.7 },
  mistvale: { kinds: ['moonstar', 'lupin'], cover: 0.24, shade: 0.8 },
  vinecrest: { kinds: ['lantana', 'foxglove'], cover: 0.22, shade: 0.7 },
  sunfeather: { kinds: ['goldenrod', 'lantana'], cover: 0.26, shade: 0.7 },
  greenbowl: { kinds: ['lantana', 'daisy'], cover: 0.4 },
  glassroad: { kinds: ['lantana', 'daisy'], cover: 0.3 },
  deepwell: { kinds: ['lantana', 'daisy'], cover: 0.4 },
  sunspill: { kinds: ['daisy', 'goldenrod'], cover: 0.3 },
  falenstine: { kinds: ['poppy', 'daisy', 'cornflower', 'buttercup'], cover: 0.36, shade: 0.4, wide: true },
};

/** Drawn colour of each flower over grass, as a share of the turf's own (linear light, against the grass sheet's mean). */
export const BLOOM = {
  poppy: [1.75, 0.62, 0.62],
  daisy: [1.75, 1.36, 1.9],
  buttercup: [1.95, 1.32, 0.42],
  goldenrod: [1.9, 1.16, 0.36],
  cornflower: [0.72, 0.82, 1.95],
  foxglove: [1.6, 0.74, 1.7],
  lupin: [1.06, 0.76, 1.95],
  bluebell: [0.7, 0.8, 1.95],
  ramsons: [1.4, 1.36, 1.7],
  thrift: [1.9, 0.92, 1.6],
  heather: [1.45, 0.72, 1.5],
  lantana: [1.95, 0.92, 0.42],
  gentian: [0.6, 0.76, 1.95],
  moonstar: [1.3, 1.3, 1.95],
  kingcup: [1.95, 1.3, 0.36],
  cottongrass: [1.6, 1.4, 1.8],
  edelweiss: [1.6, 1.4, 1.85],
  verbena: [1.8, 0.7, 1.7],
};

/** How deep into a land its own drifts start, in cells: at the border both lands' flowers thin out. */
const MARGIN = 10;

/**
 * The drift of flowers at a cell: `{ kind, k }`, `k` from 0 at its hem to 1 in its heart, or null on plain grass.
 * Drifts are long and lie across the slope of the wind, a few steps to a stone's throw wide.
 */
export function bloomAt(land, wx, wz) {
  const def = MEADOWS[land.kind];
  if (!def) return null;
  const lx = wx - land.x0;
  const lz = wz - land.z0;
  // A country of many lands with one set of flowers (`wide`) keeps its drifts whole across its own borders.
  const rim = def.wide ? 1 : smoothstep(0, MARGIN, Math.min(lx, lz, W - 1 - lx, W - 1 - lz));
  if (rim <= 0) return null;
  const u = wx * 0.82 + wz * 0.57;
  const v = wz * 0.82 - wx * 0.57;
  const bend = valueNoise(wx * 0.05, wz * 0.05, 6101) * 14;
  const n = valueNoise((u + bend) * 0.034, (v + bend) * 0.072, 6103) * 0.68 + valueNoise(wx * 0.17, wz * 0.17, 6107) * 0.32;
  // Value noise bunches round the half, so `cover` is read off where its spread really lies.
  const from = 0.72 - def.cover * 0.46;
  const k = smoothstep(from, from + 0.17, n) * rim;
  if (k < 0.04) return null;
  const pick = valueNoise(wx * 0.021 + 7, wz * 0.021, 6111 + (land.kind.length % 5));
  const i = Math.floor(clamp((pick - 0.24) / 0.52, 0, 0.999) * def.kinds.length);
  return { kind: def.kinds[i], k, shade: def.shade || 0 };
}

const GREEN = new Set([TILE.GRASS, TILE.FLOWER_GRASS]);
const WHITE = new Set([TILE.SNOW, TILE.FROST_GRASS]);
const BURNT = new Set([TILE.ASH, TILE.BASALT]);
const ROCK = new Set([TILE.STONE, TILE.MOSS_STONE]);
const ROAD = new Set([TILE.PATH, TILE.DIRT, TILE.GRAVEL]);

const scale = (tint, i, r, g, b) => {
  tint[i * 3] = Math.min(1.98, tint[i * 3] * r);
  tint[i * 3 + 1] = Math.min(1.98, tint[i * 3 + 1] * g);
  tint[i * 3 + 2] = Math.min(1.98, tint[i * 3 + 2] * b);
};
const toward = (tint, i, c, k) => {
  for (let q = 0; q < 3; q++) tint[i * 3 + q] += (c[q] - tint[i * 3 + q]) * k;
};

/** Longacre's strips run aslant the land; each carries one crop from end to end. The plan's own rule (ring.js). */
export function stripOf(lx, lz) {
  const t = (lz + lx * 0.22) / 7;
  const band = Math.floor(t);
  if (((band % 3) + 3) % 3 !== 0) return null;
  const n = Math.floor(band / 3);
  return { n, at: (t - band) * 7, crop: ['wheat', 'cabbage', 'barley', 'maize', 'beans', 'wheat', 'barley'][((n % 7) + 7) % 7] };
}

/**
 * Dunes seen from above: a long windward slope that brightens to its crest, then a short dark fall. Returns where the
 * point lies on the ridge it belongs to, `up` 0..1 climbing the slope, `lee` 0..1 on the fall, and how `tall` it is.
 */
export function duneAt(wx, wz) {
  const sway = valueNoise(wx * 0.021, wz * 0.021, 6201) * 34 + valueNoise(wx * 0.07, wz * 0.07, 6203) * 7;
  const t = (wx * 0.42 + wz * 0.9 + sway) / 19;
  const f = t - Math.floor(t);
  const tall = smoothstep(0.34, 0.62, valueNoise(wx * 0.024 + 11, wz * 0.03, 6207));
  const LEE = 0.8;
  return f < LEE ? { up: f / LEE, lee: 0, tall } : { up: 0, lee: 1 - (f - LEE) / (1 - LEE), tall };
}

/** Wind ridges in the snow, closer set than dunes and blown another way. */
export function sastrugiAt(wx, wz) {
  const sway = valueNoise(wx * 0.045, wz * 0.045, 6211) * 16 + valueNoise(wx * 0.16, wz * 0.16, 6213) * 3;
  const t = (wx * 0.88 - wz * 0.47 + sway) / 8.5;
  const f = t - Math.floor(t);
  const tall = smoothstep(0.4, 0.66, valueNoise(wx * 0.04 + 5, wz * 0.04, 6217));
  return { f, tall };
}

/** How near a cell is to a vein of ember, 0..1: a net of cracks, open only here and there. */
export function veinAt(wx, wz) {
  const n = valueNoise(wx * 0.052, wz * 0.052, 6221) * 0.72 + valueNoise(wx * 0.15, wz * 0.15, 6223) * 0.28;
  const open = smoothstep(0.42, 0.54, valueNoise(wx * 0.026 + 3, wz * 0.026, 6227));
  return (1 - smoothstep(0.012, 0.042, Math.abs(n - 0.5))) * open;
}

/** Steps from the verge into a road, 1 at its edge, up to `cap`. Off the road, 0. */
export function roadDepth(pathMask, x, z, cap = 3) {
  if (!pathMask[z * W + x]) return 0;
  for (let r = 1; r < cap; r++)
    for (let d = -r; d <= r; d++)
      for (const [dx, dz] of [[d, r], [d, -r], [r, d], [-r, d]]) {
        const xx = x + dx;
        const zz = z + dz;
        if (xx < 0 || zz < 0 || xx >= W || zz >= W) continue;
        if (!pathMask[zz * W + xx]) return r;
      }
  return cap;
}

/** Give every land of Noreldin its own ground. Runs before the borders are blended. Returns how many cells of each kind it drew. */
export function characterGround(lands) {
  const done = { bloom: 0, dune: 0, snow: 0, road: 0, ember: 0, turf: 0, crop: 0 };
  for (const land of lands) {
    const d = land.data;
    if (!d?.top || d.top.length !== W * W || !d.pathMask) continue;
    if (land.role !== 'ring' && land.role !== 'oak' && land.role !== 'south') continue;
    const { H, top, zone, pathMask, slope } = d;
    const look = lookOf(land);
    const kind = land.kind || (land.role === 'south' ? 'southford' : 'oakhollow');
    const here = land.kind ? land : { ...land, kind };
    for (let i = 0; i < top.length; i++) {
      const zn = zone[i];
      if (zn === ZONE.WATER || zn === ZONE.LAKE || zn === ZONE.MINE || zn === ZONE.TOWN || zn === ZONE.GATE) continue;
      const lx = i % W;
      const lz = (i / W) | 0;
      const wx = land.x0 + lx;
      const wz = land.z0 + lz;
      const tl = look.top[i];
      if (H[i] < WATER_Y + 0.05 && tl !== TILE.ICE) continue;
      if (tl === TILE.ICE) {
        // Lake ice: clear and blue where the wind keeps it swept, white where the snow has lain.
        const swept = valueNoise(wx * 0.11, wz * 0.11, 6231);
        if (swept > 0.42) toward(look.tint, i, [0.62, 0.92, 1.22], 0.75);
        else scale(look.tint, i, 1.2, 1.1, 1.04);
        done.snow++;
      } else if (pathMask[i] && ROAD.has(tl)) {
        dressRoad(land, look, i, lx, lz, wx, wz);
        done.road++;
      } else if (tl === TILE.FARMLAND && kind === 'longacre') {
        const strip = stripOf(lx, lz);
        if (!strip) continue;
        const drift = 0.94 + valueNoise(wx * 0.12, wz * 0.12, 6241) * 0.14;
        const tone = { wheat: [1.22, 1.06, 0.72], barley: [1.12, 1.08, 0.74], maize: [0.94, 1.02, 0.72], cabbage: [0.82, 0.8, 0.72], beans: [0.86, 0.94, 0.7] }[strip.crop];
        for (let q = 0; q < 3; q++) look.tint[i * 3 + q] = tone[q] * drift;
        done.crop++;
      } else if (GREEN.has(tl)) {
        if (kind === 'hayfield') mown(look, i, wx, wz);
        const b = bloomAt(here, wx, wz);
        if (!b) continue;
        const wood = d.forest ? clamp(d.forest[i], 0, 1) : 0;
        const k = b.k * (1 - wood * (1 - b.shade) * 0.8);
        look.top[i] = b.k > 0.3 ? TILE.FLOWER_GRASS : tl;
        toward(look.tint, i, BLOOM[b.kind], k * 0.3);
        done.bloom++;
      } else if (tl === TILE.SAND && land.desert) {
        const u = duneAt(wx, wz);
        const s = u.tall * (H[i] > 0.9 ? 1 : 0.4);
        if (u.lee > 0) scale(look.tint, i, 1 - 0.4 * u.lee * s, 1 - 0.45 * u.lee * s, 1 - 0.42 * u.lee * s);
        else {
          const lit = u.up * u.up * 0.42 - 0.14;
          scale(look.tint, i, 1 + lit * s, 1 + lit * s * 0.92, 1 + lit * s * 0.7);
        }
        done.dune++;
      } else if (WHITE.has(tl) && (land.arctic || kind === 'glacierbay' || kind === 'frostshore' || land.chillAt)) {
        // Sunlit snow is white with blue in its shadows; the plan's flat grey-lilac stood for both.
        const r = sastrugiAt(wx, wz);
        const w = tl === TILE.SNOW ? 1 : 0.5;
        scale(look.tint, i, 1 + 0.28 * w, 1 + 0.26 * w, 1 + 0.14 * w);
        if (slope[i] < 1.2) {
          if (r.f > 0.78) scale(look.tint, i, 1 - 0.24 * r.tall * w, 1 - 0.16 * r.tall * w, 1 - 0.03 * r.tall * w);
          else if (r.f > 0.5) scale(look.tint, i, 1 + 0.06 * r.tall * w, 1 + 0.05 * r.tall * w, 1 + 0.03 * r.tall * w);
        }
        done.snow++;
      } else if (BURNT.has(tl) && land.volcanic) {
        // Ash lies pale in the hollows and blows off the ridges; embers show where the crust has cracked.
        const lie = valueNoise(wx * 0.06, wz * 0.06, 6251) * 0.6 + valueNoise(wx * 0.19, wz * 0.19, 6253) * 0.4;
        const pale = smoothstep(0.5, 0.68, lie);
        const rust = smoothstep(0.56, 0.74, valueNoise(wx * 0.043 + 9, wz * 0.043, 6257));
        scale(look.tint, i, 1 + pale * 0.34 + rust * 0.3, 1 + pale * 0.32 + rust * 0.04, 1 + pale * 0.3 - rust * 0.1);
        if (zn !== ZONE.FARM && slope[i] < 1.6 && veinAt(wx, wz) > 0.4) {
          look.top[i] = TILE.CINDER;
          toward(look.tint, i, [1.35, 1.08, 0.95], 0.8);
          done.ember++;
        }
      } else if (ROCK.has(tl) && !land.desert && !land.volcanic && H[i] < 9.5 && slope[i] < 1.3) {
        // Bare rock among grass: turf creeps back over it in tongues, so it breaks out here and there instead of
        // lying on the meadow in one flat grey sheet.
        const creep = valueNoise(wx * 0.13, wz * 0.13, 6261) * 0.6 + valueNoise(wx * 0.33, wz * 0.33, 6263) * 0.4;
        if (creep < 0.52) {
          const c = turfNear(d, lx, lz);
          if (c) {
            look.top[i] = TILE.GRASS;
            for (let q = 0; q < 3; q++) look.tint[i * 3 + q] = c[q] * (0.94 + creep * 0.14);
            done.turf++;
          }
        } else if (creep > 0.6) look.top[i] = TILE.MOSS_STONE;
      }
    }
  }
  return done;
}

/** The colour of the nearest grass on the plan, or null when there is none close by. */
function turfNear(d, lx, lz) {
  for (let r = 1; r <= 14; r += r < 4 ? 1 : 2)
    for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, -r], [r, -r], [-r, r]]) {
      const x = lx + dx;
      const z = lz + dz;
      if (x < 0 || z < 0 || x >= W || z >= W) continue;
      const j = z * W + x;
      if (d.top[j] === TILE.GRASS) return [d.tint[j * 3], d.tint[j * 3 + 1], d.tint[j * 3 + 2]];
    }
  return null;
}

/** Hayfield's meadow, cut in swathes: pale stubble and standing green in turn, following the lie of the land. */
function mown(look, i, wx, wz) {
  const s = swathAt(wx, wz);
  if (!s) return;
  scale(look.tint, i, s > 0 ? 1.17 : 0.9, s > 0 ? 1.1 : 0.98, s > 0 ? 0.92 : 0.86);
}

/** 1 on a pale swathe, -1 on a dark one, 0 where the meadow still stands. */
export function swathAt(wx, wz) {
  if (valueNoise(wx * 0.028 + 2, wz * 0.028, 6271) < 0.46) return 0;
  const t = (wx * 0.34 + wz * 0.94 + valueNoise(wx * 0.03, wz * 0.03, 6273) * 11) / 3.2;
  return Math.floor(t) % 2 ? 1 : -1;
}

/** A road that is used: paler where wheels and feet run, grass or drift along its middle and hems, stones in its low spots. */
function dressRoad(land, look, i, lx, lz, wx, wz) {
  const deep = roadDepth(land.data.pathMask, lx, lz);
  const rough = valueNoise(wx * 0.22, wz * 0.22, 6281);
  const speck = hash2(wx, wz, 6283);
  const cold = land.arctic || nearSnow(look.top, lx, lz);
  if (cold) {
    // Drawn as trodden snow (engine/ground.js): paler at its hems, where the drift has begun to take it back.
    const g = (deep >= 2 ? 0.84 : 0.98) * (0.94 + speck * 0.1 + rough * 0.06);
    for (let q = 0; q < 3; q++) look.tint[i * 3 + q] = g;
    return;
  }
  if (land.volcanic || land.desert) {
    scale(look.tint, i, deep >= 2 ? 1.05 : 0.9, deep >= 2 ? 1.04 : 0.88, deep >= 2 ? 1.02 : 0.86);
    return;
  }
  // Shingle belongs at a ford's water line; on the bank above it the road is earth again.
  if (look.top[i] === TILE.GRAVEL && land.data.H[i] > 0.9) {
    look.top[i] = TILE.PATH;
    for (let q = 0; q < 3; q++) look.tint[i * 3 + q] = [1, 0.96, 0.84][q];
  } else if (look.top[i] === TILE.PATH) {
    // Loose stones have washed into a few low spots, near the road's own colour so they read as part of it.
    if (deep >= 2 && rough > 0.78 && land.data.slope[i] < 0.6) {
      look.top[i] = TILE.GRAVEL;
      for (let q = 0; q < 3; q++) look.tint[i * 3 + q] = [1.5, 1.28, 1.0][q];
      return;
    }
  }
  if (deep === 1) scale(look.tint, i, 0.86, 0.87, 0.82);
  else scale(look.tint, i, 1.04 + rough * 0.06, 1.03 + rough * 0.05, 1.0);
}

function nearSnow(top, lx, lz) {
  let n = 0;
  let all = 0;
  for (const [dx, dz] of [[4, 0], [-4, 0], [0, 4], [0, -4], [6, 6], [-6, -6], [6, -6], [-6, 6]]) {
    const x = lx + dx;
    const z = lz + dz;
    if (x < 0 || z < 0 || x >= W || z >= W) continue;
    all++;
    if (top[z * W + x] === TILE.SNOW) n++;
  }
  return all > 0 && n / all > 0.6;
}
