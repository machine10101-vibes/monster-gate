import { forge, met, tone, blend, lerp, ease, prof } from '../../forgeKit.js';
import { GRAIN, piece, trunk, fingers, stand } from '../../regalia.js';
import { cog, noise, plate, rivet, sunlight, wrapT } from '../orreryKit.js';

/**
 * What is made of Auronax, the Sunwound Wyrm, and what he leaves (src/data/orreryGear.js): the Sunwound Plate and Noon,
 * the rack forged of his scale and spring, the Long Second and his two trinkets. Three things in all of it: gold scale
 * in lapped plates as big as a hand, his blue spring wound flat, and the Sun Engine's light wherever two pieces meet.
 */
const TAU = Math.PI * 2;
/** His gold, from the seam of a scale to its lip. */
const G = { deep: 0x54300a, lo: 0x8a5210, mid: 0xbc7c1a, gold: 0xde9e2a, hi: 0xffcf62, white: 0xfff0c0 };
/** The spring's steel, blued with heat. */
const S = { lo: 0x10183a, dim: 0x1b2f68, steel: 0x2b4c98, mid: 0x4070cc, hi: 0x8cb6f6, edge: 0xdcecff };
/** The white enamel his teeth and horns are capped in. */
const E = { lo: 0xb8a680, enamel: 0xeadfc4, hi: 0xffffff };

/* ------------------------------ scale, spring and tooth ------------------------------ */

/** Plain gold plate, in two broad tones. */
const gold = (x, y, z, k = 1) => met(tone(noise(x, y, z, 5, 61) > 0.72 ? G.mid : G.gold, k));
/** Blued plate: long dark lames with a pale edge, `every` tall. */
const blued = (z, every = 4.4, k = 1) => { const v = wrapT(z, every); return met(tone(v > every - 0.9 ? S.hi : v < 0.8 ? S.lo : v > every * 0.5 ? S.steel : S.dim, k)); };

/**
 * Lapped scales, round ends down: `c` counts them across and `v` in rows up, each row half a scale over from the last.
 * Gives how far a point lies above the lip of its own scale (`up`) and below the lip that laps it (`under`), in rows, and
 * how far off its middle line (`q`, -1 to 1).
 */
const S0 = { q: 0, up: 0, under: 0, row: 0 };
const BOW = 0.7;
function lap(c, v, s = S0) {
  let r = Math.floor(v);
  let q = (wrapT(c + (r & 1) * 0.5, 1) - 0.5) * 2;
  if (v < r + BOW * q * q) { r--; q = (wrapT(c + (r & 1) * 0.5, 1) - 0.5) * 2; }
  const n = (wrapT(c + ((r + 1) & 1) * 0.5, 1) - 0.5) * 2;
  s.row = r; s.q = q; s.up = v - r - BOW * q * q; s.under = r + 1 + BOW * n * n - v;
  return s;
}
/** The colour of a scale `h` tall at a point of it: the seam under the one above, a bright lip, white at its very tip. */
const scaled = (s, h, k = 1) => {
  if (s.under * h < 0.85) return met(tone(G.deep, k));
  if (s.up * h < 0.95) return met(tone(Math.abs(s.q) < 0.34 ? G.white : G.hi, k));
  return met(tone(s.up > 0.55 ? G.mid : G.gold, k));
};
/** How far it stands out there: most at the lip. */
const raised = (s, out) => out * Math.max(0, 1 - s.up / 1.25);

/**
 * A trunk (see regalia.js) with a hide of scales that really do lap: `n` of them round it, `h` tall, each standing `out`
 * at its lip. `rows(z)` counts the rows up. `on(p)` colours what is bare of scale (0 leaves a hole, null is scale), and
 * `over(p, s)` a point of a scale.
 */
function hide(f, z0, z1, a, front, back, { n = 12, h = 6.4, out = 1.5, rows = (z) => z / h, on = null, over = null, pow = 2.6, core = S.lo, skin = 2.4, inner = 0, k = 1, cx = 0, cy = 0 } = {}) {
  const num = (v) => (typeof v === 'function' ? v : () => v);
  const [A, F, B] = [num(a), num(front), num(back)];
  let m = 0;
  for (let i = 0; i <= 24; i++) { const z = lerp(z0, z1, i / 24); m = Math.max(m, A(z), F(z), B(z)); }
  m += out + 0.4;
  const p = { x: 0, y: 0, z: 0, ang: 0, u: 0, d: 0, front: true };
  f.fill(cx - m, cy - m, z0, cx + m, cy + m, z1, (X, Y, z) => {
    if (z < z0 || z > z1) return null;
    const x = X - cx, y = Y - cy, ax = A(z), b = y < 0 ? F(z) : B(z);
    const flat = (1 - ((Math.abs(x) / ax) ** pow + (Math.abs(y) / b) ** pow) ** (1 / pow)) * Math.min(ax, b);
    if (flat < -out || (inner && flat > inner)) return null;
    if (flat > skin) return core;
    p.x = x; p.y = y; p.z = z; p.front = y < 0; p.ang = Math.atan2(x / ax, -y / b); p.u = p.ang * (ax + b) * 0.5; p.d = flat;
    const bare = on?.(p);
    if (bare !== null && bare !== undefined) return flat < 0 || !bare ? null : bare;
    const s = lap((p.ang / TAU) * n, rows(z));
    if (flat + raised(s, out) < 0) return null;
    const own = over?.(p, s);
    return own === 0 ? null : own ?? scaled(s, h, k);
  });
}

/**
 * A length of the great spring, flat steel wound `r` out from (cx, cy), with the light it holds showing between the
 * turns. `half` leaves off whatever lies behind y = half.
 */
function spring(f, z0, z1, r, { cx = 0, cy = 0, pitch = 5, wide = 0.58, thick = 1.5, turn = 0, light = 0.9, core = 0.62, k = 1 } = {}) {
  const R = typeof r === 'function' ? r : () => r;
  f.lathe(z0, z1, (z) => R(z) * core, (z) => sunlight(light - 0.24 * (1 - Math.cos((z / pitch) * TAU * 0.5))), { cx, cy });
  f.lathe(z0, z1, R, (z, a, q) => {
    if ((1 - q) * R(z) > thick) return null;
    const w = wrapT(z / pitch - a / TAU + turn, 1);
    if (w > wide) return null;
    const e = Math.min(w, wide - w) * pitch;
    return met(tone(e < 0.62 ? S.hi : w > wide * 0.5 ? S.mid : S.steel, k));
  }, { cx, cy });
}

/** The light in a joint: a ring round (cx, cy) from z0 to z1, white-hot along the middle and amber at its edges. */
const glow = (f, z0, z1, r, { cx = 0, cy = 0, on = null } = {}) => f.lathe(z0, z1, r, (z, a, q, x, y) => (on && !on(x, y) ? null : sunlight(1 - Math.abs((z - (z0 + z1) / 2) / ((z1 - z0) / 2)) * 0.8)), { cx, cy });

/** A tooth or a claw, white enamel in a gold root. */
const fang = (t, q, x, y, z, side) => (t < 0.2 ? met(G.hi) : t > 0.8 ? E.hi : tone(E.enamel, side > 0 ? 1.03 : 0.92));
/** Gold claw: dark at the root, white at the point. */
const talon = (t, q, x, y, z, side) => met(t > 0.82 ? G.white : t > 0.45 ? (side > 0 ? G.hi : G.gold) : t < 0.1 ? G.deep : side > 0 ? G.gold : G.mid);
/** A horn: enamel, ringed with gold, gold at the tip. */
const horned = (rings) => (t, q, x, y, z, side) => {
  if (t > 0.86) return met(t > 0.94 ? G.white : G.hi);
  const v = wrapT(t * rings, 1);
  return v < 0.2 ? met(side > 0 ? G.hi : G.mid) : v < 0.3 ? E.lo : tone(E.enamel, side > 0 ? 1.05 : 0.9);
};

/**
 * Rays of the sun round (cx, cz), flat in x and z about y = cy, bright down the ridge: from radius r0 out to len(i) for
 * ray i, at(i) the turn of each from +x, `w` half its foot across, waved when `wave(i)`.
 */
function rays(f, cx, cy, cz, r0, n, at, len, w, { thick = 1.3, wave = () => 0, y = 1 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = at(i), L = len(i), c = Math.cos(a), s = Math.sin(a), W = typeof w === 'function' ? w(i) : w, bend = wave(i);
    const mx = [cx + c * r0, cx + c * L], mz = [cz + s * r0, cz + s * L];
    f.fill(Math.min(...mx) - W, cy - thick, Math.min(...mz) - W, Math.max(...mx) + W, cy + thick, Math.max(...mz) + W, (x, yy, z) => {
      const l = (x - cx) * c + (z - cz) * s, t = (l - r0) / (L - r0);
      if (t < 0 || t > 1) return null;
      const o = -(x - cx) * s + (z - cz) * c + Math.sin(t * Math.PI * 2) * bend * (1 - t * 0.4), half = W * (1 - t) ** 0.8;
      const e = 1 - Math.abs(o) / Math.max(0.3, half);
      if (e < 0 || Math.abs(yy - cy) > thick * (0.35 + 0.65 * e) * (1 - t * 0.55)) return null;
      return met(e > 0.74 ? G.white : o * y > 0 ? G.hi : G.mid);
    });
  }
}

/* ------------------------------ the Sunwound Plate ------------------------------ */

/** The cuirass: how wide it is, and how deep in front and behind, at each height; and where the sun is let into it. */
const CHEST = { a: prof([0, 16.4], [9, 15.4], [25, 17.6], [34, 17.2], [38, 13.6]), front: prof([0, 14.8], [8.6, 14.2], [16, 15.6], [26, 18], [33, 17], [38, 12]), back: prof([0, 14.8], [9, 13.6], [26, 14.6], [38, 11.4]), sun: 25.2 };

const suit = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, 37, [-35, 40], [-9, 50]);
    // The hood: scale over the skull, drawn down behind, open in front from the brow to the chin.
    const round = (z) => (z < 15 ? 1 : Math.sqrt(Math.max(0, 1 - ((z - 15) / 15.6) ** 2)));
    const up = (z) => ((z < 15 ? z : 15 + Math.asin(Math.min(1, (z - 15) / 15.6)) * 14.8) + 3) / 7.4;
    hide(f, -3, 30.5, (z) => 14.2 * round(z), (z) => 14.2 * round(z), (z) => 14.6 * round(z), { n: 10, h: 7.4, out: 1.5, rows: up, pow: 2.2 });
    const mouth = (x, z) => Math.hypot(x / 9.8, z < 8 ? (z - 8) / 13 : (z - 8) / 10.4);
    f.fill(-11, -18, -5, 11, -3, 20, (x, y, z) => (mouth(x, z) < 1 ? 0 : mouth(x, z) < 1.14 && y < -9 && f.has(x, y, z) ? met(S.dim) : null));
    // His upper jaw, thrown open over the brow.
    const W = prof([-31, 4.4], [-27.4, 6.8], [-20, 7.6], [-13, 11.4], [-6, 14.4], [4, 14.8]);
    const top = prof([-31, 26], [-27.4, 29.4], [-21, 29.4], [-13, 32], [-4, 33.6], [6, 31]);
    const bot = prof([-31, 23], [-24, 21.4], [-14, 18.6], [-7, 17.4], [6, 16.6]);
    f.fill(-17, -33, 15, 17, 6, 36, (x, y, z) => {
      const w = W(y), zc = (top(y) + bot(y)) / 2, h = (top(y) - bot(y)) / 2;
      const nose = y < -27.4 ? Math.sqrt(Math.max(0, 1 - ((-27.4 - y) / 4) ** 2)) : 1;
      const flat = (1 - ((Math.abs(x) / (w * nose + 0.01)) ** 2.4 + (Math.abs(z - zc) / (h * nose + 0.01)) ** 2.4) ** (1 / 2.4)) * h;
      if (flat < -1.2) return null;
      if (z < bot(y) + 1.1 && Math.abs(x) < w * 0.84) return flat < 0 ? null : wrapT(y, 3.2) < 1 ? sunlight(0.1) : 0x5a1c0c;
      if (flat > 2.4) return S.lo;
      const s = lap((Math.atan2(x / w, (z - zc) / h) / TAU) * 6, (40 - y) / 8);
      if (flat + raised(s, 1.1) < 0) return null;
      return y < -25 && s.up * 8 > 0.95 ? met(G.gold) : scaled(s, 8, z < zc ? 0.95 : 1.02);
    });
    for (const k of [-1, 1]) {
      // Nostril, eye and the ridge over it.
      f.orb(k * 3.4, -29.4, 27.4, 1.9, 2, 1.7, met(G.hi)); f.orb(k * 3.8, -30.6, 27.6, 1.1, 1.5, 1, () => sunlight(0.6));
      f.orb(k * 10.6, -14.6, 25.4, 3.2, 4.6, 3.2, met(G.deep));
      f.orb(k * 11.2, -15, 25.4, 3.2, 4, 2.4, (dx, dy, dz) => (Math.abs(dy + 0.1) < 0.16 ? 0x3a1404 : sunlight(1 - Math.hypot(dy, dz) * 0.6)));
      f.tube([[k * 6.4, -21.6, 29.4], [k * 11.4, -16.4, 29.6], [k * 15, -8, 30.4], [k * 17.4, 1.6, 34]], [2.3, 0.4], (t, q, x, y, z, side) => met(t > 0.7 ? G.white : wrapT(t * 5, 1) < 0.16 ? G.deep : G.hi));
      // Teeth down from it.
      for (const [y, l] of [[-29.6, 3.6], [-26.6, 6.4], [-22.8, 3.4], [-19.2, 4], [-15.6, 3]]) f.tube([[k * W(y) * 0.84, y, bot(y) + 1.4], [k * W(y) * 0.86, y - 0.4, bot(y) + 1 - l * 0.6], [k * W(y) * 0.8, y + 0.5, bot(y) + 1 - l]], [1.35, 0.3], fang);
      // The lower jaw, a half hoop of gold from the hinge to the chin, its own teeth standing in it.
      const jaw = [[k * 13.8, -1, 6], [k * 13.8, -9, 1], [k * 10.4, -18.6, -3], [k * 5, -25, -4.4], [0, -27, -4.6]];
      f.tube(jaw, prof([0, 3.4], [0.5, 3], [1, 2.7]), (t, q, x, y, z) => { const v = wrapT(t * 5, 1); return v < 0.1 ? met(G.deep) : v < 0.24 ? met(G.white) : met(v > 0.62 ? G.mid : G.gold); });
      for (const [i, l] of [[0.36, 3.4], [0.54, 5.6], [0.7, 3.4], [0.86, 4]]) {
        const j = Math.min(jaw.length - 2, Math.floor(i * 4)), u = i * 4 - j, [x, y, z] = [0, 1, 2].map((e) => lerp(jaw[j][e], jaw[j + 1][e], u));
        f.tube([[x, y, z + 1.6], [x * 1.03, y - 0.6, z + 2 + l * 0.6], [x, y, z + 2 + l]], [1.4, 0.3], fang);
      }
      // The hinge: a wheel of the works, turning in the light.
      f.orb(k * 14, -0.6, 8.6, 2.6, 6.2, 6.2, (dx, dy, dz) => (Math.hypot(dy, dz) > 0.8 ? met(G.hi) : sunlight(0.9 - Math.hypot(dy, dz) * 0.7)));
      cog(f, k * 16, -0.6, 8.6, 5.4, { to: [k, 0, 0], thick: 0.9, teeth: 10, spokes: 5, col: [S.lo, S.steel, S.hi], glow: null });
      // Long horns, swept back under the rays.
      f.tube([[k * 10.6, -4, 22], [k * 18, 3, 22], [k * 23, 14, 18.4], [k * 22.6, 27, 19], [k * 17.6, 37, 27]], prof([0, 4.2], [0.5, 3], [1, 0.4]), horned(9));
      f.orb(k * 12.6, -2, 22, 3.4, 5, 5, (dx, dy, dz) => met(Math.hypot(dy, dz) > 0.7 ? G.hi : G.mid));
    }
    // Three blades down the crown of him.
    for (const [y, z, l] of [[-18.6, 29, 5], [-10.4, 32, 6.6], [-1.6, 33, 8]]) f.tube([[0, y, z], [0, y + l * 0.3, z + l * 0.7], [0, y + l * 1.1, z + l]], [1.9, 0.35], (t) => met(t > 0.7 ? S.edge : t > 0.3 ? S.hi : S.steel));
    // The sunrise behind: a ring of hours, and nine rays standing up out of it.
    const cz = 12, a0 = 0.34;
    f.fill(-24, 9.6, cz, 24, 13, cz + 24, (x, y, z) => {
      const r = Math.hypot(x, z - cz), a = Math.atan2(z - cz, x), o = Math.abs(y - 11.3);
      if (a < a0 - 0.12 || a > Math.PI - a0 + 0.12 || r > 23.4) return null;
      if (r < 15.4) return o < 1 ? met(G.lo) : null;
      if (r < 17 || r > 21.6) return o < 1.7 ? met(Math.abs(r - 16.2) < 0.45 || Math.abs(r - 22.5) < 0.5 ? G.white : G.gold) : null;
      const w = Math.abs(wrapT((a / (Math.PI / 12)), 1) - 0.5) * (Math.PI / 12) * r;
      return o < 1 ? (w > (Math.PI / 24) * r - 0.6 && r > 17.8 && r < 20.8 ? sunlight(0.8) : met(S.dim)) : null;
    });
    rays(f, 0, 11.3, cz, 22.6, 9, (i) => a0 + (i / 8) * (Math.PI - a0 * 2), (i) => 37.4 - Math.abs(i - 4) * 1.9, 3.1, { thick: 1.5, wave: (i) => (i & 1 ? 1 : 0) });
    for (let i = 0; i < 8; i++) { const a = a0 + ((i + 0.5) / 8) * (Math.PI - a0 * 2); f.tube([[Math.cos(a) * 22.6, 11.3, cz + Math.sin(a) * 22.6], [Math.cos(a) * 28, 11.3, cz + Math.sin(a) * 28]], [1.3, 0.4], (t) => sunlight(0.9 - t * 0.7), { curve: false }); }
    for (const k of [-1, 1]) f.orb(k * Math.cos(a0 - 0.14) * 19.4, 11.3, cz + Math.sin(a0 - 0.14) * 19.4, 2.6, 2.2, 2.6, met(G.hi));
    // The neck, and the light in the joint of it.
    trunk(f, -8, -2.4, 12.6, 14, 13.4, (p) => (p.z < -6.8 || p.z > -3.4 ? met(p.z < -6.8 ? G.hi : G.mid) : wrapT(p.u + 1.2, 4) < 2.4 ? sunlight(0.9) : met(S.lo)), { core: S.lo });
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 25, [-28, 19], [-16, 46]);
    // Great scales over the ribs, the shoulders and the back; in front a field of blued steel for the sun, and down the
    // back a strip of it, banded with light, that shows when the spring is off.
    hide(f, 0, 38, CHEST.a, CHEST.front, CHEST.back, {
      n: 10, h: 9.6, out: 1.9, rows: (z) => (z - 9) / 9.6,
      on: (p) => {
        const ax = Math.abs(p.u), z = p.z;
        if (z < 8.8) return z < 1.2 || z > 7.6 ? met(G.hi) : met(z > 5.4 ? S.steel : z < 2.2 ? S.lo : S.dim);
        if (z > 36) return met(G.hi);
        // The joint of breast and back, under the arm.
        const j = Math.abs(Math.abs(p.ang) - 1.62) * 16;
        if (j < 2.2 && z < 33) return j < 1 ? sunlight(0.95) : met(S.dim);
        const strip = p.front ? Math.max(6.4, Math.sqrt(Math.max(0, 14 ** 2 - (z - CHEST.sun) ** 2))) : 7.2;
        if (ax > strip + 1.2) return null;
        if (ax > strip) return met(G.white);
        if (p.front && z > CHEST.sun - 12.6) return met(ax > strip - 1.5 ? S.lo : S.dim);
        const v = wrapT(p.front ? z - 8.8 - ax * 0.12 : z + p.u * 0.24, p.front ? 5.2 : 6.4);
        return v < 1.2 ? sunlight(0.9 - ax * 0.06) : v < 2 ? met(S.lo) : v > 4.6 ? met(S.hi) : met(S.steel);
      },
    });
    // The buckle: his eye, shut to a slit.
    f.orb(0, -15.4, 4.2, 6.4, 2.8, 4.6, (dx, dy, dz) => { const e = Math.hypot(dx / 0.7, dz / 0.6); return e < 1 ? (Math.abs(dx) < 0.13 ? 0x3a1404 : sunlight(1 - e * 0.7)) : met(e < 1.2 ? G.deep : G.hi); });
    // Below the belt a row of loose scale and another under it, and the light in the joint of the hip.
    trunk(f, -2, 0.4, (z) => 16.6 - z * 0.2, (z) => 15 - z * 0.2, (z) => 15 - z * 0.2, (p) => sunlight(p.z < -1 ? 0.3 : 0.9), { core: S.lo });
    hide(f, -15.4, -1.4, (z) => 17.2 - z * 0.24, (z) => 15.6 - z * 0.22, (z) => 15.6 - z * 0.2, { n: 10, h: 7.2, out: 1.8, rows: (z) => (z + 15.4) / 7.2, inner: 1.6, over: (p, s) => (s.row < 0 ? 0 : null) });
    // The collar.
    f.lathe(33, 40, prof([33, 14.6], [36, 13.4], [40, 14.2]), (z, a, q) => (q < 0.8 ? null : z > 38.8 ? met(G.white) : z > 37.8 ? met(G.deep) : met(G.gold)), { cy: 0.4 });
    return stand(f);
  }], ['chest', () => {
    // The sun let into the breast, at a finer grain than the rest: twelve rays laid to the curve of the plate, a well of
    // white light in a rim of gold, and two of the Engine's wheels turning in it.
    const f = piece(2, 17, [-27, -5], [8, 43]), z0 = CHEST.sun, y0 = -18.4;
    f.fill(-16, -24, z0 - 16, 16, -6, z0 + 16, (x, y, z) => {
      const r = Math.hypot(x, z - z0), w = wrapT((Math.atan2(z - z0, x) / TAU) * 12, 1) - 0.5, L = Math.floor(wrapT(Math.atan2(z - z0, x) / TAU, 1) * 12) & 1 ? 12.6 : 15.8;
      const t = (r - 8) / (L - 8), e = 1 - Math.abs(w * (TAU / 12) * r) / (2.4 * (1 - t) ** 0.85);
      if (r < 8 || t > 1 || e < 0) return null;
      const on = -CHEST.front(z) * Math.max(0, 1 - (Math.abs(x) / CHEST.a(z)) ** 2.6) ** (1 / 2.6);
      return y > on + 1.4 || y < on - 0.5 - 1.7 * Math.min(1, e * 1.6) * (1 - t * 0.5) ? null : met(e > 0.7 ? G.white : w > 0 ? G.hi : G.mid);
    });
    plate(f, 0, y0 - 0.6, z0, 9, 3.4, [0, -1, 0], (u, v, q, r) => {
      if (r < 6.8) return q > -0.1 ? null : sunlight(1.1 - r * 0.09);
      const top = 0.95 - ((r - 7.8) / 1.5) ** 2 * 0.5;
      return q > top ? null : met(r < 7.3 ? G.deep : r > 8.4 ? G.gold : r > 7.9 ? G.hi : G.white);
    });
    cog(f, -1.6, y0 - 1.6, z0 + 1.2, 5, { thick: 0.8, teeth: 10, spokes: 5, turn: 0.2, hub: 0.3, col: [S.lo, S.dim, S.steel] });
    cog(f, 3.7, y0 - 2.8, z0 - 3.1, 3.2, { thick: 0.7, teeth: 8, spokes: 0, col: [G.deep, G.gold, G.hi], glow: sunlight });
    return stand(f);
  }], ['back', () => {
    const f = piece(GRAIN.body, 18, [8, 36], [-6, 48]);
    // The great spring down the spine of it, held in three clasps, and on each a pair of the blades that ran down his back.
    spring(f, -2, 40, prof([-2, 4.4], [8, 6.4], [30, 7.2], [40, 5.6]), { cy: 16, pitch: 6.8, wide: 0.6, thick: 1.8, light: 1 });
    for (const [z, l, r] of [[33.4, 13, 8.2], [19.4, 12, 7.9], [5.4, 9, 7.1]]) {
      f.lathe(z - 1.8, z + 1.8, r, (q, a, k) => (k < 0.6 ? null : met(Math.abs(q - z) > 0.9 ? G.hi : G.mid)), { cy: 16 });
      for (const k of [-1, 1]) f.fill(k > 0 ? 3 : -16, 15, z - 6, k > 0 ? 16 : -3, 24 + l, z + l + 6, (x, y, q) => {
        // Broad at the root, raked up, leaning away from the spring.
        const t = (y - 20.4) / l, mid = z + t * t * l * 0.7, w = (1 - Math.max(0, t)) ** 0.7 * 4.8, e = 1 - Math.abs(q - mid) / Math.max(0.5, w);
        return t < -0.3 || t > 1 || e < 0 || Math.abs(k * x - 6.2 - t * l * 0.34) > 0.5 + e * 1.2 ? null : met(e < 0.26 ? G.white : q > mid ? G.hi : G.gold);
      });
    }
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-14, 32], [-25, 36], [-18, 38]);
    // A cap of scale, blued lames under it, light under those.
    const round = (z) => (z < 4 ? 1 : Math.sqrt(Math.max(0, 1 - ((z - 4) / 12) ** 2)));
    glow(f, -14, -11.4, 12.4, { cx: 1, cy: 1, on: (x) => x > -8 });
    f.lathe(-11.8, -3, prof([-11.8, 13.4], [-3, 13]), (z, a, q, x) => (x < -9 ? null : blued(z + 12.2, 4.4)), { cx: 1, cy: 1 });
    hide(f, -6, 16, (z) => 14 * round(z), (z) => 13.6 * round(z), (z) => 13.8 * round(z), { cx: 1, cy: 1, n: 8, h: 8.4, out: 1.7, pow: 2.1, rows: (z) => (z < 4 ? z + 6 : 10 + Math.asin(Math.min(1, (z - 4) / 12)) * 13) / 8.4, over: (p, s) => (p.x < -9 || s.row < 0 ? 0 : null) });
    // A wing folded over it: five blades from one joint in front, each lapping the next below.
    const P = [-12.4, 1.6];
    const blades = [[0.62, 47, 5], [0.34, 45, 4.9], [0.06, 40, 4.7], [-0.22, 33, 4.4], [-0.52, 25, 4]];
    blades.forEach(([th, L, w], i) => {
      const c = Math.cos(th), s = Math.sin(th), out = (4 - i) * 1.05;
      f.fill(4, -17, -18, 32, 36, 38, (x, y, z) => {
        const a = (y - P[0]) * c + (z - P[1]) * s, t = a / L;
        if (t < 0 || t > 1) return null;
        const o = -(y - P[0]) * s + (z - P[1]) * c - 5 * t * t + 1.4;
        const W = w * prof([0, 0.5], [0.3, 0.94], [0.6, 1], [0.82, 0.72], [1, 0])(t), e = 1 - Math.abs(o) / Math.max(0.5, W);
        if (e < 0) return null;
        const wrap = y < 4 ? 1 + 15.2 * Math.sqrt(Math.max(0, 1 - ((y - 4) / 19.4) ** 2)) : 16.2 + (y - 4) * 0.05;
        const d = x - wrap - out - Math.max(0, z - 6) * 0.1;
        if (Math.abs(d) > 0.55 + Math.min(e, 0.5) * 1.1) return null;
        if (Math.abs(o) < 0.72 && t > 0.2 && t < 0.52) return sunlight(0.9);
        if (Math.abs(o) < 1.5 && t > 0.17 && t < 0.56) return met(G.deep);
        return met(e < 0.2 ? G.white : o > 0 ? G.hi : e < 0.42 ? G.mid : G.gold);
      });
    });
    // The joint: a boss with the light at its hub, and the claw his wing walks on.
    f.orb(12.8, -12.6, 2.4, 6.4, 5.4, 6.4, (dx, dy, dz) => { const r = Math.hypot(dx, dz); return dy < -0.5 && r < 0.42 ? sunlight(1.05 - r * 1.4) : r < 0.56 ? met(G.deep) : met(r > 0.8 ? G.hi : G.gold); });
    f.tube([[13.4, -13, 7], [15, -18, 13], [16.4, -16.6, 22]], [2.8, 0.35], talon);
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, [-13, 17], [-12, 26], [-17, 12]);
    // Two rows of scale to a plain cuff of gold, light in the crook of the elbow.
    const r = prof([-15.6, 11.2], [-13, 9.8], [-9, 8.8], [-2, 9.4]);
    hide(f, -12.6, -2, r, r, r, { cy: 1, n: 6, h: 6.6, out: 1.4, pow: 2, rows: (z) => (z + 13.6) / 6.6, skin: 2 });
    f.lathe(-15.6, -10.8, r, (z) => met(z < -14.6 ? G.white : z > -11.6 ? G.hi : G.gold), { cy: 1 });
    glow(f, -3.4, -0.8, 9.4, { cy: 1 });
    f.orb(0.6, 3, 2.6, 9.8, 9, 5.8, (dx, dy, dz, x, y, z) => (dz < -0.64 ? met(G.white) : dz < -0.46 ? met(G.deep) : gold(x, y, z)), 2.3);
    // A blade of the wing behind the elbow.
    f.fill(-2, 9, -4, 3.4, 26, 14, (x, y, z) => { const t = (y - 9) / 15, m = 2 + t * t * 8, w = 4 * (1 - Math.max(0, t)) ** 0.7, e = 1 - Math.abs(z - m) / Math.max(0.5, w); return t > 1 || e < 0 || Math.abs(x - 0.6) > 0.4 + e * 1.4 ? null : met(e < 0.26 ? G.white : z > m ? G.hi : G.gold); });
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 14, [-10, 13], [-17, 4]);
    // Three lames to a finger, light in the knuckle, and a claw at the end of it.
    fingers(f, (t, i, e) => (Math.abs(t - 0.3) < 0.04 && e < 0.42 ? sunlight(0.9) : Math.abs(t - 0.3) < 0.07 ? met(G.hi) : Math.abs(t - 0.62) < 0.025 || Math.abs(t - 0.4) < 0.016 ? met(G.deep) : met(i & 1 ? G.gold : G.mid)));
    for (let i = 0; i < 4; i++) { const y = -5.2 + i * 4.3; f.tube([[-8.6, y, -9.4], [-11.4, y, -6], [-10.4, y, -1.4]], [2, 0.35], talon); }
    f.lathe(-7.4, 0.6, prof([-7.4, 7.4], [-4, 8.8], [0.6, 8.6]), (z, a, q, x, y) => (x < 1.4 ? null : scaled(lap((a / TAU) * 6 + 0.5, (z + 9) / 6.4), 6.4)), { cy: 1 });
    return stand(f);
  }]],
  legs: [['thigh', () => {
    const f = piece(GRAIN.body, [-13, 17], [-16, 12], [-30, 2]);
    hide(f, -27, -2, prof([-27, 9.8], [-3, 11]), prof([-27, 10], [-14, 11], [-3, 11]), 9.4, { cx: 1, cy: 0.8, n: 6, h: 8.6, out: 1.8, pow: 2.3, rows: (z) => (z + 27) / 8.6, on: (p) => (p.y > 4 ? 0 : p.y > 2.6 ? met(G.hi) : null), over: (p, s) => (s.row < 0 ? met(S.steel) : null) });
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-12, 17], [-22, 11], [-25, 11]);
    // The greave: plain plate at the sides, and in front a slot the length of the shin with the spring wound tight in it.
    f.lathe(-23.4, -5, prof([-23.4, 10], [-20, 9.6], [-13, 11], [-5, 9.8]), (z, a, q, x, y) => {
      if (y > 5) return null;
      if (y < 0 && Math.abs(x - 1) < 4.2) return sunlight(0.5);
      if (y > 3.8 || z < -22.2) return met(G.hi);
      return scaled(lap((a / TAU) * 4 + 0.5, (z + 23.4) / 9.4), 9.4);
    }, { cx: 1, cy: 0.6 });
    spring(f, -21.4, -6.4, 4.6, { cx: 1, cy: -8.4, pitch: 3.8, wide: 0.6, thick: 1.4, light: 1 });
    for (const k of [-1, 1]) f.tube([[1 + k * 5.6, -9.4, -5], [1 + k * 6, -10.4, -13], [1 + k * 5.2, -8.8, -22.4]], 1.45, met(G.hi));
    f.lathe(-23.6, -20.8, 6.4, (z) => met(z < -22.4 ? G.white : G.gold), { cx: 1, cy: -6.6 });
    // The knee: one great scale lapped down over the top of the greave, light above and below.
    glow(f, -7.2, -4.8, 9.9, { cx: 1, cy: 0.5, on: (x, y) => y < 5 });
    glow(f, 5, 7.4, 9.7, { cx: 1, cy: 0.5, on: (x, y) => y < 5 });
    f.orb(1, -4.4, 0.4, 9.2, 8, 6.4, (dx, dy, dz, x, y, z) => (Math.abs(dz) > 0.76 ? met(G.white) : Math.abs(dz) > 0.6 ? met(G.deep) : gold(x, y, z)), 2.4);
    f.fill(-8, -19, -9, 10, -5, 9, (x, y, z) => {
      const u = Math.abs(x - 1), w = z > 2 ? 7 * Math.sqrt(Math.max(0, 1 - ((z - 2) / 5.6) ** 2)) : 7 * Math.sqrt(Math.max(0, 1 - ((2 - z) / 9.4) ** 2));
      const s = -12 - (2 - z) * 0.24 + u * u * 0.08, e = w - u;
      return e < 0 || Math.abs(y - s) > 1.2 ? null : met(e < 1 || z < -6 ? G.white : z > 1 ? G.mid : G.gold);
    });
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-13, 15], [-31, 20], [-9, 8]);
    // Four broad lames lapped down to the toes, a sole that glows at the edge.
    f.fill(-10, -18, -8.2, 12, 11, 4, (x, y, z) => {
      const u = x - 1, v = wrapT(-y + 2, 5.6), w = 9 - Math.max(0, -y - 8) * 0.12, h = (y < -4 ? 2 + (y + 4) * 0.42 : 2.6) + (v > 4.6 ? 0.5 : 0);
      const q = (Math.abs(u) / w) ** 3.4 + (y > 5 ? ((y - 5) / 5.4) ** 2 : 0);
      if (q > 1 || z > h) return null;
      if (z < -6.9) return sunlight(q > 0.6 ? 0.3 : 0.1);
      if (z < -5.6) return met(G.hi);
      if (y > 4) return gold(x, y, z);
      return met(v > 4.6 ? G.white : v < 0.9 ? G.deep : v > 2.6 ? G.gold : G.mid);
    });
    for (const [x, l] of [[-5.4, 10], [1, 12.4], [7.4, 10]]) f.tube([[1 + (x - 1) * 0.86, -14.4, -4.2], [x, -20, -3], [1 + (x - 1) * 1.1, -16 - l, -7.4]], [3, 0.5], talon);
    f.tube([[1, 9, -4], [1, 14, -2.6], [1, 18.4, -7]], [2.6, 0.45], talon);
    // The ankle.
    glow(f, 1.2, 3.6, 10.8, { cx: 1 });
    f.lathe(3.4, 7, prof([3.4, 11.4], [7, 10.8]), (z) => met(z > 5.8 ? G.white : z < 4.2 ? G.deep : G.gold), { cx: 1 });
    return stand(f);
  }]],
};

/** Blued plate under the scale, gold at the lip of each lame. */
const bluedUnder = (x, y) => (y % 5 === 4 ? S.hi : y % 5 === 0 ? S.lo : S.steel);
export const wyrm = {
  regalia: { sunwyrmset: suit },
  under: { sunwyrmset: { helm: () => S.dim, body: bluedUnder, legs: bluedUnder, boots: bluedUnder, open: true } },
  cover: { sunwyrmset: { skin: bluedUnder, belt: (x, y, z, b) => (b ? G.hi : S.dim) } },
};
