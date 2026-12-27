import { hash3, shade } from '../../../engine/voxel.js';
import { SKIN } from '../../joinery.js';
import { go } from '../../cutKit.js';
import { ROPE_C, column as shaft, figure, shield, sword } from '../../furnish.js';
import { flat } from '../../falenstineKit.js';
import { DARK_IRON, GILT, OAK, STEEL, TAU, acanthus, pieces, polar, polearm, rubble, trio } from '../pieceKit.js';

/** What stands on the sand of the Grand Coliseum. */

const MARBLE = [0xeceae4, 0xe1ded6, 0xf4f2ed];
const SAND = [0xe6cc98, 0xdcc08a, 0xecd6a8, 0xd8ba84];
const CRIMSON = 0xb03428;
const AZURE = 0x2f5fb8;
const CREAM = 0xe8d8b0;
const BRONZE = 0xb9813c;
const O = [0, 0, 0];

/** A bronze gladiator, sword to the sky, on a drum of marble and gold with his victories carved round it. */
export function champion({ r }) {
  const [K] = trio(3);
  const n = 12;
  const o = { sides: n * 2, stuff: SKIN.MARBLE, smooth: false };
  // Three broad steps, a carved drum, and a cornice with a run of dentils under it.
  K.turn(O, 'y', [[r, 0], [r, 0.2, MARBLE[1]], [r - 0.04, 0.24, MARBLE[0]], [r - 0.12, 0.24, MARBLE[0]], [r - 0.12, 0.33, GILT, SKIN.BRASS], [r - 0.24, 0.33, GILT, SKIN.BRASS], [r - 0.24, 0.48, MARBLE[1]], [r - 0.28, 0.52, MARBLE[0]], [r - 0.62, 0.52, MARBLE[0]]], o);
  const d = r - 0.42;
  K.turn(O, 'y', [[d, 0.52], [d, 1.38, shade(MARBLE[1], 0.86)], [r - 0.36, 1.38, MARBLE[0]], [r - 0.32, 1.42, MARBLE[0]], [r - 0.32, 1.46, MARBLE[0]], [r - 0.16, 1.48, MARBLE[1]], [r - 0.12, 1.56, GILT, SKIN.BRASS], [r - 0.16, 1.6, MARBLE[0]], [r - 0.34, 1.7, MARBLE[0]], [0, 1.72, MARBLE[1]]], { ...o, sides: n, spin: 0.5 / n });
  for (let k = 0; k < 48; k++) {
    const a = ((k + 0.5) / 48) * TAU;
    K.in(polar(a, r - 0.3, 1.38), -a, () => K.box(-0.03, 0, -0.045, 0.1, 0.085, 0.045, MARBLE[0], { stuff: SKIN.MARBLE, skip: 'n' }));
  }
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    const w = 2 * d * Math.tan(Math.PI / n);
    const f = flat(O, d * Math.cos(Math.PI / n), a, w);
    // A pilaster at each corner of the drum, and a panel on every face: a shield, then crossed swords, turn about.
    K.in(polar(a + TAU / n / 2, d + 0.01, 0.52), -(a + TAU / n / 2), () => K.box(-0.06, 0, -0.055, 0.07, 0.86, 0.055, MARBLE[2], { stuff: SKIN.MARBLE, skip: 'nf' }));
    K.in(f.at(w / 2, 0.95, 0.03), Math.atan2(f.n[0], f.n[2]), () => {
      if (k % 2) for (const s of [-1, 1]) K.in([s * 0.17, -0.27, s * 0.012], { roll: s * 0.58 }, () => sword(K, { len: 0.62, blade: GILT, hilt: GILT, grip: 0x8a6420, wide: 0.07 }));
      else shield(K, { r: 0.28, paint: (q) => (q % 2 ? CRIMSON : 0x94241c), rim: GILT, boss: GILT, boards: 5, sides: 14 });
    });
  }
  // The man himself, two and a half times life, his weight on the back leg.
  K.in([0, 1.7, 0], 0, () => {
    const h = 4.41;
    const u = h / 1.8;
    const S = (p) => [p[0] * u, p[1] * u, p[2] * u];
    const M = SKIN.BRASS;
    figure(K, { h, skin: BRONZE, cloth: BRONZE, stuff: M, hands: [[-0.36, 1.95, 0.07], [0.42, 1.2, 0.24]], hair: BRONZE, cape: CRIMSON, belt: GILT, wide: 1.12 });
    // The cuirass: breast and belly raised in it, a gorget, pauldrons of three plates.
    K.turn(O, 'y', [[0.19 * u, 0.98 * u], [0.205 * u, 1.12 * u, BRONZE], [0.27 * u, 1.34 * u, 0xc48c44], [0.21 * u, 1.45 * u, BRONZE], [0.09 * u, 1.5 * u, GILT]], { sides: 14, stuff: M, squash: 0.68 });
    for (const s of [-1, 1]) {
      K.orb(S([s * 0.09, 1.35, 0.13]), [0.1 * u, 0.07 * u, 0.06 * u], 0xc99650, { rows: 5, sides: 9, stuff: M });
      for (const [y, w] of [[1.22, 0.05], [1.13, 0.048], [1.05, 0.044]]) K.orb(S([s * 0.052, y, 0.125]), [w * u, 0.04 * u, 0.035 * u], 0xc48c44, { rows: 4, sides: 7, stuff: M });
      for (let q = 0; q < 3; q++) K.in(S([s * (0.255 + q * 0.028), 1.46 - q * 0.055, 0]), { roll: -s * (0.7 + q * 0.2) }, () => K.turn(O, 'y', [[0.125 * u - q * 0.02, -0.03 * u], [0.13 * u - q * 0.02, -0.02 * u, GILT], [0.1 * u, 0.045 * u, q % 2 ? BRONZE : GILT], [0, 0.062 * u, BRONZE]], { sides: 11, stuff: M }));
      // Greaves with a ridge down the shin.
      K.turn(S([s * 0.12, 0.08, 0.02]), 'y', [[0.066 * u, 0], [0.078 * u, 0.02 * u, GILT], [0.1 * u, 0.3 * u, GILT], [0.105 * u, 0.42 * u, GILT], [0.09 * u, 0.44 * u, GILT]], { sides: 9, stuff: M });
      K.bar(S([s * 0.12, 0.1, 0.09]), S([s * 0.12, 0.52, 0.12]), 0.035 * u, 0.04 * u, 0xf0c45a, { stuff: M });
    }
    // The kilt: strips of leather shod in bronze, swinging with the step.
    for (let k = 0; k < 16; k++) {
      const a = ((k + 0.5) / 16) * TAU;
      // None behind, where the cape hangs over them.
      if (Math.sin(a) < -0.75) continue;
      const p = (q, y) => S([Math.cos(a) * q, y, Math.sin(a) * q * 0.78]);
      K.bar(p(0.195, 0.98), p(0.27, 0.64 + (k % 2) * 0.02), 0.085 * u, 0.018 * u, k % 2 ? 0x6b4022 : 0x7a4c2a, { up: [Math.cos(a), 0, Math.sin(a)], stuff: SKIN.LEATHER });
      K.bar(p(0.262, 0.69), p(0.275, 0.62), 0.09 * u, 0.026 * u, GILT, { up: [Math.cos(a), 0, Math.sin(a)], stuff: M });
    }
    // The helm: a bowl with a brim, cheek plates, a slit for the eyes, horsehair from brow to nape.
    K.turn(S([0, 1.52, 0.005]), 'y', [[0.1 * u, 0], [0.118 * u, 0.02 * u, BRONZE], [0.124 * u, 0.16 * u, BRONZE], [0.15 * u, 0.175 * u, GILT], [0.15 * u, 0.192 * u, GILT], [0.12 * u, 0.2 * u, BRONZE], [0.105 * u, 0.26 * u, BRONZE], [0.06 * u, 0.32 * u, BRONZE], [0, 0.335 * u, BRONZE]], { sides: 12, stuff: M });
    K.box(...S([-0.078, 1.6, 0.108]), ...S([0.078, 1.632, 0.132]), 0x1c120a, { stuff: SKIN.DARK });
    K.box(...S([-0.014, 1.5, 0.108]), ...S([0.014, 1.61, 0.13]), 0x1c120a, { stuff: SKIN.DARK });
    const crest = (t, q) => { const a = -0.5 + t * 3.1; return S([0, 1.7 + Math.sin(a) * q, 0.01 + Math.cos(a) * q]); };
    for (let k = 0; k < 13; k++) K.bar(crest(k / 12, 0.115), crest(k / 12, 0.235 + (k % 2) * 0.012), 0.05 * u, 0.055 * u, k % 2 ? CRIMSON : 0x94241c, { to: [0.7, 1.15], stuff: SKIN.STRAW, up: crest((k + 1) / 12, 1).map((v, i) => v - crest(k / 12, 1)[i]) });
    K.line(Array.from({ length: 9 }, (_, k) => crest(k / 8, 0.13)), 0.018 * u, GILT, { sides: 5, stuff: M });
    // The sword over him, the shield turned to whoever is coming.
    K.in(S([-0.36, 1.86, 0.07]), { roll: -0.03, size: 1 }, () => sword(K, { len: 1.0 * u, blade: STEEL, hilt: GILT, grip: 0x5a341b, wide: 0.085 * u }));
    K.in(S([0.47, 1.22, 0.29]), 0.4, () => shield(K, { r: 0.3 * u, paint: (q) => (q % 2 ? CRIMSON : 0x9c281e), rim: GILT, boss: GILT, boards: 8, sides: 22 }));
    K.in(S([0.47, 1.22, 0.29]), 0.4, () => {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        K.next();
        K.of(M).face([[Math.cos(a - 0.16) * 0.26, Math.sin(a - 0.16) * 0.26, 0.05], [Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.05], [Math.cos(a + 0.16) * 0.26, Math.sin(a + 0.16) * 0.26, 0.05]], [0, 0, 1], GILT, { rims: [1, 1, 0] });
      }
      K.of();
    });
  });
  return pieces(K);
}

/** Cloth wound round a shaft of radius r at height y, one end of it hanging in front. */
function swag(K, r, y, color) {
  K.turn([0, y, 0], 'y', [[r, -0.34], [r + 0.07, -0.28, shade(color, 0.86)], [r + 0.1, -0.12, color], [r + 0.06, -0.06, shade(color, 0.8)], [r + 0.11, 0.06, color], [r + 0.06, 0.14, shade(color, 0.82)], [r + 0.09, 0.26, color], [r, 0.34, color]], { sides: 18, stuff: SKIN.CLOTH });
  K.cloth(4, 6, (i, j) => { const a = Math.PI / 2 + (i / 4 - 0.5) * 0.62; const q = r + 0.1 - j * 0.004 + (i % 2) * 0.035; return [Math.cos(a) * q, y - 0.1 - j * 0.2, Math.sin(a) * q]; }, (i, j) => (j === 5 ? GILT : shade(color, i % 2 ? 0.9 : 1.06)), { out: [0, 0, 1], thin: 0.02 });
}

/** A fluted column under a leafy capital, its wreath and its colours still on it from the last games. */
export function column({ r }) {
  const [K] = trio(5);
  const q = r / 1.35;
  shaft(K, { r: q, h: 6.2, stone: SAND[0], flutes: 16, drums: 5, cap: false, stuff: SKIN.STONE });
  K.turn(O, 'y', [[q * 1.05, 0.38], [q * 1.12, 0.4, GILT, SKIN.BRASS], [q * 1.12, 0.48, GILT, SKIN.BRASS], [q * 1.02, 0.5, GILT, SKIN.BRASS]], { sides: 24 });
  swag(K, q * 0.93, 4.0, CRIMSON);
  // A wreath of gilded laurel over the cloth.
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * TAU;
    for (const s of [-1, 1]) {
      K.next();
      K.of(SKIN.BRASS).face([polar(a, q * 0.99, 4.5), polar(a + 0.15, q * 1.07, 4.5 + s * 0.04), polar(a + 0.23, q * 1.12, 4.5 + s * 0.2), polar(a + 0.06, q * 1.07, 4.5 + s * 0.13)], [Math.cos(a), 0.2, Math.sin(a)], k % 2 ? GILT : 0xf0c45a, { rims: [1, 1, 1, 1] });
    }
  }
  K.of();
  // The capital: two rows of leaves turning out at the tip, a scroll at each corner, a slab with its sides drawn in.
  K.turn(O, 'y', [[q * 0.88, 5.3], [q * 0.98, 5.34, GILT, SKIN.BRASS], [q * 0.98, 5.44, GILT, SKIN.BRASS], [q * 0.8, 5.46, GILT, SKIN.BRASS], [q * 0.82, 6.0, SAND[1]], [r * 0.98, 6.3, SAND[0]]], { sides: 24, stuff: SKIN.STONE });
  acanthus(K, 8, q * 0.84, 5.46, 0.44, SAND[2], { curl: 0.13, lean: 0.06 });
  acanthus(K, 8, q * 0.84, 5.58, 0.66, SAND[0], { spin: 0.5, curl: 0.17, lean: 0.1 });
  for (let k = 0; k < 4; k++) {
    const a = ((k + 0.5) / 4) * TAU;
    const p = polar(a, r * 1.12, 6.12);
    K.turn(go(p, [-Math.sin(a), 0, Math.cos(a)], -0.11), [-Math.sin(a), 0, Math.cos(a)], [[0, -0.03], [0.05, 0, GILT, SKIN.BRASS], [0.17, 0, MARBLE[0]], [0.17, 0.22, MARBLE[1]], [0.05, 0.23, MARBLE[0]], [0, 0.26, GILT, SKIN.BRASS]], { sides: 10, stuff: SKIN.STONE });
  }
  const side = (y0, y1, w, color, stuff = SKIN.STONE) => {
    // A square with its four sides curving in.
    const pts = [];
    for (let k = 0; k < 4; k++) for (let j = 0; j < 5; j++) {
      const t = j / 5;
      const a = (k + 0.5) * (TAU / 4);
      const [p, e] = [polar(a, w * Math.SQRT2), polar(a + TAU / 4, w * Math.SQRT2)];
      const m = go(go(O, p, 1 - t), e, t);
      pts.push(go(m, m, -(Math.sin(t * Math.PI) * 0.12) / w));
    }
    K.next();
    pts.forEach((p, k) => { const j = pts[(k + 1) % pts.length]; K.of(stuff).face([[p[0], y0, p[2]], [j[0], y0, j[2]], [j[0], y1, j[2]], [p[0], y1, p[2]]], p, color, { rims: [1, k % 5 === 4 ? 1 : 0, 1, k % 5 === 0 ? 1 : 0] }); });
    for (const [y, s] of [[y1, 1], [y0, -1]]) pts.forEach((p, k) => { const j = pts[(k + 1) % pts.length]; K.face([[p[0], y, p[2]], [j[0], y, j[2]], [0, y, 0]], [0, s, 0], color, { rims: [1, 0, 0] }); });
    K.of();
  };
  side(6.3, 6.42, r * 0.93, GILT, SKIN.BRASS);
  side(6.42, 6.7, r, SAND[2]);
  K.turn([0, 6.7, 0], 'y', [[0.34, 0], [0.36, 0.02, GILT, SKIN.BRASS], [0.52, 0.02, GILT, SKIN.BRASS], [0.54, 0, GILT, SKIN.BRASS]], { sides: 20, smooth: false });
  K.disc([0, 6.705, 0], 'y', 0.15, CRIMSON, { sides: 10, stuff: SKIN.CLAY });
  return pieces(K);
}

/** A column that came down: its foot still stands, broken on the slant, and pieces of the rest lie against it. */
export function stump({ r }) {
  const [K] = trio(7);
  const q = (r - 0.05) / 1.35;
  const y0 = q * 0.55;
  shaft(K, { r: q, h: y0 + 1, stone: SAND[0], flutes: 16, drums: 1, cap: false, stuff: SKIN.STONE });
  // The slant of the break, with splinters of it left standing: heights are kept by the half flute, so no two faces part.
  const n = 16;
  const at = (k) => ((k % (n * 2)) / (n * 2)) * TAU;
  const luck = (k, s) => hash3(k % (n * 2), s, 0, 6) - 0.5;
  const top = (k) => 2.5 + Math.cos(at(k)) * 0.72 - Math.sin(at(k)) * 0.4 + luck(k >> 1, 0) * 0.42;
  const core = (k) => 2.32 + Math.cos(at(k)) * 0.34 - Math.sin(at(k)) * 0.2 + luck(k, 1) * 0.3;
  const p = (k, rr, y) => [Math.cos(at(k)) * q * rr, y, Math.sin(at(k)) * q * rr];
  for (let j = 0; j < n * 2; j++) {
    const [rs, re] = j % 2 ? [0.79, 0.88] : [0.88, 0.79];
    const o = [Math.cos(at(j + 0.5)), 0, Math.sin(at(j + 0.5))];
    const lit = (v) => (v > 0.8 ? 1.04 : 0.8);
    if (j % 2 === 0) K.next();
    K.of(SKIN.STONE).face([p(j, rs, y0 + 1), p(j + 1, re, y0 + 1), p(j + 1, re, top(j + 1)), p(j, rs, top(j))], o, SAND[0], { rims: [0, 0, 1, 0], tones: [lit(rs), lit(re), lit(re), lit(rs)] });
    K.face([p(j, rs, top(j)), p(j + 1, re, top(j + 1)), p(j + 1, 0.5, core(j + 1)), p(j, 0.5, core(j))], [0, 1, 0], shade(SAND[2], 0.94 + luck(j, 3) * 0.14), { rims: [1, 0, 0, 0] });
    K.face([p(j, 0.5, core(j)), p(j + 1, 0.5, core(j + 1)), [0, 2.36, 0]], [0, 1, 0], shade(SAND[2], 1 + luck(j, 4) * 0.1));
  }
  K.of();
  // A drum of the shaft leaning on it, a corner of the capital, and what broke off.
  K.in([-0.5, 0.36, 0.6], { yaw: 0.7, pitch: 1.35 }, () => {
    K.turn(O, 'y', Array.from({ length: 2 }, (_, k) => [0.36, k * 0.62 - 0.31, SAND[1]]), { sides: 16, smooth: false, stuff: SKIN.STONE });
    for (const s of [-1, 1]) K.disc([0, s * 0.31, 0], [0, s, 0], 0.36, SAND[2], { sides: 16, stuff: SKIN.STONE });
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; K.box(Math.cos(a) * 0.355 - 0.02, -0.29, Math.sin(a) * 0.355 - 0.02, Math.cos(a) * 0.355 + 0.02, 0.29, Math.sin(a) * 0.355 + 0.02, SAND[3], { stuff: SKIN.STONE }); }
  });
  K.in([0.55, 0.3, -0.62], { yaw: 0.4, pitch: 0.4, roll: 0.5 }, () => {
    K.box(-0.3, -0.18, -0.3, 0.3, 0.02, 0.3, MARBLE[1], { stuff: SKIN.STONE });
    K.box(-0.33, 0.02, -0.33, 0.33, 0.12, 0.33, GILT, { stuff: SKIN.BRASS });
    acanthus(K, 5, 0.2, -0.42, 0.26, SAND[2], { curl: 0.09, lean: 0.05 });
  });
  rubble(K, r - 0.04, 15, [...SAND, MARBLE[0]], { size: 0.14, seed: 7 });
  return pieces(K);
}

/** A sandbag lying along x, tied at one end. */
function sandbag(K, x, y, z, yaw, tone) {
  K.in([x, y, z], { yaw, roll: Math.PI / 2 }, () => {
    K.turn(O, 'y', [[0.06, -0.4], [0.15, -0.37, shade(tone, 0.88)], [0.2, -0.24, tone], [0.205, 0.1, shade(tone, 1.04)], [0.17, 0.3, tone], [0.06, 0.36, shade(tone, 0.84)]], { sides: 9, stuff: SKIN.CLOTH, squash: 0.78 });
    K.turn(O, 'y', [[0.05, 0.35], [0.066, 0.36, ROPE_C, SKIN.ROPE], [0.05, 0.39, ROPE_C, SKIN.ROPE], [0.1, 0.44, shade(tone, 0.95)], [0, 0.42, shade(tone, 0.7)]], { sides: 7, stuff: SKIN.CLOTH });
  });
}

/** Sharpened stakes crossed over a trunk and lashed, sandbags at their foot, a shield left hanging on either side. */
export function barricade({ hw, hd }) {
  const [K] = trio(9);
  const bark = (k) => [0x6b4a2c, 0x7a5633, 0x5f4126][k % 3];
  K.rod([-hw, 0.76, 0], [hw, 0.8, 0], [0.15, 0.135], 0x6b4a2c, { sides: 9, stuff: SKIN.BARK, ends: '' });
  for (const s of [-1, 1]) K.disc([s * hw, 0.76 + (s + 1) * 0.02, 0], [s, 0, 0], s < 0 ? 0.15 : 0.135, 0xd8b888, { sides: 9, stuff: SKIN.END });
  const n = Math.round(hw * 4.6);
  for (let q = 0; q < n; q++) {
    const x = -hw + 0.2 + (q / (n - 1)) * (hw * 2 - 0.4);
    const s = q % 2 ? 1 : -1;
    const tall = 1.32 + hash3(q, 1, 0, 3) * 0.26;
    const tilt = (hash3(q, 2, 0, 3) - 0.5) * 0.16;
    const [a, b] = [[x, 0.02, -s * (hd - 0.05)], [x + tilt, tall, s * (hd - 0.12)]];
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    K.rod(a, b, [0.088, 0.078], bark(q), { sides: 7, stuff: SKIN.BARK, ends: '' });
    // Sharpened with a knife: pale wood down to a point.
    K.turn(b, d, [[0.08, -0.03], [0.074, 0, 0xc8a26c], [0, 0.24, 0xf0dcb4]], { sides: 6, stuff: SKIN.WOOD, smooth: false });
    if (q % 2) for (const e of [-1, 1]) K.line(Array.from({ length: 9 }, (_, k) => { const t = (k / 8) * TAU; return [x + e * (Math.cos(t) * 0.06 + Math.sin(t * 2) * 0.02), 0.78 + Math.cos(t) * 0.18, Math.sin(t) * 0.18]; }), 0.022, ROPE_C, { sides: 4, stuff: SKIN.ROPE, ends: '' });
  }
  for (const s of [-1, 1]) for (let q = 0; q < 5; q++) sandbag(K, -hw + 0.44 + q * ((hw * 2 - 0.88) / 4) + s * 0.05, 0.15, s * (hd - 0.2), (hash3(q, s, 0, 31) - 0.5) * 0.3, [0xc8ac78, 0xbb9d69, 0xd0b582][(q + (s > 0 ? 1 : 0)) % 3]);
  for (const s of [-1, 1]) sandbag(K, -hw * 0.3 * s, 0.4, s * (hd - 0.26), 0.12, 0xc2a572);
  for (const [x, z, c] of [[-hw * 0.5, 1, CRIMSON], [hw * 0.5, -1, AZURE]]) K.in([x, 0.86, z * (hd - 0.02)], { yaw: z > 0 ? 0 : Math.PI, pitch: -0.22 }, () => shield(K, { r: 0.37, paint: (k) => (k > 2 ? CREAM : c), rim: STEEL, boss: STEEL }));
  return pieces(K);
}

/** Spears, swords, an axe and shields left out for whoever needs them. */
export function rack({ hw, hd }) {
  const [K] = trio(11);
  for (const x of [-hw + 0.08, hw - 0.08]) {
    for (const s of [-1, 1]) K.bar([x, 0, s * (hd - 0.06)], [x, 1.42, s * 0.03], 0.12, 0.13, OAK, { stuff: SKIN.WOOD, up: [0, 0, 1] });
    K.box(x - 0.05, 0.3, -hd + 0.08, x + 0.05, 0.4, hd - 0.08, shade(OAK, 0.9), { stuff: SKIN.WOOD });
    K.turn([x, 1.4, 0], 'y', [[0.09, 0], [0.1, 0.03, GILT], [0.06, 0.06, GILT], [0.11, 0.13, GILT], [0.09, 0.2, GILT], [0, 0.25, 0xf0c45a]], { sides: 9, stuff: SKIN.BRASS });
    for (const y of [0.47, 1.35]) K.box(x - 0.075, y - 0.035, -0.11, x + 0.075, y + 0.035, 0.11, DARK_IRON, { stuff: SKIN.IRON });
  }
  K.box(-hw + 0.02, 1.28, -0.08, hw - 0.02, 1.42, 0.08, shade(OAK, 1.1), { stuff: SKIN.WOOD });
  K.box(-hw + 0.1, 0.28, 0.02, hw - 0.1, 0.38, 0.28, shade(OAK, 0.92), { stuff: SKIN.WOOD });
  const n = 8;
  const at = (q) => -hw + 0.34 + (q / (n - 1)) * (hw * 2 - 0.68);
  for (let q = 0; q < n; q++) {
    const x = at(q);
    // Pegs either side of what leans here.
    for (const s of [-1, 1]) K.rod([x + s * 0.09, 1.35, 0.06], [x + s * 0.09, 1.38, 0.24], 0.016, shade(OAK, 0.8), { sides: 5, stuff: SKIN.WOOD });
    if (q === 2 || q === 5) continue;
    if (q % 2) K.in([x, 1.62, 0.13], { pitch: Math.PI - 0.06 }, () => sword(K, { len: 1.22, wide: 0.1, gem: q === 1 ? CRIMSON : AZURE }));
    else polearm(K, [x, 0.36, 0.24], [x + 0.03, q === 4 ? 1.98 : 1.96, 0.08], { kind: q === 4 ? 'axe' : 'leaf', tie: q === 4 ? null : CRIMSON });
  }
  for (const [q, c] of [[2, CRIMSON], [5, AZURE]]) K.in([at(q), 0.79, 0.27], { pitch: -0.18 }, () => shield(K, { r: 0.4, paint: (k) => (k % 2 ? CREAM : c), rim: DARK_IRON, boss: GILT, boards: 6 }));
  return pieces(K);
}
