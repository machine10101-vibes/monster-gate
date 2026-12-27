import { hash3, mix, shade } from '../../engine/voxel.js';
import { SKIN, Joiner, pieces } from '../joinery.js';
import { bent, TAU, wrap } from './pieceKit.js';

/** Who sits in the stands of a coliseum: the crowd, the dead of Gravehollow, and the pennants they wave. All look along -z. */

const O = [0, 0, 0];

/**
 * One of the crowd, a metre and a half tall: sitting forward (`pose` 0), arms thrown up (1), or one hand high with a
 * pennant in it (2). `look` is [robe, skin, hat, sash, style].
 */
export function fan([robe, skin, hat, sash, style = 'hair'], pose) {
  const K = new Joiner(11);
  K.foot = 0.62;
  K.of(SKIN.CLOTH);
  // The lap, knees apart under the cloth, feet out in front.
  K.turn([0, 0, 0.04], 'y', [[0.36, 0], [0.35, 0.3, shade(robe, 0.78)], [0.3, 0.56, shade(robe, 0.9)]], { sides: 8 });
  for (const s of [-1, 1]) {
    K.bar([s * 0.15, 0.46, 0.02], [s * 0.18, 0.43, -0.4], 0.24, 0.22, shade(robe, 0.96), { skip: 'n', to: [0.9, 0.86] });
    K.bar([s * 0.18, 0.5, -0.36], [s * 0.18, 0.05, -0.34], 0.2, 0.16, shade(robe, 0.82), { up: [0, 0, -1], skip: 'nf' });
    K.box(s * 0.18 - 0.07, 0, -0.52, s * 0.18 + 0.07, 0.09, -0.28, shade(robe, 0.4), { skip: 'b' });
  }
  K.turn([0, 0, 0.03], 'y', [[0.27, 0.5], [0.29, 0.72, robe], [0.34, 0.95, robe], [0.27, 1.06, shade(robe, 1.08)], [0.1, 1.12, shade(robe, 1.1)]], { sides: 8, squash: 0.72 });
  if (sash != null) {
    K.turn([0, 0, 0.03], 'y', [[0.28, 0.53], [0.32, 0.55, sash], [0.32, 0.63, sash], [0.29, 0.65, sash]], { sides: 8, squash: 0.76 });
    K.of(SKIN.CLOTH, [0.7, -0.7, 0]);
    const over = [[-0.23, 1.0, -0.165], [-0.1, 0.9, -0.236], [0.05, 0.76, -0.226], [0.19, 0.6, -0.205]];
    for (let k = 0; k < 3; k++) { const [a, b] = [over[k], over[k + 1]]; K.face([[a[0] - 0.045, a[1] - 0.045, a[2]], [a[0] + 0.045, a[1] + 0.045, a[2]], [b[0] + 0.045, b[1] + 0.045, b[2]], [b[0] - 0.045, b[1] - 0.045, b[2]]], [0, 0.1, -1], shade(sash, 1.06), { rims: [0, 1, 0, 1] }); }
    K.of(SKIN.CLOTH);
  }
  // The head: brow, nose, eyes, a mouth that is open if they are shouting.
  const y = 1.24;
  K.rod([0, 1.06, 0.03], [0, 1.16, 0.02], 0.07, shade(skin, 0.86), { sides: 5, ends: '' });
  K.orb([0, y, 0], [0.155, 0.19, 0.17], skin, { rows: 4, sides: 8 });
  K.bar([0, y + 0.03, -0.155], [0, y - 0.035, -0.195], 0.04, 0.03, shade(skin, 1.05), { up: [0, 0, -1] });
  const flat = (x0, y0, x1, y1, z, c) => K.face([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, -1], c);
  for (const s of [-1, 1]) flat(s * 0.065 - 0.022, y + 0.02, s * 0.065 + 0.022, y + 0.06, -0.166, 0x1c1614);
  if (pose) flat(-0.045, y - 0.115, 0.045, y - 0.055, -0.158, shade(skin, 0.3));
  else flat(-0.04, y - 0.085, 0.04, y - 0.068, -0.163, shade(skin, 0.55));
  const top = hat ?? shade(skin, 0.94);
  if (style === 'helm' && hat != null) {
    K.turn([0, y, 0], 'y', [[0.165, -0.06], [0.19, 0.0, hat], [0.18, 0.1, hat], [0.1, 0.2, shade(hat, 1.1)], [0, 0.23, shade(hat, 1.1)]], { sides: 8 });
    K.bar([0, y + 0.06, -0.18], [0, y - 0.09, -0.19], 0.04, 0.02, shade(hat, 1.1), { up: [0, 0, -1] });
    K.bar([0, y + 0.18, -0.17], [0, y + 0.28, 0.02], 0.05, 0.14, sash ?? 0xc23b30, { up: [0, 1, 0.4] });
    K.bar([0, y + 0.28, 0.02], [0, y + 0.1, 0.22], 0.05, 0.14, sash ?? 0xc23b30, { up: [0, 0.6, 1] });
  } else if (style === 'hood' && hat != null) {
    // Drawn close, so that only the face comes out of it.
    K.turn([0, y, 0.085], 'y', [[0.17, -0.2], [0.2, -0.06, shade(hat, 0.86)], [0.2, 0.08, hat], [0.12, 0.2, hat], [0, 0.25, hat]], { sides: 9 });
    K.bar([0, y + 0.2, 0.06], [0, y + 0.02, 0.29], 0.16, 0.1, shade(hat, 0.88), { to: [0.2, 0.3] });
  } else if (style === 'brim' && hat != null) {
    K.turn([0, y + 0.08, 0], 'y', [[0.15, -0.02], [0.33, -0.03, shade(hat, 0.86)], [0.33, 0.0, hat], [0.16, 0.03, hat], [0.15, 0.17, hat], [0, 0.2, shade(hat, 1.08)]], { sides: 9 });
    K.bar([0.12, y + 0.12, 0.04], [0.24, y + 0.36, 0.14], 0.06, 0.02, 0xf0e8d0, { to: [0.4, 1] });
  } else {
    K.turn([0, y, 0.015], 'y', [[0.16, -0.03], [0.178, 0.06, shade(top, 0.92)], [0.13, 0.17, top], [0, 0.21, shade(top, 1.08)]], { sides: 8 });
    if (hat != null) K.bar([0, y + 0.08, 0.13], [0, y - 0.16, 0.15], 0.27, 0.1, shade(hat, 0.86), { up: [0, 0, 1] });
  }
  const arm = (s, up) => {
    const [a, b, c] = up ? [[s * 0.31, 0.98, 0.02], [s * 0.42, 1.2, -0.02], [s * 0.42, 1.46, -0.07]] : [[s * 0.31, 0.97, 0.02], [s * 0.39, 0.68, -0.06], [s * 0.26, 0.56, -0.36]];
    K.rod(a, b, [0.095, 0.08], shade(robe, 0.96), { sides: 5, ends: '' });
    K.rod(b, c, [0.085, 0.07], shade(robe, 0.9), { sides: 5, ends: 'f' });
    const d = c.map((v, k) => v + (v - b[k]) * 0.26);
    K.bar(c, d, 0.09, 0.09, skin, { skip: 'n', to: [0.8, 0.8] });
  };
  arm(-1, pose === 1);
  arm(1, pose > 0);
  K.of();
  return pieces(K);
}

/** One of the dead, come to watch: a hood with a light in it, a shroud that goes to rags and then to nothing. */
export function ghost([shroud, light], pose) {
  const K = new Joiner(12);
  K.foot = 1;
  K.vary = 0;
  // Nothing lights them but themselves: each fold carries its own tone, and they brighten toward the head.
  const tone = (t, k = 0) => shade(mix(shroud, light, t), 0.84 + (k % 2) * 0.22);
  const [nu, nv] = [16, 7];
  wrap(K, nu, nv, (i, j) => {
    const a = (i / nu) * TAU;
    const t = j / nv;
    const q = j === nv ? 0.05 : (0.46 - t * 0.2 + Math.sin(t * 5) * 0.03) * (1 + (i % 2 ? 0.1 : -0.04) * (1 - t));
    const y = j ? 0.1 + t * 1.16 : -0.12 + hash3(i, 0, 0, 6) * 0.3 + (i % 2 ? 0.1 : 0);
    return [Math.cos(a) * q, y, Math.sin(a) * q * 0.76 + (1 - t) * 0.12];
  }, (i, j) => tone((j / nv) * 0.52, i), { stuff: SKIN.CLOTH });
  // Rags that have come away from the hem.
  for (let k = 0; k < 4; k++) { const a = k * 1.6 + 0.5; K.cloth(1, 2, (i, j) => [Math.cos(a) * (0.46 + j * 0.06) + (i - 0.5) * 0.09 * (1 - j * 0.45), 0.14 - j * 0.15, Math.sin(a) * 0.4 + j * 0.07], tone(0.06), { out: [Math.cos(a), 0, Math.sin(a)], thin: 0.02 }); }
  // The hood, drawn forward over a face that is not there.
  const hood = [[0.2, 0.26, 1.33, -0.24], [0.26, 0.31, 1.34, -0.1], [0.26, 0.3, 1.35, 0.08], [0.15, 0.17, 1.42, 0.24], [0.002, 0.002, 1.44, 0.36]];
  const H = (i, j, k = 1) => { const a = (i / 10) * TAU; const [w, h, y, z] = hood[j]; return [Math.cos(a) * w * k, y + Math.sin(a) * h * k, z]; };
  wrap(K, 10, 4, H, (i, j) => tone(0.62 + j * 0.05, i), { stuff: SKIN.CLOTH });
  for (let i = 0; i < 10; i++) K.face([H(i, 0), H(i + 1, 0), H(i + 1, 0, 0.76), H(i, 0, 0.76)], [0, 0, -1], mix(shroud, light, 0.9));
  K.face(Array.from({ length: 10 }, (_, i) => { const p = H(i, 0, 0.78); return [p[0], p[1], -0.2]; }), [0, 0, -1], 0x04140f);
  for (const s of [-1, 1]) K.face([[s * 0.03, 1.36, -0.21], [s * 0.12, 1.39, -0.21], [s * 0.1, 1.44, -0.21], [s * 0.04, 1.42, -0.21]], [0, 0, -1], 0xf0fff8);
  if (pose) K.face([[-0.045, 1.18, -0.21], [0.045, 1.18, -0.21], [0.03, 1.28, -0.21], [-0.03, 1.28, -0.21]], [0, 0, -1], 0xc8fff0);
  // Sleeves with long hands of light in them.
  for (const s of [-1, 1]) {
    const way = pose ? bent([s * 0.24, 1.06, 0], [s * 0.58, 1.06, -0.06], [s * 0.54, 1.5, -0.14], 4) : bent([s * 0.24, 1.04, 0], [s * 0.5, 0.86, -0.02], [s * 0.36, 0.62, -0.38], 4);
    K.line(way, (t) => 0.07 + t * 0.08, (t) => tone(0.36 + t * 0.2, Math.round(t * 4)), { sides: 6, stuff: SKIN.CLOTH, ends: '' });
    const [a, b] = [way[3], way[4]];
    K.orb(b, 0.07, mix(shroud, light, 0.85), { rows: 3, sides: 5 });
    for (const q of [-1, 0, 1]) { const e = b.map((v, k) => v + (v - a[k]) * 1.1 + (k === 0 ? q * 0.05 : 0)); K.bar(b, e, 0.035, 0.03, mix(shroud, light, 0.95), { to: [0.3, 0.3], skip: 'n' }); }
  }
  return pieces(K);
}

/** A little pennant on a stick, white so each can be dyed as it is handed out. Its foot is in the hand that holds it. */
export function handPennant() {
  const K = new Joiner(13);
  K.foot = 1;
  K.rod(O, [0, 1.42, 0], 0.022, 0x8a6a48, { sides: 5 });
  K.orb([0, 1.44, 0], 0.045, 0xe8c870, { rows: 3, sides: 5 });
  K.cloth(5, 1, (i, j) => { const t = i / 5; return [0.02 + t * 0.82, 1.36 - j * 0.54 * (1 - t * 0.94) - t * 0.27 + (j ? 0 : 0), Math.sin(t * 6) * 0.07 * t]; }, (i) => (i ? 0xffffff : 0xdcdcdc), { out: [0, 0, 1], along: 'u', thin: 0.01, back: 0.92 });
  return pieces(K);
}

/** What the flags of the stands fly from: a tapered staff four and a half metres tall in a socket, a gilt spearhead on it. */
export function flagstaff(color) {
  const K = new Joiner(14);
  K.turn(O, 'y', [[0.17, 0], [0.17, 0.12, 0x5a5e68], [0.12, 0.2, 0x6a6e78], [0.12, 0.42, 0x5a5e68], [0.085, 0.46, 0x6a6e78]], { sides: 8, stuff: SKIN.IRON });
  K.rod([0, 0.4, 0], [0, 4.34, 0], [0.08, 0.055], color, { sides: 7, stuff: SKIN.WOOD, ends: '' });
  for (const y of [2.86, 4.18]) K.turn([0, y, 0], 'y', [[0.06, 0], [0.09, 0.02, 0xd8a840], [0.09, 0.07, 0xd8a840], [0.06, 0.09, 0xd8a840]], { sides: 7, stuff: SKIN.BRASS });
  K.turn([0, 4.32, 0], 'y', [[0.055, 0], [0.12, 0.07, 0xe0ac3c], [0.05, 0.15, 0xe0ac3c], [0.1, 0.24, 0xe8bd52], [0, 0.56, 0xf0ce70]], { sides: 6, stuff: SKIN.BRASS, squash: 0.55 });
  return pieces(K);
}
