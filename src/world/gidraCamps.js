import { IRON_DARK, glyph } from './dwarfKit.js';
import { banner, lantern, pennant, skull } from './furnish.js';
import { ROPE_C, SKIN, TAU, UP, built, fourWalls, go, hash3, logWall, loft, pole, rect, shade, thatchCone, trio } from './gidraKit.js';

/**
 * What the camps of Gidra's enemies are built of: the war-huts of the orcs, the tents and lamps of the dark elves, and the
 * black flag the pirates fly. Each stands on y 0 with its front to +z.
 */

const HIDES = [0x8a6a48, 0x9c7a54, 0x74563a, 0xa88862];
const BONE = 0xe6dcc2;
const WAR = [0xa32a22, 0x8c2a1c, 0xb4481e, 0x7a2030];

/** A war-hut: `v` even for a long house of logs under hides, odd for a round one of stakes under a great ragged cone. */
export function warHut(v = 0) {
  const [K, G, W] = trio(v * 53 + 613);
  const war = WAR[v % 4];
  const log = [0x6a4a30, 0x5c4030, 0x74543a, 0x584034][v % 4];
  if (v % 2) {
    // A ring of pointed stakes, a doorway left in it, a hide roof on a mast that stands out of the top.
    const r = 2.5;
    const n = 30;
    for (let k = 0; k < n; k++) {
      const a = ((k + 0.5) / n) * TAU + Math.PI / 2;
      const off = Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2)));
      if (off < 0.34) continue;
      const h = 1.95 + hash3(k, v, 1, 1301) * 0.2;
      const p = [Math.cos(a) * r, 0, Math.sin(a) * r];
      const c = shade(log, 0.86 + hash3(k, v, 2, 1301) * 0.3);
      K.next();
      pole(K, [p[0], -0.1, p[2]], [p[0] * 0.98, h, p[2] * 0.98], 0.24, c, { r1: 0.22, sides: 7 });
      K.turn([p[0] * 0.98, h, p[2] * 0.98], 'y', [[0.22, 0], [0, 0.42, shade(c, 1.25), SKIN.WOOD]], { sides: 7 });
    }
    for (const y of [0.6, 1.7]) K.line(Array.from({ length: 27 }, (_, k) => { const a = Math.PI / 2 + 0.36 + (k / 26) * (TAU - 0.72); return [Math.cos(a) * (r + 0.24), y, Math.sin(a) * (r + 0.24)]; }), 0.055, ROPE_C, { sides: 4, stuff: SKIN.ROPE });
    thatchCone(K, [0, 0, 0], 3.05, 2.45, 4.4, { n: 5, tones: HIDES, sides: 15, seed: v + 3, sag: -0.06, drop: 0.5, knot: war });
    pole(K, [0, 3.8, 0], [0.1, 5.6, 0], 0.08, log, { sides: 6 });
    K.in([0.1, 5.5, 0], 0.4, () => pennant(K, { len: 1.5, h: 0.6, color: war, trim: 0x1c1614, seed: v, fork: true }));
    for (const s of [-1, 1]) pole(K, [s * 0.95, 0, 2.95], [s * 0.9, 2.7, 2.98], 0.17, shade(log, 1.15), { sides: 7 });
    K.bar([-1.25, 2.66, 3], [1.25, 2.66, 3], 0.26, 0.28, shade(log, 1.1), { up: UP, stuff: SKIN.WOOD });
    K.in([0, 2.74, 3.16], 0, () => skull(K, { s: 0.66, horns: 1.2 }));
    W.face([[-0.72, 0.02, 2.2], [0.72, 0.02, 2.2], [0.66, 2.34, 2.2], [-0.66, 2.34, 2.2]], [0, 0, 1], 0x7a3a14);
    // A hide hung half across the doorway, the clan's mark on it.
    K.of(SKIN.LEATHER).face([[-0.74, 2.34, 2.42], [0.06, 2.34, 2.42], [-0.12, 0.5, 2.5], [-0.72, 0.2, 2.5]], [0, 0, 1], HIDES[(v + 1) % 4]);
    K.face([[-0.56, 1.9, 2.5], [-0.14, 1.9, 2.5], [-0.35, 1.25, 2.52]], [0, 0, 1], war);
    K.of();
  } else {
    // Logs up to the eaves, hides over a ridge, great tusks crossed at either end.
    const [w, d, h, ry] = [5.8, 4.6, 1.95, 4.1];
    const t = fourWalls(w, d, 0);
    t.front.hole(w / 2 - 0.75, 0, w / 2 + 0.75, 1.9);
    for (const s of Object.values(t)) logWall(K, s, 0, h, log, { r: 0.18, over: 0.3, seed: v + 5, stag: s.u[0] ? 0 : 1 });
    for (const s of [-1, 1]) {
      const m = 7;
      const P = (a, b, o = 0) => {
        const x = -w / 2 - 0.45 + (w + 0.9) * a;
        const y = h - 0.02 + (ry - h + 0.02) * b - Math.sin(b * Math.PI) * 0.18 - Math.sin(((a * 3.5) % 1) * Math.PI) * 0.1;
        return [x, y + o, s * (d / 2 + 0.5) * (1 - b)];
      };
      K.of(SKIN.LEATHER);
      for (let k = 0; k < m; k++) for (let j = 0; j < 5; j++) {
        const c = shade(HIDES[Math.floor(hash3(Math.floor(k / 1.6), Math.floor(j / 2), v + s, 1302) * 4)], 0.9 + hash3(k, j, v + s, 1303) * 0.18);
        const ragged = (i) => (j ? 0 : -hash3(i, v, s + 3, 1304) * 0.34);
        const pts = [P(k / m, j / 5, ragged(k)), P((k + 1) / m, j / 5, ragged(k + 1)), P((k + 1) / m, (j + 1) / 5), P(k / m, (j + 1) / 5)];
        K.next();
        K.face(pts, [0, d, s * (ry - h)], c);
        K.face(pts.map((p) => [p[0], p[1] - 0.05, p[2]]), [0, -d, -s * (ry - h)], shade(c, 0.5));
      }
      K.of();
      // Poles laid over the hides to hold them down.
      for (let k = 0; k <= 3; k++) {
        const a = 0.04 + (k / 3) * 0.92;
        K.line([P(a, 0, 0.02), P(a, 0.5, 0.09), P(a, 1, 0.08), go(P(a, 1, 0.08), [(k - 1.5) * 0.06, 0.8, -s * 0.9], 0.7)], 0.07, shade(log, 1.2), { sides: 5, stuff: SKIN.WOOD });
      }
      // The gable, boarded, and its tusks.
      const x = (s * w) / 2;
      K.of(SKIN.WOOD, UP);
      for (let k = 0; k < 9; k++) {
        const z0 = -d / 2 + (k / 9) * d;
        const z1 = z0 + d / 9 - 0.02;
        const top = (z) => h + (ry - h - 0.1) * (1 - Math.abs(z) / (d / 2));
        K.next();
        K.face([[x, h - 0.1, z0], [x, h - 0.1, z1], [x, top(z1), z1], [x, top(z0), z0]], [s, 0, 0], shade(log, 0.85 + hash3(k, s + 2, v, 1305) * 0.3));
      }
      K.of();
      for (const q of [-1, 1]) K.line([[x + s * 0.35, 0.1, q * 2.5], [x + s * 0.55, 1.6, q * 2.3], [x + s * 0.5, 3.2, q * 1.3], [x + s * 0.3, 4.4, -q * 0.1], [x + s * 0.2, 5.1, -q * 0.95]], (a) => 0.2 * (1 - a * 0.82), BONE, { sides: 7, stuff: SKIN.BONE });
    }
    K.bar([-w / 2 - 0.6, ry + 0.02, 0], [w / 2 + 0.6, ry + 0.02, 0], 0.22, 0.22, log, { up: UP, stuff: SKIN.WOOD });
    for (const s of [-1, 1]) {
      pole(K, [s * 0.95, 0, d / 2 + 0.78], [s * 0.95, 2.4, d / 2 + 0.72], 0.17, shade(log, 1.15), { sides: 7 });
      K.in([s * 1.95, 1.72, d / 2 + 0.3], 0, () => banner(K, { w: 0.8, h: 1.4, color: war, trim: 0x1c1614, pole: log, seed: v + s, nu: 4, nv: 5, hem: 'swallow', tip: IRON_DARK }));
    }
    K.bar([-1.2, 2.36, d / 2 + 0.74], [1.2, 2.36, d / 2 + 0.74], 0.26, 0.28, shade(log, 1.1), { up: UP, stuff: SKIN.WOOD });
    K.in([0, 2.44, d / 2 + 0.94], 0, () => skull(K, { s: 0.74, horns: 1.3 }));
    W.face([[-0.75, 0.02, d / 2 - 0.3], [0.75, 0.02, d / 2 - 0.3], [0.75, 1.95, d / 2 - 0.3], [-0.75, 1.95, d / 2 - 0.3]], [0, 0, 1], 0x7a3a14);
  }
  return built(K, G, W);
}

const DUSK = [[0x2c2250, 0x4a3484, 0xb08aff], [0x1e2a52, 0x31508c, 0x8ac8ff], [0x3c1c48, 0x6e2f78, 0xf09aff]];

/** A dark elf's tent: eight panels drawn up to a high bent spire, its seams and runes alight. */
export function duskTent(v = 0) {
  const [K, G, W] = trio(v * 59 + 701);
  const [dark, mid, glow] = DUSK[v % 3];
  const n = 8;
  const line = [[2.15, 0], [1.95, 0.9], [1.95, 1.7], [1.3, 2.5], [0.62, 3.4], [0.2, 4.3]];
  // The spire leans a little, as if in a wind of its own.
  const lean = (y) => [Math.max(0, y - 2) ** 2 * 0.05, 0];
  const P = (k, i, q = 0) => {
    const a = ((k + 0.5) / n) * TAU;
    const [r, y] = line[i];
    const [lx] = lean(y);
    const pinch = q ? Math.cos(Math.PI / n) * 0.93 : 1;
    const b = ((k + 0.5 + q) / n) * TAU;
    return q ? [Math.cos(b) * r * pinch + lx, y - 0.04, Math.sin(b) * r * pinch] : [Math.cos(a) * r + lx, y, Math.sin(a) * r];
  };
  K.of(SKIN.CLOTH);
  for (let k = 0; k < n; k++) {
    const front = k === 1;
    for (let i = 0; i < line.length - 1; i++) {
      for (const q of [0, 1]) {
        const A = q ? [P(k, i, 0.5), P(k + 1, i), P(k + 1, i + 1), P(k, i + 1, 0.5)] : [P(k, i), P(k, i, 0.5), P(k, i + 1, 0.5), P(k, i + 1)];
        const b = ((k + 0.75 + q * 0.5) / n) * TAU;
        if (front && i < 2) {
          // The doorway: each half of the panel looped back to its seam.
          const seam = q ? 1 : 0;
          const cut = (p, e, f) => [p[0] + (e[0] - p[0]) * f, p[1], p[2] + (e[2] - p[2]) * f];
          const [e0, e1] = seam ? [P(k + 1, i), P(k + 1, i + 1)] : [P(k, i), P(k, i + 1)];
          const [m0, m1] = [P(k, i, 0.5), P(k, i + 1, 0.5)];
          const [f0, f1] = i ? [0.2, 0.94] : [0.42, 0.2];
          const B = [e0, cut(e0, m0, f0), cut(e1, m1, f1), e1];
          K.next();
          K.face(B, [Math.cos(b), 0.3, Math.sin(b)], shade(mid, 1.15));
          continue;
        }
        K.next();
        K.face(A, [Math.cos(b), 0.35, Math.sin(b)], shade(k % 2 ? dark : mid, (i < 1 ? 0.86 : 1) * (q ? 0.94 : 1.06)));
      }
    }
  }
  K.of();
  for (let k = 0; k < n; k++) {
    K.line(line.map((_, i) => P(k, i)), 0.05, 0x14101f, { sides: 4, stuff: SKIN.IRON, ends: false });
    const o = P(k, 1);
    const a = ((k + 0.5) / n) * TAU;
    // A thorn of black iron at each foot, and a bead of light on the seam.
    K.line([[Math.cos(a) * 2.1, 0, Math.sin(a) * 2.1], [Math.cos(a) * 2.45, 0.4, Math.sin(a) * 2.45], [Math.cos(a) * 2.4, 0.95, Math.sin(a) * 2.4]], (t) => 0.08 * (1 - t * 0.8), 0x1a1626, { sides: 5, stuff: SKIN.IRON });
    G.orb(go(P(k, 2), [Math.cos(a), 0, Math.sin(a)], 0.08), 0.075, glow, { rows: 4, sides: 6 });
    if (k !== 1) G.in([0, 0, 0], 0, () => glyph(G, (x, y, z = 0) => {
      const c = ((k + 1) / n) * TAU;
      const r = 1.86 * Math.cos(Math.PI / n) * 0.95 + 0.07 + z;
      return [Math.cos(c) * r - Math.sin(c) * x, 1.12 + y, Math.sin(c) * r + Math.cos(c) * x];
    }, 0.5, k + v, glow));
    void o;
  }
  const [tx] = lean(4.3);
  K.turn([tx, 0, 0], 'y', [[0.24, 4.2], [0.28, 4.34, 0x1a1626, SKIN.IRON], [0.1, 4.5, 0x1a1626, SKIN.IRON]], { sides: 8 });
  // A crescent at the head, with a light held in it.
  K.line(Array.from({ length: 9 }, (_, k) => { const a = -Math.PI * 1.12 + (k / 8) * Math.PI * 1.24; return [tx + Math.cos(a) * 0.36, 4.88 + Math.sin(a) * 0.36, 0]; }), (t) => 0.02 + Math.sin(t * Math.PI) * 0.06, 0x8f86b0, { sides: 5, stuff: SKIN.IRON });
  G.orb([tx, 4.9, 0], 0.13, glow, { rows: 5, sides: 8 });
  W.face([[-0.5, 0.02, 1.5], [0.5, 0.02, 1.5], [0.45, 1.5, 1.45], [-0.45, 1.5, 1.45]], [0, 0, 1], shade(glow, 0.55));
  return built(K, G, W);
}

/** A hooked black pole with a dusk-light hung in its crook. */
export function duskLamp(v = 0) {
  const [K, G, W] = trio(v * 7 + 787);
  const glow = DUSK[v % 3][2];
  loft(K, [rect(0.6, 0.6, 0, 0.14), rect(0.42, 0.42, 0.22, 0.1), rect(0.2, 0.2, 0.3, 0.05)], 0x3a3648, { stuff: SKIN.STONE });
  K.line([[0, 0.2, 0], [0.04, 1.4, 0], [-0.06, 2.4, 0], [0.06, 3, 0], [0.36, 3.14, 0], [0.5, 2.9, 0], [0.44, 2.74, 0]], (t) => 0.085 * (1 - t * 0.65), 0x1a1626, { sides: 6, stuff: SKIN.IRON });
  for (const y of [0.9, 1.7]) K.line([[0, y, 0], [0.24, y + 0.1, 0.05], [0.28, y + 0.34, 0.06]], (t) => 0.045 * (1 - t * 0.8), 0x1a1626, { sides: 4, stuff: SKIN.IRON });
  K.in([0.44, 2.32, 0], 0, () => lantern(K, G, { w: 0.24, h: 0.36, metal: 0x1a1626, glass: glow }));
  return built(K, G, W);
}

/** The black flag on a ship's topmast, heeled over in a heap of stones and shot. */
export function blackFlag() {
  const [K, G, W] = trio(823);
  const tip = [0.55, 5.4, 0];
  pole(K, [0, -0.2, 0], tip, 0.15, 0x5e4630, { r1: 0.07, sides: 8 });
  K.bar([-0.55, 4.35, 0], [1.5, 4.5, 0], 0.09, 0.09, 0x6a5038, { up: UP, stuff: SKIN.WOOD });
  for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; K.chunk([Math.cos(a) * 0.55, 0.14, Math.sin(a) * 0.5], [0.46, 0.36, 0.42], [0x8c8478, 0x7a7268, 0x9c9486][k % 3], { seed: k, n: 7, stuff: SKIN.STONE }); }
  for (const [x, y, z] of [[0.9, 0.16, 0.5], [1.18, 0.16, 0.34], [1.06, 0.16, 0.62], [1.05, 0.4, 0.48]]) K.orb([x, y, z], 0.16, 0x2c2e32, { rows: 6, sides: 9, stuff: SKIN.IRON });
  // The cloth, torn along its fly.
  const n = 9;
  const m = 6;
  const P = (u, t) => [-0.45 + u * 1.85, 4.36 + u * 0.13 - t * (1.75 - (u > 0.7 ? hash3(Math.round(u * n), 2, 5, 1311) * 0.5 : 0) - hash3(Math.round(u * n), 1, 5, 1311) * 0.22 * (t > 0.99)), Math.sin(u * 7 + t * 2.4) * 0.1 * (0.3 + t)];
  K.of(SKIN.CLOTH);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const pts = [P(i / n, j / m), P((i + 1) / n, j / m), P((i + 1) / n, (j + 1) / m), P(i / n, (j + 1) / m)];
    const c = shade(0x26242a, 0.9 + ((i + j) % 2) * 0.16);
    K.next();
    K.face(pts, [0, 0, 1], c);
    K.face(pts.map(([x, y, z]) => [x, y, z - 0.02]), [0, 0, -1], c);
  }
  K.of();
  for (const s of [1, -1]) {
    // Skull and crossed bones, both sides.
    const z = s * 0.2 - 0.01;
    for (const q of [-1, 1]) {
      K.line([[0.45 - q * 0.52, 3.02, z], [0.45 + q * 0.52, 3.58, z]], 0.05, 0xe8e2d4, { sides: 5, stuff: SKIN.BONE });
      for (const e of [-1, 1]) K.orb([0.45 + e * q * 0.54, 3.3 + e * 0.29, z], 0.08, 0xe8e2d4, { rows: 4, sides: 6, stuff: SKIN.BONE });
    }
    K.in([0.45, 3.42, z], s < 0 ? Math.PI : 0, () => skull(K, { s: 0.5, horns: 0 }));
  }
  K.line([[0, 0.6, 0], [-0.9, 0.05, 0.3]], 0.025, ROPE_C, { sides: 4, stuff: SKIN.ROPE });
  return built(K, G, W);
}

