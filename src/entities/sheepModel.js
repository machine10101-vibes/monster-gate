/**
 * The sheep of the open world (src/data/sheep.js), one look per breed (SHEEP[breed].look): a barrel of curled fleece on
 * thin legs, a bare face with ears, horns on the hill breeds, sparks, moonlight or stars in the wool of the high ones.
 * Shorn, the same sheep stands slim and a little embarrassed in its short coat until World 1 says the fleece is back.
 *
 * Built once per breed and shared by every sheep of it. Parts are { kind, geo } lists like every world prop's, so the
 * caller draws them with the world's own materials (gatherSite.js partsToGroup).
 */
import { VoxelModel, hash3, mix, shade } from '../engine/voxel.js';
import { SHEEP } from '../data/weaving.js';

const S = 0.058;
const J = (c, x, y, z, seed, amt) => shade(c, 1 + (hash3(x, y, z, seed) - 0.5) * 2 * amt);

const partsOf = (M, ox, oy, oz) => {
  const g = M.build(S, ox, oy, oz);
  const out = [];
  if (g.solid) out.push({ kind: 'solid', geo: g.solid });
  if (g.glow) out.push({ kind: 'glow', geo: g.glow });
  return out;
};

/** The fleece: rows of round curls over a barrel, light on top of each curl and dark between them. */
function fleece(M, look, breed, seed) {
  const [cx, cy, cz, rx, ry, rz] = [10, 11, 13, 8, 6.6, 11];
  for (let z = 0; z < 27; z++)
    for (let y = 3; y < 19; y++)
      for (let x = 0; x < 20; x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        const dz = (z + 0.5 - cz) / rz;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const curl = Math.cos((x + (y >> 1)) * 1.6) * Math.cos(z * 1.5 + y * 0.6) * 0.075;
        if (d > 0.97 + curl) continue;
        // The highland coat hangs in long locks.
        if (breed === 'highland' && y < 6 && (x + z) % 3 === 0) continue;
        const top = Math.max(0, dy);
        const col = curl < -0.03 ? look.woolLo : mix(look.woolLo, look.wool, 0.55 + top * 0.45);
        M.set(x, y, z, J(col, x, y, z, seed, 0.045));
      }
  if (breed === 'highland') for (let z = 5; z < 22; z++) for (const x of [3, 4, 15, 16]) for (let y = 3; y < 6; y++) if ((x + z) % 3) M.set(x, y, z, J(look.woolLo, x, y, z, seed, 0.06));
  // What the high breeds carry in their wool.
  const glows = { frostfleece: [0xffffff, 26], stormfleece: [0xffe97a, 22], moonfleece: [0xf6f0ff, 24], starfleece: [0xffe9a0, 40] }[breed];
  if (!glows) return;
  for (let i = 0; i < glows[1]; i++) {
    const a = hash3(i, 1, 2, seed) * Math.PI * 2;
    const h = hash3(i, 5, 3, seed) * 1.5 - 0.35;
    const x = Math.round(cx + Math.cos(a) * Math.cos(h) * (rx - 0.4) - 0.5);
    const y = Math.round(cy + Math.sin(h) * (ry - 0.2) - 0.5);
    const z = Math.round(cz + Math.sin(a) * Math.cos(h) * (rz - 0.4) - 0.5);
    if (!M.get(x, y, z)) continue;
    M.set(x, y, z, glows[0], breed !== 'frostfleece');
    if (breed === 'stormfleece' && M.get(x, y - 1, z)) M.set(x, y - 1, z, 0xffd23f, true);
  }
}

/** The shorn sheep: a slim body in a short pale coat, with the lines the shears left. */
function shorn(M, look, seed) {
  const skin = mix(look.wool, 0xe8c8b4, 0.45);
  for (let z = 4; z < 23; z++)
    for (let y = 5; y < 15; y++)
      for (let x = 4; x < 16; x++) {
        const dx = (x + 0.5 - 10) / 5.2;
        const dy = (y + 0.5 - 10) / 4.6;
        const dz = (z + 0.5 - 13.5) / 9.4;
        if (dx * dx + dy * dy + dz * dz * dz * dz > 1) continue;
        M.set(x, y, z, J(shade(skin, z % 3 === 0 ? 0.9 : 1), x, y, z, seed, 0.03));
      }
}

function legs(M, look, seed) {
  for (const [x, z] of [[5, 6], [12, 6], [5, 18], [12, 18]]) {
    M.box(x, 1, z, x + 3, 8, z + 3, (a, b, c) => J(look.leg, a, b, c, seed, 0.06));
    M.box(x, 0, z, x + 3, 1, z + 4, shade(look.leg, 0.55));
  }
}

function headOf(look, breed, seed) {
  const M = new VoxelModel(20, 18, 16);
  const face = (x, y, z) => J(look.face, x, y, z, seed, 0.05);
  // The neck, down inside the fleece, so a lowered head leaves no gap; the skull, then the long muzzle.
  M.box(7, 3, 0, 13, 10, 4, face);
  M.box(6, 2, 0, 14, 11, 2, (x, y, z) => J(look.woolLo, x, y, z, seed, 0.05));
  M.box(7, 5, 3, 13, 12, 9, face);
  M.box(8, 4, 9, 12, 9, 13, face);
  M.box(8, 4, 12, 12, 6, 14, (x, y, z) => J(mix(look.face, 0xd8a898, 0.45), x, y, z, seed, 0.03));
  M.set(8, 6, 13, 0x18120f);
  M.set(11, 6, 13, 0x18120f);
  // Eyes wide on the sides of the head, with a pale lid.
  for (const x of [6, 13]) {
    M.set(x, 9, 7, 0xf4e6b0);
    M.set(x, 9, 6, 0x120e0c);
    M.set(x, 10, 6, shade(look.face, 1.25));
    M.set(x, 10, 7, shade(look.face, 1.25));
  }
  // Ears out to the sides, drooping at the tip.
  for (const [a, b, t] of [[3, 7, 3], [13, 17, 16]]) {
    M.box(a, 9, 5, b, 11, 7, (x, y, z) => J(shade(look.face, 1.1), x, y, z, seed, 0.05));
    M.set(t, 8, 5, face(t, 8, 5));
    M.set(t, 8, 6, face(t, 8, 6));
  }
  // The topknot: wool the shears leave alone.
  for (let z = 2; z < 9; z++)
    for (let y = 11; y < 15; y++)
      for (let x = 6; x < 14; x++) {
        const d = ((x + 0.5 - 10) / 4) ** 2 + ((y - 11) / 3.4) ** 2 + ((z + 0.5 - 5) / 3.6) ** 2;
        if (d < 1.02) M.set(x, y, z, J(d > 0.7 ? look.wool : look.woolLo, x, y, z, seed, 0.05));
      }
  if (look.horn) {
    const lit = breed === 'stormfleece' || breed === 'moonfleece' || breed === 'starfleece';
    // A curl on each side: back, down and round to the front.
    const curl = [[0, 12, 5], [1, 13, 4], [2, 13, 3], [3, 12, 2], [3, 11, 1], [3, 10, 1], [3, 9, 2], [3, 8, 3], [3, 8, 4]];
    for (const [k, y, z] of curl) for (const s of [-1, 1]) {
      const x = s < 0 ? 5 - k : 14 + k;
      const i = curl.findIndex((c) => c[0] === k && c[1] === y && c[2] === z);
      const col = shade(look.horn, i % 2 ? 0.86 : 1.04);
      M.set(x, y, z, col, lit && i > 6);
      M.set(x, y, z + 1, col, lit && i > 6);
    }
  }
  return M;
}

const cache = new Map();

/**
 * The shared parts of a breed: { size, full, shorn, head, headAt, tail, tailAt }. The neck pivots at `headAt` and the
 * tail at `tailAt`, in metres from the ground under the sheep's middle; it faces along +z.
 */
export function sheepParts(breed) {
  if (cache.has(breed)) return cache.get(breed);
  const def = SHEEP[breed] || SHEEP.meadow;
  const look = def.look;
  const seed = 11 + Object.keys(SHEEP).indexOf(def.id) * 7;
  const F = new VoxelModel(20, 20, 28);
  legs(F, look, seed);
  fleece(F, look, def.id, seed);
  const D = new VoxelModel(20, 20, 28);
  legs(D, look, seed);
  shorn(D, look, seed);
  const T = new VoxelModel(6, 8, 6);
  T.box(1, 1, 1, 5, 7, 4, (x, y, z) => J(y < 3 ? look.woolLo : look.wool, x, y, z, seed, 0.06));
  const out = {
    size: S,
    full: partsOf(F, 10, 0, 13.5),
    shorn: partsOf(D, 10, 0, 13.5),
    head: partsOf(headOf(look, def.id, seed), 10, 8, 3),
    headAt: [0, 14 * S, 9.5 * S],
    tail: partsOf(T, 3, 7, 3),
    tailAt: [0, 13 * S, -10 * S],
  };
  cache.set(breed, out);
  return out;
}

const TAU = Math.PI * 2;
const ease = (u) => u * u * (3 - 2 * u);

/**
 * How a sheep stands at a moment of the world clock: the neck's pitch and turn, the jaw's chew and the tail's wag. Read
 * from the clock and the sheep's own seed alone, so every screen sees it graze, look up and chew at the same moment.
 */
export function sheepPose(seed, T) {
  const period = 9 + (seed % 5);
  const t = ((T + (seed % 97)) % period) / period;
  // Head down in the grass for most of it, up to look round for the rest.
  const down = t < 0.1 ? ease(t / 0.1) : t < 0.62 ? 1 : t < 0.72 ? 1 - ease((t - 0.62) / 0.1) : 0;
  const look = t > 0.74 && t < 0.98 ? Math.sin(((t - 0.74) / 0.24) * TAU) : 0;
  return {
    pitch: down * 1.05 + Math.sin(T * 7 + seed) * 0.035 * (down > 0.9 ? 1 : 0.4),
    turn: look * 0.55 + Math.sin(T * 0.6 + seed) * 0.08 * (1 - down),
    tail: Math.max(0, Math.sin(T * 0.45 + seed)) ** 6 * Math.sin(T * 16) * 0.5,
    sway: Math.sin(T * 0.23 + seed * 1.7) * 0.12,
  };
}
