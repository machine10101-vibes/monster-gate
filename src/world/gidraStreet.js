import { BRASS_C, ROPE_C, SKIN, TAU, UP, Wall, built, fourWalls, go, hash3, laid, loft, mix, ngon, paperLantern, pole, rect, shade, trio, unit } from './gidraKit.js';
import { crystal } from './elvenKit.js';
import { awning, pool } from './falenstineKit.js';
import { banner, barrel, brazier, bucket, crate, heap, lantern, pot, ropeCoil, sack, skull, table, wheel } from './furnish.js';

/**
 * What stands in the streets of Gidra's towns and along its roads: market stalls, lamps, signposts, wells, ponds, gates,
 * banners, racks and the trades' gear. Each takes its town's colours from `STYLE`.
 */

/** Each town's colours: cloth and its second, timber, stone, what its lamps burn like, the shape of its lamps and posts. */
export const STYLE = {
  rose: { cloth: 0xc24a68, two: 0xfff0e6, wood: 0x6a2a2c, stone: 0xb4b0a8, glow: 0xff9a7a, lamp: 'paper' },
  port: { cloth: 0x2f6a8a, two: 0xf2ece0, wood: 0x4a3626, stone: 0x9c9a94, glow: 0xffcf7a, lamp: 'iron' },
  sun: { cloth: 0xd8862e, two: 0x8a2f22, wood: 0x7a5630, stone: 0xc8965c, glow: 0xffa040, lamp: 'totem' },
  heart: { cloth: 0xa32626, two: 0xf0c04a, wood: 0x3c2a22, stone: 0x9c9aa0, glow: 0xffb85a, lamp: 'bowl' },
  maple: { cloth: 0xb4622e, two: 0x3e5a3a, wood: 0x4e2e1a, stone: 0x86807a, glow: 0xffc060, lamp: 'iron' },
  jade: { cloth: 0x2c7a5a, two: 0xe6e0c4, wood: 0x6a5228, stone: 0x86a08e, glow: 0x9affc0, lamp: 'paper' },
  opal: { cloth: 0x3aa6b4, two: 0xf4efe6, wood: 0xb89a6a, stone: 0xd8cdb6, glow: 0xffe6a8, lamp: 'marble' },
  cap: { cloth: 0x7a3ab0, two: 0xc8fff4, wood: 0x5a3c28, stone: 0x8a8698, glow: 0x9affe8, lamp: 'cap' },
  forge: { cloth: 0x6a3a2a, two: 0xe2b33c, wood: 0x4a3426, stone: 0x5d5a58, glow: 0xff8a30, lamp: 'bowl' },
  coral: { cloth: 0xe07a5a, two: 0xf4f0e0, wood: 0x8a7658, stone: 0xd8c8a8, glow: 0xffd28a, lamp: 'shell' },
  moor: { cloth: 0x4a6a3a, two: 0x2f4a7a, wood: 0x54402c, stone: 0x7c7874, glow: 0xffb050, lamp: 'iron' },
  prism: { cloth: 0x8a6ad0, two: 0xf0e8fa, wood: 0x6a5a8a, stone: 0xc8c0dc, glow: 0xd8c0ff, lamp: 'prism' },
  bone: { cloth: 0x9c5a30, two: 0xe6dcc2, wood: 0x7a5a38, stone: 0xb8ac94, glow: 0xffa858, lamp: 'rib' },
};

const GOODS = {
  fruit: [0xd8402e, 0xf0a028, 0x8ab83a, 0xe8d048, 0xc86a9a],
  fish: [0x8fb0c0, 0xa8c4cc, 0xe09a7a, 0x7a98b0],
  cloth: [0xc24a68, 0x3a7ab0, 0xe0b040, 0x5a9a5a, 0x8a5ab0],
  pots: [0xa5623a, 0x3a7a8a, 0xd8b078, 0x6a3a2a],
  gems: [0xb8a0f0, 0x8ad0f0, 0xf0a8d8, 0xa0f0c8],
  bread: [0xd8a050, 0xc08a3c, 0xe8c080, 0xa8702c],
};

/** A market stall under a striped awning: `kind` of goods laid out on its board and hung from its beam. */
export function buildStall(style = 'port', kind = 'fruit', seed = 1) {
  const s = STYLE[style];
  const [K, G, W] = trio(seed * 13 + kind.length * 7 + 900);
  const [x, z] = [1.55, 0.95];
  const tones = GOODS[kind];
  for (const sx of [-1, 1]) {
    pole(K, [sx * x, 0, z], [sx * x, 2.25, z], 0.075, s.wood, { sides: 6 });
    pole(K, [sx * x, 0, -z], [sx * x, 2.85, -z], 0.075, s.wood, { sides: 6 });
  }
  const back = new Wall([-x, 0, -z], [1, 0, 0], x * 2);
  awning(K, back, -0.2, x * 2 + 0.2, 2.9, 2.28, z * 2 + 0.55, [s.cloth, s.two], { stays: false, drop: 0.3 });
  // The counter, its front clad, a sloping board on it.
  K.box(-x + 0.1, 0, 0.2, x - 0.1, 0.84, z - 0.1, shade(s.wood, 1.3), { stuff: SKIN.WOOD });
  for (let k = 0; k < 7; k++) K.box(-x + 0.14 + k * 0.4, 0.06, z - 0.1, -x + 0.48 + k * 0.4, 0.78, z - 0.06, shade(s.wood, 1.45 + (k % 2) * 0.18));
  K.box(-x - 0.05, 0.84, -0.1, x + 0.05, 0.92, z + 0.06, shade(s.wood, 1.7), { stuff: SKIN.WOOD });
  const bins = kind === 'cloth' ? 5 : 4;
  for (let k = 0; k < bins; k++) {
    const cx = -x + 0.38 + (k * (x * 2 - 0.76)) / (bins - 1);
    const c = tones[k % tones.length];
    if (kind === 'fruit' || kind === 'bread') K.in([cx, 0.92, 0.4], 0, () => {
      K.box(-0.33, 0, -0.36, 0.33, 0.1, 0.36, shade(s.wood, 1.9));
      for (let j = 0; j < 14; j++) { const q = (n) => hash3(j, k, seed + n, 1220); K.orb([-0.24 + (j % 4) * 0.16, 0.15 + (j > 9 ? 0.1 : 0), -0.24 + Math.floor(j / 4) * 0.16 + (j > 9 ? 0.06 : 0)], 0.095, shade(c, 0.9 + q(1) * 0.2), { rows: 3, sides: 6, stuff: kind === 'bread' ? SKIN.ROUGH : SKIN.BARE }); }
    });
    else if (kind === 'fish') for (let j = 0; j < 3; j++) K.in([cx, 0.95, 0.12 + j * 0.27], { yaw: 0.1 * (j - 1) }, () => {
      K.line([[-0.3, 0.03, 0], [-0.1, 0.05, 0], [0.12, 0.05, 0], [0.27, 0.03, 0]], (t) => [0.03, 0.085, 0.075, 0.02][Math.round(t * 3)], shade(c, 0.95 + j * 0.05), { sides: 6, stuff: SKIN.LEATHER });
      K.face([[0.25, 0.04, 0], [0.38, 0.05, -0.08], [0.38, 0.05, 0.08]], UP, shade(c, 0.8));
    });
    else if (kind === 'cloth') K.in([cx, 0.92, 0.4], 0, () => { for (let j = 0; j < 3; j++) K.turn([-0.24, 0.1 + (j === 2 ? 0.17 : 0), (j === 2 ? 0 : j - 0.5) * 0.2], [1, 0, 0], [[0.06, 0], [0.1, 0.01, tones[(k + j) % 5], SKIN.CLOTH], [0.1, 0.48, tones[(k + j) % 5], SKIN.CLOTH], [0.03, 0.49, 0xd8c8a0, SKIN.WOOD]], { sides: 9 }); });
    else if (kind === 'pots') K.in([cx, 0.92, 0.36], k, () => pot(K, { h: 0.42 + (k % 2) * 0.14, r: 0.19, form: k % 3, clay: c }));
    else K.in([cx, 0.92, 0.36], k, () => { K.box(-0.28, 0, -0.24, 0.28, 0.06, 0.24, 0x3a2a4a, { stuff: SKIN.CLOTH }); for (let j = 0; j < 5; j++) crystal(G, [-0.18 + (j % 3) * 0.18, 0.05, -0.1 + Math.floor(j / 3) * 0.2], unit([hash3(j, k, 1, 1221) - 0.5, 1.6, hash3(j, k, 2, 1221) - 0.5]), 0.05, 0.16 + hash3(j, k, 3, 1221) * 0.16, [shade(c, 0.75), c, mix(c, 0xffffff, 0.4)], { sides: 5 }); });
  }
  // What hangs from the beam.
  K.bar([-x, 2.2, z], [x, 2.2, z], 0.09, 0.09, s.wood, { up: UP, stuff: SKIN.WOOD });
  if (kind === 'cloth') for (let k = 0; k < 3; k++) { const px = -0.95 + k * 0.95; for (const o of [1, -1]) K.of(SKIN.CLOTH).face([[px - 0.32, 2.16, -z + 0.1], [px + 0.32, 2.16, -z + 0.1], [px + 0.3, 1.1, -z + 0.16], [px - 0.3, 1.1, -z + 0.16]], [0, 0, o], tones[(k + seed) % 5]); K.of(); }
  else for (const px of [-1, 1]) K.in([px * 1.1, 2.16, z], 0, () => { if (s.lamp === 'paper') paperLantern(K, G, [0, 0, 0], 0.7, s.glow); else { K.line([[0, 0, 0], [0, -0.1, 0]], 0.015, 0x2c2420, { sides: 3 }); K.in([0, -0.46, 0], 0, () => lantern(K, G, { w: 0.18, h: 0.26, glass: s.glow })); } });
  for (const [px, r] of [[-1.2, 0.1], [0.9, 0.7]]) K.in([px, 0, -0.55], r, () => (px < 0 ? crate(K, { w: 0.62, h: 0.55 }) : sack(K, { r: 0.28, h: 0.58, open: tones[1], seed })));
  return built(K, G, W);
}

/** A street lamp in a town's own shape; `LAMP_Y` is how high its light hangs. */
export const LAMP_Y = { paper: 2.5, iron: 2.9, totem: 2.6, bowl: 1.5, marble: 2.5, cap: 2.2, shell: 2.3, prism: 2.1, rib: 2.4 };
export function buildLamp(style = 'port') {
  const s = STYLE[style];
  const [K, G, W] = trio(1000 + style.length * 3 + style.charCodeAt(0));
  const foot = () => loft(K, [ngon(6, 0.3, 0), ngon(6, 0.28, 0.2), ngon(6, 0.2, 0.28)], s.stone);
  if (s.lamp === 'paper') {
    foot();
    K.box(-0.09, 0.2, -0.09, 0.09, 3.1, 0.09, s.wood, { grain: 'y' });
    K.line([[-0.6, 2.96, 0], [0, 3.02, 0], [0.85, 3.16, 0]], 0.06, s.wood, { sides: 4, stuff: SKIN.WOOD });
    K.line([[-0.7, 3.3, 0], [0, 3.2, 0], [0.7, 3.3, 0]], 0.09, shade(s.wood, 0.7), { sides: 4, stuff: SKIN.WOOD });
    paperLantern(K, G, [0.66, 3.08, 0], 1.35, s.glow);
  } else if (s.lamp === 'iron') {
    foot();
    K.turn([0, 0, 0], 'y', [[0.1, 0.2], [0.075, 0.6, 0x2c3038], [0.055, 2.5, 0x2c3038], [0.1, 2.56, 0x3a3f4a], [0.05, 2.66, 0x2c3038]], { sides: 8, stuff: SKIN.IRON });
    K.in([0, 2.64, 0], 0, () => lantern(K, G, { w: 0.34, h: 0.5, glass: s.glow }));
  } else if (s.lamp === 'totem') {
    K.turn([0, 0, 0], 'y', [[0.34, 0], [0.3, 0.3, 0xa06a3c, SKIN.STONE], [0.2, 0.36, s.wood, SKIN.WOOD], [0.17, 2.1, s.wood, SKIN.WOOD]], { sides: 8 });
    for (const [y, c] of [[0.7, 0xf0e2c0], [1, 0x8a2f22], [1.3, 0x2c5a6a], [1.6, 0xf0e2c0]]) K.turn([0, y, 0], 'y', [[0.17, 0], [0.235, 0.03, c], [0.235, 0.18, c], [0.17, 0.22, c]], { sides: 8, stuff: SKIN.BARE });
    for (const o of [-1, 1]) K.line([[o * 0.1, 1.9, 0], [o * 0.42, 2.1, 0], [o * 0.5, 2.5, 0]], (t) => 0.07 * (1 - t * 0.8), 0xefe4cc, { sides: 5, stuff: SKIN.BONE });
    K.in([0, 2.08, 0], 0, () => brazier(K, G, { h: 0.28, r: 0.26, metal: 0x6a4a2a }));
  } else if (s.lamp === 'bowl') {
    loft(K, [rect(0.9, 0.9, 0, 0.14), rect(0.8, 0.8, 0.24, 0.14), rect(0.5, 0.5, 0.34, 0.1), rect(0.42, 0.42, 0.8, 0.08), rect(0.7, 0.7, 0.94, 0.12)], s.stone);
    K.in([0, 0.72, 0], 0, () => brazier(K, G, { h: 0.52, r: 0.38, metal: 0x2f2c2c }));
  } else if (s.lamp === 'marble') {
    K.turn([0, 0, 0], 'y', [[0.3, 0], [0.3, 0.16, 0xe0d4bc], [0.16, 0.24, 0xf4efe6], [0.12, 2.0, 0xf4efe6], [0.24, 2.12, BRASS_C, SKIN.BRASS], [0.24, 2.18, BRASS_C, SKIN.BRASS]], { sides: 10, stuff: SKIN.MARBLE });
    G.orb([0, 2.46, 0], 0.28, s.glow, { rows: 6, sides: 10 });
    K.turn([0, 2.68, 0], 'y', [[0.16, 0], [0.14, 0.08, BRASS_C], [0, 0.3, BRASS_C]], { sides: 8, stuff: SKIN.BRASS });
  } else if (s.lamp === 'cap') {
    K.line([[0, 0, 0], [0.06, 1, 0], [-0.02, 2, 0.04]], (t) => 0.13 - t * 0.05, 0xd8ccc0, { sides: 7, stuff: SKIN.PLASTER });
    G.turn([-0.02, 1.95, 0.04], 'y', [[0.12, 0], [0.56, -0.06, shade(s.glow, 0.7)], [0.6, 0.06, s.glow], [0.46, 0.28, s.glow], [0.22, 0.42, mix(s.glow, 0xffffff, 0.4)], [0, 0.46, 0xffffff]], { sides: 10, smooth: true });
  } else if (s.lamp === 'shell') {
    foot();
    pole(K, [0, 0.2, 0], [0, 2.2, 0], 0.08, s.wood, { sides: 6 });
    for (let k = 0; k < 7; k++) { const a = -0.3 + (k / 6) * (Math.PI + 0.6); K.of(SKIN.BONE).face([[0, 2.1, -0.06], [Math.cos(a - 0.22) * 0.5, 2.24 + Math.sin(a - 0.22) * 0.5, 0], [Math.cos(a) * 0.56, 2.24 + Math.sin(a) * 0.56, 0.04], [Math.cos(a + 0.22) * 0.5, 2.24 + Math.sin(a + 0.22) * 0.5, 0]], [0, 0, 1], k % 2 ? 0xf8dcd0 : 0xf0b8a4); K.face([[0, 2.1, -0.1], [Math.cos(a - 0.22) * 0.5, 2.24 + Math.sin(a - 0.22) * 0.5, -0.04], [Math.cos(a + 0.22) * 0.5, 2.24 + Math.sin(a + 0.22) * 0.5, -0.04]], [0, 0, -1], 0xe0a894); }
    K.of();
    G.orb([0, 2.3, 0.12], 0.17, s.glow, { rows: 5, sides: 8 });
  } else if (s.lamp === 'prism') {
    loft(K, [ngon(6, 0.34, 0), ngon(6, 0.3, 0.3), ngon(6, 0.16, 0.42), ngon(6, 0.13, 1.5), ngon(6, 0.24, 1.66)], 0xd8d0e6, { stuff: SKIN.MARBLE });
    crystal(G, [0, 1.66, 0], UP, 0.17, 0.9, [shade(s.glow, 0.72), s.glow, 0xffffff]);
    for (let k = 0; k < 3; k++) { const a = k * 2.1; crystal(G, [Math.cos(a) * 0.1, 1.64, Math.sin(a) * 0.1], unit([Math.cos(a), 1.2, Math.sin(a)]), 0.08, 0.42, [shade(s.glow, 0.7), s.glow, 0xffffff], { sides: 5 }); }
  } else {
    K.line([[0, -0.1, 0], [0, 1.4, 0], [0.16, 2.3, 0], [0.62, 2.8, 0]], (t) => 0.17 * (1 - t * 0.7), 0xe6dcc2, { sides: 7, stuff: SKIN.BONE });
    for (let k = 0; k < 3; k++) K.chunk([Math.cos(k * 2.1) * 0.3, 0.1, Math.sin(k * 2.1) * 0.3], [0.4, 0.3, 0.34], s.stone, { seed: k, n: 7, stuff: SKIN.STONE });
    K.line([[0.58, 2.76, 0], [0.58, 2.5, 0]], 0.014, 0x2c2420, { sides: 3 });
    K.in([0.58, 2.1, 0], 0, () => lantern(K, G, { w: 0.24, h: 0.34, metal: 0x6a4a2a, glass: s.glow }));
  }
  return built(K, G, W);
}

/** A tall banner on a pole in a town's colours. */
export function buildBannerPole(style = 'port') {
  const s = STYLE[style];
  const [K, G, W] = trio(1060 + style.charCodeAt(1));
  loft(K, [rect(0.7, 0.7, 0, 0.12), rect(0.6, 0.6, 0.3, 0.12), rect(0.3, 0.3, 0.4, 0.05)], s.stone);
  pole(K, [0, 0.3, 0], [0, 4.9, 0], 0.085, s.wood, { sides: 7, r1: 0.06 });
  K.bar([0, 4.55, 0], [1.05, 4.55, 0], 0.07, 0.07, s.wood, { up: UP, stuff: SKIN.WOOD });
  K.in([0.54, 4.5, 0], 0, () => banner(K, { w: 0.86, h: 2.5, color: s.cloth, trim: s.two, pole: s.wood, seed: style.length, nu: 5, nv: 6 }));
  K.orb([0, 5, 0], 0.12, BRASS_C, { rows: 4, sides: 7, stuff: SKIN.BRASS });
  return built(K, G, W);
}

/** A signpost at a parting of the roads, `n` arms on it, a cairn at its foot. */
export function buildSignpost(n = 2, seed = 1) {
  const [K, G, W] = trio(1090 + seed);
  for (let k = 0; k < 7; k++) { const a = k * 0.9; K.chunk([Math.cos(a) * 0.3, 0.12 + (k > 4 ? 0.16 : 0), Math.sin(a) * 0.3 * (k > 4 ? 0.5 : 1)], [0.38, 0.28, 0.34], [0x8a8782, 0x9a9690, 0x787570][k % 3], { seed: k + seed, n: 7, stuff: SKIN.STONE }); }
  pole(K, [0, 0, 0], [0.03, 2.75, 0], 0.085, 0x6a4a2c, { sides: 7 });
  for (let k = 0; k < n; k++) K.in([0.02, 2.35 - k * 0.42, 0], { yaw: k * 2.35 + seed * 0.7 }, () => {
    K.of(SKIN.WOOD, [1, 0, 0]);
    K.next();
    const P = (x, y, z) => [x, y, z];
    const O = [[-0.25, -0.14], [0.95, -0.14], [1.2, 0], [0.95, 0.14], [-0.25, 0.14]];
    for (const d of [1, -1]) K.face(O.map(([x, y]) => P(x, y, 0.09 + d * 0.025)), [0, 0, d], 0xa87c4c, { rims: [1, 1, 1, 1, 1] });
    for (let j = 0; j < 5; j++) { const [a, b] = [O[j], O[(j + 1) % 5]]; K.face([P(a[0], a[1], 0.115), P(b[0], b[1], 0.115), P(b[0], b[1], 0.065), P(a[0], a[1], 0.065)], [b[1] - a[1], a[0] - b[0], 0], 0x8a6238); }
    for (let j = 0; j < 5; j++) K.box(-0.12 + j * 0.19, -0.05 + (j % 2) * 0.02, 0.115, -0.02 + j * 0.19, 0.05, 0.12, 0x3a2414, { stuff: SKIN.DARK });
    K.of();
  });
  return built(K, G, W);
}

/** A well of laid stone under a little roof in the town's wood. */
export function buildWell(style = 'port') {
  const s = STYLE[style];
  const [K, G, W] = trio(1120 + style.charCodeAt(0));
  const n = 10;
  for (let r = 0; r < 3; r++) for (let k = 0; k < n; k++) {
    const [a, b] = [((k + (r % 2) * 0.5) / n) * TAU + 0.03, ((k + 1 + (r % 2) * 0.5) / n) * TAU - 0.03];
    const P = (t, q, y) => [Math.cos(t) * q, y, Math.sin(t) * q];
    K.next();
    K.hexa([P(a, 0.78, r * 0.3), P(b, 0.78, r * 0.3), P(b, 1.12, r * 0.3), P(a, 1.12, r * 0.3), P(a, 0.78, r * 0.3 + 0.29), P(b, 0.78, r * 0.3 + 0.29), P(b, 1.12, r * 0.3 + 0.29), P(a, 1.12, r * 0.3 + 0.29)], shade(s.stone, 0.92 + hash3(r, k, 3, 1222) * 0.16), { stuff: SKIN.STONE });
  }
  K.disc([0, 0.55, 0], UP, 0.8, 0x2f6a8a, { sides: 12 });
  for (const q of [-1, 1]) K.box(q * 1.02 - 0.08, 0.6, -0.08, q * 1.02 + 0.08, 2.45, 0.08, s.wood, { grain: 'y' });
  K.turn([-1.1, 1.75, 0], [1, 0, 0], [[0.09, 0], [0.09, 2.2, shade(s.wood, 1.3)]], { sides: 7, stuff: SKIN.WOOD });
  K.line([[0, 1.7, 0.1], [0, 1.2, 0.1]], 0.025, ROPE_C, { sides: 4, stuff: SKIN.ROPE });
  K.in([0, 0.92, 0.1], 0, () => bucket(K, {}));
  for (const q of [-1, 1]) K.tiles([-1.45, 2.3, q * 0.95], [1.45, 2.3, q * 0.95], [1.45, 3.05, 0], [-1.45, 3.05, 0], [s.cloth, shade(s.cloth, 0.9), shade(s.cloth, 1.1)], { row: 0.3, wide: 0.36, thick: 0.05, seed: q, stuff: SKIN.WOOD });
  K.bar([-1.5, 3.08, 0], [1.5, 3.08, 0], 0.14, 0.14, shade(s.wood, 0.9), { up: UP, stuff: SKIN.WOOD });
  return built(K, G, W);
}

/** A round pool with lilies and bright fish, kerbed in stone. */
export function buildKoiPond(r = 3, lily = 0xf6a8c8) {
  const [K, G, W] = trio(1150 + Math.round(r * 5));
  const n = Math.round(r * 6);
  for (let k = 0; k < n; k++) { const a = (k / n) * TAU; K.chunk([Math.cos(a) * r, 0.14, Math.sin(a) * r], [0.78, 0.42, 0.62], [0x9a9690, 0xa8a49c, 0x8a8680][k % 3], { seed: k, n: 8, stuff: SKIN.STONE }); }
  pool(K, r - 0.1, 0.2, 2, 22);
  for (let k = 0; k < 9; k++) {
    const a = k * 2.3;
    const q = r * (0.3 + hash3(k, 1, 2, 1223) * 0.48);
    const c = [Math.cos(a) * q, 0.235, Math.sin(a) * q];
    K.of(SKIN.LEAF).face(Array.from({ length: 8 }, (_, j) => { const b = (j / 8) * 5.7 + a; return [c[0] + Math.cos(b) * 0.3, c[1], c[2] + Math.sin(b) * 0.3]; }).concat([c]), UP, [0x3f8a4a, 0x56a45a][k % 2]);
    if (k % 3 === 0) for (let j = 0; j < 6; j++) { const b = (j / 6) * TAU; K.face([go(c, UP, 0.03), go(c, [Math.cos(b - 0.4), 0.8, Math.sin(b - 0.4)], 0.13), go(c, [Math.cos(b), 1, Math.sin(b)], 0.24), go(c, [Math.cos(b + 0.4), 0.8, Math.sin(b + 0.4)], 0.13)], [Math.cos(b) * 0.3, 1, Math.sin(b) * 0.3], j % 2 ? lily : mix(lily, 0xffffff, 0.35)); }
  }
  for (let k = 0; k < 5; k++) { const a = k * 1.3 + 0.5; K.in([Math.cos(a) * r * 0.55, 0.225, Math.sin(a) * r * 0.55], a, () => K.face([[0, 0, 0.26], [0.07, 0, 0.1], [0.05, 0, -0.1], [0.12, 0, -0.28], [0, 0, -0.18], [-0.12, 0, -0.28], [-0.05, 0, -0.1], [-0.07, 0, 0.1]], UP, [0xff7a2a, 0xfff0e0, 0xf04a2a][k % 3])); }
  K.of();
  return built(K, G, W);
}

/** A gold sun on a painted pillar: the middle of Asharra. */
export function buildSunPillar() {
  const [K, G, W] = trio(1180);
  loft(K, [rect(4.4, 4.4, 0, 0.6), rect(4.2, 4.2, 0.35, 0.6)], 0xb8804c);
  loft(K, [rect(3, 3, 0.35, 0.4), rect(2.8, 2.8, 0.7, 0.4)], 0xc8905a);
  const bands = [[1.5, 0.7, 0], [1.3, 1.6, 0x8a2f22], [1.26, 1.9, 0xf0e2c0], [1.16, 3, 0xd08a4a], [1.12, 3.3, 0x2c5a6a], [1.02, 4.4, 0xd08a4a], [0.98, 4.7, 0xf0e2c0], [0.86, 6, 0xd08a4a], [1.2, 6.2, BRASS_C]];
  bands.slice(1).forEach(([w, y, c], i) => loft(K, [rect(bands[i][0], bands[i][0], bands[i][1], 0.1), rect(w, w, y, 0.1)], c, { stuff: i === 7 ? SKIN.BRASS : SKIN.PLASTER, ends: i === 7 ? 'b' : '' }));
  for (const s of [1, -1]) {
    const c = [0, 7.5, 0];
    K.turn(c, [0, 0, s], [[1, 0], [1, 0.14, BRASS_C], [0.84, 0.2, 0xf4c84a], [0.45, 0.28, 0xffd868], [0, 0.3, 0xffe890]], { sides: 20, stuff: SKIN.BRASS });
    for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU; const L = k % 2 ? 1.5 : 1.85; K.of(SKIN.BRASS).face([go(c, [Math.cos(a - 0.14), Math.sin(a - 0.14), 0], 0.98), go(c, [Math.cos(a + 0.14), Math.sin(a + 0.14), 0], 0.98), go(c, [Math.cos(a), Math.sin(a), 0], L)], [0, 0, s], k % 2 ? 0xf0bc3e : 0xe0a430); }
  }
  K.of();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.in([sx * 1.75, 0.35, sz * 1.75], 0, () => brazier(K, G, { h: 0.9, r: 0.32, metal: 0x6a4a2a }));
  return built(K, G, W);
}

/** Racks for what each town dries: 'skins' stretched, 'dyed' cloths, 'tea' in trays, 'maize' plaited. */
export function buildRack(kind = 'dyed', seed = 1) {
  const [K, G, W] = trio(1210 + seed + kind.length);
  const wood = 0x7a5632;
  for (const s of [-1, 1]) { pole(K, [s * 1.5, 0, -0.35], [s * 1.5, 2.1, 0.02], 0.06, wood, { sides: 5 }); pole(K, [s * 1.5, 0, 0.35], [s * 1.5, 2.1, -0.02], 0.06, wood, { sides: 5 }); }
  pole(K, [-1.75, 2, 0], [1.75, 2, 0], 0.055, wood, { sides: 5 });
  if (kind === 'dyed') {
    const C = [0xc24a68, 0xe0a030, 0x3a7ab0, 0x8a4aa0, 0x3a9a7a];
    for (let k = 0; k < 4; k++) { const [a, b] = [-1.35 + k * 0.7, -0.72 + k * 0.7]; const c = C[(k + seed) % 5]; const low = 0.5 + hash3(k, seed, 1, 1224) * 0.4; for (const o of [1, -1]) for (let j = 0; j < 3; j++) { const P = (x, t) => [x, 2.04 - (2.04 - low) * t, o * (0.05 + Math.sin(t * 2.4 + k) * 0.05)]; K.of(SKIN.CLOTH).face([P(a, j / 3), P(b, j / 3), P(b, (j + 1) / 3), P(a, (j + 1) / 3)], [0, 0, o], shade(c, 1 - j * 0.04)); } }
  } else if (kind === 'skins') for (let k = 0; k < 2; k++) {
    const c = [k * 1.5 - 0.75, 1.15, 0];
    const O = [[0, 0.72], [0.34, 0.62], [0.56, 0.72], [0.42, 0.3], [0.44, -0.3], [0.58, -0.7], [0.3, -0.56], [0, -0.66], [-0.3, -0.56], [-0.58, -0.7], [-0.44, -0.3], [-0.42, 0.3], [-0.56, 0.72], [-0.34, 0.62]];
    for (let j = 0; j < O.length; j++) { const [p, q] = [O[j], O[(j + 1) % O.length]]; for (const o of [1, -1]) K.of(SKIN.LEATHER).face([c, [c[0] + p[0], c[1] + p[1], 0], [c[0] + q[0], c[1] + q[1], 0]], [0, 0, o], shade([0xa8763e, 0xc4a070][(k + seed) % 2], o > 0 ? 1 : 0.7)); }
  } else for (let k = 0; k < 7; k++) { const x = -1.3 + k * 0.43; for (let j = 0; j < 5; j++) K.orb([x + (j % 2) * 0.05, 1.86 - j * 0.17, (j % 2) * 0.08 - 0.04], [0.1, 0.13, 0.1], [0xf0b83a, 0xe08a2a, 0xd8602a][(k + j) % 3], { rows: 3, sides: 5 }); }
  K.of();
  return built(K, G, W);
}

/** A timber palisade length, its stakes sharpened: 6 m. */
export function buildStakes(seed = 1, wood = 0x6a4a2c) {
  const [K, G, W] = trio(1240 + seed);
  for (let k = 0; k < 14; k++) {
    const q = (n) => hash3(k, n, seed, 1225);
    const h = 2.3 + q(1) * 0.7;
    const x = -2.8 + k * 0.43;
    K.turn([x, -0.3, (q(2) - 0.5) * 0.14], unit([(q(3) - 0.5) * 0.08, 1, (q(4) - 0.5) * 0.1]), [[0.2, 0], [0.19, h, shade(wood, 0.85 + q(5) * 0.35), SKIN.ROUGH], [0.02, h + 0.5, 0xb08a58, SKIN.END]], { sides: 6 });
  }
  for (const y of [0.8, 1.8]) pole(K, [-3, y, 0.2], [3, y, 0.2], 0.08, shade(wood, 1.1), { sides: 5 });
  return built(K, G, W);
}

/** The trades' heaps: 'bales' of hay, 'barrels' and crates, 'logs', 'bones', 'prisms', 'pots'. */
export function buildGoods(kind = 'barrels', seed = 1) {
  const [K, G, W] = trio(1270 + seed * 3 + kind.length);
  if (kind === 'barrels') {
    K.in([-0.5, 0, 0], 0.3, () => barrel(K, { r: 0.38, h: 0.9 }));
    K.in([0.35, 0, 0.1], 1.1, () => crate(K, { w: 0.8, h: 0.72 }));
    K.in([0.3, 0.72, 0.1], 0.5, () => crate(K, { w: 0.55, h: 0.5 }));
    K.in([-0.1, 0, 0.75], 0, () => sack(K, { r: 0.28, h: 0.56, seed }));
  } else if (kind === 'bales') for (const [x, y, z, r] of [[-0.6, 0, 0, 0], [0.55, 0, 0.1, 0.15], [0, 0.62, 0, 1.5]]) K.in([x, y, z], r, () => { K.box(-0.52, 0, -0.34, 0.52, 0.6, 0.34, 0xd8b860, { stuff: SKIN.STRAW }); for (const q of [-0.25, 0.25]) K.box(q - 0.02, -0.01, -0.355, q + 0.02, 0.615, 0.355, 0x8a6a30, { stuff: SKIN.ROPE }); });
  else if (kind === 'logs') for (let k = 0; k < 9; k++) { const [r, i] = k < 4 ? [0, k] : k < 7 ? [1, k - 4] : [2, k - 7]; pole(K, [-1.6, 0.24 + r * 0.42, -0.72 + i * 0.48 + r * 0.24], [1.6, 0.24 + r * 0.42, -0.72 + i * 0.48 + r * 0.24], 0.24, [0x7a4e2c, 0x8a5a34, 0x6a4226][k % 3], { r1: 0.23, sides: 8 }); }
  else if (kind === 'bones') { for (let k = 0; k < 6; k++) { const a = k * 1.1 + seed; K.line([[Math.cos(a) * 0.9, 0.1, Math.sin(a) * 0.6], [Math.cos(a) * 0.2, 0.3 + k * 0.08, Math.sin(a) * 0.1], [-Math.cos(a) * 0.8, 0.12 + k * 0.03, -Math.sin(a) * 0.6]], (t) => 0.08 + Math.abs(t - 0.5) * 0.1, 0xe0d4b8, { sides: 6, stuff: SKIN.BONE }); } K.in([0.2, 0.62, 0.1], 0.5, () => skull(K, { s: 0.62, horns: 0.8 })); }
  else if (kind === 'prisms') { K.in([0, 0, 0], 0, () => crate(K, { w: 1.1, h: 0.5, open: true })); for (let k = 0; k < 9; k++) crystal(G, [-0.34 + (k % 3) * 0.34, 0.3, -0.3 + Math.floor(k / 3) * 0.3], unit([hash3(k, 1, seed, 1226) - 0.5, 1.4, hash3(k, 2, seed, 1226) - 0.5]), 0.08, 0.34 + hash3(k, 3, seed, 1226) * 0.3, [[0x8a70c8, 0xb8a0f0, 0xe0d0ff], [0x5aa0c8, 0x8ad0f0, 0xd8f4ff]][k % 2]); }
  else for (const [x, z, h, f] of [[-0.5, 0, 0.95, 0], [0.3, 0.15, 0.75, 1], [-0.05, 0.6, 0.55, 2]]) K.in([x, 0, z], x, () => pot(K, { h, r: 0.34, form: f, clay: [0xa8562e, 0x8a4426, 0xc47a48][f] }));
  return built(K, G, W);
}

/** A covered wagon, its shafts down: the wagon folk's home and shop. */
export function buildWagon(v = 0) {
  const [K, G, W] = trio(1310 + v);
  const body = [0x3a7a6a, 0xa84a3a, 0x4a5a9a][v % 3];
  const cloth = [0xf0e0b8, 0xe8d0c0, 0xd8dce8][v % 3];
  for (const x of [-1.15, 1.15]) for (const z of [-0.98, 0.98]) K.in([x, 0.58, z], 0, () => wheel(K, { r: 0.58, wide: 0.12, spokes: 8, wood: 0xc89a4a }));
  K.box(-1.95, 0.72, -0.85, 1.95, 0.86, 0.85, 0x6a4a2c);
  for (const s of [-1, 1]) { K.boards?.([-1.95, 0.86, s * 0.85], [3.9, 0, 0], [0, 0.7, s * 0.16], 3, 0.07, (k) => shade(body, 0.95 + (k % 2) * 0.1)); K.bar([-1.95, 1.58, s * 1.01], [1.95, 1.58, s * 1.01], 0.1, 0.1, 0xe2b33c, { up: UP, stuff: SKIN.WOOD }); }
  for (const s of [-1, 1]) K.box(s * 1.95 - 0.04, 0.86, -0.9, s * 1.95 + 0.04, 1.5, 0.9, shade(body, 0.9));
  const n = 8;
  for (let j = 0; j < 4; j++) for (let k = 0; k < n; k++) {
    const P = (t, x) => { const a = t * Math.PI; return [x, 1.55 + Math.sin(a) * 1.35, Math.cos(a) * 1.05]; };
    const [x0, x1] = [-2 + j, -1 + j];
    const pts = [P(k / n, x0), P(k / n, x1), P((k + 1) / n, x1), P((k + 1) / n, x0)];
    const a = ((k + 0.5) / n) * Math.PI;
    K.of(SKIN.CLOTH);
    K.next();
    K.face(pts, [0, Math.sin(a), Math.cos(a)], shade(cloth, 0.96 + ((j + k) % 2) * 0.05));
    K.face(pts, [0, -Math.sin(a), -Math.cos(a)], shade(cloth, 0.55));
  }
  K.of();
  for (let j = 0; j <= 4; j++) K.line(Array.from({ length: 9 }, (_, k) => { const a = (k / 8) * Math.PI; return [-2 + j, 1.55 + Math.sin(a) * 1.38, Math.cos(a) * 1.08]; }), 0.045, 0x8a6238, { sides: 4, stuff: SKIN.WOOD, ends: false });
  for (const s of [-1, 1]) pole(K, [1.9, 0.78, s * 0.45], [3.8, 0.12, s * 0.4], 0.06, 0x7a5632, { sides: 5 });
  K.in([-2.15, 2.1, 0.5], 0, () => lantern(K, G, { w: 0.2, h: 0.28 }));
  K.in([-1.4, 0, 1.5], 0.4, () => barrel(K, { r: 0.3, h: 0.7 }));
  return built(K, G, W);
}

/** A dining board with two benches, set for a meal. */
export function buildBoard(style = 'port') {
  const s = STYLE[style];
  const [K, G, W] = trio(1340 + style.charCodeAt(0));
  table(K, { w: 2.3, d: 0.85, h: 0.78, wood: shade(s.wood, 1.5) });
  for (const z of [-1, 1]) { K.box(-1.1, 0.4, z * 0.85 - 0.15, 1.1, 0.47, z * 0.85 + 0.15, shade(s.wood, 1.4)); for (const x of [-0.9, 0.9]) K.box(x - 0.05, 0, z * 0.85 - 0.12, x + 0.05, 0.4, z * 0.85 + 0.12, s.wood); }
  for (let k = 0; k < 5; k++) { const p = [-0.9 + k * 0.45, 0.78, k % 2 ? 0.22 : -0.22]; K.turn(p, 'y', [[0.1, 0], [0.14, 0.03, 0xd8d0c0], [0.13, 0.04, 0xe8e0d0]], { sides: 8, stuff: SKIN.CLAY }); K.orb(go(p, UP, 0.06), [0.08, 0.05, 0.08], GOODS.bread[k % 4], { rows: 3, sides: 6 }); }
  K.in([0, 0.78, 0], 0, () => pot(K, { h: 0.3, r: 0.12, form: 1, clay: s.cloth }));
  return built(K, G, W);
}

/** A kerbed bed of flowers, or what a town grows instead: 'flowers', 'tea', 'crops', 'caps'. */
export function buildBed(kind = 'flowers', seed = 1, stone = 0x9a9690) {
  const [K, G, W] = trio(1370 + seed * 5 + kind.length);
  const [w, d] = [3, 1.5];
  for (const t of Object.values(fourWalls(w, d))) laid(K, t, 0, 0.24, [stone, shade(stone, 1.08), shade(stone, 0.92)], { row: 0.24, long: 0.5, seed });
  K.of(SKIN.EARTH).face([[-w / 2, 0.2, -d / 2], [-w / 2, 0.2, d / 2], [w / 2, 0.2, d / 2], [w / 2, 0.2, -d / 2]], UP, 0x5a4230);
  const C = [[0xff6f91, 0xffd23f, 0xfff4f4, 0xb678f0], [0xf6a8c8, 0xffffff, 0xea6f9a, 0xffd0e0], [0xffa030, 0xf04a2a, 0xffe060, 0xd82a4a]][seed % 3];
  for (let k = 0; k < 24; k++) {
    const q = (n) => hash3(k, n, seed, 1227);
    const o = [-1.35 + (k % 8) * 0.385 + (q(1) - 0.5) * 0.14, 0.2, -0.5 + Math.floor(k / 8) * 0.5 + (q(2) - 0.5) * 0.14];
    const h = kind === 'crops' ? 0.75 + q(3) * 0.3 : kind === 'tea' ? 0.34 : 0.26 + q(3) * 0.2;
    K.of(SKIN.LEAF);
    const m = kind === 'crops' ? 4 : 5;
    for (let j = 0; j < m; j++) { const a = (j / m) * TAU + q(4) * 6; const e = go(o, [Math.cos(a) * (kind === 'crops' ? 0.24 : 0.2), h * (0.65 + (j % 2) * 0.3), Math.sin(a) * (kind === 'crops' ? 0.24 : 0.2)], 1); const s = [-Math.sin(a) * 0.055, 0, Math.cos(a) * 0.055]; const mid = go(o, [Math.cos(a) * 0.1, h * 0.55, Math.sin(a) * 0.1], 1); const g = shade([0x4f9a44, 0x3f8a3c, 0x6aae4c][j % 3], kind === 'tea' ? 0.8 : 1); K.face([o, go(mid, s, 1), e, go(mid, s, -1)], [Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3], g); K.face([o, go(mid, s, 1), e, go(mid, s, -1)], [-Math.cos(a) * 0.3, -1, -Math.sin(a) * 0.3], shade(g, 0.7)); }
    K.of(SKIN.BARE);
    if (kind === 'flowers') K.orb(go(o, UP, h + 0.05), 0.075, C[Math.floor(q(5) * 4)], { rows: 3, sides: 6 });
    if (kind === 'crops' && k % 2) K.orb(go(o, UP, h * 0.62), [0.06, 0.13, 0.06], 0xf0c040, { rows: 3, sides: 5 });
    if (kind === 'caps') G.turn(go(o, UP, h * 0.5), 'y', [[0.03, 0], [0.13, 0.05, 0x7ae8d8], [0.07, 0.13, 0xd8fff4], [0, 0.15, 0xffffff]], { sides: 7 });
  }
  K.of();
  return built(K, G, W);
}

/** A bench of planks on two stones. */
export function buildSeat(style = 'port') {
  const s = STYLE[style];
  const [K, G, W] = trio(1400 + style.charCodeAt(0));
  for (const x of [-0.7, 0.7]) K.chunk([x, 0.22, 0], [0.17, 0.24, 0.2], s.stone, { seed: x, n: 8, stuff: SKIN.STONE });
  K.boards([-1, 0.46, 0.25], [2, 0, 0], [0, 0, -0.5], 3, 0.07, (k) => shade(s.wood, 1.35 + k * 0.1));
  return built(K, G, W);
}

/** The stair of trays where the Jadestep dries its tea. */
export function buildTeaTrays() {
  const [K, G, W] = trio(1430);
  for (let k = 0; k < 3; k++) K.in([-1.1 + k * 1.1, 0, 0], { yaw: 0.1 * (k - 1) }, () => {
    for (const s of [-1, 1]) for (const z of [-0.4, 0.4]) pole(K, [s * 0.38, 0, z], [s * 0.38, 0.62 + (z < 0 ? 0.24 : 0), z], 0.035, 0xb8a050, { sides: 4 });
    K.turn([0, 0.72, 0], unit([0, 1, 0.3]), [[0.5, 0], [0.56, 0.02, 0xc8b060, SKIN.ROPE], [0.56, 0.09, 0xb89c48, SKIN.ROPE], [0.5, 0.09, 0xb89c48, SKIN.ROPE], [0.48, 0.05, 0x3a5a2a, SKIN.LEAF], [0, 0.06, 0x4a6a30, SKIN.LEAF]], { sides: 12 });
  });
  return built(K, G, W);
}

export { heap, mix, ropeCoil };
