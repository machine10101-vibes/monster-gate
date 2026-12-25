import { clamp, hash2, smoothstep, valueNoise } from '../engine/voxel.js';
import { TILE } from '../engine/materials.js';
import { CAS_ORIGIN, CAS_TILE, PADS } from '../data/casindora.js';
import { BLOOM, duneAt, sastrugiAt, veinAt } from './landCharacter.js';

/**
 * What tells one country of Casindora from the next, drawn into the ground: the same work landCharacter.js does for
 * Noreldin, on a continent that is made a tile at a time while the hunter walks.
 *
 * `characterCell` is handed one drawn cell and gives it its country's look: drifts of the wildflowers that grow
 * there, dunes with a lit face and a shaded one, cracked salt on the flats, red rock in its beds, snow scoured into
 * ridges, ash that lies pale in the hollows over veins of ember, a wood's floor that is litter and not mud, and
 * roads worn down their middle. The tile calls it for every cell it draws and for the ring of cells just outside, so
 * two tiles agree along their border whichever is built first.
 *
 * It is the drawn ground only (`data.drawn`). Heights, walking, digging and growing read `data.top`, which stays as
 * it is. Everything hangs on position alone, so every player sees the same land. X and Z are continent cells.
 */

/** The wildflowers of each biome. Where a biome covers a lot of country it has several sets, and each part its own. */
export const CAS_MEADOWS = {
  M: { sets: [['poppy', 'daisy', 'cornflower'], ['buttercup', 'goldenrod', 'daisy'], ['lupin', 'daisy', 'foxglove']], cover: 0.4, shade: 0.4 },
  C: { sets: [['thrift', 'daisy', 'thrift'], ['thrift', 'buttercup', 'cornflower']], cover: 0.4, shade: 0.4 },
  L: { sets: [['kingcup', 'cornflower', 'daisy'], ['lupin', 'kingcup', 'ramsons']], cover: 0.4, shade: 0.5 },
  R: { sets: [['kingcup', 'daisy', 'foxglove'], ['lupin', 'buttercup', 'kingcup']], cover: 0.38, shade: 0.5 },
  F: { sets: [['bluebell', 'ramsons', 'foxglove'], ['bluebell', 'moonstar', 'ramsons']], cover: 0.36, shade: 1 },
  J: { sets: [['lantana', 'foxglove', 'moonstar'], ['lantana', 'moonstar', 'lantana']], cover: 0.26, shade: 0.8 },
  H: { sets: [['cottongrass', 'kingcup', 'cottongrass'], ['kingcup', 'cottongrass', 'ramsons']], cover: 0.44, shade: 0.8 },
  P: { sets: [['heather', 'gentian', 'heather'], ['gentian', 'edelweiss', 'heather']], cover: 0.46, shade: 0.7 },
  I: { sets: [['gentian', 'edelweiss', 'heather']], cover: 0.3, shade: 0.8 },
  E: { sets: [['verbena', 'verbena', 'goldenrod']], cover: 0.12, shade: 0.6 },
  W: { sets: [['goldenrod', 'verbena', 'heather']], cover: 0.16, shade: 0.6 },
};

/** The drift of wildflowers at (X, Z) for ground of biome `code`: `{ kind, k, shade }`, or null on plain ground. */
export function casBloomAt(X, Z, code) {
  const def = CAS_MEADOWS[code];
  if (!def) return null;
  const u = X * 0.82 + Z * 0.57;
  const v = Z * 0.82 - X * 0.57;
  const bend = valueNoise(X * 0.05, Z * 0.05, 7101) * 14;
  const n = valueNoise((u + bend) * 0.034, (v + bend) * 0.072, 7103) * 0.68 + valueNoise(X * 0.17, Z * 0.17, 7107) * 0.32;
  // Value noise bunches round the half, so `cover` is read off where its spread really lies.
  const from = 0.72 - def.cover * 0.46;
  const k = smoothstep(from, from + 0.17, n);
  if (k < 0.04) return null;
  return { kind: casFlowerAt(X, Z, code), k, shade: def.shade || 0 };
}

/** The flower that grows in this part of a biome, in drifts or by itself. Null where the biome has none. */
export function casFlowerAt(X, Z, code) {
  const sets = CAS_MEADOWS[code]?.sets;
  if (!sets) return null;
  const set = sets[Math.floor(clamp((valueNoise(X * 0.0052 + 3, Z * 0.0052, 7109) - 0.26) / 0.48, 0, 0.999) * sets.length)];
  return set[Math.floor(clamp((valueNoise(X * 0.021 + 7, Z * 0.021, 7111) - 0.24) / 0.52, 0, 0.999) * set.length)];
}

/**
 * The fields the villages plough, on level ground a short walk from their doors: `[X, Z, half width, half depth, crop]`
 * in continent cells. Each lies clear of roads, water, pads, fishing banks and monsters' posts (tests/casindora-character.test.js).
 */
export const CAS_FIELDS = [
  // Highmead Crossing and the dwarves of Kragmor, Ironhearth and Grimhollow.
  [1375, 664, 15, 10, 'wheat'],
  [1310, 684, 10, 15, 'barley'],
  [1280, 659, 15, 10, 'cabbage'],
  [1243, 664, 15, 10, 'beans'],
  [1443, 622, 15, 10, 'barley'],
  [1133, 692, 10, 15, 'beans'],
  // Glasmere Landing.
  [1617, 551, 10, 15, 'cabbage'],
  [1552, 611, 15, 10, 'wheat'],
  // Copperhold.
  [1673, 805, 15, 10, 'beans'],
  [1703, 805, 10, 15, 'maize'],
  // Tithe Barn Field.
  [2402, 679, 10, 15, 'wheat'],
  [2432, 664, 10, 15, 'barley'],
  [2322, 684, 10, 15, 'wheat'],
  // Gullhaven and Saltmere.
  [2628, 556, 15, 10, 'cabbage'],
  [2603, 616, 10, 15, 'barley'],
  [2457, 930, 15, 10, 'maize'],
  [2432, 985, 10, 15, 'beans'],
];
const FIELD_TONE = { wheat: [1.18, 1.04, 0.72], barley: [1.1, 1.06, 0.74], maize: [0.92, 0.98, 0.7], cabbage: [0.8, 0.78, 0.7], beans: [0.84, 0.92, 0.7] };

/** The field at (X, Z): `{ crop, n, k }` (`k` cells in from its hem), or null. The hem wanders: a plough turns where it can. */
export function fieldAt(X, Z) {
  for (let n = 0; n < CAS_FIELDS.length; n++) {
    const [fx, fz, hw, hd, crop] = CAS_FIELDS[n];
    const dx = hw - Math.abs(X - fx);
    const dz = hd - Math.abs(Z - fz);
    if (dx < 0 || dz < 0) continue;
    const k = Math.min(dx, dz, (dx + dz) * 0.7 - 1.2) - valueNoise(X * 0.16, Z * 0.16, 7121) * 1.6;
    if (k >= 0) return { crop, n, k };
  }
  return null;
}

/** Salt flats crack into plates: 0 in the middle of a plate, 1 on the raised rim between two. */
export function saltAt(X, Z) {
  const x = X * 0.21;
  const z = Z * 0.21;
  const cx = Math.floor(x);
  const cz = Math.floor(z);
  let a = 9;
  let b = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const px = cx + i + 0.15 + hash2(cx + i, cz + j, 7131) * 0.7;
    const pz = cz + j + 0.15 + hash2(cz + j, cx + i, 7133) * 0.7;
    const d = Math.hypot(px - x, pz - z);
    if (d < a) {
      b = a;
      a = d;
    } else if (d < b) b = d;
  }
  return 1 - smoothstep(0.05, 0.26, b - a);
}

/** Red-rock country is laid down in beds, each its own shade. Which one shows at a height. */
const BEDS = [[1.2, 0.76, 0.58], [1.06, 0.62, 0.46], [1.34, 0.96, 0.74], [1.14, 0.7, 0.52], [1.26, 0.84, 0.62]];
/** The same bed in the sand sheet, which is a paler ground than the red earth. */
const sandy = (b) => [b[0] * 0.92, b[1] * 0.78, b[2] * 0.7];
const bedAt = (h, X, Z) => BEDS[(((Math.floor((h + valueNoise(X * 0.05, Z * 0.05, 7141) * 0.9) * 1.25)) % BEDS.length) + BEDS.length) % BEDS.length];

const GREEN = new Set([TILE.GRASS, TILE.FLOWER_GRASS]);
const ROCK = new Set([TILE.STONE, TILE.MOSS_STONE, TILE.DARK_STONE]);
const BURNT = new Set([TILE.ASH, TILE.BASALT]);

/** Continent cells of the elven towns: their woods and meadows have white stones along the roads. */
const middle = (p) => [p.u * CAS_TILE, p.v * CAS_TILE];
const ELVEN = PADS.filter((p) => p.town === 'elf' || p.town === 'elf-city').map(middle);
const DWARVEN = PADS.filter((p) => p.town === 'dwarf' || p.id === 'durnhal-town' || p.id === 'durnhal-gate').map(middle);
const byAny = (list, X, Z, r) => list.some(([x, z]) => Math.hypot(X - x, Z - z) < r);

/** Whose things stand along a road at (X, Z): the country's own way of marking it. `white` where snow lies. */
export function casWayStyle(X, Z, code, white = false) {
  if (code === 'I' || white) return 'snow';
  if (code === 'V') return 'ash';
  if (code === 'E' || code === 'W') return 'sand';
  if (byAny(ELVEN, X, Z, 78)) return 'elven';
  if (byAny(DWARVEN, X, Z, 96)) return 'dwarf';
  if (code === 'J') return 'jungle';
  if (code === 'F' || code === 'H') return 'wood';
  if (code === 'P') return 'dwarf';
  // Open country: stone walls in one stretch of it, post and rail in the next.
  return valueNoise(X * 0.0085, Z * 0.0085, 7151) > 0.5 ? 'wall' : 'rail';
}

const mul = (o, r, g, b) => {
  o.r = Math.min(1.98, o.r * r);
  o.g = Math.min(1.98, o.g * g);
  o.b = Math.min(1.98, o.b * b);
};
const set = (o, tile, r, g, b) => {
  o.tile = tile;
  o.r = r;
  o.g = g;
  o.b = b;
};
const toward = (o, c, k) => {
  o.r += (c[0] - o.r) * k;
  o.g += (c[1] - o.g) * k;
  o.b += (c[2] - o.b) * k;
};

/**
 * Give one drawn cell its country's look. `o` is the drawn cell (`tile`, `r`, `g`, `b`) and is changed in place;
 * `s` what the painter made of it (surface() in casindoraTerrain.js), `g` its ground, `c` its roads and water, `h`
 * its height. Returns `o`.
 */
export function characterCell(o, s, g, c, h, X, Z) {
  const code = g.code;
  const slope = s.slope || 0;
  // World cells, for the patterns Noreldin's ground shares.
  const wx = X + CAS_ORIGIN.x;
  const wz = Z + CAS_ORIGIN.z;
  if (c.lava) return o;
  const drowned = c.riverWater !== null || (g.lake && !g.frozen) || h < 0.3;
  if (drowned) {
    // The foot of an ice cliff goes down blue into the water; any other cliff stands on dark stone. Neither rises from
    // a golden beach.
    if (code === 'I' && (o.tile === TILE.SAND || o.tile === TILE.ICE) && slope > 0.85) set(o, TILE.ICE, 0.6, 0.76, 0.9);
    else if (o.tile === TILE.SAND && (code === 'I' || code === 'P' || slope > 0.55)) set(o, TILE.STONE, 0.62, 0.7, 0.8);
    return o;
  }
  if (code === 'S' && o.tile === TILE.SAND && slope > 1.15 && c.road !== 1) {
    // No beach stands on end: under a sea cliff it is rock.
    set(o, TILE.STONE, 0.72, 0.78, 0.86);
    return o;
  }
  if (c.road === 1 || (c.nearRoad < 2.4 && !g.pad && (o.tile === TILE.PATH || (o.tile === TILE.GRAVEL && (code === 'I' || code === 'V'))))) return wornRoad(o, g, c, X, Z);
  if (g.pad) return o;
  if (g.canyon) return canyonRock(o, g, slope, h, X, Z);
  if (o.tile === TILE.ICE && g.frozen) {
    // Lake ice: clear and blue where the wind keeps it swept, white where the snow has lain.
    const swept = valueNoise(X * 0.11, Z * 0.11, 7161);
    if (swept > 0.42) toward(o, [0.6, 0.92, 1.24], 0.75);
    else mul(o, 1.2, 1.1, 1.04);
    return o;
  }
  if (GREEN.has(o.tile) || o.tile === TILE.DIRT || ROCK.has(o.tile)) {
    const f = slope < 0.8 ? fieldAt(X, Z) : null;
    if (f) {
      const t = FIELD_TONE[f.crop];
      const d = 0.94 + valueNoise(X * 0.12, Z * 0.12, 7171) * 0.14;
      set(o, TILE.FARMLAND, t[0] * d, t[1] * d, t[2] * d);
      return o;
    }
  }
  if (code === 'I' && slope > 0.85 && (o.tile === TILE.SAND || o.tile === TILE.ICE)) {
    set(o, TILE.ICE, 0.86, 0.96, 1.06);
    return o;
  }
  if (o.tile === TILE.SNOW || o.tile === TILE.FROST_GRASS) return snow(o, code, slope, X, Z, wx, wz);
  if (code === 'P' && ROCK.has(o.tile) && s.r > 1.2) {
    // Rock standing out of a snowfield: dusted, in broad faces rather than cell by cell.
    const k = 0.94 + valueNoise(X * 0.13, Z * 0.13, 7181) * 0.16;
    set(o, TILE.STONE, 1.16 * k, 1.2 * k, 1.3 * k);
    return o;
  }
  if (code === 'P' && slope > 1.15 && (o.tile === TILE.DIRT || o.tile === TILE.GRAVEL)) {
    // No loose earth holds on a mountain's face: it showed there as orange stains.
    const k = 0.9 + valueNoise(X * 0.13, Z * 0.13, 7181) * 0.16;
    set(o, TILE.STONE, k, k, k);
    return o;
  }
  if (o.tile === TILE.DIRT && !'EWVIP'.includes(code) && c.nearRiver > 4 && !(g.shoreE < 1.5)) {
    // Under the trees the floor is turf that the shader strews with leaves (engine/ground.js), thinning out to grass
    // at the wood's edge. As bare earth it lay there in brown sheets with a hard outline.
    set(o, TILE.GRASS, 0.8 + valueNoise(X * 0.14, Z * 0.14, 7183) * 0.1, 0.9, 0.76);
  }
  if (ROCK.has(o.tile) && (code === 'M' || code === 'F' || code === 'J' || code === 'C' || code === 'L' || code === 'R' || (code === 'P' && h < 13)) && slope < 1.15) {
    // Bare rock among grass: turf creeps back over it in tongues, so it breaks out here and there.
    const creep = valueNoise(X * 0.13, Z * 0.13, 7191) * 0.6 + valueNoise(X * 0.33, Z * 0.33, 7193) * 0.4;
    if (creep < 0.52) {
      const t = { J: [0.78, 1.1, 0.7], F: [0.82, 0.94, 0.78], P: [0.96, 0.96, 0.82] }[code] || [0.96, 1.02, 0.86];
      const d = 0.94 + creep * 0.14;
      set(o, TILE.GRASS, t[0] * d, t[1] * d, t[2] * d);
    } else o.tile = creep > 0.6 ? TILE.MOSS_STONE : TILE.STONE;
  }
  if (GREEN.has(o.tile)) {
    const b = casBloomAt(X, Z, code);
    if (!b || slope > 1.1) return o;
    const wood = clamp(s.forest || 0, 0, 1);
    o.tile = b.k > 0.3 ? TILE.FLOWER_GRASS : TILE.GRASS;
    toward(o, BLOOM[b.kind], b.k * (1 - wood * (1 - b.shade) * 0.8) * 0.3);
    return o;
  }
  if (code === 'E') return desert(o, g, slope, h, X, Z, wx, wz);
  if (code === 'W') return badland(o, slope, h, X, Z);
  if (code === 'V' && BURNT.has(o.tile)) {
    // Ash lies pale in the hollows and blows off the ridges; embers show where the crust has cracked.
    const lie = valueNoise(X * 0.06, Z * 0.06, 7201) * 0.6 + valueNoise(X * 0.19, Z * 0.19, 7203) * 0.4;
    const pale = smoothstep(0.5, 0.68, lie);
    const rust = smoothstep(0.56, 0.74, valueNoise(X * 0.043 + 9, Z * 0.043, 7207));
    mul(o, 1 + pale * 0.34 + rust * 0.3, 1 + pale * 0.32 + rust * 0.04, 1 + pale * 0.3 - rust * 0.1);
    if (slope < 1.3 && veinAt(wx, wz) > 0.4) {
      o.tile = TILE.CINDER;
      toward(o, [1.35, 1.08, 0.95], 0.8);
    }
    return o;
  }
  if (o.tile === TILE.SAND && g.coast >= 0 && h > 0.55 && h < 1.9) {
    // The last high tide left its line of weed and shell along the beach.
    const line = Math.abs(h - 1.02 - valueNoise(X * 0.07, Z * 0.07, 7211) * 0.5);
    if (line < 0.075 && hash2(X, Z, 7213) > 0.28) mul(o, 0.72, 0.74, 0.7);
  }
  return o;
}

/** Sunlit snow is white with blue in its shadows, scoured into ridges where it lies open. */
function snow(o, code, slope, X, Z, wx, wz) {
  if (code === 'P' && slope > 1.15 && o.tile === TILE.SNOW) {
    // Too steep to hold it: rock, but for the ledges. One face, not a streak of white to every other cell.
    if (valueNoise(X * 0.09, Z * 0.09, 7221) < 0.66) {
      const k = 0.94 + valueNoise(X * 0.13, Z * 0.13, 7181) * 0.16;
      set(o, TILE.STONE, 1.16 * k, 1.2 * k, 1.3 * k);
      return o;
    }
  }
  if (code === 'I' && slope > 0.85) {
    // The edge of the ice sheet: blue ice, with the snow lying along its ledges (engine/ground.js).
    const k = 0.94 + valueNoise(X * 0.13, Z * 0.13, 7181) * 0.14;
    set(o, TILE.ICE, 0.92 * k, k, 1.08 * k);
    return o;
  }
  const w = o.tile === TILE.SNOW ? 1 : 0.5;
  mul(o, 1 + 0.24 * w, 1 + 0.22 * w, 1 + 0.12 * w);
  if (slope < 1.1) {
    const r = sastrugiAt(wx, wz);
    if (r.f > 0.78) mul(o, 1 - 0.24 * r.tall * w, 1 - 0.16 * r.tall * w, 1 - 0.03 * r.tall * w);
    else if (r.f > 0.5) mul(o, 1 + 0.06 * r.tall * w, 1 + 0.05 * r.tall * w, 1 + 0.03 * r.tall * w);
  }
  return o;
}

/** Dunes on the open sand, plates of salt on the flats, sandstone in its beds on every ledge. */
function desert(o, g, slope, h, X, Z, wx, wz) {
  if (slope > 1.15 && ROCK.has(o.tile)) {
    const k = Math.floor(h * 1.6) % 2 ? 1.06 : 0.94;
    set(o, TILE.SAND, 1.08 * k, 0.94 * k, 0.74 * k);
    return o;
  }
  if (o.tile !== TILE.SAND) return o;
  if (g.n1 < 0.3 && h < 2.2 && g.coast > 16) {
    const rim = saltAt(X, Z);
    const deep = smoothstep(0.3, 0.27, g.n1);
    toward(o, [1.3, 1.36, 1.5], deep * 0.8);
    mul(o, 1 - rim * 0.3 * deep, 1 - rim * 0.32 * deep, 1 - rim * 0.34 * deep);
    return o;
  }
  const u = duneAt(wx, wz);
  const w = u.tall * smoothstep(0.7, 1.6, h);
  if (u.lee > 0) mul(o, 1 - 0.4 * u.lee * w, 1 - 0.45 * u.lee * w, 1 - 0.42 * u.lee * w);
  else {
    const lit = u.up * u.up * 0.42 - 0.14;
    mul(o, 1 + lit * w, 1 + lit * w * 0.92, 1 + lit * w * 0.7);
  }
  return o;
}

/** The badlands: every slope shows the beds it is cut through, and pale washes run down between them. */
function badland(o, slope, h, X, Z) {
  if (slope > 1.15 && ROCK.has(o.tile)) {
    set(o, TILE.SAND, ...sandy(bedAt(h, X, Z)));
    return o;
  }
  if (o.tile !== TILE.DIRT && o.tile !== TILE.GRAVEL && o.tile !== TILE.SAND) return o;
  const cut = smoothstep(0.3, 0.85, slope);
  if (cut > 0) toward(o, bedAt(h, X, Z), cut * 0.7);
  const wash = 1 - smoothstep(0.012, 0.05, Math.abs(valueNoise(X * 0.036, Z * 0.036, 7231) * 0.72 + valueNoise(X * 0.11, Z * 0.11, 7233) * 0.28 - 0.5));
  if (wash > 0.35 && slope < 0.8) {
    if (wash > 0.7) set(o, TILE.SAND, 1.12, 0.8, 0.62);
    else toward(o, [1.3, 1.0, 0.78], wash * 0.7);
  } else {
    const dust = smoothstep(0.52, 0.72, valueNoise(X * 0.05 + 5, Z * 0.05, 7235));
    mul(o, 1 + dust * 0.14, 1 + dust * 0.2, 1 + dust * 0.22);
  }
  return o;
}

/** The mining canyons: a trodden floor, and walls in the beds of their own rock. */
function canyonRock(o, g, slope, h, X, Z) {
  const rock = g.canyon.rock;
  const floor = g.canyonK < 0.42;
  if (rock === 'red') {
    if (floor) {
      // Spoil and dust where the carts run, shingle along the water.
      const k = 0.94 + valueNoise(X * 0.15, Z * 0.15, 7241) * 0.14;
      if (g.canyonK > 0.2 && valueNoise(X * 0.09, Z * 0.09, 7243) > 0.36) set(o, TILE.DIRT, 1.22 * k, 0.86 * k, 0.66 * k);
      return o;
    }
    const b = bedAt(h, X, Z);
    if (slope > 0.8) set(o, TILE.SAND, ...sandy(b));
    else set(o, valueNoise(X * 0.12, Z * 0.12, 7245) > 0.55 ? TILE.GRAVEL : TILE.DIRT, b[0], b[1], b[2]);
    return o;
  }
  if (floor && g.canyonK < 0.16 && (rock === 'granite' || rock === 'basalt')) {
    // The line the rails follow, trodden to earth.
    const k = 0.92 + valueNoise(X * 0.15, Z * 0.15, 7241) * 0.14;
    if (rock === 'granite') set(o, TILE.DIRT, 0.82 * k, 0.8 * k, 0.74 * k);
    return o;
  }
  if (rock === 'ice' && o.tile === TILE.SNOW) mul(o, 1.22, 1.14, 1.06);
  return o;
}

/** A road that is used: worn pale down its middle, darker at its hems, stones washed into its low spots. */
function wornRoad(o, g, c, X, Z) {
  if (o.tile !== TILE.PATH && o.tile !== TILE.GRAVEL && o.tile !== TILE.COBBLE && o.tile !== TILE.FLAGSTONE) return o;
  const deep = -(c.nearRoad ?? 0);
  const rough = valueNoise(X * 0.22, Z * 0.22, 7251);
  const speck = hash2(X, Z, 7253);
  if (c.roadStone) {
    // Cobbles: weed in the joints along the kerb, polished by wheels down the middle.
    if (deep < 0.9) mul(o, 0.82, 0.9, 0.74);
    else mul(o, 1.02 + rough * 0.08, 1.01 + rough * 0.07, 1);
    return o;
  }
  if (g.code === 'I' && o.tile !== TILE.COBBLE) {
    // Drawn as trodden snow (engine/ground.js): paler at its hems, where the drift has begun to take it back.
    const k = (deep >= 1.2 ? 0.86 : 1) * (0.94 + speck * 0.1 + rough * 0.06);
    // Where no snow lies near enough for that, the bare earth is frozen grey.
    set(o, TILE.PATH, k * 0.9, k * 1.0, k * 1.2);
    return o;
  }
  if (g.code === 'V' || g.code === 'E' || g.code === 'W') {
    const m = deep >= 1.1 ? 1.06 : 0.9;
    mul(o, m, m * 0.99, m * 0.97);
    return o;
  }
  if (deep < 0.9) mul(o, 0.86, 0.88, 0.82);
  else mul(o, 1.04 + rough * 0.06, 1.03 + rough * 0.05, 1);
  return o;
}
