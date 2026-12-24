/**
 * The gear of the Hellmaw, sculpted at the fine grain of forgeKit.js: black iron, blood-red hide, claw and horn, with
 * hellfire the red of blood in every crack of it.
 *
 * Forged from the demons' parts (src/data/catalog.js): Gaolbreaker (hellsword), the Skullbrand Hammer in one hand and in
 * two (hellhammer, hellhammer_twohand), the Soulcage Staff (hellstaff), the Hornspan Longbow (hellbow), Hookclaw
 * (helldagger) and the Fiendmask Shield (hellset).
 *
 * What Malzagoth, the Pit Tyrant, drops whole (src/data/pitSphinxGear.js): Hellcleave, the Broken Seal, Wingrend, the
 * Crown of the Pit and the Tyrant's Fang.
 */
import { hash3 } from '../engine/voxel.js';
import { forge, lit, met, tone, blend, lerp, ease, prof, line, track, wraps, ring, horn, flame, chain, poly, disc, any } from './forgeKit.js';
import { bow, claw, wrapT } from './forgedBeasts.js';
import { hammer } from './forgedHammers.js';

/** The pit's own colours. The iron is lifted off black: against the bag's dark ground a true black cannot be seen. */
export const PIT = {
  ironLo: 0x24212c, iron: 0x3d3a49, ironMid: 0x56526a, ironHi: 0x8a869c, edge: 0xdcd8e6,
  hornLo: 0x1a1318, horn: 0x34282c, hornHi: 0x6a5650, hornTip: 0xc8ae94,
  hideLo: 0x43101a, hide: 0x86202a, hideHi: 0xc04038, brand: 0x260a10,
  boneLo: 0x7a6248, bone: 0xc8b08a, boneHi: 0xf0e2c0,
  deep: 0x9a0a1c, red: 0xd8142c, fire: 0xff2a3c, hot: 0xff8a74, white: 0xffe8da,
};
const P = PIT;
export const FIRE = [P.red, P.fire, P.white];
export const noise = (x, y, z, s, seed) => hash3(Math.floor(x / s), Math.floor(y / s), Math.floor(z / s), seed);
/** Hellfire by heat, 0 at the skin to 1 at the core. */
export const burn = (h) => lit(h > 0.82 ? P.white : h > 0.6 ? P.hot : h > 0.3 ? P.fire : h > 0.12 ? P.red : P.deep);
export const HORN = (rings = 10, hot = 0) => (t, q, x, y, z, side) => {
  const f = (t * rings) % 1;
  if (t < 0.9 && f < 0.2) return t < hot ? burn(0.75 - (t / hot) * 0.55) : P.hornLo;
  const c = t < 0.55 ? blend(P.horn, P.hornHi, t / 0.55) : blend(P.hornHi, P.hornTip, (t - 0.55) / 0.4);
  return tone(c, (side > 0 ? 1.08 : 0.92) + (f > 0.8 ? 0.1 : 0));
};
export const CLAW = horn(P.hornLo, P.horn, P.hornTip, 0);
/** Beaten iron: hammer marks, a rust-red stain in the hollows. */
export const beaten = (x, y, z, k = 1) => {
  const n = noise(x, y, z, 2.6, 41);
  const c = n > 0.72 ? P.ironMid : n < 0.16 ? P.ironLo : P.iron;
  return met(tone(c, (0.92 + noise(x, y, z, 0.9, 42) * 0.18) * k));
};
/** The mark of the pit: a ring, a stroke down through it and a pair of horns, r across. */
export const mark = (u, v, r) => {
  const a = Math.abs(u) / r, b = v / r;
  return Math.abs(Math.hypot(a, b) - 1) < 0.17 || (a < 0.15 && b > -1.7 && b < 0.3) || (Math.abs(b - 0.3 - a * 0.9) < 0.18 && a < 0.62);
};
/** How near (a, s) lies to a crack that wanders along a blade. */
const crack = (a, s, at = 0) => Math.abs(s - at - Math.sin(a * 0.31) * 0.9 - Math.sin(a * 0.83 + 1) * 0.45);
/** A bolt head on both faces at (x, z). */
const bolt = (f, x, z, r = 1.1) => { const y = f.top(x, z); for (const k of [-1, 1]) f.orb(x, k * y, z, r, 0.9, r, (dx, dy, dz) => met(dx - dz < -0.3 ? P.edge : P.ironHi)); };
export const spike = (f, a, b, r) => f.tube([a, b], [r, 0.3], (t) => met(t > 0.7 ? P.edge : t > 0.3 ? P.ironHi : P.ironMid), { curve: false });

/**
 * A horned skull standing on z, looking out of both faces (y): brow, sockets full of hellfire, teeth. `s` is its size,
 * `iron` casts it instead of leaving it bone.
 */
export function skull(f, x, y, z, s, { iron = false, jaw = true, horns = 0, rise = 1, thick = 1 } = {}) {
  const c = iron ? [met(P.ironLo), met(P.ironMid), met(P.ironHi)] : [P.boneLo, P.bone, P.boneHi];
  f.orb(x, y, z, 4 * s, 3.4 * s * thick, 3.9 * s, (dx, dy, dz) => {
    if (Math.abs(dy) > 0.34) {
      const ex = Math.abs(dx) - 0.42, ez = dz + 0.1 - Math.abs(dx) * 0.34;
      if (Math.hypot(ex * 1.05, ez * 1.25) < 0.27) return burn(1 - Math.hypot(ex, ez) * 3.4);
      if (Math.hypot(ex * 1.05, ez * 1.25) < 0.37) return c[0];
      if (Math.abs(dx) < 0.13 && dz < -0.32 && dz > -0.66) return burn(0.3);
      if (Math.abs(dz - 0.24 - Math.abs(dx) * 0.3) < 0.09) return c[2];
    }
    return tone(c[1], 0.98 + dz * 0.16 + (hash3(Math.floor(dx * 6), Math.floor(dy * 6), Math.floor(dz * 6), 3) - 0.5) * 0.12);
  }, 2.3);
  // Upper teeth, and the jaw hanging under them with the fire showing between.
  const row = (zz, hz, up) => f.block(x, y, zz, 2.5 * s, 2.7 * s * thick, hz, (px, py, pz) => (wrapT((px - x) / s + 0.5, 1) < 0.24 || (up ? pz > zz + hz * 0.6 : pz < zz - hz * 0.5) ? c[0] : c[2]), 0.5);
  row(z - 3.9 * s, 1.1 * s, true);
  if (jaw) {
    f.block(x, y, z - 5.1 * s, 2.2 * s, 2 * s * thick, 0.6 * s, () => burn(0.7), 0.2);
    row(z - 6.3 * s, 1 * s, false);
    for (const k of [-1, 1]) f.tube([[x + k * 3 * s, y, z - 2.4 * s], [x + k * 3.1 * s, y, z - 5 * s], [x + k * 1.6 * s, y, z - 7.3 * s]], [1 * s, 0.9 * s], c[1]);
  }
  if (horns) for (const k of [-1, 1]) f.tube([[x + k * 3 * s, y, z + 1.6 * s], [x + k * (3 + horns * 0.7) * s, y, z + (1.6 + horns * 0.2 * rise) * s], [x + k * (3.4 + horns) * s, y, z + (1.6 + horns * 0.8 * rise) * s], [x + k * (2.4 + horns * 0.7) * s, y, z + (1.6 + horns * 1.45 * rise) * s]], [1.5 * s, 0.35], HORN(9, 0.3));
}

/** What the pit binds its weapons with, in the shape the shared forms ask for. */
const HELLKIT = {
  ring: P.ironHi, h: 1.9, bevel: 3,
  wrap: wraps.cross(P.hide, P.hideLo, met(P.ironHi), 4.8),
  haft: (z, ang) => {
    const c = crack(z * 1.3, ang * 2.2, 0);
    return c < 0.26 ? burn(0.62) : met(tone(wrapT(z, 9) < 0.7 ? P.ironLo : P.iron, 0.9 + noise(z, ang * 2, 0, 1.6, 4) * 0.3));
  },
  teeth: () => [() => 0, () => 0],
  skin: () => (p) => beaten(p.a, p.s, 0),
  // Three claws closed on a coal.
  pommel(f, z, s = 1) {
    f.orb(0, 0, z - 3 * s, 2.5 * s, 2.5 * s, 2.7 * s, (dx, dy, dz, x, y, q) => burn(noise(x, y, q, 1.1, 5) * 0.7 + 0.25));
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; f.tube([[Math.cos(a) * 1.6 * s, Math.sin(a) * 1.6 * s, z + 0.4], [Math.cos(a) * 3.2 * s, Math.sin(a) * 3.2 * s, z - 2.6 * s], [Math.cos(a) * 0.9 * s, Math.sin(a) * 0.9 * s, z - 7 * s]], [1.1 * s, 0.4], CLAW); }
  },
  // Two black horns root to root behind a plate of iron.
  guard(f, z, s = 1) {
    for (const k of [-1, 1]) f.tube([[k * 1.6 * s, 0, z], [k * 8 * s, 0, z - 1.2 * s], [k * 13 * s, 0, z + 2.6 * s], [k * 13.6 * s, 0, z + 9 * s]], [2.7 * s, 0.35], HORN(9, 0.4));
    f.block(0, 0, z, 4.4 * s, 3.2 * s, 2.9 * s, (x, y, q, e) => met(tone(e < 0.5 ? P.ironHi : P.ironMid, 0.9 + noise(x, y, q, 1.4, 6) * 0.2)), 1);
    f.face(-3.4 * s, z - 2.6 * s, 3.4 * s, z + 2.6 * s, (x, q) => (mark(x, q - z - 0.3 * s, 1.5 * s) ? burn(0.8) : null));
  },
  collar(f, z0, z1) { f.lathe(z0, z1, prof([z0, 2.4], [(z0 + z1) / 2, 3.8], [z1, 3]), (z, ang) => (wrapT(ang * 1.91, 1) < 0.2 ? met(P.ironLo) : met(P.ironMid))); },
};

/** Skin stretched torn between fingers of bone, for a wing: `pts` the finger ends from the root out. */
function web(f, root, tips, { y = 0, sag = 0.3, seed = 1 } = {}) {
  const pts = [root];
  tips.forEach((t, i) => { pts.push(t); const n = tips[i + 1]; if (n) pts.push([lerp((t[0] + n[0]) / 2, root[0], sag), lerp((t[1] + n[1]) / 2, root[1], sag)]); });
  const xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]);
  f.slab(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), poly(pts), 0.42, (d, yy, x, z) => {
    const r = Math.hypot(x - root[0], z - root[1]);
    // Torn along the hem, and holed here and there.
    if (d < 1.4 + noise(x, 0, z, 1.7, seed) * 2.2 && r > 7 && noise(x, 0, z, 1.7, seed + 1) > 0.5) return null;
    if (noise(x, 0, z, 2.6, seed + 2) > 0.94 && d > 1) return null;
    const vein = Math.abs(wrapT(Math.atan2(x - root[0], z - root[1]) * 9 + Math.sin(r * 0.5) * 0.3, 1) - 0.5) < 0.06;
    return vein ? P.hideLo : d < 0.7 ? P.hideHi : tone(blend(P.hide, P.hideHi, noise(x, 0, z, 3.4, seed + 3) * 0.5), 0.8 + d * 0.05);
  }, { cy: y });
}

export const FORGED_PIT = {
  // Gaolbreaker: a cleaving sword, broad toward the point, a crack of hellfire down the flat, claws bolted down its back.
  hellsword() {
    const f = forge({ x: 24, y: 8, z: [-19, 103] });
    const path = [[0, 13], [0, 50], [-1, 94]], at = track(path);
    f.blade({ path, l: prof([0, 3.4], [0.2, 4.2], [0.7, 5], [0.9, 5.2], [1, 1]), r: (t, a) => prof([0, 3.6], [0.25, 5.2], [0.74, 11], [0.86, 11], [1, 0])(t) - Math.max(0, hash3(Math.floor(a / 5), 2, 0, 8) - 0.78) * 5 * ease(0.2, 0.3, t), h: 2, bevel: 4, hollow: (p) => (crack(p.a, p.s, 0.6 + p.t * 1.6) < 0.9 && p.t > 0.06 && p.t < 0.9 ? 0.6 : 0) }, (p) => {
      const c = crack(p.a, p.s, 0.6 + p.t * 1.6);
      if (p.t > 0.05 && p.t < 0.91) {
        const w = 0.5 + 0.55 * Math.sin(p.t * Math.PI);
        if (c < w) return burn(1 - (c / w) * 0.75);
        if (c < w + 0.5) return P.ironLo;
        // Side cracks running out to the edge.
        const s = Math.abs(wrapT(p.a + p.s * 0.9 * p.side, 15) - 7.5);
        if (s < 0.32 && c < 4.4 * p.t + 1.4) return burn(0.4);
      }
      if (p.side > 0 && p.d < 3) return met(p.d < 0.6 ? 0xffffff : blend(P.edge, P.ironHi, p.d / 3));
      if (p.side > 0 && p.d < 3.5) return met(P.ironLo);
      return p.d < 0.7 ? met(P.ironHi) : beaten(p.a, p.s, 0);
    });
    // Three claws bolted along the back for teeth.
    for (const [t, l] of [[0.3, 9], [0.52, 10.4], [0.74, 11.6]]) {
      const q = at(t), x = q.x - 4;
      f.block(x + 0.6, 0, q.z, 2.4, 2.9, 2.7, (a, b, c, e) => met(e < 0.5 ? P.ironHi : P.ironMid), 0.8);
      claw(f, [[x, 0, q.z], [x - l * 0.62, 0, q.z + 1.6], [x - l * 0.9, 0, q.z + l * 0.9]], 2.3, P.hornLo, P.horn, P.hornTip);
      bolt(f, x + 0.8, q.z, 1);
    }
    f.lathe(-6, 9.4, (z) => 1.95 + Math.sin(((z + 6) / 15.4) * Math.PI) * 0.25, HELLKIT.wrap);
    ring(f, -5.6, 2, P.ironHi, { w: 0.9 }); ring(f, 9, 2, P.ironHi, { w: 0.9 });
    HELLKIT.pommel(f, -6.4, 0.95); HELLKIT.guard(f, 12.2, 1);
    return f.done();
  },

  // The Skullbrand Hammer: a horned skull of cast iron on one side of the haft, the branding face on the other.
  hellhammer: hammer(HELLKIT, (f) => {
    const Z = 44;
    // The neck of the head, square, banded.
    f.block(3, 0, Z, 9, 6.4, 6.8, (x, y, z, e) => (e < 0.6 ? met(P.ironHi) : Math.abs(x - 6) < 0.9 ? met(P.ironLo) : beaten(x, y, z)), 1.4);
    // The striking face: eight-sided, the mark of the pit standing out of it red hot.
    f.fill(10, -11, Z - 11, 21, 11, Z + 11, (x, y, z) => {
      const a = Math.atan2(y, z - Z), w = Math.PI / 4, r = Math.hypot(y, z - Z) * Math.cos((((a + w / 2) % w) + w) % w - w / 2);
      const R = x < 12 ? 7 + (x - 10) * 1.6 : x > 19.4 ? 9.4 : 10;
      if (r > R) return null;
      if (x > 19.4) return mark(y, z - Z, 4.6) ? burn(0.85) : r > 8.4 ? met(P.edge) : met(tone(P.ironMid, 0.9 + noise(x, y, z, 1.6, 6) * 0.2));
      return R - r < 0.9 && Math.abs(x - 15.6) < 0.8 ? met(P.ironLo) : wrapT(a + w / 2, w) < 0.1 ? met(P.ironHi) : beaten(x, y, z);
    });
    // The skull, seen from the side: brow, muzzle, a jaw full of iron teeth, looking the way the hammer swings back.
    f.orb(-8.4, 0, Z + 1.6, 8.6, 6.4, 8.2, (dx, dy, dz, x, y, z) => {
      const e = Math.hypot((x + 11.4) / 2.6, (z - Z - 2.4) / 2.2);
      if (Math.abs(dy) > 0.5 && e < 1) return burn(1.05 - e);
      if (Math.abs(dy) > 0.45 && e < 1.4) return met(P.ironLo);
      return Math.abs(z - Z - 5.6 - (x + 11.4) * -0.2) < 0.7 && x < -5 ? met(P.edge) : beaten(x, y, z, 1.15);
    }, 2.3);
    f.block(-15.4, 0, Z - 2.2, 4.8, 4.6, 3, (x, y, z, e) => (Math.hypot(x + 19, z - Z + 1.2) < 1.2 && Math.abs(y) > 1.2 ? burn(0.6) : e < 0.6 ? met(P.ironHi) : beaten(x, y, z, 1.12)), 1.2);
    // Fire between the teeth.
    f.block(-13.6, 0, Z - 5.6, 5, 3, 1.1, () => burn(0.75), 0.4);
    f.tube([[-3.6, 0, Z - 4], [-8, 0, Z - 8.6], [-15, 0, Z - 9], [-18.6, 0, Z - 7.6]], [2.8, 2], (t, q, x, y, z) => beaten(x, y, z, 1.1), { flat: 1.5 });
    for (const y of [-3.6, 3.6]) for (let i = 0; i < 5; i++) { const x = -18.6 + i * 2.5, l = i === 0 ? 4 : 2.6; spike(f, [x, y, Z - 4], [x, y, Z - 4 - l], 1); spike(f, [x + 1.2, y * 0.94, Z - 8], [x + 1.2, y * 0.94, Z - 8 + l * 0.9], 0.9); }
    // Its horns go back over the hammer.
    for (const y of [-1, 1]) f.tube([[-7, y * 4.6, Z + 7], [-9, y * 8, Z + 13], [-2, y * 9.4, Z + 20], [9, y * 8, Z + 21]], [2.7, 0.35], HORN(11, 0.35));
    claw(f, [[2, 0, Z + 6], [2.6, 0, Z + 12], [5.4, 0, Z + 17]], 2, P.hornLo, P.horn, P.hornTip);
    HELLKIT.collar(f, 28, 38);
  }),

  // The same in two hands: an anvil of black iron with the skull in the middle of it, a furnace mouth in each face.
  hellhammer_twohand() {
    const K = 2, Z = 90, f = forge({ K, x: 36, y: 19, z: [-20, 132] });
    f.lathe(-12, Z - 6, 2.3, HELLKIT.haft);
    for (const [a, c] of [[-9, 16], [30, 50]]) { f.lathe(a, c, 2.8, HELLKIT.wrap); ring(f, a, 2.6, P.ironHi); ring(f, c, 2.6, P.ironHi); }
    HELLKIT.pommel(f, -11, 1.15);
    f.fill(-26, -13, Z - 14, 26, 13, Z + 14, (x, y, z) => {
      const a = Math.abs(x), dz = Math.abs(z - Z), dy = Math.abs(y);
      const g = a < 7 ? 8.6 : a < 11 ? lerp(8.6, 11.6, (a - 7) / 4) : a > 23 ? 11.6 - (a - 23) * 0.8 : 11.6;
      if (a > 25 || dz > g || dy > g * 0.86 || dz + dy > g * 1.46) return null;
      if (a > 24) { const r = Math.hypot(y / 0.86, z - Z); return r < 7.4 ? burn(1.1 - r / 7.4) : met(r < 8.6 ? P.ironLo : P.edge); }
      const e = Math.min(g - dz, g * 0.86 - dy);
      if (Math.abs(a - 14) < 1.1 || Math.abs(a - 21.6) < 1.1) return e < 1 ? met(P.ironHi) : met(P.ironLo);
      const c = Math.abs(Math.sin(x * 0.4 + Math.sin(z * 0.5 + y * 0.5) * 1.1) * 2.6);
      return a > 12 && c < 0.24 ? burn(0.55) : dz + dy > g * 1.38 ? met(P.ironHi) : beaten(x, y, z);
    });
    for (const k of [-1, 1]) {
      for (const dz of [-8.4, 8.4]) for (const y of [-6.4, 6.4]) f.orb(k * 18, y * 1.36, Z + dz * 0.9, 1.5, 1.5, 1.5, met(P.ironHi));
      // Horns out of the crown, and fangs under each end.
      f.tube([[k * 9, 0, Z + 9], [k * 15, 0, Z + 15], [k * 18, 0, Z + 25], [k * 11, 0, Z + 36]], [3.7, 0.35], HORN(12, 0.35));
      for (const [x, l] of [[13, 9], [19, 7]]) claw(f, [[k * x, 0, Z - 10], [k * (x + 1), 0, Z - 10 - l * 0.6], [k * (x - 1), 0, Z - 10 - l]], 2, P.hornLo, P.horn, P.hornTip);
    }
    for (const y of [-1, 1]) skull(f, 0, y * 8, Z + 2, 1.9, { iron: false, thick: 0.62, horns: 0 });
    for (let i = 0; i < 3; i++) spike(f, [(i - 1) * 4.4, 0, Z + 8], [(i - 1) * 5.6, 0, Z + 16 + (i === 1 ? 4 : 0)], 1.7);
    f.lathe(Z - 18, Z - 7, prof([Z - 18, 2.6], [Z - 12, 4.6], [Z - 7, 5.4]), (z, ang) => met(wrapT(ang * 1.91, 1) < 0.2 ? P.ironLo : P.ironMid));
    return f.done({ size: (0.015 / K) * 0.88 });
  },

  // The Soulcage Staff: claws closed in a cage round a burning skull that looks where it is pointed.
  hellstaff() {
    const f = forge({ K: 2.2, x: 20, y: 18, z: [-32, 136] });
    f.lathe(-20, 92, 1.95, HELLKIT.haft);
    f.lathe(-7, 31, 2.35, HELLKIT.wrap);
    for (const z of [-7.4, 11.4, 31.4, 52, 55.4, 74]) ring(f, z, 2, P.ironHi, { w: 1 });
    f.tube([[0, 0, -19], [0, 0, -31]], [2.4, 0.35], CLAW, { curve: false }); ring(f, -20, 2.3, P.ironHi, { w: 1.5 });
    f.lathe(80, 93, prof([80, 2.3], [86, 3.4], [93, 5.2]), (z, ang) => (wrapT(ang * 1.91 + z * 0.06, 1) < 0.2 ? met(P.ironLo) : beaten(z, ang * 3, 0)));
    // The skull, alight from inside, in a bed of its own fire.
    f.orb(0, 0, 97, 6, 6, 5, (dx, dy, dz, x, y, z) => burn(noise(x, y, z, 1.6, 5) * 0.6 + 0.2));
    skull(f, 0, 0, 107, 1.45, { thick: 1.12 });
    for (const [x, y, h, s, l] of [[0, 0, 15, 1, 0], [-3.4, 1.4, 10, 2, -1.4], [3.4, -1.4, 11, 3, 1.4]]) flame(f, x, y, 111, h, 2.6, FIRE, { seed: s, lean: l });
    // Six claws, root down, and the hoops that hold them.
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + Math.PI / 6, c = Math.cos(a), s = Math.sin(a);
      f.tube([[c * 4, s * 4, 88], [c * 10.4, s * 10.4, 97], [c * 11.6, s * 11.6, 109], [c * 7.4, s * 7.4, 120], [c * 1.6, s * 1.6, 127]], [2, 0.4], (t, q, x, y, z, side) => (t > 0.12 && t < 0.6 && wrapT(t * 14, 1) < 0.2 ? P.hornLo : CLAW(t, q, x, y, z, side)));
      f.orb(c * 11.8, s * 11.8, 104, 1.5, 1.5, 1.7, met(P.ironHi));
    }
    f.lathe(103, 105.4, 12.3, (z, ang, q) => (q > 0.9 ? met(wrapT(ang * 7.64, 1) < 0.18 ? P.ironLo : P.ironHi) : null));
    for (const k of [-1, 1]) chain(f, [[k * 11.8, 0, 102], [k * 13.4, 0, 95], [k * 12, 0, 88]], P.ironHi, 1);
    return f.done({ whole: true });
  },

  // The Hornspan Longbow: two black horns set root to root, hellfire in the ridges of them, claws at the nocks.
  hellbow: bow(HELLKIT, {
    glowString: true, string: P.fire, limb: [[1, 4], [5, 18], [-2, 37], [-14, 54]], l: prof([0, 2.9], [0.4, 3], [0.8, 1.9], [1, 0.5]), r: prof([0, 2.9], [0.4, 3], [0.8, 1.9], [1, 0.5]),
    h: (t) => lerp(3, 1.1, t), bevel: 2.4,
    skin: (p) => {
      const f = wrapT(p.a, 3.5) / 3.5;
      if (p.t < 0.92 && f < 0.24) return p.t < 0.8 ? burn(0.8 - p.t * 0.6 - Math.abs(p.u) * 0.2) : P.hornLo;
      return tone(p.t < 0.5 ? blend(P.horn, P.hornHi, p.t * 2) : blend(P.hornHi, P.hornTip, (p.t - 0.5) * 2), (p.s > 0 ? 1.1 : 0.92) + (f > 0.8 ? 0.12 : 0));
    },
    extra: (f, at, b, k) => {
      claw(f, [[-12, 0, 50 * k], [-8, 0, 56 * k], [-10.6, 0, 59 * k]], 1.5, P.hornLo, P.horn, P.hornTip);
      for (const [t, l] of [[0.3, 7], [0.48, 6], [0.66, 4.6]]) { const q = at(t); claw(f, [[q.x + 2, 0, q.z], [q.x + l, 0, q.z + k * 1.4], [q.x + l + 1.6, 0, q.z + k * l * 0.8]], 1.4, P.hornLo, P.horn, P.hornTip); }
      f.lathe(k > 0 ? 7 : -12, k > 0 ? 12 : -7, 3.7, (z, ang) => (Math.abs(Math.abs(z) - 9.5) > 1.7 ? met(P.ironHi) : met(P.ironLo)), { cx: 1.6 });
    },
    riser: (f) => { f.block(3.4, 0, 0, 2.4, 3.2, 4.6, (x, y, z, e) => met(e < 0.5 ? P.ironHi : P.ironMid), 1); f.face(1.4, -4, 5.6, 4, (x, z) => (mark(x - 3.4, z + 0.4, 1.4) ? burn(0.8) : null)); },
  }),

  // Hookclaw: a Ravager's claw in a knuckle guard of iron, hellfire in the groove along its back.
  helldagger() {
    const f = forge({ K: 3, x: 22, y: 9, z: [-24, 56] });
    f.tube([[0, 0, 8], [-3.6, 0, 22], [-1.4, 0, 37], [9.6, 0, 50]], (t) => lerp(5, 0.3, t ** 1.25), (t, q, x, y, z, side) => {
      const rr = lerp(5, 0.3, t ** 1.25), off = Math.sign(side) * Math.sqrt(Math.max(0, (q * rr) ** 2 - y * y));
      if (off < -rr * 0.52 && t < 0.78 && Math.abs(y) < rr * 0.42) return burn(0.95 - t * 0.7);
      if (off < -rr * 0.36 && t < 0.8 && Math.abs(y) < rr * 0.62) return P.hornLo;
      if (off > rr * 0.7) return t > 0.1 ? P.hornTip : P.hornHi;
      return tone(blend(P.horn, P.hornHi, t * 0.9), 0.98 + (Math.sin(Math.atan2(y, off) * 9) > 0.5 ? -0.16 : 0.08) + (wrapT(t * 9, 1) < 0.12 ? -0.16 : 0));
    }, { flat: 0.74 });
    f.lathe(-5, 7.6, (z) => 1.85 + Math.sin(((z + 5) / 12.6) * Math.PI) * 0.3, HELLKIT.wrap);
    // The knuckle guard, spiked, bowed from guard to pommel.
    f.tube([[2, 0, 9], [9, 0, 8], [10, 0, 1], [7.6, 0, -5], [0, 0, -7]], [1.7, 1.4], (t, q, x, y, z) => beaten(x, y, z, 1.1), { flat: 1.3 });
    for (const [x, z] of [[9.6, 5.6], [10, 0.6], [8.6, -3.8]]) spike(f, [x, 0, z], [x + 4.4, 0, z + (z > 3 ? 1.6 : z > -2 ? 0 : -1.8)], 1.3);
    f.orb(0, 0, 9, 5.4, 4, 2.8, (dx, dy, dz, x, y, z) => (Math.abs(dz) < 0.2 ? met(P.ironLo) : beaten(x, y, z, 1.15)));
    f.tube([[-3, 0, 9], [-8, 0, 9], [-10.4, 0, 13]], [1.7, 0.4], CLAW);
    f.orb(0, 0, -7.4, 2.7, 2.7, 2.4, met(P.ironHi)); chain(f, [[0, 0, -8.4], [0.8, 0, -12], [-0.6, 0, -16]], P.ironHi, 1.15);
    return f.done({ whole: true });
  },

  /* ------------------------------ what the Pit Tyrant drops ------------------------------ */

  // Hellcleave: a slab of black iron as wide as a hand, one edge ground bright, the other broken into teeth.
  malzagothgreatsword() {
    const f = forge({ K: 2.2, x: 26, y: 10, z: [-32, 131] });
    const path = [[0, 14], [0, 126]], W = 8.6;
    // The teeth are breaks, none alike.
    const broken = (a) => { const k = Math.floor(a / 9), u = wrapT(a, 9) / 9, d = 2.6 + hash3(k, 4, 0, 6) * 3.6; return u < 0.62 ? -d * 0.5 * (1 - u / 0.62) : -d * ((u - 0.62) / 0.38); };
    f.blade({ path, curve: false, l: (t, a) => (t < 0.04 ? 5 : (t > 0.9 ? W * (1 - (t - 0.9) / 0.1) : W) + broken(a) * ease(0.05, 0.12, t) * (1 - ease(0.86, 0.92, t))) + (t > 0.9 ? 0 : 0.8), r: prof([0, 5], [0.05, W], [0.82, W + 1.6], [0.9, W], [1, 0]), h: 2.5, bevel: 3.6, hollow: (p) => (Math.abs(p.s) < 1.9 && p.t > 0.05 && p.t < 0.93 ? 1.1 : 0) }, (p) => {
      // The channel of hellfire down the middle, running uphill.
      if (p.t > 0.04 && p.t < 0.94) {
        const w = 1.9 * Math.min(1, (0.94 - p.t) * 9);
        const m = Math.abs(p.s) / w;
        if (m < 1) return burn(1.05 - m * 0.6 + (noise(p.s * 2, 0, p.a - Math.abs(p.s) * 3, 2.4, 7) - 0.5) * 0.7);
        if (m < 1.4) return met(P.ironLo);
        // The Tyrant's letters beside it.
        const g = Math.abs(p.s) - 3.6;
        if (Math.abs(g) < 1.05 && p.t > 0.1 && p.t < 0.8 && wrapT(p.a, 7) < 4.4) {
          const u = Math.floor((g + 1.05) / 0.7), v = Math.floor(wrapT(p.a, 7) / 1.1), k = Math.floor(p.a / 7) * 3 + (p.s > 0 ? 1 : 0);
          if (v === 1 || (u === 1 && v !== 3) || hash3(u, v, k, 9) > 0.72) return burn(0.45);
        }
      }
      if (p.side > 0 && p.d < 2.8) return met(p.d < 0.6 ? 0xffffff : blend(P.edge, P.ironHi, p.d / 2.8));
      if (p.side > 0 && p.d < 3.3) return met(P.ironLo);
      if (p.side < 0 && p.d < 1.1) return p.t > 0.08 && p.t < 0.86 && noise(p.a, 0, 0, 2, 5) > 0.5 ? burn(0.3) : met(P.ironHi);
      return beaten(p.a, p.s, 0);
    });
    f.lathe(-18, 7, (z) => 2.15 + Math.sin(((z + 18) / 25) * Math.PI) * 0.2, wraps.cross(P.hide, P.hideLo, met(P.ironHi), 5));
    for (const z of [-17.6, -6.4, 6.6]) ring(f, z, 2.1, P.ironHi, { w: 1 });
    // A guard of two black horns round a burning skull.
    for (const k of [-1, 1]) {
      f.tube([[k * 3, 0, 11], [k * 12, 0, 8], [k * 19, 0, 13], [k * 20, 0, 24]], [3.6, 0.4], HORN(12, 0.45));
      claw(f, [[k * 4, 0, 14], [k * 8.6, 0, 18], [k * 9.2, 0, 25]], 1.8, P.hornLo, P.horn, P.hornTip);
    }
    f.block(0, 0, 10, 6, 4, 3.6, (x, y, z, e) => met(e < 0.6 ? P.ironHi : P.ironMid), 1.2);
    skull(f, 0, 0, 14.6, 1.6, { thick: 1.1, jaw: false });
    HELLKIT.pommel(f, -18.6, 1.3);
    return f.done();
  },

  // The Broken Seal: a square of grey stone cut with holy letters, split by a crack hellfire shows through, on bone.
  malzagothmaul() {
    const K = 2, Z = 96, f = forge({ K, x: 34, y: 20, z: [-24, 130] });
    const STONE = [0x5e6070, 0x8a8c9a, 0xb4b6c0, 0xdcdde2], HOLY = 0xf4f8ff, BLUE = 0x9cc4ff;
    // Bone haft: two long bones end to end, knuckled where they meet.
    f.lathe(-14, Z - 8, (z) => 2.3 + Math.max(0, 1 - Math.abs(z - 40) / 5) * 1.5 + Math.max(0, 1 - Math.abs(z + 13) / 4) * 1.3, (z, ang) => tone(noise(z, ang * 2, 0, 3.4, 3) > 0.7 ? P.boneHi : P.bone, 0.9 + noise(z * 0.3, ang * 3, 0, 0.8, 4) * 0.16));
    f.lathe(-8, 18, 2.8, HELLKIT.wrap); f.lathe(52, 68, 2.8, HELLKIT.wrap);
    for (const z of [-8.4, 18.4, 36.6, 43.4, 51.6, 68.4]) ring(f, z, 2.6, P.ironHi, { w: 1.1 });
    f.orb(0, 0, -17, 4.2, 4, 3.6, (dx, dy, dz) => tone(P.boneHi, 0.95 + dz * 0.1 - (Math.abs(dx) < 0.14 ? 0.16 : 0)));
    const split = (y, z) => 3.4 + (z - Z) * 0.34 + Math.sin(z * 0.62 + y * 0.2) * 1.6 + Math.sin(z * 1.7) * 0.6;
    // Six holy letters, all posts and bars, in a cell 1 across and 1 high.
    const LETTERS = [
      (u, v) => Math.abs(u - 0.5) < 0.1 || Math.abs(v - 0.66) < 0.09,
      (u, v) => Math.abs(u - 0.22) < 0.1 || Math.abs(u - 0.78) < 0.1 || Math.abs(v - 0.5) < 0.09,
      (u, v) => Math.abs(Math.hypot((u - 0.5) * 1.1, (v - 0.64) * 1.2) - 0.3) < 0.1 || (Math.abs(u - 0.5) < 0.1 && v < 0.42),
      (u, v) => Math.abs(u - 0.22) < 0.1 || (Math.abs(v - 0.9) < 0.09 && u > 0.2) || (Math.abs(v - 0.5) < 0.09 && u > 0.2 && u < 0.7),
      (u, v) => Math.abs(Math.abs(u - 0.5) - v * 0.36) < 0.1 || Math.abs(v - 0.94) < 0.07,
      (u, v) => Math.abs(v - 0.08) < 0.08 || Math.abs(v - 0.92) < 0.08 || Math.abs(u - 0.5) < 0.1,
    ];
    const glyph = (u, v, k) => u > 0.08 && u < 0.92 && v > 0 && v < 1 && LETTERS[Math.floor(hash3(k, 5, 1, 21) * 6)](u, v);
    f.fill(-23, -14, Z - 15, 23, 14, Z + 15, (x, y, z) => {
      const ax = 21 - Math.abs(x), ay = 11 - Math.abs(y), az = 13 - Math.abs(z - Z);
      const chip = noise(x, y, z, 2.8, 11) * 1.5;
      const s = [ax, ay, az].sort((p, q) => p - q);
      if (s[0] < 0 || s[0] + s[1] < 1.2 + chip) return null;
      // The crack goes right through, wider at the top; hellfire in the bottom of it.
      const c = x - split(y, z), w = 0.7 + Math.max(0, z - Z + 6) * 0.08;
      if (Math.abs(c) < w) return s[0] < 1.7 ? 0 : burn(1 - (Math.abs(c) / w) * 0.4 - (s[0] < 2.4 ? 0.2 : 0));
      if (Math.abs(c) < w + 0.7 && s[0] < 1.2) return P.brand;
      // Letters, white where the crack has not come near, gone dead beside it.
      if (ay === s[0] && ay < 0.7) {
        const u = (x + 11.4) * (y > 0 ? -1 : 1) + (y > 0 ? 22.8 : 0), v = z - Z + 11, k = Math.floor(u / 5.7) + Math.floor(v / 11.2) * 9 + (y > 0 ? 40 : 0);
        if (u > 0 && u < 22.8 && v > 0 && v < 22.4 && glyph(wrapT(u, 5.7) / 5.2, wrapT(v, 11.2) / 9, k)) return x < split(y, z) - 3 ? lit(hash3(k, 0, 0, 4) > 0.3 ? HOLY : BLUE) : x > split(y, z) + 7 && hash3(k, 1, 0, 4) > 0.5 ? lit(BLUE) : STONE[0];
        if (Math.abs(z - Z + 0.2) < 0.4 || Math.abs(ax - 1.8) < 0.4 || Math.abs(az - 1.8) < 0.4) return STONE[0];
      }
      if (ax === s[0] && ax < 0.7 && Math.abs(Math.hypot(y, z - Z) - 6.4) < 0.8) return lit(x < 0 ? HOLY : P.red);
      return tone(STONE[s[1] < 1.9 + chip * 0.4 ? 3 : noise(x, y, z, 5, 12) > 0.6 ? 2 : 1], 0.92 + noise(x, y, z, 0.8, 13) * 0.14);
    });
    // Two bands of black iron, bolted, holding it together.
    for (const x of [-14, 13.6]) f.fill(x - 2.2, -13, Z - 15, x + 2.2, 13, Z + 15, (px, y, z) => {
      const ay = Math.abs(y), az = Math.abs(z - Z);
      if (ay > 12 || az > 14 || (ay < 10.6 && az < 12.6) || ay + az > 24.6) return null;
      return Math.abs(px - x) > 1.6 ? met(P.ironHi) : beaten(px, y, z);
    });
    for (const x of [-14, 13.6]) for (const dz of [-8, 0, 8]) for (const y of [-12, 12]) f.orb(x, y, Z + dz, 1.4, 1, 1.4, met(P.ironHi));
    for (const x of [-14, 13.6]) f.tube([[x, 0, Z + 13], [x * 1.04, 0, Z + 19], [x * 0.86, 0, Z + 25]], [2.4, 0.35], CLAW);
    f.lathe(Z - 23, Z - 12, prof([Z - 23, 2.8], [Z - 16, 5.2], [Z - 12, 6]), (z, ang) => (wrapT(ang * 1.91, 1) < 0.2 ? met(P.ironLo) : beaten(z, ang * 3, 0, 1.1)));
    chain(f, [[-12, 6, Z - 13], [-10, 5, Z - 24], [-5, 3, Z - 30], [0, 3, Z - 34]], P.ironHi, 1.2);
    return f.done({ whole: true, size: (0.015 / K) * 0.84 });
  },

  // Wingrend: two finger bones of the Tyrant's wing, hooked in claw, its own membrane torn behind them.
  malzagothbow: bow(HELLKIT, {
    whole: true,
    glowString: true, string: P.fire, grip: 6, limb: [[1, 4], [7, 17], [1, 36], [-13, 54]], l: prof([0, 3], [0.1, 2.1], [0.42, 1.9], [0.5, 2.9], [0.58, 1.8], [1, 0.8]), r: prof([0, 3], [0.1, 2.1], [0.42, 1.9], [0.5, 2.9], [0.58, 1.8], [1, 0.8]),
    h: (t) => lerp(2.6, 1.1, t) + Math.max(0, 1 - Math.abs(t - 0.5) * 12) * 0.9, bevel: 2,
    skin: (p) => (Math.abs(p.t - 0.5) < 0.05 ? P.hornLo : p.t > 0.8 ? blend(P.horn, P.hornTip, (p.t - 0.8) * 5) : tone(noise(p.a, p.s, 0, 2.6, 5) > 0.66 ? P.hideHi : P.hide, 0.8 + (p.s > 0 ? 0.24 : 0) + noise(p.a * 0.4, p.s, 0, 0.7, 6) * 0.16)),
    extra: (f, at, b, k) => {
      // The membrane, two sails to a limb, on ribs of their own.
      web(f, [5, 9 * k], [[17, 6 * k], [18.6, 19 * k], [14.6, 32 * k], [4, 41 * k]], { sag: 0.24, seed: 20 + k });
      for (const [a, c] of [[[17, 6 * k], 0.12], [[18.6, 19 * k], 0.2], [[14.6, 32 * k], 0.32]]) { const q = at(c); f.tube([[q.x, 0, q.z], [(q.x + a[0]) / 2 + 1, 0, (q.z + a[1]) / 2], [a[0] + 1, 0, a[1] + k]], [1.3, 0.35], (t) => (t > 0.72 ? blend(P.horn, P.hornTip, (t - 0.72) * 3.4) : P.hideLo)); }
      claw(f, [[-11, 0, 50 * k], [-5, 0, 57 * k], [-10.6, 0, 59.4 * k]], 1.9, P.hornLo, P.horn, P.hornTip);
      f.orb(4.4, 0, 27 * k, 0.1, 0.1, 0.1, P.horn);
      for (const [t, l] of [[0.5, 6]]) { const q = at(t); claw(f, [[q.x - 1, 0, q.z], [q.x - l * 0.8, 0, q.z + k * 2], [q.x - l, 0, q.z + k * 6]], 1.4, P.hornLo, P.horn, P.hornTip); }
    },
    riser: (f) => {
      f.orb(4, 0, 0, 4, 3.6, 5.2, (dx, dy, dz, x, y, z) => (crack(z * 2, y + dx * 3) < 0.4 ? burn(0.7) : beaten(x, y, z, 1.1)));
      for (const k of [-1, 1]) claw(f, [[4, 0, 4 * k], [9, 0, 5 * k], [11.6, 0, 1.4 * k]], 1.6, P.hornLo, P.horn, P.hornTip);
      f.orb(7.6, 0, 0, 1.7, 2.6, 1.9, (dx, dy, dz) => (Math.abs(dz) < 0.24 ? P.brand : burn(0.9 - Math.hypot(dx, dz) * 0.5)));
    },
  }),

  // The Crown of the Pit: iron links welded straight, the Tyrant's six horns bent in round a skull, his fire out of it.
  malzagothstaff() {
    const f = forge({ K: 2.2, x: 24, y: 20, z: [-34, 146] });
    // Links: each turned a quarter from the last, hellfire down the middle of them.
    f.lathe(-20, 92, 1.2, (z, ang, q) => burn(0.5 + noise(z, ang, 0, 2, 8) * 0.4));
    for (let i = 0; i < 19; i++) {
      const z = -18 + i * 5.9, turn = i & 1;
      f.fill(-3, -3, z - 4.6, 3, 3, z + 4.6, (x, y, q) => {
        const u = turn ? y : x, v = turn ? x : y, w = (q - z) / 4.4, d = Math.hypot(u / 2.7, w ** 3);
        return d < 1.02 && (Math.abs(u) > 1.3 || Math.abs(w) > 0.72) && Math.abs(v) < 1.25 ? met(tone(Math.abs(v) > 0.8 ? P.ironHi : P.ironMid, 0.9 + noise(x, y, q, 1, 9) * 0.2)) : null;
      });
    }
    f.lathe(-7, 31, 2.7, HELLKIT.wrap); for (const z of [-7.4, 11.4, 31.4]) ring(f, z, 2.4, P.ironHi, { w: 1 });
    f.tube([[0, 0, -19], [1, 0, -27], [-1.6, 0, -33]], [2.8, 0.35], CLAW); ring(f, -19.6, 2.6, P.ironHi, { w: 1.6 });
    // The crown: a band of iron with teeth, the mark on the front of it.
    f.lathe(86, 95, prof([86, 2.6], [90, 5.4], [95, 9]), (z, ang) => (wrapT(ang * 1.91, 1) < 0.16 ? met(P.ironLo) : beaten(z, ang * 4, 0, 1.1)));
    f.lathe(94, 98.6, 9.8, (z, ang, q) => (q < 0.7 ? burn(0.5 + noise(z, ang * 6, q * 9, 1.4, 5) * 0.5) : z > 97.8 || z < 94.8 ? met(P.ironHi) : wrapT(ang * 1.91 + 0.5, 1) < 0.24 ? burn(0.7) : met(P.ironMid)));
    skull(f, 0, 0, 107, 1.85, { thick: 1.16, horns: 0 });
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3, c = Math.cos(a), s = Math.sin(a), h = i % 3 === 0 ? 1.18 : 1;
      f.tube([[c * 8, s * 8, 95], [c * 14.6, s * 14.6, 104], [c * 15, s * 15, 95 + 22 * h], [c * 8.4, s * 8.4, 95 + 36 * h]], [3, 0.35], HORN(13, 0.42));
    }
    for (const [x, y, h, s, l] of [[0, 0, 26, 1, 0], [-4, 2, 17, 2, -2], [4, -2, 18, 3, 2], [1.4, 4, 14, 4, 1]]) flame(f, x, y, 113, h, 3.4, FIRE, { seed: s, lean: l });
    return f.done({ whole: true });
  },

  // Tyrant's Fang: one tooth as long as a forearm, black at the root, red at the point, a thread of fire up the inside.
  malzagothdagger() {
    const f = forge({ K: 3, x: 24, y: 10, z: [-22, 58] });
    f.tube([[-1, 0, 9], [-5, 0, 22], [-3, 0, 38], [8, 0, 54]], (t) => lerp(6.4, 0.3, t ** 1.35), (t, q, x, y, z, side) => {
      const rr = lerp(6.4, 0.3, t ** 1.35), off = Math.sign(side) * Math.sqrt(Math.max(0, (q * rr) ** 2 - y * y));
      if (off > rr * 0.56 && Math.abs(y) < rr * 0.26 && t < 0.86) return burn(1 - t * 0.6);
      if (off > rr * 0.44 && Math.abs(y) < rr * 0.42 && t < 0.88) return P.hornLo;
      const c = t < 0.4 ? blend(P.hornLo, P.horn, t * 2.5) : t < 0.7 ? blend(P.horn, P.hide, (t - 0.4) * 3.3) : blend(P.hide, 0xff6a5a, (t - 0.7) * 3);
      return tone(c, 0.96 + (Math.sin(Math.atan2(y, off) * 9) > 0.55 ? -0.14 : 0.08) * (1 - t) + (off < -rr * 0.6 ? 0.14 : 0));
    }, { flat: 0.72 });
    // The gum it came out in, and the iron that holds it.
    f.orb(-0.6, 0, 9.6, 7.2, 5.2, 4, (dx, dy, dz, x, y, z) => (dz > 0.2 && noise(x, y, z, 1.3, 5) > 0.35 ? P.hideHi : tone(P.hide, 0.8 + noise(x, y, z, 1, 6) * 0.3)));
    for (const [x, l] of [[-7, 9], [6, 8]]) claw(f, [[x * 0.8, 0, 9], [x * 1.5, 0, 11], [x * 1.4, 0, 10 + l]], 1.7, P.hornLo, P.horn, P.hornTip);
    f.lathe(5.6, 8.4, 3.2, met(P.ironHi));
    // A grip of chain, wound close.
    f.lathe(-6, 6.4, 1.9, met(P.ironLo));
    const coil = []; for (let i = 0; i <= 40; i++) { const a = i * 0.86; coil.push([Math.cos(a) * 1.9, Math.sin(a) * 1.9, -5.6 + i * 0.29]); }
    f.tube(coil, 0.95, (t) => met(wrapT(t * 26, 1) < 0.24 ? P.ironLo : wrapT(t * 13, 1) < 0.5 ? P.ironHi : P.ironMid));
    skull(f, 0, 0, -9.6, 0.92, { jaw: false, thick: 1.1, horns: 4.4 });
    return f.done();
  },
};

/** The Fiendmask Shield: a demon's face beaten in iron. Flat, face up on +y, its brow toward -z. */
export function fiendmaskShield() {
  const K = 2, f = forge({ K, x: 36, y: [-1, 17], z: [-40, 36] });
  // The outline: broad at the brow, drawn in at the cheek, down to a chin.
  const face = poly([[-20, -20], [-9, -25], [0, -23], [9, -25], [20, -20], [22, -6], [18, 8], [12, 20], [5, 27], [0, 29], [-5, 27], [-12, 20], [-18, 8], [-22, -6]]);
  const eyeAt = (x, z) => { const ax = Math.abs(x); return Math.hypot((ax - 9.4) / 5.6, (z + 5.4 + (ax - 9.4) * 0.42) / 2.7); };
  const mouth = (x, z) => Math.hypot(x / 11.4, (z - 12.6 + Math.abs(x) * 0.2) / 5.4);
  // The fill below goes up each column in turn, so the shape of a column is worked out once.
  const columns = new Map();
  const column = (x, z) => { const k = x * 4096 + z; let c = columns.get(k); if (!c) { const d = -face(x, z); columns.set(k, (c = { d, h: d > 0 ? relief(x, z, d) : 0 })); } return c; };
  const relief = (x, z, d = -face(x, z)) => {
    const ax = Math.abs(x);
    let h = 3 + 4.6 * Math.sqrt(Math.max(0, 1 - (x / 24) ** 2)) * Math.min(1, d / 9);
    // Brow, two heavy plates that meet over the nose; the nose; the cheeks.
    const brow = Math.abs(z + 11.6 + (ax - 9) * 0.42 - 0);
    if (ax < 19 && brow < 4) h += 3.4 * Math.sqrt(1 - (brow / 4) ** 2);
    if (ax < 3.6 && z > -9 && z < 5) h += (3.4 - ax * 0.7) * ease(-9, 3, z);
    if (Math.hypot((ax - 13) / 5, (z - 5) / 5) < 1) h += 2 * (1 - Math.hypot((ax - 13) / 5, (z - 5) / 5));
    if (eyeAt(x, z) < 1) h -= 3.4; if (mouth(x, z) < 1) h -= 3.6;
    return Math.max(1.4, h);
  };
  f.fill(-24, 0, -27, 24, 16, 31, (x, y, z) => {
    const { d, h } = column(x, z);
    if (d <= 0 || y > h) return null;
    const skin = h - y < 0.9, e = eyeAt(x, z), m = mouth(x, z);
    if (!skin) return met(P.ironLo);
    if (e < 1) return burn(1.15 - e * 0.8);
    if (m < 1) return burn(1 - m * 0.75 + (noise(x, 0, z, 1.6, 7) - 0.5) * 0.4);
    if (e < 1.3 || m < 1.16) return met(P.ironLo);
    if (d < 1.7) return met(d < 0.7 ? P.edge : P.ironHi);
    if (d < 2.3) return met(P.ironLo);
    // Seams between the plates.
    const ax = Math.abs(x);
    if (Math.abs(x) < 0.5 && z < -9) return met(P.ironLo);
    if (Math.abs(z + 15.8 + (ax - 9) * 0.42) < 0.5 || Math.abs(ax - 16.6 + z * 0.12) < 0.42 && z > -3) return met(P.ironLo);
    if (Math.hypot(x, z + 19.4) < 4 && mark(x, -(z + 19.6), 1.9)) return burn(0.7);
    return beaten(x, h, z, 0.96 + Math.min(0.26, h * 0.022));
  });
  // Bolts along the brow and the cheeks.
  for (const k of [-1, 1]) for (const [x, z] of [[5, -13.4], [10.6, -11.4], [16, -8.6], [19, 0], [15.6, 11], [10, 21]]) { const y = relief(k * x, z); f.orb(k * x, y, z, 1.5, 1.2, 1.5, (dx, dy, dz) => met(dx + dz < -0.3 ? P.edge : P.ironHi)); }
  // Fangs: a row down from the lip, a row up from the chin, and tusks at the corners.
  for (const k of [-1, 1]) {
    for (const [x, l] of [[2, 5.4], [5.4, 6.4], [8.6, 5]]) f.tube([[k * x, 6.4, 7.6 + x * -0.1], [k * x, 8, 8 + l]], [1.4, 0.35], (t) => blend(P.bone, P.boneHi, t), { curve: false });
    for (const [x, l] of [[3.6, 4.4], [7, 4]]) f.tube([[k * x, 6, 18.6 - x * 0.1], [k * x, 7.6, 18.4 - l]], [1.3, 0.35], (t) => blend(P.bone, P.boneHi, t), { curve: false });
    f.tube([[k * 11, 6, 17], [k * 13.4, 8.6, 11], [k * 12, 9.4, 3]], [2.2, 0.35], horn(P.boneLo, P.bone, P.boneHi, 5));
    // The rim's lower edge is fanged too.
    for (const [x, z] of [[16.4, 13], [12, 21], [6, 27]]) claw(f, [[k * (x - 1), 2, z - 1], [k * (x + 2.6), 2.4, z + 2.4], [k * (x + 3), 2.6, z + 6.6]], 1.7, P.hornLo, P.horn, P.hornTip);
    // Two black horns curling out past the rim.
    f.tube([[k * 14, 5, -18], [k * 23, 7, -23], [k * 31, 8, -20], [k * 33, 8, -30], [k * 26, 7, -38]], [4, 0.4], HORN(16, 0.3));
  }
  // The back: red hide riveted to the iron, and two straps.
  f.fill(-24, -1, -27, 24, 1, 31, (x, y, z) => { const d = -face(x, z); return d <= 0 ? null : y < 0 ? 0 : d < 2 ? met(P.ironMid) : d < 3.4 ? (wrapT(x + z, 4) < 1 ? met(P.edge) : P.hideLo) : noise(x, 0, z, 3, 27) > 0.7 ? P.hideHi : P.hide; });
  for (const k of [-1, 1]) f.tube([[k * 7, 0.6, 6], [k * 7, -0.8, 0], [k * 7, 0.6, -6]], 1.3, P.horn);
  const r = f.done();
  r.oy += 2 * K;
  return r;
}
