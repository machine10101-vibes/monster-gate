import { VoxelModel, hash3, jitter, mix } from '../engine/voxel.js';
import { calderaSignetVoxels } from './weaponsMagma.js';
import { dawnspireSignetVoxels, kingsBandVoxels } from './throneTrinkets.js';
import { greatRing } from './greatTrinkets.js';
import { GRAND_RING_MODELS } from './grand/wardrobe.js';

/**
 * Rings, shown only as catalog and bag pictures (a ring is never drawn on the hunter's body).
 *
 * The Grandiose Ring (grandiosering): a silver band worked with breaking waves, gripped by a tiny water dragon whose
 * body coils round the band and whose sea-green fins wrap the finger. Its head and fore-claws rise over the top to
 * hold an abyssal pearl with a storm turning inside it: dark cloud bands, nacre sheen and forked lightning.
 *
 * The band lies in the x-y plane (the finger runs along z), the pearl on top.
 */

const RING_SIZE = 0.015;
const J = (c, x, y, z, s = 0, a = 0.04) => jitter(c, a, hash3(x, y, z, s));

const P = {
  silver: 0xd6dde6,
  silverHi: 0xf4f8ff,
  silverLo: 0x8e98a8,
  silverDeep: 0x5c6676,
  scale: 0x14607a,
  scaleHi: 0x2a92a8,
  scaleLo: 0x0c3a4a,
  belly: 0xbfe8e0,
  fin: 0x3ec8a0,
  finHi: 0x9af0d0,
  finEdge: 0xe6fff6,
  coral: 0xff8aa8,
  coralLo: 0xd85a80,
  nacre: 0xe8f4ff,
  nacrePink: 0xf6e4f2,
  stormDeep: 0x0a1440,
  storm: 0x1c2e78,
  stormHi: 0x3c5ab8,
  bolt: 0xe6fcff,
  boltGlow: 0x6ae8ff,
  eye: 0x9af6ff,
};

function canvas() {
  const cells = new Map();
  const key = (x, y, z) => `${x},${y},${z}`;
  return {
    set(x, y, z, col, glow = false) {
      if (col === null || col === undefined) return;
      x = Math.round(x);
      y = Math.round(y);
      z = Math.round(z);
      cells.set(key(x, y, z), [x, y, z, col, glow]);
    },
    has: (x, y, z) => cells.has(key(Math.round(x), Math.round(y), Math.round(z))),
    done(size, pad = 1) {
      let mnx = 1e9, mny = 1e9, mnz = 1e9, mxx = -1e9, mxy = -1e9, mxz = -1e9;
      for (const [x, y, z] of cells.values()) {
        mnx = Math.min(mnx, x); mxx = Math.max(mxx, x);
        mny = Math.min(mny, y); mxy = Math.max(mxy, y);
        mnz = Math.min(mnz, z); mxz = Math.max(mxz, z);
      }
      const M = new VoxelModel(mxx - mnx + 1 + pad * 2, mxy - mny + 1 + pad * 2, mxz - mnz + 1 + pad * 2);
      for (const [x, y, z, col, glow] of cells.values()) M.set(x - mnx + pad, y - mny + pad, z - mnz + pad, col, glow);
      return { M, ox: -mnx + pad, oy: -mny + pad, oz: -mnz + pad, size };
    },
  };
}

/** A tapered tube between two points; fn(t, along, x, y, z) gives the colour. */
function tube(c, a, b, r0, r1, fn, glow = false) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const steps = Math.max(1, Math.ceil(len * 2));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = a[0] + (b[0] - a[0]) * t;
    const cy = a[1] + (b[1] - a[1]) * t;
    const cz = a[2] + (b[2] - a[2]) * t;
    const r = r0 + (r1 - r0) * t;
    const n = Math.ceil(r);
    for (let dz = -n; dz <= n; dz++)
      for (let dy = -n; dy <= n; dy++)
        for (let dx = -n; dx <= n; dx++) {
          if (Math.hypot(dx, dy, dz) > r) continue;
          const x = Math.round(cx + dx);
          const y = Math.round(cy + dy);
          const z = Math.round(cz + dz);
          c.set(x, y, z, fn(t, Math.hypot(dx, dy, dz) / Math.max(r, 0.5), x, y, z, dx, dy, dz), glow);
        }
  }
}

function sphere(c, cx, cy, cz, r, fn) {
  const n = Math.ceil(r) + 1;
  for (let z = -n; z <= n; z++)
    for (let y = -n; y <= n; y++)
      for (let x = -n; x <= n; x++) {
        const d = Math.hypot(x, y, z);
        if (d > r) continue;
        const res = fn(x, y, z, d / r);
        if (!res) continue;
        c.set(cx + x, cy + y, cz + z, res[0], res[1]);
      }
}

/** The silver band: a thick ring engraved with a running wave crest, raised rims at both edges. */
function band(c) {
  const R0 = 12.5;
  const R1 = 16;
  const W = 4;
  for (let z = -W; z <= W; z++)
    for (let y = -17; y <= 17; y++)
      for (let x = -17; x <= 17; x++) {
        const r = Math.hypot(x, y);
        if (r < R0 || r > R1) continue;
        const ang = Math.atan2(y, x);
        const outer = r > R1 - 1.1;
        const rim = Math.abs(z) === W;
        let col;
        if (rim) col = J(outer ? P.silverHi : P.silver, x, y, z, 1);
        else if (outer) {
          // A wave crest rolling round the outside: a curling line with shadow under it.
          const wave = Math.sin(ang * 9) * 2.2 + Math.sin(ang * 18 + 1) * 0.6;
          const dz = z - wave;
          if (Math.abs(dz) < 0.7) col = P.silverHi;
          else if (dz > 0.7 && dz < 1.8) col = P.silverDeep;
          else if (dz < -0.7 && dz > -2) col = J(P.silverLo, x, y, z, 2);
          else col = J(P.silver, x, y, z, 3);
        } else col = J(r < R0 + 0.8 ? P.silverHi : P.silverLo, x, y, z, 4);
        c.set(x, y, z, col);
      }
}

/** Dragon scale colour: teal scales with a pale belly stripe facing the band. */
function scaleCol(t, along, x, y, z, dx, dy, dz) {
  const belly = along > 0.5 && dx * x + dy * y < -0.5 * Math.hypot(dx, dy) * Math.hypot(x, y);
  if (belly) return J(((x + y + z) & 1) ? P.belly : P.finHi, x, y, z, 11);
  const p = (x + y * 2 + z) & 3;
  return J(p === 0 ? P.scaleLo : p === 3 ? P.scaleHi : P.scale, x, y, z, 12, 0.05);
}

/** A sea-green fin membrane fanned out along z from (x, y), its silver spines and pale edge. */
function finFan(c, x, y, z0, dir, len, h, ang) {
  const ux = Math.cos(ang);
  const uy = Math.sin(ang);
  for (let k = 0; k <= len; k++) {
    const reach = Math.round(h * Math.sin(((k + 0.5) / (len + 1)) * Math.PI));
    for (let j = 0; j <= reach; j++) {
      const px = x + ux * k * 0.6;
      const py = y + uy * k * 0.6;
      const pz = z0 + dir * (j + 1);
      const col = j === reach ? P.finEdge : k % 3 === 0 ? P.silver : j % 2 ? P.finHi : P.fin;
      c.set(px, py, pz, col, j === reach);
    }
  }
}

/** The water dragon: body coiled round the band, fins wrapping the finger, head and claws holding the pearl. */
function dragon(c, pearl) {
  const R = 17.6;
  // Path: from the tail on the upper left, down round the bottom, up the right side, then the neck rears up.
  const pts = [];
  const N = 48;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const ang = Math.PI * (0.78 + t * 1.68);
    const weave = Math.sin(t * Math.PI * 5) * 1.6;
    pts.push([Math.cos(ang) * R, Math.sin(ang) * R, weave]);
  }
  // Neck: rising from the band's right shoulder in front of the pearl.
  const last = pts[pts.length - 1];
  const neck = [[last[0] + 1, last[1] + 3, 2], [7, pearl[1] - 3, 5], [4.5, pearl[1] + 1, 7.5]];
  const all = [...pts, ...neck];
  for (let i = 0; i < all.length - 1; i++) {
    const t = i / (all.length - 1);
    const r0 = 0.8 + 1.9 * Math.min(1, t * 1.6);
    const r1 = 0.8 + 1.9 * Math.min(1, ((i + 1) / (all.length - 1)) * 1.6);
    tube(c, all[i], all[i + 1], r0, r1, scaleCol);
  }
  // A silver dorsal ridge of tiny spines along the back.
  for (let i = 6; i < pts.length; i += 3) {
    const [x, y, z] = pts[i];
    const l = Math.hypot(x, y);
    c.set(x + (x / l) * 2.6, y + (y / l) * 2.6, z, P.silverHi);
    c.set(x + (x / l) * 3.4, y + (y / l) * 3.4, z, P.finEdge);
  }
  // Fins along the coil fan out both ways along the finger, wrapping it.
  for (const i of [10, 20, 30, 40]) {
    const [x, y, z] = pts[i];
    const ang = Math.atan2(y, x) + Math.PI / 2;
    finFan(c, x, y, z + 2, 1, 6, 5, ang);
    finFan(c, x, y, z - 2, -1, 6, 5, ang);
  }
  // The tail ends in a forked fin.
  const [tx, ty, tz] = pts[0];
  for (let k = 0; k < 5; k++) {
    c.set(tx - k * 0.4, ty + k, tz + k * 0.6, k === 4 ? P.finEdge : P.fin, k === 4);
    c.set(tx - k * 0.9, ty + k * 0.4, tz - k * 0.6, k === 4 ? P.finEdge : P.fin, k === 4);
  }
  // Head: snout over the pearl's face, horns of silver, glowing eyes, coral whiskers.
  const hx = 3.5;
  const hy = pearl[1] + 3;
  const hz = 9;
  sphere(c, hx, hy, hz, 2.8, (x, y, z, d) => [d > 0.7 ? J(P.scaleHi, x, y, z, 21) : P.scale, false]);
  tube(c, [hx, hy - 0.5, hz + 1], [hx - 2.5, hy - 1.5, hz + 4], 1.8, 1, (t, a, x, y, z) => J(t > 0.8 ? P.scaleLo : P.scale, x, y, z, 22));
  // Lower jaw open round the pearl's top.
  tube(c, [hx, hy - 2, hz], [hx - 2.5, hy - 3.6, hz + 3], 1.2, 0.8, () => P.belly);
  for (const s of [-1, 1]) c.set(hx + s * 1.6 - 0.5, hy + 1, hz + 2.3, P.eye, true);
  for (const s of [-1, 1]) tube(c, [hx + s * 1.4, hy + 2, hz - 1], [hx + s * 2.6, hy + 5.5, hz - 4], 0.8, 0.4, (t) => (t > 0.7 ? P.silverHi : P.silver));
  for (const s of [-1, 1]) {
    const bx = hx - 2.5 + s;
    for (let k = 0; k < 5; k++) c.set(bx + s * k * 0.6, hy - 2 - k * 0.5, hz + 4 + k * 0.2, k > 2 ? P.coral : P.coralLo);
  }
  // Ear fins behind the head.
  for (const s of [-1, 1]) finFan(c, hx + s * 2.2, hy + 1, hz - 2, -1, 3, 3, Math.PI / 2);
  // Four coral claws cupping the pearl from the coil and the neck.
  const [px, py, pz] = pearl;
  const prR = 7.2;
  for (const [ax, az, from] of [[-0.85, 0.5, pts[2]], [0.85, 0.5, pts[N - 2]], [-0.7, -0.7, pts[4]], [0.7, -0.7, pts[N - 4]]]) {
    const l = Math.hypot(ax, 0.2, az);
    const tip = [px + (ax / l) * prR, py - 1 + 2, pz + (az / l) * prR];
    const base = [from[0] * 0.75, from[1] + 2, from[2]];
    const mid = [(base[0] + tip[0]) / 2, Math.max(base[1], tip[1]) - 1, (base[2] + tip[2]) / 2];
    tube(c, base, mid, 1.4, 1.1, (t, a, x, y, z) => scaleCol(t, a, x, y, z, 0, 0, 0));
    tube(c, mid, tip, 1.1, 0.7, (t) => (t > 0.55 ? P.coral : P.scale));
    for (const [ox, oz] of [[0.8, 0], [-0.8, 0], [0, 0.8]]) c.set(tip[0] + ox, tip[1] + 1.5, tip[2] + oz, P.coral);
  }
}

/** The abyssal pearl: nacre sheen over storm clouds turning inside, with forked lightning breaking through. */
function stormPearl(c, cx, cy, cz) {
  const r = 7.2;
  const bolts = [
    [[-0.2, 0.9, 0.3], [0.2, 0.3, 0.9], [-0.1, -0.4, 0.9], [0.4, -0.9, 0.2]],
    [[0.9, 0.2, -0.3], [0.5, -0.3, 0.8], [0.8, -0.6, 0.1]],
    [[-0.9, 0.3, 0.2], [-0.5, -0.2, 0.8]],
  ];
  const segDist = (p, a, b) => {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2)));
    return Math.hypot(p[0] - a[0] - ab[0] * t, p[1] - a[1] - ab[1] * t, p[2] - a[2] - ab[2] * t);
  };
  sphere(c, cx, cy, cz, r, (x, y, z, d) => {
    const n = [x / (d * r || 1), y / (d * r || 1), z / (d * r || 1)];
    let bolt = 9;
    for (const path of bolts) for (let i = 0; i < path.length - 1; i++) bolt = Math.min(bolt, segDist(n, path[i], path[i + 1]));
    // Storm bands spiral round the pearl's axis, like a cyclone seen through glass.
    const ang = Math.atan2(z, x);
    const swirl = Math.sin(ang * 3 + n[1] * 5.5 + d * 4);
    const sheen = hash3(x >> 1, y >> 1, z >> 1, 31);
    if (bolt < 0.09) return [bolt < 0.045 ? P.bolt : P.boltGlow, true];
    if (d > 0.86) {
      // The nacre skin: pale and iridescent, thin enough that the storm shows through in bands.
      if (swirl > 0.35) return [J(mix(P.stormHi, P.nacre, 0.45), x, y, z, 32), true];
      return [J(sheen > 0.7 ? P.nacrePink : P.nacre, x, y, z, 33, 0.03), true];
    }
    return [swirl > 0.2 ? P.stormHi : swirl > -0.4 ? P.storm : P.stormDeep, true];
  });
  // A silver bezel of little wave crests seats the pearl on the band.
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const rr = 5.8;
    const h = i % 2 ? 1 : 0;
    c.set(cx + Math.cos(a) * rr, cy - 5.2 + h, cz + Math.sin(a) * rr, h ? P.silverHi : P.silver);
    c.set(cx + Math.cos(a) * (rr - 1), cy - 6, cz + Math.sin(a) * (rr - 1), P.silverLo);
  }
  for (let y = cy - 8; y <= cy - 6; y++) for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) if (Math.hypot(x, z) <= 3.2) c.set(x, y, cz + z, J(P.silver, x, y, z, 34));
}

export function grandioseRingVoxels() {
  const c = canvas();
  band(c);
  const pearl = [0, 23, 0];
  dragon(c, pearl);
  stormPearl(c, ...pearl);
  return c.done(RING_SIZE);
}

/**
 * The Barrowlight Ring (morrowgauntring): a band of cracked barrow bronze worked as two antler beams that rise over
 * the top of the finger, branch, and cradle a tiny grave lantern with a coal of green spirit fire in it.
 */
const BARROW = {
  bronze: 0x8c6230, bronzeHi: 0xc08a48, bronzeLo: 0x5a3e1e, verdigris: 0x4e8a72,
  bone: 0xbcb294, boneHi: 0xe0d8bc, boneLo: 0x8a8068, iron: 0x3a3c40,
  fire: 0x3cff8a, fireHi: 0xc8ffd8, fireLo: 0x14a85a,
};

export function morrowgauntRingVoxels() {
  const c = canvas();
  const B = BARROW;
  // The band: bronze, green with verdigris in the cracks, a groove of grave-fire round the outside.
  for (let z = -4; z <= 4; z++)
    for (let y = -17; y <= 17; y++)
      for (let x = -17; x <= 17; x++) {
        const r = Math.hypot(x, y);
        if (r < 12.5 || r > 16) continue;
        const outer = r > 14.9;
        const crack = hash3(x >> 1, y >> 1, z, 701) > 0.86;
        const col = outer && z === 0 ? B.fire : crack ? B.verdigris : Math.abs(z) === 4 ? B.bronzeHi : J(outer ? B.bronze : B.bronzeLo, x, y, z, 702);
        c.set(x, y, z, col, outer && z === 0);
      }
  // Two antler beams rise from the sides of the band and arch over the top, a tine branching off each.
  for (const s of [-1, 1]) {
    const a = [s * 14, 6, 0];
    const m = [s * 12, 20, 0];
    const b = [s * 5, 25, 0];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const p = [0, 1, 2].map((k) => (1 - t) * (1 - t) * a[k] + 2 * (1 - t) * t * m[k] + t * t * b[k]);
      const q = [0, 1, 2].map((k) => (1 - (t + 0.05)) * (1 - (t + 0.05)) * a[k] + 2 * (1 - (t + 0.05)) * (t + 0.05) * m[k] + (t + 0.05) ** 2 * b[k]);
      tube(c, p, q, 2.4 - t * 1.2, 2.3 - t * 1.2, (tt, d, x, y, z) => (t > 0.85 ? B.boneHi : Math.floor(t * 12) % 3 === 0 ? B.boneLo : J(B.bone, x, y, z, 703)));
    }
    tube(c, [s * 12.5, 16, 0], [s * 18, 23, s * 2], 1.4, 0.6, (t) => (t > 0.7 ? B.boneHi : B.bone));
  }
  // The lantern hangs between the beams: a bronze cage on a short chain, a coal of grave-fire inside.
  for (let y = 25; y <= 27; y++) c.set(0, y, 0, B.iron);
  for (let y = 15; y <= 24; y++)
    for (let z = -3; z <= 3; z++)
      for (let x = -3; x <= 3; x++) {
        const rim = y === 15 || y === 24;
        const bar = Math.abs(x) === 3 && Math.abs(z) === 3;
        if (rim && Math.abs(x) <= 3 && Math.abs(z) <= 3) c.set(x, y, z, J(y === 24 ? B.verdigris : B.bronzeHi, x, y, z, 704));
        else if (bar) c.set(x, y, z, B.bronze);
        else if (Math.abs(x) < 3 && Math.abs(z) < 3) {
          const d = Math.hypot(x, (y - 19) * 0.7, z);
          if (d < 2.6) c.set(x, y, z, d < 1.3 ? B.fireHi : d < 2 ? B.fire : B.fireLo, true);
        }
      }
  return c.done(RING_SIZE);
}

// The Caldera Signet, the Magma Lord's rare drop, is sculpted with his other gear (weaponsMagma.js).
// So are the Signet of Dawnspire and the King's Black Band, from the lords of the two throne instances (throneTrinkets.js).
const RINGS = {
  grandiosering: grandioseRingVoxels, morrowgauntring: morrowgauntRingVoxels, kharzulring: () => calderaSignetVoxels(canvas, RING_SIZE),
  juggernautring: () => dawnspireSignetVoxels(canvas, RING_SIZE), shadowkingring: () => kingsBandVoxels(canvas, RING_SIZE),
};

/** A ring model for the catalog and bag, or null for an id with no model. */
import { buildRelicModel } from './relicModels.js';
export function buildRingModel(id) {
  if (id?.startsWith('relic')) return buildRelicModel(id);
  return RINGS[id] ? RINGS[id]() : GRAND_RING_MODELS[id]?.() || greatRing(id);
}
