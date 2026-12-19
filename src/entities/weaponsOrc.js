/**
 * The orc warband's two rare drops, sculpted to match what the orcs themselves carry (src/entities/orc.js).
 *
 * - The Orc Warrior's great axe: a long wooden haft with a leather grip, a brass-ringed iron socket, one bearded
 *   crescent bit, notched along its edge, and a drooping beak behind it.
 * - The Orc Warlock's staff: gnarled black wood capped with a ram's skull, fel fire in its eyes and between its
 *   horns, bone charms hanging on cords under the head.
 *
 * Conventions match the other held weapons: grip at the origin, the weapon along +z. The axe head lies flat in the
 * x-z plane like a sword blade, so the catalog shows its face; held, it is stood on edge (EDGE_HOLD). The staff
 * follows the shared shaft layout (staffKit SHAFT), and its skull looks out along +y.
 */
import { hash3, jitter } from '../engine/voxel.js';
import { SHAFT } from './staffKit.js';

const J = (c, x, y, z, s = 0, a = 0.04) => jitter(c, a, hash3(x, y, z, s));

export const ORC_AXE = {
  wood: 0x6b4226, woodHi: 0x85552f, leather: 0x4a2e1c, leatherHi: 0x8a5a34,
  iron: 0x55626f, ironLo: 0x3b4652, ironHi: 0x8b99a8, edge: 0xc9d4de, brass: 0xc9973a,
};
export const FEL_STAFF = {
  wood: 0x2a2226, woodHi: 0x3d3237, leather: 0x4a2e1c, leatherHi: 0x8a5a34, brass: 0xc9973a, iron: 0x55626f,
  bone: 0xe6dcc4, boneLo: 0xb9ab8c, horn: 0x8a7a5c, hornHi: 0xd8c8a0, socket: 0x1a0f14,
  fel: 0x5ee82c, felHi: 0xc8ff9a, felLo: 0x2f9a1a,
};

/** Where the axe head sits on the haft, in voxels from the grip. */
const HEAD0 = 96;
const HEAD1 = 134;

/** A round stretch of haft along z. */
function rod(c, z0, z1, r, paint) {
  const n = Math.ceil(r);
  for (let z = z0; z < z1; z++)
    for (let y = -n; y <= n; y++)
      for (let x = -n; x <= n; x++) {
        if (Math.hypot(x + 0.5, y + 0.5) > r) continue;
        c.set(x, y, z, paint(x, y, z));
      }
}

export function orcGreataxeVoxels(K) {
  const P = ORC_AXE;
  const c = K.ctx();
  // An iron butt spike.
  for (let z = -20; z < -10; z++) {
    const r = 0.5 + ((z + 20) / 10) * 2;
    rod(c, z, z + 1, r, (x, y) => J(z < -16 ? P.ironHi : P.iron, x, y, z, 901));
  }
  // The grip, bound in leather where both fists close, and the haft above it.
  rod(c, -10, 40, 2.7, (x, y, z) => (((z + (x >> 1)) % 5 + 5) % 5 === 0 ? P.leatherHi : J(P.leather, x, y, z, 902, 0.05)));
  rod(c, 40, HEAD1 + 2, 2.3, (x, y, z) => J(hash3(x, y >> 1, z >> 3, 903) > 0.5 ? P.wood : P.woodHi, x, y, z, 904, 0.05));
  rod(c, 58, 66, 2.8, (x, y, z) => J(P.leather, x, y, z, 905, 0.05));
  // The socket: iron, ringed in brass at both ends.
  for (let z = HEAD0 + 6; z < HEAD1 - 6; z++) {
    const ring = z < HEAD0 + 8 || z >= HEAD1 - 8;
    rod(c, z, z + 1, 4.4, (x, y) => (ring ? P.brass : J(P.iron, x, y, z, 906, 0.05)));
  }
  // A spike on top.
  for (let s = 0; s < 12; s++) rod(c, HEAD1 + s, HEAD1 + s + 1, 2.4 * (1 - s / 12) + 0.4, (x, y, z) => (s > 8 ? P.edge : J(P.ironHi, x, y, z, 907)));
  // The bit, sculpted along +y: it grows taller toward a convex, notched edge, with a beard hanging toward the grip.
  for (let z = HEAD0 - 14; z <= HEAD1; z++) {
    for (let a = 4; a <= 40; a++) {
      const t = (a - 4) / 34;
      const top = HEAD1 - 6 + t * 6;
      const bottom = HEAD0 + 8 - t ** 1.5 * 22;
      if (z > top || z < bottom) continue;
      const mid = (HEAD0 + HEAD1) / 2 - 6;
      const reach = 38 - ((z - mid) / 30) ** 2 * 9;
      if (a > reach) continue;
      const d = reach - a;
      if (d < 2 && hash3(z >> 1, 3, 0, 908) < 0.2) continue;
      const thick = d < 3 ? 0 : a < 14 ? 2 : 1;
      for (let x = -thick; x <= thick; x++) {
        const col = d < 2.2 ? P.edge : Math.abs(d - 7) < 0.8 ? P.ironLo : z > top - 1.5 || z < bottom + 1.5 ? P.ironLo : J(hash3(a >> 2, z >> 2, 0, 909) > 0.6 ? P.ironHi : P.iron, x, a, z, 910, 0.05);
        c.set(x, a, z, col);
      }
    }
  }
  // The beak behind the haft, drooping to a point.
  for (let a = 4; a <= 24; a++) {
    const t = (a - 4) / 20;
    const half = 7 * (1 - t) ** 0.9 + 0.6;
    const cz = (HEAD0 + HEAD1) / 2 - t * 7;
    for (let z = Math.ceil(cz - half); z <= cz + half; z++)
      for (let x = -1; x <= 0; x++) c.set(x, -a, z, a > 20 ? P.edge : Math.abs(z - cz) > half - 1.2 ? P.ironLo : J(P.iron, x, a, z, 911, 0.05));
  }
  // Sculpted with the bit along y; lay the head flat (bit along x) by swapping the two axes.
  const flat = K.ctx();
  c.each((x, y, z, col, glow) => flat.set(y, x, z, col, glow));
  return flat.done();
}

/** A solid ellipsoid. paint(x, y, z, dx, dy, dz) colours it, with d the offset in radii. */
function blob(c, cx, cy, cz, rx, ry, rz, paint) {
  for (let z = Math.floor(cz - rz); z <= cz + rz; z++)
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, dz = (z + 0.5 - cz) / rz;
        if (dx * dx + dy * dy + dz * dz > 1) continue;
        const col = paint(x, y, z, dx, dy, dz);
        if (col !== null) c.set(x, y, z, col);
      }
}

export function felStaffVoxels(K) {
  const P = FEL_STAFF;
  const c = K.ctx();
  const sway = (z) => [Math.sin(z * 0.11) * 0.9, Math.cos(z * 0.085) * 0.8];
  // An iron foot, then gnarled black wood, leather where the two fists close.
  for (let z = SHAFT.foot; z < SHAFT.head; z++) {
    const [sx, sy] = z > SHAFT.grip1 ? sway(z) : [0, 0];
    const grip = z >= SHAFT.grip0 && z <= SHAFT.grip1;
    const r = z < SHAFT.foot + 5 ? 2.2 : grip ? 2.5 : 2.1;
    for (let y = -3; y <= 3; y++)
      for (let x = -3; x <= 3; x++) {
        if (Math.hypot(x + 0.5, y + 0.5) > r) continue;
        const col = z < SHAFT.foot + 5 ? J(P.iron, x, y, z, 921)
          : grip ? (((z + (x >> 1)) % 5 + 5) % 5 === 0 ? P.leatherHi : J(P.leather, x, y, z, 922, 0.05))
            : J(hash3(x >> 1, y, z >> 3, 923) > 0.55 ? P.woodHi : P.wood, x, y, z, 924, 0.05);
        c.set(x + sx, y + sy, z, col);
      }
  }
  // Knots in the wood.
  for (const [z, s] of [[44, 1], [62, -1], [76, 1]]) {
    const [sx, sy] = sway(z);
    blob(c, sx + s * 2, sy, z, 2.4, 2.4, 3, (x, y, zz) => J(P.wood, x, y, zz, 925, 0.06));
  }
  // A brass collar under the skull, with bone charms on cords.
  const [hx, hy] = sway(SHAFT.collar);
  for (let z = SHAFT.collar; z < SHAFT.collar + 4; z++)
    for (let y = -4; y <= 3; y++) for (let x = -4; x <= 3; x++) if (Math.hypot(x + 0.5, y + 0.5) <= 3.4) c.set(x + hx, y + hy, z, P.brass);
  for (const [ox, oy, n] of [[-4, -1, 3], [4, 1, 4], [0, -4, 2]]) {
    for (let i = 0; i <= n * 4; i++) c.set(hx + ox * (1 + i * 0.03), hy + oy * (1 + i * 0.03), SHAFT.collar - i, i % 4 === 3 ? (i > n * 4 - 2 ? P.bone : P.boneLo) : P.leather);
    blob(c, hx + ox * 1.4, hy + oy * 1.4, SHAFT.collar - n * 4 - 2, 1.6, 1.6, 2.2, () => P.bone);
  }
  // The ram's skull, looking out along +y: a domed cranium, a long muzzle, dark sockets lit with fel fire.
  const sz = SHAFT.head + 8;
  blob(c, hx, hy, sz, 7, 7.5, 7.5, (x, y, z, dx, dy, dz) => J(dz + dy * 0.4 > 0.3 ? P.bone : P.boneLo, x, y, z, 926, 0.04));
  blob(c, hx, hy + 7, sz - 4, 4.4, 6, 4.6, (x, y, z, dx, dy, dz) => J(dz > 0 ? P.bone : P.boneLo, x, y, z, 927, 0.04));
  for (const e of [-1, 1]) {
    blob(c, hx + e * 3.4, hy + 5.6, sz + 1.5, 2.2, 2.6, 2.4, () => P.socket);
    c.set(hx + e * 3.4, hy + 8, sz + 1.5, P.fel, true);
    c.set(hx + e * 3.4, hy + 8, sz + 2.5, P.felHi, true);
    c.set(hx + e * 1.2, hy + 12.5, sz - 4, P.socket);
  }
  // Two horns curling out and back round each side of the skull.
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const a = -0.5 + t * 4.2;
      const R = 9 - t * 2.5;
      const px = hx + s * (6 + Math.sin(a) * R * 0.75 + t * 3);
      const py = hy - 1 + Math.cos(a) * R * 0.55 - 3 * t;
      const pz = sz + 5 - Math.cos(a) * R * 0.7 + (1 - Math.cos(a)) * 1.5 - 4;
      const r = 3 * (1 - t) + 0.7;
      blob(c, px, py, pz, r, r, r, (x, y, z) => (i % 5 === 0 ? P.horn : J(t > 0.7 ? P.hornHi : P.horn, x, y, z, 928, 0.06)));
    }
  }
  // Fel fire rising from the crown, between the horns.
  for (let s = 0; s < 22; s++) {
    const z = sz + 7 + s;
    const r = 4.2 * Math.max(0, 1 - s / 22) ** 0.7;
    const wob = Math.sin(s * 0.7) * 1.2;
    for (let y = -5; y <= 5; y++)
      for (let x = -5; x <= 5; x++) {
        const d = Math.hypot(x + 0.5 - wob, y + 0.5);
        if (d > r + (hash3(x, y, z, 929) - 0.5) * 1.2) continue;
        c.set(hx + x, hy + y, z, d < r * 0.4 ? P.felHi : s > 14 ? P.felLo : P.fel, true);
      }
  }
  return c.done();
}
