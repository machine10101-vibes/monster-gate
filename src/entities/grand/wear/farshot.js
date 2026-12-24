import { hash3 } from '../../../engine/voxel.js';
import { forge, lit, met, tone, lerp, ease, prof, poly, smooth, wraps, ring } from '../../forgeKit.js';
import { GRAIN, piece, trunk, dome, fingers, stand } from '../../regalia.js';
import { drape } from '../castleKit.js';
import { O, noise, plate, star, starlight, step, wrapT } from '../orreryKit.js';

/**
 * What Seretha Farshot, the star archer of the Starfall Orrery, wears and leaves (src/data/orreryGear.js): her hunting
 * leathers, the great bow with a string of stars along each limb, the knife she cuts her arrows with and the cloak of
 * feathers that turns to sky below the knee. Midnight leather in broad cuts, silver piping, a comet over the shoulder.
 */
const TAU = Math.PI * 2;
/** Her leather: midnight, two broad tones of it; `k` for the cut of a panel. */
const HIDE = 0x28314e, HIDE_HI = 0x2f3959, HIDE_LO = 0x1a2036, SEAM = 0x0f1424;
const leather = (u, z, seed = 0, k = 1) => tone(noise(u, z, seed, 5.4, 41) > 0.76 ? HIDE_HI : HIDE, step(k));
const pipe = (k = 1) => met(tone(O.silverHi, k));
/** Silver beaten smooth, with lines let into it: `g` an angle about where they run together, `d` how far off that is. */
const PALE = 0xc6cedd, PALE_LO = 0x98a3ba, PALE_HI = 0xe9eef7;
const lined = (g, d, every, top) => (d > 4 && Math.abs(wrapT(g / every, 1) - 0.5) * every * d < 0.42 ? 0x3b4a70 : met(top ? O.silverHi : O.silverMid));
/** Feathers from the shoulder (t 0) to the hem (1): the blue goes out of them on the way down. */
const PLUME = [0x5f7dbe, 0x4b68a8, 0x3b5590, 0x2d4374, 0x21325a, 0x182443];
const plumage = (t, k = 1) => tone(PLUME[Math.max(0, Math.min(PLUME.length - 1, Math.round(t * (PLUME.length - 1))))], step(k));
const glass = (h) => lit(h > 0.8 ? 0xe4f4ff : h > 0.55 ? 0x9fd0ff : h > 0.3 ? 0x5a9cf0 : 0x2f62c4);

/**
 * The four-pointed star she goes by, standing in the x-z plane at (x, y, z): `up`, `side` and `down` its rays, faceted
 * like a compass rose, its heart lit. `face` -1 looks forward, 1 behind; `heart` the size of the light in it.
 */
function rose(f, x, y, z, { up = 8, side = 6, down = 6, thick = 2, heart = 1.7, all = false, waist = 0.56 } = {}) {
  f.fill(x - side, y - thick, z - down, x + side, y + thick, z + up, (px, py, pz) => {
    const u = px - x, v = pz - z, b = v > 0 ? up : down;
    const q = (Math.abs(u) / side) ** waist + (Math.abs(v) / b) ** waist;
    if (q > 1 || Math.abs(py - y) > 0.42 + (thick - 0.42) * (1 - q)) return null;
    if (all) return starlight(1.1 - q * 0.8);
    if (Math.hypot(u, v) < heart) return starlight(1 - Math.hypot(u, v) / heart * 0.4);
    return met(Math.min(Math.abs(u), Math.abs(v)) < 0.36 ? O.silverHi : u * v > 0 ? O.silverHi : O.silver);
  });
}
/** The same star facing along x, for the outside of a limb. */
function roseOut(f, x, y, z, { up = 6, side = 5, down = 5, thick = 1.6, heart = 1.3, waist = 0.56 } = {}) {
  f.fill(x - thick, y - side, z - down, x + thick, y + side, z + up, (px, py, pz) => {
    const u = py - y, v = pz - z, b = v > 0 ? up : down;
    const q = (Math.abs(u) / side) ** waist + (Math.abs(v) / b) ** waist;
    if (q > 1 || Math.abs(px - x) > 0.42 + (thick - 0.42) * (1 - q)) return null;
    if (Math.hypot(u, v) < heart) return starlight(1 - Math.hypot(u, v) / heart * 0.4);
    return met(Math.min(Math.abs(u), Math.abs(v)) < 0.36 ? O.silverHi : u * v > 0 ? O.silverHi : O.silver);
  });
}
/**
 * A pinion along `pts`, `w` wide a third of the way out and drawn from there to a point, thin along `flat` (0 x, 1 y,
 * 2 z). cols [shaft, the near half, the far half, edge]; `tip` a colour for its last tenth.
 */
function pinion(f, pts, w, { flat = 1, thin = 0.8, cols, tip = null, sharp = 1.7, root = 0.4 } = {}) {
  const P = smooth(pts, 10), len = [0], [e, g] = [0, 1, 2].filter((i) => i !== flat);
  for (let i = 1; i < P.length; i++) len.push(len[i - 1] + Math.hypot(...P[i].map((v, k) => v - P[i - 1][k])));
  const all = len[len.length - 1], wide = (t) => w * Math.min(1, root + t * 2.4) * (1 - Math.max(0, (t - 0.34) / 0.66) ** sharp);
  const D = P.slice(1).map((b, i) => b.map((v, k) => v - P[i][k])), far = (k) => (k === flat ? thin + 0.4 : w + 0.6);
  f.fill(...[0, 1, 2].map((k) => Math.min(...P.map((q) => q[k])) - far(k)), ...[0, 1, 2].map((k) => Math.max(...P.map((q) => q[k])) + far(k)), (x, y, z) => {
    const p = [x, y, z];
    let near = w * w, i = -1, k = 0;
    for (let j = 0; j < D.length; j++) {
      const a = P[j], d = D[j], r = ((p[e] - a[e]) * d[e] + (p[g] - a[g]) * d[g]) / (d[e] ** 2 + d[g] ** 2 || 1), c = Math.max(0, Math.min(1, r));
      if ((r < 0 && !j) || (r > 1 && j === D.length - 1)) continue;
      const q = (p[e] - a[e] - d[e] * c) ** 2 + (p[g] - a[g] - d[g] * c) ** 2;
      if (q < near) { near = q; i = j; k = c; }
    }
    if (i < 0) return null;
    const a = P[i], d = D[i], t = (len[i] + (len[i + 1] - len[i]) * k) / all, o = Math.sqrt(near) * Math.sign((p[e] - a[e]) * d[g] - (p[g] - a[g]) * d[e]), ww = Math.max(0.5, wide(t));
    if (Math.abs(o) > ww || Math.abs(p[flat] - a[flat] - d[flat] * k) > thin) return null;
    if (tip && t > 0.9) return tip;
    return ww - Math.abs(o) < 0.8 ? cols[3] : Math.abs(o) < 0.45 ? cols[0] : o > 0 ? cols[1] : cols[2];
  });
}
/** A silver one; and a blue one, as deep as `t`, with a star at its tip. */
const quill = (f, pts, w, flat, o = {}) => pinion(f, pts, w, { flat, thin: 0.8, cols: [0x76819b, PALE, PALE_LO, PALE_HI], ...o });
const plumed = (f, pts, w, flat, t, o = {}) => pinion(f, pts, w, { flat, thin: 0.75, cols: [plumage(t, 1.22), plumage(t, 1.02), plumage(t, 0.94), plumage(t, 1.42)], sharp: 2.6, ...o });

/* ------------------------------ the leathers ------------------------------ */

const WAIST = { a: prof([0, 16.6], [9, 15.8], [25, 17.4], [34, 17.2], [38, 13.4]), f: prof([0, 15], [8.6, 14.4], [16, 15.2], [25, 17.4], [32, 16], [38, 11.8]), b: prof([0, 15], [9, 13.9], [26, 14.6], [38, 11.2]) };
/** Where the front of the jerkin is at (x, z), and `out` beyond it. */
const breast = (x, z, out = 0) => -WAIST.f(z) * Math.max(0.02, 1 - Math.min(1, Math.abs(x) / WAIST.a(z)) ** 2.6) ** (1 / 2.6) - out;

const suit = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, [-20, 20], [-27, 38], [-13, 47]);
    // The opening comes to a point over the brow and runs down to the collar. Inside is positive, in units from its edge.
    const open = (x, z) => { const ax = Math.abs(x); return z > 8 ? (10.6 * (1 - ((z - 8) / 17.4) ** 1.7) - ax) * 0.8 : (10.6 - Math.max(0, 1 - z) ** 1.3 * 0.42 - ax) * 0.94; };
    // Its hem: short before, so that the comet shows, and down on the shoulders behind.
    const hem = (ang) => -6.4 - ease(0.7, 1.5, Math.abs(ang)) * 4.6;
    dome(f, -11, 13, 32, 14.4, 17.2, 16, (p) => {
      const e = p.front ? open(p.x, p.z) : -99;
      if (e > 0) return null;
      if (e > -1.3) return pipe();
      if (e > -2) return SEAM;
      const ax = Math.abs(p.x);
      // Piping: over the crown, and from each temple round behind.
      if (ax < 0.7 && p.z > 20) return pipe(0.96);
      const s = p.z - (17 - Math.abs(p.ang) * 5.4);
      if (Math.abs(p.ang) > 0.66 && Math.abs(s) < 0.46) return pipe(0.92);
      if (p.z < hem(p.ang) + 1.1) return pipe();
      return leather(p.u, p.z, 1, s > 0 ? 1.08 : 0.92);
    }, { core: SEAM, crown: 1.9, flare: (z) => (z < 6 ? (6 - z) * 0.02 : 0) });
    f.fill(-11, -21, -11, 11, -2, 25, (x, y, z) => (open(x, z) > 0.1 ? 0 : null));
    f.fill(-20, -25, -11, 20, 0, -6, (x, y, z) => (z < hem(Math.atan2(x / 14.4, -y / 17.2)) ? 0 : null));
    // The point of it, drawn out behind.
    f.tube([[0, 3, 23], [0, 14, 28.6], [0, 24, 30.4], [0, 34, 26.4]], (t) => lerp(9.4, 0.9, t ** 0.8), (t, q, x, y, z, side) => (t > 0.93 ? pipe() : Math.abs(x) < 0.7 && side > 0 ? pipe(0.96) : leather(x, y, 2, side > 0 ? 1.08 : 0.9)));
    f.tube([[0, 34, 26.4], [0, 36, 23.4]], 0.5, pipe());
    f.orb(0, 36, 21.6, 1.7, 1.7, 2.2, (dx, dy, dz) => starlight(1 - Math.hypot(dx, dy, dz) * 0.7));
    // Half a mask: silver laid along each cheek and over the bridge of the nose, clear of the eyes and the mouth.
    const cheek = poly([[-1, 8.6], [2.4, 7.4], [5.4, 6.6], [8.6, 7.6], [10.8, 12.6], [13, 14.6], [13, 0.6], [10.8, -5], [8.4, 0.4], [5.6, 3.4], [2.2, 4.6], [-1, 4.8]]);
    f.fill(-13, -18, -7, 13, -11.6, 15, (x, y, z) => {
      const ax = Math.abs(x), d = -cheek(ax, z);
      if (d <= 0 || Math.abs(y - (-14.6 - Math.max(0, 1 - ax / 3) * 1.3 + (ax / 12) ** 2 * 1.8)) > 0.9) return null;
      if (d < 0.8) return pipe();
      return Math.abs(z - (3.4 + (ax - 6) * 0.9)) < 0.4 && ax > 5 ? 0x3b4a70 : met(z > 3.4 + (ax - 6) * 0.9 ? O.silverMid : O.silver);
    });
    // The sighting glass, swung down over the right eye on its arm.
    f.tube([[13.6, -9.6, 16.4], [12.6, -14.4, 16.6], [9, -17, 14.6]], 0.8, pipe());
    f.orb(13.8, -9, 16.4, 1.8, 2, 2, (dx, dy, dz) => met(dz > 0 ? O.silverHi : O.silver));
    plate(f, 5.6, -17.2, 11, 4.8, 0.9, [0, -1, 0], (u, v, n, r, a) => (r > 3.5 ? met(r > 4.3 || Math.abs(wrapT((a / TAU) * 12, 1) - 0.5) > 0.4 ? O.silverHi : O.silver) : Math.abs(n) > 0.6 ? null : glass(0.95 - Math.hypot(u + 1.1, v - 1.2) * 0.2)));
    // And the star, standing over all of it.
    f.tube([[0, -17.4, 24], [0, -15.4, 27.4], [0, -9, 31.4]], 1.5, pipe(0.94));
    rose(f, 0, -17.6, 27, { up: 15, side: 7.4, down: 8.4, thick: 2.4, heart: 2 });
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 24, [-24, 20], [-15, 47]);
    trunk(f, 0, 38, WAIST.a, WAIST.f, WAIST.b, (p) => {
      const ax = Math.abs(p.u), z = p.z;
      // Laced before, over a gap that shows the shirt.
      if (p.front && ax < 3 && z > 8 && z < 34) {
        const v = wrapT(z, 4.4) / 4.4, on = v * 5.6 - 2.8;
        return Math.min(Math.abs(p.u - on), Math.abs(p.u + on)) < 0.56 ? pipe() : SEAM;
      }
      if (p.front && ax < 4.1 && z > 7) return wrapT(z, 4.4) < 1.3 ? pipe() : tone(HIDE_LO, 1);
      const seam = 9.4 + ((z - 15) / 20) ** 2 * 3.4;
      if (Math.abs(ax - seam) < 0.42) return pipe(0.94);
      return leather(p.u, z, 3, ax > seam ? 0.88 : 1.06);
    }, { core: HIDE_LO });
    // The skirts of it: eight leaves, edged in silver.
    trunk(f, -14, 1.4, (z) => 16.8 - z * 0.26, (z) => 15.2 - z * 0.22, (z) => 15.2 - z * 0.2, (p) => {
      const w = Math.abs(wrapT((p.ang / TAU) * 8 + 0.5, 1) - 0.5) * 2, e = p.z - (-13.4 + w ** 1.7 * 9);
      if (e < 0) return null;
      if (e < 1.1) return pipe();
      return w < 0.07 ? tone(HIDE_LO, 0.9) : leather(p.ang * 16, p.z, 4, wrapT((p.ang / TAU) * 8, 1) < 0.5 ? 1.04 : 0.88);
    }, { inner: 1.8 });
    // The belt, and a crescent to close it.
    trunk(f, 2, 7.6, 17.4, 16, 15.6, (p) => (p.z < 3 || p.z > 6.6 ? pipe(0.94) : wrapT(p.u, 5) < 1 ? met(O.silverMid) : tone(HIDE_LO, 1)), { core: HIDE_LO });
    crescent(f, 0, -17.4, 4.8, 4.6, Math.PI / 2, 1.5, silvered);
    rose(f, 0.6, -17.8, 4.8, { up: 3.4, side: 3.4, down: 3.4, thick: 1.2, all: true });
    // A high collar, open at the throat.
    f.lathe(33, 44, prof([33, 13.8], [37, 11.8], [44, 13]), (z, a, q) => {
      const g = Math.abs(wrapT(a + Math.PI / 2 + Math.PI, TAU) - Math.PI), e = Math.min((g - 0.32) * 12, 44 - z);
      if (g < 0.32 || q < 0.84) return null;
      return e < 1.1 ? pipe() : q < 0.92 ? 0x4b68a8 : leather(a * 12, z, 5, 1.1);
    }, { cy: 0.4 });
    // The comet: it comes in over the right shoulder and its head is on her heart.
    const [hx, hz] = [-7.4, 18.4];
    const strand = (j, n) => {
      const o = (j / (n - 1)) * 2 - 1;
      const on = (x, z) => [x, breast(x, z, 0.5), z];
      return [on(hx, hz), on(-1 - o * 1.4, 21.6 + o * 1.6), on(6 - o * 2.2, 26.4 + o * 2.4), on(11.4 - o * 2.6, 32.4 + o * 1.8), [12.4 - o * 3, -6 + o * 0.6, 38.6 + o * 0.8], [11.6 - o * 3.4, 4 + o, 39.4 + o * 0.4], [11 - o * 3.6, 10.6, 34.6 + o]];
    };
    for (let j = 0; j < 5; j++) f.tube(strand(j, 5), (t) => lerp(1.7, 1.25, t) * (t > 0.86 ? 1 - (t - 0.86) * 5 : 1), j & 1 ? (t) => (t < 0.5 ? starlight(0.8 - t) : met(tone(0x5a7cc0, 1.1 - t * 0.4))) : (t, q, x, y, z, side) => met(side > 0.2 ? O.silverHi : O.silverMid));
    star(f, hx, breast(hx, hz, 1.4), hz, 6.6, { points: 8, metal: true, thick: 1.8, waist: 0.4 });
    rose(f, hx, breast(hx, hz, 2.4), hz, { up: 8, side: 6, down: 7, thick: 2, all: true });
    return stand(f);
  }], ['back', () => {
    const f = piece(1.15, 24, [9, 26], [-26, 42]);
    // The half cape: three rows of feathers, a star at every tip.
    for (const [n, wide, z0, long, y, w, t] of [[6, 15.4, 24, 39, 15, 4.9, 0.8], [5, 14, 33, 31, 16.6, 5.2, 0.5], [6, 13.4, 39, 21, 18, 4.6, 0.2]]) for (let i = 0; i < n; i++) {
      const o = (i / (n - 1)) * 2 - 1, drop = long * (1 - o * o * 0.2), x = o * wide;
      const back = (v) => y - o * o * 3.4 + v;
      plumed(f, [[x * 0.72, back(-1), z0 - o * o * 2], [x * 0.94, back(1), z0 - drop * 0.5], [x * 1.12, back(0.6), z0 - drop]], w, 1, t);
      star(f, x * 1.12, back(2), z0 - drop + 1.4, 2.8, { to: [0, 1, 0], thick: 1.9 });
    }
    f.tube([[-12, 11.4, 38.4], [0, 16.8, 40.6], [12, 11.4, 38.4]], 1.7, (t, q, x, y, z, side) => met(side > 0 ? O.silverHi : O.silverMid));
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-16, 30], [-19, 23], [-20, 32]);
    // A close sleeve, ringed twice.
    f.lathe(-19, 2, prof([-19, 9.2], [-10, 9.8], [2, 10.8]), (z, a, q, x) => (x < -9 || (q < 0.76 && z < -3) ? null : leather(a * 10, z, 6, 0.94)), { cx: 1, cy: 1 });
    // The pauldron: the comet's round head, beaten in flutes that run from the star at the front of it.
    f.lathe(-8, 13, prof([-8, 13.6], [-2, 13.8], [5, 12.4], [10, 8.6], [13, 2.4]), (z, a, q, x, y) => {
      if (x < -8.6 || (q < 0.84 && z < 6)) return null;
      const foot = -6.6 + Math.cos(a) * -1.6 + Math.sin(a) * 1.6;
      if (z < foot) return null;
      if (z < foot + 1.2) return pipe();
      if (z < foot + 1.9) return met(O.silverLo);
      const u = Math.hypot(x - 6, y + 13, z - 3.4);
      return lined(Math.atan2(z - 3.4, Math.hypot(x - 6, y + 13) * (x > 6 - (y + 13) * 0.6 ? 1 : -1)) + 0.36, x > 0 ? u : 0, 0.72, z > 3);
    }, { cx: 1, cy: 1 });
    // Its tail, streaming out behind: silver and blue by turns.
    const BLUE = [0x9db8ea, 0x4a68a8, 0x3a5590, 0x86a4dc];
    for (const [pts, w, blue] of [
      [[[7, 8, -2], [16, 13, -6], [25, 21, -11]], 3, true], [[[8, 6, 1.6], [19, 12, 1.4], [30, 21, 1]], 3.8, false],
      [[[8, 5, 5.6], [18, 11, 9.4], [27.6, 19, 13.6]], 3.2, true], [[[6, 4, 9], [16, 10, 17.6], [25, 18.6, 28.6]], 4, false], [[[2, 5, 10.8], [8, 10.6, 19], [13.6, 18, 27.6]], 3, true],
    ]) quill(f, pts, w, 1, { thin: 1, sharp: 1.5, root: 0.7, tip: blue ? 0xcfe0ff : null, ...(blue ? { cols: BLUE } : {}) });
    f.orb(6, -12.4, 3.4, 4.4, 2.4, 4.4, (dx, dy, dz) => (Math.hypot(dx, dz) > 0.76 ? pipe() : met(0x2c3f70)));
    rose(f, 6, -14.6, 3.4, { up: 8.6, side: 6.4, down: 7, thick: 1.9, all: true });
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, [-13, 19], [-13, 18], [-17, 13]);
    f.lathe(-15.4, 0, prof([-15.4, 9.8], [-13, 9.2], [-6, 9.1], [-1.8, 9.8], [0, 10.4]), (z, a, q) => {
      if (q < 0.72) return null;
      if (z < -14.2 || z > -1.2) return pipe();
      if (z < -13.6 || z > -1.8) return SEAM;
      // Laced on the inside of the arm.
      const g = wrapT(a + TAU, TAU) - Math.PI, u = g * 9;
      if (Math.abs(u) < 2.6) { const v = wrapT(z, 3.6) / 3.6, on = v * 4.4 - 2.2; return Math.min(Math.abs(u - on), Math.abs(u + on)) < 0.5 ? pipe() : SEAM; }
      if (Math.abs(z + 10) < 0.7 || Math.abs(z + 7.4) < 0.7) return wrapT(a * 9, 4) < 0.8 ? pipe() : HIDE_LO;
      return leather(a * 9, z, 7, 1.02);
    }, { cy: 1 });
    // The guard: three silver feathers from the wrist, their points clear of the elbow.
    for (const [y, z, w] of [[7.6, 6, 3.2], [-5.4, 4, 3.2], [1, 12, 4]]) quill(f, [[9.4, 1 + (y - 1) * 0.6, -14], [11, y, -5], [13.6, y * 1.24 + 1.4, z]], w, 0);
    f.orb(10.4, 1, -13, 2, 2.4, 2, (dx, dy, dz) => (Math.hypot(dy, dz) < 0.6 ? glass(0.9) : pipe()));
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 14, [-10, 13], [-17, 3]);
    // A shooting glove, the finger ends capped in silver.
    fingers(f, (t, i, e) => (t > 0.86 ? pipe() : e > 0.74 ? 0x3d4862 : t > 0.8 ? 0x3d4862 : tone(0x8390ae, t < 0.4 ? 1.08 : 0.96)), 2.1);
    f.lathe(-7.4, 0.6, prof([-7.4, 7.3], [-4, 8.3], [0.6, 8.3]), (z, a, q, x) => (x < 1.4 ? null : z > -0.5 ? pipe() : leather(a * 8, z, 8, 1.06)), { cy: 1 });
    roseOut(f, 9, 1, -4, { up: 3.6, side: 3.2, down: 3.6, thick: 1.1, heart: 0.9 });
    return stand(f);
  }]],
  legs: [['thigh', () => {
    const f = piece(GRAIN.body, [-13, 19], [-17, 16], [-31, 6]);
    f.lathe(-29, 1.6, prof([-29, 9.4], [-12, 10.4], [1.6, 10.4]), (z, a, q) => {
      if (q < 0.78) return null;
      const u = a * 10.4;
      if (Math.abs(u) < 1.5) return Math.abs(u) < 0.6 ? met(0x3f5c9c) : pipe(0.96);
      if (Math.abs(Math.abs(a) - 1.9) < 0.05) return HIDE_LO;
      return leather(u, z, 9, Math.abs(a) > 1.9 ? 0.88 : 1);
    }, { cx: 1, cy: 0.8 });
    // Tassets cut like flight feathers: the longest at the back.
    for (const [y, l, t] of [[8.4, 25, 0.75], [-7, 17, 0.5], [0.6, 21, 0.3]]) {
      plumed(f, [[11.4, y * 0.8, 3], [14, y, -l * 0.42], [14.4, y * 1.24, 3 - l]], 4.6, 0, t);
      star(f, 15.2, y * 1.24, 4.6 - l, 2.3, { to: [1, 0, 0], thick: 0.9 });
    }
    f.orb(12.6, 0.4, 2, 2.4, 4.4, 2.6, (dx, dy, dz) => met(dz > 0.2 ? O.silverHi : O.silverMid));
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-12, 15], [-19, 12], [-24, 11]);
    f.lathe(-23, 3, prof([-23, 8.4], [-12, 9.8], [3, 10.2]), (z, a, q) => (q < 0.78 ? null : Math.abs(a * 10) < 1.4 ? (Math.abs(a * 10) < 0.6 ? met(0x3f5c9c) : pipe(0.96)) : leather(a * 10, z, 10, 0.96)), { cx: 1, cy: 0.6 });
    // The star, over a cop of leather with a silver edge.
    f.orb(1, -4.4, 1, 9.4, 8.2, 7.6, (dx, dy, dz, x, y, z) => (y > -4 ? null : leather(x, z, 11, dz > 0 ? 1.16 : 0.96)), 2.3);
    rose(f, 1, -12.8, 0, { up: 9.4, side: 6.6, down: 8.6, thick: 2.2, heart: 1.6 });
    return stand(f);
  }]],
  boots: [['knee', () => {
    const f = piece(GRAIN.limb, [-14, 16], [-16, 15], [-24, -3]);
    // Soft to the calf and folded there, the fold cut in points.
    f.lathe(-23.4, -7, prof([-23.4, 10.2], [-20, 10.2], [-15, 10.9], [-7, 11]), (z, a, q) => (q < 0.8 ? null : Math.abs(z + 17.6 + Math.sin(a * 2) * 0.8) < 0.4 || Math.abs(z + 20.4 - Math.sin(a * 3) * 0.6) < 0.4 ? HIDE_LO : tone(leather(a * 10, z, 12, 1), 0.86)), { cx: 1, cy: 0.6 });
    f.lathe(-14.6, -4, prof([-14.6, 13.2], [-4, 11.6]), (z, a, q) => {
      const e = z - (-14 + Math.abs(wrapT((a / TAU) * 7, 1) - 0.5) * 8);
      if (e < 0 || q < 0.84) return null;
      return e < 1 ? pipe() : q < 0.9 ? 0x4b68a8 : tone(0x3d4f82, z > -7 ? 1.1 : 1);
    }, { cx: 1, cy: 0.6 });
    return stand(f);
  }], ['foot', () => {
    const f = piece(GRAIN.limb, [-10, 17], [-30, 24], [-9, 14]);
    // A long pointed toe, capped in silver, on a sole worn thin.
    f.fill(-8, -28, -8.2, 10, 10, 4, (x, y, z) => {
      const go = Math.max(0, (-6 - y) / 21), wide = 8.2 * Math.max(0, 1 - go ** 1.5) + (y > 4 ? -((y - 4) ** 2) * 0.13 : 0);
      const lift = go > 0.8 ? (go - 0.8) * 9 : 0, h = y < -3 ? lerp(3.4, -4, Math.min(1, (-3 - y) / 20) ** 0.8) + lift : 3.6;
      const u = Math.abs(x - 1), b = z + 8.2 - lift;
      if (u > wide || b < 0 || z > h) return null;
      const e = Math.min(wide - u, h - z);
      if (e < 0.5 && z > h - 1.6 && u > wide - 1.6) return null;
      if (b < 1.2) return SEAM;
      if (y < -14.6) return y > -15.8 ? pipe() : met(z > h - 1.6 ? O.silverMid : O.silver);
      if (Math.abs(x - 1) < 0.7 && z > h - 1 && y < -4) return pipe(0.96);
      return b < 2.4 ? pipe(0.86) : leather(x, y, 13, 0.96);
    });
    // A silver wing at the heel.
    for (const [a, b, w] of [[[11, 14.6, -4.4], [10.6, 20.4, -4], 2.2], [[12, 13.6, 0], [12, 21, 4], 2.6], [[12, 11, 4.6], [12.4, 16.6, 12], 3]]) quill(f, [[9, 4, -3.6], a, b], w, 0);
    f.orb(9.4, 3.4, -3.4, 1.8, 3, 3, (dx, dy, dz) => (Math.hypot(dy, dz) < 0.5 ? starlight(0.9) : pipe()));
    return stand(f);
  }]],
};

/* ------------------------------ what she carries ------------------------------ */

const silvered = (t, q, x, y, z, side) => met(side > 0 ? O.silverHi : O.silverMid);
const brazen = (t, q, x, y, z, side) => met(side > 0 ? O.brassHi : O.brass);
/** A crescent in the x-z plane about (x, y, z), its back towards `turn`, `fat` through the middle. */
function crescent(f, x, y, z, r, turn, fat, paint) {
  const pts = [];
  for (let i = 0; i <= 18; i++) { const a = turn - 2 + (i / 18) * 4; pts.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r]); }
  f.tube(pts, (t) => 0.45 + (fat - 0.45) * Math.sin(t * Math.PI) ** 0.8, paint, { curve: false });
}
const yew = (a, s) => { const g = Math.sin(a * 0.32 + s * 2.6 + Math.sin(a * 0.11) * 2); return g > 0.5 ? 0x42548c : g < -0.6 ? 0x1d274c : 0x2c3b69; };

const weapons = {
  // Farshot: midnight yew backed in silver, seven stars along each limb and a glass above the hand.
  serethabow() {
    const f = forge({ K: 2.1, x: [-20, 21], y: [-8, 14], z: [-71, 71] });
    const LIMB = [[1.4, 5], [6.6, 15], [7.4, 29], [1.8, 43], [-6.8, 54], [-11, 61], [-9.4, 66.6]];
    const P = smooth(LIMB, 12), at = (t) => { const q = t * (P.length - 1), i = Math.min(P.length - 2, Math.floor(q)), a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: lerp(a[0], b[0], q - i), z: lerp(a[1], b[1], q - i), nx: (b[1] - a[1]) / l, nz: -(b[0] - a[0]) / l }; };
    const belly = prof([0, 2.6], [0.3, 2.7], [0.7, 1.9], [1, 0.9]), backing = prof([0, 2.6], [0.3, 2.5], [0.7, 1.7], [1, 0.8]);
    for (const k of [-1, 1]) {
      f.blade({ path: LIMB.map(([x, z]) => [x, z * k]), l: k > 0 ? belly : backing, r: k > 0 ? backing : belly, h: prof([0, 2.7], [0.4, 2.4], [1, 1.2]), bevel: 1.4, grind: 0.6 }, (p) => {
        const out = p.s * k;
        if (out > p.w * 0.4) return met(p.d < 0.6 ? O.silverHi : wrapT(p.a, 10) < 0.9 ? O.silverLo : O.silverMid);
        return out > p.w * 0.2 ? SEAM : yew(p.a, p.s);
      });
      // Seven stars, and the thread they hang on.
      const S = Array.from({ length: 7 }, (_, i) => { const q = at(0.17 + i * 0.125), r = [3.4, 2.5, 3.8, 2.7, 3.4, 2.4, 2.9][i], off = 2.6 + r; return { p: [q.x + q.nx * off, 0, (q.z + q.nz * off) * k], q, r }; });
      f.tube(S.map((s) => s.p), 0.45, met(O.silverMid));
      for (const { p, q, r } of S) {
        f.tube([[q.x, 0, q.z * k], p], 0.6, met(O.silverHi), { curve: false });
        star(f, p[0], 0, p[2], r, { thick: 1.5, waist: 0.3 });
      }
      for (const t of [0.09, 0.62, 0.84]) { const q = at(t); f.orb(q.x, 0, q.z * k, belly(t) + 0.5, belly(t) + 0.6, 1.1, (dx, dy, dz) => met(dz * k > 0 ? O.brassHi : O.brassMid), 3); }
      // The nock: a brass crescent, its horns to the string.
      crescent(f, -9.4, 0, 66.4 * k, 3.6, k * 0.9, 1.7, brazen);
      // A silver leaf over the riser, on either face.
      for (const s of [-1, 1]) f.blade({ path: [[2.6, 8 * k], [5.8, 15 * k], [7.2, 25 * k]], l: prof([0, 0.9], [0.4, 1.9], [1, 0]), r: prof([0, 0.9], [0.4, 1.9], [1, 0]), h: 0.7, bevel: 0.8, cy: s * 2.6 }, (p) => met(Math.abs(p.s) < 0.4 ? O.silverLo : p.side > 0 ? O.silverHi : O.silverMid));
    }
    f.lathe(-7, 7, prof([-7, 2.6], [0, 2.9], [7, 2.6]), wraps.wind(HIDE_HI, SEAM, 2.6, 0.24), { cx: 1.4 });
    for (const z of [-7.4, 7.4]) ring(f, z, 2.7, O.brassHi, { w: 1.4, cx: 1.4 });
    // The glass, on its arm above the hand, and the rest for the arrow.
    f.tube([[4.2, 1, 12], [4.4, 5, 12.4], [4.4, 7.2, 14.4]], 0.9, met(O.brassHi));
    plate(f, 4.4, 7.6, 18.6, 4.8, 0.9, [1, 0, 0], (u, v, n, r, a) => (r > 3.6 ? met(Math.abs(wrapT((a / TAU) * 8, 1) - 0.5) > 0.42 ? O.brassWhite : r > 4.4 ? O.brassHi : O.brassMid) : Math.abs(n) > 0.62 ? null : glass(0.95 - Math.hypot(u + 1, v - 1.2) * 0.2)));
    quill(f, [[-2, -3.4, 9], [3, -3.8, 9.4], [9.6, -3.4, 11]], 1.6, 1);
    const s = [0, 60.6 * 0.015, -12.4 * 0.015];
    return f.done({ turn: true, whole: true, bowString: { top: s, bottom: [0, -s[1], s[2]], color: 0xd6e8ff, glow: true } });
  },
  // The Fletching Knife: star iron full of small bright pits, a feather for a guard and another for a pommel.
  serethadagger() {
    const f = forge({ K: 3, x: 14, y: 5, z: [-22, 45] });
    const w = prof([0, 2.9], [0.12, 3.3], [0.72, 3.1], [0.9, 1.9], [1, 0]);
    f.blade({ path: [[0, 4], [0, 43]], l: w, r: w, h: prof([0, 1.5], [0.8, 1.2], [1, 0.4]), bevel: 1.7, grind: 0.8 }, (p) => {
      if (p.d < 0.45) return met(0xf2f6ff);
      if (p.d < 1.5) return met(p.side > 0 ? 0xc4cedd : 0x9aa6bc);
      const cx = Math.floor(p.x / 1.5), cz = Math.floor(p.z / 1.7), h = hash3(cx, cz, 5, 51);
      const dx = p.x - (cx + 0.3 + hash3(cx, cz, 5, 52) * 0.4) * 1.5, dz = p.z - (cz + 0.3 + hash3(cx, cz, 5, 53) * 0.4) * 1.7, r = Math.hypot(dx, dz);
      if (h > 0.42 && r < 0.36) return h > 0.86 ? starlight(0.9) : met(0xe8f0ff);
      if (h > 0.42 && r < 0.62) return met(0x2b3246);
      return met(noise(p.x, p.z, 0, 3, 54) > 0.6 ? 0x5a657e : 0x4a546c);
    });
    f.lathe(-9.4, 3, prof([-9.4, 1.9], [-5, 2.25], [0, 2], [3, 2.1]), wraps.wind(HIDE_HI, SEAM, 2, 0.24), { flat: 0.86 });
    ring(f, 2.8, 2.3, O.silverHi, { w: 1 });
    ring(f, -9.6, 2.1, O.silverHi, { w: 1 });
    quill(f, [[-8.6, 0, 6.4], [-3, 0, 3.8], [3, 0, 3.8], [12.4, 0, 8.4]], 2.6, 1, { thin: 1.1 });
    f.orb(0, 0, 4.4, 2.3, 1.9, 1.7, (dx, dy, dz) => (Math.hypot(dx, dz) < 0.55 ? glass(0.9) : pipe()));
    quill(f, [[0, 0, -9.4], [0.7, 0, -13], [4.2, 0, -18.4]], 2.6, 1, { thin: 1.1 });
    return f.done({ whole: true });
  },
};

/* ------------------------------ the cloak ------------------------------ */

/** Feathers laid like slates on a cloth, the upper over the lower: which one is on top at (x, d), and where in it. */
const slate = (x, d, w, h, rows) => {
  const L = h * 1.9;
  for (let r = Math.floor((d - L) / h) + 1; r <= Math.min(rows - 1, Math.floor(d / h)); r++) {
    if (r < 0) continue;
    const v = (d - r * h) / L, half = w * 0.6 * (1 - Math.max(0, (v - 0.34) / 0.66) ** 1.9);
    const i = Math.round(x / w - (r & 1) * 0.5), dx = x - (i + (r & 1) * 0.5) * w;
    if (v <= 1 && Math.abs(dx) < half) return { v, dx, e: Math.min(half - Math.abs(dx), (1 - v) * L), r, i };
  }
  return null;
};
/** The lights that fall down it: where across (-1 to 1), how far down the head of each has come, how long its tail. */
const FALL = [[-0.78, 0.3, 9], [-0.52, 0.72, 15], [-0.24, 0.46, 12], [0.02, 0.88, 17], [0.3, 0.6, 13], [0.56, 0.36, 10], [0.8, 0.8, 14], [-0.9, 0.92, 12], [0.14, 0.2, 7]];
function serethacloak() {
  const LONG = 60;
  const f = forge({ K: 1.7, x: 24, y: [-63, 7], z: [-15, 9] });
  drape(f, {
    top: 13, bot: 19.6, length: LONG, folds: 0.62, deep: 1.5, thick: 1.1, curve: 3.6,
    len: (x, u) => LONG - 1 - Math.abs(Math.sin(u * 8.6)) * 3.6 - (1 - Math.abs(u)) * 0.5,
    paint(p) {
      if (p.inner) return tone(0x1c2850, step(1.1 - p.t * 0.4));
      for (const [u, head, tail] of FALL) {
        const dx = p.x - u * lerp(12, 17.6, p.t), dd = head * LONG - p.d;
        if (Math.abs(dx) + Math.abs(dd) < 2.3 && Math.min(Math.abs(dx), Math.abs(dd)) < 0.6) return starlight(1.1 - (Math.abs(dx) + Math.abs(dd)) * 0.28);
        if (dd > 0 && dd < tail && Math.abs(dx) < 0.56 * (1 - dd / tail) + 0.12) return starlight(0.75 - (dd / tail) * 0.7);
      }
      const s = slate(p.x + 40, p.d, 8, 7.4, 4);
      const low = ease(0.42, 0.66, p.t);
      if (s) {
        if (s.e < 0.8) return plumage(p.t * 1.1, 1.32 - low * 0.3);
        if (Math.abs(s.dx) < 0.32 && s.v < 0.9) return plumage(p.t, 1.5 - low * 0.4);
        return plumage(p.t * 1.3, (p.fold < -0.5 ? 0.86 : 1) * (0.94 + ((s.i * 7 + s.r * 3) % 3) * 0.05));
      }
      // Below the knee there are no more feathers, only the hour they were the colour of.
      if (p.edge < 0.9) return 0x4a5f9e;
      const cx = Math.floor(p.x / 3.1), cz = Math.floor(p.d / 3.1), h = hash3(cx, cz, 9, 61);
      const o = Math.max(Math.abs(p.x - (cx + 0.5) * 3.1), Math.abs(p.d - (cz + 0.5) * 3.1));
      if (h > 0.66 && o < (h > 0.92 ? 0.62 : 0.34)) return h > 0.84 ? starlight(0.8) : 0xaebcdc;
      const band = Math.sin(p.x * 0.16 + p.d * 0.22);
      return tone(band > 0.62 ? 0x26356a : band < -0.7 ? 0x0f1632 : 0x151f44, p.fold < -0.5 ? 0.84 : 1);
    },
  });
  // Over the shoulders the feathers stand off it, in two rows.
  const lie = (x, d) => -4.8 - (1 - Math.min(1, Math.abs(x) / 16) ** 2) * 3.4 - d * 0.03;
  for (const [n, wide, d0, long, w, t, up] of [[6, 13.2, 5, 19, 4.7, 0.42, 1.4], [5, 10.8, 0.6, 14.6, 4.9, 0.12, 2.6]]) for (let i = 0; i < n; i++) {
    const o = (i / (n - 1)) * 2 - 1, x = o * wide;
    plumed(f, [[x * 0.84, -d0, lie(x, d0) - up * 0.6], [x * 0.98, -d0 - long * 0.5, lie(x, d0) - up], [x * 1.12, -d0 - long, lie(x, d0 + long) - up * 0.7]], w, 2, t);
    star(f, x * 1.12, -d0 - long + 1.2, lie(x, d0 + long) - up * 0.7 - 1.2, 2.4, { to: [0, 0, 1], thick: 1.5 });
  }
  f.tube([[-13, 0.4, 1.4], [-7, 1.6, -3.4], [0, 2.2, -5], [7, 1.6, -3.4], [13, 0.4, 1.4]], 1.7, (t, q, x, y, z, side) => met(side > 0 ? O.silverHi : O.silverMid));
  for (const k of [-1, 1]) {
    f.orb(k * 11.8, -0.6, 3, 2.7, 2.7, 1.9, (dx, dy, dz) => (Math.hypot(dx, dy) < 0.4 ? glass(0.95) : pipe()));
    star(f, k * 11.8, -0.6, 4.6, 4.4, { to: [0, 0, 1], metal: true, thick: 1.1, waist: 0.3 });
    // The lights as they come loose.
    f.orb(k * 14.6, -5, -6.4, 0.9, 0.9, 0.9, starlight(1));
  }
  return f.done({ whole: true });
}

const night = () => 0x212b4c;
export const farshot = {
  regalia: { farshotset: suit },
  under: { farshotset: { helm: () => 0x1a2342, body: night, arm: night, legs: night, boots: night, open: true } },
  cover: { farshotset: { skin: night, belt: (x, y, z, b) => (b ? O.silverHi : HIDE_LO) } },
  weapons,
  capes: { serethacloak },
  trails: { serethadagger: { b: [0, 0, 0.12], t: [0, 0, 0.64], col: 0xbfe0ff, hot: 0xffffff } },
};
