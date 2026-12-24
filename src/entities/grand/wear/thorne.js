import { forge, met, tone, blend, lerp, ease, prof, smooth, wraps, ring, plume } from '../../forgeKit.js';
import { GRAIN, piece, trunk, dome, fingers, stand } from '../../regalia.js';
import { C, black, bloom, noise, step, vine, wrapT } from '../castleKit.js';
import { necklace } from '../trinkets.js';

/**
 * What Rosaline Thorne, the Red Huntress of Castle Sangrave, wears and leaves (src/data/sangraveGear.js): her hunting
 * leathers, the bow Briar Rose that she grew, the knife she prunes with and the rose she keeps under glass. Oxblood and
 * crimson with black briar over all of it, cut everywhere like petals. The roses were white once, and one or two are.
 */
const TAU = Math.PI * 2;
/** Black briar, living: lighter where the bark has caught the light. */
const CANE = { metal: false, lo: 0x161115, mid: 0x2b2126, hi: 0x5a4642 };
/** Oxblood gone dark with weather: the petals sewn on it are the bright thing about her. */
const HIDE = { lo: 0x2c0c10, mid: 0x511319, hi: 0x7a2228 };
const hide = (u, z, seed = 0, k = 1) => {
  const crease = Math.abs(wrapT(z + Math.sin(u * 0.5 + seed) * 1.3, 11) - 5.5) < 0.3 && noise(u, z, seed, 6, 14) > 0.62;
  return tone(crease ? HIDE.lo : noise(u, z, seed, 5, 15) > 0.82 ? 0x64191f : HIDE.mid, step(k));
};
const SOIL = [0x3a281c, 0x4e3828, 0x64493a];
/** Her white rose, as it was before she watered it, and the red coming up from the heart of it. */
const WHITE = [0xb83a48, 0xecdcd8, 0xffffff];

/** Crimson cloth in soft folds: `u` across it, `t` 0 at the top to 1 at the hem. */
const crimson = (u, t = 0.3, folds = 0.8) => {
  const f = Math.sin(u * folds + Math.sin(t * 5) * 0.8);
  return tone(f > 0.5 ? C.velvetMid : f < -0.72 ? 0x5e0e1e : C.velvet, step(1.08 - t * 0.2));
};

/** The skin of a petal: `q` -1 to 1 across it, `e` units in from its lip, `t` 0 at the root to 1 at the lip. */
const petal = (q, e, t, { edge = null, k = 1 } = {}) => {
  if (edge !== null && e < 1) return edge;
  if (e < (edge === null ? 1 : 2.1)) return tone(C.velvetHi, k);
  const v = Math.abs(q);
  if (v < 0.07 && t < 0.8) return tone(C.velvetLo, 1.1);
  if (v > 0.3 && v < 0.38 && t > 0.2 && t < 0.7) return tone(C.velvet, 0.8 * k);
  return tone(t < 0.36 ? C.velvetLo : t < 0.72 ? C.velvet : C.velvetMid, step((v > 0.7 ? 0.9 : 1.04) * k));
};

/** A thorn: from a root out along `dir`, `long` of it, leaning on along `lean`. */
function thorn(f, at, dir, long, r = 1, lean = [0, 0, 0], tip = CANE.hi) {
  const end = at.map((v, i) => v + dir[i] * long + lean[i] * long);
  const mid = at.map((v, i) => v + dir[i] * long * 0.5 + lean[i] * long * 0.24);
  f.tube([at, mid, end], [r, 0.25], (t) => (t > 0.66 ? tip : t > 0.3 ? 0x43322f : CANE.mid));
}

/** A cane wound round a limb, its thorns all turned outward. */
function wound(f, { r, z0, z1, turns, cx = 0, cy = 1, w = 1, long = 3.4, every = 1.1, phase = 0 }) {
  const R = typeof r === 'function' ? r : () => r;
  const at = (t) => { const a = phase + t * turns * TAU; return [cx + Math.cos(a) * R(t), cy + Math.sin(a) * R(t), lerp(z0, z1, t)]; };
  const n = Math.round(turns * 12);
  f.tube(Array.from({ length: n + 1 }, (_, i) => at(i / n)), w, (t, q, x, y, z, side) => tone(side > 0 ? CANE.hi : CANE.mid, wrapT(t * n * 0.5, 1) < 0.24 ? 0.8 : 1), { curve: false });
  for (let a = every * 0.4; a < turns * TAU; a += every) {
    const t = a / (turns * TAU);
    const [c, s] = [Math.cos(phase + a), Math.sin(phase + a)];
    thorn(f, at(t).map((v, i) => v + [c, s, 0][i] * w * 0.4), [c, s, 0], long, w * 0.95, [-s * 0.5, c * 0.5, 0.2]);
  }
}

const leather = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, [-22, 21], [-22, 28], [-10, 36]);
    // The hood: crimson, lined in black, its lip rolled back from her face.
    const open = (x, z, w = 9.6) => Math.hypot(x / w, (z - 8.6) / (z < 8.6 ? 16 : 9));
    dome(f, -9, 14, 30.8, 14.4, 15.8, 15.8, (p) => {
      const o = p.front ? open(p.u, p.z) : 9;
      if (o < 1) return null;
      if (o < 1.12) return C.clothLo;
      if (o < 1.3) return tone(C.velvetHi, o < 1.2 ? 1 : 0.86);
      if (p.z < -7.8) return C.clothLo;
      return crimson(p.ang * 15, 0.16 + Math.max(0, 14 - p.z) * 0.016);
    }, { core: C.clothLo, crown: 1.8, flare: (z) => (z < 6 ? (6 - z) * 0.014 : 0) });
    f.fill(-10, -19, -9, 10, -2, 18, (x, y, z) => (open(x, z, 9.4) < 1 ? 0 : null));
    // Its peak, fallen back behind her head.
    f.tube([[0, 4, 24], [0, 13, 26.6], [0, 19.4, 23.4], [0, 23, 16.4]], [8, 1.2], (t, q, x, y, z) => (t > 0.94 ? C.clothLo : crimson(x * 1.3 + 2, 0.16 + t * 0.4, 0.9)));
    // The wreath: two canes plaited round the brow, and the thorns of it standing like a crown.
    const round = (a, out, z) => [Math.sin(a) * (13.5 + out), -Math.cos(a) * (14.8 + out), z + Math.cos(a) * 1.4];
    for (const j of [0, 1]) vine(f, Array.from({ length: 29 }, (_, i) => { const a = (i / 28) * TAU; return round(a, 0.9 + Math.cos(a * 7 + j * Math.PI) * 0.7, 18.6 + Math.sin(a * 7 + j * Math.PI) * 1.5); }), 1.15, { ...CANE, every: 6.4, thorn: 2.6, seed: 2 + j * 3 });
    for (let i = 0; i < 9; i++) {
      const a = 0.3 + (i / 9) * TAU, [s, c] = [Math.sin(a), -Math.cos(a)];
      if (a > 4.7 && a < 5.8) continue;
      thorn(f, round(a, 0.6, 19.6), [s * 0.42, c * 0.42, 0.9], i % 2 ? 6.4 : 8.4, 1.3);
    }
    // The rose over her left temple, a bud beside it that has not opened.
    bloom(f, -11.6, -11.6, 18.8, 6.4, { to: [-0.6, -0.8, 0], leaves: 5, glow: true });
    bloom(f, -14.8, -4.6, 21.4, 2.9, { to: [-0.96, -0.28, 0], leaves: 3 });
    // A veil of black lace as far as the cheekbones, sheer enough to be looked through, its hem worked in scallops.
    f.fill(-10, -19, 4, 10, -8, 18.4, (x, y, z) => {
      const c = -15.3 + (x / 10) ** 2 * 2.4, foot = 6 + Math.abs(Math.sin(x * 0.72)) * 1.3;
      if (Math.abs(y - c) > 0.34 || z < foot || open(x, z) > 1.06) return null;
      if (z < foot + 0.7 || z > 16.2) return C.clothLo;
      const eye = Math.hypot((Math.abs(x) - 4.4) / 2.6, (z - 11) / 1.7);
      if (eye < 1) return null;
      return (Math.round(x * GRAIN.head) + Math.round(z * GRAIN.head)) & 1 || (z > 13.4 && noise(x, z, 0, 2.2, 5) > 0.66) ? C.clothLo : null;
    });
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 25, [-25, 25], [-40, 52]);
    // The tails first, that the coat may lie over them: petals, longest behind, none in front.
    const tails = (z0, long, a, b, off, k, skin) => trunk(f, z0, 1.6, (z) => a - z * 0.24, (z) => b - z * 0.14, (z) => b - z * 0.32, (p) => {
      const w = TAU / 8, j = Math.round((p.ang - off) / w), at = j * w + off, q = (p.ang - at) / (w * 0.5), far = Math.abs(at) / Math.PI;
      if (far < 0.17) return null;
      const reach = lerp(10, long, Math.min(1, far) ** 0.8), foot = -reach * (1 - 0.42 * Math.abs(q) ** 2.2);
      if (p.z < foot) return null;
      return skin(q, p.z - foot, 1 - (p.z - foot) / reach, k);
    }, { inner: 1.35, pow: 2.3 });
    tails(-34, 32, 16, 14.2, TAU / 16, 1, (q, e, t) => (e < 1 ? C.clothHi : black(q * 6, t, 0.95)));
    tails(-39, 38, 17.2, 15.4, 0, 1, (q, e, t) => petal(q, e, t));
    // The coat: oxblood, drawn in hard at the waist and laced in black from the belt to the breast.
    trunk(f, 0, 38, prof([0, 16.8], [9, 15], [24, 17.4], [34, 17.2], [38, 13.4]), prof([0, 15], [9, 13.4], [16, 14.8], [26, 17.4], [33, 15.6], [38, 11.6]), prof([0, 15], [10, 13.2], [26, 14.8], [38, 11.4]), (p) => {
      const ax = Math.abs(p.u), z = p.z;
      if (z < 6.6) return z < 1 || z > 5.7 ? C.clothHi : C.clothLo;
      if (p.front && ax < 2.4) { const v = wrapT(z, 4.4) / 4.4, w = (p.u + 2.4) / 4.8; return Math.abs(v - w) < 0.15 || Math.abs(v - 1 + w) < 0.15 ? C.clothLo : C.velvetHi; }
      if (p.front && ax < 3.6) return wrapT(z, 4.4) < 1.1 ? met(C.silverMid) : C.clothLo;
      if (!p.front && ax < 0.6) return C.clothLo;
      // Black let in under the arms, so the waist is smaller than it is.
      const side = 13.6 + Math.abs(z - 15) * 0.16;
      if (ax > side && ax < 24) return ax < side + 0.9 ? HIDE.hi : black(p.u, 0.3, 0.96, 0.7);
      const dart = 8.6 + (z - 12) ** 2 * 0.006;
      if (z < 26 && Math.abs(ax - dart) < 0.5) return HIDE.lo;
      return hide(p.u, z, 3, z > 27 ? 1.06 : 1);
    }, { core: HIDE.lo });
    // The collar: petals standing open round her throat, low where her chin is.
    const collar = (z0, tall, r0, out, n, off, k) => f.fill(-25, -25, z0, 25, 25, z0 + tall, (x, y, z) => {
      const a = Math.atan2(x, -y), w = TAU / n, j = Math.round((a - off) / w), q = (a - off - j * w) / (w * 0.5);
      const low = 0.44 + 0.56 * ease(0.45, 1.7, Math.abs(a)), h = tall * low * (1 - 0.46 * Math.abs(q) ** 2.6), e = z0 + h - z;
      if (e < 0) return null;
      const t = Math.max(0, z - z0) / tall, r = r0 + out * t ** 1.5 + (j & 1) * 0.7;
      return Math.abs(Math.hypot(x, y * 1.04) - r) > 0.85 ? null : petal(q, e, 1 - e / h, { k });
    });
    collar(32.4, 18, 12.4, 7.4, 7, TAU / 14, 0.9);
    collar(32, 13.6, 13.8, 8.4, 7, 0, 1.06);
    // Two canes of briar over the breast, and a rose where they meet.
    for (const k of [-1, 1]) vine(f, [[k * 15.6, -6.6, 36], [k * 10.4, -14.6, 32], [0, -18, 24], [-k * 9, -15.2, 14.6], [-k * 14.4, -9.6, 8]], 1.3, { ...CANE, every: 4.8, thorn: 2.8, out: [k * 0.24, -0.9, 0.3] });
    bloom(f, 0, -19.2, 24, 6, { leaves: 5, glow: true });
    // Her buckle: a bud in silver.
    f.block(0, -15, 3.3, 3.8, 1.5, 3.4, (x, y, z, e) => (e < 0.8 ? met(C.silverMid) : HIDE.lo), 1);
    bloom(f, 0, -16.6, 3.3, 2.2, { metal: true, cols: [C.silverLo, C.silverMid, C.silverHi] });
    return stand(f);
  }], ['back', () => {
    const f = piece(GRAIN.body, 20, [9, 26], [2, 44]);
    // More of it up her back, out of the belt.
    vine(f, [[-3, 14.6, 5], [3.4, 15.4, 12], [-2.6, 16.6, 20], [3, 17, 28], [-6, 16, 34], [-12.6, 13.4, 37]], 1.25, { ...CANE, every: 4.8, thorn: 3 });
    vine(f, [[4, 14.4, 6], [-3, 15.4, 13], [3.4, 16.6, 21], [0, 17, 29], [8, 16, 34], [13.6, 13, 36.4]], 1.1, { ...CANE, every: 5.2, thorn: 2.8, seed: 4 });
    bloom(f, 0.4, 18.4, 28.6, 4.4, { to: [0, 1, 0], leaves: 4 });
    bloom(f, -2.4, 17.6, 15.6, 2.6, { to: [0, 1, 0], leaves: 3 });
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-15, 25], [-22, 23], [-14, 27]);
    // Red petals lapped over each other from the neck down, each edged in black.
    const row = (top, low, r0, r1, off, k) => f.lathe(low, top, (z) => lerp(r1, r0, ((z - low) / (top - low)) ** 1.6), (z, a, q, x) => {
      const w = TAU / 5, j = wrapT(a + off, w) / w - 0.5, foot = low + (top - low) * 0.5 * Math.abs(j * 2) ** 2.4;
      if (x < -9 || z < foot || (q < 0.88 && z < low + 7)) return null;
      return petal(j * 2, z - foot, 1 - (z - foot) / (top - foot + 0.1), { edge: C.clothLo, k });
    }, { cx: 1, cy: 1 });
    row(6, -12, 12.8, 17.4, 0.2, 0.92);
    row(11.4, -5, 10.4, 17, 0.83, 1);
    row(16.4, 2.4, 5.4, 16.2, 0.2, 1.08);
    // What holds them: a calyx of black leather, a cane out of it that has started to climb.
    f.orb(1, 1, 15.6, 6, 6, 2.8, (dx, dy) => (wrapT(Math.atan2(dy, dx) * 0.955, 1) < 0.3 ? C.clothHi : C.clothLo));
    vine(f, [[6, -15.6, 4], [8.4, -11.4, 11], [6.4, -4, 17.6], [3, 3.4, 18.8], [5.4, 9, 20.4], [10.4, 9.4, 24]], 1.25, { ...CANE, every: 4.4, thorn: 3, out: [0.34, -0.3, 0.88] });
    bloom(f, 11, 9.2, 24.8, 2.8, { to: [0.5, 0, 0.86], leaves: 3 });
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, 17, [-16, 18], [-17, 8]);
    // A long glove of oxblood, seamed in black, its top turned back in petals.
    f.lathe(-14.8, 0.6, prof([-14.8, 9], [-11.6, 8.4], [-3, 9], [0.6, 9.9]), (z, a) => (z < -13.7 ? C.clothLo : Math.abs(wrapT(a + Math.PI / 2, Math.PI) - Math.PI / 2) > 1.5 ? C.clothLo : hide(a * 9, z, 5)), { cy: 1 });
    f.lathe(-1.4, 6.4, prof([-1.4, 9.8], [6.4, 13]), (z, a, q) => {
      const w = TAU / 6, j = wrapT(a, w) / w - 0.5, lip = 6.2 - 3.4 * Math.abs(j * 2) ** 2.4;
      return z > lip || q < 0.86 ? null : petal(j * 2, lip - z, 1 - (lip - z) / 7.6, { edge: C.clothLo });
    }, { cy: 1 });
    // Briar grown round it from the wrist to the elbow.
    wound(f, { r: (t) => 9.3 + t * 0.6, z0: -12.8, z1: -1, turns: 2.6, w: 1.05, long: 3.8, every: 1.06, phase: 0.4 });
    wound(f, { r: (t) => 9.1 + t * 0.6, z0: -4, z1: -13, turns: 1.4, w: 0.8, long: 2.4, every: 1.5, phase: 2.6 });
    bloom(f, 9.6, -4.4, -6.4, 2.7, { to: [0.86, -0.5, 0], leaves: 3 });
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 14, [-10, 13], [-17, 3]);
    // The glove; black at the tips of the fingers that take the string.
    fingers(f, (t, i, e) => (t > 0.76 && i < 3 ? C.clothLo : Math.abs(t - 0.34) < 0.045 ? C.clothLo : wrapT(t * 5 + i * 0.3, 1) < 0.13 ? HIDE.lo : tone(HIDE.mid, 1 + (i & 1) * 0.1 + (e < 0.3 ? 0.1 : 0))));
    f.lathe(-3, 0.6, 8.6, (z) => (Math.abs(z + 1.2) > 1.1 ? C.clothLo : HIDE.hi), { cy: 1 });
    for (const y of [-5, -0.6, 3.6]) thorn(f, [8.6, y, -4], [0.9, 0, 0.2], 3.2, 1.1);
    return stand(f);
  }]],
  legs: [['thigh', () => {
    const f = piece(GRAIN.body, [-13, 20], [-19, 13], [-30, 4]);
    // Black breeches, a panel of oxblood let in from the hip to the knee and laced along its edge.
    f.lathe(-28, 0, prof([-28, 9.9], [-10, 11], [0, 10.6]), (z, a) => {
      const u = wrapT(a + Math.PI * 0.42 + Math.PI, TAU) - Math.PI, w = 0.62 - Math.max(0, -z - 16) * 0.024, d = Math.abs(u) - w;
      if (Math.abs(d) < 0.055) return C.clothLo;
      if (d > 0 && d < 0.15) return C.clothHi;
      return d < 0 ? hide(u * 10, z, 8, 1.02) : black(a * 10, 0.4, 0.95, 0.7);
    }, { cx: 1, cy: 0.6 });
    // Cuttings on the belt, tied head down to dry: one is from before.
    f.tube([[-6, -11.4, 1.6], [2, -12.6, 0.4], [9.4, -9.6, 1], [12.4, -2, 1.6]], 1.1, C.clothLo);
    const cut = (x, y, long, r, cols) => {
      const z = -long;
      f.tube([[x, y, 0.4], [x + 0.6, y - 1.6, z * 0.5], [x + 0.2, y - 1.4, z]], 0.8, (t) => (t < 0.16 ? C.linen : wrapT(t * 5, 1) < 0.2 ? C.thornLo : C.thorn));
      for (const [t, s] of [[0.4, 1], [0.6, -1]]) f.tube([[x + 0.4, y - 1.5, z * t], [x + 0.4 + s * 2.4, y - 2, z * t - 1.4], [x + 0.4 + s * 4, y - 2, z * t - 3.8]], (q) => 1.5 * Math.sin(Math.PI * Math.min(1, q * 0.84 + 0.12)), C.thornHi, { flat: 0.5 });
      bloom(f, x + 0.2, y - 1.6, z - r * 0.5, r, { to: [0.2, -0.8, -0.56], cols });
    };
    cut(8.4, -11, 9.4, 3, [C.roseLo, C.rose, C.roseHi]);
    cut(13, -4.4, 12.4, 2.7, WHITE);
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-15, 17], [-18, 15], [-10, 11]);
    f.lathe(-9, 8, prof([-9, 9.4], [0, 10], [8, 9.8]), (z, a) => black(a * 10, 0.4, 0.95, 0.7), { cx: 1, cy: 0.4 });
    // A guard of oxblood for a knee that is often in the flower beds.
    f.orb(1, -5.2, -0.6, 8.2, 6.6, 7.4, (dx, dy, dz, x, y, z) => { const r = Math.hypot(dx, dz); return r > 0.88 ? C.clothLo : r > 0.76 ? HIDE.hi : Math.abs(x - 1) < 0.5 ? HIDE.lo : hide(x, z, 9, 1.04); }, 2.3);
    // The strap of thorns above it.
    f.lathe(5.4, 9, 10.3, (z) => (z < 6.2 || z > 8.2 ? C.clothLo : C.cloth), { cx: 1, cy: 0.4 });
    wound(f, { r: 10.7, z0: 6.8, z1: 7.8, turns: 1.05, cx: 1, cy: 0.4, w: 0.9, long: 3.4, every: 0.7 });
    return stand(f);
  }]],
  boots: [['knee', () => {
    const f = piece(GRAIN.limb, [-13, 15], [-15, 14], [-24, -1]);
    // Tall boots of oxblood, a black cuff turned down at the top, a strap at the ankle.
    f.lathe(-23, -3, prof([-23, 9.4], [-19, 9.2], [-11, 10.8], [-3, 10.4]), (z, a) => { const u = wrapT(a + Math.PI / 2 + Math.PI, TAU) - Math.PI; return Math.abs(Math.abs(u) - 1.7) < 0.05 ? HIDE.lo : Math.abs(u) < 0.06 ? HIDE.lo : hide(a * 10, z, 11); }, { cx: 1, cy: 0.4 });
    f.lathe(-9.6, -2.4, prof([-9.6, 12.4], [-4, 11.6], [-2.4, 11]), (z, a) => { const e = z + 9.4 - Math.max(0, 0.5 - Math.abs(wrapT(a + Math.PI / 2 + Math.PI, TAU) - Math.PI)) * 5; return e < 0 ? null : e < 0.9 ? C.velvetHi : z > -3.3 ? C.clothHi : black(a * 11, 0.3, 1, 0.5); }, { cx: 1, cy: 0.4 });
    f.lathe(-20.4, -17.4, 9.9, (z) => (z < -19.7 || z > -18.1 ? C.clothLo : C.cloth), { cx: 1, cy: 0.4 });
    f.block(10.8, -1, -18.9, 1.1, 2.4, 2.2, (x, y, z, e) => (e < 0.8 ? met(C.silverHi) : C.clothLo), 0.5);
    return stand(f);
  }], ['foot', () => {
    const f = piece(GRAIN.limb, [-13, 15], [-23, 22], [-9, 10]);
    f.fill(-9, -21, -8.2, 11, 10, 3, (x, y, z) => {
      const u = x - 1, w = y > -9 ? 8.4 : 8.4 * Math.sqrt(Math.max(0, 1 - ((-9 - y) / 11.4) ** 2.2)), h = y < -5 ? 1.6 + (y + 5) * 0.42 : 2.2;
      if (Math.abs(u) > w || z > h || (y > 5 && ((y - 5) / 5) ** 2 + (u / 8.6) ** 2 > 1)) return null;
      // The garden, still on the soles.
      if (z < -5.2 + noise(x, y, 0, 2.4, 31) * 1.7 - 0.6) return y > -1 && y < 3.4 && z < -6.6 ? null : SOIL[Math.floor(noise(x, y, z, 1.7, 32) * 3)];
      if (z < -4.4) return C.clothLo;
      if (y < -12.6 && Math.abs(y + 12.6) < 1) return C.clothLo;
      if (y < -12.6) return tone(C.cloth, 1 + (z > h - 2 ? 0.24 : 0));
      if (Math.abs(u) < 0.6 && y < 0) return HIDE.lo;
      return hide(y, z + x * 0.3, 12, 1.02);
    });
    // The spur: a cane that took at the heel.
    vine(f, [[1, 8, -1.6], [1, 12.6, -2], [1, 16.8, 1.4], [1.4, 16, 6]], 1.25, { ...CANE, every: 3.6, thorn: 3, out: [0, 0.96, 0.2] });
    bloom(f, 1.4, 15.8, 7.2, 1.9, { to: [0, 0.5, 0.86] });
    f.tube([[-7, 0, -5.6], [-10.4, -2, -6.4], [-12.4, -4.4, -7.6]], (t) => 1.6 * Math.sin(Math.PI * Math.min(1, t * 0.84 + 0.12)), C.thornHi, { flat: 0.6 });
    return stand(f);
  }]],
};

/* ------------------------------ what she hunts with ------------------------------ */

const weapons = {
  // Briar Rose: two canes grown round each other, thorns as long as a finger, a rose at the grip and one at each nock.
  thornebow() {
    const f = forge({ K: 2.2, x: [-25, 18], y: 11, z: [-66, 66] });
    const limb = [[1, 2], [3.4, 15], [-0.6, 32], [-9.4, 47], [-13.6, 56]];
    for (const k of [-1, 1]) {
      const P = smooth(limb.map(([x, z]) => [x, 0, z * k]), 12), n = P.length - 1;
      const twist = (i, j) => { const t = i / n, a = t * 13 + j * Math.PI, w = lerp(1.9, 0.6, t); return [P[i][0] + Math.cos(a) * w, Math.sin(a) * w * 0.9, P[i][2]]; };
      for (const j of [0, 1]) f.tube(P.map((_, i) => twist(i, j)), (t) => lerp(1.85, 0.85, t), (t, q, x, y, z, side) => tone(side * k > 0 ? blend(CANE.hi, 0x3a2a2c, 0.45) : j ? CANE.mid : 0x3e2e30, wrapT(t * 17, 1) < 0.14 ? 0.72 : 1), { curve: false });
      // The long thorns stand along the back of it, toward whatever it is pointed at.
      for (const [t, long] of [[0.2, 7.4], [0.33, 7], [0.46, 6.4], [0.58, 5.6], [0.7, 4.8], [0.82, 3.8]]) {
        const [x, , z] = P[Math.round(t * n)];
        thorn(f, [x + 1, 0, z], [0.86, 0, k * 0.5], long, 1.25, [0.1, 0, k * 0.34], C.rose);
      }
      for (const [t, s] of [[0.27, 1], [0.4, -1], [0.52, 1], [0.65, -1], [0.76, 1]]) { const [x, , z] = P[Math.round(t * n)]; thorn(f, [x, s, z], [0, s, 0], 3, 0.95, [-0.3, 0, k * 0.4]); }
      // Leaves, where it is still growing.
      for (const [t, dir, len] of [[0.25, 2.7, 7.4], [0.44, 2.2, 6.4], [0.62, 2.6, 5.4]]) { const [x, , z] = P[Math.round(t * n)]; plume(f, x - 0.6, z, k > 0 ? -dir * 0.42 : -Math.PI + dir * 0.42, len, 1.9, { lo: C.thornLo, mid: C.thorn, hi: C.thornHi, vein: C.thornHi }, { h: 0.55, bend: -k * 0.8 }); }
      const [nx, , nz] = P[n];
      bloom(f, nx - 0.6, 0, nz + k * 1.6, 3.6, { to: [-0.34, 0, k * 0.94], leaves: 4 });
      // The rose at the grip, open on both faces of it.
      bloom(f, 2.4, k * 2.6, 11.6, 5, { to: [0, k, 0], leaves: 5, glow: true });
      ring(f, k * 7, 2.7, C.clothHi, { cx: 1, w: 0.9 });
    }
    f.lathe(-7, 7, prof([-7, 2.5], [0, 2.95], [7, 2.5]), wraps.wind(C.ox, HIDE.lo, 2.5, 0.2), { cx: 1 });
    f.lathe(6, 17, prof([6, 3], [11, 3.4], [17, 2]), (z, a) => (wrapT(a * 0.955 + z * 0.12, 1) < 0.3 ? CANE.hi : CANE.mid), { cx: 2 });
    // The string: one long tendril.
    const s = [0, 54 * 0.015, -14.4 * 0.015];
    return f.done({ turn: true, whole: true, bowString: { top: s, bottom: [0, -s[1], s[2]], color: 0x7a9a58, glow: false } });
  },

  // The Pruning Knife: a hooked black blade, red along the inside of the hook.
  thornedagger() {
    const f = forge({ K: 3, x: [-13, 23], y: 7, z: [-22, 58] });
    const path = [[0, 8], [-1.8, 21], [-1.4, 34], [5, 45.6], [16, 47.6]];
    f.blade({ path, l: prof([0, 2.8], [0.4, 3.5], [0.74, 3.4], [1, 0]), r: prof([0, 2.8], [0.3, 3.8], [0.7, 4.8], [0.86, 3.4], [1, 0]), h: 1.7, bevel: (t, side) => (side > 0 ? 3.4 : 1.4) }, (p) => {
      if (p.side > 0) {
        if (p.d < 0.6) return met(0xff9a90);
        if (p.d < 1.9) return met(C.blood);
        if (p.d < 2.4) return met(C.bloodDeep);
      }
      if (p.side < 0 && p.d < 0.6) return met(C.ironHi);
      // One line scored down it, and the bloom of the forge along the back.
      if (p.side < 0 && p.d < 1.7) return met(C.ironMid);
      return met(p.side < 0 && p.d < 2.3 ? C.ironLo : p.t > 0.8 ? 0x2a2430 : C.iron);
    });
    // A rose thorn for a thumb rest.
    thorn(f, [-2.2, 0, 9.4], [-0.86, 0, 0.5], 7.6, 1.9, [0.1, 0, 0.1], C.rose);
    f.orb(0, 0, 8.4, 3.7, 2.8, 2.6, (dx, dy, dz) => met(Math.abs(dz) < 0.26 ? C.ironLo : dz > 0 ? C.ironHi : C.ironMid));
    f.lathe(-13, 6.6, (z) => 2.15 + Math.sin(((z + 13) / 19.6) * Math.PI) * 0.45, wraps.cross(0x2c3d26, C.thornLo, null, 4.4));
    for (const z of [-13, 6.4]) ring(f, z, 2.2, C.ironHi, { w: 0.9 });
    // The pommel, a bud shut in iron, and a red cord through it.
    f.orb(0, 0, -15.2, 3, 3, 3.6, (dx, dy, dz) => { const a = Math.atan2(dy, dx) + dz * 1.3; return wrapT(a * 0.955, 1) < 0.2 ? C.rose : met(wrapT(a * 0.955, 1) > 0.8 ? C.ironHi : C.ironMid); });
    return f.done({ whole: true });
  },
};

/** Rose Under Glass: a rose under a dome on a choker of black ribbon, with one petal left to drop. */
const thorneneck = (worn) => necklace(worn, (f) => {
  const base = (y0, y1, r, paint) => f.fill(-r, y0, -r, r, y1, r, (x, y, z) => { const d = Math.hypot(x, z); return d > r ? null : typeof paint === 'function' ? paint(d / r, Math.atan2(z, x)) : paint; });
  base(-17, -14.6, 10.6, (d, a) => met(d > 0.9 && wrapT(a * 2.55, 1) < 0.3 ? C.silverLo : C.silverMid));
  base(-14.6, -13, 9.4, (d) => (d > 0.9 ? met(C.silverHi) : C.cloth));
  // Her: stem, leaf and flower.
  f.tube([[0.6, -13, 0], [-0.8, -9, 0.4], [0, -4, 0]], 0.95, (t) => (wrapT(t * 3, 1) < 0.2 ? C.thornLo : C.thorn));
  for (const [s, y] of [[-1, -8.4], [1, -6.4]]) f.tube([[0, y, 0.3], [s * 2.6, y + 1.8, 0.8], [s * 5.2, y + 1.4, 1]], (t) => 1.6 * Math.sin(Math.PI * Math.min(1, t * 0.84 + 0.12)), C.thornHi, { flat: 1 });
  bloom(f, 0, 0, 0.6, 6, { to: [0, 0, 1], glow: true });
  // The petal it has not dropped, held by its corner; those it has lie round the foot.
  f.orb(4.8, -5.4, 2.6, 1.7, 2.6, 0.9, (dx, dy) => (dy < -0.5 ? C.roseHi : C.rose));
  f.tube([[3.8, -2.6, 2.2], [4.6, -4, 2.6]], 0.6, C.roseLo);
  for (const [x, z] of [[-4.6, 3.6], [2.4, 5.6], [-0.6, 6.4]]) f.orb(x, -12.5, z, 2, 0.7, 1.4, (dx) => (dx < -0.2 ? C.roseHi : C.rose));
  // The glass: its outline each way, a rib behind, and the light down one side of it.
  const R = (y) => (y < 2 ? 9 : 9 * Math.sqrt(Math.max(0, 1 - ((y - 2) / 9.4) ** 2)));
  f.fill(-10, -13, -10, 10, 11.6, 10, (x, y, z) => {
    const r = R(y), d = Math.hypot(x, z);
    if (d > r + 0.2 || d < r - 0.75) return null;
    if (Math.abs(z) < 0.75 || Math.abs(x) < 0.5 && z < 0) return met(0xbcd4e4);
    const a = Math.atan2(x, z);
    if (y < -11.8) return met(0x9ab4c8);
    return a < -0.62 && a > -0.86 && y > -8 && y < 6 ? met(0xffffff) : null;
  });
  f.orb(0, 11.8, 0, 2, 1.5, 2, met(C.silverHi));
  f.tube(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * TAU; return [Math.sin(a) * 2, 14.8 + Math.cos(a) * 2.2, 0]; }), 0.75, met(C.silverMid), { curve: false });
}, { top: 17, r: 1.75, link: (t, q, x, y, z) => (Math.abs(wrapT(t * 24, 1) - 0.5) < 0.06 ? C.clothHi : C.clothLo) });

const oxUnder = (x, y) => (y % 6 === 0 ? HIDE.lo : HIDE.mid);
const blackUnder = (x, y) => (y % 7 === 0 ? C.clothLo : C.cloth);
export const thorne = {
  regalia: { thorneset: leather },
  under: { thorneset: { helm: () => C.clothLo, body: oxUnder, arm: blackUnder, legs: blackUnder, boots: oxUnder, open: true } },
  cover: { thorneset: { skin: oxUnder, belt: (x, y, z, b) => (b ? C.silverMid : C.clothLo) } },
  weapons,
  necks: { thorneneck },
  trails: { thornedagger: { b: [0, 0, 0.16], t: [0, 0, 0.7], col: C.blood, hot: 0xffc0b8 } },
};
