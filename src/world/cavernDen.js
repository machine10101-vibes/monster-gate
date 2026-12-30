import { sewerBay, sewerRoom } from './sewerWorks.js';
import { hash3 } from '../engine/voxel.js';
import { CAVERNS, buildCavernLand } from './cavernLand.js';
import { buildCisternPier, buildCrystalCluster, buildDrain, buildGlowcap, buildPitCap, buildPitLamp, buildPitPost } from './cavernProps.js';
import { casindoraModels } from './casindoraModels.js';
import { casindoraTownModels } from './casindoraTownModels.js';
import { fireField, haloField, lampField, mistSheet, moodBlend, moteField, propYard } from './denCraft.js';
import { buildStalagmite } from './denLifeProps.js';
import { mineRails } from './mineKit.js';
import { buildTorch } from './models.js';
import { worldSeconds } from './worldClock.js';

/**
 * How Casindora's open caverns are dressed (their floor plans: src/data/casindoraDens.js): the Durnhal Deeps, the Falenstine
 * Sewers and the Copperhold Deep Mine; and the halls of the Blackrock Delve, which brings its own furniture (`extra`, see
 * src/world/blackrockDelve.js). Their ground and walls are in cavernLand.js, what stands on it in cavernProps.js.
 */

const light = (o) => ({ near: 22, far: 78, hemi: 1.25, sunI: 0.75, ...o });
/** The light of each cavern by what it is dressed as, else of the whole den. */
const MOODS = {
  deeps: {
    all: light({ fog: 0x151a2a, bg: 0x0b0e18, sky: 0xbcc8ec, ground: 0x4c4856, sun: 0xdce6ff }),
    dwarf: light({ fog: 0x2a2018, bg: 0x16100c, sky: 0xf4dcbc, ground: 0x5e4a38, sun: 0xffe4bc }),
    fungus: light({ fog: 0x0c2c30, bg: 0x071a1e, sky: 0xaef2e6, ground: 0x2c5054, sun: 0xc8fff0 }),
    crystal: light({ fog: 0x1c2048, bg: 0x0f1128, sky: 0xc8ceff, ground: 0x443e74, sun: 0xe0e4ff }),
    lake: light({ fog: 0x112a34, bg: 0x09181e, sky: 0xbce8f4, ground: 0x3c5258, sun: 0xd8f6ff }),
    magma: light({ fog: 0x32120a, bg: 0x1a0804, sky: 0xffccaa, ground: 0x74301c, sun: 0xffc090 }),
    bones: light({ fog: 0x1e2616, bg: 0x10140b, sky: 0xe0ecb8, ground: 0x4e4e30, sun: 0xecffc8 }),
  },
  sewers: {
    all: light({ fog: 0x172321, bg: 0x0b1115, sky: 0xc8dfdf, ground: 0x534436, sun: 0xffe4c7, hemi: 1.36, near: 14, far: 56 }),
    cistern: light({ fog: 0x0c2937, bg: 0x09171c, sky: 0xb2eafa, ground: 0x344443, sun: 0xadffed }),
    eastvault: light({ fog: 0x36251b, bg: 0x170f0b, sky: 0xffe0bd, ground: 0x70402b, sun: 0xffbe76 }),
    sump: light({ fog: 0x26311a, bg: 0x101208, sky: 0xfaf2cb, ground: 0x664333, sun: 0xffd989, near: 12, far: 45 }),
  },
  deepmine: {
    all: light({ fog: 0x2c2118, bg: 0x17110c, sky: 0xffe8c8, ground: 0x644c38, sun: 0xffe2b4, hemi: 1.35 }),
    coal: light({ fog: 0x1c1a1c, bg: 0x0e0d0f, sky: 0xf0e0d0, ground: 0x4c4440, sun: 0xffdcb0 }),
    motherlode: light({ fog: 0x2a1836, bg: 0x160c1e, sky: 0xf0d8ff, ground: 0x5a406c, sun: 0xffdcf0, hemi: 1.35 }),
  },
  blackdelve: {
    all: light({ fog: 0x241614, bg: 0x120a0a, sky: 0xf0d2c4, ground: 0x5a3a34, sun: 0xffdcc0, near: 24, far: 84 }),
    slag: light({ fog: 0x341409, bg: 0x1a0905, sky: 0xffd0b0, ground: 0x74321c, sun: 0xffc494, near: 24, far: 84 }),
    forge: light({ fog: 0x381a0a, bg: 0x1c0c05, sky: 0xffd8b4, ground: 0x7a3e20, sun: 0xffd09c, near: 24, far: 84 }),
    throne: light({ fog: 0x32120e, bg: 0x190807, sky: 0xffd2c0, ground: 0x70302a, sun: 0xffc8a4, near: 28, far: 92 }),
  },
};
const HUES = [0x3ad8b0, 0x6a9aff, 0xb06aff];
const GEM_LIGHT = [0x5cc8f4, 0xa070ff, 0x5ce8b0];

/**
 * Dresses `def` once its ground is known (see src/world/casindoraDens.js for what it is handed): everything that stands in it,
 * its lamps, its air, then the land they shine on. `taken` lists what holds a place already and is added to.
 */
export function dressCavern({ world, def, group, lights, P, H, near, sample, taken, extra, time }) {
  const { w: W, d: D, ox: OX, oz: OZ } = def;
  const yard = propYard(world, group, { ox: OX, oz: OZ, name: def.kind });
  const halos = [];
  const fires = [];
  const motes = [];
  const C = casindoraModels();
  const TM = casindoraTownModels();
  const M = world.models;
  const once = new Map();
  /** A model by name, made the first time it is asked for. */
  const model = (key, make) => {
    if (!once.has(key)) once.set(key, make());
    return once.get(key);
  };

  const floorAt = (lx, lz) => sample(OX + lx, OZ + lz);
  /** Is this local cell (and a ring round it) open floor, not a channel? */
  const clear = (lx, lz, r = 1) => {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      const x = Math.floor(lx + dx);
      const z = Math.floor(lz + dz);
      if (x < 0 || z < 0 || x >= W || z >= D) return false;
      const i = z * W + x;
      if (!P.open[i] || P.wet[i] === 3) return false;
    }
    return true;
  };
  const free = (lx, lz, r) => clear(lx, lz, Math.ceil(r)) && taken.every((t) => Math.hypot(t.x - lx, t.z - lz) > t.r + r);
  /** Stands a model at (lx, lz) if there is room for it; `r` the room it takes, `collide` what a hunter walks into. */
  const prop = (parts, lx, lz, rot, scale, r, collide = r * 0.8) => {
    if (!free(lx, lz, r)) return false;
    if (parts) yard.put(parts, lx, floorAt(lx, lz), lz, rot, scale);
    if (collide > 0) world.circle(OX + lx, OZ + lz, collide);
    taken.push({ x: lx, z: lz, r });
    return true;
  };
  const lamp = (lx, lz, y, color) => lights.push({ x: OX + lx, y: floorAt(lx, lz) + y, z: OZ + lz, color });
  const halo = (lx, lz, y, r, color, k = 0.2, flicker = 0) => halos.push({ x: OX + lx, y: floorAt(lx, lz) + y, z: OZ + lz, r, color, k, flicker });
  const torches = { warm: model('torch', () => buildTorch(5, [0xff8a2a, 0xffd060])), blue: model('blue', () => buildTorch(7, [0x2fb8e8, 0xbff4ff])), green: model('green', () => buildTorch(9, [0x5ad84a, 0xd8ffb0])) };
  /** A torch with its light; `y` how high that hangs. */
  const torch = (parts, lx, lz, rot, scale, r, y, color) => {
    if (!prop(parts, lx, lz, rot, scale, r, 0.2)) return;
    lamp(lx, lz, y, color);
    halo(lx, lz, 1.5 * scale, 1.9, color, 0.3, 0.35);
  };

  function glowcap(lx, lz, s, k) {
    const n = Math.floor(hash3(Math.floor(lx * 4), k, Math.floor(lz * 4), 12) * 3) + 1;
    if (!prop(model(`cap${n},${k % 3}`, () => buildGlowcap(n, k % 3)), lx, lz, hash3(k, Math.floor(lx), Math.floor(lz), 13) * 6.28, s, 0.6 * s, 0.3 * s)) return;
    if (s > 1.2) halo(lx, lz, s * 0.9, s * 1.5, HUES[k % 3], 0.13);
  }
  function crystals(lx, lz, s, k) {
    const n = Math.floor(hash3(Math.floor(lx * 4), k, Math.floor(lz * 4), 14) * 3) + 1;
    if (!prop(model(`gem${n},${k % 3}`, () => buildCrystalCluster(n, k % 3)), lx, lz, hash3(k, Math.floor(lx), Math.floor(lz), 15) * 6.28, s, 0.7 * s, 0.5 * s)) return;
    halo(lx, lz, s * 1.1, s * 1.7, GEM_LIGHT[k % 3], 0.12);
  }
  const ROCKS = { pale: [0x3e3e4a, 0x9a98a4], dark: [0x1e1819, 0x5e4c4a], warm: [0x4a3c32, 0xa28a70], earth: [0x44362a, 0x9a8260] };
  function dripstone(lx, lz, s, tone = 'pale') {
    const n = Math.floor(hash3(Math.floor(lx * 4), 1, Math.floor(lz * 4), 16) * 4) + 1;
    prop(model(`drip${n}${tone}`, () => buildStalagmite(n + 20, ...ROCKS[tone])), lx, lz, hash3(Math.floor(lx), 2, Math.floor(lz), 17) * 6.28, s * 1.3, 0.5 * s, 0.45 * s);
  }
  /** A spot near a room's wall: angle a, out from the middle until just short of the wall. */
  const nearWall = (room, a, inset = 2.5) => {
    let best = null;
    for (let r = 2; r < room.r + 4; r += 0.5) {
      const lx = room.x + Math.cos(a) * r;
      const lz = room.z + Math.sin(a) * r;
      if (!clear(lx, lz, 0)) break;
      best = { lx, lz, r };
    }
    if (!best) return null;
    const r = Math.max(1, best.r - inset);
    return { lx: room.x + Math.cos(a) * r, lz: room.z + Math.sin(a) * r };
  };
  const air = (room, o) => motes.push({ x: OX + room.x, y: floorAt(room.x, room.z + room.r * 0.8) + 0.3, z: OZ + room.z, r: room.r * 0.9, rise: 3.4, n: 50, size: 0.08, speed: 0.07, sway: 1.2, ...o });

  // Keep the way out clear.
  taken.push({ x: def.gate.x, z: def.gate.z, r: 4 }, { x: def.spawn.x, z: def.spawn.z, r: 2 });
  /** What a den that dresses itself is handed (`extra`). */
  const kit = { world, group, OX, OZ, C, M, yard, model, taken, prop, light: lamp, halo, halos, fires, air, torch, torches, nearWall, free, clear, sample };

  def.rooms.forEach((room, k) => {
    const seed = k * 17 + def.w;
    const ring = (n, inset, fn, a0 = 0) => {
      for (let q = 0; q < n; q++) {
        const a = a0 + (q / n) * Math.PI * 2 + hash3(q, k, 1, seed) * 0.3;
        const at = nearWall(room, a, inset);
        if (at) fn(at.lx, at.lz, a, q);
      }
    };
    const scatter = (n, fn) => {
      for (let q = 0; q < n; q++) {
        const a = hash3(q, k, 2, seed) * Math.PI * 2;
        const r = Math.sqrt(hash3(q, k, 3, seed)) * room.r * 0.85;
        fn(room.x + Math.cos(a) * r, room.z + Math.sin(a) * r, a, q);
      }
    };
    const torchRing = (n, parts, color, inset = 1.6) => ring(n, inset, (lx, lz, a) => torch(parts, lx, lz, a, 1.1, 0.5, 2.2, color), 0.4);
    if (def.theme === 'cave') {
      switch (room.dressed) {
        case 'dwarf':
          ring(8, 2.2, (lx, lz, a, q) => {
            if (q % 2) prop(C.pillar, lx, lz, 0, 0.62, 1.2, 0.9);
            else if (prop(C.brazier, lx, lz, 0, 1, 0.6, 0.4)) {
              lamp(lx, lz, 4, 0xffa040);
              halo(lx, lz, 2.4, 2.6, 0xffa040, 0.3, 0.35);
            }
          });
          if (room.id === 'gatehall') {
            prop(C.runeStones[0], room.x - 6, room.z - 4, 0, 1, 0.9);
            prop(C.runeStones[1], room.x + 6, room.z - 4, 0, 1, 0.9);
            prop(C.dwarfKing, room.x, room.z - 8, 0, 0.5, 1.6);
          }
          if (room.id === 'delvings') {
            scatter(6, (lx, lz, a, q) => prop([C.carts[2], C.blocks, C.orePiles[0], C.timber, C.scaffold, C.mineEntrance][q], lx, lz, a, 1, 1.4));
            ring(5, 1.2, (lx, lz) => dripstone(lx, lz, 0.9));
          }
          air(room, { color: 0xffc890, n: 34, size: 0.05 });
          break;
        case 'fungus':
          scatter(26, (lx, lz, a, q) => glowcap(lx, lz, 0.8 + hash3(q, k, 4, seed) * 1.8, q));
          ring(10, 1.2, (lx, lz, a, q) => glowcap(lx, lz, 1.6 + (q % 3) * 0.6, q + 1));
          for (let q = 0; q < 4; q++) {
            const a = (q / 4) * Math.PI * 2;
            lamp(room.x + Math.cos(a) * room.r * 0.5, room.z + Math.sin(a) * room.r * 0.5, 2, q % 2 ? 0x3ad8b0 : 0x6a9aff);
          }
          air(room, { color: 0x6cf0d0, n: 90, rise: 4.5 });
          air(room, { color: 0x86b4ff, n: 60, rise: 3 });
          break;
        case 'crystal':
          ring(14, 1.4, (lx, lz, a, q) => crystals(lx, lz, 1.2 + (q % 3) * 0.5, q));
          scatter(8, (lx, lz, a, q) => crystals(lx, lz, 0.9 + (q % 2) * 0.6, q + 5));
          if (M.crystals) scatter(5, (lx, lz, a, q) => prop(M.crystals[q % 3], lx, lz, a, 1.6 + (q % 2) * 0.6, 0.9));
          for (let q = 0; q < 5; q++) {
            const a = (q / 5) * Math.PI * 2;
            lamp(room.x + Math.cos(a) * room.r * 0.55, room.z + Math.sin(a) * room.r * 0.55, 2.4, q % 2 ? 0x7fe8ff : 0xb08aff);
          }
          lamp(room.x, room.z, 3, 0x9ab8ff);
          air(room, { color: 0xc8dcff, n: 70, rise: 5, size: 0.06, speed: 0.04 });
          break;
        case 'lake':
          ring(16, 1.2, (lx, lz, a, q) => dripstone(lx, lz, 0.8 + (q % 3) * 0.5));
          ring(8, 0.5, (lx, lz, a, q) => crystals(lx, lz, 1, q));
          lamp(room.x, room.z, 2, 0x4ac8ff);
          torchRing(4, torches.blue, 0x4ac8ff, 4);
          break;
        case 'magma':
          ring(14, 1.2, (lx, lz, a, q) => dripstone(lx, lz, 1 + (q % 3) * 0.5, 'dark'));
          if (C.oreVeins?.obsidian) ring(6, 2.4, (lx, lz, a) => prop(C.oreVeins.obsidian, lx, lz, a, 1.2, 1));
          for (let q = 0; q < 6; q++) {
            const a = (q / 6) * Math.PI * 2;
            lamp(room.x + Math.cos(a) * (room.lava || 6), room.z + Math.sin(a) * (room.lava || 6), 1.5, 0xff6a1a);
          }
          air(room, { color: 0xff7a24, n: 80, rise: 6, speed: 0.16, size: 0.07, r: (room.lava || 6) + 2 });
          break;
        case 'bones':
          prop(TM.boneArch, room.x, room.z, 0.4, 1, 3, 0);
          if (M.orcBones) scatter(8, (lx, lz, a, q) => prop(M.orcBones[q % 2], lx, lz, a, 1.3, 1));
          torchRing(4, torches.green, 0x5ad84a);
          air(room, { color: 0x8ce070, n: 40, rise: 2.2, size: 0.07 });
          break;
        default:
          extra?.room?.(room, { ...kit, ring, scatter, torchRing, k });
          break;
      }
      // Every cavern: stalagmites at the foot of its walls (not where the walls are cut stone).
      const tone = { magma: 'dark', bones: 'earth' }[room.dressed] ?? 'pale';
      if (!extra?.hewn) ring(10, 0.6, (lx, lz, a, q) => dripstone(lx, lz, 0.7 + (q % 4) * 0.3, tone), 0.2);
    } else if (def.theme === 'sewer') {
      sewerRoom(room, kit);
      // Leave the fighting floor free of randomized props, including the two entrances.
      const nest = room.id === 'sump';
      if (nest) taken.push({ x: room.x, z: room.z, r: room.r - 2.5 });
      torchRing(room.r > 12 ? 8 : 4, nest ? torches.green : room.pool ? torches.blue : torches.warm, nest ? 0xc7ff52 : room.pool ? 0x67dbff : 0xffb060, 1.2);
      // Drain pipes out of the walls, slime pooled under them, crates and barrels in the dry corners.
      ring(room.r > 12 ? 8 : 4, 0.4, (lx, lz, a, q) => {
        if (prop(model(`drain${q % 3}`, () => buildDrain((q % 3) + 1)), lx, lz, Math.atan2(-Math.cos(a), -Math.sin(a)), 1, 0.8, 0)) halo(lx, lz, 0.5, 1.5, 0x7ad83a, 0.1);
      }, 0.9);
      if (!nest && M.barrel && M.crate) scatter(room.id === 'eastvault' ? 12 : room.r > 12 ? 8 : 3, (lx, lz, a, q) => prop([M.barrel[0], M.crate[0], M.barrel[1], M.crate[1]][q % 4], lx, lz, a, 1, 0.7));
      if (room.pool) {
        // Square piers round the cistern's pool, holding up the city.
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const t of [0.45, 0.85]) {
          const lx = room.x + sx * room.r * t;
          const lz = room.z + sz * room.r * t;
          if (!clear(lx, lz, 1)) continue;
          const n = (sx > 0 ? 1 : 0) + (sz > 0 ? 2 : 0);
          yard.put(model(`pier${n % 3}`, () => buildCisternPier((n % 3) + 1)), lx, floorAt(lx, lz), lz, (n * Math.PI) / 2);
          world.circle(OX + lx, OZ + lz, 1.1);
          taken.push({ x: lx, z: lz, r: 1.4 });
        }
        lamp(room.x, room.z, 2, 0x6ad8b0);
        group.add(mistSheet({ x: OX + room.x - room.r, y: room.h + 0.25, z: OZ + room.z - room.r, w: room.r * 2, d: room.r * 2 }, { from: 0x2c3a24, to: 0x8ca478, k: 0.2 }, time, `${def.kind}-mist`));
      }
    } else if (def.theme === 'mine') {
      torchRing(room.r > 12 ? 6 : 4, torches.warm, 0xffb060, 1.4);
      if (room.dressed === 'shaft') {
        prop(C.crane, room.x + room.r * 0.5, room.z - 1, 0.4, 1, 1.4);
        scatter(5, (lx, lz, a, q) => prop([C.carts[0], C.timber, C.blocks, C.orePiles[3], C.carts[2]][q], lx, lz, a, 1, 1.2));
      } else {
        ring(4, 0.8, (lx, lz, a) => prop(C.scaffold, lx, lz, a + Math.PI / 2, 0.8, 1.6, 0), 1.2);
        scatter(3, (lx, lz, a, q) => prop([C.carts[q % 4], C.orePiles[q % 4], C.timber][q], lx, lz, a, 1, 1.2));
      }
      if (room.id === 'motherlode') {
        ring(10, 0.6, (lx, lz, a, q) => crystals(lx, lz, 1.1 + (q % 3) * 0.4, q));
        lamp(room.x, room.z, 3, 0xd84aff);
        air(room, { color: 0xf0b8ff, n: 60, rise: 4 });
      }
      air(room, { color: 0xc8a880, n: 26, size: 0.045, speed: 0.04 });
    }
  });
  // Along the tunnels: timber sets in the mine, lanterns in the sewers, crystals and stalagmites in the Deeps.
  for (const [a, b, hw] of def.tunnels) {
    const A = def.rooms.find((r) => r.id === a);
    const B = def.rooms.find((r) => r.id === b);
    const dx = B.x - A.x;
    const dz = B.z - A.z;
    const L = Math.hypot(dx, dz);
    const ux = dx / L;
    const uz = dz / L;
    const rot = Math.atan2(ux, uz);
    for (let s = A.r + 4; s < L - B.r - 3; s += def.theme === 'mine' ? 9 : def.theme === 'sewer' ? 7 : 14) {
      const cx = A.x + ux * s;
      const cz = A.z + uz * s;
      if (def.theme === 'mine') {
        // A timber set: two props and a cap across the tunnel, and rails down the middle from one to the next.
        const y = floorAt(cx, cz);
        const n = (Math.floor(s) % 3) + 1;
        for (const side of [-1, 1]) {
          const px = cx - uz * side * (hw - 0.6);
          const pz = cz + ux * side * (hw - 0.6);
          if (!clear(px, pz, 0)) continue;
          yard.put(model(`post${(n + side + 3) % 3}`, () => buildPitPost(((n + side + 3) % 3) + 1)), px, y, pz, Math.atan2(ux * side, uz * side));
          world.circle(OX + px, OZ + pz, 0.3);
        }
        yard.put(model(`cap${n},${hw}`, () => buildPitCap(n, hw * 2)), cx, y, cz, rot);
        const [y0, y1] = [-4.5, 4.5].map((q) => floorAt(cx + ux * q, cz + uz * q));
        yard.put(model('rails', () => mineRails(9)), cx, (y0 + y1) / 2 + 0.02, cz, rot, 1, -Math.atan2(y1 - y0, 9));
        if (Math.floor(s) % 27 < 9) {
          lamp(cx, cz, 3, 0xffb060);
          halo(cx, cz, 2.95, 1.7, 0xffb060, 0.3, 0.2);
          yard.put(model('lamp', () => buildPitLamp(1)), cx, y, cz, rot);
        }
      } else if (def.theme === 'sewer') sewerBay({ a, b, cx, cz, ux, uz, hw, rot, y: A.h }, kit);
      else if (extra?.tunnel) extra.tunnel({ cx, cz, ux, uz, hw, s, rot }, kit);
      else {
        const side = Math.floor(s) % 2 ? 1 : -1;
        const px = cx - uz * side * (hw - 0.8);
        const pz = cz + ux * side * (hw - 0.8);
        if (Math.floor(s) % 3) dripstone(px, pz, 0.7);
        else {
          crystals(px, pz, 0.8, Math.floor(s));
          lamp(px, pz, 1.6, 0x7fe8ff);
        }
      }
    }
  }
  // The way in: torches either side of the gate.
  for (const s of [-1, 1]) torch(torches.warm, def.gate.x + s * 5, def.gate.z - 3, 0, 1.2, 0.4, 2.4, 0xffb060);
  extra?.furnish?.(kit);

  /** The light in the cavern a hunter stands in, come to slowly from that of the last. */
  const moods = MOODS[def.kind];
  const mood = { from: moods.all, to: moods.all, now: moods.all, t: 1 };
  const kindOf = (room) => moods[room?.dressed] ?? moods[room?.id] ?? moods.all;
  function moodAt(dt, at) {
    const [x, z] = [Math.floor(at.x - OX), Math.floor(at.z - OZ)];
    const k = x >= 0 && z >= 0 && x < W && z < D ? P.room[z * W + x] : 0;
    const to = kindOf(k ? def.rooms[k - 1] : null);
    if (to !== mood.to) Object.assign(mood, { from: mood.now, to, t: 0 });
    mood.t = Math.min(1, mood.t + dt / 1.6);
    return (mood.now = moodBlend(mood.from, to, mood.t));
  }

  return {
    /** The land last, when all its lamps are known; then what stands in it. */
    finish() {
      const { shine = {} } = CAVERNS[def.kind];
      const lampAt = lampField(lights.map((l) => ({ x: l.x - OX, z: l.z - OZ, r: shine.r ?? 11, k: shine.k ?? 0.8, color: l.color })), W, D);
      group.add(...buildCavernLand({ def, P, H, near, lampAt, time }));
      yard.flush();
      if (halos.length) group.add(haloField(halos, time, `${def.kind}-halos`));
      if (fires.length) group.add(fireField(fires, time, `${def.kind}-fires`));
      if (motes.length) group.add(moteField(motes, time, `${def.kind}-air`));
    },
    kit,
    update(dt, at, game) {
      time.value = worldSeconds() % 4096;
      if (game?.sky) game.sky.denMood = at ? moodAt(dt, at) : moods.all;
      if (game) yard.thin(game);
    },
  };
}
