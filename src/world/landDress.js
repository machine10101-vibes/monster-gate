import { hash2, smoothstep, valueNoise } from '../engine/voxel.js';
import { TILE } from '../engine/materials.js';
import { W, WATER_Y, ZONE } from './terrain.js';
import { bloomAt, duneAt, stripOf, swathAt, veinAt } from './landCharacter.js';
import { clearings } from './enrich.js';
import { OASIS } from './desert.js';
import { roadLines } from './falenstineLand.js';
import { REGION } from '../data/falenstineCountry.js';
import { CAS_ORIGIN, CAS_TILE } from '../data/casindora.js';
import { OVERWORLD_POSTS } from '../../server/overworld-posts.js';

/**
 * What stands on the ground each land was given in landCharacter.js.
 *
 * Two passes. `dressLands` runs before the woods are filled in, so walls, waymarks, crags and crops keep their
 * ground and the trees grow round them. `sowMeadows` runs after everything, so flowers fill what is left.
 *
 * Everything is placed from its position alone. Flowers, crops, grass, drifts and cracks are cover and block
 * nothing; walls, posts and crags have colliders, and those are the same whatever the graphics are set to.
 */

const SHUT = new Set([ZONE.WATER, ZONE.LAKE, ZONE.TOWN, ZONE.MINE, ZONE.GATE]);
const GREEN = new Set([TILE.GRASS, TILE.FLOWER_GRASS]);
const pick = (list, k) => list[Math.floor(k * list.length) % list.length];
const dressed = (land) => land.role === 'ring' && !!land.data?.pathMask;

/** Which country's things stand along a land's roads. */
export function wayStyle(land) {
  if (land.kind === 'silverleaf' || land.kind === 'mistneck') return 'elven';
  if (land.arctic || land.kind === 'glacierbay' || land.kind === 'frostshore') return 'snow';
  if (land.volcanic) return 'ash';
  if (land.desert) return 'sand';
  if (land.jungle) return 'jungle';
  if (land.silverrun || ['darkbough', 'mossmere', 'rimewood', 'pinestrand', 'elmshade', 'coldridge'].includes(land.kind)) return 'wood';
  if (land.kind === 'longacre' || land.kind === 'hayfield' || land.kind === 'goldmead') return 'rail';
  return 'wall';
}

/** Ground a thing of radius r may stand on: dry, open, off the road and clear of every place people and monsters keep. */
function site(world, land, clear, x, z, r, { road = 1 } = {}) {
  const D = land.data;
  const lx = Math.floor(x) - land.x0;
  const lz = Math.floor(z) - land.z0;
  if (lx < 3 || lz < 3 || lx >= W - 3 || lz >= W - 3) return null;
  const i = lz * W + lx;
  if (SHUT.has(D.zone[i]) || D.H[i] < WATER_Y + 0.35) return null;
  const n = Math.ceil(road);
  for (let dz = -n; dz <= n; dz++) for (let dx = -n; dx <= n; dx++) {
    if (Math.hypot(dx, dz) > road + 0.2) continue;
    if (D.pathMask[(lz + dz) * W + lx + dx]) return null;
  }
  for (const c of clear) if (Math.hypot(x - c.x, z - c.z) < c.r + r) return null;
  if (!world.free(x, z, r) || !world.playable(x, z)) return null;
  return { i, lx, lz, h: D.H[i] };
}

/** Places that must stay open: every clearing, and round every monster's post. */
function keepOpen(world) {
  const out = [...clearings(world)];
  const spots = (v) => (Array.isArray(v) ? v : Object.values(v || {}));
  for (const s of spots(world.monsterSpawns)) if (Number.isFinite(s?.x) && Number.isFinite(s?.z)) out.push({ x: s.x, z: s.z, r: 3.2 });
  for (const s of spots(world.gatherNodes)) if (Number.isFinite(s?.x) && Number.isFinite(s?.z)) out.push({ x: s.x, z: s.z, r: 2 });
  return out;
}

/** The verge of a road beside its middle line: how far out along (nx, nz) the road ends, or null when it is not there. */
function verge(land, x, z, nx, nz) {
  const on = (t) => {
    const lx = Math.floor(x + nx * t) - land.x0;
    const lz = Math.floor(z + nz * t) - land.z0;
    return lx >= 0 && lz >= 0 && lx < W && lz < W && land.data.pathMask[lz * W + lx] > 0;
  };
  let t = 0;
  while (t < 2.5 && !on(t)) t += 0.5;
  if (!on(t)) return null;
  while (t < 9 && on(t)) t += 0.25;
  return t < 9 ? t : null;
}

/**
 * Walls, fences, milestones and waymarks along every road of the outer lands, each country in its own way.
 */
function layWayside(world, clear, done, lands = world.lands) {
  const L = world.models.land;
  for (const land of lands) {
    if (!dressed(land) || !land.roads?.length) continue;
    const style = wayStyle(land);
    const marks = {
      wall: [L.milestone, 46, 0.42], rail: [L.milestone, 50, 0.42], elven: [L.milestoneElven, 26, 0.42],
      wood: [L.woodLantern, 24, 0.3], jungle: [L.idolStone, 27, 0.45], snow: [L.snowPole, 10, 0.24],
      ash: [L.emberPost, 17, 0.3], sand: [L.sandCairn, 19, 0.5],
    }[style];
    land.roads.forEach((road, ri) => {
      let gone = 0;
      let next = 7 + hash2(land.x0 + ri, land.z0, 6301) * 6;
      let side = 1;
      for (let s = 0; s + 1 < road.length; s++) {
        const ax = land.x0 + road[s][0] + 0.5;
        const az = land.z0 + road[s][1] + 0.5;
        const len = Math.hypot(road[s + 1][0] - road[s][0], road[s + 1][1] - road[s][1]);
        if (len < 0.5) continue;
        const tx = (road[s + 1][0] - road[s][0]) / len;
        const tz = (road[s + 1][1] - road[s][1]) / len;
        for (let t = 0; t < len; t += 1.45) {
          const x = ax + tx * t;
          const z = az + tz * t;
          const at = gone + t;
          if (at >= next) {
            // A waymark: on one side and then the other, facing the road.
            for (const sd of [side, -side]) {
              const e = verge(land, x, z, -tz * sd, tx * sd);
              if (e == null) continue;
              const px = x - tz * sd * (e + 0.75);
              const pz = z + tx * sd * (e + 0.75);
              if (!site(world, land, clear, px, pz, 0.55, { road: 0.4 }) || world.overLedge(px, pz, 0.4)) continue;
              const k = hash2(Math.floor(px), Math.floor(pz), 6303);
              world.putAt(pick(marks[0], k), px, pz, Math.atan2(tz * sd, -tx * sd) + (k - 0.5) * 0.5, 0.95 + k * 0.15, { detail: true });
              world.occupy(px, pz, 0.6);
              world.circle(px, pz, marks[2]);
              if (style === 'ash') world.lightSpots?.push({ x: px, y: world.footAt(px, pz) + 1.55, z: pz, color: 0xff8a30 });
              if (style === 'wood') world.lightSpots?.push({ x: px, y: world.footAt(px, pz) + 1.35, z: pz, color: 0xffc870 });
              done.marks++;
              side = -sd;
              break;
            }
            next = at + marks[1] * (0.85 + hash2(Math.floor(at), ri, 6305) * 0.3);
          }
          if (style !== 'wall' && style !== 'rail') continue;
          for (const sd of [1, -1]) {
            // Walls keep to stretches, with gaps to walk through; each side of the road has its own.
            const run = valueNoise(at * 0.052 + ri * 13 + (sd > 0 ? 0 : 57), land.x0 * 0.01 + land.z0 * 0.02, 6307);
            if (run < 0.54) continue;
            const step = Math.floor(at / 1.45);
            if (step % 13 >= 10) continue;
            const e = verge(land, x, z, -tz * sd, tx * sd);
            if (e == null) continue;
            wallPiece(world, land, clear, style, x, z, tx, tz, sd, done);
          }
        }
        gone += len;
      }
    });
  }
}

/** One length of wall or fence, a step out from the verge, turned to follow it. */
function wallPiece(world, land, clear, style, x, z, tx, tz, sd, done) {
  const L = world.models.land;
  const ends = [-0.72, 0.72].map((q) => {
    const px = x + tx * q;
    const pz = z + tz * q;
    const e = verge(land, px, pz, -tz * sd, tx * sd);
    return e == null ? null : [px - tz * sd * (Math.min(e, 4.4) + 1.35), pz + tx * sd * (Math.min(e, 4.4) + 1.35)];
  });
  if (!ends[0] || !ends[1]) return;
  const [a, b] = ends;
  const cx = (a[0] + b[0]) / 2;
  const cz = (a[1] + b[1]) / 2;
  const run = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (run > 2) return;
  if (!site(world, land, clear, cx, cz, 0.42, { road: 0.6 })) return;
  // On a bend the verge of one road can lead a wall's end onto another: no part of it may reach any road.
  const mask = land.data.pathMask;
  for (const q of [0, 0.25, 0.5, 0.75, 1]) for (const [ox, oz] of [[0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]]) {
    const lx = Math.floor(a[0] + (b[0] - a[0]) * q + ox) - land.x0;
    const lz = Math.floor(a[1] + (b[1] - a[1]) * q + oz) - land.z0;
    if (lx < 0 || lz < 0 || lx >= W || lz >= W || mask[lz * W + lx]) return;
  }
  const ha = world.footAt(a[0], a[1]);
  const hb = world.footAt(b[0], b[1]);
  if (Math.abs(ha - hb) > 0.62) return;
  const yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
  const k = hash2(Math.floor(cx * 2), Math.floor(cz * 2), 6311);
  if (style === 'wall') {
    world.putAt(k > 0.88 ? pick(L.wallEnd, k * 7) : pick(L.wall, k * 11), cx, cz, yaw, 1, { detail: true, y: Math.min(ha, hb), scaleY: 1 + Math.abs(ha - hb) * 0.6 });
    world.circle(cx, cz, 0.42);
    world.circle((a[0] + cx) / 2, (a[1] + cz) / 2, 0.36);
    world.circle((b[0] + cx) / 2, (b[1] + cz) / 2, 0.36);
    done.wall++;
  } else {
    world.putAt(pick(world.models.fence, k * 5), a[0], a[1], yaw, 1.29, { detail: true, y: Math.min(ha, hb) - 0.05 });
    world.circle(cx, cz, 0.4);
    done.rail++;
  }
  // The next length starts where this one ends, so it only claims its own middle.
  world.occupy(cx, cz, 0.3);
}

/** Crags break out where the plan has bare rock, biggest at the heart of it, with fallen stone round their feet. */
function raiseCrags(world, clear, done) {
  const L = world.models.land;
  for (const land of world.lands) {
    if (!dressed(land) || land.desert || land.volcanic || land.arctic) continue;
    const { top, H, slope } = land.data;
    const rock = (i) => top[i] === TILE.STONE || top[i] === TILE.MOSS_STONE;
    const heart = [];
    for (let z = 6; z < W - 6; z += 2)
      for (let x = 6; x < W - 6; x += 2) {
        const i = z * W + x;
        if (!rock(i) || H[i] > 9 || slope[i] > 1.4) continue;
        let n = 0;
        for (let dz = -4; dz <= 4; dz += 2) for (let dx = -4; dx <= 4; dx += 2) if (rock((z + dz) * W + x + dx)) n++;
        if (n >= 11) heart.push({ x, z, n: n + hash2(land.x0 + x, land.z0 + z, 6321) * 6 });
      }
    heart.sort((a, b) => b.n - a.n || a.x - b.x || a.z - b.z);
    let left = 9;
    for (const h of heart) {
      if (!left) break;
      const x = land.x0 + h.x + 0.5;
      const z = land.z0 + h.z + 0.5;
      const k = hash2(Math.floor(x), Math.floor(z), 6323);
      const which = Math.floor(k * L.crags.length) % L.crags.length;
      const s = 0.72 + hash2(Math.floor(x), Math.floor(z), 6325) * 0.5;
      const r = [2.6, 2.1, 2.4, 1.8][which] * s;
      if (!site(world, land, clear, x, z, r + 1.1, { road: Math.ceil(r + 1) })) continue;
      const low = Math.min(...[[r, 0], [-r, 0], [0, r], [0, -r], [0, 0]].map(([dx, dz]) => world.footAt(x + dx, z + dz)));
      if (world.footAt(x, z) - low > 1.7) continue;
      const yaw = hash2(Math.floor(z), Math.floor(x), 6327) * 6.28;
      world.putAt(L.crags[which], x, z, yaw, s, { y: low - 0.12 });
      world.circle(x, z, r * 0.62);
      world.circle(x + Math.cos(yaw) * r * 0.55, z - Math.sin(yaw) * r * 0.55, r * 0.42);
      world.circle(x - Math.cos(yaw) * r * 0.55, z + Math.sin(yaw) * r * 0.55, r * 0.42);
      world.occupy(x, z, r + 0.9);
      done.crags++;
      left--;
    }
  }
}

/** Where a road runs along the lip of a bank above water, big stones hold its edge. */
function holdBanks(world, clear, done) {
  const m = world.models;
  for (const land of world.lands) {
    if (!dressed(land)) continue;
    const { H, pathMask, zone } = land.data;
    const style = wayStyle(land);
    const stones = style === 'snow' ? m.arctic.snowRocks : style === 'ash' ? m.volcanic.rocks : style === 'sand' ? m.desert.rocks : style === 'jungle' ? m.jungle.mossRocks : m.rocks;
    for (let z = 3; z < W - 3; z++)
      for (let x = 3; x < W - 3; x++) {
        const i = z * W + x;
        const wet = zone[i] === ZONE.WATER && H[i] > -1.3;
        if (pathMask[i] || (!wet && (SHUT.has(zone[i]) || H[i] < WATER_Y + 0.2))) continue;
        // Where the road is cut into the slope instead, a stone here and there sits in the bank above it.
        const cut = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dz]) => pathMask[(z + dz) * W + x + dx] && H[i] - H[(z + dz) * W + x + dx] >= 0.95);
        if (cut) {
          const kx = land.x0 + x + 0.5 + cut[0] * 0.5;
          const kz = land.z0 + z + 0.5 + cut[1] * 0.5;
          const q = hash2(land.x0 + x, land.z0 + z, 6333);
          if (q > 0.62 || !world.free(kx, kz, 0.1)) continue;
          world.putAt(pick(stones, q * 17), kx, kz, q * 44, 0.9 + q * 0.5, { detail: true, y: H[(z + cut[1]) * W + x + cut[0]] - 0.05 });
          done.bank++;
          continue;
        }
        let up = 0;
        let bx = 0;
        let bz = 0;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const j = (z + dz) * W + x + dx;
          if (pathMask[j] && H[j] - H[i] > 1.1 && H[j] - H[i] > up) {
            up = H[j] - H[i];
            bx = dx;
            bz = dz;
          }
        }
        if (!up) continue;
        const wx = land.x0 + x;
        const wz = land.z0 + z;
        const k = hash2(wx, wz, 6331);
        if (k > 0.72) continue;
        const px = wx + 0.5 + bx * 0.28 + (k - 0.36) * 0.4;
        const pz = wz + 0.5 + bz * 0.28 + (k - 0.36) * 0.3;
        if (clear.some((c) => Math.hypot(px - c.x, pz - c.z) < Math.min(c.r, 3)) || !world.free(px, pz, 0.2)) continue;
        world.putAt(pick(stones, k * 13), px, pz, k * 44, 1.05 + Math.min(0.75, up * 0.35) + k * 0.3, { detail: true, y: world.heightAt(wx + 0.5, wz + 0.5) - 0.1 });
        world.occupy(px, pz, 0.5);
        done.bank++;
      }
  }
}

/** Longacre's strips under crop, row by row, and the rolls lying on Hayfield's cut meadow. */
function growCrops(world, clear, done) {
  const L = world.models.land;
  const cover = { cover: true, detail: true };
  for (const land of world.lands) {
    if (!dressed(land)) continue;
    const D = land.data;
    if (land.kind === 'longacre') {
      const yaw = Math.atan2(0.22, 1);
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      const field = (x, z) => {
        const lx = Math.floor(x) - land.x0;
        const lz = Math.floor(z) - land.z0;
        return lx > 0 && lz > 0 && lx < W - 1 && lz < W - 1 && D.top[lz * W + lx] === TILE.FARMLAND;
      };
      // Rows follow the strips: a row is a line of constant z + 0.22 x.
      for (let row = 0; row < 190; row++) {
        const c = 0.5 + row;
        const strip = stripOf(0, c);
        if (!strip || strip.at < 0.8 || strip.at > 6.4) continue;
        if (strip.crop === 'maize' && row % 2) continue;
        for (let q = 0; q * 2 * cos < W; q++) {
          const lx = 1 + q * 2 * cos;
          const lz = c - lx * 0.22;
          const x = land.x0 + lx;
          const z = land.z0 + lz;
          if (!field(x, z) || !field(x - cos * 0.95, z + sin * 0.95) || !field(x + cos * 0.95, z - sin * 0.95)) continue;
          // A patch here and there has failed, or is cut already.
          if (valueNoise(x * 0.09, z * 0.09, 6341) > 0.74) continue;
          if (clear.some((o) => Math.hypot(x - o.x, z - o.z) < o.r) || !world.free(x, z, 0.3)) continue;
          const k = hash2(Math.floor(x), Math.floor(z), 6343);
          world.putAt(pick(L.crops[strip.crop], k), x, z, yaw + (k > 0.5 ? Math.PI : 0), 1, cover);
          done.crops++;
        }
      }
    } else if (land.kind === 'hayfield') {
      for (let z = 8; z < W - 8; z += 7)
        for (let x = 8; x < W - 8; x += 7) {
          const k = hash2(land.x0 + x, land.z0 + z, 6351);
          const px = land.x0 + x + k * 4;
          const pz = land.z0 + z + hash2(land.x0 + x, land.z0 + z, 6353) * 4;
          if (k > 0.5 || !swathAt(Math.floor(px), Math.floor(pz)) || !site(world, land, clear, px, pz, 1.1, { road: 2 }) || world.overLedge(px, pz, 0.8)) continue;
          world.putAt(pick(L.hayRoll, k * 9), px, pz, 0.35 + (k > 0.25 ? 1.57 : 0) + k * 0.5, 0.95 + k * 0.2, { detail: true });
          world.occupy(px, pz, 1.1);
          world.circle(px, pz, 0.6);
          done.hay++;
        }
    }
  }
}

/** Dune grass along the crests, glass where the lightning fell; drifts and pressure ridges in the snow; cracks in the ash. */
function wildGround(world, clear, done) {
  const L = world.models.land;
  const cover = { cover: true, detail: true };
  for (const land of world.lands) {
    if (!dressed(land)) continue;
    const D = land.data;
    const drawn = land.look?.top || D.top;
    const snowy = land.arctic || land.kind === 'glacierbay' || land.kind === 'frostshore';
    const step = land.desert ? 2.4 : 4;
    if (!land.desert && !land.volcanic && !snowy && land.kind !== 'seawind') continue;
    for (let gz = 4; gz < W - 4; gz += step)
      for (let gx = 4; gx < W - 4; gx += step) {
        const k = hash2(land.x0 + gx, land.z0 + gz, 6361);
        const k2 = hash2(land.z0 + gz, land.x0 + gx, 6363);
        const x = land.x0 + gx + k * step;
        const z = land.z0 + gz + k2 * step;
        const lx = Math.floor(x) - land.x0;
        const lz = Math.floor(z) - land.z0;
        const i = lz * W + lx;
        const tl = drawn[i];
        if (tl === TILE.ICE) {
          if (k < 0.1 && D.zone[i] !== ZONE.WATER && !clear.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + 1.5) && world.free(x, z, 1.4)) {
            world.putAt(pick(L.iceRidge, k2), x, z, k2 * 6.28, 0.8 + k * 3, { detail: true });
            world.occupy(x, z, 1.3);
            world.circle(x, z, 0.7);
            done.ice++;
          }
          continue;
        }
        if (!site(world, land, clear, x, z, 0.5, { road: 1.4 })) continue;
        if (land.kind === 'seawind' || (land.desert && tl === TILE.SAND)) {
          const dune = duneAt(Math.floor(x), Math.floor(z));
          if (land.desert && land.kind === 'glassroad' && k < 0.035 && valueNoise(x * 0.04, z * 0.04, 6365) > 0.44) {
            const big = k < 0.009;
            const r = big ? 1.1 : 0.55;
            if (!world.free(x, z, r + 0.4)) continue;
            world.putAt(pick(big ? L.glassBig : L.glass, k2), x, z, k2 * 6.28, 0.85 + k2 * 0.4, { detail: !big });
            world.occupy(x, z, r);
            world.circle(x, z, big ? 0.7 : 0.35);
            if (big) world.lightSpots?.push({ x, y: world.footAt(x, z) + 2.4, z, color: 0x7fffd8 });
            done.glass++;
          } else if (land.kind === 'seawind' ? tl === TILE.SAND && k2 < 0.55 && valueNoise(x * 0.08, z * 0.08, 6367) > 0.5 : dune.up > 0.6 && dune.tall > 0.25 && k2 < 0.6) {
            world.putAt(pick(land.kind === 'seawind' ? L.marram : L.duneGrass, k * 5), x, z, k * 6.28, 0.8 + k2 * 0.7, cover);
            done.grass++;
          }
        } else if (snowy && tl === TILE.SNOW) {
          if (k < 0.2 && valueNoise(x * 0.05, z * 0.05, 6369) > 0.46 && !world.overLedge(x, z, 1.5) && world.free(x, z, 1.1)) {
            // All drifts lie the way the wind blows, a little out of true.
            world.putAt(pick(L.sastrugi, k * 7), x, z, 2.06 + (k2 - 0.5) * 0.4, 0.8 + k2 * 0.6, cover);
            done.drifts++;
          }
        } else if (land.volcanic && (tl === TILE.CINDER || veinAt(Math.floor(x), Math.floor(z)) > 0.4)) {
          if (k > 0.55 || world.overLedge(x, z, 1.2) || !world.free(x, z, 1)) continue;
          world.putAt(pick(L.lavaCrack, k * 9), x, z, k2 * 6.28, 0.75 + k2 * 0.6, cover);
          if (k < 0.2) world.lightSpots?.push({ x, y: world.footAt(x, z) + 0.35, z, color: 0xff6a20 });
          done.cracks++;
        }
      }
  }
}

/** The oasis: flowering ground, reeds and broad leaves crowding the water, and shade to sit in. */
function plantOasis(world, clear, done) {
  const m = world.models;
  const J = m.jungle;
  const L = m.land;
  const cover = { cover: true, detail: true };
  for (let ring = 0; ring < 9; ring++) {
    const r = OASIS.r + 1.4 + ring * 2.1;
    const n = Math.floor((r * 6.28) / (ring < 2 ? 1.5 : 2.1));
    for (let q = 0; q < n; q++) {
      const a = (q / n) * 6.283 + hash2(q, ring, 6381) * 0.05;
      const k = hash2(q, ring, 6383);
      const x = OASIS.x + Math.cos(a) * (r + (k - 0.5) * 1.6);
      const z = OASIS.z + Math.sin(a) * (r + (k - 0.5) * 1.6);
      const land = world.landAt(x, z);
      if (!land?.data?.pathMask) continue;
      const i = (Math.floor(z) - land.z0) * W + Math.floor(x) - land.x0;
      if (SHUT.has(land.data.zone[i]) || land.data.pathMask[i] || world.isWater(x, z) || !world.free(x, z, 0.35)) continue;
      const stand = valueNoise(x * 0.12, z * 0.12, 6385);
      if (ring < 2) {
        if (stand > 0.42 && k < 0.7) world.putAt(k < 0.35 ? pick(m.cattails, k * 9) : pick(m.reeds, k * 7), x, z, k * 40, 1 + k * 0.4, cover);
        else if (k < 0.2) world.putAt(pick(J.bigLeaves, k * 20), x, z, k * 40, 0.8 + k, cover);
        else continue;
      } else if (k < 0.055 && world.free(x, z, 1.5)) {
        world.putAt(pick([...J.palms, ...J.palmsLean], k * 60), x, z, k * 90, 0.85 + k * 4, { detail: false });
        world.occupy(x, z, 1.2);
        world.circle(x, z, 0.36);
      } else if (stand > 0.52 && k < 0.6) world.putAt(pick([...J.hibiscus, ...J.ferns, ...J.tropBush, ...J.bigLeaves], k * 5), x, z, k * 70, 0.75 + k * 0.5, cover);
      else if (stand < 0.46 && k < 0.75) world.putAt(pick(L.flowers[k < 0.4 ? 'lantana' : 'daisy'], k * 9), x, z, k * 70, 1, cover);
      else continue;
      done.oasis++;
    }
  }
}

/** First pass: everything that claims ground. Returns how many of each thing were set down. */
export function dressLands(world) {
  const done = { marks: 0, wall: 0, rail: 0, crags: 0, bank: 0, crops: 0, hay: 0, grass: 0, glass: 0, drifts: 0, ice: 0, cracks: 0, oasis: 0 };
  if (!world.models?.land || !world.lands?.length) return done;
  const clear = keepOpen(world);
  raiseCrags(world, clear, done);
  layWayside(world, clear, done);
  holdBanks(world, clear, done);
  growCrops(world, clear, done);
  plantOasis(world, clear, done);
  wildGround(world, clear, done);
  return done;
}

/**
 * The roads of Falenstine's country, laid after its farms, gates and fences are up so they keep clear of all of them.
 * Its lands are cut from one region and keep no roads of their own: each is given the part of the lines that crosses it.
 */
export function layFalenstineWays(world) {
  const done = { marks: 0, wall: 0, rail: 0 };
  const here = (world.lands || []).filter((l) => l.kind === 'falenstine' && l.data?.pathMask);
  if (!world.models?.land || !here.length) return done;
  const x0 = CAS_ORIGIN.x + REGION.cx0 * CAS_TILE + REGION.offX;
  const z0 = CAS_ORIGIN.z + REGION.cz0 * CAS_TILE + REGION.offZ;
  const lines = roadLines().map((r) => r.line.map(([x, z]) => [x0 + x, z0 + z]));
  const clear = keepOpen(world);
  // Monsters walk up to six metres from their posts (roamSpots.js).
  for (const [key, posts] of Object.entries(OVERWORLD_POSTS)) if (key.startsWith('cas-')) for (const p of posts) clear.push({ x: p[1], z: p[2], r: 7 });
  const lands = here.map((land) => {
    const roads = [];
    for (const line of lines) {
      let run = null;
      for (let k = 0; k < line.length - 1; k++) {
        const [[ax, az], [bx, bz]] = [line[k], line[k + 1]];
        const mx = (ax + bx) / 2;
        const mz = (az + bz) / 2;
        if (mx < land.x0 || mz < land.z0 || mx >= land.x0 + W || mz >= land.z0 + W) {
          run = null;
          continue;
        }
        if (!run) roads.push((run = [[ax - land.x0 - 0.5, az - land.z0 - 0.5]]));
        run.push([bx - land.x0 - 0.5, bz - land.z0 - 0.5]);
      }
    }
    return { role: land.role, kind: land.kind, x0: land.x0, z0: land.z0, data: land.data, roads };
  });
  layWayside(world, clear, done, lands);
  return done;
}

/** Last pass: the flowers of each land, in the drifts its ground is coloured for. */
export function sowMeadows(world) {
  const L = world.models?.land;
  if (!L || !world.lands?.length) return 0;
  const dens = world.quality?.scatter ?? world.quality?.density ?? 1;
  const clear = clearings(world).filter((c) => c.r <= 5 || !(Math.hypot(c.x - OASIS.x, c.z - OASIS.z) < 1));
  const cover = { cover: true, detail: true };
  const STEP = 1.25;
  let n = 0;
  for (const land of world.lands) {
    const kind = land.kind || (land.role === 'south' ? 'southford' : null);
    if (!kind || !land.data?.pathMask || (land.role !== 'ring' && land.role !== 'south')) continue;
    const here = land.kind ? land : { ...land, kind };
    const D = land.data;
    const drawn = land.look?.top || D.top;
    for (let gz = 2; gz < W - 2; gz += STEP)
      for (let gx = 2; gx < W - 2; gx += STEP) {
        const x = land.x0 + gx + (hash2(land.x0 + gx, land.z0 + gz, 6371) - 0.5) * STEP;
        const z = land.z0 + gz + (hash2(land.z0 + gz, land.x0 + gx, 6373) - 0.5) * STEP;
        const wx = Math.floor(x);
        const wz = Math.floor(z);
        const i = (wz - land.z0) * W + wx - land.x0;
        if (!GREEN.has(drawn[i]) || SHUT.has(D.zone[i]) || D.zone[i] === ZONE.FARM || D.pathMask[i] || D.H[i] < WATER_Y + 0.3) continue;
        const b = bloomAt(here, wx, wz);
        if (!b) continue;
        const wood = D.forest ? D.forest[i] : 0;
        const k = hash2(wx * 3 + gx, wz * 5 + gz, 6375);
        if (k > smoothstep(0.05, 0.8, b.k) * (0.72 - wood * (1 - b.shade) * 0.5) * dens) continue;
        if (!world.free(x, z, 0.12) || world.overLedge(x, z, 0.5) || !world.playable(x, z)) continue;
        if (clear.some((c) => Math.hypot(x - c.x, z - c.z) < c.r)) continue;
        world.putAt(pick(L.flowers[b.kind], k * 23), x, z, k * 87, 0.85 + hash2(wx, wz, 6377) * 0.35, cover);
        n++;
      }
  }
  return n;
}
