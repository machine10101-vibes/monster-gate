import { hash3, mix, shade } from '../../../engine/voxel.js';
import { SKIN } from '../../joinery.js';
import { ROPE_C, shield, sword } from '../../furnish.js';
import { horn } from '../../castleParts.js';
import { DARK_IRON, GILT, OAK, STEEL, TAU, icicle, pieces, polar, rubble, trio } from '../pieceKit.js';

/** What stands on the ice of Frostfang Rink. */

const SNOWS = [0xf6faff, 0xeaf2fc, 0xdfeaf8, 0xfdfeff];
const DEEP = 0x4f9ed0;
const PALE = 0xdaf3ff;
const RIME = 0xf2fbff;
const O = [0, 0, 0];

/** A drift heaped round the foot of things, soft at its edge, steep enough that it still reads from the stands. */
const drift = (K, r, h, seed) => K.of(SKIN.SNOW).mound(0, 0, r * 1.02, h, SNOWS, { seed, rings: 4, sides: 16, rough: 0.05, shape: (t) => 1 - t ** 2.6 });

/** Ice as it grows: seven blades leaning out from two tall ones, young ones at their feet, snow in every crook. */
export function spire({ r }, seed = 1) {
  const [K, G] = trio(seed + 31);
  drift(K, r, 0.5, seed);
  const n = 7;
  for (let q = 0; q < n; q++) {
    const a = (q / n) * TAU + seed * 1.3;
    const d = r * (0.42 + hash3(q, 2, seed, 1) * 0.16);
    const h = 1.6 + hash3(q, 1, seed, 1) * 1.7;
    const w = r * (0.21 + hash3(q, 3, seed, 1) * 0.1);
    icicle(K, polar(a, d), [Math.cos(a) * 0.14, 1, Math.sin(a) * 0.14], h, w, { deep: DEEP, pale: PALE, turn: q });
    for (const s of [-1, 1]) icicle(K, polar(a + s * 0.36, d + w * 0.8), [Math.cos(a + s) * 0.55, 1, Math.sin(a + s) * 0.55], h * (0.26 + hash3(q, s, seed, 2) * 0.14), w * 0.42, { deep: DEEP, pale: RIME, turn: q * 2 + s, sides: 5 });
  }
  icicle(K, O, [0.012, 1, -0.02], 5.1, r * 0.47, { deep: DEEP, pale: PALE, turn: seed });
  icicle(K, [r * 0.3, 0, -r * 0.22], [0.05, 1, -0.04], 3.75, r * 0.34, { deep: DEEP, pale: PALE, turn: seed + 1 });
  // A pale light a long way in, seen through the thin places.
  for (let q = 0; q < 4; q++) { const a = q * 1.7 + seed; G.crystal(polar(a, r * 0.46, 0.7 + q * 0.35), [Math.cos(a) * 0.1, 1, Math.sin(a) * 0.1], 0.6, 0.045, 0xbff0ff, { sides: 4, bands: 1, seed: q }); }
  for (let q = 0; q < 6; q++) { const a = (q / 6) * TAU + seed; K.of(SKIN.SNOW).mound(...[Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62], r * 0.26, 0.26 + hash3(q, 4, seed, 1) * 0.2, SNOWS, { seed: seed + q, rings: 2, sides: 8, y: 0.28 }); }
  K.of();
  rubble(K, r - 0.02, 7, [0xbfe4f8, 0xa8d6f2, RIME], { size: 0.13, seed: seed + 3, stuff: SKIN.ICE });
  return pieces(K, G);
}

/** The tusks the place is named for, frozen where the beast went down, with something still cold burning between them. */
export function fang({ r }) {
  const [K, G] = trio(33);
  drift(K, r, 0.56, 5);
  // Slabs of lake ice thrown up as it fell: thick plates on edge, sawn blue at the break, snow along the top.
  for (let q = 0; q < 9; q++) {
    const a = (q / 9) * TAU + 0.2;
    K.in(polar(a, r - 0.36, 0.05), { yaw: Math.PI / 2 - a, pitch: 0.5 }, () => {
      const [w, h, t] = [0.28 + hash3(q, 1, 0, 34) * 0.1, 0.72 + hash3(q, 2, 0, 34) * 0.4, 0.08];
      const L = [[-w, -0.2], [w, -0.2], [w * 1.05, h * 0.6], [w * 0.5, h], [-w * 0.3, h * 0.86], [-w * 1.05, h * 0.5]];
      K.next();
      K.of(SKIN.ICE);
      for (const s of [-1, 1]) K.face(L.map(([x, y]) => [x, y, s * t]), [0, 0, s], s > 0 ? 0xa6d8f4 : 0x6fb4de, { tones: [0.8, 0.8, 1, 1.12, 1.1, 1], rims: [0, 1, 1, 1, 1, 1] });
      L.forEach((p, k) => { const j = L[(k + 1) % 6]; if (k) K.face([[p[0], p[1], -t], [j[0], j[1], -t], [j[0], j[1], t], [p[0], p[1], t]], [p[0] + j[0], p[1] + j[1] - h * 0.6, 0], 0xe8f8ff, { rims: [1, 0, 1, 0] }); });
      K.of(SKIN.SNOW).mound(0.05, 0, [w * 0.7, 0.13], 0.1, SNOWS, { seed: q, rings: 1, sides: 7, y: h * 0.9, hem: 0.1 });
    });
  }
  for (let q = 0; q < 4; q++) {
    const a = (q / 4) * TAU + 0.6;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const tall = q % 2 ? 4.5 : 6;
    horn(K, G, [[c * r * 0.6, 0.1, s * r * 0.6], [c * r * 1.46, tall * 0.62, s * r * 1.46], [c * r * 0.22, tall, s * r * 0.22]], 0.4, [0xa08758, 0xf8f0da], { n: 20, sides: 10, rings: 7 });
    // The jaw it is set in, a socket of old bone, and the black iron whoever claimed it banded it with.
    K.turn([c * r * 0.6, 0.12, s * r * 0.6], [c * 0.34, 1, s * 0.34], [[0.62, 0], [0.6, 0.3, 0xb8a888], [0.5, 0.52, 0xcabb9c], [0.44, 0.6, 0xddd0b4], [0.37, 0.52, 0x8c7a5c]], { sides: 11, stuff: SKIN.BONE });
    for (let k = 0; k < 5; k++) { const b = a + 0.9 + k * 1.1; K.chunk([c * r * 0.6 + Math.cos(b) * 0.5, 0.42, s * r * 0.6 + Math.sin(b) * 0.5], [0.15, 0.17, 0.15], [0xc6b898, 0xb4a484][k % 2], { n: 7, seed: q * 5 + k, stuff: SKIN.BONE }); }
    const at = (t) => [0, 1, 2].map((i) => (1 - t) ** 2 * [c * r * 0.6, 0.1, s * r * 0.6][i] + 2 * t * (1 - t) * [c * r * 1.46, tall * 0.62, s * r * 1.46][i] + t * t * [c * r * 0.22, tall, s * r * 0.22][i]);
    for (const [t, w] of [[tall > 5 ? 0.18 : 0.23, 0.4], [tall > 5 ? 0.42 : 0.5, 0.29]]) {
      const [p, e] = [at(t), at(t + 0.02)];
      const d = [e[0] - p[0], e[1] - p[1], e[2] - p[2]];
      K.turn(p, d, [[w - 0.06, 0], [w + 0.02, 0.01, DARK_IRON], [w, 0.17, DARK_IRON], [w - 0.07, 0.18, DARK_IRON]], { sides: 12, stuff: SKIN.IRON });
      K.turn(p, d, [[w, 0.06], [w + 0.045, 0.07, GILT], [w + 0.045, 0.11, GILT], [w, 0.12, GILT]], { sides: 12, stuff: SKIN.BRASS });
    }
  }
  // The heart: one tall crystal lit from inside, splinters round it, a ring of cold light under the snow.
  icicle(G, [0, 0.3, 0], [0, 1, 0], 3.3, 0.27, { deep: 0x7fe0ff, pale: 0xe4fbff, turn: 0.3 });
  for (let q = 0; q < 6; q++) { const a = q * (TAU / 6) + 0.3; icicle(K, polar(a, 0.33), [Math.cos(a) * 0.1, 1, Math.sin(a) * 0.1], 1.9 + (q % 3) * 0.55, 0.16, { deep: DEEP, pale: PALE, turn: q, sides: 5 }); }
  for (let q = 0; q < 7; q++) { const a = q * 0.9; icicle(K, polar(a, 0.62), [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5], 0.9 + (q % 3) * 0.32, 0.12, { deep: DEEP, pale: RIME, turn: q, sides: 5 }); }
  rubble(K, r - 0.02, 8, [0xbfe4f8, 0xa8d6f2, RIME], { size: 0.14, seed: 36, stuff: SKIN.ICE });
  return pieces(K, G);
}

/** A wall of packed snow, cut in blocks and rounded by the wind, with stakes and a claw-marked shield driven into it. */
export function snowwall({ hw, hd }) {
  const [K] = trio(35);
  const [bw, bh] = [0.62, 0.35];
  const most = (x) => 1.02 + (Math.floor((x + hw) / 1.24) % 2 ? 0.24 : 0) + Math.sin(x * 2.1) * 0.05;
  const half = (x, y) => {
    const e = Math.max(0, Math.abs(x) - hw + 0.42) / 0.42;
    return hd * (1 - (y / 1.3) ** 3 * 0.34) * Math.sqrt(Math.max(0.04, 1 - e * e * 0.96));
  };
  // Each course of blocks sits back a little from the one under it; the joints have drifted full.
  for (let q = 0; q < 4; q++) {
    const y0 = q * bh;
    const n = Math.ceil((hw * 2) / bw) + 1;
    for (let k = 0; k < n; k++) {
      const x0 = Math.max(-hw, -hw + (k - (q % 2) * 0.5) * bw) + 0.012;
      const x1 = Math.min(hw, -hw + (k + 1 - (q % 2) * 0.5) * bw) - 0.012;
      if (x1 - x0 < 0.12) continue;
      const y1 = Math.min(y0 + bh, most((x0 + x1) / 2));
      if (y1 - y0 < 0.1) continue;
      const out = (hash3(k, q, 0, 8) - 0.5) * 0.07;
      const P = (x, y, s) => [x, y, s * (half(x, y) + out)];
      const [a, b] = [y0 + 0.012, y1 - 0.012];
      const g = 0.035;
      K.next();
      K.of(SKIN.SNOW);
      K.hexa([P(x0, a, -1), P(x1, a, -1), P(x1, a, 1), P(x0, a, 1), P(x0 + g, b, -0.96), P(x1 - g, b, -0.96), P(x1 - g, b, 0.96), P(x0 + g, b, 0.96)], shade(SNOWS[Math.floor(hash3(k, q, 1, 8) * 4)], 0.9 + q * 0.035), { skip: 'n' });
      // What the joints are full of.
      K.hexa([P(x0 - 0.02, y0, -0.94), P(x1 + 0.02, y0, -0.94), P(x1 + 0.02, y0, 0.94), P(x0 - 0.02, y0, 0.94), P(x0 - 0.02, y1 - 0.03, -0.9), P(x1 + 0.02, y1 - 0.03, -0.9), P(x1 + 0.02, y1 - 0.03, 0.9), P(x0 - 0.02, y1 - 0.03, 0.9)], 0xa9cbe6, { skip: 'n' });
    }
  }
  // New snow along the top, slumped over the edges, and blown up against the foot of it.
  const m = Math.round(hw * 2.4);
  K.of(SKIN.SNOW);
  for (let k = 0; k < m; k++) { const x = -hw + 0.36 + (k / (m - 1)) * (hw * 2 - 0.72); K.mound(x, 0, [0.46, half(x, 1) * 1.08], 0.17 + hash3(k, 3, 0, 8) * 0.08, SNOWS, { seed: k, rings: 2, sides: 9, y: most(x) - 0.05, hem: 0.1 }); }
  for (let k = 0; k < m; k++) for (const s of [-1, 1]) K.mound(-hw + 0.3 + (k / (m - 1)) * (hw * 2 - 0.6), s * (hd - 0.12), [0.42, 0.22], 0.16 + hash3(k, s, 0, 9) * 0.1, SNOWS, { seed: k * 2 + s, rings: 1, sides: 7 });
  K.of();
  for (let q = 0; q < 4; q++) {
    const x = -hw + 0.6 + q * ((hw * 2 - 1.2) / 3);
    const s = q % 2 ? 1 : -1;
    const [a, b] = [[x, 0.7, 0], [x + 0.12, 1.74, s * 0.32]];
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    K.rod(a, b, [0.08, 0.068], shade(OAK, 0.85), { sides: 7, stuff: SKIN.BARK, ends: '' });
    K.turn(b, d, [[0.07, -0.02], [0.064, 0, 0xc8a26c], [0, 0.2, 0xf0dcb4]], { sides: 6, stuff: SKIN.WOOD, smooth: false });
    const t = [a[0] + d[0] * 0.62, a[1] + d[1] * 0.62, a[2] + d[2] * 0.62];
    const c = q % 2 ? 0x2a5aa4 : 0xa83a30;
    K.turn(t, d, [[0.07, 0], [0.105, 0.02, c], [0.1, 0.11, c], [0.07, 0.13, c]], { sides: 7, stuff: SKIN.CLOTH });
    K.cloth(2, 4, (i, j) => [t[0] + (i - 1) * 0.06 + j * 0.035, t[1] - j * 0.1, t[2] + s * (0.1 + Math.sin(j * 1.3 + i) * 0.03)], c, { out: [0, 0, s] });
  }
  for (const s of [-1, 1]) K.in([s * hw * 0.42, 0.66, s * (hd + 0.0)], { yaw: s > 0 ? 0 : Math.PI, pitch: -0.24, roll: s * 0.3 }, () => {
    shield(K, { r: 0.37, paint: (k) => (k % 2 ? 0x2f5f9c : 0x27528a), rim: DARK_IRON, boss: STEEL, boards: 6 });
    // Four claws went down it and through the paint.
    for (let k = 0; k < 4; k++) { const x = -0.2 + k * 0.11; K.next(); K.of(SKIN.WOOD, [0, 1, 0]).face([[x + 0.06, 0.2 - (k % 2) * 0.05, 0.034], [x + 0.085, 0.18 - (k % 2) * 0.05, 0.034], [x - 0.03, -0.24 + (k % 3) * 0.04, 0.034]], [0, 0, 1], 0xe6d2a8); }
    K.of();
  });
  return pieces(K);
}

/** Blocks sawn out of the lake for the ice house, each with whatever the lake had in it. */
export function iceblocks({ hw, hd }) {
  const [K, G] = trio(37);
  const block = (x0, y0, z0, x1, y1, z1, seed) => {
    const g = 0.035;
    const q = (d, y) => [[x0 + d, y, z0 + d], [x1 - d, y, z0 + d], [x1 - d, y, z1 - d], [x0 + d, y, z1 - d]];
    const [a, b, c, e] = [q(0, y0), q(0, y0 + (y1 - y0) * 0.5), q(0, y1 - g), q(g, y1)];
    K.next();
    K.of(SKIN.ICE);
    const out = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4;
      // Light goes in at the top and is lost lower down.
      K.face([a[k], a[j], b[j], b[k]], out[k], mix(DEEP, 0x9ed4f2, 0.42), { tones: [0.82, 0.82, 1, 1], rims: [0, 1, 0, 1] });
      K.face([b[k], b[j], c[j], c[k]], out[k], mix(DEEP, 0xb8e2f8, 0.62), { tones: [0.92, 0.92, 1.1, 1.1], rims: [0, 1, 1, 1] });
      K.face([c[k], c[j], e[j], e[k]], [out[k][0], 1, out[k][2]], RIME, { rims: [1, 1, 1, 1] });
    }
    K.face(e, [0, 1, 0], 0xdaf1fd, { rims: [1, 1, 1, 1] });
    // Saw marks across the cut faces, a crack or two, snow on top.
    for (let k = 0; k < 5; k++) {
      const y = y0 + (y1 - y0) * (0.18 + k * 0.16);
      for (const [x, s] of [[x0 - 0.002, -1], [x1 + 0.002, 1]]) K.box(Math.min(x, x + s * 0.004), y, z0 + 0.06, Math.max(x, x + s * 0.004), y + 0.012, z1 - 0.06, 0xd8f0fc, { stuff: SKIN.ICE });
    }
    K.of(SKIN.SNOW);
    for (let k = 0; k < 3; k++) K.mound(x0 + (x1 - x0) * (0.25 + hash3(k, seed, 1, 9) * 0.5), z0 + (z1 - z0) * (0.2 + k * 0.3), [0.26, 0.2], 0.07, SNOWS, { seed: seed + k, rings: 1, sides: 8, y: y1, hem: 0 });
    K.of();
  };
  /** Something inside, seen through the face at x: drawn on it in the tones the ice leaves. */
  const inside = (at, yaw, fn) => K.in([at[0] + Math.sin(yaw) * 0.004, at[1], at[2] + Math.cos(yaw) * 0.004], yaw, fn);
  const blade = () => K.in([-0.4, -0.22, -0.008], { roll: -0.98 }, () => sword(K, { len: 0.96, wide: 0.1, blade: 0x5f86a2, hilt: 0xa88430, grip: 0x4a3424 }));
  const [E, W, S] = [Math.PI / 2, -Math.PI / 2, 0];
  const fish = () => {
    const f = (pts, c) => { K.next(); K.of(SKIN.ICE).face(pts.map(([u, v]) => [u, v, 0.002]), [0, 0, 1], c); };
    f([[-0.28, 0], [-0.14, 0.1], [0.08, 0.12], [0.25, 0.05], [0.31, -0.01], [0.02, 0]], 0x3f7396);
    f([[-0.28, 0], [0.02, 0], [0.31, -0.01], [0.24, -0.07], [0.06, -0.1], [-0.14, -0.08]], 0x86b4cc);
    f([[-0.26, 0], [-0.44, 0.15], [-0.38, 0], [-0.44, -0.14]], 0x356a92);
    f([[-0.06, 0.11], [0.04, 0.19], [0.1, 0.12]], 0x356a92);
    K.box(0.18, 0.01, 0.002, 0.215, 0.045, 0.005, 0x10243a, { stuff: SKIN.DARK });
    f([[0.12, 0.09], [0.135, 0.09], [0.12, -0.07], [0.1, -0.07]], 0x2c5a7c);
  };
  block(-hw, 0, -hd, hw, 0.8, -0.05, 1);
  block(-hw, 0, 0.03, hw - 0.12, 0.88, hd, 2);
  block(-hw + 0.24, 0.8, -hd + 0.3, hw - 0.08, 1.44, 0.24, 3);
  inside([hw, 0.42, -hd * 0.5], E, fish);
  inside([-hw, 0.42, -hd * 0.5], W, fish);
  inside([0, 0.42, -hd], Math.PI, fish);
  inside([-0.06, 0.44, hd], S, blade);
  inside([-hw, 0.46, hd * 0.52], W, blade);
  inside([hw - 0.12, 0.46, hd * 0.52], E, fish);
  // Bubbles frozen on their way up.
  for (let k = 0; k < 14; k++) { const s = k % 2 ? 1 : -1; const z = -hd + 0.2 + hash3(k, 1, 1, 38) * (hd - 0.45); K.orb([s * hw, 0.2 + hash3(k, 2, 1, 38) * 0.5, z], [0.006, 0.018, 0.018], RIME, { rows: 3, sides: 5, stuff: SKIN.ICE }); }
  // The saw, left in the last of them, its teeth worn bright, and the tongs on top.
  K.in([0.1, 0.62, 0.9], { pitch: 0.3 }, () => {
    const n = 11;
    const [t, y] = [0.006, (k) => (k / n) * 0.94];
    for (const s of [-1, 1]) {
      K.next();
      K.of(SKIN.IRON, 'y').face([[s * t, 0, -0.1], [s * t, 0, 0.07], [s * t, 0.94, 0.1], [s * t, 0.94, -0.1]], [s, 0, 0], STEEL, { rims: [1, 1, 1, 1] });
      for (let k = 0; k < n; k++) K.face([[s * t, y(k), 0.07 + (k / n) * 0.03], [s * t, y(k + 1), 0.07 + ((k + 1) / n) * 0.03], [0, y(k + 0.5), 0.13 + (k / n) * 0.03]], [s, 0, 0.3], 0xe8eef4);
    }
    K.of();
    K.box(-0.03, 0.9, -0.12, 0.03, 1.0, 0.12, OAK, { stuff: SKIN.WOOD });
    K.rod([0, 0.98, 0], [0, 1.12, 0], 0.026, OAK, { sides: 6, stuff: SKIN.WOOD });
    K.rod([0, 1.12, -0.13], [0, 1.12, 0.13], 0.03, shade(OAK, 1.1), { sides: 6, stuff: SKIN.WOOD });
  });
  K.in([-0.05, 1.46, -0.5], 0.5, () => { for (const s of [-1, 1]) K.line([[s * 0.2, 0.02, 0.34], [s * 0.26, 0.05, 0.2], [s * 0.05, 0.03, 0], [-s * 0.12, 0.03, -0.24]], 0.018, DARK_IRON, { sides: 5, stuff: SKIN.IRON }); K.line([[-0.12, 0.05, -0.24], [0, 0.06, -0.32], [0.12, 0.05, -0.24]], 0.014, ROPE_C, { sides: 4, stuff: SKIN.ROPE }); });
  return pieces(K, G);
}
