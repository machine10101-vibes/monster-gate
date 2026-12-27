import { hash3, shade } from '../../../engine/voxel.js';
import { SKIN } from '../../joinery.js';
import { go } from '../../cutKit.js';
import { flame } from '../../furnish.js';
import { archPts, archRing, flat, roundWall } from '../../falenstineKit.js';
import { lavaCrack } from '../../castleParts.js';
import { DARK_IRON, GILT, OAK, STEEL, TAU, pieces, polar, rubble, trio } from '../pieceKit.js';

/** What stands on the floor of the Molten Crucible. */

const BASALT = [0x3e3b45, 0x33313a, 0x4a4650, 0x2e2c34];
const JOINT = 0x17151a;
const LAVA = [0xff4a14, 0xff6a1a, 0xff8a24, 0xffb236];
const ANVIL = 0x565a64;
const BRIGHT = 0x8a909c;
const O = [0, 0, 0];
const lavaAt = (a, b, s = 1) => LAVA[Math.floor(hash3(a, b, s, 43) * 4)];

/** A ring of dressed kerb stones, `n` of them, from r0 out to r1 and y0 up to y1. */
function kerb(K, n, r0, r1, y0, y1, tones) {
  for (let k = 0; k < n; k++) {
    const [a, b] = [(k + 0.012) / n, (k + 0.988) / n].map((v) => v * TAU);
    const m = (a + b) / 2;
    const P = (t, r, y) => polar(t, r, y);
    const c = tones[Math.floor(hash3(k, n, 1, 44) * tones.length)];
    K.next();
    K.of(SKIN.STONE);
    for (const [s, e] of [[a, m], [m, b]]) {
      K.face([P(s, r1, y0), P(e, r1, y0), P(e, r1, y1), P(s, r1, y1)], P((s + e) / 2, 1), c, { rims: [0, e === b ? 1 : 0, 1, s === a ? 1 : 0] });
      K.face([P(s, r1, y1), P(e, r1, y1), P(e, r0, y1), P(s, r0, y1)], [0, 1, 0], c, { rims: [1, e === b ? 1 : 0, 0, s === a ? 1 : 0] });
    }
  }
  K.of();
}

/** The anvil the coliseum was built round: a blade on it still white from the fire, the hammer standing by. */
export function anvil({ r }) {
  const [K, G] = trio(13);
  kerb(K, 14, r - 0.5, r, 0, 0.26, BASALT);
  K.turn(O, 'y', [[r - 0.1, 0.24], [r - 0.1, 0.34, DARK_IRON, SKIN.IRON], [r - 0.16, 0.36, DARK_IRON, SKIN.IRON], [r - 0.16, 0.26, 0x1a1512]], { sides: 28 });
  // A gutter of fire runs round the step, under an iron grating.
  G.turn(O, 'y', [[r - 0.14, 0.3], [r - 0.42, 0.33, (j) => lavaAt(j, 1)]], { sides: 40, smooth: false });
  for (let k = 0; k < 24; k++) K.bar(polar((k / 24) * TAU, r - 0.1, 0.4), polar((k / 24) * TAU, r - 0.44, 0.44), 0.06, 0.05, DARK_IRON, { stuff: SKIN.IRON });
  K.turn(O, 'y', [[r - 0.36, 0.26], [r - 0.4, 0.68, BASALT[0]], [r - 0.36, 0.7, GILT, SKIN.BRASS], [r - 0.36, 0.78, GILT, SKIN.BRASS], [r - 0.46, 0.82, GILT, SKIN.BRASS], [0, 0.83, BASALT[2]]], { sides: 28, stuff: SKIN.STONE });
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * TAU;
    K.in(polar(a, r - 0.4, 0.3), -a, () => { K.box(-0.02, 0, -0.07, 0.07, 0.4, 0.07, DARK_IRON, { stuff: SKIN.IRON, skip: 'n' }); K.turn([0.07, 0.3, 0], 'x', [[0.045, 0], [0, 0.04, BRIGHT]], { sides: 6, stuff: SKIN.IRON }); });
    // Chains made fast between them.
    const q = (t) => polar(a + t * (TAU / 8), r - 0.28, 0.6 - Math.sin(t * Math.PI) * 0.2);
    K.chain(Array.from({ length: 6 }, (_, j) => q(j / 5)), 0.11, BRIGHT);
  }
  // The anvil: a spread foot, a waist, a long face, the horn at one end and the heel cut square at the other.
  const tier = (y0, y1, a, b, c = ANVIL) => K.hexa([[-a[0], y0, -a[1]], [a[0], y0, -a[1]], [a[0], y0, a[1]], [-a[0], y0, a[1]], [-b[0], y1, -b[1]], [b[0], y1, -b[1]], [b[0], y1, b[1]], [-b[0], y1, b[1]]], c, { skip: 'n' });
  K.next();
  K.of(SKIN.IRON, 'x');
  tier(0.82, 1.0, [0.8, 0.46], [0.78, 0.44]);
  tier(1.0, 1.36, [0.78, 0.44], [0.42, 0.27], shade(ANVIL, 0.94));
  tier(1.36, 1.6, [0.42, 0.27], [0.42, 0.27], shade(ANVIL, 0.9));
  tier(1.6, 1.94, [0.42, 0.27], [0.74, 0.35], shade(ANVIL, 0.94));
  K.box(-0.78, 1.94, -0.35, 0.56, 2.44, 0.35, ANVIL, { stuff: SKIN.IRON, keep: true });
  K.box(-1.04, 2.1, -0.3, -0.78, 2.44, 0.3, ANVIL, { stuff: SKIN.IRON });
  K.box(-1.05, 2.42, -0.36, 0.58, 2.5, 0.36, BRIGHT, { stuff: SKIN.IRON });
  K.box(-0.98, 2.5, 0.1, -0.88, 2.505, 0.2, 0x14121a, { stuff: SKIN.DARK });
  K.in([0.56, 2.2, 0], { roll: -Math.PI / 2 }, () => K.turn(O, 'y', [[0.33, 0], [0.31, 0.18, ANVIL], [0.24, 0.42, ANVIL], [0.12, 0.66, shade(ANVIL, 1.1)], [0.02, 0.8, BRIGHT]].map(([q, y, c]) => [q, y, c]), { sides: 14, stuff: SKIN.IRON, squash: 0.9 }));
  for (const s of [-1, 1]) K.in([-0.1, 2.18, s * 0.35], { yaw: s > 0 ? 0 : Math.PI, roll: Math.PI / 4 }, () => { K.box(-0.15, -0.15, -0.02, 0.15, 0.15, 0.03, GILT, { stuff: SKIN.BRASS }); K.box(-0.08, -0.08, 0.02, 0.08, 0.08, 0.045, 0xa82c22, { stuff: SKIN.CLAY }); });
  // The blade: white at the heart, red at the ends, its tang still bare.
  const heat = [0xff8a24, 0xffc04a, 0xfff2c0, 0xffe08a, 0xffa030];
  for (let k = 0; k < 5; k++) {
    const [a, b] = [-0.75 + k * 0.32, -0.75 + (k + 1) * 0.32];
    const [w0, w1] = [0.11, k === 4 ? 0.01 : 0.11];
    for (const s of [-1, 1]) G.face([[a, 2.6, 0], [b, 2.6, 0], [b, 2.52, s * w1], [a, 2.52, s * w0]], [0, 1, s], heat[k]);
  }
  K.box(-1.22, 2.5, -0.035, -0.76, 2.57, 0.035, DARK_IRON, { stuff: SKIN.IRON });
  K.box(-0.84, 2.5, -0.24, -0.74, 2.62, 0.24, BRIGHT, { stuff: SKIN.IRON });
  // The hammer, as tall as a house: head up, its haft bound in leather, runes burning in both faces.
  const [foot, neck] = [[0.2, 0.74, -0.95], [0.2, 4.3, -0.72]];
  const haft = (t) => go(go(O, foot, 1 - t), neck, t);
  K.rod(foot, neck, [0.12, 0.105], OAK, { sides: 9, stuff: SKIN.WOOD });
  K.rod(haft(0.2), haft(0.52), 0.13, 0x5a3a22, { sides: 9, stuff: SKIN.LEATHER });
  K.line(Array.from({ length: 41 }, (_, k) => { const p = haft(0.21 + (k / 40) * 0.3); const a = k * 0.94; return [p[0] + Math.cos(a) * 0.135, p[1], p[2] + Math.sin(a) * 0.135]; }), 0.018, 0x2a1c12, { sides: 4, stuff: SKIN.LEATHER });
  for (const t of [0, 0.19, 0.53, 0.95]) K.turn(haft(t), 'y', [[0.12, -0.02], [0.16, 0, GILT], [0.16, 0.09, GILT], [0.12, 0.11, GILT]], { sides: 9, stuff: SKIN.BRASS });
  K.in([0.2, 4.68, -0.7], { pitch: 0.07 }, () => G.in([0.2, 4.68, -0.7], { pitch: 0.07 }, () => {
    // Eight-sided along its length: a collar at the haft, gilt bands, faces worn bright.
    const e = { sides: 8, spin: 1 / 16, stuff: SKIN.IRON, smooth: false };
    const q = 0.475;
    K.turn([-0.98, 0, 0], 'x', [[0, 0], [q * 0.9, 0, BRIGHT], [q, 0.07, BRIGHT], [q, 0.22, ANVIL], [q + 0.03, 0.23, GILT, SKIN.BRASS], [q + 0.03, 0.31, GILT, SKIN.BRASS], [q, 0.32, GILT, SKIN.BRASS], [q * 0.94, 0.72, ANVIL], [q + 0.04, 0.76, GILT, SKIN.BRASS], [q + 0.04, 0.82, GILT, SKIN.BRASS], [q * 0.98, 0.84, GILT, SKIN.BRASS], [q * 0.98, 1.12, shade(ANVIL, 0.84)], [q + 0.04, 1.14, GILT, SKIN.BRASS], [q + 0.04, 1.2, GILT, SKIN.BRASS], [q * 0.94, 1.24, GILT, SKIN.BRASS], [q, 1.64, ANVIL], [q + 0.03, 1.65, GILT, SKIN.BRASS], [q + 0.03, 1.73, GILT, SKIN.BRASS], [q, 1.74, GILT, SKIN.BRASS], [q, 1.89, ANVIL], [q * 0.9, 1.96, BRIGHT], [0, 1.96, BRIGHT]], e);
    // A flame let into either side of each face.
    for (const s of [-1, 1]) for (const x of [-0.46, 0.46]) {
      const y = (t) => -0.17 + t * 0.36;
      const half = (t) => 0.13 * Math.sin((0.26 + 0.74 * t) * Math.PI) ** 0.8;
      for (let k = 0; k < 6; k++) {
        const [a, b] = [k / 6, (k + 1) / 6];
        const bend = (t) => x + Math.sin(t * 5) * 0.03;
        G.face([[bend(a) - half(a), y(a), s * 0.452], [bend(a) + half(a), y(a), s * 0.452], [bend(b) + half(b), y(b), s * 0.452], [bend(b) - half(b), y(b), s * 0.452]], [0, 0, s], [0xfff0b0, 0xffc850, 0xffa030, 0xff8a24, 0xff6a1a, 0xff4a14][k]);
      }
    }
  }));
  rubble(K, r - 0.02, 5, [DARK_IRON, BRIGHT], { size: 0.07, seed: 4, stuff: SKIN.IRON });
  return pieces(K, G);
}

/** Basalt as it cools: six-sided columns of every height, broken off level, with the fire still in the joints. */
export function basalt({ r }, seed = 1) {
  const [K, G] = trio(seed + 17);
  const w = 0.48;
  const R = w / Math.sqrt(3);
  const cells = [];
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
    const [x, z] = [(i + (j & 1) * 0.5) * w, j * w * 0.866];
    const d = Math.hypot(x, z);
    if (d < r - 0.16) cells.push([x, z, 0.7 + (1 - d / r) * 3.1 + hash3(cells.length, 1, seed, 2) * 1.5]);
  }
  K.of(SKIN.STONE);
  cells.forEach(([x, z, tall], c) => {
    const tone = BASALT[Math.floor(hash3(c, 2, seed, 2) * 4)];
    const lean = (hash3(c, 5, seed, 2) - 0.5) * 0.05;
    const P = (k, y, q = 0.95) => { const a = ((k + 0.5) / 6) * TAU; return [x + Math.cos(a) * R * q + lean * y, y, z + Math.sin(a) * R * q]; };
    // Every so often a column has cracked across, as they do.
    const cut = [0, 0.35 + hash3(c, 3, seed, 2) * 0.6];
    while (cut[cut.length - 1] < tall - 0.5) cut.push(cut[cut.length - 1] + 0.7 + hash3(c, cut.length, seed, 3) * 0.7);
    cut[cut.length - 1] = Math.min(cut[cut.length - 1], tall);
    if (cut[cut.length - 1] < tall) cut.push(tall);
    for (let q = 1; q < cut.length; q++) {
      const last = q === cut.length - 1;
      const [a, b] = [cut[q - 1], cut[q]];
      const slip = 0.9 + (hash3(c, q, seed, 4) - 0.5) * 0.07;
      K.next();
      for (let k = 0; k < 6; k++) {
        const o = [Math.cos(((k + 1) / 6) * TAU), 0, Math.sin(((k + 1) / 6) * TAU)];
        const near = cells.find(([p, e]) => Math.hypot(p - x - o[0] * w, e - z - o[2] * w) < 0.05);
        K.face([P(k, a, slip), P(k + 1, a, slip), P(k + 1, b, slip), P(k, b, slip)], o, shade(tone, 0.94 + (k % 3) * 0.05), { rims: [q > 1 ? 1 : 0, 1, 1, 1] });
        // The joint between two columns, with the fire standing in it.
        if (near && q === 1 && k < 3 && hash3(c, k, seed, 6) > 0.22) {
          const top = Math.min(near[2], tall) * (0.4 + hash3(c, k, seed, 7) * 0.5);
          const [m, t, e] = [[x + o[0] * w * 0.5, z + o[2] * w * 0.5], [-o[2] * R * 0.46, o[0] * R * 0.46], 0.02];
          for (let y = 0; y < top - 0.1; y += 0.32) {
            const u = Math.min(top, y + 0.32);
            const [A, B] = [-1, 1].map((v) => [m[0] + t[0] * v, m[1] + t[1] * v]);
            const c4 = lavaAt(c * 7 + k, Math.round(y * 5), seed);
            for (const v of [-1, 1]) G.face([[A[0] + o[0] * e * v, y, A[1] + o[2] * e * v], [B[0] + o[0] * e * v, y, B[1] + o[2] * e * v], [B[0] + o[0] * e * v, u, B[1] + o[2] * e * v], [A[0] + o[0] * e * v, u, A[1] + o[2] * e * v]], [o[0] * v, 0, o[2] * v], c4);
            for (const [Q, v] of [[A, -1], [B, 1]]) G.face([[Q[0] - o[0] * e, y, Q[1] - o[2] * e], [Q[0] + o[0] * e, y, Q[1] + o[2] * e], [Q[0] + o[0] * e, u, Q[1] + o[2] * e], [Q[0] - o[0] * e, u, Q[1] - o[2] * e]], [t[0] * v, 0, t[1] * v], c4);
          }
        }
      }
      K.face([0, 1, 2, 3, 4, 5].map((k) => P(k, b, slip)), [0, 1, 0], shade(tone, last ? 1.32 : 0.7), { rims: [1, 1, 1, 1, 1, 1] });
    }
  });
  K.of();
  rubble(K, r - 0.04, 9, BASALT, { size: 0.17, seed: seed + 9 });
  return pieces(K, G);
}

/** Iron and gold just out of the mould, stacked in a cradle to cool. */
export function ingots({ hw, hd }) {
  const [K, G] = trio(21);
  K.box(-hw, 0, -hd, hw, 0.12, hd, DARK_IRON, { stuff: SKIN.IRON });
  for (let k = 1; k < 8; k++) for (const s of [-1, 1]) K.turn([-hw + (k * hw) / 4, 0.06, s * hd], [0, 0, s], [[0.035, 0], [0, 0.03, BRIGHT]], { sides: 6, stuff: SKIN.IRON });
  for (const x of [-hw + 0.07, 0, hw - 0.07]) for (const z of [-hd + 0.07, hd - 0.07]) {
    K.box(x - 0.07, 0.12, z - 0.07, x + 0.07, 1.16, z + 0.07, DARK_IRON, { stuff: SKIN.IRON });
    K.turn([x, 1.16, z], 'y', [[0.09, 0], [0.1, 0.03, GILT], [0.05, 0.06, GILT], [0.1, 0.13, GILT], [0.08, 0.19, GILT], [0, 0.23, 0xf0c45a]], { sides: 8, stuff: SKIN.BRASS });
  }
  for (const z of [-hd + 0.07, hd - 0.07]) K.box(-hw - 0.02, 0.95, z - 0.035, hw + 0.02, 1.05, z + 0.035, shade(DARK_IRON, 1.15), { stuff: SKIN.IRON });
  const gold = [0xd89a2e, 0xc78a24, 0xecb446];
  const iron = [0x7a7f8b, 0x6d717c, 0x888d99];
  // A bar: wider at its foot than its face, as it came out of the mould, with the maker's stamp sunk in it.
  const bar = (x, y, z, along, q) => {
    const heat = hash3(q, Math.round(y * 9), 3, 7);
    const hot = heat > 0.74;
    const J = hot ? G : K;
    const c = hot ? [0xff7a1e, 0xffa030, 0xffc850][q % 3] : (heat > 0.36 ? gold : iron)[q % 3];
    J.in([x + (hash3(q, 1, 1, 7) - 0.5) * 0.03, y, z], (along ? 0 : Math.PI / 2) + (hash3(q, 2, 1, 7) - 0.5) * 0.06, () => {
      const [a, b, s, t] = [0.32, 0.27, 0.145, 0.1];
      J.next();
      J.of(hot ? SKIN.BARE : heat > 0.36 ? SKIN.BRASS : SKIN.IRON, 'x');
      J.hexa([[-a, 0, -s], [a, 0, -s], [a, 0, s], [-a, 0, s], [-b, 0.225, -t], [b, 0.225, -t], [b, 0.225, t], [-b, 0.225, t]], c, { skip: 'n' });
      J.face([[-0.14, 0.227, -0.05], [0.14, 0.227, -0.05], [0.14, 0.227, 0.05], [-0.14, 0.227, 0.05]], [0, 1, 0], hot ? 0xfff0b0 : shade(c, 0.78));
      J.of();
    });
  };
  const lx = (hw - 0.2) * 2;
  const lz = (hd - 0.16) * 2;
  for (let layer = 0; layer < 5; layer++) {
    const y = 0.12 + layer * 0.24;
    const inset = Math.max(0, layer - 1) * 0.14;
    const along = layer % 2 === 0;
    const nx = Math.floor((lx - inset * 2) / (along ? 0.7 : 0.33));
    const nz = Math.floor((lz - inset * 2) / (along ? 0.33 : 0.7));
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
      if (layer === 4 && hash3(a, b, 1, 9) > 0.55) continue;
      bar(((a + 0.5) / nx - 0.5) * (lx - inset * 2), y, ((b + 0.5) / nz - 0.5) * (lz - inset * 2), along, a * 5 + b * 3 + layer);
    }
  }
  return pieces(K, G);
}

/** A furnace with its mouth open, its chimney breathing, the smith's tools to hand on either side. The front is +z. */
export function forge({ r }) {
  const [K, G] = trio(23);
  const brick = { row: 0.24, long: 0.46, tones: BASALT, mortar: JOINT, out: 0.022 };
  kerb(K, 14, r - 0.4, r, 0, 0.3, BASALT);
  K.turn(O, 'y', [[r - 0.08, 0.28], [r - 0.08, 0.38, DARK_IRON, SKIN.IRON], [r - 0.14, 0.4, DARK_IRON, SKIN.IRON], [r - 0.3, 0.4, BASALT[2], SKIN.STONE]], { sides: 28 });
  // The body: courses of black brick drawing in to the stack, bound in iron. The mouth is left out of them.
  const R = r - 0.18;
  const way = 0.36;
  const mouthAt = (y) => (y < 0.44 || y > 1.72 ? 0 : way + 0.12);
  const courses = 12;
  for (let q = 0; q < courses; q++) {
    const [y0, y1] = [0.4 + q * 0.25, 0.65 + q * 0.25];
    const rr = (y) => R - Math.max(0, y - 1.9) * 0.36;
    const n = 15;
    for (let k = 0; k < n; k++) {
      const [a, b] = [(k + (q % 2) * 0.5) / n, (k + 1 + (q % 2) * 0.5) / n].map((v) => v * TAU);
      const gap = mouthAt((y0 + y1) / 2);
      const c = BASALT[Math.floor(hash3(q, k, 1, 45) * 4)];
      const out = 0.012 + hash3(q, k, 2, 45) * 0.022;
      const P = (t, y, d = 0) => polar(t, rr(y) + d, y);
      const m = (a + b) / 2;
      const cut = (t) => { const e = Math.atan2(Math.sin(t - Math.PI / 2), Math.cos(t - Math.PI / 2)); return gap && Math.abs(e) < gap; };
      if (cut(a) && cut(b)) continue;
      const lim = (t) => { if (!cut(t)) return t; const e = Math.atan2(Math.sin(t - Math.PI / 2), Math.cos(t - Math.PI / 2)); return t + (Math.sign(e || 1) * gap - e); };
      const [s, e] = [lim(a) + 0.01, lim(b) - 0.01];
      if (e - s < 0.04) continue;
      K.next();
      K.of(SKIN.STONE);
      for (const [f, g] of m > s && m < e ? [[s, m], [m, e]] : [[s, e]]) {
        K.face([P(f, y0 + 0.012, out), P(g, y0 + 0.012, out), P(g, y1 - 0.012, out), P(f, y1 - 0.012, out)], polar((f + g) / 2, 1), c, { rims: [1, g === e ? 1 : 0, 1, f === s ? 1 : 0] });
        K.face([P(f, y1 - 0.012, out), P(g, y1 - 0.012, out), P(g, y1 - 0.012, -0.02), P(f, y1 - 0.012, -0.02)], [0, 1, 0], c);
      }
      const [f, g] = [lim(a), lim(b)];
      K.face([P(f, y0), P(g, y0), P(g, y1), P(f, y1)], polar(m, 1), JOINT);
    }
  }
  K.of();
  for (const y of [1.9, 3.2]) {
    const q = R + 0.03 - Math.max(0, y - 1.9) * 0.36;
    K.turn([0, y, 0], 'y', [[q - 0.02, 0], [q + 0.05, 0.02, DARK_IRON], [q + 0.02, 0.18, DARK_IRON], [q - 0.05, 0.2, DARK_IRON]], { sides: 24, stuff: SKIN.IRON });
    for (let k = 0; k < 12; k++) K.turn(polar((k / 12) * TAU, q + 0.03, y + 0.1), polar((k / 12) * TAU, 1), [[0.05, 0], [0.04, 0.03, GILT], [0, 0.05, GILT]], { sides: 6, stuff: SKIN.BRASS });
  }
  roundWall(K, O, 0.6, 3.38, 5.55, { ...brick, seed: 5 });
  K.turn(O, 'y', [[0.62, 3.38], [R - 0.5, 3.36, BASALT[1]], [R - 0.62, 3.4, BASALT[1]]].reverse(), { sides: 20, stuff: SKIN.STONE });
  K.turn(O, 'y', [[0.6, 5.5], [0.72, 5.56, DARK_IRON], [0.7, 5.8, DARK_IRON], [0.66, 5.8, BRIGHT], [0.46, 5.8, DARK_IRON], [0.42, 5.4, 0x1a1210, SKIN.DARK]], { sides: 18, stuff: SKIN.IRON });
  for (let k = 0; k < 8; k++) K.in(polar((k / 8) * TAU, 0.6, 5.8), -(k / 8) * TAU, () => K.hexa([[-0.08, 0, -0.12], [0.08, 0, -0.12], [0.08, 0, 0.12], [-0.08, 0, 0.12], [-0.02, 0.32, -0.04], [0.08, 0.32, -0.04], [0.08, 0.32, 0.04], [-0.02, 0.32, 0.04]], DARK_IRON));
  G.disc([0, 5.66, 0], 'y', 0.45, 0xff8a24, { sides: 12 });
  G.turn(O, 'y', [[0.44, 5.66], [0.44, 5.78, 0xc83a10]], { sides: 12, inside: true });
  // The mouth: an arch of iron, teeth across the top of it, the fire banked up behind.
  // Its side as a wall to draw on, `l` metres round it from the bearing `a`.
  const round = (a) => ({ n: polar(a, 1), at: (l, y, d) => polar(a - l / R, R + 0.05 + d, y) });
  const face = flat(O, R + 0.03, Math.PI / 2, 2);
  const pts = archPts(1, 0.42, way * 2 * R * 0.94, 1.32, 'round', 8);
  const front = go(face.at(1, 0, 0), [0, 0, 0], 0);
  archRing(K, face, pts, { t: 0.15, out: 0.12, back: -0.5, color: DARK_IRON, foot: true, stuff: SKIN.IRON });
  for (let k = 0; k < 5; k++) { const x = -0.34 + k * 0.17; K.turn([x, 1.72 - Math.abs(x) * 0.75, front[2] + 0.02], [0, -1, 0], [[0.05, -0.12], [0.05, 0.05, DARK_IRON], [0, 0.26, BRIGHT]], { sides: 5, stuff: SKIN.IRON }); }
  G.turn(O, 'y', [[0.62, 0.42], [0.62, 0.9, 0xff8a24], [0.62, 1.3, 0xe04a10], [0.6, 1.9, 0x8a2408]], { sides: 10, from: 0.08, to: 0.42 });
  for (let k = 0; k < 22; k++) {
    const [x, z] = [(hash3(k, 1, 1, 46) - 0.5) * 0.9, 0.52 + hash3(k, 2, 1, 46) * (r - 0.98)];
    const q = 0.1 + hash3(k, 3, 1, 46) * 0.07;
    (k % 4 ? G : K).chunk([x, 0.46 + (1.1 - z) * 0.34 + hash3(k, 4, 1, 46) * 0.06, z], [q, q * 0.8, q], k % 4 ? LAVA[k % 4] : 0x2a1a18, { n: 6, seed: k, stuff: k % 4 ? SKIN.BARE : SKIN.DARK });
  }
  flame(G, [-0.12, 0.62, 0.72], 0.9, 0.34, [0xff5a14, 0xff9a24, 0xffd860], { seed: 3 });
  flame(G, [0.2, 0.6, 0.66], 0.72, 0.28, [0xff6a1a, 0xffa030, 0xffe890], { seed: 7 });
  // The hearth's lip, tongs and a hammer hung on the brick, a trough to quench in, cracks with the heat behind them.
  K.box(-0.66, 0.38, r - 0.4, 0.66, 0.5, r - 0.05, DARK_IRON, { stuff: SKIN.IRON });
  const hang = (a, y) => polar(a, R + 0.07, y);
  for (const s of [-1, 1]) {
    const a = Math.PI / 2 - s * 0.82;
    K.turn(hang(a, 1.78), polar(a, 1), [[0.03, -0.04], [0.03, 0.08, DARK_IRON], [0.05, 0.1, DARK_IRON], [0, 0.12, DARK_IRON]], { sides: 6, stuff: SKIN.IRON });
    if (s < 0) for (const e of [-1, 1]) K.line([hang(a + e * 0.02, 1.76), hang(a + e * 0.07, 1.4), hang(a - e * 0.02, 1.12), hang(a - e * 0.05, 1.0), hang(a, 0.92)], 0.022, STEEL, { sides: 5, stuff: SKIN.IRON });
    else { K.rod(hang(a, 1.76), hang(a, 1.1), 0.028, OAK, { sides: 6, stuff: SKIN.WOOD }); K.bar(hang(a - 0.16, 1.08), hang(a + 0.16, 1.08), 0.16, 0.16, BRIGHT, { stuff: SKIN.IRON }); }
    lavaCrack(K, G, round(Math.PI / 2 - s * 1.75), 0, 0.5, 1.3, 60 + s, { w: 0.11 });
  }
  lavaCrack(K, G, round(-Math.PI / 2), 0, 0.5, 1.35, 64, { w: 0.12 });
  for (const s of [-1, 1]) for (let q = 0; q < 4; q++) { const y = 2.2 + q * 0.26; const rr = R - Math.max(0, y - 1.9) * 0.36; K.line([[s * rr * 0.98, y, -0.14], [s * (rr + 0.12), y, -0.12], [s * (rr + 0.12), y, 0.12], [s * rr * 0.98, y, 0.14]], 0.022, DARK_IRON, { sides: 5, stuff: SKIN.IRON }); }
  return pieces(K, G);
}
