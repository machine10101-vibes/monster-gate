import { hash2, smoothstep, valueNoise } from '../engine/voxel.js';
import { TILE } from '../engine/materials.js';
import { CAS_ORIGIN, CAS_TILE } from '../data/casindora.js';
import { OVERWORLD_POSTS } from '../../server/overworld-posts.js';
import { casindoraLandModels, CRAG_R } from './casindoraLandModels.js';
import { CAS_FIELDS, casBloomAt, casWayStyle, fieldAt } from './casindoraCharacter.js';
import { duneAt, veinAt } from './landCharacter.js';

/**
 * What stands on the ground casindoraCharacter.js draws, one streamed tile at a time.
 *
 * `raiseWilds` runs before the tile's trees are planted, so crags, walls, waymarks and crops keep their ground and
 * the woods grow round them; `sowWilds` runs after, so flowers fill what is left. Both are given the tile's own
 * placers (dressCasTile in casindoraDress.js) and yield between slices of work.
 *
 * Every choice comes from continent coordinates or from a road's own length, never from the tile, so two tiles agree
 * where a road or a field runs across their border. Flowers, crops, grass, drifts and cracks block nothing; walls,
 * posts and rock have colliders that are the same at every graphics setting.
 */

const T = CAS_TILE;
const BIO = 'SMFJHPIVWECLR';
const pick = (list, k) => list[Math.floor(k * list.length) % list.length];
const COVER = { cover: true, detail: true };
const DETAIL = { detail: true };
const WHITE = new Set([TILE.SNOW, TILE.FROST_GRASS, TILE.ICE]);
const GREEN = new Set([TILE.GRASS, TILE.FLOWER_GRASS]);

/** Continent cells of every monster's post here. One walks up to six metres from it (roamSpots.js): that ground stays open. */
export const CAS_POSTS = Object.entries(OVERWORLD_POSTS)
  .filter(([k]) => k.startsWith('cas-'))
  .flatMap(([, list]) => list.map((p) => [p[1] - CAS_ORIGIN.x, p[2] - CAS_ORIGIN.z]));
const POST_R = 7;

/** The length of one piece of wall or fence. */
const PIECE = 1.45;
/** Waymarks: how far apart each country sets them, and how thick they are. */
const MARKS = { wall: [46, 0.42], rail: [50, 0.42], elven: [26, 0.42], dwarf: [30, 0.46], wood: [24, 0.3], jungle: [27, 0.45], snow: [11, 0.24], ash: [17, 0.3], sand: [20, 0.5] };

/** The point `s` cells along a line: `[x, z, tx, tz]`. */
function along(line, s) {
  const { pts } = line;
  const st = line.s;
  let lo = 0;
  let hi = st.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (st[m] <= s) lo = m;
    else hi = m;
  }
  const len = st[hi] - st[lo] || 1;
  const t = Math.min(1, Math.max(0, (s - st[lo]) / len));
  const dx = pts[hi][0] - pts[lo][0];
  const dz = pts[hi][1] - pts[lo][1];
  return [pts[lo][0] + dx * t, pts[lo][1] + dz * t, dx / len, dz / len];
}

export function* raiseWilds(o) {
  const { M, plan, X0, Z0, data, idx, inTile, taken, claim, yAt, put, solid, ctx, WX, WZ } = o;
  const L = M.land;
  if (!L?.flowers) return;
  const K = casindoraLandModels();
  const drawn = data.drawn || data;
  const near = CAS_POSTS.filter(([x, z]) => x > X0 - POST_R - 3 && z > Z0 - POST_R - 3 && x < X0 + T + POST_R + 3 && z < Z0 + T + POST_R + 3);
  const guarded = (X, Z, r) => near.some(([x, z]) => Math.hypot(X - x, Z - z) < POST_R + r);
  /** Dry, open, level ground of this tile, off every road and clear of what already stands on it. */
  const open = (lx, lz, r, road = 1) => {
    if (lx < r + 1 || lz < r + 1 || lx > T - r - 1 || lz > T - r - 1) return false;
    for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
      if (taken(lx + dx, lz + dz)) return false;
      const i = idx(lx + dx, lz + dz);
      if (data.kind[i] || data.wet[i] || data.pathMask[i] || data.nearRoad[i] < road || data.nearRiver[i] < 1.8) return false;
    }
    return !guarded(X0 + lx, Z0 + lz, r);
  };
  const lowest = (lx, lz, r) => Math.min(...[[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].map(([dx, dz]) => yAt(lx + dx, lz + dz)));
  const codeAt = (lx, lz) => BIO[data.biome[idx(lx, lz)]] || 'M';

  /* ---- along the roads ---- */
  const pieces = [];
  /** The claim cells walls stand in: the next length may share one, nothing else may. */
  const walled = new Set();
  /** One length of wall or fence between two points, or nothing where it cannot stand. */
  const piece = (style, ax, az, bx, bz, road) => {
    const cx = (ax + bx) / 2;
    const cz = (az + bz) / 2;
    if (!open(cx, cz, 0.4, road)) return;
    for (const q of [0, 0.5, 1]) {
      const i = idx(ax + (bx - ax) * q, az + (bz - az) * q);
      if (data.pathMask[i] || data.nearRoad[i] < road || data.kind[i] || data.wet[i]) return;
    }
    if (!inTile(ax, az) || !inTile(bx, bz)) return;
    const ha = yAt(ax, az);
    const hb = yAt(bx, bz);
    if (Math.abs(ha - hb) > 0.62) return;
    pieces.push([style, ax, az, bx, bz, ha, hb]);
  };
  for (const [ri, r] of plan.roads.entries()) {
    const b = r.line.box;
    if (b[2] < X0 - 8 || b[3] < Z0 - 8 || b[0] > X0 + T + 8 || b[1] > Z0 + T + 8) continue;
    const half = r.half || 2;
    const len = r.line.len;
    const n = Math.floor((len - 8) / PIECE);
    for (let k = 0; k < n; k++) {
      const s = 4 + k * PIECE;
      const [X, Z, tx, tz] = along(r.line, s);
      const lx = X - X0;
      const lz = Z - Z0;
      if (lx < -6 || lz < -6 || lx > T + 6 || lz > T + 6) continue;
      const code = codeAt(lx, lz);
      const style = casWayStyle(X, Z, code, WHITE.has(drawn.top[idx(lx, lz)]));
      // Marks stand at even miles counted from the road's start, on one side and then the other. A foot trail has
      // fewer, and no walls: nobody walls a path to a monster's gate.
      const each = Math.round((MARKS[style][0] * (r.trail ? 1.7 : 1)) / PIECE);
      if (k % each === (ri * 5 + 4) % each) {
        const first = (Math.floor(k / each) + ri) % 2 ? 1 : -1;
        for (const sd of [first, -first]) {
          const off = half + 1.7;
          const px = lx - tz * sd * off;
          const pz = lz + tx * sd * off;
          if (!inTile(px, pz)) break;
          if (!open(px, pz, 0.6, 1)) continue;
          const list = { wall: L.milestone, rail: L.milestone, elven: L.milestoneElven, dwarf: K.roadStones, wood: L.woodLantern, jungle: L.idolStone, snow: L.snowPole, ash: L.emberPost, sand: L.sandCairn }[style];
          const q = hash2(Math.floor(X0 + px), Math.floor(Z0 + pz), 7305);
          solid(pick(list, q), px, pz, Math.atan2(tz * sd, -tx * sd) + (q - 0.5) * 0.4, 0.95 + q * 0.15, MARKS[style][1], DETAIL);
          break;
        }
      }
      if (r.trail || k % 13 >= 10) continue;
      if (style !== 'wall' && style !== 'rail' && style !== 'dwarf') continue;
      for (const sd of [1, -1]) {
        if (valueNoise(s * 0.05 + ri * 13 + (sd > 0 ? 0 : 57), ri * 3.7, 7307) < 0.55) continue;
        const [X2, Z2, ux, uz] = along(r.line, s + PIECE);
        const off = half + 1.9;
        piece(style === 'rail' ? 'rail' : 'wall', lx - tz * sd * off, lz + tx * sd * off, X2 - X0 - uz * sd * off, Z2 - Z0 + ux * sd * off, 1.1);
      }
    }
  }

  /* ---- the villages' fields ---- */
  for (const [n, [fx, fz, hw, hd, crop]] of CAS_FIELDS.entries()) {
    if (fx + hw + 4 < X0 || fz + hd + 4 < Z0 || fx - hw - 4 > X0 + T || fz - hd - 4 > Z0 + T) continue;
    // A fence round it, with a gap half way along each side to walk through.
    const ring = [[-hw - 1.6, -hd - 1.6, 1, 0, hw * 2 + 3.2], [-hw - 1.6, hd + 1.6, 1, 0, hw * 2 + 3.2], [-hw - 1.6, -hd - 1.6, 0, 1, hd * 2 + 3.2], [hw + 1.6, -hd - 1.6, 0, 1, hd * 2 + 3.2]];
    for (const [ox, oz, dx, dz, len] of ring) {
      const m = Math.floor(len / PIECE);
      for (let k = 0; k < m; k++) {
        if (Math.abs(k + 0.5 - m / 2) < 1.6 || hash2(n * 31 + k, ox + oz * 3, 7311) > 0.9) continue;
        const ax = fx + ox + dx * k * (len / m) - X0;
        const az = fz + oz + dz * k * (len / m) - Z0;
        piece('rail', ax, az, ax + dx * (len / m), az + dz * (len / m), 0.6);
      }
    }
    // Rows run the long way of the field.
    const long = hw >= hd;
    const a = long ? hw : hd;
    const c = long ? hd : hw;
    const turn = long ? 0 : Math.PI / 2;
    for (let row = -c + 1; row <= c - 1; row += crop === 'maize' ? 2 : 1.05) {
      for (let q = -a + 1.2; q <= a - 1.2; q += 2) {
        const X = fx + (long ? q : row);
        const Z = fz + (long ? row : q);
        const f = fieldAt(X, Z);
        const lx = X - X0;
        const lz = Z - Z0;
        if (!f || f.n !== n || f.k < 0.5 || !inTile(lx, lz) || drawn.top[idx(lx, lz)] !== TILE.FARMLAND || taken(lx, lz)) continue;
        // A patch here and there has failed, or is cut already.
        if (valueNoise(X * 0.09, Z * 0.09, 7313) > 0.76) continue;
        const k = hash2(Math.floor(X), Math.floor(Z), 7315);
        put(pick(L.crops[crop], k), lx, lz, turn + (k > 0.5 ? Math.PI : 0), 1, COVER);
      }
    }
    for (let z = Math.max(0, fz - hd - Z0); z < Math.min(T, fz + hd - Z0); z++)
      for (let x = Math.max(0, fx - hw - X0); x < Math.min(T, fx + hw - X0); x++) if (fieldAt(X0 + x, Z0 + z)) claim(x + 0.5, z + 0.5, 0.1);
    // What was mown beside it stands in rolls.
    if (crop === 'wheat' || crop === 'barley') {
      for (let k = 0; k < 3; k++) {
        const lx = fx - X0 + (hash2(n, k, 7317) - 0.5) * hw * 1.6;
        const lz = fz - Z0 + (k % 2 ? 1 : -1) * (hd + 4.2 + hash2(k, n, 7319) * 2);
        if (!inTile(lx, lz) || !open(lx, lz, 1.1, 1.5)) continue;
        solid(pick(L.hayRoll, hash2(n, k, 7321)), lx, lz, hash2(k, n, 7323) * 3.1, 1, 0.6, DETAIL);
      }
    }
  }
  // Lengths end to end claim the same ground, so all of them are found before any is set down.
  for (const [style, ax, az, bx, bz, ha, hb] of pieces) {
    const cx = (ax + bx) / 2;
    const cz = (az + bz) / 2;
    if (taken(cx, cz) && !walled.has(Math.floor(cx / 2) + ',' + Math.floor(cz / 2))) continue;
    const yaw = Math.atan2(-(bz - az), bx - ax);
    const k = hash2(Math.floor((X0 + cx) * 2), Math.floor((Z0 + cz) * 2), 7325);
    if (style === 'wall') {
      put(k > 0.88 ? pick(L.wallEnd, k * 7) : pick(L.wall, k * 11), cx, cz, yaw, 1, { detail: true, y: Math.min(ha, hb), scaleY: 1 + Math.abs(ha - hb) * 0.6 });
      for (const q of [0.25, 0.5, 0.75]) ctx.circle(WX + ax + (bx - ax) * q, WZ + az + (bz - az) * q, q === 0.5 ? 0.42 : 0.36);
    } else {
      put(pick(M.fence, k * 5), ax, az, yaw, 1.29, { detail: true, y: Math.min(ha, hb) - 0.05 });
      ctx.circle(WX + cx, WZ + cz, 0.4);
    }
    claim(cx, cz, 0.3);
    walled.add(Math.floor(cx / 2) + ',' + Math.floor(cz / 2));
  }
  yield;

  /* ---- rock breaking out of the ground ---- */
  const G = 9;
  for (let gz = Math.floor(Z0 / G); gz * G < Z0 + T; gz++) {
    for (let gx = Math.floor(X0 / G); gx * G < X0 + T; gx++) {
      const k = hash2(gx, gz, 7331);
      const X = (gx + 0.15 + hash2(gx, gz, 7333) * 0.7) * G;
      const Z = (gz + 0.15 + hash2(gz, gx, 7335) * 0.7) * G;
      const lx = X - X0;
      const lz = Z - Z0;
      if (!inTile(lx, lz)) continue;
      const i = idx(lx, lz);
      const code = codeAt(lx, lz);
      const top = drawn.top[i];
      const white = WHITE.has(top);
      const bare = top === TILE.STONE || top === TILE.MOSS_STONE || top === TILE.DARK_STONE;
      let set = null;
      let share = 0;
      if (code === 'V') [set, share] = ['ash', 0.16];
      else if (code === 'W') [set, share] = ['red', 0.3];
      else if (code === 'E') [set, share] = ['sand', 0.05];
      else if (white || (code === 'P' && data.tint[i * 3] > 1.2)) [set, share] = ['snow', code === 'P' ? 0.26 : 0.08];
      else if (code === 'P') [set, share] = ['grey', bare ? 0.34 : 0.1];
      else if (bare) [set, share] = ['grey', 0.3];
      if (!set || k > share || data.slope[i] > 1.2 || top === TILE.ICE) continue;
      // Where the badlands stand open, a hoodoo rather than a crag; they gather, as they do.
      const hoo = set === 'red' && valueNoise(X * 0.024, Z * 0.024, 7337) > 0.44;
      const list = hoo ? K.hoodoos : set === 'grey' ? L.crags : K.crags[set];
      const w = Math.floor(hash2(gx * 3, gz * 5, 7339) * list.length) % list.length;
      const s = 0.7 + hash2(gx * 5, gz * 3, 7341) * 0.5;
      const r = (hoo ? 1.35 : CRAG_R[set][w]) * s;
      if (!open(lx, lz, r + 0.6, 2.4)) continue;
      const low = lowest(lx, lz, r);
      if (yAt(lx, lz) - low > 1.7) continue;
      const yaw = hash2(gz, gx, 7343) * 6.28;
      put(list[w], lx, lz, yaw, s, { y: low - 0.12 });
      if (hoo) ctx.circle(WX + lx, WZ + lz, 1.05 * s);
      else {
        ctx.circle(WX + lx, WZ + lz, r * 0.62);
        ctx.circle(WX + lx + Math.cos(yaw) * r * 0.55, WZ + lz - Math.sin(yaw) * r * 0.55, r * 0.42);
        ctx.circle(WX + lx - Math.cos(yaw) * r * 0.55, WZ + lz + Math.sin(yaw) * r * 0.55, r * 0.42);
      }
      claim(lx, lz, r + 0.9);
    }
    if ((gz & 3) === 0) yield;
  }

  /* ---- what the wind, the water and the fire leave ---- */
  const S = 3.2;
  for (let gz = Math.ceil(Z0 / S); gz * S < Z0 + T; gz++) {
    for (let gx = Math.ceil(X0 / S); gx * S < X0 + T; gx++) {
      const k = hash2(gx, gz, 7351);
      const k2 = hash2(gz, gx, 7353);
      const X = (gx + k) * S;
      const Z = (gz + k2) * S;
      const lx = X - X0;
      const lz = Z - Z0;
      if (!inTile(lx, lz) || taken(lx, lz)) continue;
      const i = idx(lx, lz);
      const top = drawn.top[i];
      const code = codeAt(lx, lz);
      const flat = data.slope[i] < 0.75;
      if (top === TILE.ICE && data.slope[i] < 0.2 && !data.kind[i]) {
        // Pressure ridges on the lakes' ice.
        if (k < 0.07 && open(lx, lz, 1.6, 2)) {
          solid(pick(L.iceRidge, k2), lx, lz, k2 * 6.28, 0.8 + k * 3, 0.7, DETAIL);
          claim(lx, lz, 1.4);
        }
      } else if (top === TILE.SNOW) {
        // All drifts lie the way the wind blows, a little out of true.
        if (flat && k < 0.115 && valueNoise(X * 0.05, Z * 0.05, 7355) > 0.46 && open(lx, lz, 1.2, 1.6)) put(pick(L.sastrugi, k * 7), lx, lz, 2.06 + (k2 - 0.5) * 0.4, 0.8 + k2 * 0.6, COVER);
      } else if (code === 'V') {
        if (flat && k < 0.6 && veinAt(Math.floor(X) + CAS_ORIGIN.x, Math.floor(Z) + CAS_ORIGIN.z) > 0.4 && open(lx, lz, 1.1, 1.6)) put(pick(L.lavaCrack, k * 9), lx, lz, k2 * 6.28, 0.75 + k2 * 0.6, COVER);
      } else if (code === 'E' && top === TILE.SAND) {
        const dune = duneAt(Math.floor(X) + CAS_ORIGIN.x, Math.floor(Z) + CAS_ORIGIN.z);
        if (dune.up > 0.55 && dune.tall > 0.25 && k2 < 0.7 && open(lx, lz, 0.4, 1.4)) put(pick(L.duneGrass, k * 5), lx, lz, k * 6.28, 0.8 + k2 * 0.7, COVER);
      } else if (top === TILE.SAND && code !== 'W') {
        // Marram holds the back of the beach together.
        if (data.H[i] > 1.25 && k2 < 0.5 && valueNoise(X * 0.08, Z * 0.08, 7357) > 0.5 && open(lx, lz, 0.4, 1.4)) put(pick(L.marram, k * 5), lx, lz, k * 6.28, 0.8 + k2 * 0.7, COVER);
      } else if (code === 'H') {
        if (k < 0.5 && valueNoise(X * 0.07, Z * 0.07, 7359) > 0.42 && open(lx, lz, 0.4, 1.4)) put(pick(K.sedge, k * 7), lx, lz, k2 * 6.28, 0.9 + k2 * 0.7, COVER);
      }
    }
    if ((gz & 15) === 0) yield;
  }
}

/** Last of all, the wildflowers of each country, in the drifts its ground is coloured for. */
export function* sowWilds(o) {
  const { M, X0, Z0, data, idx, inTile, taken, put } = o;
  const L = M.land;
  if (!L?.flowers) return 0;
  const drawn = data.drawn || data;
  const STEP = 1.5;
  let n = 0;
  for (let gz = Math.ceil(Z0 / STEP); gz * STEP < Z0 + T; gz++) {
    for (let gx = Math.ceil(X0 / STEP); gx * STEP < X0 + T; gx++) {
      const X = (gx + hash2(gx, gz, 7371) - 0.5) * STEP;
      const Z = (gz + hash2(gz, gx, 7373) - 0.5) * STEP;
      const lx = X - X0;
      const lz = Z - Z0;
      if (!inTile(lx, lz)) continue;
      const i = idx(lx, lz);
      const top = drawn.top[i];
      const code = BIO[data.biome[i]] || 'M';
      const dry = code === 'E' || code === 'W' || code === 'I';
      if (!(GREEN.has(top) || (dry && (top === TILE.SAND || top === TILE.DIRT || top === TILE.FROST_GRASS)))) continue;
      if (data.kind[i] || data.wet[i] || data.pathMask[i] || data.nearRoad[i] < 1.4 || data.nearRiver[i] < 1.2 || data.slope[i] > 1) continue;
      const k = hash2(gx * 3, gz * 5, 7375);
      if (k > 0.7) continue;
      const b = casBloomAt(Math.floor(X), Math.floor(Z), code);
      if (!b || taken(lx, lz)) continue;
      const wood = data.forest[i];
      if (k > smoothstep(0.05, 0.8, b.k) * (dry ? 0.34 : 0.54 - wood * (1 - b.shade) * 0.5) * o.density) continue;
      put(pick(L.flowers[b.kind], k * 23), lx, lz, k * 87, 0.85 + hash2(gx, gz, 7377) * 0.35, COVER);
      n++;
    }
    if ((gz & 31) === 0) yield;
  }
  return n;
}
