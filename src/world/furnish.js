import { hash3, mix, shade } from '../engine/voxel.js';
import { SKIN } from './joinery.js';
import { go, lerp3 } from './cutKit.js';

/**
 * Furniture and fittings that many places share: barrels, crates, sacks, wheels, lanterns, flames, skulls, blades,
 * shields, banners and carved figures. Each is drawn with a Joiner (joinery.js) at the frame in hand, standing on y = 0
 * unless told, in metres; `G` is the Joiner of what glows.
 */

const TAU = Math.PI * 2;
export const IRON_C = 0x474b54;
export const IRON_DARK = 0x33363d;
export const BRASS_C = 0xd9a94a;
export const OAK = 0x8a5a33;
export const OAK_DARK = 0x5e3b22;
export const PALE = 0xb98a55;
export const ROPE_C = 0xc2a878;
export const LINEN = 0xe6dcc4;
export const FIRE = [0xff6a14, 0xffa62e, 0xffe07a];

/** Staves bent to a belly, two pairs of hoops, a boarded lid set in below the chime. `lid: null` leaves it open to `fill`. */
export function barrel(K, { r = 0.36, h = 0.75, wood = OAK, hoop = IRON_C, lid = shade(wood, 1.16), sides = 14, fill = null, bung = true } = {}) {
  const b = r * 0.84;
  const at = (t) => b + (r - b) * Math.sin(t * Math.PI) ** 0.8;
  const rows = [0, 0.16, 0.34, 0.5, 0.66, 0.84, 1];
  K.turn([0, 0, 0], 'y', rows.map((t) => [at(t), t * h, wood, SKIN.WOOD]), { sides, staves: true, grain: 'along' });
  // The chime: the staves' ends stand above the lid.
  const t = 0.93;
  K.turn([0, 0, 0], 'y', [[b, h], [b - 0.035, h, shade(wood, 1.1), SKIN.END], [at(t) - 0.035, h * t, shade(wood, 0.6), SKIN.WOOD]], { sides });
  if (fill != null) K.disc([0, h * t, 0], 'y', at(t) - 0.03, fill, { sides, stuff: SKIN.BARE });
  else K.disc([0, h * t, 0], 'y', at(t) - 0.03, lid, { sides, boards: 5, stuff: SKIN.WOOD, turn: K.luck(8) * 3 });
  for (const [c, w] of [[0.1, 0.075], [0.31, 0.06], [0.69, 0.06], [0.9, 0.075]]) {
    const [y0, y1] = [(c - w / 2) * h, (c + w / 2) * h];
    const e = 0.009;
    K.turn([0, 0, 0], 'y', [[at(c - w / 2), y0], [at(c - w / 2) + e, y0, hoop, SKIN.IRON], [at(c + w / 2) + e, y1, hoop, SKIN.IRON], [at(c + w / 2), y1, hoop, SKIN.IRON]], { sides, smooth: false });
  }
  if (bung) K.in([0, h * 0.5, 0], K.luck(9) * 6, () => K.rod([0, 0, r - 0.01], [0, 0, r + 0.02], 0.032, shade(wood, 0.62), { sides: 6, stuff: SKIN.WOOD, ends: 'b' }));
}

/** A framed crate: boards let in behind corner posts and rails, a brace over two sides. `open` shows `inside`. */
export function crate(K, { w = 0.75, h = 0.75, d = w, wood = 0xa9774a, frame = shade(wood, 0.72), brace = true, open = false, nails = true } = {}) {
  const [x, z] = [w / 2, d / 2];
  const t = Math.min(w, h, d) * 0.12;
  const i = t * 0.32;
  const planks = (n) => (k) => shade(wood, 0.92 + hash3(k, n, K.piece, 641) * 0.18);
  const rows = Math.max(2, Math.round(h / 0.19));
  const board = (o, u, n) => K.boards(o, u, [0, h - t * 0.8, 0], rows, 0.02, planks(n), { both: false, skip: 'nf' });
  board([-x + i, t * 0.4, z - i], [w - i * 2, 0, 0], 1);
  board([x - i, t * 0.4, -z + i], [-w + i * 2, 0, 0], 2);
  board([x - i, t * 0.4, z - i], [0, 0, -d + i * 2], 3);
  board([-x + i, t * 0.4, -z + i], [0, 0, d - i * 2], 4);
  if (!open) K.boards([-x + t * 0.5, h - i, z - t * 0.5], [w - t, 0, 0], [0, 0, -d + t], Math.max(3, Math.round(d / 0.2)), 0.02, planks(5), { both: false, skip: 'nf' });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(sx * x, 0, sz * z, sx * (x - t), h, sz * (z - t), frame, { stuff: SKIN.WOOD });
  for (const y of [0, h - t]) {
    for (const s of [-1, 1]) {
      K.box(-x + t, y, s * z, x - t, y + t, s * (z - t * 0.8), frame, { stuff: SKIN.WOOD, skip: y ? '' : 'n' });
      K.box(s * x, y, -z + t, s * (x - t * 0.8), y + t, z - t, frame, { stuff: SKIN.WOOD, skip: y ? '' : 'n' });
    }
  }
  if (brace) {
    for (const s of [-1, 1]) K.bar([-s * (x - t), t, s * (z - t * 0.34)], [s * (x - t), h - t, s * (z - t * 0.34)], t * 0.6, t * 0.85, frame, { up: [0, 1, 0], stuff: SKIN.WOOD });
    for (const s of [-1, 1]) K.bar([s * (x - t * 0.34), t, s * (z - t)], [s * (x - t * 0.34), h - t, -s * (z - t)], t * 0.6, t * 0.85, frame, { up: [0, 1, 0], stuff: SKIN.WOOD });
  }
  if (nails) for (const sx of [-1, 1]) for (const y of [t * 0.5, h - t * 0.5]) for (const s of [-1, 1]) K.box(sx * (x - t * 0.62), y - 0.012, s * z, sx * (x - t * 0.38), y + 0.012, s * (z + 0.008), IRON_DARK, { stuff: SKIN.IRON, skip: s > 0 ? 'd' : 'd' });
}

/** A filled sack, tied at its neck; `open` rolls its mouth back over what is in it. */
export function sack(K, { r = 0.26, h = 0.5, cloth = 0xcdb285, tie = 0x7a5a36, open = null, seed = 1 } = {}) {
  const w = (t) => 1 + 0.07 * Math.sin(seed * 3 + t * 9);
  const P = [[0.6, 0], [0.92, 0.08], [1, 0.3], [0.94, 0.52], [0.72, 0.72], [0.4, 0.83]].map(([a, b], k) => [a * r * w(b), b * h, shade(cloth, 0.94 + hash3(k, seed, 1, 642) * 0.1), SKIN.CLOTH]);
  if (open != null) {
    K.turn([0, 0, 0], 'y', [...P.slice(0, 4), [r * 0.86, h * 0.66, cloth, SKIN.CLOTH], [r * 0.98, h * 0.74, shade(cloth, 1.08), SKIN.CLOTH], [r * 0.9, h * 0.8, shade(cloth, 1.1), SKIN.CLOTH], [r * 0.74, h * 0.72, shade(cloth, 0.8), SKIN.CLOTH]], { sides: 9, squash: 0.86 });
    K.orb([0, h * 0.68, 0], [r * 0.76, h * 0.16, r * 0.66], open, { rows: 4, sides: 9, from: 0.5 });
    return;
  }
  K.turn([0, 0, 0], 'y', [...P, [r * 0.17, h * 0.87, shade(cloth, 0.8), SKIN.CLOTH]], { sides: 9, squash: 0.84 });
  K.turn([0, h * 0.86, 0], 'y', [[r * 0.2, 0], [r * 0.22, h * 0.03, tie, SKIN.ROPE], [r * 0.2, h * 0.06, tie, SKIN.ROPE]], { sides: 7 });
  K.turn([0, h * 0.91, 0], 'y', [[r * 0.17, 0], [r * 0.4, h * 0.12, shade(cloth, 1.06), SKIN.CLOTH], [r * 0.08, h * 0.08, shade(cloth, 0.7), SKIN.CLOTH]], { sides: 9, squash: 0.7 });
}

/** A spoked wheel standing in the plane across `axis`, its hub at the frame's origin. */
export function wheel(K, { r = 0.42, wide = 0.08, spokes = 8, wood = OAK, tyre = IRON_C, axis = 'z', hub = r * 0.2, solid = false } = {}) {
  const ax = axis === 'z' ? [0, 0, 1] : [1, 0, 0];
  const w = wide / 2;
  const [ri, ro] = [r * 0.8, r - 0.014];
  const n = Math.max(12, spokes * 2);
  K.turn([0, 0, 0], ax, [[ri, -w], [ro, -w, wood, SKIN.WOOD], [r, -w * 0.9, tyre, SKIN.IRON], [r, w * 0.9, tyre, SKIN.IRON], [ro, w, tyre, SKIN.IRON], [ri, w, wood, SKIN.WOOD], [ri, -w, shade(wood, 0.72), SKIN.WOOD]], { sides: n, smooth: false });
  const P = (a, l) => (axis === 'z' ? [Math.cos(a) * l, Math.sin(a) * l, 0] : [0, Math.sin(a) * l, Math.cos(a) * l]);
  if (solid) for (const s of [-1, 1]) K.disc(ax.map((v) => v * s * w * 0.6), ax.map((v) => v * s), ri + 0.01, shade(wood, 0.94), { sides: n, boards: 4, stuff: SKIN.WOOD });
  else for (let k = 0; k < spokes; k++) {
    const a = ((k + 0.25) / spokes) * TAU;
    K.bar(P(a, hub * 0.7), P(a, ri + 0.01), wide * 0.55, r * 0.1, shade(wood, 1.06), { up: ax, to: [0.8, 0.75], stuff: SKIN.WOOD, skip: 'nf' });
  }
  const h = w * 1.7;
  K.turn([0, 0, 0], ax, [[0, -h], [hub * 0.55, -h, IRON_DARK, SKIN.IRON], [hub * 0.8, -h * 0.7, tyre, SKIN.IRON], [hub, -h * 0.3, wood, SKIN.WOOD], [hub, h * 0.3, wood, SKIN.WOOD], [hub * 0.8, h * 0.7, wood, SKIN.WOOD], [hub * 0.55, h, tyre, SKIN.IRON], [0, h, IRON_DARK, SKIN.IRON]], { sides: 8 });
}

/**
 * A fire: tongues that swell, sway and draw out to a point, the tallest in the middle and the rest licking up round it.
 * `tones` runs from their foot to their tip.
 */
export function flame(G, at, h = 0.3, r = h * 0.32, tones = FIRE, { seed = 1, tongues = 3 } = {}) {
  const rows = [[0.5, 0], [0.96, 0.14], [1, 0.3], [0.7, 0.52], [0.34, 0.76], [0, 1]];
  const sides = 5;
  for (let k = 0; k < tongues; k++) {
    const a = k * 2.4 + seed * 1.7;
    const [hh, rr] = k ? [h * (0.74 - k * 0.07 + hash3(k, seed, 1, 648) * 0.12), r * (0.66 - k * 0.03)] : [h, r * (tongues > 1 ? 0.86 : 1)];
    const off = k ? r * 0.62 : 0;
    // It leans out at its foot, back over the heart of the fire above, and its tip whips round.
    const mid = (t) => {
      const l = off * (1 + Math.sin(t * 2.6) * 0.55 - t * 0.7);
      const w = rr * 0.5 * t;
      return [at[0] + Math.cos(a) * l + Math.sin(t * 4.4 + a) * w, at[1] + hh * t, at[2] + Math.sin(a) * l + Math.cos(t * 3.9 + a * 1.3) * w];
    };
    const p = (q, j) => {
      const [m, b] = [mid(rows[q][1]), ((j + q * 0.32) / sides) * TAU + a];
      const e = rows[q][0] * rr * (1 + (j % 2) * 0.16);
      return [m[0] + Math.cos(b) * e, m[1], m[2] + Math.sin(b) * e];
    };
    for (let q = 0; q < 5; q++) {
      const c = tones[Math.min(tones.length - 1, Math.floor(((q + 0.4) / 5) * tones.length))];
      const m = mid((rows[q][1] + rows[q + 1][1]) / 2);
      for (let j = 0; j < sides; j++) {
        const P = q === 4 ? [p(q, j), p(q, j + 1), p(5, 0)] : [p(q, j), p(q, j + 1), p(q + 1, j + 1), p(q + 1, j)];
        const o = P.reduce((v, x) => go(v, x, 1 / P.length), [0, 0, 0]);
        G.face(P, [o[0] - m[0], 0, o[2] - m[2]], j % 2 ? c : shade(c, 1.06));
      }
    }
  }
}

/** A tallow candle with its run wax; the flame goes to `G`. */
export function candle(K, G, at, { h = 0.16, r = 0.028, wax = 0xeee3c4, flameH = 0.07 } = {}) {
  K.turn(at, 'y', [[r * 1.25, 0], [r, h * 0.2, wax, SKIN.BONE], [r * 0.95, h, wax, SKIN.BONE], [r * 0.3, h * 0.97, shade(wax, 1.08), SKIN.BONE]], { sides: 7 });
  if (G) flame(G, [at[0], at[1] + h, at[2]], flameH, flameH * 0.3, [0xffb347, 0xfff0b0], { tongues: 1 });
}

/** A lantern: iron corners, panes lit from within, a hipped cap and a ring. It hangs or stands with its foot at y = 0. */
export function lantern(K, G, { w = 0.24, h = 0.34, metal = IRON_DARK, glass = 0xffd27a, bars = true, cap = metal, ring = true, sides = 4 } = {}) {
  const r = (w / 2) * (sides === 4 ? Math.SQRT2 : 1);
  const spin = sides === 4 ? 0.125 : 0;
  const o = { sides, spin, smooth: false, stuff: SKIN.IRON };
  K.turn([0, 0, 0], 'y', [[0, 0], [r, 0, metal], [r, h * 0.08, metal], [r * 0.82, h * 0.1, metal]], o);
  G.turn([0, 0, 0], 'y', [[r * 0.78, h * 0.09], [r * 0.84, h * 0.7, glass]], o);
  K.turn([0, 0, 0], 'y', [[r * 0.84, h * 0.68], [r * 1.12, h * 0.7, metal], [r * 1.12, h * 0.75, metal], [r * 0.3, h * 0.94, cap], [r * 0.3, h, cap], [0, h * 1.02, cap]], o);
  for (let k = 0; k < sides; k++) {
    const a = (spin + k / sides) * TAU;
    const p = (l, y) => [Math.cos(a) * l, y, Math.sin(a) * l];
    K.bar(p(r * 0.86, h * 0.08), p(r * 0.92, h * 0.7), w * 0.09, w * 0.09, metal, { up: [Math.cos(a), 0, Math.sin(a)], stuff: SKIN.IRON, skip: 'nf' });
    if (bars) {
      const b = ((spin + (k + 1) / sides) * TAU);
      const q = [Math.cos(b) * r * 0.86, h * 0.4, Math.sin(b) * r * 0.86];
      K.bar(p(r * 0.86, h * 0.4), q, w * 0.05, w * 0.05, metal, { stuff: SKIN.IRON, skip: 'nf' });
    }
  }
  if (ring) K.turn([0, h * 1.08, 0], 'z', [[w * 0.1, -0.008], [w * 0.16, -0.008, metal], [w * 0.16, 0.008, metal], [w * 0.1, 0.008, metal], [w * 0.1, -0.008, metal]], { sides: 7, stuff: SKIN.IRON, smooth: false });
}

/** A skull looking along +z, `s` from chin to crown. */
export function skull(K, { s = 0.26, bone = 0xe6dcc4, eyes = null, G = null, jaw = true, horns = 0, horn = 0xcfc09c } = {}) {
  const dark = 0x1c1714;
  K.orb([0, s * 0.62, -s * 0.04], [s * 0.36, s * 0.38, s * 0.44], bone, { rows: 6, sides: 10, stuff: SKIN.BONE });
  K.box(-s * 0.22, s * 0.2, s * 0.02, s * 0.22, s * 0.5, s * 0.36, shade(bone, 0.96), { stuff: SKIN.BONE, skip: 'n' });
  K.box(-s * 0.3, s * 0.38, s * 0.1, s * 0.3, s * 0.5, s * 0.33, bone, { stuff: SKIN.BONE });
  K.bar([-s * 0.27, s * 0.72, s * 0.33], [s * 0.27, s * 0.72, s * 0.33], s * 0.12, s * 0.09, bone, { stuff: SKIN.BONE });
  for (const x of [-1, 1]) {
    K.box(x * s * 0.06, s * 0.5, s * 0.33, x * s * 0.25, s * 0.68, s * 0.385, dark, { stuff: SKIN.DARK });
    if (eyes != null && G) G.box(x * s * 0.11, s * 0.55, s * 0.37, x * s * 0.2, s * 0.64, s * 0.4, eyes);
    if (horns) K.line([[x * s * 0.3, s * 0.78, 0], [x * s * (0.3 + horns * 0.5), s * 0.95, 0.02], [x * s * (0.3 + horns * 0.75), s * (0.95 + horns * 0.5), s * 0.1]], (t) => s * 0.1 * (1 - t * 0.9) + 0.004, horn, { stuff: SKIN.BONE });
  }
  K.tri?.([-s * 0.05, s * 0.36, s * 0.365], [s * 0.05, s * 0.36, s * 0.365], [0, s * 0.48, s * 0.365], [0, 0, 1], dark, [1, 1, 1]);
  if (jaw) K.box(-s * 0.2, 0, s * 0.04, s * 0.2, s * 0.13, s * 0.34, shade(bone, 0.92), { stuff: SKIN.BONE, keep: true, skip: '' });
  for (let k = 0; k < 5; k++) K.box(-s * 0.18 + k * s * 0.076, s * 0.12, s * 0.33, -s * 0.13 + k * s * 0.076, s * 0.2, s * 0.355, shade(bone, 1.1), { stuff: SKIN.BONE });
}

/** A sword standing on its pommel's axis: hilt at y = 0, blade going down when `down`, up when not. */
export function sword(K, { len = 1.1, blade = 0xc4cad4, hilt = BRASS_C, grip = 0x5a3822, wide = 0.075, gem = null } = {}) {
  const g = len * 0.2;
  K.orb([0, 0, 0], g * 0.16, hilt, { rows: 4, sides: 7, stuff: SKIN.BRASS });
  K.rod([0, g * 0.1, 0], [0, g, 0], [0.018, 0.022], grip, { sides: 6, stuff: SKIN.LEATHER, ends: '' });
  K.bar([-len * 0.13, g, 0], [len * 0.13, g, 0], 0.035, 0.04, hilt, { stuff: SKIN.BRASS });
  if (gem != null) K.orb([0, g, 0.02], 0.022, gem, { rows: 3, sides: 6, stuff: SKIN.ICE });
  const [y0, y1, y2] = [g + 0.02, len * 0.88, len];
  const w = wide / 2;
  const t = 0.012;
  K.next();
  K.of(SKIN.IRON, [0, 1, 0]);
  for (const s of [-1, 1]) {
    for (const x of [-1, 1]) K.face([[0, y0, s * t], [x * w, y0, 0], [x * w * 0.8, y1, 0], [0, y1, s * t * 0.8]], [x * 0.35, 0, s], shade(blade, x > 0 ? 1.06 : 0.9), { rims: [0, 1, 0, 0] });
    for (const x of [-1, 1]) K.face([[0, y1, s * t * 0.8], [x * w * 0.8, y1, 0], [0, y2, 0]], [x * 0.35, 0, s], shade(blade, x > 0 ? 1.06 : 0.9), { rims: [0, 1, 0] });
  }
  K.of();
}

/** A round shield facing +z: boards or paint, an iron rim, a boss. `paint(k)` tones its boards. */
export function shield(K, { r = 0.34, paint = 0xa03c30, rim = IRON_C, boss = BRASS_C, boards = 6, badge = null, sides = 16 } = {}) {
  K.disc([0, 0, 0.02], 'z', r * 0.96, paint, { sides, boards, stuff: SKIN.WOOD, turn: Math.PI / 2 });
  K.disc([0, 0, -0.012], [0, 0, -1], r * 0.96, 0x7a5232, { sides, boards: 4, stuff: SKIN.WOOD });
  K.turn([0, 0, 0], 'z', [[r * 0.9, -0.018], [r, -0.012, rim], [r, 0.026, rim], [r * 0.9, 0.034, rim], [r * 0.88, 0.02, rim]], { sides, stuff: SKIN.IRON });
  if (badge != null) {
    K.box(-r * 0.6, -r * 0.09, 0.02, r * 0.6, r * 0.09, 0.03, badge, { stuff: SKIN.WOOD, skip: 'd' });
    K.box(-r * 0.09, -r * 0.6, 0.02, r * 0.09, r * 0.6, 0.032, badge, { stuff: SKIN.WOOD, skip: 'd' });
  }
  K.turn([0, 0, 0], 'z', [[r * 0.27, 0.022], [r * 0.26, 0.036, boss], [r * 0.17, 0.066, boss], [0, 0.085, boss]], { sides: 10, stuff: SKIN.BRASS });
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * TAU;
    K.box(Math.cos(a) * r * 0.94 - 0.012, Math.sin(a) * r * 0.94 - 0.012, 0.03, Math.cos(a) * r * 0.94 + 0.012, Math.sin(a) * r * 0.94 + 0.012, 0.042, shade(rim, 1.4), { stuff: SKIN.IRON });
  }
}

/** A kite shield facing +z, its top at y = h. */
export function kite(K, { w = 0.5, h = 0.72, paint = 0x3c6fae, rim = BRASS_C, badge = null } = {}) {
  const x = w / 2;
  const L = [[0, 0], [x * 0.62, h * 0.24], [x * 0.96, h * 0.56], [x, h], [0, h * 1.04], [-x, h], [-x * 0.96, h * 0.56], [-x * 0.62, h * 0.24]];
  const at = (k, q, z) => [L[k][0] * q, h * 0.55 + (L[k][1] - h * 0.55) * q, z];
  const m = [0, h * 0.6, 0.07];
  K.next();
  for (let k = 0; k < 8; k++) {
    const j = (k + 1) % 8;
    const out = [L[k][0] + L[j][0], 0, w * 1.6];
    K.of(SKIN.WOOD, [0, 1, 0]).face([at(k, 0.88, 0.03), at(j, 0.88, 0.03), m], out, shade(val(paint, k), k < 4 ? 1.04 : 0.94));
    K.of(SKIN.IRON).face([at(k, 1, 0.012), at(j, 1, 0.012), at(j, 0.88, 0.042), at(k, 0.88, 0.042)], out, rim, { rims: [1, 0, 1, 0] });
    K.face([at(k, 1, 0.012), at(j, 1, 0.012), at(j, 1, -0.012), at(k, 1, -0.012)], [L[k][0] + L[j][0], L[k][1] + L[j][1] - h, 0], rim);
    K.of(SKIN.WOOD, [0, 1, 0]).face([at(k, 1, -0.012), at(j, 1, -0.012), [0, h * 0.6, 0.03]], [0, 0, -1], 0x7a5232);
  }
  K.of();
  if (badge != null) {
    K.box(-w * 0.055, h * 0.24, 0.05, w * 0.055, h * 0.92, 0.082, badge, { stuff: SKIN.BRASS });
    K.box(-w * 0.27, h * 0.62, 0.04, w * 0.27, h * 0.72, 0.084, badge, { stuff: SKIN.BRASS });
  }
}
const val = (v, ...a) => (typeof v === 'function' ? v(...a) : v);

/**
 * A hanging banner in the plane z = 0, facing +z, its top at y = 0 and its middle at x = 0: a pole along the top, cloth in
 * folds, a border, a `badge(K, z)` of its own and a cut hem ('swallow', 'point', 'fringe', 'torn' or 'flat').
 */
export function banner(K, { w = 0.8, h = 1.6, color = 0xa8322e, trim = BRASS_C, hem = 'swallow', badge = null, pole = OAK_DARK, seed = 1, nu = 8, nv = 7, wave = 0.045, stripes = null, tip = BRASS_C, poleR = 0.025 } = {}) {
  if (pole != null) {
    K.rod([-w * 0.6, 0.02, 0], [w * 0.6, 0.02, 0], poleR, pole, { sides: 6, stuff: SKIN.WOOD });
    for (const s of [-1, 1]) K.orb([s * w * 0.61, 0.02, 0], poleR * 1.7, tip, { rows: 4, sides: 7, stuff: SKIN.BRASS });
    for (let k = 0; k < 5; k++) K.box((k / 4 - 0.5) * w * 0.92 - 0.02, -0.02, -poleR - 0.006, (k / 4 - 0.5) * w * 0.92 + 0.02, 0.05, poleR + 0.006, shade(color, 0.82), { stuff: SKIN.CLOTH });
  }
  const cut = (i) => {
    const t = i / nu;
    if (hem === 'swallow') return -Math.abs(1 - Math.abs(t * 2 - 1)) * h * 0.16;
    if (hem === 'point') return (1 - Math.abs(t * 2 - 1)) * h * 0.18 - h * 0.1;
    if (hem === 'torn') return (hash3(i, seed, 1, 643) - 0.6) * h * 0.24;
    return 0;
  };
  const z = (x, y) => Math.sin(x * 9 + seed) * wave * (0.25 + (y / h) * 0.75) + Math.sin(y * 4 + seed * 2) * wave * 0.6 * (y / h);
  const at = (i, j) => {
    const x = (i / nu - 0.5) * w;
    const y = (j / nv) * (h + cut(i));
    return [x * (1 - 0.03 * (y / h)), -y, z(x, y)];
  };
  const border = (i, j) => i === 0 || i === nu - 1 || (hem !== 'torn' && j === nv - 1) || j === 0;
  K.cloth(nu, nv, at, (i, j) => (stripes ? stripes(i, j) : trim != null && border(i, j) ? trim : color), { seams: true, out: [0, 0, 1] });
  if (hem === 'fringe') for (let k = 0; k < nu * 2; k++) {
    const x = ((k + 0.5) / (nu * 2) - 0.5) * w * 0.97;
    K.bar([x, -h, z(x, h)], [x, -h - h * 0.05, z(x, h) + 0.004], w / nu / 3, 0.012, trim, { stuff: SKIN.ROPE });
  }
  if (badge) badge(K, (x, y) => z(x, y) + 0.014);
}

/** A pennant from a pole at x = 0 flying to +x, its top at y = 0. */
export function pennant(K, { len = 0.8, h = 0.45, color = 0xa8322e, trim = null, seed = 1, nu = 7, fork = false, wave = 0.07 } = {}) {
  const at = (i, j) => {
    const t = i / nu;
    const hh = fork ? h : h * (1 - t * 0.92);
    const notch = fork && i === nu && j === 1 ? -len * 0.22 : 0;
    return [t * len + notch, -h * 0.5 + (0.5 - j / 2) * hh - t * t * len * 0.1, Math.sin(t * 7 + seed) * wave * t];
  };
  K.cloth(nu, 2, at, (i, j) => (trim != null && (i === 0 || (i % 3 === 2 && !fork)) ? trim : shade(color, j ? 0.94 : 1.04)), { out: [0, 0, 1], along: 'u', seams: false });
}

/** A coil of rope lying at y = 0. */
export function ropeCoil(K, { r = 0.3, turns = 4, layers = 2, thick = 0.04, color = ROPE_C, tail = true } = {}) {
  for (let l = 0; l < layers; l++) for (let k = 0; k < turns - l; k++) {
    const rr = r - k * thick * 1.7 - l * thick * 0.6;
    if (rr < thick) break;
    const n = 14;
    const y = thick * 0.9 + l * thick * 1.6;
    K.line(Array.from({ length: n + 1 }, (_, j) => [Math.cos((j / n) * TAU + k + l) * rr, y + Math.sin(j * 2.3 + k) * thick * 0.12, Math.sin((j / n) * TAU + k + l) * rr]), thick, shade(color, 0.92 + hash3(k, l, K.seed, 644) * 0.16), { ends: false, sides: 5 });
  }
  if (tail) K.line([[r * 0.95, thick, 0], [r * 1.3, thick, r * 0.25], [r * 1.5, thick, r * 0.05], [r * 1.75, thick, r * 0.2]], thick, color, { sides: 5 });
}

/** A heap of round things (fruit, coins, coals, shot) over an area; `one(K, p, r, k)` can draw each its own way. */
export function heap(K, { w = 0.6, d = 0.4, r = 0.06, tones, layers = 1, stuff = SKIN.LEAF, one = null, y = 0, seed = 1 } = {}) {
  for (let l = 0; l < layers; l++) {
    const [nx, nz] = [Math.max(1, Math.round((w - l * r * 2) / (r * 2.05))), Math.max(1, Math.round((d - l * r * 2) / (r * 2.05)))];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const k = i * 31 + j * 7 + l;
      const q = (n) => hash3(i, j * 3 + l, seed + n, 645) - 0.5;
      const p = [((i + 0.5) / nx - 0.5) * (w - l * r * 2) + q(1) * r * 0.6, y + r * 0.9 + l * r * 1.5 + q(2) * r * 0.3, ((j + 0.5) / nz - 0.5) * (d - l * r * 2) + q(3) * r * 0.6];
      const c = tones[Math.floor((q(4) + 0.5) * tones.length) % tones.length];
      if (one) one(K, p, r, k, c);
      else K.orb(p, r * (0.92 + q(5) * 0.24), c, { rows: 3, sides: 6, stuff });
    }
  }
}

/** A stone or bronze person, `h` tall, facing +z, on y = 0. The pose is told by hands and head; robes hide the legs. */
export function figure(K, { h = 1.8, skin = 0xb9b6ae, cloth = shade(skin, 0.96), stuff = SKIN.STONE, robe = false, hands = [[-0.3, 0.8, 0.16], [0.3, 0.8, 0.16]], hair = shade(skin, 0.86), helm = null, beard = false, cape = null, belt = null, wide = 1, crown = null, head = 1 } = {}) {
  const u = h / 1.8;
  const S = (p) => [p[0] * u * wide, p[1] * u, p[2] * u];
  const T = (o, prof, o2 = {}) => K.turn(S(o), 'y', prof.map(([r, y, c]) => [r * u * wide, y * u, c ?? cloth, stuff]), { sides: 10, ...o2 });
  if (robe) T([0, 0, 0], [[0.3, 0], [0.27, 0.25], [0.22, 0.6], [0.17, 0.98]], { squash: 0.78 });
  else {
    for (const x of [-1, 1]) {
      const L = (a, b, r, c) => K.rod(S(a), S(b), [r[0] * u, r[1] * u], c, { sides: 7, stuff, ends: '' });
      L([x * 0.11, 0.06, 0.0], [x * 0.105, 0.5, 0.03], [0.062, 0.085], shade(skin, 0.94));
      L([x * 0.105, 0.48, 0.03], [x * 0.09, 0.94, 0], [0.085, 0.11], shade(skin, 0.98));
      K.box(...S([x * 0.11 - 0.06, 0, -0.08]), ...S([x * 0.11 + 0.06, 0.09, 0.18]), shade(skin, 0.9), { stuff });
    }
    T([0, 0, 0], [[0.23, 0.66], [0.2, 0.8], [0.17, 0.98]], { squash: 0.78 });
  }
  T([0, 0, 0], [[0.17, 0.96], [0.2, 1.12], [0.235, 1.32], [0.2, 1.43], [0.07, 1.48]], { squash: 0.66 });
  if (belt != null) T([0, 0, 0], [[0.18, 0.94], [0.19, 0.95, belt], [0.19, 1.01, belt], [0.18, 1.02, belt]], { squash: 0.8 });
  // Arms: shoulder, elbow, hand.
  hands.forEach((H, i) => {
    const x = i ? 1 : -1;
    const a = [x * 0.23, 1.36, 0];
    const m = [(a[0] + H[0]) / 2 + x * 0.09, (a[1] + H[1]) / 2 - 0.05, (a[2] + H[2]) / 2 - 0.05];
    const A = (p, q, r) => K.rod(S(p), S(q), [r[0] * u, r[1] * u], cloth, { sides: 7, stuff, ends: '' });
    K.orb(S(a), 0.085 * u, cloth, { rows: 4, sides: 8, stuff });
    A(a, m, [0.075, 0.06]);
    A(m, H, [0.062, 0.048]);
    K.orb(S(H), 0.055 * u, skin, { rows: 4, sides: 6, stuff });
  });
  const y = 1.62;
  const q = head;
  T([0, 0, 0], [[0.062, 1.44], [0.058, 1.54, skin]], {});
  K.orb(S([0, y, 0.01]), [0.095 * u * q, 0.125 * u * q, 0.11 * u * q], skin, { rows: 6, sides: 9, stuff });
  K.bar(S([0, y + 0.01, 0.11 * q]), S([0, y - 0.035, 0.135 * q]), 0.022 * u, 0.02 * u, shade(skin, 1.04), { stuff });
  for (const x of [-1, 1]) K.box(...S([x * 0.022, y + 0.005, 0.098 * q]), ...S([x * 0.055, y + 0.025, 0.108 * q]), shade(skin, 0.5), { stuff });
  if (helm != null) {
    T([0, 0, 0.005], [[0.125 * q, y + 0.0], [0.13 * q, y + 0.03, helm], [0.115 * q, y + 0.1, helm], [0.07 * q, y + 0.17, helm], [0, y + 0.2, helm]], {});
    K.bar(S([0, y + 0.02, 0.13 * q]), S([0, y - 0.06, 0.135 * q]), 0.03 * u, 0.02 * u, helm, { stuff });
  } else T([0, 0, -0.012], [[0.115 * q, y - 0.03], [0.12 * q, y + 0.05, hair], [0.09 * q, y + 0.12, hair], [0, y + 0.145, hair]], {});
  if (crown != null) for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU;
    K.bar(S([Math.cos(a) * 0.115 * q, y + 0.07, Math.sin(a) * 0.115 * q]), S([Math.cos(a) * 0.13 * q, y + 0.19, Math.sin(a) * 0.13 * q]), 0.05 * u, 0.02 * u, crown, { up: [Math.cos(a), 0, Math.sin(a)], to: [0.3, 1], stuff: SKIN.BRASS });
  }
  if (beard) K.turn(S([0, 0, 0.05]), 'y', [[0.02, (y - 0.42) * u], [0.09 * u, (y - 0.2) * u, hair, stuff], [0.1 * u, (y - 0.05) * u, hair, stuff], [0.05 * u, y * u, hair, stuff]], { sides: 8, squash: 0.6 });
  if (cape != null) K.cloth(6, 6, (i, j) => {
    const t = j / 6;
    const a = (i / 6 - 0.5) * (1.5 + t * 0.7);
    const r = 0.2 + t * 0.14 + Math.sin(i * 2.4) * 0.018 * t;
    return S([Math.sin(a) * r, 1.42 - t * 1.32, -Math.cos(a) * r * 0.8]);
  }, cape, { stuff, out: [0, 0, -1] });
}

/** A square plinth in two or three steps, its top at y = h. */
export function plinth(K, { w = 1, h = 0.5, stone = 0xa9a59b, stuff = SKIN.STONE, steps = 3, d = w } = {}) {
  const e = w * 0.08;
  const y = [0, h * 0.3, h * 0.82, h];
  K.of(stuff);
  K.box(-w / 2, 0, -d / 2, w / 2, y[1], d / 2, stone);
  K.box(-w / 2 + e, y[1], -d / 2 + e, w / 2 - e, y[2], d / 2 - e, shade(stone, 1.05), { skip: 'n' });
  if (steps > 2) K.box(-w / 2 + e * 0.4, y[2], -d / 2 + e * 0.4, w / 2 - e * 0.4, y[3], d / 2 - e * 0.4, stone);
  else K.box(-w / 2 + e, y[2], -d / 2 + e, w / 2 - e, y[3], d / 2 - e, stone);
  K.of();
}

/** A round column with a base and a capital; `drums` parts its shaft, `flutes` cuts it. */
export function column(K, { r = 0.3, h = 3, stone = 0xcfc8b8, stuff = SKIN.STONE, drums = 4, flutes = 0, base = true, cap = true, band = null, sides = 12, broken = null } = {}) {
  const [b, c] = [base ? r * 0.55 : 0, cap ? r * 0.7 : 0];
  K.of(stuff);
  if (base) {
    K.box(-r * 1.35, 0, -r * 1.35, r * 1.35, b * 0.5, r * 1.35, shade(stone, 0.95));
    K.turn([0, b * 0.5, 0], 'y', [[r * 1.25, 0], [r * 1.28, b * 0.16, stone], [r * 1.22, b * 0.32, stone], [r * 1.02, b * 0.5, stone]], { sides });
  }
  const top = broken ?? h - c;
  const H = top - b;
  const n = Math.max(1, Math.round((drums * H) / (h - b - c)));
  for (let k = 0; k < n; k++) {
    const [y0, y1] = [b + (H * k) / n, b + (H * (k + 1)) / n];
    const q = (y) => r * (1 - 0.12 * ((y - b) / (h - b - c)) ** 1.6);
    const g = drums > 1 ? 0.012 : 0;
    const P = [[q(y0) - g, y0], [q(y0), y0 + g + 0.001, stone], [q(y1), y1 - g - 0.001, stone], [q(y1) - g, y1, stone]];
    if (!flutes) K.turn([0, 0, 0], 'y', P, { sides, vary: false });
    else {
      // Fluted: narrow hollows between sharp ridges.
      K.next();
      for (let j = 0; j < flutes; j++) {
        const [a0, a1, a2] = [j, j + 0.5, j + 1].map((v) => (v / flutes) * TAU);
        const p = (a, rr, y) => [Math.cos(a) * rr, y, Math.sin(a) * rr];
        const d = 0.9;
        for (const [s, e, rs, re] of [[a0, a1, 1, d], [a1, a2, d, 1]]) K.face([p(s, q(y0) * rs, y0), p(e, q(y0) * re, y0), p(e, q(y1) * re, y1), p(s, q(y1) * rs, y1)], [Math.cos((s + e) / 2), 0, Math.sin((s + e) / 2)], stone, { rims: [k ? -1 : 0, rs > re ? 0 : 1, k < n - 1 ? -1 : 0, rs > re ? 1 : 0], tones: [rs === 1 ? 1.04 : 0.8, re === 1 ? 1.04 : 0.8, re === 1 ? 1.04 : 0.8, rs === 1 ? 1.04 : 0.8] });
      }
    }
  }
  if (band != null) K.turn([0, b + H * 0.86, 0], 'y', [[r * 0.94, 0], [r * 1.05, 0.02, band, SKIN.BRASS], [r * 1.05, r * 0.28, band, SKIN.BRASS], [r * 0.92, r * 0.3 + 0.02, band, SKIN.BRASS]], { sides });
  if (broken != null) {
    const rr = r * 0.95;
    for (let k = 0; k < 5; k++) {
      const a = k * 1.4;
      K.chunk([Math.cos(a) * rr * 0.45, top + 0.02, Math.sin(a) * rr * 0.45], [rr * 0.6, r * (0.2 + hash3(k, 1, K.seed, 646) * 0.6), rr * 0.6], shade(stone, 0.96 + k * 0.02), { n: 7, seed: k + K.seed, under: 0.4 });
    }
  } else if (cap) {
    K.turn([0, top, 0], 'y', [[r * 0.88, 0], [r * 1.0, c * 0.12, stone], [r * 0.92, c * 0.2, stone], [r * 1.25, c * 0.68, stone]], { sides });
    K.box(-r * 1.4, h - c * 0.36, -r * 1.4, r * 1.4, h, r * 1.4, shade(stone, 1.03));
  }
  K.of();
}

/** An iron bowl on legs or a stem, its coals heaped and its fire in `G`. The rim is at y = h. */
export function brazier(K, G, { h = 0.9, r = 0.3, metal = IRON_DARK, legs = 3, fire = FIRE, flameH = r * 1.5, coals = [0x2a2322, 0x3a2a24, 0xc24a18] } = {}) {
  const b = r * 0.8;
  K.turn([0, h - b, 0], 'y', [[0, 0], [r * 0.5, b * 0.08, metal], [r * 0.86, b * 0.45, metal], [r, b, metal], [r * 1.06, b, shade(metal, 1.3)], [r * 1.06, b * 0.84, metal], [r * 1.0, b * 0.8, metal]], { sides: 10, stuff: SKIN.IRON });
  K.turn([0, h - b, 0], 'y', [[r * 0.97, b], [r * 0.84, b * 0.7, shade(metal, 0.6)], [0, b * 0.62, 0x241c1a, SKIN.DARK]], { sides: 10, stuff: SKIN.IRON, inside: true });
  if (legs === 1) {
    K.turn([0, 0, 0], 'y', [[r * 0.75, 0], [r * 0.7, h * 0.06, metal], [r * 0.2, h * 0.14, metal], [r * 0.14, h * 0.4, metal], [r * 0.24, h * 0.44, shade(metal, 1.2)], [r * 0.14, h * 0.48, metal], [r * 0.3, h - b, metal]], { sides: 8, stuff: SKIN.IRON });
  } else for (let k = 0; k < legs; k++) {
    const a = (k / legs) * TAU + 0.5;
    const p = (l, y) => [Math.cos(a) * l, y, Math.sin(a) * l];
    K.bar(p(r * 1.05, 0), p(r * 0.72, h - b * 0.5), r * 0.13, r * 0.13, metal, { up: [Math.cos(a), 0, Math.sin(a)], stuff: SKIN.IRON });
    const c = ((k + 1) / legs) * TAU + 0.5;
    K.bar(p(r * 0.95, h * 0.28), [Math.cos(c) * r * 0.95, h * 0.28, Math.sin(c) * r * 0.95], r * 0.07, r * 0.07, metal, { stuff: SKIN.IRON });
  }
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4;
    const l = r * 0.75 * Math.sqrt((k + 0.4) / 9);
    const hot = k % 3 === 0 && G;
    (hot ? G : K).chunk([Math.cos(a) * l, h - b * 0.22 + (1 - l / r) * b * 0.24, Math.sin(a) * l], r * 0.22, hot ? coals[2] : coals[k % 2], { n: 6, seed: k + K.seed, stuff: SKIN.DARK });
  }
  if (G && flameH) flame(G, [0, h - b * 0.1, 0], flameH, r * 0.52, fire, { seed: K.seed, tongues: 4 });
}

/** A turned pot: `form` picks a jar, a bowl or a bottle. Two bands of slip, a rolled lip, a dark mouth. */
export function pot(K, { h = 0.8, r = 0.35, clay = 0xa5623a, form = 0, slip = shade(clay, 0.66), stuff = SKIN.CLAY, sides = 14 } = {}) {
  const F = [
    [[0.5, 0], [0.66, 0.08], [0.94, 0.3], [1, 0.45], [0.92, 0.64], [0.62, 0.82], [0.5, 0.88], [0.56, 0.95], [0.66, 0.98], [0.62, 1], [0.5, 0.97], [0.42, 0.86]],
    [[0.62, 0], [0.8, 0.12], [1, 0.36], [0.94, 0.5], [0.66, 0.66], [0.52, 0.76], [0.6, 0.9], [0.8, 0.98], [0.76, 1], [0.56, 0.94], [0.42, 0.78]],
    [[0.5, 0], [0.74, 0.1], [0.98, 0.32], [0.96, 0.46], [0.7, 0.62], [0.42, 0.74], [0.38, 0.88], [0.56, 0.97], [0.58, 1], [0.44, 0.98], [0.3, 0.86]],
  ][form % 3];
  const n = F.length;
  K.turn([0, 0, 0], 'y', F.map(([a, b], k) => [a * r, b * h, k === 3 || k === 5 ? slip : k > n - 3 ? shade(clay, 0.42) : k > n - 5 ? shade(clay, 1.12) : clay, stuff]), { sides });
  K.disc([0, F[n - 1][1] * h, 0], 'y', F[n - 1][0] * r, 0x1d1512, { sides, stuff: SKIN.DARK });
}

/** A bucket of staves with two hoops and a bail. */
export function bucket(K, { r = 0.16, h = 0.26, wood = OAK, fill = null, bail = true } = {}) {
  K.turn([0, 0, 0], 'y', [[r * 0.8, 0], [r, h, wood, SKIN.WOOD], [r - 0.02, h, shade(wood, 1.15), SKIN.END], [r * 0.82, h * 0.2, shade(wood, 0.6), SKIN.WOOD]], { sides: 10, staves: true, grain: 'along' });
  for (const t of [0.2, 0.8]) K.turn([0, 0, 0], 'y', [[r * (0.8 + 0.2 * t) - 0.004, h * t - 0.014], [r * (0.8 + 0.2 * t) + 0.008, h * t - 0.014, IRON_C], [r * (0.8 + 0.2 * t) + 0.008, h * t + 0.014, IRON_C]], { sides: 10, stuff: SKIN.IRON, smooth: false });
  K.disc([0, fill != null ? h * 0.78 : h * 0.22, 0], 'y', r * (fill != null ? 0.95 : 0.8), fill ?? shade(wood, 0.55), { sides: 10, stuff: fill != null ? SKIN.BARE : SKIN.WOOD });
  if (bail) K.line(Array.from({ length: 9 }, (_, k) => [Math.cos((k / 8) * Math.PI) * r, h + Math.sin((k / 8) * Math.PI) * r * 0.9, 0]), 0.008, IRON_DARK, { sides: 4, stuff: SKIN.IRON });
}

/** A bench or table of boards on trestles: `w` long (x), `d` deep, its top at y = h. */
export function table(K, { w = 1.6, d = 0.7, h = 0.75, wood = OAK, thick = 0.06, boards = Math.max(2, Math.round(d / 0.17)), leg = 0.09, trestle = true, stretcher = true } = {}) {
  K.boards([-w / 2, h, d / 2], [w, 0, 0], [0, 0, -d], boards, thick, (k) => shade(wood, 1 + (hash3(k, 2, K.seed, 647) - 0.5) * 0.14), { ragged: 0.02 });
  const x = w / 2 - Math.max(0.12, w * 0.1);
  const y = h - thick;
  for (const s of [-1, 1]) {
    if (trestle && d > 0.35) {
      for (const q of [-1, 1]) K.bar([s * x, 0, q * d * 0.42], [s * x, y, q * d * 0.2], leg, leg * 0.8, shade(wood, 0.8), { up: [1, 0, 0], stuff: SKIN.WOOD });
      K.bar([s * x, y - leg * 0.4, -d * 0.42], [s * x, y - leg * 0.4, d * 0.42], leg, leg * 0.8, shade(wood, 0.86), { stuff: SKIN.WOOD });
      K.bar([s * x, h * 0.32, -d * 0.35], [s * x, h * 0.32, d * 0.35], leg * 0.7, leg * 0.7, shade(wood, 0.76), { stuff: SKIN.WOOD });
    } else for (const q of d > 0.3 ? [-1, 1] : [0]) K.box(s * x - leg / 2, 0, q * (d / 2 - leg * 0.8) - leg / 2, s * x + leg / 2, y, q * (d / 2 - leg * 0.8) + leg / 2, shade(wood, 0.8), { stuff: SKIN.WOOD });
  }
  if (stretcher) K.bar([-x, h * 0.32, 0], [x, h * 0.32, 0], leg * 0.7, leg * 0.8, shade(wood, 0.76), { stuff: SKIN.WOOD });
}

/** A bound book lying flat, or standing with `up`. */
export function book(K, { w = 0.16, h = 0.22, t = 0.045, cover = 0x7a2e34, page = 0xe9dfc4 } = {}) {
  K.box(-w / 2, 0, -h / 2, w / 2, t * 0.16, h / 2, cover, { stuff: SKIN.LEATHER });
  K.box(-w / 2 + 0.006, t * 0.16, -h / 2 + 0.008, w / 2 - 0.01, t * 0.84, h / 2 - 0.008, page, { stuff: SKIN.PLASTER, skip: 'nf' });
  K.box(-w / 2, t * 0.84, -h / 2, w / 2, t, h / 2, shade(cover, 1.08), { stuff: SKIN.LEATHER });
  K.box(-w / 2 - 0.008, 0, -h / 2, -w / 2 + 0.006, t, h / 2, shade(cover, 0.82), { stuff: SKIN.LEATHER });
}

/** An anvil on y = 0, its horn to +x. */
export function anvil(K, { w = 0.8, h = 0.42, metal = 0x565b66, face = 0x8d939e } = {}) {
  K.of(SKIN.IRON);
  const q = w * 0.2;
  K.hexa([[-q * 1.25, 0, -q * 0.75], [q * 1.25, 0, -q * 0.75], [q * 1.25, 0, q * 0.75], [-q * 1.25, 0, q * 0.75], [-q * 1.1, h * 0.2, -q * 0.62], [q * 1.1, h * 0.2, -q * 0.62], [q * 1.1, h * 0.2, q * 0.62], [-q * 1.1, h * 0.2, q * 0.62]], metal);
  K.hexa([[-q * 0.85, h * 0.2, -q * 0.5], [q * 0.85, h * 0.2, -q * 0.5], [q * 0.85, h * 0.2, q * 0.5], [-q * 0.85, h * 0.2, q * 0.5], [-q * 0.6, h * 0.5, -q * 0.36], [q * 0.6, h * 0.5, -q * 0.36], [q * 0.6, h * 0.5, q * 0.36], [-q * 0.6, h * 0.5, q * 0.36]], shade(metal, 0.92), { skip: 'n' });
  K.hexa([[-q * 0.6, h * 0.5, -q * 0.36], [q * 0.6, h * 0.5, -q * 0.36], [q * 0.6, h * 0.5, q * 0.36], [-q * 0.6, h * 0.5, q * 0.36], [-q * 1.5, h * 0.7, -q * 0.6], [q * 1.2, h * 0.7, -q * 0.6], [q * 1.2, h * 0.7, q * 0.6], [-q * 1.5, h * 0.7, q * 0.6]], metal, { skip: 'n' });
  K.box(-q * 1.9, h * 0.7, -q * 0.6, q * 1.2, h, q * 0.6, metal, { skip: 'f' });
  K.box(-q * 1.9, h * 0.97, -q * 0.6, q * 1.2, h, q * 0.6, face);
  // The horn.
  K.turn([q * 1.2, h * 0.84, 0], 'x', [[h * 0.15, 0], [h * 0.13, w * 0.14, metal], [h * 0.07, w * 0.27, metal], [0, w * 0.34, face]], { sides: 8, stuff: SKIN.IRON });
  K.box(-q * 1.7, h + 0.001, -q * 0.16, -q * 1.4, h + 0.003, q * 0.16, 0x1c1c20, { stuff: SKIN.DARK });
  K.of();
}

/** Points along a sagging line. */
export const sag = (a, b, drop, n = 8) => Array.from({ length: n + 1 }, (_, k) => {
  const t = k / n;
  const p = lerp3(a, b, t);
  return [p[0], p[1] - drop * 4 * t * (1 - t), p[2]];
});

export { go, hash3, lerp3, mix, shade };
