import { hash3 } from '../../../engine/voxel.js';
import { forge, lit, met, tone, lerp, prof, ring, wraps } from '../../forgeKit.js';
import { GRAIN, piece, trunk, dome, fingers, stand } from '../../regalia.js';
import { C, noise, wrapT } from '../castleKit.js';
import { necklace } from '../trinkets.js';
import { links } from './moon.js';

/**
 * What comes of Noctharyx, the fiend on the belfry of Castle Sangrave (src/data/sangraveGear.js): the Belfry
 * Stone-Plate, the great bell on a haft and the clapper out of it. Grey stone cut like muscle and lichened where the
 * rain lies, slate for the wings, and bronze gone green.
 */
const TAU = Math.PI * 2;
const { abs, hypot, atan2, cos, sin, floor, max, min, PI } = Math;
const STONE = { deep: 0x25222b, lo: C.stoneLo, base: C.stone, mid: 0x86818e, hi: 0xaea9b5 };
const SLATE = { lo: 0x242935, base: 0x394050, mid: 0x4e576a, hi: 0x76819a };
const GREEN = { lo: C.bronzeLo, base: C.bronze, hi: 0x86c6a6, worn: C.bronzeHi, bright: 0xe6c47e };
const LICHEN = [C.lichen, 0xb2bd74];
const MOSS = [0x45552f, C.moss, 0x7a8f4c];
const FANG = [0x9a9390, 0xd8d2c8];
const EYE = [0xff9a3c, 0xffd27a, 0xfff4cc];

/** Dressed stone, in broad blocks of two or three tones. */
const rock = (x, y, z, k = 1) => { const n = noise(x, y, z, 4.6, 51); return tone(n > 0.82 ? STONE.mid : n < 0.13 ? 0x625d69 : STONE.base, k); };
/** The same with lichen on it, wherever the wet would lie. */
const old = (x, y, z, k = 1) => (noise(x, y, z, 5.2, 52) > 0.86 && noise(x, y, z, 1.5, 53) > 0.3 ? LICHEN[noise(x, y, z, 1.5, 54) > 0.7 ? 1 : 0] : rock(x, y, z, k));
/** For an `orb`: a swelling of stone, pale along the top and dark under it. */
const carved = (k = 1, skin = rock) => (dx, dy, dz, x, y, z) => (dz > 0.62 ? tone(STONE.hi, k) : dz < -0.56 ? tone(STONE.lo, k) : skin(x, y, z, k));
/** Old bronze: green in the hollows, streaked where the rain ran down it, `edge` in from where hands wear it. */
const bronze = (u, z, edge = 9, k = 1) => {
  if (edge < 0.9) return met(tone(GREEN.bright, k));
  if (edge < 1.7) return met(tone(GREEN.worn, k));
  const n = hash3(floor(u / 2.6), floor(z / 9), 0, 55);
  return met(tone(n > 0.78 ? GREEN.hi : n < 0.2 ? GREEN.lo : GREEN.base, k));
};
/** A band of it round a limb, for `lathe`: bright at both lips, a stud every so often. */
const band = (z0, z1, studs = 8) => (z, a) => {
  const e = min(z - z0, z1 - z);
  return e > 1 && abs(z - (z0 + z1) / 2) < 0.9 && wrapT(a / TAU * studs, 1) < 0.24 ? met(GREEN.bright) : bronze(a * 10, z, e + 0.2);
};
/** Moss, in a cushion. */
const moss = (f, x, y, z, r, h = 0.6) => f.orb(x, y, z, r, r, r * h, (dx, dy, dz, px, py) => MOSS[dz > 0.5 ? 2 : noise(px, py, 0, 1.4, 56) > 0.6 ? 2 : dz < -0.2 ? 0 : 1]);

/**
 * A folded wing laid out flat from its wrist, `u` across it and `v` up: four or five long fingers going down from there at
 * the angles `at` (0 is straight down) and the lengths `long`, with the skin hung between them. Null off the wing.
 */
const FOLD = { at: [-1.02, -0.5, 0, 0.5, 1.02], long: [21, 29, 33, 30, 22], wide: 1.7, dip: 0.2 };
function wing(u, v, { at, long, wide, dip } = FOLD) {
  const r = hypot(u, v), a = atan2(u, -v), n = at.length - 1;
  if (a < at[0] - 0.14 || a > at[n] + 0.14) return null;
  let i = 0;
  while (i < n - 1 && a > at[i + 1]) i++;
  const s = min(1, max(0, (a - at[i]) / (at[i + 1] - at[i]))), near = s < 0.5 ? i : i + 1, t = r / long[near];
  const off = abs(a - at[near]) * r / (wide * (1.12 - t * 0.62));
  if (off < 1 && t < 1) return { bone: 1 - off * off, t, e: 9 };
  const l = lerp(long[i], long[i + 1], s) * (1 - dip * sin(PI * s));
  return r < l && a > at[0] && a < at[n] ? { bone: 0, t: r / l, e: l - r, s } : null;
}
/** What it is made of: bone of stone, skin of slate, thin and paler toward the edge. */
const winged = (w, x, y, z) => (w.bone ? (w.t > 0.9 ? FANG[0] : w.bone > 0.7 ? STONE.hi : rock(x, y, z, 1.04)) : w.e < 1.1 ? SLATE.hi : abs(w.s - 0.5) < 0.07 && w.t > 0.4 ? SLATE.lo : w.t > 0.72 ? SLATE.mid : SLATE.base);

/* ------------------------------ the Belfry Stone-Plate ------------------------------ */

const plate = {
  helm: [['head', () => {
    const f = piece(1.4, 29, [-32, 27], [-17, 42]);
    // The block it is all cut from: a heavy skull, open at the mouth, the nape flared out over the collar.
    const gape = (ax, z) => hypot(ax / 8.8, (z - 7) / (z < 7 ? 8.6 : 7.6));
    dome(f, -8, 15, 31, 14.8, 15, 16.4, (p) => (p.front && gape(abs(p.x), p.z) < 1 ? null : p.z < -6.6 ? STONE.lo : old(p.x, p.y, p.z)), { pow: 2.5, core: STONE.deep, flare: (z) => max(0, 2 - z) * 0.016 });
    f.fill(-9, -20, -2, 9, -6, 15, (x, y, z) => (gape(abs(x), z) < 1 ? 0 : null));
    // Whoever is inside, looking out.
    for (const k of [-1, 1]) f.orb(k * 4.2, -13.8, 10.4, 1.7, 1, 0.9, (dx) => lit(abs(dx) < 0.4 ? EYE[2] : EYE[1]));
    // The lip drawn up over the mouth, and the nose wrinkled on top of that.
    f.tube([[-11, -12.6, 2], [-10, -16.6, 10], [-5.6, -20.4, 15], [0, -21.6, 16], [5.6, -20.4, 15], [10, -16.6, 10], [11, -12.6, 2]], 2.5, (t, q, x, y, z) => rock(x, y, z, z > 14 ? 1.12 : 0.98));
    f.orb(0, -21.6, 19.2, 5, 3.6, 3, carved(1.06));
    for (const k of [-1, 1]) {
      f.orb(k * 3.8, -22, 18.6, 2.5, 2.9, 2.4, carved(1.1));
      f.orb(k * 2.4, -24.6, 18, 1.15, 1.2, 1, STONE.deep);
      f.tube([[0, -19.8, 22.6], [k * 4, -18.8, 21.8], [k * 7.4, -15.6, 18.6]], 1.25, STONE.hi);
      f.orb(k * 11.6, -12, 14.4, 3.8, 4.4, 3.4, carved(1.04));
      // An eye in a deep socket, and the brow pulled down over it.
      f.orb(k * 7, -15, 21.6, 4.3, 3, 3.1, STONE.deep);
      f.orb(k * 6.9, -17.5, 21.5, 2.9, 1.2, 1.25, (dx, dy, dz) => lit(hypot(dx, dz) < 0.45 ? EYE[2] : dz > -0.2 ? EYE[1] : EYE[0]));
      f.tube([[k * 1.2, -20.4, 23.4], [k * 7, -19.2, 25.8], [k * 14, -12, 29.4]], [2.9, 1.7], (t, q, x, y, z) => (q > 0.5 && z > 25 ? STONE.hi : rock(x, y, z, 1.05)));
      // Fangs: long ones from the lip, tusks up out of the jaw.
      f.tube([[k * 6.4, -19.6, 13.6], [k * 6.9, -20.6, 9], [k * 6.2, -20, 4.6]], [1.8, 0.35], (t) => FANG[t > 0.3 ? 1 : 0]);
      f.tube([[k * 2.5, -21, 14], [k * 2.5, -21.2, 10.6]], [1.35, 0.4], FANG[1], { curve: false });
      f.tube([[k * 8, -18.6, -2], [k * 9.2, -20.8, 3], [k * 8.4, -20.8, 8]], [2.1, 0.35], (t) => FANG[t > 0.3 ? 1 : 0]);
      f.tube([[k * 4, -21.6, -2.4], [k * 4.2, -22.2, 1.6]], [1.35, 0.4], FANG[1], { curve: false });
      // Ears, laid back flat.
      f.tube([[k * 13.4, 4, 9], [k * 18.4, 12, 9.4], [k * 20.6, 23, 13.6]], (t) => lerp(3.8, 0.4, t ** 1.2), (t, q, x, y, z) => (t > 0.8 ? STONE.hi : rock(x, y, z, 0.98)), { flat: 0.6 });
      // Horns, curled as a ram's are.
      f.tube([[k * 7.6, 1, 27], [k * 13, 4, 34], [k * 19.6, 8.4, 35], [k * 23.8, 11, 28], [k * 23, 8, 19.6], [k * 20.6, 1.6, 16.6], [k * 21, -5, 19.6], [k * 23, -7.6, 25]], prof([0, 5], [0.55, 3.7], [1, 0.5]), (t, q) => (t > 0.9 ? 0xe2dcd2 : wrapT(t * 15, 1) < 0.26 ? STONE.lo : q > 0.6 && wrapT(t * 15, 1) > 0.76 ? 0xc6c0bc : 0x918b92));
    }
    // The jaw, jutting, and the tongue out over it.
    f.tube([[-13, -6, 5], [-11.4, -14, -1.6], [-6.4, -21.2, -4], [0, -23.4, -4.6], [6.4, -21.2, -4], [11.4, -14, -1.6], [13, -6, 5]], 3.1, (t, q, x, y, z) => (z > -2.6 && abs(x) < 11 ? STONE.hi : old(x, y, z, 0.96)));
    f.tube([[0, -10, 1], [0, -19, 0.6], [0, -26, -0.6], [0.4, -29.2, -5], [0.8, -29, -10.6], [0.6, -27.8, -14]], prof([0, 3.4], [0.7, 3.2], [0.92, 2.1], [1, 0.8]), (t, q, x) => (abs(x - 0.4) < 0.5 ? 0x5e3a44 : abs(x) > 2.4 ? 0xb07a80 : 0x94606a), { flat: 0.66 });
    // Bronze round the brow, and a row of broken spines from there to the nape.
    const r = (z) => max(0.1, 1 - ((z - 15) / 16) ** 2) ** 0.5;
    trunk(f, 25.4, 29, (z) => 14.8 * r(z) + 1.5, (z) => 15 * r(z) + 1.7, (z) => 16.4 * r(z) + 1.5, (p) => { const e = min(p.z - 25.4, 29 - p.z); return e > 0.9 && wrapT(p.u, 5) < 1.7 ? met(GREEN.bright) : bronze(p.u, p.z, e + 0.3); }, { pow: 2.5, inner: 2.6 });
    for (let i = 0; i < 6; i++) { const a = -0.1 + i * 0.36, y = sin(a) * 15.4, z = 14 + cos(a) * 16, l = i === 2 ? 2.4 : 5.4 - i * 0.3; f.tube([[0, y, z], [0, y + sin(a + 0.4) * l, z + cos(a + 0.4) * l]], [2.4, i === 2 ? 1.9 : 0.5], (t, q, x, Y, Z) => (t > 0.7 ? STONE.hi : rock(x, Y, Z, 1.02)), { curve: false }); }
    moss(f, 5.4, 12, 25, 3.4); moss(f, -7, 14.6, 17, 3); moss(f, 3, 17, 7, 2.8);
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(1.15, 24, [-28, 19], [-15, 46]);
    // The trunk, cut like a chest: the breast, the ribs under it and the belly.
    trunk(f, 0, 39, prof([0, 16], [9, 15.2], [24, 17.2], [33, 17.6], [39, 13]), prof([0, 14.2], [9, 13], [20, 13.6], [30, 14.8], [39, 11.6]), prof([0, 14.2], [9, 13.2], [26, 14.6], [39, 11.4]), (p) => {
      if (p.z > 8.8) return p.front && abs(p.x) < 0.6 ? STONE.lo : old(p.x, p.y, p.z, 0.94);
      const e = min(p.z, 8.8 - p.z);
      return e > 2.4 && wrapT(p.u + 2.6, 5.2) < 2 ? met(GREEN.bright) : e > 1.6 && e < 2.4 ? met(GREEN.lo) : bronze(p.u, p.z, e);
    }, { core: STONE.deep });
    for (const k of [-1, 1]) {
      f.orb(k * 7.8, -11.8, 29, 8.4, 5.6, 6.6, carved(1.04, old), 2.5);
      for (let i = 0; i < 4; i++) f.tube([[k * 16.2, -2, 23.4 - i * 3.7], [k * 13.6, -10, 22 - i * 3.7], [k * 7.4, -13.8, 19.6 - i * 3.7]], [1.9, 1.3], (t, q, x, y, z) => (z > lerp(23.4, 19.6, t) - i * 3.7 + 0.5 ? STONE.hi : rock(x, y, z, 1.08)));
      // The great muscles up to the neck, and what has grown on them.
      f.tube([[k * 4, 2, 41.6], [k * 11, 1.4, 41], [k * 17, 0, 36.4]], [4.4, 4], (t, q, x, y, z) => old(x, y, z, 1.02));
      moss(f, k * 12.4, -3.6, 42.4, 3.8); moss(f, k * 15.6, 4, 40, 3.4); moss(f, k * 7.4, 5.4, 43, 3); moss(f, k * 15.4, -8.4, 36.4, 2.6);
      // The chain it hangs by.
      links(f, [[k * 15.4, -9, 38.4], [k * 10.4, -17.4, 34], [k * 5, -20, 29.6], [k * 1, -20.8, 27.4]], 2.3, { cols: { lo: GREEN.lo, mid: GREEN.worn, hi: GREEN.bright } });
    }
    // The bell, cracked, at the middle of it all.
    const bell = prof([9.6, 7.6], [11.4, 6.9], [14, 5.7], [20, 4.9], [23.6, 4.1], [25.4, 1.8]);
    f.lathe(9.6, 25.4, bell, (z, a, q) => {
      if (z < 12 && q < 0.74) return 0x0c1814;
      const crack = abs(wrapT(a + PI / 2 - 0.34 + sin(z * 1.9) * 0.13 + PI, TAU) - PI) * bell(z) * q;
      if (crack < 0.55) return 0x07100d;
      if (crack < 1.2) return met(GREEN.bright);
      return z < 10.8 ? met(GREEN.bright) : abs(z - 13.4) < 0.6 || abs(z - 21.4) < 0.6 ? met(GREEN.worn) : bronze(a * 5, z);
    }, { cy: -20.8 });
    f.orb(0, -20.8, 9.4, 2.4, 2.4, 2.4, (dx, dy, dz) => met(dz > 0 ? GREEN.lo : GREEN.worn));
    f.tube([[-2.4, -20.8, 25], [-2.2, -20.8, 28.4], [0, -20.8, 29.6], [2.2, -20.8, 28.4], [2.4, -20.8, 25]], 1.1, met(GREEN.worn));
    // Slabs hung from the belt, a gap between each and the next, bound along the foot in bronze.
    trunk(f, -13, 1.4, (z) => 17.4 - z * 0.24, (z) => 15.6 - z * 0.2, (z) => 15.2 - z * 0.24, (p) => {
      const q = wrapT(p.ang / TAU * 8 + 0.5, 1), side = min(q, 1 - q), foot = p.z + 13 - (0.5 - side) * 5.4;
      if (side < 0.035 || foot < 0) return null;
      if (foot < 2.6) return bronze(p.u, p.z, min(foot, 2.6 - foot) + 0.5);
      return side < 0.075 ? STONE.hi : old(p.x, p.y, p.z, 1.02);
    }, { pow: 2.4, inner: 2.6 });
    return stand(f);
  }], ['back', () => {
    const f = piece(1.05, 24, [8, 28], [-14, 45]);
    // Its spine, knob by knob, and what is left of the great wings, shut one either side of it.
    for (let i = 0; i < 9; i++) f.orb(0, 15.6, 38 - i * 5, 2.7, 3.4, 2, carved(1.06));
    const shut = { at: [-0.22, 0, 0.24, 0.5], long: [47, 50, 43, 31], wide: 1.9, dip: 0.14 };
    for (const k of [-1, 1]) {
      f.fill(-23, 10, -14, 23, 25, 41, (x, y, z) => {
        const w = x * k > 0.4 ? wing(x * k - 9.6, z - 37, shut) : null, s = 18.4 - (x / 17) ** 2 * 4;
        return !w || y > s + (w.bone ? w.bone * 1.8 : 0) || y < s - 2 ? null : winged(w, x, y, z);
      });
      f.tube([[k * 14, 13, 28], [k * 13.4, 18, 35], [k * 9.6, 20.4, 40.4]], [2.6, 3.2], (t, q, x, y, z) => old(x, y, z, 1.06));
      f.tube([[k * 9.6, 20.6, 40], [k * 8.8, 23.6, 43], [k * 7.6, 26.6, 42.6]], [1.9, 0.4], (t) => FANG[t > 0.4 ? 1 : 0]);
    }
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(1.15, [-14, 24], [-24, 24], [-25, 29]);
    // The arm under it: stone to the elbow, a band of bronze at the foot of that.
    f.lathe(-19, 9, prof([-19, 9.8], [-9, 11], [2, 11.4], [9, 7]), (z, a, q, x) => (x < -9.4 || (q < 0.78 && z < 4) ? null : z < -15.6 ? band(-19, -15.4)(z, a) : cos(a * 2) > 0.4 ? rock(a * 10, 4, z, 1.02) : rock(a * 10, 4, z, 0.88)), { cx: 1, cy: 1 });
    // A small wing, folded down over it.
    const at = prof([-24, 15.4], [-8, 14.6], [6, 13.2], [14, 9], [17, 4.4]);
    f.fill(-14, -20, -24, 23, 22, 17, (x, y, z) => {
      const dx = x - 1, dy = y - 1, a = atan2(dy, dx), d = hypot(dx, dy);
      if (abs(a) > 2.2) return null;
      const w = wing((a + 0.16) * 13, z - 14.6), r = at(z);
      return !w || d > r + (w.bone ? w.bone * 1.7 : 0) || d < r - 1.9 ? null : winged(w, x, y, z);
    });
    // The arm of the wing up to its wrist, and the thumb of it standing over the shoulder.
    f.tube([[-4, 11, 4], [1, 11.4, 12], [8.6, 3, 16.6], [10, -1.6, 15.4]], prof([0, 2.6], [0.7, 3.6], [1, 3]), (t, q, x, y, z) => old(x, y, z, 1.08));
    f.orb(9.6, -1.4, 15.4, 4, 4, 3.6, carved(1.12));
    f.tube([[9.6, -2, 17], [12.2, -4, 22.4], [9.4, -7.6, 27.4]], (t) => lerp(2.5, 0.35, t ** 1.2), (t, q, x, y, z) => (t < 0.3 ? rock(x, y, z, 1.1) : FANG[t > 0.62 ? 1 : 0]));
    moss(f, 3, 8.4, 14.6, 3.6); moss(f, 14.2, 5, 9.6, 2.6, 0.8);
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, [-14, 16], [-13, 22], [-17, 9]);
    // Stone again, corded like a forearm, held by two bands.
    f.lathe(-15, 2, prof([-15, 9], [-9, 9.6], [-3, 11], [2, 10.4]), (z, a, q, x, y) => {
      if (q < 0.76) return null;
      if (z < -12) return band(-15, -12, 7)(z, a);
      if (z > -1.4) return band(-1.4, 2, 7)(z, a);
      const c = wrapT(a * 1.9 + z * 0.05, 1);
      return c < 0.1 ? STONE.lo : c < 0.3 ? STONE.hi : old(x, y, z, 1.04);
    }, { cy: 1 });
    // A spur at the elbow.
    f.tube([[0, 8, -1], [0.6, 15, 1.4], [1, 20.6, 6.4]], (t) => lerp(4.2, 0.4, t ** 0.9), (t, q, x, y, z) => (t > 0.76 ? FANG[1] : wrapT(t * 5, 1) < 0.2 ? STONE.lo : rock(x, y, z, 1.06)));
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, [-14, 19], [-11, 13], [-25, 3]);
    fingers(f, (t, i, e) => (wrapT(t * 5, 1) < 0.16 ? STONE.lo : e > 0.7 ? 0x625d69 : i & 1 ? STONE.base : STONE.mid), 2.5);
    f.lathe(-8, 0.8, prof([-8, 7.6], [-4, 9], [0.8, 8.8]), (z, a, q, x, y) => (x < 0.8 ? null : z > -1 ? bronze(a * 8, z, 0.8 - z + 0.6) : old(x, y, z, 1.06)), { cy: 1 });
    // Talons, thick at the knuckle and hooked.
    for (let i = 0; i < 3; i++) {
      const y = -5.4 + i * 6.4, l = i === 1 ? 1 : 0.86;
      f.orb(10, y, -5.6, 3.1, 3, 3, carved(1.12));
      f.tube([[10.4, y, -6.6], [15.2, y * 1.08, -10.6], [15.6, y * 1.14, -17 * l], [11, y * 1.1, -22.6 * l]], (t) => lerp(2.9, 0.35, t ** 1.2), (t, q, x) => (t < 0.18 ? STONE.lo : t > 0.8 ? 0xe2dcd2 : x > 14.4 ? SLATE.mid : SLATE.base));
    }
    return stand(f);
  }]],
  legs: [['thigh', () => {
    const f = piece(1.1, [-13, 18], [-16, 17], [-29, 6]);
    f.lathe(-27, 4, prof([-27, 10.2], [-20, 11], [-8, 12], [4, 11.2]), (z, a, q, x, y) => {
      if (x < -9 || (q < 0.78 && z < 2)) return null;
      if (z < -23) return band(-27, -23)(z, a);
      if (abs(z + 5) < 2) return band(-7, -3)(z, a);
      const c = wrapT(a * 0.955 + 0.25 + z * 0.012, 1);
      return c < 0.07 ? STONE.lo : c < 0.18 ? STONE.hi : old(x, y, z, 1.02);
    }, { cx: 1, cy: 0.6 });
    // A plate down the outside, bevelled.
    f.block(12.6, 0.6, -14.4, 2.6, 7, 8.6, (x, y, z, e) => (e < 1.3 ? STONE.hi : e < 2.1 ? STONE.lo : old(x, y, z, 1.04)), 1.6);
    for (const z of [-20, -9]) for (const y of [-4, 5.2]) f.orb(15.2, y, z, 1.4, 1.4, 1.4, met(GREEN.bright));
    return stand(f);
  }], ['knee', () => {
    const f = piece(1.5, [-14, 17], [-21, 14], [-24, 12]);
    // The greave is a pillar: fluted, and spread at the foot in two rolls on a slab.
    f.lathe(-17, -4, prof([-17, 9.8], [-10, 9.4], [-4, 10]), (z, a, q, x, y) => {
      if (q < 0.8) return null;
      const c = wrapT(a / TAU * 14, 1);
      return c < 0.24 ? null : c < 0.38 ? STONE.hi : c > 0.86 ? STONE.lo : rock(x, y, z, 1.04);
    }, { cx: 1, cy: 0.6 });
    f.lathe(-17, -4, prof([-17, 9.2], [-10, 8.8], [-4, 9.4]), (z, a, q) => (q < 0.8 ? null : STONE.lo), { cx: 1, cy: 0.6 });
    for (const [z, r, w] of [[-17.4, 10.8, 1.3], [-20.4, 12.4, 1.9]]) f.lathe(z - w, z + w, (h) => r - 1.6 + 1.6 * Math.sqrt(max(0, 1 - ((h - z) / w) ** 2)), (h, a, q, x, y) => (q < 0.72 ? null : h > z + w * 0.3 ? STONE.hi : h < z - w * 0.5 ? STONE.lo : old(x, y, h, 1.02)), { cx: 1, cy: 0.6 });
    f.lathe(-4.4, -2, 10.8, (z, a) => bronze(a * 10, z, min(z + 4.4, -2 - z) + 0.4), { cx: 1, cy: 0.6 });
    // The face on the knee. It has always been grinning.
    f.orb(1, -8.6, 2, 9, 6.6, 8.2, carved(1.08), 2.5);
    f.orb(1, -14.4, 1.6, 2, 2.4, 2, carved(1.16));
    for (const k of [-1, 1]) {
      f.orb(1 + k * 3.9, -13.6, 4.4, 2.3, 2, 1.8, STONE.deep);
      f.orb(1 + k * 3.8, -14.9, 4.2, 1.1, 0.8, 0.8, lit(EYE[1]));
      f.tube([[1 + k * 0.8, -15.8, 5.4], [1 + k * 4.4, -15.4, 7.2], [1 + k * 8, -11.6, 8]], [1.4, 0.9], STONE.hi);
      f.orb(1 + k * 6, -12.8, -0.4, 2.2, 2.2, 1.8, carved(1.16));
      f.tube([[1 + k * 5, -9, 8.4], [1 + k * 7.4, -9.4, 11], [1 + k * 10, -10.6, 11.4]], [2, 0.4], (t) => (t > 0.6 ? FANG[1] : FANG[0]));
    }
    f.fill(-7, -20, -7, 9, -9, 2, (x, y, z) => {
      const u = (x - 1) / 6.6, m = z + 3.6 - u * u * 3.6;
      if (abs(u) > 1 || abs(m) > 1.9 * (1 - u * u * 0.7) || !f.has(x, y, z)) return null;
      return abs(m) < 0.4 || wrapT(x - 1 + 1.1, 2.2) < 0.45 ? 0x141118 : FANG[1];
    });
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-15, 17], [-31, 22], [-9, 6]);
    // The slab the pillar stands on, and a foot under that.
    f.block(1, 0.4, 0.6, 11.6, 11.4, 2.6, (x, y, z, e) => (e < 0.9 ? STONE.hi : z < -0.8 ? STONE.lo : old(x, y, z, 1.02)), 1.2);
    f.fill(-12, -15, -8, 14, 11, 0, (x, y, z) => {
      const w = 10.4 - max(0, -y - 6) * 0.14, h = y < -2 ? -0.4 + (y + 2) * 0.2 : 0;
      if (abs(x - 1) > w || z > h || (y > 5 && ((y - 5) / 6) ** 2 + ((x - 1) / 10.4) ** 2 > 1)) return null;
      return z < -6.6 ? STONE.deep : wrapT(x - 1 + 3.4, 6.8) < 0.8 && y < -4 ? STONE.lo : old(x, y, z, 1);
    });
    // Three talons before and one behind, shut on the edge of something that is not there.
    const talon = (t, q, x, y, z) => (t < 0.42 ? (wrapT(t * 9, 1) < 0.18 ? STONE.lo : t < 0.36 && z > -2 ? STONE.hi : rock(x, y, z, 1.08)) : t > 0.86 ? 0xe2dcd2 : q > 0.5 && z > -3 ? SLATE.hi : SLATE.base);
    for (const x of [-6.6, 1, 8.6]) { const u = x - 1; f.tube([[1 + u * 0.8, -9, -3.4], [1 + u * 1.04, -16.4, -1], [1 + u * 1.16, -22.6, -1.4], [1 + u * 1.16, -26, -5], [1 + u * 1.1, -25.2, -8.4]], (t) => lerp(3.7, 0.5, t ** 1.5), talon); }
    f.tube([[1, 8, -3.4], [1, 13.6, -1.4], [1, 18, -3], [1, 18.6, -8]], (t) => lerp(3.5, 0.5, t ** 1.5), talon);
    return stand(f);
  }]],
};

/* ------------------------------ Cracked Toll ------------------------------ */

const OAK = { lo: 0x33241a, base: 0x573f2c, hi: 0x7d5f42 };
const noctharyxmaul = () => {
  const f = forge({ K: 2, x: [-22, 24], y: 19, z: [-21, 124] });
  const Z = 90;
  // The bell, lying across the haft with its mouth to the front.
  const R = prof([-17, 4], [-14.4, 8.8], [-9, 10], [2, 11], [11, 13.2], [16, 15.6], [19.4, 17]), rib = (x) => (abs(x + 10) < 1 || abs(x + 1.4) < 0.9 || abs(x - 11.4) < 1 ? 0.8 : 0);
  // It is split from lip to crown, the same on either face, and there is a light in there.
  const split = (x) => Z + 3.4 + (abs(wrapT(x, 9) - 4.5) - 2.25) * 0.9 + x * 0.06, wide = (x) => 0.45 + max(0, x + 15) * 0.036;
  f.fill(-18, -19, Z - 19, 20, 19, Z + 19, (x, y, z) => {
    const r = hypot(y, z - Z), o = R(x) + rib(x);
    if (x < -17 || x > 19.4 || r > o) return null;
    if (x > -10 && r < o - 2.8) return null;
    const off = abs(z - split(x)) - wide(x), branch = min(abs(z - Z - 9 + (x - 4) * 0.7) + (x > 8.4 || x < 1 ? 9 : 0), abs(z - Z + 4 - (x + 6) * 0.8) + (x > -1 || x < -8 ? 9 : 0));
    if (off < 0 || branch < 0.45) return r > o - 1.2 ? null : lit(off < -0.2 ? 0xe4ffe8 : 0x8fe0b4);
    if (off < 0.8) return met(GREEN.bright);
    if (r < o - 1.8) return met(tone(GREEN.lo, 0.7));
    if (x > 18) return met(GREEN.bright);
    if (x > 16.4) return met(GREEN.worn);
    if (rib(x)) return met(abs(x + 10) < 0.5 || abs(x + 1.4) < 0.45 || abs(x - 11.4) < 0.5 ? GREEN.bright : GREEN.worn);
    return bronze(atan2(z - Z, y) * 9, x * 0.8);
  });
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + 0.3, r = R(5) + 0.2; f.orb(5, cos(a) * r, Z + sin(a) * r, 1.9, 1.9, 1.9, (dx, dy, dz) => met(hypot(dx, dz) < 0.5 ? GREEN.bright : GREEN.worn)); }
  // The haft, belfry oak: eight-sided, bound where the hands go, on through the bell and out at the top of it.
  f.lathe(-14, Z + 16, 2.6, (z, a) => { const g = hash3(floor((a + PI) / TAU * 8), floor(z / 12), 0, 61); return g > 0.76 ? OAK.hi : g < 0.24 ? OAK.lo : OAK.base; }, { sides: 8 });
  for (const [a, b] of [[-9, 16], [30, 50]]) { f.lathe(a, b, 3, wraps.wind(0x4a4350, 0x221d27, 3)); ring(f, a, 2.9, GREEN.worn, { w: 1.3 }); ring(f, b, 2.9, GREEN.worn, { w: 1.3 }); }
  for (const z of [23, 58]) f.lathe(z - 2, z + 2, 3.6, band(z - 2, z + 2, 4));
  f.lathe(Z - 22, Z - 10, prof([Z - 22, 3], [Z - 18, 4.6], [Z - 10, 5.6]), (z, a) => (z < Z - 20.6 || abs(z - Z + 17) < 0.7 ? met(GREEN.bright) : bronze(a * 5, z)));
  f.orb(0, 0, -15.4, 4.6, 4.6, 4.4, carved(1.06));
  f.lathe(-13.4, -10.6, 3.7, (z) => met(z > -11.4 ? GREEN.bright : GREEN.worn));
  // The clapper, hung on the haft where it goes through.
  f.tube([[1, 0, Z - 1], [8, 0, Z - 2], [15, 0, Z - 4]], [1.7, 2.2], met(GREEN.lo));
  f.orb(16.6, 0, Z - 4.4, 4.6, 4.4, 4.4, (dx, dy, dz) => met(dx > 0.55 ? GREEN.bright : dz > 0.3 ? GREEN.worn : GREEN.lo));
  // A stone claw over the top of it, that has never let go.
  f.lathe(Z + 14, Z + 30, prof([Z + 14, 6.4], [Z + 19, 6.8], [Z + 24, 4.8], [Z + 30, 5.6]), (z, a, q, x, y) => (z > Z + 28.8 ? STONE.hi : wrapT(z, 4.4) < 0.7 ? STONE.lo : old(x, y, z, 1.04)));
  for (const k of [-1, 1]) for (const [x, l] of [[-7, 0.92], [0.4, 1.12], [7.6, 1]]) {
    const o = R(x) + 1.6, a = Z + 17;
    f.tube([[x * 0.4, k * 3, a + 2], [x * 0.86, k * o * 0.66, a + 1], [x, k * (o + 1), Z + 7], [x, k * (o + 1), Z - 1 * l], [x * 1.04, k * (o - 1.6), Z - 9 * l]], (t) => lerp(3.4, 0.5, t ** 1.7), (t, q, px, y, z) => (t > 0.9 ? 0xe2dcd2 : t > 0.6 ? (q > 0.6 ? SLATE.mid : SLATE.base) : wrapT(t * 8, 1) < 0.16 ? STONE.lo : rock(px, y, z, 1.1)));
    f.orb(x * 0.9, k * o * 0.78, a - 0.6, 3.5, 3.3, 3.3, carved(1.14));
  }
  moss(f, 3.4, 2.4, Z + 28, 3.2); moss(f, -3.6, -2, Z + 23.4, 3, 0.9);
  return f.done({ whole: true, size: (0.015 / 2) * 0.86 });
};

/* ------------------------------ the Quiet Clapper ------------------------------ */

const noctharyxneck = (worn) => necklace(worn, (f) => {
  // The clapper: a rod, a heavy pear of bronze where it struck, and the tail below that.
  const along = prof([-24, 1], [-22, 2.1], [-18, 2.3], [-16.6, 5], [-11, 7.4], [-6, 5.4], [-2.4, 2.6], [10, 2.1], [13, 3.4], [16, 2.4]);
  f.fill(-9, -24, -9, 9, 16, 9, (x, y, z) => {
    const r = hypot(x, z), o = along(y), a = atan2(x, z);
    if (r > o) return null;
    if (y > -15 && y < -7 && r > o - 1.4 && abs(a) < 0.5) return met(abs(y + 11) < 2.4 ? 0xfff0c4 : GREEN.bright);
    if (abs(y + 2.4) < 0.9 || abs(y - 12) < 0.9) return met(GREEN.bright);
    return bronze(a * 6 + 20, y, 9);
  });
  f.fill(-5, 11, -1.6, 5, 20, 1.6, (x, y, z) => (abs(hypot(x, y - 15.4) - 3) < 1.2 ? met(z > 0.4 ? GREEN.bright : GREEN.worn) : null));
  // Two little wings of stone, half open, either side of the rod.
  const half = { at: [0.14, 0.56, 1.02, 1.5, 1.92], long: [15, 18.6, 21, 21, 17], wide: 1.4, dip: 0.24 };
  for (const k of [-1, 1]) {
    f.fill(-25, -20, -3, 25, 16, 4, (x, y, z) => {
      const w = wing(x * k - 2.6, y - 5.4, half), s = 0.6 + ((x * k) / 24) ** 2 * 2.4;
      if (!w || abs(z - s) > (w.bone ? 1 + w.bone * 1.3 : 1)) return null;
      return w.bone ? (w.t > 0.88 ? FANG[1] : w.bone > 0.6 ? STONE.hi : STONE.base) : w.e < 1 ? SLATE.hi : w.t > 0.66 ? SLATE.mid : SLATE.base;
    });
    f.orb(k * 3, 5.6, 1, 3, 3, 2.8, carved(1.1));
    f.tube([[k * 3.4, 7, 1.4], [k * 5.4, 11.4, 1.8], [k * 4.4, 14.6, 2]], [1.4, 0.4], FANG[1]);
  }
}, { r: 1.7, link: (t, q) => { const k = wrapT(t * 46, 1); return met(k < 0.16 ? GREEN.lo : k < 0.4 ? GREEN.bright : q > 0.6 && k > 0.8 ? GREEN.worn : GREEN.base); }, low: 28 });

export const belfry = {
  regalia: { belfryset: plate },
  under: { belfryset: { helm: () => 0x0b0a0e, body: () => STONE.lo, legs: () => STONE.lo, boots: () => STONE.lo } },
  cover: { belfryset: { skin: () => STONE.base, belt: (x, y, z, b) => (b ? GREEN.bright : GREEN.lo) } },
  weapons: { noctharyxmaul },
  necks: { noctharyxneck },
  trails: { noctharyxmaul: { b: [0, 0, 0.86], t: [0, 0, 1.42], col: 0x8fe0b4, hot: 0xf4fff0 } },
};
