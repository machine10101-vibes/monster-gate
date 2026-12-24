/**
 * The rings, necklaces and capes of the twenty bosses of Castle Hollowmere and the Loomdeep (src/data/grandGear.js), in
 * the fine grain and the colours of their weapons and suits (forgeKit.js, grandHouse.js).
 *
 * All are sculpted standing: x across, z up, the side that is seen at -y. `upright` then turns them the way the rest of
 * the game holds a trinket: a pendant hangs at the origin and faces +z, a ring stands with the finger along z and its
 * stone on top, a cape hangs from its collar down -y with its outer face to -z.
 */
import { VoxelModel, hash3, clamp } from '../engine/voxel.js';
import { forge, lit, met, tone, blend, lerp, prof, poly } from './forgeKit.js';
import { wrapT } from './forgedBeasts.js';
import { HOUSE, at, cell, hexAt } from './grandHouse.js';
import { TAU, round, both, links, web, bee, shroom, skull, tusk, drip, blackSun, crawler, tidy } from './grandParts.js';

function upright(r, back = false) {
  const { sx, sy, sz, data } = r.M, M = new VoxelModel(sx, sz, sy);
  for (let z = 0; z < sz; z++) for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++) {
    const v = data[x + sx * (y + sy * z)];
    if (v) M.data[M.idx(back ? sx - 1 - x : x, z, back ? y : sy - 1 - y)] = v;
  }
  return { ...r, M, ox: back ? sx - r.ox : r.ox, oy: r.oz, oz: back ? r.oy : sy - r.oy, broad: back };
}

/** A hoop standing in the plane of the piece. */
const hoop = (f, x, z, R, r, c, y = 0) => f.fill(x - R - r, y - r, z - R - r, x + R + r, y + r, z + R + r, (px, py, pz) => (Math.hypot(Math.hypot(px - x, pz - z) - R, py - y) < r ? (typeof c === 'function' ? c(Math.atan2(px - x, pz - z), py - y) : c) : null));

/* ------------------------------ necklaces ------------------------------ */

/** The way a chain goes from the pendant's top at z0: close round the neck when it is worn, long when it is laid out. */
const loop = (worn, z0 = 6.2, n = 48) => Array.from({ length: n + 1 }, (_, i) => {
  const a = (i / n) * TAU, s = Math.sin(a), c = Math.cos(a);
  return worn ? [8.2 * s, 8.2 * (1 - c), z0 + 1.5 * (1 - c)] : [12.6 * s, 0, z0 + 11.2 * (1 - c)];
});
/** Outward from the neck at a point of the loop. */
const outward = (worn, i, n = 48) => { const a = (i / n) * TAU; return worn ? [Math.sin(a), -Math.cos(a), 0] : [Math.sin(a), 0, -Math.cos(a)]; };
const cord = (f, pts, r, a, b) => f.tube(pts, r, (t, q, x, y, z, side) => (wrapT(t * 90 + side * 0.12, 1) < 0.35 ? b : a), { curve: false });
const beadOn = (f, p, r, paint) => f.orb(p[0], p[1], p[2], r, r, r, paint);

const NECKS = {
  /** The key of the Lychyard. */
  gravewright(f, worn) {
    const H = HOUSE.gravewright, pts = loop(worn, 6.6);
    cord(f, pts, 0.42, 0x2a211a, 0x14100c);
    hoop(f, 0, 6, 0.9, 0.34, H.trimT());
    const coffin = poly([[-1.5, -1.6], [-2.7, 3.2], [-1.7, 5.4], [1.7, 5.4], [2.7, 3.2], [1.5, -1.6]]);
    f.slab(-3, -2, 3, 6, coffin, (d) => (d < 0.42 ? 1.1 : d < 0.85 ? 0.6 : 1.25), (d, y, x, z) => {
      if (d < 0.42) return H.trimT(1.05);
      if (d < 0.85) return H.fire(0.72 + wrapT(z, 1.7) * 0.15);
      if ((Math.abs(x) < 0.32 && z > -0.5 && z < 4.6) || (Math.abs(z - 2.9) < 0.32 && Math.abs(x) < 1.1)) return H.fire(0.95);
      return tone(H.haft(z * 3, x), wrapT(x + 9, 0.9) < 0.18 ? 0.6 : 1);
    });
    f.lathe(-9.4, -1.4, (z) => 0.62 + (Math.abs(z + 2.2) < 0.34 || Math.abs(z + 3.2) < 0.34 || z < -8.9 ? 0.34 : 0), (z, a) => H.trimT(wrapT(z, 1.3) < 0.3 ? 0.72 : 1));
    f.fill(0.4, -0.42, -8.8, 3.6, 0.42, -4.8, (x, y, z) => ((x > 1.5 && Math.abs(z + 6.8) < 0.42) || (x > 2.4 && Math.abs(z + 5.6) < 0.3) || (x > 2.1 && x < 2.6 && z < -7.6) ? null : H.trimT(x > 3.2 ? 1.2 : 0.9)));
    if (!worn) for (const i of [12, 36]) skull(f, H, ...pts[i], 0.42);
  },
  /** Grimmaul's collar, cut down. */
  kennel(f, worn) {
    const H = HOUSE.grimmaul, pts = loop(worn, 1.4), n = pts.length - 1;
    for (let i = 0; i < n; i++) {
      const [ox, oy] = [outward(worn, i, n), pts[i]], gap = i === n / 2;
      if (gap) continue;
      f.tube([pts[i], pts[i + 1]], 1.15, (t, q, x, y, z) => { const up = worn ? z - oy[2] : y; return Math.abs(up) > 0.86 ? H.extra[0] : Math.abs(up) > 0.62 && i % 2 ? 0xd8c8a0 : tone(H.extra[1], 0.92 + cell(x * 2, z * 2 + y, 1.2) * 0.2); }, { curve: false, flat: 1 });
      if (i % 3 === 0 && i > 2 && i < n - 2) f.tube([oy.map((v, k) => v + ox[k] * 0.9), oy.map((v, k) => v + ox[k] * 3.3)], (t) => 0.86 * (1 - t) + 0.12, (t) => H.trimT(0.8 + t * 0.6), { curve: false });
    }
    // The stone where the name should be, in an iron plate held by two fangs.
    f.block(0, -0.9, 0.6, 2.9, 0.8, 2.3, (x, y, z, e) => (e < 0.4 ? H.trimT() : H.plate(x * 2, z * 2)), 0.6);
    f.orb(0, -1.6, 0.6, 1.8, 1.3, 1.8, (dx, dy, dz) => H.fire(dx < -0.1 && dz > 0.2 ? 1 : 0.78 - Math.hypot(dx, dz) * 0.4));
    both((k) => tusk(f, H, [[k * 2.4, -1.2, -0.6], [k * 2.1, -1.4, -3], [k * 1.2, -1.2, -5.2]], 0.8));
    links(f, [[0, -0.8, -1.5], [0, -0.8, -4], [0.3, -0.8, -6.4]], 0x9a9eac, 0.75);
  },
  /** The label says "nearly". */
  plague(f, worn) {
    const H = HOUSE.doctorthorne;
    cord(f, loop(worn, 6.6), 0.4, 0xe8e0cc, 0xa89e84);
    hoop(f, 0, 6, 0.85, 0.3, H.trimT());
    const glass = prof([0, 0.8], [0.12, 2.5], [0.62, 2.6], [0.8, 1.2], [1, 1.3]);
    f.lathe(-7, 3.4, (z) => glass((z + 7) / 10.4), (z, a, q) => (z > -0.4 ? (q > 0.7 ? 0xcfe8d4 : 0x6a8a70) : z > -0.9 ? H.fire(1) : H.fire(0.66 - q * 0.22 + (cell(a * 2, z * 1.5, 1) > 0.86 ? 0.4 : 0))));
    f.lathe(3.2, 5.2, (z) => 1.05 + (z > 4.2 ? 0.3 : 0), (z, a) => tone(0xb08a5a, cell(a * 3, z * 3, 1) > 0.6 ? 0.8 : 1.05));
    for (const z of [-5.4, -0.2, 2.8]) f.lathe(z - 0.3, z + 0.3, glass((z + 7) / 10.4) + 0.45, H.trimT());
    round(4, (c, s) => f.tube([[c * 0.5, s * 0.5, -7.6], [c * 2.9, s * 2.9, -5.2], [c * 3, s * 3, -0.6], [c * 1.6, s * 1.6, 1.8], [c * 1.5, s * 1.5, 5.2]], 0.28, H.trimT(1.1)), 0.78);
    f.block(0, -2.7, -3.1, 1.7, 0.36, 1.5, (x, y, z) => (Math.abs(x) < 1.2 && (Math.abs(z + 2.6) < 0.18 || (Math.abs(z + 3.5) < 0.18 && x < 0.5)) ? 0x3a2a1e : 0xeae0c4), 0.2);
    f.orb(0, 0, -7.9, 0.7, 0.7, 0.7, H.trimT());
  },
  /** Something no longer than a fingernail, asleep. */
  khezzik(f, worn) {
    const H = HOUSE.khezzik;
    f.tube(loop(worn, 6.4), 0.62, (t) => { const v = wrapT(t * 46, 1); return v < 0.16 ? lit(0xe88a14) : tone(H.hard[3], 0.8 + v * 0.5); }, { curve: false });
    f.orb(0, 0, -1, 3.8, 2.6, 4.8, (dx, dy, dz, x, y, z) => {
      const tail = Math.abs(Math.hypot(x - 0.2, z + 0.3) - 1.3) < 0.26 && z > -0.9, body = Math.hypot(x / 0.62, (z + 1.9) / 1.05) < 1, legs = Math.abs(z + 1.9) < 1.1 && Math.abs(x) < 1.6 && wrapT(z * 1.4 + Math.abs(x) * 0.5, 1) < 0.34, claw = Math.hypot(Math.abs(x) - 0.95, z + 3.3) < 0.46;
      if (dy < -0.3 && (tail || body || legs || claw)) return 0x2a1408;
      return H.fire(0.62 + (dx < -0.2 && dz > 0.3 ? 0.35 : 0) - Math.hypot(dx, dz) * 0.32);
    });
    both((k) => {
      f.tube([[k * 0.8, 0, 6], [k * 3.8, 0, 4.4], [k * 4.7, -0.2, 0.4], [k * 3.4, -0.6, -4]], prof([0, 0.7], [0.5, 1.15], [1, 0.3]), (t) => (wrapT(t * 5, 1) < 0.16 ? lit(0xe88a14) : t > 0.8 ? H.bone[2] : at(H.hard, 0.45 + wrapT(t * 5, 1) * 0.3)));
      f.tube([[k * 4.6, -0.3, 0.6], [k * 3.2, -1.6, -0.6], [k * 2.2, -2.6, -2.2]], [0.8, 0.2], (t) => (t > 0.7 ? H.bone[2] : H.hard[3]));
    });
    f.orb(0, 0, 5.6, 1.3, 1.1, 1.1, (dx, dy, dz) => H.trimT(0.9 + dz * 0.3));
    drip(f, H, 0, 0, -5.6, 1.4, 0.55, 0.7);
  },
  /** One cell, capped, with somebody in it. */
  quill(f, worn) {
    const H = HOUSE.quillmarrow;
    cord(f, loop(worn, 6.6), 0.4, 0xc8a050, 0x7a5a22);
    hoop(f, 0, 6, 0.85, 0.32, H.trimT());
    // A hexagon standing on its point, waxed walls round a gold cap that glows at its edge.
    const hex = (x, z) => Math.max(Math.abs(x) * 0.866 + Math.abs(z) * 0.5, Math.abs(z)) - 4.6;
    f.slab(-5.6, -5, 5.6, 5, hex, (d) => (d < 1.1 ? 2.1 : d < 1.6 ? 1.2 : 1.5 + Math.min(0.9, (d - 1.6) * 0.5)), (d, y, x, z) => {
      if (d < 1.1) return tone(d < 0.4 ? H.hard[4] : H.hard[3], 0.94 + cell(x * 2, z * 2 + y, 1.3) * 0.12);
      if (d < 1.6) return H.fire(0.85);
      const e = hexAt(x + 0.4, z, 0.95);
      return e.e < 0.16 ? met(0xa87828) : H.trimT(0.9 + e.id * 0.25);
    });
    for (const [x, l] of [[-2.2, 1.6], [0.6, 2.8], [2.6, 1]]) drip(f, H, x, -0.6, -4.3 + Math.abs(x) * 0.1, l, 0.6, 0.7);
    bee(f, 1.7, -2.6, 1.6, 0.8);
    if (!worn) { bee(f, -8.6, 0, 9.4, 0.9); }
    beadOn(f, [0, 0, 5], 0.9, H.trimT());
  },
  /** There were ten on it last night. */
  omm(f, worn) {
    const H = HOUSE.omm, n = 60, pts = loop(worn, 3.4, n);
    cord(f, pts, 0.46, H.soft[2], H.soft[1]);
    for (let j = -5; j <= 5; j++) {
      const i = (j * (worn ? 4 : 3) + n) % n, p = pts[i], o = outward(worn, i, n), s = 1.5 - Math.abs(j) * 0.08, l = j === 0 ? 0 : 3.6 - Math.abs(j) * 0.2;
      if (!j) continue;
      const lean = worn ? [p[0] + o[0] * 0.4, p[1] + o[1] * 0.7, p[2] - l] : [p[0] + o[0] * l * 0.5, -0.4, p[2] - l * 0.9];
      f.tube([p, p.map((v, k) => lerp(v, lean[k], 0.5) + o[k] * 0.3), lean], prof([0, s * 0.7], [0.35, s * 0.8], [0.8, s * 0.4], [1, 0.15]), (t) => (t < 0.14 ? H.soft[3] : t < 0.4 ? H.bone[1] : t < 0.75 ? H.bone[2] : 0xffffff));
      f.orb(p[0], p[1], p[2], s * 0.62, s * 0.62, s * 0.62, H.soft[2]);
    }
    f.orb(0, -0.6, 0.6, 2.6, 2.2, 2.8, (dx, dy, dz) => H.fire(0.62 + (dx < 0 && dz > 0.1 ? 0.35 : 0) - Math.hypot(dx, dz) * 0.3));
    round(5, (c, s) => f.tube([[c * 2.7, -0.8, 0.6 + s * 2.9], [c * 1.7, -2.7, 0.6 + s * 1.9]], [0.7, 0.14], (t) => (t < 0.2 ? H.soft[3] : 0xffffff), { curve: false }), -Math.PI / 2);
    drip(f, H, 0.4, -1, -1.8, 2, 0.6, 0.72);
  },
  /** Something small is wrapped in each bead. */
  oletha(f, worn) {
    const H = HOUSE.oletha, n = 60, pts = loop(worn, 6, n);
    cord(f, pts, 0.36, H.extra[1], H.extra[0]);
    for (let i = 3; i < n - 1; i += 3) beadOn(f, pts[i], i % 15 === 0 ? 1.35 : 1.02, (dx, dy, dz, x, y, z) => (i % 15 === 0 ? H.fire(0.75 - Math.hypot(dx, dz) * 0.3) : H.plate(x * 3 + i, z * 3 + y * 2, 1 + dz * 0.1)));
    // A spindle for the cross: thread wound fat about the middle, a whorl below, the thread's end still loose.
    f.lathe(-9.4, 5.6, (z) => 0.36 + Math.max(0, 1 - Math.abs(z + 1.5) / 9) * 0.3, H.bone[3]);
    f.lathe(-3.6, 3, (z) => 2.1 * (1 - ((z + 0.3) / 3.6) ** 2) + 0.4, (z, a) => (wrapT(z * 1.5 + a / TAU, 3) < 0.7 ? H.fire(0.85) : H.plate(a * 3, z * 2.4)));
    f.lathe(-5.4, -4.4, (z) => 1.9 - Math.abs(z + 4.9) * 0.6, (z, a) => H.trimT(wrapT(a * 1.9, 1) < 0.2 ? 0.7 : 1));
    both((k) => f.tube([[0, 0, 4], [k * 2.4, 0, 4.4], [k * 3.8, 0, 6]], [0.5, 0.16], H.bone[3]));
    f.tube([[1.4, -0.8, -2.6], [3.4, -1, -4.6], [2.6, -0.8, -7.6], [4, -0.8, -9.6]], 0.26, H.fire(0.85));
  },
  /** The last hour of light he kept back. It is the right colour. */
  duke(f, worn) {
    const H = HOUSE.sunlessduke, gold = [0xffb030, 0xffdc70, 0xfff6cc, 0xffffff];
    links(f, loop(worn, 6.8, 24), H.trim[1], 0.72);
    hoop(f, 0, 6.2, 0.9, 0.36, H.trimT());
    f.orb(0, 0, 0, 2.7, 2.7, 2.7, (dx, dy, dz) => lit(gold[clamp(Math.floor((1.15 - Math.hypot(dx, dz)) * 3.6), 0, 3)]));
    round(12, (c, s, i) => f.tube([[c * 2.4, 0, s * 2.4], [c * (i % 2 ? 3.4 : 4.1), 0, s * (i % 2 ? 3.4 : 4.1)]], [0.62, 0.14], lit(i % 2 ? gold[0] : gold[1]), { curve: false }));
    // Six bars of black iron, gold where they meet, and a door with no latch on the inside.
    round(6, (c, s) => f.tube([[0, 0, 5.4], [c * 3.4, s * 3.4, 4], [c * 4.9, s * 4.9, 0], [c * 3.4, s * 3.4, -4], [0, 0, -5.4]], 0.36, (t) => (Math.abs(t - 0.5) < 0.05 ? H.trimT(1.1) : met(H.hard[2]))), 0.52);
    f.fill(-5.6, -5.6, -0.4, 5.6, 5.6, 0.4, (x, y) => (Math.abs(Math.hypot(x, y) - 4.95) < 0.42 ? H.trimT(wrapT(Math.atan2(y, x) * 5, 1) < 0.3 ? 0.75 : 1.05) : null));
    for (const k of [1, -1]) { f.lathe(k > 0 ? 4.7 : -5.9, k > 0 ? 5.9 : -4.7, (z) => 1.7 - Math.abs(Math.abs(z) - 5) * 0.9, H.trimT()); both((s) => tusk(f, { tusk: (t) => (t < 0.4 ? H.trimT() : met(H.hard[2])) }, [[s * 1.2, 0, k * 5], [s * 2.8, 0, k * 6], [s * 2.6, 0, k * 7.8]], 0.55)); }
    f.tube([[0, 0, -5.6], [0, 0, -8.8]], [0.7, 0.14], (t) => (t < 0.3 ? H.trimT() : met(H.hard[2])), { curve: false });
  },
  /** The first thread she spun. */
  ysmera(f, worn) {
    const H = HOUSE.ysmera, pts = loop(worn, 6.4, 24);
    links(f, pts, H.trim[1], 0.62);
    web(f, 0, 4.4, 4.2, met(H.trim[1]), { n: 10, turns: 3, h: 0.3, rim: 0.36, hub: H.fire(1) });
    f.lathe(-10, 5, (z) => (z < -8 ? 0.2 + (z + 10) * 0.2 : 0.58), (z) => met(z < -8.4 || Math.abs(z - 4.6) < 0.4 ? H.trim[1] : H.hard[2]));
    f.lathe(-4.6, 2.6, (z) => 2.3 * (1 - ((z + 1) / 3.8) ** 2) + 0.4, (z, a) => (Math.abs(z + 0.9 + Math.sin(a) * 0.3) < 0.42 ? H.fire(1) : at(H.hard, 0.35 + (wrapT(z * 2 + a / TAU, 1) < 0.3 ? -0.2 : 0.1))));
    f.lathe(-6.2, -5.4, (z) => 1.6, (z, a) => H.trimT(wrapT(a * 1.28, 1) < 0.24 ? 0.7 : 1.05));
    f.tube([[2.4, -0.6, -1], [4, -0.8, -3], [3.2, -0.6, -6], [4.6, -0.6, -8.4], [3.8, -0.4, -10.4]], 0.24, H.fire(0.95));
    round(8, (c, s, i) => { if (Math.abs(c) > 0.3) f.tube([[c * 0.6, 0, 3.4], [c * 3.2, -0.6, 4.6 + s * 1.6], [c * 4.6, -0.4, 2 + s * 2.6]], [0.42, 0.14], (t) => (t > 0.75 ? met(H.trim[1]) : H.hard[1])); }, 0.2);
  },
};

/* ------------------------------ rings ------------------------------ */

const R = 10.4;
/** A band round the finger, `t` thick and `w` wide. paint(turn 0 to 1 from the top, y, out -1 to 1, x, z). */
const band = (f, t, w, paint) => f.fill(-R - t, -w, -R - t, R + t, w, R + t, (x, y, z) => {
  const q = Math.hypot(x, z) - R, wide = w * (1 - Math.max(0, q / t) * 0.2);
  return Math.abs(q) > t || Math.abs(y) > wide ? null : paint((Math.atan2(x, z) / TAU + 1) % 1, y, q / t, x, z);
});

const RINGS = {
  /** A bath on lion's feet, full to the brim. */
  countess(f) {
    const H = HOUSE.countess;
    band(f, 1.3, 2.4, (a, y, q) => (Math.abs(y) > 1.8 ? H.trimT(1.1) : q > 0.2 && wrapT(a * 22, 1) < 0.34 ? H.fire(0.6) : H.trimT(0.86 + (wrapT(a * 44, 1) < 0.3 ? -0.14 : 0.05))));
    const tub = (z) => { const v = clamp((z - 12.2) / 6, 0, 1); return 0.45 + 0.55 * Math.sqrt(v); };
    f.fill(-8.6, -5, 12, 8.6, 5, 18.6, (x, y, z) => {
      const s = tub(z) + (z > 17.4 ? 0.1 : 0), d = Math.hypot(x / (7.4 * s), y / (4.2 * s));
      if (d > 1) return null;
      if (z > 17.2 && d < 0.84) return H.fire(z > 17.9 ? (Math.hypot(x / 1.3 + 2.4, y + 1) < 1.1 ? 1 : 0.8 - d * 0.35) : 0.5);
      if (z > 17.4) return H.trimT(1.15);
      return Math.abs(z - 15) < 0.4 ? H.trimT(0.7) : wrapT(Math.atan2(y, x) * 3.2, 1) < 0.24 && z < 15 ? H.trimT(0.78) : H.trimT(0.98);
    });
    both((k) => both((s) => { f.tube([[k * 4, s * 2.6, 13.6], [k * 5.4, s * 3.2, 12], [k * 5.2, s * 3.4, 10.4]], [0.9, 0.7], H.trimT(0.95)); f.orb(k * 5.3, s * 3.6, 10.1, 1.1, 1.2, 0.8, H.trimT(1.1)); }));
    for (const [x, l] of [[-3.6, 2.4], [1.6, 3.6]]) drip(f, H, x, -4.4, 17.6, l, 0.62, 0.6);
    both((k) => f.tube([[k * 7.6, 0, 18], [k * 9.2, 0, 19.6], [k * 10.2, 0, 18.2], [k * 9, 0, 17.4]], 0.5, H.trimT()));
  },
  /** It has been biting its own tail for three hundred years. */
  gargoyle(f) {
    const H = HOUSE.vorgrath;
    band(f, 1.7, 2.6, (a, y, q, x, z) => (Math.abs(y) < 0.4 && q > 0 && a > 0.12 && a < 0.88 ? H.fire(0.62) : H.plate(a * 65, y * 2 + q * 2, 1 + q * 0.08)));
    // Its spine down the outside, and the tail's tip going in under the jaw.
    for (let i = 3; i < 21; i++) { const a = (i / 24) * TAU, o = [Math.sin(a), Math.cos(a)]; f.tube([[o[0] * (R + 1), 0, o[1] * (R + 1)], [o[0] * (R + 3.2) + o[1] * 0.8, 0, o[1] * (R + 3.2) - o[0] * 0.8]], [1, 0.2], (t) => at(H.hard, 0.5 + t * 0.4), { curve: false }); }
    f.orb(0, 0, 13.4, 4.8, 3.9, 4.2, (dx, dy, dz, x, y, z) => H.plate(x + 3, z * 1.2 + y * 0.4, 1 + dz * 0.12), 2.5);
    // One eye, open.
    f.orb(0, -3.2, 14, 2.5, 1.5, 1.9, (dx, dy, dz) => (Math.hypot(dx, dz * 1.1) > 0.8 ? at(H.hard, 0.8) : Math.abs(dx) < 0.2 ? 0x0c1424 : H.fire(1 - Math.hypot(dx, dz) * 0.7)));
    f.orb(0, 3.2, 14, 2.5, 1.5, 1.9, (dx, dy, dz) => at(H.hard, 0.35 + dz * 0.2));
    for (const x of [-0.6, 0.9]) drip(f, H, x, -4, 12.6, x > 0 ? 2.6 : 1.6, 0.44, 0.7);
    both((k) => { f.tube([[k * 3.4, 0, 15.6], [k * 6.6, 0, 17.4], [k * 8.4, 0, 21], [k * 6.4, 0, 23.6]], [1.6, 0.25], H.tusk); f.tube([[k * 4, 0, 12], [k * 6.4, -0.4, 12.6], [k * 7.6, 0, 14.4]], [1.2, 0.2], (t) => at(H.hard, 0.4 + t * 0.4)); });
    f.block(0, -1, 10.4, 3.2, 3.2, 1.1, (x, y, z, e) => (e < 0.3 ? at(H.hard, 0.7) : H.plate(x, z)), 0.6);
    for (let i = -2; i <= 2; i++) f.tube([[i * 1.2, -3.8, 11], [i * 1.2, -4, 9.6]], [0.5, 0.14], H.bone[3], { curve: false });
  },
  /** Thread and all. */
  patchwork(f) {
    const H = HOUSE.patchwork, cu = (k) => met(tone(0xc07c40, k));
    f.fill(-R - 2.2, -2.2, -R - 2.2, R + 2.2, 2.2, R + 2.2, (x, y, z) => {
      const a = (Math.atan2(x, z) / TAU + 1) % 1, q = Math.hypot(x, z) - R, r = Math.hypot(q, y);
      if (a < 0.035 || a > 0.965) return null;
      const th = wrapT(a * 40 + Math.atan2(y, q) / TAU, 1), rr = a > 0.3 && a < 0.94 ? 1.35 + 0.55 * Math.abs(th - 0.5) * 2 : 1.7;
      return r > rr ? null : r > 1.6 ? cu(1.2) : cu(th < 0.4 && a > 0.3 ? 0.66 : 0.92);
    });
    // The head at one end, the nut at the other, and what goes between them.
    for (const [a, r, w] of [[0.1, 4.4, 1.7], [-0.075, 3.4, 1.3]]) {
      const t = a * TAU, c = [Math.sin(t) * R, Math.cos(t) * R], u = [Math.cos(t), -Math.sin(t)], o = [Math.sin(t), Math.cos(t)];
      f.fill(c[0] - 6, -5, c[1] - 6, c[0] + 6, 5, c[1] + 6, (x, y, z) => {
        const along = (x - c[0]) * u[0] + (z - c[1]) * u[1], out = (x - c[0]) * o[0] + (z - c[1]) * o[1], h = Math.max(Math.abs(out) * 0.866 + Math.abs(y) * 0.5, Math.abs(y));
        return Math.abs(along) > w || h > r ? null : h > r - 0.6 || Math.abs(along) > w - 0.4 ? cu(1.2) : cu(0.88);
      });
    }
    let p = [2.4, 0, 12.6];
    for (let i = 1; i <= 7; i++) { const q = [lerp(2.4, -2.6, i / 7), (hash3(i, 1, 0, 5) - 0.5) * 2, 12.6 + (i < 7 ? 2 + (i % 2 ? 2.4 : -0.6) + Math.sin((i / 7) * Math.PI) * 2 : 0)]; f.tube([p, q], 0.44, H.fire(i % 2 ? 0.95 : 0.7), { curve: false }); p = q; }
    f.tube([[0.6, 0, 16], [2.2, 0.4, 18.6], [1.2, 0, 20.6]], [0.4, 0.2], H.fire(0.7));
    for (const a of [0.42, 0.6]) { const t = a * TAU; f.orb(Math.sin(t) * (R + 1.4), -1.4, Math.cos(t) * (R + 1.4), 1, 0.8, 1, 0x3f8f7c); }
  },
  /** Worn on the hand that signed. */
  duke(f) {
    const H = HOUSE.sunlessduke;
    band(f, 1.5, 2.7, (a, y, q) => (Math.abs(y) > 1.9 ? H.trimT(wrapT(a * 60, 1) < 0.3 ? 0.8 : 1.1) : q > 0.1 && Math.abs(y) < 0.36 && a > 0.09 && a < 0.91 ? H.fire(0.5 + 0.4 * Math.cos(a * TAU)) : met(tone(H.hard[2], 0.9 + cell(a * 60, y, 2) * 0.24))));
    both((k) => {
      for (let i = 0; i < 3; i++) f.slab(...(k > 0 ? [3, 7, 14, 17] : [-14, 7, -3, 17]), poly([[k * 4.2, 9.4 - i], [k * (9 + i * 1.6), 14.4 - i * 3], [k * (7.4 + i * 1.4), 11 - i * 2.2]]), 1.1 - i * 0.2, (d) => (d < 0.35 ? H.trimT() : met(H.hard[2])));
    });
    f.lathe(9.6, 12.6, (z) => 4.6 - Math.abs(z - 11.4) * 0.6, (z, a) => H.trimT(wrapT(a * 1.9, 1) < 0.24 ? 0.7 : 1));
    blackSun(f, 0, 17.6, 4.9, 1.7, { rays: 12 });
  },
  /** It cannot be got off at night. */
  brannoch(f) {
    const H = HOUSE.brannoch;
    band(f, 1.2, 2.2, (a, y, q) => (Math.abs(y) > 1.6 ? met(0xc8ccda) : met(tone(cell(a * 40, y, 2.2) > 0.8 ? 0x72968a : 0xa0a4bc, 0.96))));
    const root = (o, k, r) => f.tube(Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * TAU * 0.92 + o; return [Math.sin(a) * (R + 0.9), Math.sin(a * 3 * k + o) * 2.3, Math.cos(a) * (R + 0.9)]; }), r, (t) => tone(H.bone[1], 0.8 + wrapT(t * 17, 1) * 0.3), { curve: false });
    root(0.3, 1, 0.85); root(1.6, -1, 0.62);
    f.orb(0, 0, 11.6, 3.6, 3, 1.8, (dx, dy, dz, x, y) => tone(H.bone[1], 0.85 + cell(x * 2, y * 2, 1.4) * 0.3));
    shroom(f, H, 0, 0, 11.6, 5.4, 6);
    shroom(f, H, -4.6, -0.6, 10.4, 2.3, 4.2, -1.4);
    shroom(f, H, 4.4, 0.6, 10.4, 1.9, 3, 1.4);
    for (const [a, s] of [[0.3, 1.4], [0.66, 1.7]]) { const t = a * TAU; f.orb(Math.sin(t) * (R + 2), -1, Math.cos(t) * (R + 2), s, s, s * 0.8, (dx, dy, dz) => (dz < -0.3 ? H.fire(0.8) : H.extra[1])); }
  },
  /** A hornet in every face of it. */
  vesskir(f) {
    const H = HOUSE.vesskir;
    band(f, 1.4, 2.4, (a, y, q) => (Math.abs(y) > 1.9 ? H.trimT() : wrapT(a * 18, 1) < 0.5 ? H.hard[2] : tone(H.soft[3], 1 + q * 0.12)));
    f.orb(0, 0, 14.4, 4.4, 3.6, 4.4, (dx, dy, dz, x, y, z) => { const e = hexAt(x + 0.3, z, 0.86); return e.e < 0.16 ? 0x1c3408 : H.fire(0.5 + e.id * 0.3 + (dx < -0.1 && dz > 0.2 ? 0.25 : 0)); });
    f.lathe(9.8, 12.4, (z) => 4.2 - Math.abs(z - 11.4) * 0.7, (z) => (wrapT(z, 1.2) < 0.5 ? H.hard[2] : H.trimT()));
    both((k) => {
      for (const [l, w, a] of [[9.4, 2.3, 0.82], [6.4, 1.8, 1.5]]) { const u = [Math.sin(a) * k, Math.cos(a)]; f.slab(-17, 6, 17, 26, (x, z) => { const p = (x - k * 3) * u[0] + (z - 13.4) * u[1], q = (x - k * 3) * u[1] - (z - 13.4) * u[0], t = p / l; return t < 0 || t > 1 ? 1 : Math.abs(q) - w * Math.sin(Math.PI * (0.12 + t * 0.8)) ** 0.7; }, 0.34, (d, y, x, z) => (d < 0.34 || wrapT(x * 0.55 + z * 0.2, 1) < 0.17 ? H.trimT(0.8) : 0xf2f4e0), { cy: a > 1 ? 0.6 : 0 }); }
      f.tube([[k * 1.6, -1, 18], [k * 3.2, -2, 21], [k * 5.4, -2, 21.6]], 0.34, H.hard[1]);
    });
    f.tube([[0, 0, -R - 1], [0, 0, -R - 4.6]], [1.1, 0.16], (t) => (t < 0.4 ? H.hard[2] : H.fire(0.8)), { curve: false });
  },
  /** About once an hour. */
  skolath(f) {
    const H = HOUSE.skolath, turn = Array.from({ length: 37 }, (_, i) => { const a = 0.34 + (i / 36) * (TAU - 0.5); return [Math.sin(a) * R, Math.cos(a) * R]; });
    crawler(f, H, turn.reverse(), 22, 2.5, 3, {});
    // The head has hold of the tail.
    f.orb(2.2, 0, 11.2, 3.6, 3, 2.9, (dx, dy, dz) => at(H.hard, 0.62 + dz * 0.24), 2.3);
    both((k) => {
      f.orb(1.4, k * 2.5, 12.2, 1.1, 0.8, 1, (dx, dy, dz) => H.fire(0.95 - Math.hypot(dx, dz) * 0.3));
      f.tube([[0, k * 1.6, 10.6], [-2.4, k * 2.6, 10.8], [-3.8, k * 1, 9.8]], [0.9, 0.2], (t) => (t > 0.7 ? 0xfff0a8 : H.soft[3]));
      f.tube([[1.4, k * 1.4, 13.6], [-0.6, k * 2.4, 16.8], [-4.4, k * 3, 18.6]], [0.5, 0.2], (t) => (wrapT(t * 8, 1) < 0.3 ? H.hard[1] : H.soft[3]));
    });
  },
  /** For whichever finger is about to be pricked. */
  ysmera(f) {
    const H = HOUSE.ysmera;
    band(f, 1.3, 3.2, (a, y, q) => { const u = wrapT(a * 34 + (Math.round(y / 1.1) & 1) * 0.5, 1) - 0.5, v = y / 1.1 - Math.round(y / 1.1); return Math.abs(y) > 2.6 ? H.trimT(1.05) : q > 0.4 && Math.hypot(u * 1.8, v) < 0.3 ? 0x07050a : met(tone(H.hard[2], 1 + q * 0.2)); });
    f.orb(0, 0, 16, 4, 4, 4, (dx, dy, dz, x, y, z) => (wrapT(z * 0.8 + x * 0.35, 1.4) < 0.24 ? met(H.trim[1]) : H.fire(dx < 0 && dz > -0.1 ? 1 : 0.62 + dz * 0.2)));
    both((s) => [[0.5, 9.4], [1.5, 8.2], [2.6, 5.6], [3.6, 3.6]].forEach(([, w], i) => {
      const y = -3 + i * 2;
      f.tube([[s * 2, y * 0.5, 10.6], [s * (w * 0.75 + 1.6), y, 14 - i * 0.2], [s * (w * 0.5 + 1.8), y, 18.6 - i * 0.4], [s * 2.6, y * 0.7, 18.4]], [0.86, 0.24], (t) => (t > 0.86 || wrapT(t * 3.4, 1) < 0.12 ? met(H.trim[1]) : H.hard[2]));
    }));
    f.lathe(9.8, 12.2, 2.6, met(H.hard[1]));
  },
};

/* ------------------------------ capes ------------------------------ */

const LEN = 59, TOP = 13.4, BOT = 20.6;
const halfAt = (d) => TOP + (BOT - TOP) * clamp(d / LEN, 0, 1) ** 0.8;
/** How far off the back the cloth stands: round the back, and in folds that deepen toward the hem. */
const lay = (x, d, deep = 1) => { const u = clamp(x / halfAt(d), -1, 1); return 1.2 + (1 - u * u) * 3 + Math.sin(x * 0.72) * (0.3 + (d / LEN) * 1.1) * deep; };
const fold = (x) => 0.94 + 0.11 * Math.sin(x * 0.72);

/**
 * Cloth. `hem(x)` is how far down each thread of it reaches, `half(d, side)` how wide it is, `proud(x, d)` how far a part
 * stands off the rest. paint(x, d, side, foot) is given the distance in from the side and up from the hem; null leaves
 * a hole.
 */
function cloth(f, paint, { hem = () => LEN, half = halfAt, deep = 1, proud = null, lining = 0x201820, thick = 1.5, long = LEN + 3 } = {}) {
  f.fill(-BOT - 6, -9, -long, BOT + 6, 1.4, 0, (x, y, z) => {
    const d = -z, side = half(d, Math.sign(x)) - Math.abs(x), foot = hem(x) - d;
    if (side < 0 || foot < 0) return null;
    const s = -y - lay(x, d, deep) - (proud ? proud(x, d) : 0);
    if (s > 0.3 || s < 0.3 - thick) return null;
    const c = paint(x, d, side, foot);
    return c === null ? null : s > -0.5 ? c : lining;
  });
}
/** Something laid on the cloth over (x, d), r across: fn(dx, up, layer) is its colour or null. */
const on = (f, x0, d0, r, h, fn, deep = 1) => f.fill(x0 - r, -10, -d0 - r, x0 + r, 0, -d0 + r, (x, y, z) => { const s = -y - lay(x, -z, deep) - 0.3; return s < 0 || s > h ? null : fn(x - x0, z + d0, s); });
/** A thick collar along the shoulders, from `up` above the cape's top to `down` below it. */
const collar = (f, up, down, h, paint, w = TOP + 2.4) => f.fill(-w, -9, -down - 2, w, 3, up, (x, y, z) => {
  const u = x / w, s = -y - (1 - u * u) * 3.2 + 1.4, v = clamp((up - z) / (up + down), 0, 1), puff = h * Math.sqrt(Math.max(0, 1 - (v * 2 - 1) ** 2));
  return z < -down || s < -0.6 || s > puff + 0.8 ? null : paint(x, z, s / (puff + 0.8), v);
});

const CAPES = {
  /** One ring in the hem for each. Over the left shoulder, so that the right arm is free. */
  headsman(f) {
    const H = HOUSE.headsman, reach = 43;
    const half = (d, s) => (s > 0 ? halfAt(d) + 0.6 : Math.max(0.01, 9.4 - d * 0.42 + (d > 20 ? (d - 20) * 0.3 : 0)));
    const hem = (x) => reach - Math.max(0, -x) * 0.5 - Math.round(cell(x, 0, 2.2, 4) * 1.6);
    cloth(f, (x, d, side, foot) => {
      if (foot < 1.2) return H.soft[1];
      if (side < 1.4 || (foot > 3 && foot < 3.7)) return H.soft[1];
      if (cell(x + d * 0.2, d, 1.7, 9) > 0.93 && d > 26) return 0x3a060c;
      return tone(H.soften(x * 1.1, -d), fold(x) * (1 - (d / LEN) * 0.12));
    }, { hem, half, lining: H.soft[0], long: reach + 1 });
    on(f, 6.4, 18, 5.6, 0.5, (dx, dz) => H.sign(dx, dz, 5.4, met(0xd6dce8), H.fire(0.7)));
    for (let x = -4; x < 19.4; x += 2.3) { const d = Math.min(reach, hem(x)), y = -lay(x, d); hoop(f, x, -d - 1, 1.15, 0.42, (a) => H.trimT(a > 0 ? 1.1 : 0.8), y); }
    collar(f, 3, 3, 1.4, (x, z, s, v) => (x < -10 ? null : v < 0.2 || v > 0.8 ? H.extra[0] : H.extra[1]));
    // Two straps across from the shoulder, buckled in iron, and a spiked round on the shoulder itself.
    for (const o of [0, 5]) f.tube([[-12.6, -1.6, -4 - o], [-4, -4.8, -3.4 - o * 0.7], [6, -5, -1.4 - o * 0.4]], 0.95, (t) => (Math.abs(t - 0.3) < 0.05 ? H.trimT() : H.extra[t * 40 % 2 < 1 ? 1 : 0]));
    f.orb(13, -2.6, -0.4, 4.4, 4.4, 4.2, (dx, dy, dz, x, y, z) => (Math.abs(dz + 0.3) < 0.12 ? H.trimT() : H.plate(x * 1.4, z * 1.4)));
    round(5, (c, s) => f.tube([[13 + c * 3.4, -5, -0.4 + s * 3.4], [13 + c * 5.4, -7, -0.4 + s * 5.4]], [0.9, 0.16], (t) => H.trimT(0.8 + t * 0.4), { curve: false }), 0.3);
  },
  /** In a wind it lifts a moment before it ought to. */
  corvin(f) {
    const H = HOUSE.sercorvin, w = 5.2, h = 7.4;
    // Rows of feathers, each lapped over the row below; the last row hangs long.
    const row = (d) => Math.floor(d / h), mid = (x, r) => wrapT(x + (r & 1) * w * 0.5, w) - w * 0.5;
    const tip = (x, d) => { const r = row(d), v = d / h - r, q = Math.abs(mid(x, r)) / (w * 0.5); return { r, v, q, cut: v > 1 - q * q * 0.36 }; };
    const hem = (x) => { const c = Math.floor(x / 3.2), q = Math.abs(wrapT(x, 3.2) - 1.6) / 1.6; return LEN + 1 - hash3(c, 0, 0, 71) * 9 - q * q * 5; };
    cloth(f, (x, d, side, foot) => {
      let { r, v, q, cut } = tip(x, d);
      if (cut) { r += 1; v = 0; q = Math.abs(mid(x, r)) / (w * 0.5); }
      const long = foot < 13, u = long ? Math.abs(wrapT(x, 3.2) - 1.6) / 1.6 : q, sheen = cell(x + r * 3, r, w, 5);
      if (long && foot < 1.4) return at(H.soft, 0.9);
      if (u < 0.13) return long ? at(H.soft, 0.85) : at(H.soft, 0.62);
      if (cut && v < 0.16) return at(H.soft, 0.02);
      const barb = wrapT((long ? -d : v * h) + u * 1.8, 1.5) < 0.42;
      return tone(at(H.soft, (long ? 0.32 : 0.16 + v * 0.36) + (sheen > 0.7 ? 0.16 : 0)), (barb ? 0.8 : 1.06) * fold(x));
    }, { hem, deep: 0.8, lining: H.soft[0], proud: (x, d) => { const { v, cut } = tip(x, d); return cut ? 0 : v * 0.9; } });
    // The raven of the house between the shoulders, white.
    on(f, 0, 20, 8.4, 0.6, (dx, dz) => H.sign(dx, dz, 8.2, met(0xe4ecfa), H.fire(0.85)), 0.8);
    collar(f, 3.6, 5, 2.6, (x, z, s) => H.soften(x * 1.2, z * 1.4 + s, 1.1));
    for (let i = -6; i <= 6; i++) f.tube([[i * 2.1, 0.6 - (1 - (i / 7) ** 2) * 3, 2], [i * 2.5, -(1 - (i / 7) ** 2) * 3.4, 6 + Math.abs(i) * 0.5], [i * 3, -1 - (1 - (i / 7) ** 2) * 4.4, 9 + Math.abs(i) * 0.8]], prof([0, 1], [0.5, 1.25], [1, 0.2]), (t, q) => (q < 0.3 ? H.soft[4] : at(H.soft, 0.2 + t * 0.4)), { flat: 0.5 });
    // Two ravens' heads clasp it.
    both((k) => {
      f.orb(k * 12.6, -4.6, 0.4, 3.3, 3, 3, (dx, dy, dz, x, y, z) => (Math.hypot(dx - k * 0.3, dz - 0.16) < 0.24 && dy < 0 ? H.fire(0.95) : met(at(H.hard, 0.46 + dz * 0.3))));
      f.tube([[k * 13.6, -6.4, 0], [k * 15.4, -8, -1.4], [k * 15.8, -8.4, -3.6]], [1.7, 0.2], (t) => met(t > 0.6 ? 0xc6cedc : 0x3a4862));
    });
  },
  /** Where the current would take it. */
  evaine(f) {
    const H = HOUSE.evaine, drift = (d) => 5.6 * (d / LEN) ** 2 + Math.sin(d * 0.14) * 0.8 * (d / LEN);
    const half = (d, s) => halfAt(d) - 1 + drift(d) * s * 0.9;
    const scal = (x) => Math.abs(Math.sin((x * Math.PI) / 5)) * 2.4;
    cloth(f, (x, d, side, foot) => { const t = d / LEN, wave = Math.abs(wrapT(d - Math.sin(x * 0.5) * 1.2, 9) - 4.5) < 0.4; return wave && t > 0.45 ? H.fire(0.5) : tone(at(H.hard, 0.62 - t * 0.42), fold(x)); }, { half, hem: (x) => LEN - 3 + scal(x), lining: H.hard[0], thick: 1.3 });
    // Lace over it: a net, flowers worked in the net, and a scalloped edge hung with pearls.
    cloth(f, (x, d, side, foot) => {
      if (side < 1.2 || foot < 1.3) return 0xffffff;
      if (side < 4 || foot < 6) return wrapT(side + 99, 2.8) < 0.8 || Math.hypot(wrapT(x, 5) - 2.5, foot - 3.8) < 1.3 ? null : side > 3.2 && foot > 5.2 ? 0xffffff : 0xe8f2f2;
      // Roses of lace set out over the silk, joined by single threads.
      const r = Math.round((d - 8) / 13), cx = wrapT(x + (r & 1) * 6.5, 13) - 6.5, cz = d - 8 - r * 13, q = Math.hypot(cx, cz), a = Math.atan2(cz, cx), rim = 3.6 + Math.cos(a * 5) * 0.9;
      if (q < rim) return q < 1 ? 0xffffff : q > rim - 1.1 ? 0xffffff : Math.abs(Math.cos(a * 2.5)) < 0.3 ? 0xe8f2f2 : null;
      return Math.abs(Math.abs(cx) * 1.0 - (6.5 - Math.abs(cz))) < 0.42 ? 0xe8f2f2 : null;
    }, { half, hem: (x) => LEN - 1 + scal(x), proud: () => 1, lining: 0xc8d6d8, thick: 1 });
    for (let x = -21; x <= 27; x += 2.5) { const d = LEN - 1 + scal(x); if (Math.abs(x) < half(LEN, Math.sign(x)) - 0.4) f.orb(x, -lay(x, LEN) - 1, -d, 0.95, 0.95, 0.95, (dx, dy, dz) => (dx < 0 && dz > 0 ? 0xffffff : 0xe4dce8)); }
    for (const [x0, l, s] of [[-9, 46, 1], [-3.4, 30, 2], [7.6, 52, 3], [12.4, 36, 4]]) {
      const pts = Array.from({ length: 12 }, (_, i) => { const d = 3 + (i / 11) * l, x = x0 + Math.sin(d * 0.2 + s) * 1.6 + drift(d) * 0.6; return [x, -lay(x, d) - 1.5, -d]; });
      f.tube(pts, prof([0, 0.8], [0.6, 1.2], [1, 0.3]), (t, q) => (q < 0.36 ? H.extra[2] : H.extra[1]), { flat: 0.5 });
    }
    collar(f, 2.2, 3, 1.6, (x, z, s) => (wrapT(x + z, 1.8) < 0.8 ? 0xffffff : at(H.hard, 0.72)));
    // Coral grown up through the shoulders, a string of pearls between.
    for (let i = 0; i <= 14; i++) { const t = i / 14, x = lerp(-11, 11, t), d = 3 + Math.sin(t * Math.PI) * 5; f.orb(x, -lay(x, d) - 1.6, -d, 1.05, 1.05, 1.05, (dx, dy, dz) => (dx < 0 && dz > 0 ? 0xffffff : 0xe4dce8)); }
    const coral = (t) => (t > 0.8 ? 0xffd0c0 : tone(0xd2503c, 0.85 + t * 0.3));
    both((k) => { for (const [a, b, c] of [[2, 7, 1], [4.4, 5.4, 0], [0, 4.6, 1.4], [6, 2.6, 0.6]]) f.tube([[k * 11, -2.6, -1], [k * (11 + a * 0.5), -3.4 - c * 0.5, b * 0.5], [k * (11 + a), -3 - c, b]], [1.1, 0.4], coral); f.orb(k * 11, -3.4, -1, 2.2, 2, 1.8, (dx, dy, dz) => coral(0.4 + dz * 0.3)); });
  },
  /** The fire still runs round it. */
  duke(f) {
    const H = HOUSE.sunlessduke;
    const hem = (x) => { const c = wrapT(x, 5.4) / 5.4, n = hash3(Math.floor(x / 5.4), 0, 0, 72); return LEN + 2 - Math.abs(c - 0.42 - n * 0.16) * (15 + n * 9); };
    cloth(f, (x, d, side, foot) => {
      const lick = foot < 0.9 ? 1 : foot < 2.2 ? 0.7 : foot < 3.6 && cell(x, d, 0.9, 3) > 0.45 ? 0.4 : 0;
      if (lick) return H.fire(lick * 0.9);
      if (side < 1.1) return H.trimT(wrapT(d, 2.4) < 0.5 ? 0.78 : 1.08);
      if (side < 2.2) return H.hard[1];
      if (side < 2.9) return H.trimT(0.86);
      // Black outside, the red of the house down the middle of the back, and gold cord between them.
      const w = 8.6 + (d / LEN) * 4.4, e = Math.abs(x) - w;
      if (Math.abs(e) < 0.6) return H.trimT(wrapT(d + x, 1.6) < 0.6 ? 0.8 : 1.1);
      if (e < 0) return tone(H.soften(x, -d, 1), fold(x));
      return Math.abs(wrapT(d + Math.abs(x) * 0.5, 11) - 5.5) < 0.4 ? H.soft[3] : tone(H.hard[1], fold(x) * (cell(x, d, 2.4) > 0.7 ? 1.2 : 1));
    }, { hem, lining: H.soft[1], long: LEN + 3 });
    // The sun he sold, between the shoulders.
    on(f, 0, 21, 14, 1.3, (dx, dz, s) => {
      const q = Math.hypot(dx, dz), a = Math.atan2(dx, dz) * (8 / Math.PI), e = Math.abs(wrapT(a, 1) - 0.5) * 2, long = Math.floor(a) & 1 ? 13.4 : 10.6;
      if (q < 6) return s > 0.9 - q * 0.05 ? null : q > 4.9 && cell(dx, dz, 1.2) > 0.6 ? 0x3a0810 : 0x07050a;
      if (q < 7.4) return H.fire(q < 6.6 ? 1 : 0.7 - (q - 6.6) * 0.3);
      const w = 1 - (q - 7.4) / (long - 7.4);
      return w > 0 && e < w ** 0.8 * 0.94 && s < 0.9 ? (e > w * 0.6 ? H.trimT(0.78) : q < 8.6 ? H.fire(0.42) : H.trimT(1.1)) : null;
    });
    collar(f, 2, 3.4, 1.8, (x, z, s, v) => (v < 0.18 || v > 0.82 ? H.trimT() : met(H.hard[2])));
    // The collar: a bat's two wings standing up behind the head.
    both((k) => {
      const root = [k * 3.4, 0], ribs = [[k * 5, 15], [k * 12, 17.4], [k * 17.6, 12.6], [k * 19.4, 5]];
      const out = poly([[k * 1.2, -0.6], ribs[0], [k * 8, 13], ribs[1], [k * 14, 11.6], ribs[2], [k * 16.8, 6.6], ribs[3], [k * 14, 0.4]]);
      const y = (x, z) => 1 + (Math.abs(x) / 20) ** 2 * 3 - z * 0.16;
      f.fill(Math.min(0, k * 21), -4, -2, Math.max(0, k * 21), 7, 19, (x, py, z) => {
        const d = -out(x, z); if (d < 0 || Math.abs(py - y(x, z)) > 0.75) return null;
        let bone = 9; for (const [rx, rz] of ribs) { const vx = rx - root[0], vz = rz - root[1], t = clamp(((x - root[0]) * vx + (z - root[1]) * vz) / (vx * vx + vz * vz), 0, 1); bone = Math.min(bone, Math.hypot(x - root[0] - vx * t, z - root[1] - vz * t)); }
        return bone < 0.62 ? H.trimT() : d < 0.6 ? H.fire(0.5) : tone(at(H.soft, 0.36 + bone * 0.06), 1);
      });
      for (const [rx, rz] of ribs) tusk(f, { tusk: (t) => H.trimT(0.9 + t * 0.4) }, [[rx, y(rx, rz), rz - 1], [rx * 1.04, y(rx, rz) - 0.3, rz + 1.4], [rx * 1.12, y(rx, rz), rz + 3]], 0.7);
      blackSun(f, k * 12.8, -1.6, 2.6, 1.2, { rays: 8, cy: -5 });
    });
  },
  /** Standing still in it is easier than it should be. */
  siccara(f) {
    const H = HOUSE.siccara, w = 9, h = 11;
    const petal = (x, d) => { const r = Math.floor(d / h), v = d / h - r, q = (wrapT(x + (r & 1) * w * 0.5, w) - w * 0.5) / (w * 0.5); return { r, v, q, cut: v > 1 - Math.abs(q) ** 2.4 * 0.5 + (Math.abs(q) < 0.1 ? -0.06 : 0) }; };
    const hem = (x) => { const q = Math.abs(wrapT(x, 7) - 3.5) / 3.5; return LEN + 1 - q ** 2.4 * 8 - hash3(Math.floor(x / 7), 0, 0, 73) * 4; };
    cloth(f, (x, d, side, foot) => {
      let { r, v, q, cut } = petal(x, d);
      const last = foot < 9;
      if (last) { q = (wrapT(x, 7) - 3.5) / 3.5; v = 1 - foot / 9; cut = false; r = 9; }
      else if (cut) { r += 1; v = 0.02; q = (wrapT(x + (r & 1) * w * 0.5, w) - w * 0.5) / (w * 0.5); }
      if (cut) return H.soft[0];
      const t = d / LEN, edge = last ? foot < 1.1 : v > 0.93 - Math.abs(q) ** 2.4 * 0.5, vein = Math.abs(wrapT(q * 3.4, 1) - 0.5) < 0.09 + 0.02 * v;
      if (edge) return at(H.soft, 0.16 + (1 - t) * 0.3);
      return tone(blend(blend(0xfffaf4, H.soft[3], clamp(t * 1.4 - 0.2, 0, 1)), H.soft[2], clamp(v * 0.9 - 0.35 + t * 0.3, 0, 1)), vein ? 0.86 : fold(x) + hash3(Math.floor(x / w), r, 0, 74) * 0.06);
    }, { hem, deep: 0.6, lining: H.soft[1], proud: (x, d) => { const { v, cut, q } = petal(x, d); return cut ? 0 : v * 1.4 * (1 - q * q * 0.5); } });
    // A collar of opened petals, and her two folded sickles for clasps with a jade eye in each.
    for (let i = -4; i <= 4; i++) {
      const u = i / 4.6, x0 = i * 3.1, y0 = -(1 - u * u) * 3.2;
      f.tube([[x0, y0 + 0.6, -2], [x0 * 1.14, y0 - 1.8, 2.4], [x0 * 1.36, y0 - 0.4, 6.6 + (i % 2 ? 1.4 : 0)]], prof([0, 1.6], [0.55, 2.5], [1, 0.4]), (t, q) => (q < 0.16 ? H.soft[2] : t > 0.82 ? H.soft[2] : blend(0xfffaf4, H.soft[3], t)), { flat: 0.32 });
    }
    both((k) => {
      f.tube([[k * 10, -4.4, 1], [k * 15.6, -5.4, 0.6], [k * 16.6, -5.6, -5.4], [k * 12, -5.6, -10]], prof([0, 1.4], [0.4, 1.7], [1, 0.25]), (t, q, x, y, z, side) => (t > 0.88 ? H.soft[1] : side * k > 0.3 && wrapT(t * 9, 1) < 0.4 ? H.soft[1] : at(H.hard, 0.86)));
      f.orb(k * 11, -5.6, 0.4, 2, 1.7, 2, (dx, dy, dz) => (Math.hypot(dx, dz) > 0.8 ? H.trimT() : H.fire(0.9 - Math.hypot(dx, dz) * 0.4)));
    });
  },
  /** Things come to look. */
  lumivane(f) {
    const H = HOUSE.lumivane;
    /** The outline of a wing hung from the shoulder: `a` across it, `b` down it. */
    const wing = (x, d, [cx, cd, rx, rd, lean], paint) => { const X = Math.abs(x) - cx - (d - cd) * lean, Z = d - cd, q = Math.hypot(X / rx, Z / rd) + Math.sin(Math.atan2(Z, X) * 7) * 0.022; return q > 1 ? null : paint(q, X / rx, Z / rd, Math.hypot(Math.abs(x) - 3, d)); };
    const dress = (eye, e0) => (q, a, b, run) => {
      const r = Math.hypot((a - eye[0]) * e0[0], (b - eye[1]) * e0[1]);
      if (q > 0.95) return 0xffffff;
      if (q > 0.86) return wrapT(Math.atan2(b, a) * 7, 1) < 0.5 ? H.extra[2] : H.extra[1];
      if (r < 1.2) return H.fire(1); if (r < 3) return H.extra[0]; if (r < 3.7) return H.fire(0.62); if (r < 4.6) return H.extra[2];
      const vein = Math.abs(wrapT(Math.atan2(a + 1.1, b + 1.4) * 9, 1) - 0.5) < 0.07 + 0.004 * run;
      const zone = Math.abs(wrapT(run + Math.sin(a * 9) * 0.8, 15) - 7) < 0.8;
      return vein ? H.soft[run > 34 ? 1 : 2] : zone ? H.extra[2] : tone(blend(0xffffff, H.soft[2], clamp(run * 0.017 - 0.1, 0, 1)), 0.97 + cell(run, a * 9, 1.6) * 0.06);
    };
    // The lower pair hangs behind, the upper pair over it.
    const spec = (shape, eye, scale, proud, deep) => f.fill(-BOT - 6, -10, -LEN - 3, BOT + 6, 1.4, 0, (x, y, z) => {
      const d = -z, s = -y - lay(x, d, deep) - proud - (1 - Math.min(1, Math.abs(x) / 9)) * 0.6;
      if (s > 0.3 || s < -1) return null;
      const c = wing(x, d, shape, dress(eye, scale));
      return c === null || s > -0.4 ? c : H.soft[1];
    });
    spec([8.6, 40, 11.4, 21, 0.1], [0.12, 0.3], [11, 21], 0, 0.6);
    spec([10, 19, 13.4, 23, 0.16], [0.2, 0.26], [13, 23], 1.7, 0.6);
    // A ruff of down about the neck with two feelers combed back out of it.
    collar(f, 4.4, 5.4, 4, (x, z, s) => H.soften(x * 1.3 + z * 0.3, z * 1.4, 0.9 + s * 0.14));
    both((k) => {
      const p = [[k * 4, -4, 3], [k * 9, -6, 7.4], [k * 15.4, -5.4, 9], [k * 20, -4, 6.4]];
      f.tube(p, [0.7, 0.3], H.soft[5]);
      for (let i = 1; i < 14; i++) { const t = i / 14, x = k * lerp(4, 20, t), z = 3 + Math.sin(t * 2.5) * 6.6, l = 3.4 * Math.sin(Math.PI * Math.min(1, t + 0.1)); f.tube([[x, -4.9, z], [x + k * 1.2, -4.9, z + l]], [0.42, 0.24], H.soft[4], { curve: false }); f.tube([[x, -4.9, z], [x + k * 1.2, -4.9, z - l * 0.8]], [0.42, 0.24], H.soft[3], { curve: false }); }
      f.orb(k * 9.6, -6.4, -1, 2.3, 1.7, 2.3, (dx, dy, dz) => (Math.hypot(dx + k * 0.34, dz - 0.1) > 0.86 ? H.fire(0.9) : met(at(H.hard, 0.3))));
    });
  },
  /** They are tonight's. */
  ysmera(f) {
    const H = HOUSE.ysmera, S = 9.4;
    const star = (i, j) => [(i + 0.2 + hash3(i, j, 1, 75) * 0.6) * S, (j + 0.2 + hash3(i, j, 2, 75) * 0.6) * S];
    const far = (x, d, a, b) => { const vx = b[0] - a[0], vz = b[1] - a[1], t = clamp(((x - a[0]) * vx + (d - a[1]) * vz) / (vx * vx + vz * vz), 0, 1); return Math.hypot(x - a[0] - vx * t, d - a[1] - vz * t); };
    const hem = (x) => { const q = Math.abs(wrapT(x + 3.4, 6.8) - 3.4) / 3.4; return LEN + 2 - q * 9 - hash3(Math.floor((x + 3.4) / 6.8), 0, 0, 76) * 3; };
    cloth(f, (x, d, side, foot) => {
      if (side < 0.8 || foot < 0.8) return H.trimT(1.05);
      if ((side > 1.8 && side < 2.4) || (foot > 2 && foot < 2.6)) return H.trimT(0.8);
      const i = Math.floor(x / S), j = Math.floor(d / S);
      let line = 9, near = 9, size = 0;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const p = star(i + a, j + b), q = Math.hypot(x - p[0], d - p[1]), s = hash3(i + a, j + b, 3, 75);
        if (q < near) { near = q; size = s; }
        if (s > 0.3) line = Math.min(line, far(x, d, p, star(i + a + 1, j + b)));
        if (hash3(i + a, j + b, 4, 75) > 0.45) line = Math.min(line, far(x, d, p, star(i + a, j + b + 1)));
      }
      if (near < 0.55 + size * 0.7) return H.fire(1);
      if (near < 1.6 + size && (wrapT(x, 99) && Math.abs(near) < 2.2) && size > 0.6) return H.fire(0.42);
      if (line < 0.36) return met(0x8a94d0);
      const milky = Math.sin(x * 0.16 + d * 0.11 + 1.4) > 0.72 && cell(x, d, 1.1, 8) > 0.72;
      return milky ? 0x54466e : tone(at(H.soft, 0.24 + (cell(x + d * 0.3, d, 5, 2) > 0.6 ? 0.1 : 0)), fold(x));
    }, { hem, lining: H.soft[0] });
    // The web between the shoulders, with the hourglass at its middle.
    on(f, 0, 17, 11, 0.7, (dx, dz) => {
      const q = Math.hypot(dx, dz), a = Math.atan2(dz, dx) * (12 / TAU), e = Math.abs(wrapT(a, 1) - 0.5);
      if (q < 3 && Math.abs(dx) < 0.5 + Math.abs(dz) * 0.62 && Math.abs(dz) < 2.7) return H.fire(1);
      if (q < 3.5) return H.hard[0];
      return q < 10.8 && ((0.5 - e) * (q * TAU) / 12 < 0.36 || Math.abs(wrapT(q * (1.12 - (0.25 - e * e) * 0.5) / 2.1, 1) - 0.5) < 0.17) ? met(H.trim[1]) : null;
    });
    collar(f, 2.4, 3.2, 1.8, (x, z, s, v) => (v < 0.16 || v > 0.84 ? H.trimT() : H.plate(x * 1.4, z * 1.4)));
    // Her legs at the collar, four to a side, raised.
    both((k) => { for (const [i, a, hgt] of [[0, 5, 14], [1, 9, 13], [2, 12.6, 10], [3, 15.4, 6]]) f.tube([[k * (3 + i * 2.6), -3.4 + i * 0.6, 0], [k * (a + 1), -5.4 + i * 0.6, hgt * 0.62], [k * (a + 4.4), -4 + i * 0.5, hgt], [k * (a + 8.4), -4.6 + i * 0.4, hgt * 0.42]], [1.15, 0.2], (t) => (t > 0.88 || wrapT(t * 3.2, 1) < 0.12 ? H.trimT(1.1) : at(H.hard, 0.4 + Math.sin(t * 9) * 0.1))); });
  },
};

/* ------------------------------ what the game asks for ------------------------------ */

const cache = {};
const keep = (id, make) => (cache[id] ||= make());
const own = (map, id, slot) => (id?.endsWith(slot) && Object.prototype.hasOwnProperty.call(map, id.slice(0, -slot.length)) ? map[id.slice(0, -slot.length)] : null);

/** A pendant and its chain, laid out or worn; null for a necklace that is not from here. Kept, and never changed. */
export function grandNecklace(id, worn = false) {
  const sculpt = own(NECKS, id, 'neck');
  return sculpt && keep(id + worn, () => { const f = forge({ K: 4, x: 17, y: worn ? [-7, 20] : 7, z: [-13, 32] }); sculpt(f, worn); return upright(tidy(f.done(), 40)); });
}
export function grandRing(id) {
  const sculpt = own(RINGS, id, 'ring');
  return sculpt && keep(id, () => { const f = forge({ K: 2.6, x: 20, y: 8, z: [-19, 28] }); sculpt(f); return upright(tidy(f.done(), 30)); });
}
export function grandCape(id) {
  const sculpt = own(CAPES, id, 'cape');
  return sculpt && keep(id, () => { const f = forge({ K: 1.7, x: 30, y: [-13, 9], z: [-LEN - 6, 24] }); sculpt(f); return upright(tidy(f.done(), 60), true); });
}
export const GRAND_TRINKET_IDS = [...Object.keys(NECKS).map((k) => `${k}neck`), ...Object.keys(RINGS).map((k) => `${k}ring`), ...Object.keys(CAPES).map((k) => `${k}cape`)];
