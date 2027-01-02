import { lit, met, tone, prof } from '../../forgeKit.js';
import { GRAIN, piece, trunk, dome, fingers, stand } from '../../regalia.js';
import { bloom } from '../castleKit.js';
import { RED, CRM, PLUM, TEAL, G, BLK, WHT, NIGHT, GREY, INK, gilt, gesso, cloth, canvas, dapple, bulb, loop, round, coin, tassel, star, moon, enamel, waxing, abs, sin, cos, min, max, hypot, atan2, floor, PI, TAU, hash3, noise, step, wrapT } from './carnivalPaint.js';

/**
 * The three suits of the Midnight Carnival (src/data/midCasGear.js):
 *
 *   pennyseerset    The Seer's Shawls: a wound turban with an eye in it, a shawl sewn with cards, the booth's own curtain for skirts
 *   ringmasterset   Centre Ring Regalia: wine-red tails, a hat with the moon in the band, gold braid that ends in bulbs
 *   gallopset       Gilded Gallop Plate, forged: a carousel horse, with somebody inside it
 */
/** Where the front of a body (`a` half wide, `b` deep) is, at x across it. */
const front = (a, b, x, pow = 2.6) => -b * max(0, 1 - (abs(x) / a) ** pow) ** (1 / pow);

/* ------------------------------ the Seer's Shawls ------------------------------ */

const PV = (u, t = 0.3, k = 1) => cloth(PLUM, u, t, k), TS = (u, t = 0.3, k = 1) => cloth(TEAL, u, t, k, 1.2);
const SH = { a: prof([0, 23], [22, 20.4], [32, 19], [39, 14]), f: prof([0, 19], [22, 18], [32, 16.6], [39, 12.6]), b: prof([0, 20], [22, 18.6], [32, 17], [39, 12.6]) };
/** A card on the shawl: (u, v) across and up it, -1 to 1; `face` 0 is its back. */
const card = (u, v, face) => {
  const e = min(1 - abs(u), (1 - abs(v)) * 1.5);
  if (e < 0.13) return face ? CRM.hi : met(G.hi);
  if (!face) { const q = abs(u) / 0.62 + abs(v) / 0.72; return q < 0.34 || (q > 0.74 && q < 1) ? met(G.hi) : q < 0.74 ? TEAL.hi : PLUM.hi; }
  if (e < 0.24) return RED.hi;
  const V = v * 1.5;
  if (face === 1) { const a = atan2(u, V), q = hypot(u, V); return q < 0.34 ? met(G.hi) : q < 0.86 && wrapT(a * 1.28, 1) < 0.45 ? met(G.mid) : WHT.hi; }
  if (face === 2) return waxing(-u / 0.62, V / 0.62, 0.34) ? WHT.edge : NIGHT.hi;
  return hypot(u / 0.72, V / (0.46 - abs(u) * 0.3)) < 1 ? (hypot(u, V) < 0.24 ? INK : TEAL.edge) : WHT.hi;
};

const shawls = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, [-26, 26], [-23, 25], [-16, 47]);
    dome(f, 15, 18, 37, 14, 15, 15, (p) => PV(p.ang * 9 + p.z, 0.2), { core: PLUM.lo });
    // Wound on the slant, plum and teal by turns, and every turn crossing the last one over the brow.
    for (const [z, r, tilt, w, C] of [[16.6, 15, 1.6, 4.2, PLUM], [20.6, 16.4, -4.4, 4.5, TEAL], [25, 15.8, 4.6, 4.8, PLUM], [29.6, 13.4, -4.2, 4.7, TEAL], [34, 9.6, 3, 4.4, PLUM], [38, 5, -1.6, 4, TEAL]])
      f.tube(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * TAU; return [sin(a) * r, 1 - cos(a) * r * 1.04, z + sin(a) * tilt + cos(a) * 1.4]; }), w, (t, q, x, y, Z, side) => {
        const s = sin(side * 1.9 + sin(t * TAU) * 1.4);
        return abs(side) > w - 0.9 ? C.lo : s < -0.7 ? C.lo : s > 0.3 ? C.hi : C.mid;
      }, { flat: 0.78, curve: false });
    f.orb(0, 1, 41, 4.4, 4.4, 3.2, (dx, dy, dz) => (abs(dz + 0.3) < 0.16 ? met(G.edge) : TS(atan2(dy, dx) * 5, 0.1)));
    // The loose end, over one shoulder, hemmed in coins.
    f.tube([[13, 6, 19], [18.4, 10, 12], [17.4, 9, 2], [19, 7, -8]], prof([0, 2.4], [1, 4.6]), (t, q, x, y) => (t > 0.95 ? met(G.edge) : t > 0.9 ? met(G.lo) : TS(y * 1.4, t)), { flat: 0.34 });
    for (let i = 0; i < 4; i++) coin(f, [19, 3.4 + i * 2.5, -11.4], [1, 0, 0], 1.5);
    // The eye: gilt lids, white enamel, a moonstone in the middle; it looks at you.
    f.fill(-9, -24, 17, 9, -12, 33, (x, y, z) => {
      const u = x / 7.8, v = (z - 25) / 5, lid = v > 0 ? 1 - u * u : 0.86 - u * u * 0.86, e = lid - abs(v), Y = -19.4 + u * u * 2.6, p = hypot(x, z - 25);
      if (abs(u) > 1 || e < 0 || y > Y + 2.4) return null;
      const h = e < 0.24 ? 1.1 : p < 2.7 ? 1.4 - (p / 2.7) ** 2 : 0.1;
      if (Y - y > h) return null;
      if (e < 0.24) return met(e < 0.1 ? G.hi : G.edge);
      if (p < 2.5) return hypot(x + 0.8, z - 26) < 0.9 ? lit(0xf4fbff) : lit(x + z - 25 > 0.6 ? 0x8cb4e4 : 0x5c84c0);
      return p < 3.2 ? met(G.lo) : WHT.edge;
    });
    for (let i = -4; i <= 4; i++) { const a = i * 0.24; f.tube([[sin(a) * 5.4, -18.6 + abs(i) * 0.24, 25 + cos(a) * 4.8], [sin(a) * 9.4, -17.4 + abs(i) * 0.5, 25 + cos(a) * (i & 1 ? 8.4 : 10)]], [0.9, 0.4], met(G.edge)); }
    // Coins to the brow, in two rows, and a hoop at each ear.
    for (const [n, z, r, s] of [[13, 16, 16.6, 1.5], [12, 13.2, 16.2, 1.35]]) for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 2.5; coin(f, [sin(a) * r * 0.98, 0.6 - cos(a) * r, z + abs(a) * 0.5], [sin(a), -cos(a), 0], s); }
    f.tube(Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - 0.5) * 2.7; return [sin(a) * 16.2, 0.6 - cos(a) * 16.4, 17.8 + abs(a) * 0.5]; }), 0.8, met(G.edge), { curve: false });
    for (const k of [-1, 1]) f.tube(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * TAU; return [k * 14.4, -1 + sin(a) * 3, 3.6 + cos(a) * 3.6]; }), 0.85, met(G.edge), { curve: false });
    f.fill(-16, -3, 6, 16, 1.4, 16, (x, y, z) => (abs(x) < 13.4 || abs(x) > 14.8 || hypot(y + 1, 0) > 0.8 ? null : met(G.hi)));
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 24, [-22, 23], [-8, 44]);
    const A = prof([-6, 17.4], [3, 16.8], [20, 17.4], [39, 13]), B = prof([-6, 15.4], [4, 15], [22, 16.4], [39, 11.6]);
    trunk(f, -6, 39, A, B, prof([-6, 15.6], [9, 14.6], [39, 11.6]), (p) => {
      const ax = abs(p.x), g = 2.4 + max(0, p.z) * 0.05;
      if (p.z < -4.4) return met(wrapT(p.u, 2) < 0.8 ? G.lo : G.edge);
      if (p.front && ax < g) return wrapT(p.z + ax * 0.7, 4) < 1.1 ? met(G.hi) : TEAL.hi;
      if (p.front && ax < g + 1) return met(wrapT(p.z, 4) < 1.4 ? G.edge : G.mid);
      // Boned, a gilt thread along each bone.
      return abs(wrapT(p.ang * 3.6 + 0.5, 1) - 0.5) < 0.05 && p.z < 22 ? met(G.mid) : PV(p.u * 1.3, 0.2);
    }, { core: PLUM.lo });
    // The shawl: shut at the breast, a point of it down the back, a fringe all along.
    const foot = (a) => { const q = abs(a); return q < 0.3 ? 21.4 - q * 12 : q < 1.7 ? 17.8 - (q - 0.3) * 4 : 12.2 - (q - 1.7) * 9; };
    trunk(f, -3, 40, SH.a, SH.f, SH.b, (p) => {
      const h = p.z - foot(p.ang), a = abs(p.ang), open = p.z > 29 ? (p.z - 29) * 0.062 : 0;
      if (h < 0 || (p.front && a < open)) return null;
      if (h < 1.3) return met(G.edge);
      if (h < 2.2) return TEAL.lo;
      if (p.d > 1.1) return TEAL.lo;
      return p.front && a < open + 0.07 ? met(G.hi) : abs(wrapT(p.ang * 5 + p.z * 0.14, 1) - 0.5) < 0.05 || abs(wrapT(p.ang * 5 - p.z * 0.14, 1) - 0.5) < 0.05 ? TEAL.edge : TS(p.ang * 15, 0.2);
    }, { inner: 2.1 });
    for (let i = 0; i < 56; i++) {
      const a = ((i + 0.5) / 56 - 0.5) * TAU, z = foot(a), w = SH.a(z), b = cos(a) > 0 ? SH.f(z) : SH.b(z), q = (abs(sin(a)) ** 2.6 + abs(cos(a)) ** 2.6) ** (-1 / 2.6), x = sin(a) * q * (w - 0.8), y = -cos(a) * q * (b - 0.8);
      f.tube([[x, y, z + 0.4], [x * 1.03, y * 1.03, z - 5.4 - (i & 1)]], [0.75, 1.05], (t) => (t < 0.24 ? met(G.hi) : i % 3 ? TEAL.hi : TEAL.edge), { curve: false });
    }
    // Cards, sewn on: three of them showing, the rest face down.
    const sewn = (a, z, turn, face, w = 3.7) => {
      const b = cos(a) > 0 ? SH.f(z) : SH.b(z), q = (abs(sin(a)) ** 2.6 + abs(cos(a)) ** 2.6) ** (-1 / 2.6), c = [sin(a) * q * SH.a(z), -cos(a) * q * b, z], n = [sin(a) * b, -cos(a) * SH.a(z), 3.4];
      const l = hypot(...n), e = n.map((v) => v / l), U = [-e[1], e[0], 0], ul = hypot(U[0], U[1]), V = [-e[2] * e[0] / ul, -e[2] * e[1] / ul, ul], ct = cos(turn), st = sin(turn), h = w * 1.5;
      f.fill(c[0] - 7, c[1] - 7, c[2] - 7, c[0] + 7, c[1] + 7, c[2] + 7, (x, y, Z) => {
        const p = [x - c[0], y - c[1], Z - c[2]], o = p[0] * e[0] + p[1] * e[1] + p[2] * e[2], u0 = (p[0] * U[0] + p[1] * U[1]) / ul, v0 = p[0] * V[0] + p[1] * V[1] + p[2] * V[2], u = (u0 * ct + v0 * st) / w, v = (v0 * ct - u0 * st) / h;
        return abs(u) > 1 || abs(v) > 1 || o < -1.6 || o > 0.95 ? null : o < -0.2 ? CRM.mid : card(u, v, face);
      });
    };
    sewn(-0.6, 28, 0.16, 1, 4); sewn(0.62, 28.4, -0.14, 2, 4); sewn(0.7, 18, -0.3, 3, 3.9);
    for (const [a, z, t] of [[-0.72, 17.6, 0.26], [-1.24, 21.6, 0.3], [1.24, 21.6, -0.2], [1.66, 24, -0.1], [-1.7, 24, 0.14], [2.2, 20, 0.16], [-2.2, 20, -0.2], [2.72, 27, -0.1], [-2.72, 27, 0.12], [PI, 17, 0.05], [2.6, 13.6, 0.24], [-2.6, 13.6, -0.2], [PI, 6, 0]]) sewn(a, z, t, 0);
    // A brass hand holds it shut, an eye in the palm.
    const Y = front(SH.a(24), SH.f(24), 0) - 1.2;
    f.orb(0, Y, 23.6, 4.2, 1.7, 4.2, (dx, dy, dz) => { const e = 1 - (dx / 0.74) ** 2 - abs(dz) / 0.44; return e > 0 ? (hypot(dx, dz) < 0.24 ? lit(0x7ca8dc) : e > 0.3 ? WHT.edge : met(G.lo)) : met(dz > 0 ? G.edge : G.hi); }, 2.6);
    for (let i = 0; i < 4; i++) { const k = (i - 1.5) / 1.5, l = i === 1 || i === 2 ? 1 : 0; f.tube([[k * 2.9, Y - 0.1, 26.6], [k * 3.5, Y - 0.3, 30 + l], [k * 3.8, Y + 0.3, 32.6 + l * 1.4]], [1.2, 0.9], (t) => met(abs(t - 0.45) < 0.06 ? G.lo : t > 0.84 ? WHT.edge : G.edge)); }
    f.tube([[3.4, Y, 22.4], [6, Y - 0.2, 24.6], [6.8, Y + 0.2, 27.4]], [1.4, 1], (t) => met(t > 0.84 ? WHT.edge : G.edge));
    f.lathe(17.6, 20.4, prof([17.6, 3.4], [20.4, 2.6]), (z) => met(wrapT(z, 1.4) < 0.5 ? G.lo : G.edge), { cy: Y + 0.3, flat: 0.55 });
    for (const x of [-2, 0, 2]) coin(f, [x, Y - 0.4, 15.8 - (x ? 0 : 1)], [0, -1, 0], 1.4);
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-15, 19], [-16, 18], [-22, 15]);
    f.lathe(-20, 12, prof([-20, 11], [-12, 12], [0, 12.6], [8, 10.6], [12, 6]), (z, a, q, x) => (x < -9.6 ? null : q < 0.84 ? PLUM.lo : z < -18.4 ? met(G.hi) : PV(a * 11 + sin(z * 0.2), (4 - z) / 30)), { cx: 1, cy: 1 });
    for (const z of [-6, -13]) f.lathe(z - 1, z + 1, 13, (Z, a, q, x) => (x < -9.6 || q < 0.86 ? null : met(wrapT(a * 9 + Z, 1) < 0.34 ? G.lo : G.edge)), { cx: 1, cy: 1 });
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, [-20, 23], [-20, 27], [-34, 5]);
    f.lathe(-18, 3.6, prof([-18, 9.5], [3.6, 10.4]), (z, a, q) => (q < 0.8 ? TEAL.lo : TS(a * 9, 0.3)), { cx: 1, cy: 1 });
    // Brass bangles, which do not match.
    for (const [z, r] of [[-16.8, 10.4], [-14, 10.9], [-11.4, 10.6]]) f.lathe(z - 1, z + 1, r, (Z, a, q) => (q < 0.84 ? null : met(wrapT(a * (r > 10.7 ? 3 : 7), 1) < 0.24 ? G.lo : z < -14.4 ? 0xe0bc68 : G.hi)), { cx: 1, cy: 1 });
    // The wide sleeve: short before, long behind, teal inside, a coin at every turn of the hem.
    const foot = (a) => -9.5 - 17 * max(0, 0.5 + 0.5 * sin(a)) ** 1.5, R = (z) => 11 + max(0, 3 - z) ** 1.15 * 0.2;
    f.lathe(-28, 4, R, (z, a, q) => {
      const h = z - foot(a), w = sin(a * 7);
      if (h < 0 || q < 0.83 + w * 0.02) return null;
      if (q > 0.98 + w * 0.02) return null;
      return h < 1.4 ? met(G.edge) : q < 0.885 + w * 0.02 ? TS(a * 11, 0.2) : h < 2.2 ? TEAL.hi : h < 3 ? met(G.mid) : tone(w > 0.5 ? PLUM.hi : w < -0.5 ? PLUM.lo : PLUM.mid, 1);
    }, { cx: 1, cy: 1 });
    for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, z = foot(a), r = R(z) * 0.95; coin(f, [1 + cos(a) * r, 1 + sin(a) * r, z - 1.1], [cos(a), sin(a), 0], 1.5); }
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 14, [-10, 13], [-17, 3]);
    // Fingerless; the joints are painted on.
    fingers(f, (t, i, e) => (t > 0.5 ? null : t > 0.45 ? met(G.hi) : abs(t - 0.1) < 0.02 || abs(t - 0.31) < 0.02 ? INK : abs(t - 0.1) < 0.045 || abs(t - 0.31) < 0.045 ? CRM.hi : e > 0.8 ? PLUM.lo : PLUM.mid));
    f.lathe(-7.4, 0.6, prof([-7.4, 7.6], [-4, 8.6], [0.6, 8.6]), (z, a, q, x, y) => (x < 1.4 ? null : z > -0.6 ? met(G.hi) : hypot(y - 1, z + 3.6) < 1.4 ? met(G.edge) : PLUM.mid), { cy: 1 });
    return stand(f);
  }]],
  legs: [['chest', () => {
    const f = piece(GRAIN.body, 29, [-27, 28], [-47, 7]);
    const out = (z) => max(0, -z), N = 15, lane = (a) => abs(a) < 0.34;
    trunk(f, -45, 1, (z) => 17.4 + out(z) * 0.21, (z) => 15.6 + out(z) * 0.19, (z) => 15.8 + out(z) * 0.22, (p) => {
      const s = cos(p.ang * N), h = p.z + 45, t = out(p.z) / 45;
      if (lane(p.ang)) {
        // The strip down the front: the moon on it, from new to old.
        if (p.d > 2.2) return null;
        const e = 0.34 - abs(p.ang), x = p.x;
        if (e < 0.045 || h < 1.4) return met(G.edge);
        for (let i = 0; i < 5; i++) { const u = x / 3.3, v = (p.z + 6.4 + i * 8) / 3.3, r = hypot(u, v); if (r < 1) return [waxing(u, v, 0.3), waxing(u, v, 0.55), true, waxing(-u, v, 0.55), waxing(-u, v, 0.3)][i] ? WHT.edge : NIGHT.mid; if (r < 1.22) return met(G.mid); }
        return TS(p.ang * 34, t, 0.96);
      }
      if (p.d < (1 - s) * 0.9 * (0.3 + t) || p.d > 3.6) return null;
      if (h < 1.3) return met(G.edge);
      if (h > 2 && h < 2.8) return met(G.mid);
      return tone(s > 0.5 ? PLUM.hi : s > -0.2 ? PLUM.mid : s > -0.75 ? PLUM.lo : PLUM.deep, step(1.08 - t * 0.16));
    }, { pow: 2.3 });
    // At every pleat a gilt cord, down from the belt, and a tassel at the end of it, high and low by turns.
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU - PI + PI / N * 0; if (abs(a) < 0.38) continue;
      const P = (z) => { const A = 17.4 + out(z) * 0.21, B = (cos(a) > 0 ? 15.6 + out(z) * 0.19 : 15.8 + out(z) * 0.22), q = (abs(sin(a)) ** 2.3 + abs(cos(a)) ** 2.3) ** (-1 / 2.3); return [sin(a) * q * (A + 0.3), -cos(a) * q * (B + 0.3), z]; }, z1 = i & 1 ? -20 : -28;
      f.tube([P(0), P(z1 / 2), P(z1)], 0.9, (t) => met(wrapT(t * -z1, 1.7) < 0.6 ? G.lo : G.edge), { curve: false });
      const p = P(z1 - 1.4); tassel(f, p[0], p[1], p[2], 7.4, 1.5);
    }
    // The belt: a teal scarf with coins sewn along it.
    trunk(f, -3.4, 4.6, 18.6, 16.8, 17, (p) => (wrapT(p.z + sin(p.ang * 2) * 1.2, 2.8) < 0.6 ? TEAL.lo : TS(p.z * 2.4 + p.ang, 0.1)), { inner: 2.6 });
    for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, q = (abs(sin(a)) ** 2.6 + abs(cos(a)) ** 2.6) ** (-1 / 2.6); coin(f, [sin(a) * q * 18.4, -cos(a) * q * 16.8, -4.2], [sin(a), -cos(a), 0], 1.6); }
    return stand(f);
  }], ['thigh', () => {
    const f = piece(1, [-15, 17], [-16, 16], [-30, 4]);
    f.lathe(-29, 2, prof([-29, 10.4], [2, 10.6]), (z, a, q) => (q < 0.8 ? null : PV(a * 10, 0.5, 0.9)), { cx: 1, cy: 0.6 });
    return stand(f);
  }], ['knee', () => {
    const f = piece(1, [-13, 16], [-16, 14], [-16, 7]);
    f.lathe(-15, 6, prof([-15, 9.8], [6, 10.4]), (z, a, q) => (q < 0.8 ? null : z < -13.6 ? met(G.hi) : PV(a * 10, 0.6, 0.9)), { cx: 1, cy: 0.4 });
    return stand(f);
  }]],
  boots: [['knee', () => {
    const f = piece(GRAIN.limb, [-13, 16], [-15, 15], [-25, -6]);
    // Teal stockings with a gilt clock up the side, tied at the ankle.
    f.lathe(-24, -7, prof([-24, 9], [-14, 9.8], [-7, 10.2]), (z, a) => (abs(a) < 0.3 && star((a * 10) / 2, (z + 14) / 3.4, 4, 0.3) > 0 ? met(G.edge) : wrapT(a * 3.5, 1) < 0.16 ? TEAL.lo : TEAL.mid), { cx: 1, cy: 0.4 });
    for (const z of [-21, -18.4]) f.lathe(z - 1, z + 1, 10.2, (Z, a) => met(wrapT(a * 8 + Z, 1) < 0.4 ? G.lo : G.edge), { cx: 1, cy: 0.4 });
    return stand(f);
  }], ['foot', () => {
    const f = piece(GRAIN.limb, [-13, 15], [-32, 14], [-10, 9]), B = [1, -22.4, -2.6], R = 5;
    // Velvet, a gilt edge to the sole, the toe drawn up over what it has hold of.
    f.fill(-9, -22, -8.6, 11, 11, 5, (x, y, z) => {
      const u = x - 1, w = y > -5 ? 8.6 : 8.6 * max(0, 1 - ((-5 - y) / 17) ** 2) ** 0.55, h = (y < -3 ? 2.4 + (y + 3) * 0.16 : 3.4) - (u / 9) ** 2 * 2.4;
      if (abs(u) > w || z > h || (y > 4 && ((y - 4) / 6.4) ** 2 + (u / 8.6) ** 2 > 1)) return null;
      return z < -7.2 ? 0x2a1a12 : z < -6 ? met(G.edge) : z > h - 1 && y > -4 ? TEAL.hi : hypot(u / 1.1, y + 9) < 3.2 && z > 0 ? met(hypot(u / 1.1, y + 9) < 1.6 ? G.edge : G.mid) : noise(x, y, z, 1.1, 3) > 0.7 ? PLUM.hi : PLUM.mid;
    });
    trunk(f, 1, 7, 9.6, 10.4, 10.2, (p) => (p.z > 5.4 ? met(G.edge) : PV(p.u, 0.2)), { core: PLUM.lo });
    // The claw, and the ball of glass. They click.
    f.orb(...B, R, R, R, (dx, dy, dz) => (hypot(dx + 0.34, dz - 0.5) < 0.24 ? lit(0xf0f8ff) : dx * 0.5 + dz > 0.36 ? met(0xa8bccc) : sin(dx * 5 + dz * 7) > 0.4 ? met(0x54788c) : met(0x35566c)));
    for (const [dx, up] of [[-1, 0.3], [-0.34, 1], [0.34, 1], [1, 0.3]]) f.tube([[1 + dx * 4, -15, 0.4 + up], [1 + dx * 5.4, -19.4, 1.8 + up * 2.4], [1 + dx * 5.2, -25, 1 + up * 1.6], [1 + dx * 3.6, -28, -2.4 + up]], prof([0, 1.8], [0.5, 1.6], [1, 0.6]), (t, q, x, y, z, side) => met(t > 0.8 ? WHT.edge : abs(t - 0.4) < 0.05 || abs(t - 0.66) < 0.04 ? G.lo : side > 0 ? G.edge : G.hi));
    return stand(f);
  }]],
};

/* ------------------------------ Centre Ring Regalia ------------------------------ */

/** Wine-red leather, soft as a glove: creased where it bends. */
const wine = (u, v, seed = 0, k = 1) => { const c = sin(u * 0.5 + sin(v * 0.23 + seed) * 2.2 + seed); return tone(RED.mid, step(k * (c > 0.9 ? 1.18 : c < -0.93 ? 0.72 : 1))); };
const black = (a, z, k = 1) => { const s = abs(wrapT(a + 2.2 + PI, TAU) - PI); return tone(s < 0.12 ? BLK.edge : s < 0.34 ? BLK.hi : BLK.mid, k); };
const braid = (t, q, x, y, z, side) => met(wrapT((x + z) * 0.9, 1.8) < 0.5 ? G.lo : side > 0 ? G.edge : G.hi);
const RA = prof([-4, 17.2], [2, 16.6], [10, 16], [26, 17.2], [34, 16.4], [39, 13]), RF = prof([-4, 15.4], [4, 15], [22, 17], [32, 15.4], [39, 11.6]);
const chestAt = (x, z) => front(RA(z), RF(z), x);

const regalia = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, [-25, 25], [-25, 25], [-5, 55]);
    // Hair, cut short, and grey over the ears.
    trunk(f, 0, 17, 13.5, 13.4, 14.4, (p) => (p.y < -3 || p.z < 3 + max(0, 4 - p.y) * 0.9 ? null : sin(p.ang * 26 + p.z * 0.2) > 0.3 ? 0x3a3438 : 0x1e1a1e), { inner: 2 });
    // The hat. Somebody has sat on the left of it, or hit it.
    const W = prof([15, 14], [26, 13.4], [40, 14.4], [51, 16.2]);
    trunk(f, 15, 51.4, W, W, W, (p) => {
      const dent = hypot((p.x + 15) / 6.6, (p.y + 4) / 9.4, (p.z - 37) / 6.6);
      if (dent < 1) return dent > 0.8 && p.d < 3.4 ? BLK.edge : null;
      if (p.z > 50.2 && p.d > 1) return p.d < 2.2 ? null : BLK.hi;
      if (p.z < 25.4 && p.z > 17) return p.z < 18.2 || p.z > 24.2 ? met(G.hi) : cloth(RED, p.z * 2.2 + sin(p.ang * 3), 0.1);
      if (dent < 1.2) return BLK.lo;
      // Silk: it has a nap, and the lamps run down it in two long lines.
      const s = abs(wrapT(p.ang - 0.75 + PI, TAU) - PI), q = abs(wrapT(p.ang + 0.95 + PI, TAU) - PI);
      return p.z > 50 ? BLK.edge : s < 0.1 ? 0x6c6474 : min(s, q) < 0.24 ? BLK.edge : q < 0.5 || s < 0.4 ? BLK.hi : BLK.mid;
    }, { pow: 2.1, core: BLK.lo, skin: 6 });
    // The brim, rolled up at the sides, corded with gilt.
    f.fill(-24, -23, 12, 24, 23, 24, (x, y, z) => {
      const q = hypot(x / 22, y / 21), h = 15.6 + (x / 22) ** 4 * 5 - (y / 21) ** 2 * 1.6, e = (1 - q) * 21;
      return q > 1 || q < 0.58 || abs(z - h) > 1.1 ? null : e < 1.1 ? met(G.edge) : z < h ? RED.lo : BLK.hi;
    });
    // The moon in the band, white enamel, as it is on the front of the tent.
    f.fill(-9, -24, 14, 9, -11, 34, (x, y, z) => { const [d, what] = moon(x / 7.6, (z - 25) / 7.6), Y = -sqrtish(14.4, x) - 2; return !what || y < Y - min(1, max(0, d) * 5) * 1.2 || y > Y + 2 ? null : enamel(d, what, met(G.edge)); });
    // A half mask, from the cheek down. It is a very good smile.
    trunk(f, -3.4, 10.4, 14.3, 15.8, 9, (p) => {
      const ax = abs(p.x), top = 7.2 - max(0, 3 - ax) * -0.9 - (ax > 8 ? (ax - 8) * -0.5 : 0);
      if (p.y > -4 || p.z > top || p.z < -2.8 + (ax / 13) ** 2 * 4) return null;
      const e = min(top - p.z, p.z + 2.8 - (ax / 13) ** 2 * 4, (-4 - p.y) * 0.8);
      if (e < 0.9) return met(G.edge);
      const m = p.x / 8.4, mid = 0.7 + m * m * 3.4, h = 1.65 * max(0, 1 - m * m) ** 0.7;
      if (abs(m) < 1 && abs(p.z - mid) < h + 0.5) return abs(p.z - mid) > h - 0.35 ? RED.hi : abs(p.z - mid) < 0.3 || wrapT(p.x, 2.2) < 0.42 ? INK : WHT.edge;
      if (abs(abs(m) - 1.04) < 0.07 && p.z > mid - 1.4 && p.z < mid + 1.6) return INK;
      return hypot(ax - 10, p.z - 5.2) < 1.9 ? 0xa4564a : WHT.hi;
    }, { pow: 2.2, inner: 1.7 });
    f.orb(0, -16.6, 7.6, 2, 2.4, 2.4, (dx, dy, dz) => (dz > 0.5 ? met(G.edge) : WHT.edge));
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 21, [-23, 20], [-9, 47]);
    const gap = (z) => (z < 20 ? 4.4 + max(0, 4 - z) * 0.4 : 4.4 + (z - 20) * 0.1);
    trunk(f, -6, 39, RA, RF, prof([-6, 15.6], [9, 14.2], [26, 15.2], [39, 11.6]), (p) => {
      const ax = abs(p.x), g = gap(p.z);
      if (p.front && ax < g) {
        // The waistcoat: cream, buttoned, a point to either side at the foot.
        if (p.d < 1.3) return null;
        return p.z > 31 ? (ax < 0.6 || wrapT(ax, 1.7) < 0.4 ? WHT.mid : WHT.edge) : abs(ax) < 0.34 ? CRM.lo : wrapT(p.x + p.z, 3) < 0.42 || wrapT(p.x - p.z, 3) < 0.42 ? CRM.mid : CRM.hi;
      }
      const l = ax - g, w = p.z > 30.6 && p.z < 32 ? 3.4 : 2.4 + (p.z - 15) * 0.27;
      if (p.front && p.z > 15 && l < w) return l < 0.8 || w - l < 0.8 ? met(G.hi) : BLK.hi;
      if (p.front && l < 1) return met(G.hi);
      if (!p.front && abs(ax - 5 - max(0, p.z - 8) * 0.24) < 0.5) return met(G.mid);
      return p.z < -4.8 ? met(G.hi) : wine(p.u, p.z, 1);
    }, { core: RED.lo, skin: 2.6 });
    // Collar, black outside and red in, and a bow tie.
    trunk(f, 35, 46, (z) => 13.4 + (z - 35) * 0.24, (z) => 12.2 + (z - 35) * 0.2, (z) => 12.2 + (z - 35) * 0.26, (p) => { const a = abs(p.ang), lip = 40 + min(1, max(0, a - 0.66)) * 5.6; return a < 0.6 || p.z > lip ? null : lip - p.z < 1.1 || a < 0.68 ? met(G.edge) : p.d > 1 ? RED.mid : BLK.hi; }, { inner: 2, pow: 2.2 });
    f.lathe(36, 40, 11.8, (z, a, q, x, y) => (q < 0.84 || y > -4 ? null : WHT.edge));
    for (const k of [-1, 1]) f.fill(k > 0 ? 0 : -7, -17, 32, k > 0 ? 7 : 0, -12, 41, (x, y, z) => { const u = abs(x), h = 1 + u * 0.44; return u > 6.4 || abs(z - 36.6) > h || abs(y + 14.6) > 1 + sin(u) * 0.3 ? null : h - abs(z - 36.6) < 0.6 ? met(G.hi) : sin(u * 2) > 0.3 ? BLK.edge : BLK.hi; });
    f.orb(0, -15, 36.6, 1.5, 1.5, 1.7, met(G.edge));
    // Five rows of braid, each ending in a bulb. A third of them have gone.
    [2.4, 7.6, 12.8, 18, 23.2].forEach((z, i) => { for (const k of [-1, 1]) {
      const g = gap(z) + (z > 15 ? 2.8 + (z - 15) * 0.27 : 0.6), e = 13 + i * 0.16, at = (x, dz) => [k * x, chestAt(x, z + dz) - 0.7, z + dz];
      f.tube([at(g, 0.7), at((g + e) / 2, 0.9), at(e - 1, 0.7)], 0.9, braid); f.tube([at(g, -0.9), at((g + e) / 2, -1.1), at(e - 1, -0.7)], 0.9, braid);
      f.tube(loop([0, 0, 0], 1, { n: 10 }).map(([u, v]) => at((g + e) / 2 + u * 1.9, v * 2.1)), 0.8, met(G.edge), { curve: false });
      const c = at(e + 0.7, 0); round(f, [c[0], c[1] + 0.2, c[2]], [k * 0.5, -1, 0], 2.3, 0.9, (q) => met(q > 0.7 ? G.edge : G.lo)); bulb(f, [c[0] + k * 0.3, c[1] - 1, c[2]], 1.75, ![1, 4, 6].includes(i * 2 + (k > 0 ? 1 : 0)));
    } });
    for (const z of [1, 6, 11, 16]) f.orb(0, -RF(z) + 0.9, z, 1, 0.8, 1, met(G.edge));
    // The watch chain.
    f.tube([[-4.4, -RF(9) + 0.4, 10.4], [-2, -RF(7) - 0.5, 6.6], [1.4, -RF(7) - 0.5, 6.4], [4.4, -RF(9) + 0.4, 9.6]], 0.72, (t) => met(wrapT(t * 11, 1) < 0.36 ? G.lo : G.edge));
    return stand(f);
  }], ['chest', () => {
    // The tails: to the knee, cut away in front, all the small stars on the inside.
    const f = piece(GRAIN.body, 28, [-22, 31], [-39, 5]);
    const hem = (a) => -3 - 33 * min(1, max(0, (a - 0.9) / 1.2)) ** 1.1, out = (z) => max(0, -z);
    trunk(f, -37, 1, (z) => 17.8 + out(z) * 0.13, (z) => 15.8 + out(z) * 0.08, (z) => 16 + out(z) * 0.3, (p) => {
      const a = abs(p.ang), h = p.z - hem(a), split = (PI - a) * 20 - 0.5 - out(p.z) * 0.1;
      if (a < 0.9 || h < 0 || (p.z < -5 && split < 0)) return null;
      const e = min(h * 0.8, (a - 0.9) * 17, p.z < -5 ? split : 9), s = sin(a * 12), k = floor(p.z / 4), cu = wrapT(p.u + (k & 1) * 2.4, 4.8) - 2.4, cv = wrapT(p.z, 4) - 2;
      if (p.d > 1.15) return p.d > 2.2 ? null : e < 1 ? met(G.hi) : star(cu / 1.4, cv / 1.4) > 0 ? met(0xe0bc68) : NIGHT.mid;
      if (e < 1.1) return met(G.edge);
      // One corner of each is turned back, so that they show.
      if (h < 11 && a > 2.2 && split < 11 - h) return 11 - h - split < 1.1 ? met(G.edge) : star(cu / 1.5, cv / 1.5) > 0 ? met(0xe0bc68) : NIGHT.mid;
      return e > 1.7 && e < 2.3 ? met(G.mid) : tone(s > 0.7 ? RED.hi : s < -0.7 ? RED.lo : RED.mid, 1);
    }, { pow: 2.3 });
    for (const k of [-1, 1]) { round(f, [k * 4, 16.4, -0.6], [0, 1, 0], 2.2, 1, (q) => met(q > 0.7 ? G.edge : G.lo)); bulb(f, [k * 4, 17.6, -0.6], 1.6, k > 0); }
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-15, 24], [-21, 23], [-22, 17]);
    f.lathe(-20, 10, prof([-20, 10.4], [-8, 11.8], [2, 12.4], [10, 9]), (z, a, q, x) => (x < -9.6 ? null : q < 0.84 ? RED.lo : abs(a + 1.57) < 0.05 ? RED.lo : wine(a * 11, z, 3)), { cx: 1, cy: 1 });
    // The epaulette: gold cord wound round and round on itself.
    f.orb(3, 1, 9.8, 12, 10.6, 3.8, (dx, dy, dz) => { if (dz < -0.4) return null; const r = hypot(dx, dy), w = wrapT(r * 4.4 + atan2(dy, dx) / TAU, 1); return met(w < 0.2 ? G.deep : wrapT(atan2(dy, dx) * (4 + r * 14) * 0.9 + w * 1.4, 1.6) < 0.5 ? G.mid : w > 0.5 ? G.hi : G.edge); }, 2.4);
    f.orb(3, 1, 13.4, 2.6, 2.6, 1.9, (dx, dy, dz) => met(dz > 0.3 ? G.edge : G.hi));
    // And bulbs for the fringe. Some of them still go.
    for (let i = 0; i < 15; i++) {
      const a = -2.1 + (i / 14) * 4.2, c = cos(a), s = sin(a), long = 5.4 + (i & 1) * 3;
      f.tube([[3 + c * 11, 1 + s * 9.8, 9], [3 + c * 13.4, 1 + s * 12, 6.4], [3 + c * 13.8, 1 + s * 12.4, 8 - long]], 1, (t) => met(wrapT(t * 7, 1) < 0.34 ? G.lo : G.edge));
      bulb(f, [3 + c * 13.9, 1 + s * 12.5, 6.6 - long], 1.75, i % 3 !== 1);
    }
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, [-17, 21], [-18, 20], [-27, 5]);
    f.lathe(-18, 3.6, prof([-18, 9.6], [-8, 10.6], [3.6, 10.6]), (z, a, q) => (q < 0.8 ? RED.lo : wine(a * 11, z, 5)), { cx: 1, cy: 1 });
    // Deep black cuffs, three bulbs for buttons.
    f.lathe(-18.8, -3.6, prof([-18.8, 11.4], [-3.6, 14]), (z, a, q) => { const lip = -4 - max(0, 0.6 - abs(a - 0.2)) * 5.4; if (z > lip || q < 0.84) return null; const e = min(lip - z, z + 18.8); return e < 1.1 ? met(G.edge) : e > 1.9 && e < 2.6 ? met(G.mid) : q < 0.92 ? RED.lo : black(a, z); }, { cx: 1, cy: 1 });
    for (const [z, on] of [[-16, true], [-12.4, false], [-8.8, true]]) { const r = 11.4 + (z + 18.8) * 0.17; round(f, [1 + r * 0.98, 1 - r * 0.2, z], [1, -0.2, 0], 1.9, 0.9, (q) => met(q > 0.66 ? G.edge : G.lo)); bulb(f, [1 + r + 0.9, 1 - r * 0.2, z], 1.3, on); }
    // Something up it: two cards, just out past the edge.
    for (const [a, t, red] of [[-1.25, 0.14, 0], [-1.6, -0.1, 1]]) {
      const c = cos(a), s = sin(a), r = 10.6 + red * 0.9;
      f.fill(-8, -14, -26, 12, -4, -15, (x, y, z) => { const o = (x - 1) * c + (y - 1) * s - r, u0 = -(x - 1) * s + (y - 1) * c, v0 = z + 19, u = u0 * cos(t) + v0 * sin(t), v = v0 * cos(t) - u0 * sin(t); if (abs(o) > 0.62 || abs(u) > 3 || abs(v) > 5) return null; const e = min(3 - abs(u), 5 - abs(v)); return e < 0.5 ? CRM.lo : hypot(u, (v + 1.8) * 0.9) < 1.2 ? (red ? RED.hi : INK) : WHT.edge; });
    }
    // White cotton at the wrist.
    f.lathe(-20.4, -18, 9.6, (z, a, q) => (q < 0.8 ? null : WHT.hi), { cx: 1, cy: 1 });
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 14, [-10, 13], [-17, 3]);
    fingers(f, (t, i, e) => (wrapT(t * 5, 1) < 0.1 && t < 0.8 ? WHT.lo : e > 0.8 ? WHT.mid : WHT.hi));
    f.lathe(-7.4, 0.6, prof([-7.4, 7.6], [-4, 8.6], [0.6, 8.6]), (z, a, q, x, y) => (x < 1.4 ? null : z < -1 && [-3, 1, 5].some((v) => abs(y - v) < 0.45) ? INK : WHT.edge), { cy: 1 });
    f.orb(9.4, 1, -0.4, 1.2, 1.4, 1.4, met(G.edge));
    return stand(f);
  }]],
  legs: [['chest', () => {
    const f = piece(GRAIN.body, [-20, 30], [-20, 22], [-24, 8]);
    trunk(f, -7, 5, 17, 15, 15.2, (p) => (p.z > -3 ? (p.z < -1.8 || p.z > 3.8 ? met(G.mid) : BLK.hi) : black(p.ang, p.z)), { inner: 3 });
    f.fill(-4, -18, -2.6, 4, -12, 4.6, (x, y, z) => { const r = hypot(x, z - 1) / 3.6; return r > 1 || y < -16.6 + r * r ? null : r > 0.78 ? met(G.edge) : waxing(x / 2.8, (z - 1) / 2.8, 0.36) ? WHT.edge : NIGHT.mid; });
    // The whip, coiled, on a loop at the hip. It is for show.
    f.tube([[14, 7, 2], [20.4, 7, 0], [20.8, 7, -4]], 1.3, met(G.hi));
    const coil = Array.from({ length: 86 }, (_, i) => { const a = i * 0.27, r = 7.2 - i * 0.022; return [20.8 + i * 0.052, 7 + sin(a) * r, -10.6 + cos(a) * r * 1.1]; });
    f.tube(coil, 1.15, (t, q, x, y, z, side) => (wrapT(t * 78 + side * 0.3, 1) < 0.3 ? 0x1c100a : side > 0 ? 0x6a4028 : 0x4a2a1a), { curve: false });
    f.tube([[22, 12, -9], [23.2, 15, -1], [22.4, 15.4, 5]], [1.5, 1.9], (t) => (t < 0.1 || t > 0.9 ? met(G.edge) : wrapT(t * 9, 1) < 0.24 ? met(G.mid) : RED.hi));
    f.tube([[25, 2, -14], [25, 1.4, -19], [24, 2.6, -23]], [0.8, 0.5], (t) => (t > 0.7 ? RED.hi : 0x4a2a1a));
    return stand(f);
  }], ['thigh', () => {
    const f = piece(GRAIN.limb, [-15, 17], [-16, 16], [-30, 4]);
    f.lathe(-29, 2, prof([-29, 10.2], [-12, 11.6], [2, 11]), (z, a, q) => (q < 0.8 ? null : abs(a) < 0.17 ? met(abs(a) < 0.05 ? G.mid : G.edge) : abs(a) < 0.23 ? BLK.lo : black(a * 1, z)), { cx: 1, cy: 0.6 });
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-13, 16], [-16, 14], [-14, 8]);
    f.lathe(-12, 6, prof([-12, 9.6], [0, 10.4], [6, 10.3]), (z, a, q) => (q < 0.8 ? null : abs(a) < 0.17 ? met(abs(a) < 0.05 ? G.mid : G.edge) : abs(z) < 3 && abs(sin(z * 2.2)) < 0.2 && abs(a + 1.57) < 0.8 ? BLK.lo : black(a, z)), { cx: 1, cy: 0.4 });
    return stand(f);
  }]],
  boots: [['knee', () => {
    const f = piece(GRAIN.limb, [-14, 17], [-17, 16], [-25, 1]);
    // You can see your face in them, and somebody standing behind it.
    f.lathe(-24, -5, prof([-24, 9.4], [-19, 9.2], [-11, 11], [-5, 11]), (z, a, q, x, y) => {
      if (y < 0) { const u = x - 1, v = z + 15.4; if (hypot(u - 1.5, v - 2.4) < 1.5 || hypot((u - 1.5) / 2.6, (v + 1.4) / 2) < 1) return 0x6a6070; if (hypot(u + 2.4, v - 5) < 1.2 || (abs(u + 2.4) < 1.7 && v < 3.8 && v > -3) || (abs(u + 2.4) < 1.9 && abs(v - 6.2) < 0.5) || (abs(u + 2.4) < 1.1 && v > 6 && v < 8.4)) return BLK.edge; }
      const s = abs(a - 0.5), w = abs(a + 2.7); return s < 0.07 ? 0x7c7486 : s < 0.2 || w < 0.16 ? BLK.edge : BLK.mid;
    }, { cx: 1, cy: 0.4 });
    f.lathe(-11, -0.4, prof([-11, 12.8], [-2, 12.6], [-0.4, 11.8]), (z, a, q) => { const foot = -10.6 + max(0, sin(-a)) ** 8 * -0; return z < foot || q < 0.82 ? null : z < foot + 1.1 || z > -1.3 ? met(G.edge) : z < foot + 2.4 && z > foot + 1.7 ? met(G.mid) : wine(a * 11, z, 7, 1.06); }, { cx: 1, cy: 0.4 });
    return stand(f);
  }], ['foot', () => {
    const f = piece(GRAIN.limb, [-13, 15], [-26, 25], [-10, 10]);
    f.fill(-9, -25, -8.6, 11, 12, 5, (x, y, z) => {
      const u = x - 1, w = y > -6 ? 8.4 : 8.4 * max(0, 1 - ((-6 - y) / 18) ** 2) ** 0.58, h = (y < -3 ? 2.6 + (y + 3) * 0.24 : 3.6) - (u / 9) ** 2 * 2, sole = y > 3 ? -4.2 : y > -4 ? -6.6 + (y + 4) * 0.34 : -6.6;
      if (abs(u) > w || z > h || (y > 5 && ((y - 5) / 6) ** 2 + (u / 8.6) ** 2 > 1)) return null;
      if (z < sole) return y > 3 && z > -8.2 ? BLK.lo : y > 3 || z > -8 ? (y > 3 || y < -4 ? BLK.lo : null) : null;
      if (z < sole + 0.9) return met(G.lo);
      return hypot((u + 3) / 2, (y + 16) / 4) < 1 && z > h - 1 ? 0x8c8496 : hypot((u + 2.4) / 3.4, (y + 14) / 7) < 1 && z > h - 1 ? BLK.edge : y < -19 ? BLK.hi : BLK.mid;
    });
    trunk(f, 0, 6, 9.6, 10.6, 10.4, (p) => black(p.ang, p.z), { core: BLK.lo });
    // The spur: a strap, a shank, and a star to go round.
    f.lathe(-2.6, -0.4, prof([-2.6, 10.6], [-0.4, 10.4]), (z, a, q) => (q < 0.84 ? null : met(G.hi)), { cx: 1, cy: 1 });
    f.tube([[1, 10.6, -1.4], [1, 14.4, -0.6], [1, 17, 0.4]], 1.3, met(G.edge));
    round(f, [1, 18.4, 0.6], [1, 0, 0], 5.2, 0.9, (q, o, u, v) => (star(u, v, 6, 0.42) < 0 ? null : q < 0.2 ? met(G.lo) : met(wrapT(atan2(v, u) * 0.955, 1) < 0.5 ? G.edge : G.hi)));
    return stand(f);
  }]],
};
function sqrtish(r, x) { return max(0, r * r - x * x) ** 0.5; }

/* ------------------------------ Gilded Gallop Plate ------------------------------ */

const GA = prof([-6, 17.4], [2, 16.8], [10, 17], [26, 19], [34, 17.6], [40, 13.4]), GF = prof([-6, 16], [4, 16.4], [16, 20], [26, 20.4], [34, 17], [40, 11.8]);
const deepAt = (x, z) => front(GA(z), GF(z), x, 2.3);
const ROSE = [[RED.lo, RED.hi, 0xb85c50], [0x6a4c30, CRM.mid, CRM.edge], [0x4a1e30, 0x843c50, 0xb87480]];
const leaf = (f, a, b, c, w, cols = [TEAL.lo, TEAL.hi]) => f.tube([a, b, c], (t) => 0.4 + w * sin(PI * min(1, t * 0.9 + 0.1)), (t, q) => (q > 0.76 ? met(G.hi) : q < 0.24 ? cols[0] : cols[1]), { flat: 0.55 });
/** Gold leaf laid over hair: locks of it, a dark line between. */
const lock = (t, q, x, y, z, side) => { const s = sin(side * 2.6 + t * 9); return met(t > 0.94 ? 0xe0bc68 : q > 0.9 ? G.mid : s > 0.5 ? 0xe0bc68 : s < -0.5 ? G.lo : G.hi); };
/** Dapples on a round limb. */
const coat = (a, z, r, k = 1) => dapple(cos(a) * r, sin(a) * r, z, k);

const gallop = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, [-20, 20], [-35, 22], [-7, 42]);
    // The neck of it, which is where the head goes; a dark slot in the throat to see out of.
    dome(f, -3, 17, 31, 14.2, 15.2, 15.4, (p) => {
      if (p.z < -1.2) return met(G.edge);
      if (p.z < 0.2) return met(G.lo);
      if (p.front && abs(p.x) < 11.4 && p.z > 7.4 && p.z < 13.6) return p.d < 2.2 ? null : abs(wrapT(p.x + 1.5, 3) - 1.5) < 0.5 ? met(G.lo) : 0x0c090c;
      return dapple(p.x, p.y, p.z);
    }, { core: GREY.crack, skin: 3 });
    // The skull and the long nose, the lip drawn up off the teeth.
    const UP = [[0, 2, 23.4], [0, -8, 24.4], [0, -17, 21], [0, -24.6, 17], [0, -29, 15]], LOW = [[0, -6, 2], [0, -14, 2.4], [0, -21, 3.8], [0, -25.6, 6]];
    f.tube(UP, prof([0, 11.4], [0.3, 10.6], [0.62, 7.2], [0.84, 6.6], [1, 5]), (t, q, x, y, z) => (t > 0.9 ? 0x4a4046 : t > 0.84 ? 0x5a4e54 : dapple(x, y, z, z > 26 ? 1.06 : 1)), { flat: 0.94 });
    f.tube(LOW, prof([0, 9.6], [0.5, 6.4], [0.86, 5], [1, 3.6]), (t, q, x, y, z) => (t > 0.9 ? 0x4a4046 : z > 6.8 ? 0x5e1a20 : dapple(x, y, z, 0.94)), { flat: 0.74 });
    for (const k of [-1, 1]) {
      // Gums and teeth, more of them than is usual.
      f.tube([[k * 2, -28.6, 11.4], [k * 5, -24.6, 12], [k * 6.2, -17, 13.4]], 1.4, () => 0x7c2a30);
      f.tube([[k * 1.6, -26.6, 8], [k * 4, -22.6, 7.2], [k * 5.4, -16, 6.4]], 1.3, () => 0x7c2a30);
      for (let i = 0; i < 6; i++) { const t = i / 5, x = k * (1.3 + 4.6 * t ** 0.6), y = -29.6 + t * 12; f.block(x, y, 10.3 + t * 1.6, 1.15, 1.15, 1.9, (X, Y, Z) => (Z < 9 + t * 1.6 ? WHT.hi : WHT.edge), 0.5); f.block(x * 0.9, y + 2, 8.6 - t * 0.8, 1.05, 1.1, 1.5, () => WHT.hi, 0.5); }
      // Nostrils, blown wide.
      f.orb(k * 4, -29.6, 17.4, 2.7, 2.9, 2.7, (dx, dy, dz) => (hypot(dx - k * 0.3, dz) < 0.56 && dy < 0 ? 0x5e1a20 : 0x5a4e54));
      // The wild eye: gilt lids, a great deal of white.
      f.orb(k * 9.4, -8, 25, 3.2, 4.8, 4.4, (dx, dy, dz) => { const r = hypot(dy + 0.16, dz - 0.06); return r < 0.3 ? 0x0c0a0c : r < 0.46 ? 0x5a2a14 : hypot(dy + 0.34, dz - 0.3) < 0.14 ? 0xffffff : r > 0.86 ? 0x7c2a30 : WHT.edge; });
      f.tube([[k * 10.6, -13.6, 23.8], [k * 12.4, -9, 29.4], [k * 11.4, -3, 27], [k * 10.4, -1.4, 23.6]], [1, 1.6], gilt);
      f.tube([[k * 10.4, -13.6, 23.6], [k * 11.4, -9, 20.6], [k * 11, -3, 21.6]], [1, 1.2], gilt);
      // Ears, flat back.
      f.tube([[k * 7, 2, 32], [k * 9.6, 8, 36.4], [k * 11, 15, 37], [k * 11.6, 20, 34.6]], prof([0, 2.6], [0.4, 3.2], [1, 0.5]), (t, q, x, y, z, side) => (side < -1.2 ? 0x7c4a4a : dapple(x, y, z)), { flat: 0.6 });
    }
    // The bridle: red, edged in gilt; a jewel on the brow, a rose where the straps meet.
    const strap = (t, q, x, y, z, side) => (abs(side) > 1.15 ? met(G.edge) : wrapT(t * 15, 1) < 0.16 ? met(G.hi) : RED.hi);
    f.tube(loop([0, 0, 0], 1, { n: 20 }).map(([u, v]) => [u * 8.2, -19.4 - v * 3.4, 18.2 + v * 7.2]), 1.9, strap, { flat: 0.6, curve: false });
    f.tube([[-12, -3, 27.6], [-8, -8, 33.4], [0, -10.4, 35.6], [8, -8, 33.4], [12, -3, 27.6]], 1.9, strap, { flat: 0.7 });
    f.tube([[0, -10.6, 35.2], [0, -15, 30.4], [0, -19.6, 26.2]], 1.8, strap, { flat: 0.7 });
    for (const k of [-1, 1]) { f.tube([[k * 12.4, -2, 27], [k * 13.4, -5, 18], [k * 10.4, -14, 15], [k * 8.4, -18.4, 15.6]], 1.8, strap, { flat: 0.7 }); bloom(f, k * 14.2, -4, 17, 3.6, { to: [k, 0, 0], cols: ROSE[0] }); round(f, [k * 9, -18.6, 14.4], [k, -0.3, 0], 2.6, 1, (q) => met(q > 0.66 ? G.edge : q < 0.3 ? G.lo : G.hi)); }
    round(f, [0, -12.4, 35.6], [0, -0.72, 0.7], 4.6, 1.4, (q, o) => (q > 0.74 ? met(wrapT(o * 3, 1) < 0.2 ? G.lo : G.edge) : null)); f.orb(0, -12.6, 35.8, 3.3, 3, 3, (dx, dy, dz) => (hypot(dx + 0.3, dz - 0.4) < 0.26 ? lit(0xf0fbff) : lit(dx + dz > 0.2 ? 0x3cc0a8 : 0x1c7c70)));
    return stand(f);
  }], ['head', () => {
    // The mane: gold leaf, and always streaming out behind, whatever the wind is doing.
    const f = piece(1.25, [-16, 16], [-15, 46], [0, 54]);
    for (const [i, [x, y, z, l, up]] of [[0, -9, 36, 30, 9], [0.8, -4, 37, 38, 11], [-0.8, 1, 37, 44, 8], [0.6, 6, 36, 42, 3], [-0.6, 10, 33, 38, 0], [0.6, 13, 28, 34, -3], [-0.6, 14.4, 22, 30, -5], [0, 14.6, 15, 24, -6]].entries()) for (const k of [-1, 0, 1]) {
      const w = i * 1.3 + k, e = 1 - abs(k) * 0.16;
      f.tube([[x + k * 1.4, y, z], [x + k * 3.4, y + l * 0.26 * e, z + up * 0.7 + 1.4 + sin(w) * 1.2], [x + k * 5 + sin(w) * 1.6, y + l * 0.58 * e, z + up * 0.8 - 1 + cos(w) * 2.4], [x + k * 5.6 + cos(w) * 2, min(44, y + l * 0.86 * e), z + up * 0.5 - 1 + sin(w * 1.7) * 3], [x + k * 5 + sin(w * 2) * 2, min(45, y + l * 1.0 * e), z + up * 0.6 + 2.4 + sin(w * 1.7) * 3]], prof([0, 2], [0.3, 3.1], [0.7, 2.2], [1, 1]), lock, { flat: 0.55 });
    }
    // The forelock, blown back between the ears.
    for (const k of [-1, 0, 1]) f.tube([[k * 1.4, -10, 36], [k * 3, -6, 41.4], [k * 5.4, 1, 42.4], [k * 6.4, 8, 40.4]], [2.1, 0.5], lock, { flat: 0.6 });
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 24, [-29, 23], [-9, 45]);
    const BK = prof([-6, 16], [9, 15], [26, 16.2], [40, 12]);
    trunk(f, -6, 40, GA, GF, BK, (p) => {
      const ax = abs(p.x), e = min(p.z + 6, 40 - p.z), side = abs(abs(p.ang) - 1.6);
      if (e < 2) return e < 0.6 || e > 1.5 ? met(G.lo) : met(G.edge);
      if (side < 0.05) return met(G.lo);
      if (side < 0.12) return gesso(p.x, p.y, p.z);
      // Where the pole went, and what they stopped it with.
      if (!p.front) { const q = hypot(p.x, p.z - 20); if (q < 7) return q > 5.8 ? met(G.edge) : q > 5 ? met(G.lo) : q > 4.4 ? null : 0x6a4e2c; }
      // A carved muscle or two: the chest of something that pulls.
      const crease = p.front && p.z < 32 && (ax < 0.5 || abs(p.z - 11 - ax * 0.5 - ax * ax * 0.02) < 0.5);
      return crease ? GREY.crack : dapple(p.x, p.y, p.z, p.front && p.z > 12 && ax > 2 ? 1.05 : 0.96);
    }, { pow: 2.3, core: GREY.lo, skin: 1.9 });
    round(f, [0, BK(20) - 0.4, 20], [0, 1, 0], 4.3, 1.1, (q, o, u, v) => (q > 0.84 ? 0x4a3420 : sin(hypot(u + 0.2, v) * 15) > 0.2 ? 0x8a6a42 : 0x6a4e2c));
    // The gorget: red and gilt, and the collar's own bulbs.
    trunk(f, 36, 45, (z) => 14 + (z - 36) * 0.14, (z) => 12.6 + (z - 36) * 0.1, (z) => 12.6 + (z - 36) * 0.12, (p) => (p.z > 43.6 || p.z < 37.2 ? met(G.edge) : abs(wrapT(p.ang * 5, 2) - 1) < 0.12 ? met(G.hi) : canvas(p.ang * 12, p.z, 4, 0.94)), { inner: 2.2, pow: 2.2 });
    // Gilt scrolls down either side.
    for (const k of [-1, 1]) {
      const S = (cx, cz, r, from, turn) => Array.from({ length: 14 }, (_, i) => { const a = from + (turn * i) / 13, q = r * (1 - i / 16), x = cx + cos(a) * q, z = cz + sin(a) * q; return [k * x, deepAt(x, z) - 0.5, z]; });
      for (const p of [S(10.6, 15.6, 4.4, 2.2, -6.6), S(10.6, 5.2, 4.2, -2.2, 6.4), S(6, -0.4, 2.8, 0.4, 5.4)]) f.tube(p, [1.5, 0.8], gilt);
      leaf(f, [k * 7, deepAt(7, 12) - 0.6, 12], [k * 4.4, deepAt(4, 8) - 1.4, 8], [k * 3, deepAt(3, 3) - 0.6, 3], 1.7, [G.lo, G.hi].map(met));
    }
    // The garland: roses, carved and painted, laid across from shoulder to shoulder.
    const at = (t) => { const x = t * 15.6, z = 23.4 + t * t * 12.4; return [x, min(-9, deepAt(x, z)) - 0.9, z]; };
    for (let i = 0; i <= 10; i++) { const t = i / 5 - 1, [x, y, z] = at(t), s = i & 1 ? 1 : -1; leaf(f, [x, y, z], [x + 1, y - 1.6, z + s * 3.6], [x + 3 * s, y - 0.4, z + s * 7], 1.8); leaf(f, [x, y, z], [x - 2, y - 1.4, z - s * 3.4], [x - 3.4 * s, y - 0.2, z - s * 6.2], 1.6); }
    for (let i = 0; i < 9; i++) { const t = (i - 4) / 4.2, [x, y, z] = at(t), big = 4.9 - abs(i - 4) * 0.34; bloom(f, x, y - 0.8, z, big, { cols: ROSE[i % 3 === 1 ? 0 : i % 3 === 0 ? 1 : 2] }); }
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-16, 23], [-20, 22], [-22, 25]), C = [3, 1], N = 10;
    f.lathe(-20, 9, prof([-20, 10.4], [-8, 11.4], [9, 10]), (z, a, q, x) => (x < -9.6 ? null : q < 0.84 ? GREY.lo : z < -18 ? met(G.edge) : coat(a, z, 11)), { cx: 1, cy: 1 });
    // A little round canopy, striped; a bulb on every scallop.
    f.fill(-15, -17, -2, 21, 19, 19, (x, y, z) => {
      const r = hypot(x - C[0], (y - C[1]) * 1.02), a = atan2((y - C[1]) * 1.02, x - C[0]), n = (a / TAU) * N + 0.5, w = wrapT(n, 1), rib = abs(w - 0.5) * 2, R = z > 7 ? 14.6 * (1 - ((z - 7) / 12) ** 0.86) + 2.2 * (1 - (z - 7) / 12) : 15.8 + (7 - z) * 0.07, out = R - rib ** 6 * 0.5;
      if (r > out || r < out - 1.9 || x < -12) return null;
      const foot = 1.4 - sin(w * PI) ** 0.7 * 2.8;
      if (z < foot) return null;
      if (z < foot + 1.1 || abs(z - 6.8) < 1) return met(z < 6 || z > 7 ? G.edge : G.hi);
      if (w < 0.05 || w > 0.95) return met(G.mid);
      return r < out - 1.1 ? RED.lo : floor(n) & 1 ? (w > 0.44 && w < 0.56 ? CRM.edge : CRM.hi) : w > 0.44 && w < 0.56 ? RED.edge : RED.hi;
    });
    for (let i = 0; i < N; i++) { const a = (i / N) * TAU, x = C[0] + cos(a) * 16.4, y = C[1] + sin(a) * 16.4; if (x < -11) continue; f.orb(x, y, -1.2, 1.3, 1.3, 1.3, met(G.hi)); bulb(f, [x + cos(a) * 0.6, y + sin(a) * 0.6, -2.9], 1.85, i % 5 !== 3); }
    f.lathe(17, 20, prof([17, 3], [20, 2]), met(G.hi), { cx: C[0], cy: C[1] }); f.orb(C[0], C[1], 21, 2.6, 2.6, 2.4, (dx, dy, dz) => met(abs(dz) < 0.16 ? G.lo : dz + dx > 0 ? 0xe0bc68 : G.hi));
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, [-17, 20], [-18, 20], [-22, 7]);
    f.lathe(-18, 4.4, prof([-18, 10.2], [-10, 11.4], [0, 12], [4.4, 11]), (z, a, q) => (q < 0.8 ? GREY.lo : z < -16.2 || z > 2.8 ? met(G.edge) : z < -15.2 || z > 1.8 ? met(G.lo) : abs(abs(a) - 1.57) < 0.07 ? met(G.hi) : coat(a, z, 12)), { cx: 1, cy: 1 });
    // A rosette off his harness, with its ribbons.
    for (const [dy, l] of [[-2, 9], [2.4, 7.4]]) f.tube([[13, 1 + dy * 0.4, -4], [14.4, 1 + dy, -8], [13.6, 1 + dy * 1.6, -4 - l]], [1.2, 2], (t) => (t > 0.92 ? met(G.edge) : dy < 0 ? RED.hi : CRM.hi), { flat: 0.5 });
    round(f, [13.4, 1, -3.4], [1, 0, 0], 6, 1, (q, o, u, v) => (q > 0.94 ? met(G.edge) : sin(atan2(v, u) * 12) > 0 ? RED.hi : RED.mid));
    bloom(f, 14.6, 1, -3.4, 3.6, { to: [1, 0, 0], cols: ROSE[1] });
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 15, [-11, 14], [-17, 4]);
    fingers(f, (t, i, e) => (wrapT(t * 6, 1) < 0.2 ? met(G.lo) : met(e > 0.75 ? G.mid : wrapT(t * 6, 1) > 0.8 ? 0xe0bc68 : G.hi)), 2.5);
    f.lathe(-8, 2.6, prof([-8, 8.4], [-4, 9.2], [0, 9.6], [2.6, 11]), (z, a, q, x, y) => (x < 1.2 ? null : z > 1.4 ? met(G.edge) : z > -0.6 && z < 0.4 ? met(G.lo) : hypot(y - 1, z + 4) < 2.2 ? (hypot(y - 1, z + 4) < 1.3 ? met(G.edge) : met(G.lo)) : gesso(x, y, z)), { cy: 1 });
    return stand(f);
  }]],
  legs: [['chest', () => {
    const f = piece(GRAIN.body, 27, [-25, 25], [-31, 8]);
    trunk(f, -6, 5, 18, 16.6, 16.6, (p) => (p.z > 3.6 || p.z < -4.6 ? met(G.edge) : p.z > 2.6 || p.z < -3.6 ? met(G.lo) : wrapT(p.ang * 2.55, 1) < 0.2 && abs(p.z + 0.4) < 1.6 ? met(G.hi) : RED.mid), { inner: 3 });
    round(f, [0, -17, -0.4], [0, -1, 0], 5, 1.4, (q, o, u, v) => (q > 0.8 ? met(G.edge) : star(u / 0.8, v / 0.8, 8, 0.5) > 0 ? met(0xe0bc68) : RED.lo));
    // The saddlecloth: a flap to each hip, quilted, a border, a fringe; and a short one behind and before.
    const out = (z) => max(0, -z);
    trunk(f, -30, -3, (z) => 18.6 + out(z) * 0.2, (z) => 16.8 + out(z) * 0.16, (z) => 17 + out(z) * 0.16, (p) => {
      const a = abs(p.ang), hip = abs(a - 1.5), w = hip < 0.74 ? 0.74 - hip : a < 0.44 ? 0.44 - a : a > 2.5 ? 9 : -1;
      if (w < 0) return null;
      const foot = hip < 0.74 ? -24 + (hip / 0.74) ** 4 * 4 : a < 0.44 ? -15 - (0.44 - a) * 9 : -15, h = p.z - foot, e = min(h, w * 20);
      if (h < 0) return h > -5.4 && wrapT(p.ang * 20, 1.5) > 0.4 ? met(wrapT(p.ang * 20, 1.5) < 0.9 ? G.mid : G.edge) : null;
      if (p.d > 1.4) return CRM.mid;
      if (e < 1.5) return met(G.edge);
      if (e < 3.4) return e < 1.9 || e > 3 ? met(G.lo) : CRM.hi;
      const u = p.ang * 18, s = hip < 0.74 ? star((hip * 18) / 4, (p.z + 13) / 4) : -1;
      if (s > 0) return s < 0.16 ? met(G.lo) : met(G.hi);
      return wrapT(u + p.z, 5) < 0.5 || wrapT(u - p.z, 5) < 0.5 ? RED.lo : noise(u, p.z, 0, 1.2, 6) > 0.72 ? RED.edge : RED.hi;
    }, { pow: 2.3, inner: 2.4 });
    return stand(f);
  }], ['thigh', () => {
    const f = piece(GRAIN.limb, [-16, 18], [-17, 17], [-31, 4]);
    f.lathe(-28, 2, prof([-28, 11], [-16, 12], [2, 11.4]), (z, a, q) => (q < 0.8 ? null : z < -26 ? met(z < -27 ? G.lo : G.edge) : abs(a - 0.02) < 0.06 ? met(G.hi) : coat(a, z, 12)), { cx: 1, cy: 0.6 });
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-14, 17], [-20, 15], [-12, 11]);
    f.lathe(-10, 6, prof([-10, 10], [0, 11], [6, 10.6]), (z, a, q) => (q < 0.8 ? null : coat(a, z, 11, 0.9)), { cx: 1, cy: 0.4 });
    // A mirror let into it, round, with a gilt frame and a scroll over.
    round(f, [1, -11.6, 0], [0, -1, 0], 8.4, 2.4, (q, o, u, v) => { if (q > 0.68) return o > 2.3 - abs(q - 0.84) * 9 ? null : met(wrapT(atan2(v, u) * 3.82, 1) < 0.2 ? G.lo : q > 0.9 ? G.hi : G.edge); if (o > 1) return null; const s = wrapT((u + v * 0.6) * 0.8 + 0.3, 1); return met(hypot(u - 0.2, v + 0.3) < 0.24 ? 0x3c4654 : s < 0.18 ? 0xe2eaee : s < 0.5 ? 0x8a9cac : 0x5c6c7e); });
    for (const k of [-1, 1]) f.tube([[1, -14.2, 8.4], [1 + k * 3.4, -13.8, 10], [1 + k * 5.8, -12.8, 8.4], [1 + k * 4.4, -13.6, 6.8]], [1.3, 0.8], gilt);
    return stand(f);
  }]],
  boots: [['knee', () => {
    const f = piece(GRAIN.limb, [-15, 27], [-18, 20], [-26, -2]);
    f.lathe(-24, -6, prof([-24, 10.2], [-16, 10.4], [-10, 11.8], [-6, 11.6]), (z, a, q) => (z > -7.6 || z < -22 ? met(G.edge) : z > -8.6 ? met(G.lo) : abs(a + 1.57) < 0.1 ? met(G.hi) : coat(a, z, 11)), { cx: 1, cy: 0.4 });
    // The feather at the ankle, carved, painted, and curled over at the end.
    for (const [dy, l, C] of [[-1, 1, RED], [3.4, 0.82, CRM], [7, 0.66, TEAL]]) f.tube([[11, dy, -21], [15, dy + 1.4, -16], [18 + l, dy + 4, -9 + l], [20 + l * 2, dy + 7, -4.6 + l * 1.4], [23 + l, dy + 8, -7 + l]], (t) => l * (0.7 + 3 * sin(PI * min(1, t * 0.86 + 0.08)) ** 0.8), (t, q) => (q < 0.2 ? met(G.edge) : wrapT(t * 15 - q * 1.4, 1) < 0.3 ? C.mid : t > 0.84 ? C.edge : C.hi), { flat: 0.45 });
    return stand(f);
  }], ['foot', () => {
    const f = piece(GRAIN.limb, [-15, 17], [-24, 17], [-10, 10]);
    // A hoof, and it is gold: steep in front, wider at the ground, cleft behind, shod.
    f.fill(-13, -23, -8.6, 15, 15, 4, (x, y, z) => {
      const t = (3 - z) / 11.6, w = 9.4 + t * 2.4, fy = 12 + t * 8.6, u = (x - 1) / w, v = y < 0 ? -y / fy : y / (10.4 + t * 2.4), q = (abs(u) ** 2.3 + v ** 2.3) ** (1 / 2.3);
      if (q > 1 || (y > 5 && abs(x - 1) < (y - 5) * 0.34)) return null;
      if (z < -7.2) return met(q > 0.7 ? 0x6a6c74 : 0x3c3e46);
      if (z < -6.6) return met(G.deep);
      // Grown in rings, like any other.
      return met(z > 1.6 ? G.edge : wrapT(z + sin(x * 0.4) * 0.3, 2.4) < 0.5 ? G.lo : abs(wrapT(atan2(x - 1, -y) * 7, 1) - 0.5) < 0.06 ? G.mid : y < -8 && x > 2 && x < 5 ? 0xe0bc68 : G.hi);
    });
    // The fetlock: feathering, in gold leaf, over the top of it.
    trunk(f, 1, 7, 10.2, 11, 11, (p) => coat(p.ang, p.z, 10), { core: GREY.lo });
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, c = cos(a), s = sin(a), l = 5 + (i % 3) * 0.9 + max(0, s) * 1.6; f.tube([[1 + c * 9.4, s * 10.4, 5], [1 + c * 11.4, s * 12.2, 2.4], [1 + c * 12, s * 13, 5.4 - l]], prof([0, 1.6], [0.6, 2], [1, 0.5]), lock, { flat: 0.7 }); }
    return stand(f);
  }]],
};

export const regaliaOf = { pennyseerset: shawls, ringmasterset: regalia, gallopset: gallop };
const dap = (x, y) => (hash3(x >> 1, y >> 1, 0, 5) > 0.66 ? GREY.hi : GREY.mid), vel = (x, y) => (x % 3 === 0 ? PLUM.lo : PLUM.mid);
export const under = {
  pennyseerset: { helm: () => PLUM.lo, body: vel, arm: vel, legs: vel, boots: () => TEAL.mid, open: true },
  ringmasterset: { helm: () => 0x1e1a1e, body: () => RED.mid, arm: () => RED.mid, legs: () => BLK.mid, boots: () => BLK.mid, open: true },
  gallopset: { helm: () => GREY.lo, body: dap, arm: dap, legs: dap, boots: () => GREY.lo },
};
export const cover = {
  pennyseerset: { skin: vel, belt: (x, y, z, b) => (b ? G.edge : TEAL.mid), robed: true },
  ringmasterset: { skin: () => RED.mid, belt: (x, y, z, b) => (b ? G.edge : BLK.hi) },
  gallopset: { skin: dap, belt: (x, y, z, b) => (b ? G.edge : RED.mid) },
};

