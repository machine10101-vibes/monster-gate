import { forge, lit, met, tone, ease, prof, wraps, ring } from '../../forgeKit.js';
import { bloom } from '../castleKit.js';
import { RED, CRM, PLUM, TEAL, G, BLK, WHT, HIDE, INK, gilt, gesso, loop, round, tassel, star, moon, enamel, waxing, dapple, abs, sin, cos, min, max, hypot, atan2, floor, PI, TAU, noise, wrapT } from './carnivalPaint.js';

/**
 * What the company of the Midnight Carnival fights with (src/data/midCasGear.js): the mallet off the high striker, the
 * Penny Seer's claw and glass, a pair of throwing knives, a tent pole strung as a bow, the swallower's sword, a rose, the
 * moon on a stick, and the pole out of a carousel horse.
 */
const ASH = { lo: 0x4a3622, mid: 0x6e5436, hi: 0x8c7048, edge: 0xa88a5c };
const STEEL = { lo: 0x3c424c, mid: 0x6c747e, hi: 0x9aa2aa, edge: 0xd6dce0 };
const BLUE = { lo: 0x0c1220, mid: 0x152036, hi: 0x20304e, edge: 0x3c5476 };
const ash = (a, z) => { const g = sin(a * 5 + sin(z * 0.08) * 2.4); return tone(g > 0.66 ? ASH.edge : g > 0 ? ASH.hi : g < -0.8 ? ASH.lo : ASH.mid, 1); };
/** Lacquer, `C` its colours: dark, with one long light down it. */
const lacquer = (C, a, k = 1) => { const d = abs(wrapT(a + 2.1 + PI, TAU) - PI), e = abs(wrapT(a - 1.04 + PI, TAU) - PI); return tone(min(d, e) < 0.16 ? C.edge : min(d, e) < 0.42 ? C.hi : C.mid, k); };
const swing = (b, t, col, hot) => ({ b: [0, 0, b], t: [0, 0, t], col, hot });

/** One of the Farrows' knives: a mirror with a point. `tape` is what it is wound in, `tail` the colour of the other one. */
function knife(tape, tail) {
  const f = forge({ K: 3.6, x: 12, y: 7, z: [-33, 60] });
  const half = prof([0, 1.9], [0.12, 2.3], [0.46, 6.1], [0.72, 4.5], [1, 0]), hole = [[13, 1.15], [18, 1.45], [23.4, 1.75]];
  f.blade({ path: [[0, 5], [0, 58]], curve: false, l: half, r: half, h: prof([0, 1.9], [0.5, 1.5], [1, 0.4]), bevel: 6, grind: 0.7 }, (p) => {
    for (const [z, r] of hole) { const q = hypot(p.s, p.z - z) / r; if (q < 1) return 0; if (q < 1.45) return met(G.hi); }
    if (p.d < 0.4) return met(0xe8ecee);
    // What a mirror has in it: the lamps over it, the dark of the tent, a strip of the canvas; and it is never still.
    const v = wrapT(p.a * 0.045 + p.s * 0.035 * p.side + sin(p.a * 0.16) * 0.05 + (p.y > 0 ? 0.3 : 0), 1);
    if (abs(p.s) < 0.28) return met(STEEL.edge);
    return met(v < 0.2 ? STEEL.edge : v < 0.34 ? STEEL.hi : v < 0.46 ? 0x4c5058 : v < 0.52 ? 0x6a3a3e : v < 0.7 ? 0x2c2e38 : v < 0.84 ? STEEL.mid : STEEL.hi);
  });
  // The collar, a star on it either side; then the tape.
  f.orb(0, 0, 5, 4.4, 2.9, 2.5, (dx, dy, dz) => met(abs(dz) < 0.24 ? G.mid : dz > 0 ? G.edge : G.hi), 2.6);
  for (const s of [-1, 1]) f.fill(-3, s > 0 ? 2.4 : -3.4, 2, 3, s > 0 ? 3.4 : -2.4, 8, (x, y, z) => (star(x / 2.5, (z - 5) / 2.5) > 0 ? met(tail.hi) : null));
  f.lathe(-16, 3.4, (z) => 2.1 + sin(((z + 16) / 19.4) * PI) * 0.5, wraps.wind(tape.hi, tape.lo, 2.2, 0.2), { flat: 0.84 });
  for (const z of [-16, 2.8]) ring(f, z, 2.1, G.hi, { w: 0.9 });
  // A ring at the foot of it, and the tassel, which is the other one's.
  f.tube(loop([0, 0, -18.6], 2.3, { up: true }), 0.8, met(G.hi), { curve: false });
  f.tube([[0, 0, -20.4], [0.6, 0, -22.4]], 0.8, met(G.mid), { curve: false });
  tassel(f, 0.6, 0, -22.8, 9, 2.1, tail, false);
  return f.done({ whole: true });
}

/** One side of a pair of curtains drawn back to (17, 15): how far in from either edge (u, z) is, and the fold it is in. */
function drawn(u, z) {
  const a = z > 15 ? 1.2 + 9.4 * ((26 - z) / 11) ** 1.7 : 10.6 - ease(15, 6, z) * 2.6, b = z > 15 ? 18.6 - ease(25, 15, z) * 2.6 : 16 + ease(15, 6, z) * 3.4;
  return [min(u - a, b - u), (u - a) / (b - a)];
}

export const weapons = {
  // Test Your Strength: a drum of red and cream staves, a star to either face, and the bell that only rings for a proper hit.
  strongmanmaul() {
    const f = forge({ K: 1.75, x: 25, y: 19, z: [-20, 124] }), C = 97, H = 18.4, R = 15;
    f.lathe(-13, 84, prof([-13, 2.8], [0, 3], [50, 3.1], [80, 3.8], [84, 4.6]), (z, a) => ash(a, z));
    for (const [a, b] of [[-9, 11], [30, 44]]) { f.lathe(a, b, 3.5, wraps.wind(HIDE.hi, HIDE.lo, 2.5, 0.26)); for (const z of [a, b]) ring(f, z, 3.2, G.hi, { w: 1.2 }); }
    f.lathe(-16.6, -10, prof([-16.6, 2.2], [-15, 3.6], [-11, 3.9], [-10, 3.5]), (z) => met(z > -11 || z < -16 ? G.edge : G.hi));
    // The socket: gilt iron, fluted, and a red cord about it.
    f.lathe(67, 84, prof([67, 4], [74, 4.6], [84, 8.4]), (z, a) => (z < 68.2 || z > 82.8 ? met(G.edge) : met(sin(a * 8) > 0.3 ? G.hi : G.mid)));
    f.lathe(71, 74, 5.6, (z, a) => (wrapT(a * 2.5 + z, 1) < 0.3 ? RED.lo : RED.hi));
    const hoop = (x) => (abs(x) > H - 3.4 && abs(x) < H - 0.2) || abs(abs(x) - 7.4) < 1.3;
    f.fill(-H, -18, C - 18, H, 18, C + 18, (x, y, z) => {
      const v = z - C, q = hypot(y, v), a = atan2(v, y), on = hoop(x), g = R + (on ? 1.4 : 0) - (x / H) ** 2 * 0.5;
      if (q > g) return null;
      const w = wrapT(a * 2.546 + 0.5, 1), n = floor(a * 2.546 + 0.5), d = H - abs(x);
      // The face is let in behind the hoop: cream boards, dark at the rim with old hands.
      if (q < R - 1.8 && d < 1.6) return null;
      if (q < R - 1.8 && d < 2.8) return q > R - 3.4 ? RED.lo : wrapT(y + 1.6, 3.2) < 0.36 ? CRM.lo : q > 11 ? CRM.mid : CRM.hi;
      if (q < g - 3.4) return q < R - 5 ? null : RED.deep;
      if (on) { const e = abs(x) > 10 ? min(H - 0.2 - abs(x), abs(x) - H + 3.4) : 1.3 - abs(abs(x) - 7.4); return e < 0.6 ? met(G.edge) : gesso(x, a * 15, 0); }
      // Round windows through it, fore and aft: there is a bell in there somewhere.
      const hole = hypot(x, v) / 5;
      if (hole < 1) return 0;
      if (hole < 1.3) return met(hole < 1.08 ? G.edge : G.hi);
      return w < 0.07 ? RED.deep : tone((n & 1) === 0 ? (noise(x * 0.3, a * 15, 0, 1.4, 6) > 0.72 ? RED.edge : RED.hi) : noise(x * 0.3, a * 15, 0, 1.4, 7) > 0.72 ? CRM.edge : CRM.hi, w > 0.9 ? 0.86 : 1);
    });
    f.lathe(C - 15, C + 15, 1.2, met(G.lo));
    f.lathe(C - 7, C + 5.6, prof([C - 7, 7.6], [C - 5.4, 6.2], [C, 4.8], [C + 4, 3.4], [C + 5.6, 1.4]), (z) => met(z < C - 5.8 ? 0xe6c26c : abs(z - C + 3) < 0.5 ? G.lo : G.edge));
    f.orb(0, 0, C - 8, 2, 2, 2, met(G.mid));
    for (const k of [-1, 1]) {
      // The star, and where everybody hits it.
      f.fill(k > 0 ? 14 : -23, -13, C - 13, k > 0 ? 23 : -14, 13, C + 13, (x, y, z) => {
        const s = star(y / 12.4, (z - C) / 12.4), r = hypot(y, z - C), h = 16 + min(3.4, 0.6 + s * 6), dent = r < 3.9 ? 2.3 * (1 - (r / 3.9) ** 2) : 0, d = abs(x);
        if (s < 0 || d > h - dent || d < 14.6) return null;
        if (r < 3.9) return met(r > 3.2 ? 0xe6c26c : r > 2 ? G.mid : G.lo);
        const w = TAU / 5, side = wrapT(atan2(y, z - C) + w / 2, w) > w / 2;
        return s < 0.07 ? met(0xe6c26c) : met(side ? G.edge : G.hi);
      });
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; f.orb(k * (H - 1.8), cos(a) * 16.2, C + sin(a) * 16.2, 1.25, 1.25, 1.25, met(0xe6c26c)); }
    }
    f.lathe(C + 14, C + 20.6, prof([C + 14, 4.4], [C + 16.4, 4], [C + 17.4, 2], [C + 19, 2.7], [C + 20.6, 0.8]), (z) => met(z > C + 17.4 ? G.edge : z > C + 16.2 ? G.lo : G.hi));
    return f.done({ whole: true });
  },

  // The Fortune: plum lacquer on small brass claws, and a bigger claw with a lit window in what it holds.
  pennyseerstaff() {
    const f = forge({ K: 2.5, x: 17, y: 17, z: [-53, 120] }), C = 101, R = 11.2;
    const turned = prof([-47, 2], [-40, 2.6], [-12, 2.4], [12, 2.4], [60, 2.3], [84, 2.9]);
    f.lathe(-47, 84, turned, (z, a) => {
      if ([-38, 30, 56, 79].some((v) => abs(z - v) < 1)) return met(abs(wrapT(z, 1)) < 0.5 ? G.edge : G.hi);
      // Small gilt stars, as they are on the inside of her cabinet.
      const k = floor(z / 6.5), u = wrapT(a * 2.35 + (k & 1) * 1.8, 3.69) - 1.84, v = wrapT(z, 6.5) - 3.25;
      if (z > 24 && star(u / 1.15, v / 1.15, 5, 0.5) > 0) return met(G.hi);
      return lacquer(PLUM, a);
    });
    for (const z of [-38, 30, 56, 79]) ring(f, z, 2.5, G.hi, { w: 1.2 });
    // Four small claws to stand on.
    f.orb(0, 0, -45, 3, 3, 2.2, (dx, dy, dz) => met(dz > 0 ? G.edge : G.hi));
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; f.tube([[cos(a) * 1.6, sin(a) * 1.6, -44.6], [cos(a) * 3.3, sin(a) * 3.3, -46.6], [cos(a) * 3.1, sin(a) * 3.1, -49.2]], [1.25, 0.6], (t) => met(t > 0.7 ? WHT.hi : G.hi)); }
    f.lathe(-9, 9, 2.7, wraps.wind(TEAL.hi, TEAL.lo, 2.4, 0.22));
    for (const z of [-9, 9.4]) ring(f, z, 2.7, G.hi, { w: 1.1 });
    // The slot, in a brass plate, where a thumb goes.
    for (const s of [-1, 1]) f.fill(-3, s > 0 ? 0 : -4, 11.4, 3, s > 0 ? 4 : 0, 22.6, (x, y, z) => { const e = min(2.5 - abs(x), 5 - abs(z - 17)), h = 3.1; if (e < 0 || abs(y) > h || abs(y) < 1) return null; if (abs(x) < 0.55 && abs(z - 17) < 2.8) return abs(y) > h - 0.9 ? 0 : INK; return met(e < 0.5 ? G.edge : abs(x) < 1.1 && abs(z - 17) < 3.4 ? G.mid : G.hi); });
    // The claw: three toes and a thumb, scaled, each with a talon, and a ruff of brass leaves where it leaves the wood.
    f.lathe(82, 90, prof([82, 3], [85, 4.4], [88, 4], [90, 5]), (z, a) => (z < 83 ? met(G.edge) : abs(wrapT(a * 2.55 + floor(z / 1.6) * 0.5, 1) - 0.5) < 0.16 ? met(G.lo) : met(G.hi)));
    for (let i = 0; i < 4; i++) {
      const a = i * PI / 2 + PI / 4, c = cos(a), s = sin(a), P = [[2, 86], [9.4, 88.4], [13.6, 95], [13.8, 102.6], [11, 109.4]];
      f.tube(P.map(([r, z]) => [c * r, s * r, z]), prof([0, 2.6], [0.28, 2.1], [0.5, 2.3], [0.8, 1.7], [1, 1.1]), (t, q, x, y, z, side) => (t > 0.84 ? met(G.lo) : wrapT(t * 11, 1) < 0.2 ? met(G.lo) : met(side > 0 ? G.edge : G.hi)));
      for (const [r, z] of [P[1], P[2], P[3]]) f.orb(c * r, s * r, z, 2.5, 2.5, 2.2, (dx, dy, dz) => met(dz > 0.2 ? G.edge : G.hi));
      f.tube([[c * 11.6, s * 11.6, 108.4], [c * 9.6, s * 9.6, 111.6], [c * 6.4, s * 6.4, 113]], [1.6, 0.35], (t) => (t < 0.2 ? met(G.lo) : met(WHT.edge)));
    }
    // The glass. It is a cold sort of night in there; one window is lit, back and front, and somebody is up.
    f.orb(0, 0, C, R, R, R, (dx, dy, dz, x, y, z) => {
      const r = hypot(dx, dy, dz);
      if (r < 0.8) return null;
      const u = x, v = z - C + 0.4, arch = v > 2.4 ? hypot(u, v - 2.4) : abs(u), in_ = arch < 4.4 && v > -5;
      if (in_ && abs(y) > 5) {
        if (arch > 3.6 || v < -4.2) return 0x3a2a1c;
        if (abs(u) < 0.34 || abs(v - 1.6) < 0.34) return 0x3a2a1c;
        const px = u - 1.7, head = hypot(px, v + 0.2) < 1.15, body = v < -1 && abs(px) < 1.9 - max(0, v + 2.2) * 0.7;
        return head || body ? 0x4a2414 : lit(u < -2.4 + (v + 5) * 0.1 ? 0xe07a30 : v > 1.6 ? 0xffdc90 : 0xffc058);
      }
      const halo = hypot(u, v) < 7.4 && abs(y) > 5, n = sin(x * 0.5 + z * 0.34 + sin(y * 0.5) * 1.6) + sin(z * 0.62 - y * 0.4);
      if (hypot(dx + 0.5, dz - 0.62) < 0.13) return lit(0xffffff);
      return halo ? lit(0x8c86a4) : n > 0.9 ? lit(0x9aa2c0) : n > 0 ? lit(0x6c7498) : n > -0.9 ? lit(0x525a80) : lit(0x3c4268);
    });
    return f.done({ whole: true });
  },

  // Tick and Tumble: one in red, one in cream, and each wears the other's colour.
  farrowsdual: () => knife(RED, CRM),
  farrowscream: () => knife(CRM, RED),

  // The High Wire: a tent pole, strung; a platform at either end of it, and somebody just stepping off the upper one.
  farrowsbow() {
    const f = forge({ K: 2.2, x: [-25, 18], y: 11, z: [-90, 90] });
    const LIMB = [[2, 4], [6.4, 15], [6, 31], [0.6, 47], [-7.2, 59], [-14, 68.6]];
    for (const k of [-1, 1]) {
      f.tube(LIMB.map(([x, z]) => [x, 0, z * k]), prof([0, 3.3], [0.5, 2.8], [1, 1.8]), (t, q, x, y, z, side) => {
        if (t < 0.1 || t > 0.95) return met(side > 0 ? G.edge : G.hi);
        const w = wrapT(t * 8.4 + (atan2(y, side * 0.03) / TAU) * k, 1);
        return w < 0.07 || abs(w - 0.5) < 0.035 ? met(G.hi) : w < 0.5 ? (side > 0 ? RED.edge : RED.hi) : side > 0 ? CRM.edge : CRM.hi;
      }, { flat: 1.2 });
      for (const [x, z] of [[4.4, 9.4]]) f.orb(x, 0, z * k, 4.1, 4.3, 1.7, (dx, dy, dz) => met(dz * k > 0 ? G.edge : G.mid));
      // The finial: a ball, a collar and a spike, off the top of the tent.
      f.orb(-14.4, 0, 69.4 * k, 3, 3, 3, (dx, dy, dz) => met(abs(dz) < 0.16 ? G.lo : dx + dz > 0 ? G.edge : G.hi));
      f.tube([[-15, 0, 71 * k], [-16.4, 0, 75 * k], [-18, 0, 84 * k]], prof([0, 2.1], [0.3, 1], [0.44, 1.7], [0.6, 1.1], [1, 0.3]), gilt);
      // The platform: a board with a gilt edge, and striped cloth hanging from it in scallops.
      const cx = -4.2, Z = k > 0 ? 36 : -40;
      f.fill(cx - 9, -9, Z - 7, cx + 9, 9, Z + 2, (x, y, z) => {
        const r = hypot(x - cx, y * 1.1), a = atan2(y * 1.1, x - cx), d = Z - z;
        if (r > 8) return null;
        if (d < 0) return z > Z + 1.5 ? null : r > 7 ? met(G.edge) : wrapT(y, 2.4) < 0.3 ? ASH.lo : ASH.hi;
        const n = wrapT((a / TAU) * 10, 1), foot = 3.4 + sin(n * PI) * 1.9;
        if (d > foot || r < 6.7) return d < 1 && r < 7 ? ASH.lo : null;
        return foot - d < 0.8 ? met(G.hi) : floor((a / TAU) * 10) & 1 ? CRM.hi : RED.hi;
      });
      f.orb(cx, 0, Z - 1, 4, 3.6, 2, met(G.mid));
    }
    f.lathe(-8, 8, prof([-8, 3.1], [0, 3.5], [8, 3.1]), wraps.wind(RED.mid, RED.deep, 2.4, 0.24), { cx: 2.4 });
    // Him: red tights, a cream sash, arms out, the long pole across, and one foot already on the wire.
    const [px, pz] = [-11, 37.4];
    f.tube([[px + 0.6, 0, pz], [px + 0.5, 0, pz + 2.6], [px, 0, pz + 5]], 0.75, RED.edge);
    f.tube([[px - 2.9, 0, pz + 0.7], [px - 1.5, 0, pz + 2.9], [px, 0, pz + 5]], 0.75, RED.hi);
    f.orb(px, 0, pz + 7.3, 1.35, 1.35, 2.7, (dx, dy, dz) => (abs(dz + 0.4) < 0.2 ? CRM.edge : RED.edge));
    f.tube([[px, -4.6, pz + 8.6], [px, 0, pz + 9], [px, 4.6, pz + 8.6]], 0.7, (t) => (abs(t - 0.5) > 0.4 ? 0xb08460 : RED.edge), { curve: false });
    f.tube([[px - 0.4, -9.6, pz + 7.6], [px - 0.4, 0, pz + 8.3], [px - 0.4, 9.6, pz + 7.6]], 0.46, met(G.hi));
    for (const s of [-1, 1]) f.orb(px - 0.4, s * 9.6, pz + 7.6, 0.9, 0.9, 0.9, met(G.edge));
    f.orb(px, 0, pz + 11.3, 1.35, 1.35, 1.5, (dx, dy, dz) => (dz > 0.25 ? HIDE.lo : 0xb08460));
    const n = [0, 67.4 * 0.015, -14.4 * 0.015];
    return f.done({ turn: true, whole: true, bowString: { top: n, bottom: [0, -n[1], n[2]], color: 0xc8ccd0, glow: false } });
  },

  // The Swallower's Regret: blued steel, seven moons cut through it from new to full, and how far he got.
  ringmastergreatsword() {
    const f = forge({ K: 2, x: 25, y: 9, z: [-37, 134] });
    const half = prof([0, 7.6], [0.06, 8.2], [0.9, 7.6], [0.965, 5.6], [1, 1.6]), MOON = (i) => 44.4 + i * 9.9;
    f.blade({ path: [[0, 8], [0, 130]], curve: false, l: half, r: half, h: prof([0, 2.5], [0.8, 2], [1, 1]), bevel: 3.2, grind: 0.9 }, (p) => {
      // Toothmarks, two thirds of the way up, both sides.
      for (let i = 0; i < 3; i++) { const b = hypot((p.z - 89 - i * 3.1) / 1.25, p.d / 1.15); if (b < 1) return 0; if (b < 1.7) return met(0xe4e8ea); }
      for (let i = 0; i < 7; i++) {
        const u = p.s / 3.9, v = (p.z - MOON(i)) / 3.9, r = hypot(u, v);
        if (r > 1.16) continue;
        if (r > 1) return met(G.edge);
        return waxing(u, v, i / 6) ? 0 : met(r > 0.86 ? BLUE.lo : 0x0e1424);
      }
      if (p.d < 0.5) return met(0xd8dee2);
      if (p.d < 2.4) return met(p.d < 1.4 ? 0xa0a8b0 : 0x7c8690);
      if (p.d < 2.9) return met(BLUE.lo);
      // Blued: a slow bloom of it up the steel, violet where it was hottest.
      const n = sin(p.a * 0.11 + sin(p.s * 0.5) * 0.9) + sin(p.a * 0.043 + 1);
      return met(n > 1.2 ? 0x2c2a52 : n > 0.5 ? BLUE.hi : n > -0.6 ? BLUE.mid : 0x1a2c44);
    });
    // The guard: curtains, drawn back; a rail over them, and a gilt fringe to the valance.
    for (const k of [-1, 1]) {
      f.fill(k > 0 ? 0 : -21, -6, 5, k > 0 ? 21 : 0, 6, 27, (x, y, z) => {
        const [e, v] = drawn(abs(x), z);
        if (e < 0) return null;
        const pinch = 1 - 0.35 * max(0, 1 - abs(z - 15) / 3), s = sin(v * PI * 7), h = (2.9 + s * 0.95) * pinch * min(1, 0.5 + e);
        return abs(y) > h ? null : met(z < 6.8 || e < 0.7 ? G.edge : s > 0.35 ? G.edge : s < -0.5 ? G.lo : G.hi);
      });
      f.tube([[k * 9.6, -3, 15.4], [k * 13.4, -4, 14.6], [k * 17, -2.4, 15.6], [k * 17.6, 0, 15.8], [k * 17, 2.4, 15.6], [k * 13.4, 4, 14.6], [k * 9.6, 3, 15.4], [k * 9, 0, 15.6], [k * 9.6, -3, 15.4]], 1.05, (t) => (wrapT(t * 22, 1) < 0.34 ? RED.lo : RED.edge));
      for (const s of [-1, 1]) tassel(f, k * 13.4, s * 4.4, 13.6, 5.4, 1.35, RED, false);
      f.orb(k * 21.4, 0, 27, 2.3, 2.3, 2.3, (dx, dy, dz) => met(dz + dx > 0 ? G.edge : G.hi));
      for (const s of [-1, 1]) f.fill(k > 0 ? 0 : -19, s > 0 ? 2 : -4.6, 22, k > 0 ? 19 : 0, s > 0 ? 4.6 : -2, 27, (x, y, z) => { const u = wrapT(abs(x), 4.75) / 4.75, foot = 25.2 - sin(u * PI) * 2.4; return z < foot || abs(y) > 4 || abs(y) < 3 ? null : z < foot + 0.8 ? met(G.edge) : met(u < 0.12 ? G.lo : G.hi); });
    }
    f.tube([[-20.4, 0, 27], [20.4, 0, 27]], 1.75, (t, q, x, y, z, side) => met(side > 0 ? G.hi : G.edge), { curve: false });
    f.tube([[0, -3.6, 26], [0, -3.6, 26.1]], 0.1, met(G.hi), { curve: false });
    for (const s of [-1, 1]) round(f, [0, s * 3.8, 25.6], [0, s, 0], 3, 1, (q, o, u, v) => met(star(u, v) > 0 ? 0xe6c26c : q > 0.8 ? G.edge : G.lo));
    f.lathe(4.4, 9, prof([4.4, 3.2], [6.4, 4.4], [9, 4]), (z) => met(z < 5.2 ? G.edge : G.hi));
    f.lathe(-23, 5, (z) => 2.5 + sin(((z + 23) / 28) * PI) * 0.35, (z, a) => (wrapT(z + a * 0.8, 5.03) < 0.7 ? met(G.edge) : wraps.wind(RED.hi, RED.lo, 2.1, 0.2)(z, a)));
    ring(f, -22.6, 2.7, G.hi, { w: 1.2 });
    // The pommel: a round red stone, held by its edges.
    f.orb(0, 0, -28.6, 5, 4.2, 5, (dx, dy, dz) => { const r = hypot(dx, dz); return r < 0.5 && dz > dx ? lit(0xe85a4c) : hypot(dx + 0.34, dz - 0.4) < 0.2 ? lit(0xffe0d0) : lit(dx + dz > 0.3 ? 0xb8242a : 0x7a1018); });
    f.tube(loop([0, 0, -28.6], 5.1, { up: true }), 1, met(G.edge), { curve: false });
    for (const s of [-1, 1]) for (const a of [0.78, 2.36, 3.93, 5.5]) f.tube([[cos(a) * 5, 0, -28.6 + sin(a) * 5], [cos(a) * 4, s * 3.4, -28.6 + sin(a) * 4], [cos(a) * 2.6, s * 4, -28.6 + sin(a) * 2.6]], [1, 0.5], met(G.edge));
    return f.done({ whole: true });
  },

  // The Rose Stem. It is a flower until quite late on.
  ringmasterdagger() {
    const f = forge({ K: 4.6, x: 9, y: 8, z: [-19.6, 54] });
    const half = prof([0, 1.9], [0.1, 2.15], [0.6, 1.35], [1, 0]);
    f.blade({ path: [[0, 4], [0, 52]], curve: false, l: half, r: half, h: prof([0, 1.7], [0.6, 1.1], [1, 0.3]), bevel: 2.4, grind: 1 }, (p) => (p.d < 0.3 ? met(0x8c8a98) : abs(p.s) < 0.24 ? met(0x6c6878) : met(p.side > 0 === p.y > 0 ? 0x2c2834 : 0x15121a)));
    const ENAMEL = { lo: 0x0a2012, mid: 0x14381f, hi: 0x1f5230, edge: 0x35744a };
    // Two leaves and two sepals for a guard, a gilt vein to each.
    for (const [x, y, l, up] of [[1, 0, 8, 2.6], [-1, 0, 8, 2.6], [0, 1, 4.8, 3.6], [0, -1, 4.8, 3.6]]) f.tube([[0, 0, 3.6], [x * l * 0.5, y * l * 0.5, 4.8 + up * 0.5], [x * l, y * l, 3.6 + up]], (t) => 0.5 + 1.9 * sin(PI * min(1, t * 0.9 + 0.1)) ** 0.8, (t, q, X, Y) => (abs(x ? Y : X) < 0.26 ? met(G.hi) : q > 0.82 ? ENAMEL.edge : wrapT(t * 7 + q, 1) < 0.24 ? ENAMEL.lo : ENAMEL.hi), { flat: 0.7 });
    // The stem: green enamel, and another round it, thorned.
    f.lathe(-10.6, 4.4, (z) => 1.75 + sin(((z + 10.6) / 15) * PI) * 0.3, (z, a) => (sin(a * 3 + z * 0.3) > 0.8 ? ENAMEL.hi : sin(a * 3 + z * 0.3) < -0.8 ? ENAMEL.lo : ENAMEL.mid));
    const way = Array.from({ length: 25 }, (_, i) => { const a = i * 0.66, r = 2.15; return [cos(a) * r, sin(a) * r, -10 + i * 0.58]; });
    f.tube(way, 0.62, (t, q, x, y, z, side) => (side > 0 ? ENAMEL.edge : ENAMEL.hi));
    for (let i = 2; i < 24; i += 3) { const [x, y, z] = way[i]; f.tube([[x, y, z], [x * 1.5, y * 1.5, z + 0.5], [x * 1.85, y * 1.85, z + 1.5]], [0.62, 0.16], (t) => (t > 0.5 ? met(G.edge) : ENAMEL.edge)); }
    // The rose, which is silk, and the sepals under it.
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; f.tube([[cos(a) * 1, sin(a) * 1, -10.4], [cos(a) * 3.6, sin(a) * 3.6, -11.4], [cos(a) * 5.6, sin(a) * 5.6, -10.2]], [1.1, 0.3], (t) => (t > 0.6 ? ENAMEL.edge : ENAMEL.hi), { flat: 1 }); }
    f.orb(0, 0, -12.8, 3.4, 3.4, 2.6, RED.lo);
    for (const [z, q] of [[-13.6, 6], [-15.6, 4.6]]) bloom(f, 0, 0, z, q, { to: [0, 0, -1], cols: [RED.deep, 0x7c141e, 0xa63a3e] });
    return f.done({ whole: true });
  },

  // The Moon on a Stick: the cane, grown; and the bulbs round it go on one after another.
  ringmasterstaff() {
    const f = forge({ K: 2.5, x: 22, y: 12, z: [-53, 138] }), C = 113, R = 15.4;
    f.lathe(-46, 92, prof([-46, 2], [-30, 2.3], [80, 2.3], [92, 2.8]), (z, a) => lacquer(BLK, a));
    f.lathe(-51, -41, prof([-51, 1.4], [-50, 2], [-43, 2.6], [-41, 2.6]), (z) => met(z > -42.2 || abs(z + 45) < 0.5 ? 0xd8dce4 : 0x8c92a2));
    f.lathe(-9, 10, 2.7, wraps.cross(RED.hi, RED.lo, met(G.hi), 5));
    for (const z of [-9, 10, 42]) ring(f, z, 2.6, 0xaab0c0, { w: 1.2 });
    // The throat: a silver knop, and the ribbon tied below it, its ends hanging.
    f.lathe(82, 97, prof([82, 2.8], [84, 4], [87, 3], [90, 4.6], [93, 3.4], [97, 2.2]), (z) => met(abs(z - 90) < 0.6 || abs(z - 84) < 0.5 ? 0xe4e8f0 : z < 87 ? 0x8c92a2 : 0xaab0c0));
    const silk = (t, q, x, y, z, side) => (q > 0.9 ? RED.hi : sin(t * 14 + side * 0.4) > 0.5 ? RED.hi : side > 0 ? RED.mid : RED.lo);
    f.orb(0, -3.6, 79, 2.4, 2, 2.2, (dx) => (sin(dx * 7) > 0.3 ? RED.hi : RED.mid));
    f.lathe(77, 81, 3.3, (z) => (wrapT(z, 1.4) < 0.4 ? RED.lo : RED.hi));
    for (const k of [-1, 1]) {
      f.tube([[k * 1, -4, 79], [k * 6, -5, 83.4], [k * 11, -4.4, 82.4], [k * 9.6, -4.4, 77.4], [k * 1.4, -4, 78.4]], prof([0, 0.9], [0.5, 2.2], [1, 0.9]), silk, { flat: 0.6 });
      f.tube([[k * 1, -4, 78], [k * 4, -5.4, 71], [k * 2.6 + 1, -4.6, 63], [k * 6.4, -5.2, 54 - k * 3]], [1.1, 2.3], silk, { flat: 0.4 });
    }
    // The hoop, and eighteen bulbs on it: lit from one round to the next.
    f.tube(loop([0, 0, C], R + 4, { n: 48, up: true }), 1.35, (t, q, x, y, z, side) => met(abs(y) > 0.9 ? 0xd8dce4 : side > 0 ? 0xaab0c0 : 0x8c92a2), { curve: false });
    for (let i = 0; i < 18; i++) {
      const a = PI / 2 - ((i + 0.5) / 18) * TAU, x = cos(a) * (R + 4), z = C + sin(a) * (R + 4), h = 1 - wrapT(i / 6, 1);
      for (const s of [-1, 1]) f.orb(x, s * 2, z, 1.75, 1.9, 1.75, (dx, dy, dz) => (h > 0.9 ? lit(hypot(dx, dz) < 0.6 ? 0xffe880 : 0xffa41c) : h > 0.5 ? lit(hypot(dx, dz) < 0.5 ? 0xffb028 : 0xc8640c) : h > 0.3 ? lit(0x843c08) : dx + dz > 0.6 ? 0x8a8272 : 0x40362c));
    }
    // The moon himself, enamel on both faces.
    f.fill(-R - 1, -4, C - R - 1, R + 1, 4, C + R + 1, (x, y, z) => {
      const [d, what] = moon(x / R, (z - C) / R), h = 0.9 + min(1, max(0, d) * 4) * 1.9;
      if (!what || abs(y) > h) return null;
      return abs(y) > h - 1.1 ? enamel(d, what, met(0xd8dce4)) : d < 0.05 ? met(0xaab0c0) : WHT.hi;
    });
    for (const a of [1.9, 3.4, 4.6]) f.tube([[cos(a) * (R - 1), 0, C + sin(a) * (R - 1)], [cos(a) * (R + 4), 0, C + sin(a) * (R + 4)]], 0.9, met(0xaab0c0), { curve: false });
    f.tube([[0, 0, 95], [0, 0, C - R + 0.6]], 2, met(0xaab0c0), { curve: false });
    return f.done({ whole: true });
  },

  // The Barley-Sugar Pole: brass, twisted end to end; a rose where you hold on, and the top of the canopy for a point.
  gallopspear() {
    const f = forge({ K: 2.3, x: [-16, 24], y: 9, z: [-40, 162] });
    f.fill(-5, -5, -33, 5, 5, 108, (x, y, z) => {
      const a = atan2(y, x), r = hypot(x, y), w = wrapT((a / TAU) * 2 + z / 15, 1), up = z > -12 && z < 14;
      const out = up ? 2.5 : 2.2 + 0.85 * sin(w * PI) ** 0.7;
      if (r > out || z > 107) return null;
      // Bright where children held it.
      const k = z > 20 && z < 56 ? 1.12 : 1;
      return up ? met(G.mid) : met(tone(w < 0.13 || w > 0.9 ? G.lo : w < 0.4 ? G.hi : w < 0.7 ? 0xe0bc68 : G.hi, k));
    });
    f.lathe(-11, 13, 2.8, wraps.wind(RED.hi, RED.lo, 2.5, 0.24));
    for (const z of [-11, 13]) ring(f, z, 2.9, G.edge, { w: 1.2 });
    f.orb(0, 0, -34.4, 4.2, 4.2, 4.2, (dx, dy, dz) => met(abs(dz) < 0.12 ? G.lo : dx + dz > 0.2 ? 0xe0bc68 : G.hi));
    ring(f, -30, 2.9, G.edge, { w: 1.1 });
    // The rose, carved, off his harness: dappled leaves behind it.
    for (const s of [-1, 1]) {
      for (const k of [-1, 1]) f.tube([[0, s * 2, 19], [k * 4, s * 2.6, 22.4], [k * 7.4, s * 2, 20.4]], (t) => 0.5 + 1.7 * sin(PI * min(1, t * 0.9 + 0.1)), (t, q, x, y, z) => (q > 0.84 ? met(G.hi) : dapple(x, y, z)), { flat: 0.6 });
      bloom(f, 0, s * 2.6, 19.4, 4.7, { to: [0, s, 0], cols: [RED.lo, RED.hi, 0xc86a62] });
    }
    // The top of the canopy: a scalloped cap, a ball, and the long gold leaf.
    f.lathe(97, 110, prof([97, 7.6], [98.4, 7.4], [104, 4.4], [110, 2.7]), (z, a, q) => { const n = (a / TAU) * 10, foot = 97 + abs(sin(n * PI)) ** 0.5 * -1.6 + 1.8; return z < foot || (z < 99.6 && q < 0.8) ? null : z < foot + 0.9 ? met(G.edge) : floor(n) & 1 ? CRM.hi : RED.hi; });
    for (let i = 0; i < 10; i++) { const a = ((i + 0.5) / 10) * TAU; f.orb(cos(a) * 7.4, sin(a) * 7.4, 97, 1, 1, 1, met(0xe0bc68)); }
    f.orb(0, 0, 111.6, 3.7, 3.7, 3.4, (dx, dy, dz) => met(abs(dz) < 0.14 ? G.lo : dx + dz > 0.2 ? 0xe0bc68 : G.hi));
    const half = prof([0, 1.6], [0.1, 2], [0.38, 6], [0.7, 3.4], [1, 0]);
    f.blade({ path: [[0, 113], [0, 158]], curve: false, l: half, r: half, h: prof([0, 2], [0.5, 1.6], [1, 0.4]), bevel: 4, grind: 0.8 }, (p) => {
      if (p.d < 0.5) return met(0xf0d896);
      if (abs(p.s) < 0.4) return met(0xe0bc68);
      return wrapT(p.a - abs(p.s) * 1.3, 4.4) < 0.7 && p.t > 0.1 && p.t < 0.86 ? met(G.mid) : met(p.side > 0 ? G.hi : G.edge);
    });
    // The pennon, streaming the one way, whichever way you go.
    f.fill(1, -4, 82, 24, 4, 97, (x, y, z) => {
      const u = (x - 1.6) / 21, mid = 90 + sin(u * 5) * 1.3, h = 6.4 * (1 - u * 0.62), v = (z - mid) / h;
      if (u < 0 || u > 1 || abs(v) > 1 || u > 0.72 + abs(v) * 0.34 || abs(y - sin(u * 7) * (0.4 + u * 1.5)) > 0.62) return null;
      return abs(v) > 0.86 || u > 0.66 + abs(v) * 0.34 ? met(G.edge) : v > 0 ? RED.hi : CRM.hi;
    });
    for (const z of [84.6, 90, 95.4]) ring(f, z, 2.9, G.edge, { w: 0.9 });
    return f.done({ whole: true });
  },
};

export const offhand = { farrowsdual: 'farrowscream' };
export const trails = {
  strongmanmaul: swing(1.14, 1.72, 0xd86a50, 0xffe8b8), farrowsdual: swing(0.3, 0.86, 0xd0d4da, 0xffffff), ringmastergreatsword: swing(0.5, 1.94, 0x7a94d8, 0xf4f8ff),
  ringmasterdagger: swing(0.14, 0.77, 0xd04a58, 0xffe0d8), gallopspear: swing(1.5, 2.36, 0xe8b84a, 0xfff4d0),
};
