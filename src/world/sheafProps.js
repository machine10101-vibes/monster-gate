import { GRIM as C } from '../data/grimthresh.js';
import { clamp, hash3, mix, shade } from '../engine/voxel.js';
import { vnoise } from '../data/denPlans.js';
import { bucket, flame, pieces, rubble, trio } from './dwarfKit.js';
import { SKIN } from './joinery.js';
import { go, lerp3, sub, unit } from './cutKit.js';
import { TAU, UP, along, limb, pick, polar, ribbon, shell } from './formKit.js';
import { candle, ropeCoil, wheel } from './furnish.js';
import { bale, lean, pitchfork, rake } from './stableKit.js';
import { basket, thatchSlope } from './tribeKit.js';
import {
  CORN, FIELD, G_GREEN, G_ORANGE, G_PALE, IRON, MUSTARD, OAK, PALE, RED, STRAW, WICKER, both, cob, cornStalk, crow, dolly, ear,
  flail, gourd, grain, hungSheaf, husk, lamp, patchy, plait, sackAt, scythe, sheaf, sickle, splinters, strap, strewn, timber, titheBanner,
} from './sheafKit.js';

/**
 * The furniture of the hall under the burned tithe barn, and the barn itself in Hollin Fields: burned frames hung with
 * the harvest, the tithe carts, bales, sacks and gourds that never left, the harvest altar, what is left of the last
 * wicker effigy. Made of sheafKit.js; grimthreshDen.js sets them out. Metres, y up, each on its own origin; `seed`
 * settles every choice.
 */

const FRAME = [0x7d5c38, 0x8e6b43, 0x6f5130];
const BARN = [0x7c3022, 0x96402c, 0x883626, 0xa24a32];
const luck = (seed, salt) => (k, i = 0) => hash3(k, i, seed, salt);
const mid = (a, b, c, n) => along((t) => lerp3(lerp3(a, b, t), lerp3(b, c, t), t), n);

/* ------------------------------ the hall's frames ------------------------------ */

/** A burned frame across the hall: two posts, a sagging beam capped in thatch, sheaves hung to dry, a lantern in the middle. */
export function buildTimberArch(seed) {
  const [K, G] = trio(seed * 17 + 3);
  const q = luck(seed, 1221);
  const X = 4.72;
  const drop = (x) => 0.22 * Math.cos((x / 5.3) * (Math.PI / 2));
  for (const s of [-1, 1]) {
    // Scorched on the side the fire came from, sound on the other.
    const fire = patchy(seed * 2 + s, 0.3, 1, 3);
    timber(K, G, [s * X, -0.2, 0], [s * X, 8.4, 0], 0.8, 0.8, { up: [0, 0, 1], seed: seed + s, wood: OAK[1], burn: (t, j) => fire(t, j) * (j === (s < 0 ? 1 : 0) || j === (s < 0 ? 2 : 3) ? 0.55 : 1), step: 0.8, live: 0.22 });
    strap(K, [s * X, 3.2, 0], 0.4, { h: 0.18 });
    timber(K, G, [s * 4.42, 5.7, 0], [s * 2.5, 8.16, 0], 0.44, 0.4, { up: [0, 0, 1], seed: seed + s + 5, wood: OAK[0], burn: patchy(seed + s * 3, 0, 0.7, 2), live: 0.1 });
    // Pegs through the joints.
    for (const [x, y] of [[X, 8.1], [X, 7.75], [4.3, 5.95], [2.72, 7.95]]) K.rod([s * x, y, 0.36], [s * x, y, 0.5], 0.06, 0x9a7448, { sides: 6, stuff: SKIN.END });
    rubble(K, [s * X, 0, 0], 0.56, 7, 0.23, FIELD, seed * 3 + s);
  }
  timber(K, G, [-5.36, 8.68, 0], [5.36, 8.68, 0], 0.72, 0.84, { seed: seed + 9, wood: OAK[1], burn: patchy(seed * 5, 0.3, 1, 5), sag: 0.22, step: 0.75, live: 0.16 });
  // Thatch laid along the beam, bound down with twine.
  for (const s of [-1, 1]) thatchSlope(K, (u, v) => {
    const x = (u - 0.5) * 11.1 * s;
    return [x, 9.0 + v * 0.36 - drop(x), s * (0.56 * (1 - v) + 0.02)];
  }, [0, 1, s * 0.7], { rows: 2, cols: 13, seed: seed * 7 + s, tones: PALE, thick: 0.07, ragged: 0.12 });
  for (let k = 0; k < 6; k++) {
    const x = -4.6 + k * 1.84 + (q(k, 1) - 0.5) * 0.3;
    const y = 9.1 - drop(x);
    K.line([[x, y - 0.12, 0.62], [x + 0.03, y + 0.13, 0.42], [x, y + 0.38, 0], [x - 0.03, y + 0.13, -0.42], [x, y - 0.12, -0.62]], 0.035, C.twine, { sides: 4, ends: false });
  }
  const n = 5 + (seed % 2);
  for (let k = 0; k < n; k++) {
    const x = -3.5 + (k / (n - 1)) * 7;
    if (Math.abs(x) < 0.5) continue;
    hungSheaf(K, [x, 8.3 - drop(x), (k % 2 ? 1 : -1) * 0.14], 0.45 + q(k, 2) * 1.0, 1.8, 0.39, seed * 10 + k);
  }
  lamp(K, G, [0, 8.05, 0], { w: 0.78, h: 1.08, drop: 0.36, yaw: q(1, 4) - 0.5 });
  if (seed % 2) dolly(K, [1.45, 7.45, 0.05], 1.5, seed);
  K.line([[1.45, 8.1, 0], [1.45, 7.6, 0.03]], 0.016, C.twine, { sides: 3, ends: false });
  // A sickle and a flail on pegs, on the faces of the posts.
  for (const s of [-1, 1]) K.rod([s * X, 4.9, 0.36], [s * X, 4.98, 0.62], 0.045, 0x8a6238, { sides: 6, stuff: SKIN.WOOD });
  K.in([-X, 5.0, 0.5], { roll: 0.12 }, () => sickle(K, 1.15, seed));
  K.in([X - 0.02, 4.98, 0.53], { roll: -0.03 }, () => flail(K, 2));
  const cx = -3.6 + q(2, 5) * 7.2;
  crow(K, G, [cx, 9.4 - drop(cx), 0], { yaw: q(3, 5) * 0.9 - 0.45, size: 1.2, seed });
  strewn(K, 0, 0, 4.4, 0.7, 12, seed);
  return pieces(K, G);
}

/** One of the great charred posts that hold the barn floor up over the hall, the stubs of its burned joists at the head. */
export function buildPost(seed) {
  const [K, G] = trio(seed * 23 + 7);
  const q = luck(seed, 1222);
  // Three courses of field stone under its foot.
  for (const [k, r, h] of [[0, 1.28, 0.36], [1, 1.12, 0.3]]) K.masonry(-r, k * 0.36 - 0.05, -r, r, k * 0.36 + h, r, FIELD, { row: 0.32, long: 0.62, mortar: 0x3a342e, top: FIELD[2], seed: seed + k });
  timber(K, G, [0, 0.55, 0], [0, 14.1, 0], 1.56, 1.56, { up: [0, 0, 1], seed, wood: OAK[0], burn: patchy(seed * 3 + 1, 0.12, 1, 7), step: 0.95, live: 0.28 });
  // Drying checks opened down its faces.
  for (let k = 0; k < 7; k++) {
    const [a, y, l, o] = [Math.floor(q(k, 1) * 4), 1.6 + q(k, 2) * 9, 1.2 + q(k, 3) * 1.8, (q(k, 4) - 0.5) * 0.9];
    const n = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]][a];
    const u = [n[2], 0, -n[0]];
    const pts = along((t) => go(go([0, y + t * l, 0], n, 0.782), u, o + Math.sin(t * 5 + k) * 0.03), 4);
    ribbon(K, pts, pts.map(() => n), (t) => 0.055 * Math.sin(Math.PI * clamp(t, 0.02, 0.98)), 0x150d08, { stuff: SKIN.DARK, lift: 0.006 });
  }
  for (const y of [3.5, 9.3]) strap(K, [0, y, 0], 0.79, { h: 0.26, color: 0x643a24 });
  for (const [k, [dx, dz]] of [[1, 0], [-1, 0], [0, 1], [0, -1]].entries()) {
    timber(K, G, [dx * 0.7, 10.4, dz * 0.7], [dx * 2.6, 13.7, dz * 2.6], 0.5, 0.56, { up: dx ? [0, 0, 1] : [1, 0, 0], seed: seed + k, burn: patchy(seed + k * 5, 0.5, 1, 2), live: 0.2 });
    // The joist it carried, burned off short.
    const len = 1.7 + q(k, 6) * 1.4;
    const R = timber(K, G, [dx * 0.6, 14.24, dz * 0.6], [dx * len, 14.24, dz * len], 0.9, 0.92, { seed: seed + k + 3, burn: (t) => 0.55 + t * 0.45, live: 0.5, step: 0.5 });
    splinters(K, R.at(-1), [dx, 0, dz], seed * 5 + k, { len: 0.7 });
  }
  // A ring in the wood, a chain, a sheaf on the end of it.
  K.turn([0.8, 9.95, 0], 'x', [[0.05, -0.05], [0.1, 0.03], [0, 0.07]], { sides: 6, color: IRON, stuff: SKIN.IRON });
  K.turn([0.9, 9.83, 0], 'z', [[0.1, -0.022], [0.15, -0.022, IRON], [0.15, 0.022, IRON], [0.1, 0.022, IRON], [0.1, -0.022, IRON]], { sides: 9, stuff: SKIN.IRON });
  K.chain([[0.92, 9.72, 0], [1.02, 7.8, 0]], 0.17, 0x6a4a36);
  hungSheaf(K, [1.02, 7.85, 0], 0.2, 1.9, 0.38, seed);
  // A candle lantern on an iron arm; a scythe hung by its blade on the face behind the ring.
  K.bar([0, 5.44, 0.74], [0, 5.44, 2.02], 0.09, 0.1, IRON, { stuff: SKIN.IRON });
  K.line([[0, 4.7, 0.8], [0, 4.86, 1.2], [0, 5.4, 1.62]], 0.04, IRON, { sides: 5, stuff: SKIN.IRON });
  K.box(-0.12, 4.5, 0.77, 0.12, 5.7, 0.82, IRON, { stuff: SKIN.IRON });
  lamp(K, G, [0, 5.4, 1.84], { w: 0.8, h: 1.12, drop: 0.24 });
  K.in([-0.9, 1.7, 0.5], { yaw: Math.PI / 2, roll: 0.05 }, () => scythe(K, 4.9, { seed }));
  strewn(K, 0, 0, 2.1, 2.1, 14, seed + 2);
  return pieces(K, G);
}

/** A broken joist leaning down out of the hall's rim, where the barn floor burned through and fell in. */
export function buildFallenJoist(seed) {
  const [K, G] = trio(seed * 19 + 5);
  const q = luck(seed, 1223);
  const [a, b] = [[0.35, 0.3, 0], [14.3, 12.1, 0]];
  const f = unit(sub(b, a));
  const n = [-f[1], f[0], 0];
  const R = timber(K, G, a, b, 0.86, 1.1, { seed, wood: OAK[1], burn: (t, j) => clamp(patchy(seed * 3, 0.1, 1, 6)(t, j) + t * 0.35, 0, 1), sag: 0.35, step: 1.05, live: 0.34 });
  splinters(K, R.at(-1), f, seed * 3, { n: 7, len: 1.3 });
  // Two floorboards still nailed across it, and an iron dog.
  for (const [t, l, y] of [[0.3, 1.5, 0.3], [0.47, 1.15, -0.4], [0.72, 0.9, 0.2]]) {
    const p = go(lerp3(a, b, t), n, 0.6 - Math.sin(Math.PI * t) * 0.28);
    timber(K, G, go(p, [0, 0, 1], -l + y * 0.4), go(p, [y * 0.24, 0, 1], l), 0.5, 0.12, { up: n, seed: seed + Math.round(t * 20), burn: (u, j) => clamp(0.3 + Math.abs(u - 0.5) * 1.3 + (j % 2) * 0.1, 0, 1), live: 0.6, step: 0.5 });
    for (const z of [-0.12, 0.14]) K.turn(go(go(p, n, 0.05), [0, 0, 1], z), n, [[0.035, 0], [0.03, 0.03], [0, 0.04]], { sides: 5, color: IRON, stuff: SKIN.IRON });
  }
  // Straw that fell through with it, still hanging off.
  for (let k = 0; k < 9; k++) {
    const t = 0.22 + q(k, 1) * 0.66;
    const p = go(lerp3(a, b, t), n, -0.5 - Math.sin(Math.PI * t) * 0.3);
    const l = 0.6 + q(k, 2) * 1.3;
    for (let j = 0; j < 4; j++) {
      const z = (q(k * 5 + j, 3) - 0.5) * 0.7;
      const x = (q(k * 5 + j, 4) - 0.5) * 0.3;
      husk(K, go(p, [x, 0.15, z], 1), q(k * 5 + j, 5) * TAU, l * (0.6 + q(k * 5 + j, 6) * 0.5), 0.05, STRAW[(k + j) % 4], { up: -0.7, down: -1.5, n: 3 });
    }
  }
  strewn(K, 1.4, 0, 1.6, 1.1, 14, seed, { y: 0.01 });
  return pieces(K, G);
}

/* ------------------------------ the harvest ------------------------------ */

/** A crow for the loft's beams. */
export function buildLoftCrow(seed) {
  const [K, G] = trio(seed * 3 + 1);
  crow(K, G, [0, 0, 0], { size: 0.86, seed, bow: seed % 3 ? 0 : 0.22 });
  return pieces(K, G);
}

/** Dead corn, higher than a man: a shock of cut stalks bound round the middle (odd seeds) or a clump still rooted (even). */
export function buildCornClump(seed) {
  const [K, G] = trio(seed * 29 + 11);
  const q = luck(seed, 1224);
  if (seed % 2) {
    const tie = 2.45 + (seed % 3) * 0.18;
    const top = 3.9 + ((seed >> 1) % 2) * 0.35;
    // The packed heart of it, then the stalks round the outside.
    const c = (j, n) => [CORN.lo, 0x7c683a, CORN.mid, 0x74602f][(j * 5 + n + seed) % 4];
    K.turn([0, 0, 0], 'y', [[0.88, 0], [0.7, tie * 0.45, c], [0.38, tie, c], [0.5, tie + 0.7, c], [0.3, top - 0.15, c]], { sides: 11, staves: true, grain: 'along', stuff: SKIN.STRAW, spin: seed * 0.1 });
    for (let k = 0; k < 13; k++) {
      const a = (k / 13) * TAU + seed + (q(k, 1) - 0.5) * 0.25;
      const h = top - 0.2 + q(k, 2) * 0.6;
      const at = (t) => {
        const y = t * h;
        return polar(a + t * 0.12, y < tie ? 0.94 - (y / tie) * 0.5 : 0.44 + ((y - tie) / (top - tie)) * (0.3 + q(k, 3) * 0.25), y);
      };
      const tone = [CORN.mid, CORN.hi, 0x8c7644, CORN.leaf][Math.floor(q(k, 4) * 4)];
      K.line(along(at, 4), (t) => 0.078 - t * 0.03, (t, j) => shade(tone, j % 2 ? 0.93 : 1.06), { sides: 4, stuff: SKIN.STRAW, ends: false });
      for (const t of [0.26, 0.45, 0.8]) K.turn(go(at(t), UP, -0.02), 'y', [[0.06, 0], [0.09, 0.03], [0.055, 0.06]], { sides: 4, color: CORN.lo, stuff: SKIN.STRAW });
      if (k % 2 === 0) husk(K, at(0.2 + q(k, 5) * 0.3), a + (q(k, 6) - 0.5), 1 + q(k, 7) * 0.5, 0.2, [CORN.leaf, CORN.pale][(k >> 1) % 2], { up: 0.5, down: -1.35 });
      if (k % 3 !== 1) husk(K, at(0.78 + q(k, 8) * 0.1), a, 0.9 + q(k, 9) * 0.4, 0.17, [CORN.pale, CORN.hi][k % 2], { up: 0.7, down: -1.2 });
      const p = at(1);
      for (let j = 0; j < 3; j++) {
        const b = a + (j - 1) * 0.9;
        K.line([p, go(p, [Math.cos(b) * 0.22, 0.9, Math.sin(b) * 0.22], 0.26), go(p, [Math.cos(b) * 0.7, 0.8, Math.sin(b) * 0.7], 0.42)], (t) => 0.03 - t * 0.022, j % 2 ? CORN.hi : CORN.pale, { sides: 3, stuff: SKIN.STRAW, ends: false });
      }
    }
    for (const [y, tone] of [[-0.05, C.twine], [0.06, C.twineHi], [0.17, C.twine]]) K.line(along((t) => polar(t * TAU, 0.53, tie + y + Math.sin(t * TAU * 3) * 0.015), 12), 0.045, tone, { sides: 4, ends: false });
    K.line([polar(0.4, 0.55, tie + 0.05), polar(0.45, 0.68, tie - 0.12), polar(0.5, 0.7, tie - 0.42)], 0.03, C.twine, { sides: 4 });
    cob(K, polar(1.1, 0.5, tie - 0.35), [0.4, 0.75, 0.8], 0.55, { seed });
    cob(K, polar(4.1, 0.5, tie + 0.35), [-0.5, 0.8, -0.7], 0.5, { seed: seed + 3 });
  } else {
    const n = 6 + (seed % 3);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + seed;
      const r = k ? 0.4 + q(k, 2) * 0.42 : 0;
      const out = k ? 0.25 + q(k, 3) * 0.35 : 0.1;
      cornStalk(K, Math.cos(a) * r, Math.sin(a) * r, 3.4 + q(k, 4) * 1.1, { lx: Math.cos(a) * out, lz: Math.sin(a) * out, r: 0.085, seed: seed * 7 + k, leaves: 5, long: 1.15, cobs: q(k, 6) > 0.45 ? 1 : 0 });
    }
    K.mound(0, 0, 1, 0.12, [0x3a2c1e, 0x4a3a28], { seed, sides: 9 });
  }
  // Husks and broken stalks trodden flat round the foot.
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU + seed * 1.3;
    const r = 0.9 + q(k, 9) * 0.35;
    if (k % 2) K.rod(polar(a, r, 0.05), polar(a + 0.35, r + 0.7, 0.04), [0.05, 0.035], CORN.mid, { sides: 5, stuff: SKIN.STRAW });
    else husk(K, polar(a, r, 0.05), a + 0.4, 0.8, 0.17, CORN.leaf, { up: 0.12, down: -0.1, n: 3 });
  }
  return pieces(K, G);
}

/** A round bale on its side along z, rolled straw showing on its ends. */
function roundBale(K, x, y, z, r, len, seed) {
  const c = (j) => STRAW[(j * 3 + seed) % 4];
  const e = len / 2;
  K.turn([x, y, z], 'z', [[r * 0.94, -e], [r, -e + 0.08, c], [r * 0.955, -e * 0.42, c], [r, 0, c], [r * 0.955, e * 0.42, c], [r, e - 0.08, c], [r * 0.94, e, c]], { sides: 15, grain: 'round', stuff: SKIN.STRAW });
  for (const o of [-0.42, 0.42]) K.turn([x, y, z + e * o], 'z', [[r * 0.94, -0.03], [r * 0.985, 0, C.twineLo], [r * 0.94, 0.03, C.twineLo]], { sides: 15, stuff: SKIN.ROPE });
  for (const s of [-1, 1]) {
    K.disc([x, y, z + s * (e - 0.02)], [0, 0, s], r * 0.95, shade(STRAW[0], 0.7), { sides: 15, stuff: SKIN.STRAW });
    // The wind of it, a rope of straw that runs in to the middle.
    K.line(along((t) => [x + Math.cos(t * 17) * r * 0.9 * (1 - t * 0.94), y + Math.sin(t * 17) * r * 0.9 * (1 - t * 0.94), z + s * e], 34), 0.055, (t, j) => STRAW[(j + seed) % 2 ? 1 : 2], { sides: 3, stuff: SKIN.STRAW, ends: false });
  }
}

/** Hay bales stacked two or three high, a round one rolled up on some, loose straw at the foot. */
export function buildBaleStack(seed) {
  const [K, G] = trio(seed * 31 + 13);
  const q = luck(seed, 1225);
  const one = (x, y, z, k, l = 1.92) => K.in([x, y, z], { yaw: (q(k, 1) - 0.5) * 0.09, roll: y ? (q(k, 2) - 0.5) * 0.03 : 0 }, () => {
    K.in([0, 0, 0], { size: 2 }, () => bale(K, { l: l / 2, h: 0.6, d: 1.15, seed: seed * 7 + k, n: 8 }));
    // Baling twine, two turns of it.
    for (const s of [-1, 1]) K.line([[-1.17, 0.04], [-1.17, 1.13], [-1.09, 1.2], [1.09, 1.2], [1.17, 1.13], [1.17, 0.04]].map(([z, y]) => [s * 0.2 * l, y, z]), 0.034, C.twineLo, { sides: 4, ends: false });
    // Straw that has worked out of its ends.
    for (let j = 0; j < 4; j++) {
      const s = j % 2 ? 1 : -1;
      husk(K, [s * l * 0.49, 0.2 + q(k * 9 + j, 3) * 0.8, (q(k * 9 + j, 4) - 0.5) * 1.8], s > 0 ? 0 : Math.PI, 0.35, 0.03, STRAW[j], { up: 0.3, down: -1.1, n: 2 });
    }
  });
  one(-2.02, 0, 0.02, 0);
  one(-0.06, 0, -0.12, 1);
  one(1.9, 0, 0.1, 2);
  one(-1.1, 1.18, 0, 3);
  if (seed % 2) one(1.0, 1.18, 0.05, 4);
  else {
    roundBale(K, 1.06, 2.03, 0, 0.86, 1.8, seed);
    // A stone wedged under it.
    K.chunk([1.98, 1.32, 0.2], [0.3, 0.26, 0.4], FIELD[0], { seed });
  }
  if (seed % 3 === 0) one(-0.2, 2.36, -0.02, 5);
  if (seed % 3 === 1) K.in([-1.4, 1.9, 0.2], { roll: 0.1, pitch: -0.22 }, () => K.in([0, 2.5, 0], { pitch: Math.PI }, () => K.in([0, 0, 0], { size: 2 }, () => pitchfork(K, 1.3))));
  strewn(K, 0, 0, 3.2, 1.6, 30, seed);
  return pieces(K, G);
}

/** Grain sacks heaped together, one slumped over them and split, its grain run out on the floor. */
export function buildSacks(seed) {
  const [K, G] = trio(seed * 37 + 17);
  sackAt(K, [-1.2, 0, -0.45], 0.62, 1.6, { seed });
  sackAt(K, [0.12, 0, -0.55], 0.68, 1.7, { seed: seed + 1 });
  sackAt(K, [-0.55, 0, 0.6], 0.58, 1.45, { seed: seed + 2 });
  sackAt(K, [-0.55, 1.12, -0.25], 0.55, 1.5, { seed: seed + 3, lying: true, yaw: 1.2 + (seed % 3) * 0.5 });
  if (seed % 2) sackAt(K, [1.05, 0, 0.35], 0.52, 1.45, { seed: seed + 4, lying: true, yaw: 1.9 });
  else {
    // Split down its side.
    sackAt(K, [0.9, 0, 0.5], 0.5, 1.4, { seed: seed + 4, lying: true, yaw: 0.9 });
  }
  grain(K, 1.45, -0.55, 0.82, 0.3, seed);
  // A wooden scoop left in it.
  K.in([1.42, 0.24, -0.5], { yaw: 0.6 + seed, roll: 0.32 }, () => {
    K.turn([0, 0, 0], 'x', [[0.02, 0], [0.12, 0.05, 0x8a6238], [0.13, 0.32, 0x9a7044], [0.1, 0.32, 0x5a3e22], [0.09, 0.08, 0x5a3e22]], { sides: 8, stuff: SKIN.WOOD });
    K.rod([0, 0, 0], [-0.32, 0.03, 0], 0.028, 0x8a6238, { sides: 5, stuff: SKIN.WOOD });
  });
  if (seed % 3 === 0) gourd(K, G, [1.55, 0, 0.72], 0.38, G_ORANGE, { seed });
  strewn(K, 0, 0.2, 1.8, 1.3, 10, seed + 4);
  return pieces(K, G);
}

/** Gourds heaped for the harvest feast, the biggest carved into a grinning lantern, corn and wheat laid beside them. */
export function buildGourds(seed) {
  const [K, G] = trio(seed * 41 + 19);
  const q = luck(seed, 1226);
  gourd(K, G, [-0.14, 0, 0], 0.76, G_ORANGE, { carved: true, seed, yaw: (q(1) - 0.5) * 0.5 });
  gourd(K, G, [-1.12, 0, -0.66], 0.44, seed % 2 ? G_PALE : G_GREEN, { seed: seed + 1, tall: 0.95 });
  gourd(K, G, [1.0, 0, -0.52], 0.5, seed % 2 ? G_GREEN : G_ORANGE, { seed: seed + 2, carved: seed % 3 === 0, yaw: 0.35, tall: 0.62 });
  if (seed % 2) gourd(K, G, [0.42, 0, -1.2], 0.36, G_PALE, { seed: seed + 3, tall: 1.1 });
  // The vine they were cut from.
  K.line([[-1.1, 0.06, -0.2], [-0.95, 0.03, 0.55], [-0.4, 0.03, 0.98], [0.35, 0.03, 0.92], [0.85, 0.05, 0.4]], (t) => 0.035 - t * 0.02, C.stalkHi, { sides: 4, stuff: SKIN.ROUGH });
  for (const [x, z, a] of [[-0.92, 0.62, 2.2], [0.4, 0.95, 0.9]]) husk(K, [x, 0.04, z], a, 0.5, 0.34, 0x7c7a3c, { up: 0.35, down: -0.35, n: 3, stuff: SKIN.LEAF });
  for (let k = 0; k < 4; k++) cob(K, [-1.35 + k * 0.33, 0.09, 0.62 + (k % 2) * 0.14], [0.25 - k * 0.1, 0.04, 1], 0.56, { wrap: k % 2 === 0, seed: seed + k });
  K.in([1.15, 0.13, 0.35], { yaw: -0.5, pitch: Math.PI / 2 }, () => sheaf(K, { len: 1.15, r: 0.17, seed, ears: 7, sides: 7, butt: true }));
  strewn(K, 0, 0, 1.6, 1.6, 10, seed + 3);
  return pieces(K, G);
}

/** A stook: sheaves leaned together heads up, a band round them all. */
export function buildStook(seed) {
  const [K, G] = trio(seed * 43 + 23);
  const n = 6 + (seed % 3);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + seed;
    K.in(polar(a, 1.02), { yaw: Math.PI / 2 - a, pitch: -0.24 }, () => sheaf(K, { len: 3.5, r: 0.4, seed: seed * 9 + k, ears: 9, sides: 9, tie: 0.4, tones: [...STRAW, PALE[0]] }));
  }
  for (const y of [2.02, 2.12]) K.line(along((t) => polar(t * TAU, 0.86 + Math.sin(t * TAU * n) * 0.05, y + Math.sin(t * TAU * 2) * 0.03), 18), 0.04, y > 2.1 ? C.twineHi : C.twine, { sides: 4, ends: false });
  strewn(K, 0, 0, 1.7, 1.7, 16, seed);
  return pieces(K, G);
}

/** Harvest candles: fat tallow stubs on an upturned crate, wax run down its sides, every one alight. */
export function buildCandles(seed) {
  const [K, G] = trio(seed * 47 + 29);
  const q = luck(seed, 1227);
  const [X, Z, H] = [0.7, 0.58, 0.68];
  for (const [o, u, v] of [[[-X, 0.02, Z], [2 * X, 0, 0], [0, H - 0.1, 0]], [[X, 0.02, -Z], [-2 * X, 0, 0], [0, H - 0.1, 0]], [[X, 0.02, Z], [0, 0, -2 * Z], [0, H - 0.1, 0]], [[-X, 0.02, -Z], [0, 0, 2 * Z], [0, H - 0.1, 0]]]) K.boards(o, u, v, 3, 0.05, (k) => OAK[(k + seed) % 3], { gap: 0.03 });
  K.boards([-X - 0.05, H, Z + 0.05], [2 * X + 0.1, 0, 0], [0, 0, -2 * Z - 0.1], 5, 0.08, (k) => OAK[(k * 2 + seed) % 3], { gap: 0.025, ragged: 0.05 });
  for (const x of [-X + 0.06, X - 0.06]) for (const z of [-Z - 0.03, Z + 0.03]) K.box(x - 0.06, 0, z - 0.03, x + 0.06, H - 0.08, z + 0.03, 0x4a321c, { stuff: SKIN.WOOD });
  const spots = [[-0.02, 0.05], [-0.38, -0.16], [0.36, -0.12], [-0.2, 0.33], [0.24, 0.34], [0.05, -0.34]];
  const n = 4 + (seed % 3);
  for (let k = 0; k < n; k++) {
    const [x, z] = [spots[k][0] + (q(k, 1) - 0.5) * 0.12, spots[k][1] + (q(k, 2) - 0.5) * 0.08];
    const h = 0.36 + q(k, 3) * 0.72;
    const r = 0.075 + q(k, 4) * 0.035;
    // A pool of run wax, then the candle with its runs down it.
    K.turn([x, H, z], 'y', [[r * 2.1, 0], [r * 1.5, 0.03, C.waxLo], [r, 0.045, C.waxLo]], { sides: 8, stuff: SKIN.BONE, spin: q(k, 5) });
    candle(K, G, [x, H + 0.02, z], { h, r, wax: C.wax, flameH: 0.2 });
    for (let j = 0; j < 3; j++) {
      const a = j * 2.3 + k;
      const l = h * (0.3 + q(k * 4 + j, 6) * 0.5);
      K.line([[x + Math.cos(a) * r * 0.95, H + h, z + Math.sin(a) * r * 0.95], [x + Math.cos(a) * r * 1.12, H + h - l, z + Math.sin(a) * r * 1.12]], (t) => 0.014 + t * 0.012, C.wax, { sides: 4, stuff: SKIN.BONE });
    }
  }
  for (let k = 0; k < 6; k++) {
    const x = -0.5 + k * 0.2 + (q(k, 7) - 0.5) * 0.1;
    const l = 0.14 + q(k, 8) * 0.4;
    K.line([[x, H + 0.012, Z - 0.1], [x, H - 0.01, Z + 0.06], [x + 0.01, H - l, Z + 0.055]], (t) => 0.026 + (t > 0.8 ? 0.012 : 0), C.waxLo, { sides: 4, stuff: SKIN.BONE });
  }
  for (const [x, z, h] of [[-1.08, -0.84, 0.3], [0.96, 0.72, 0.36], [-0.96, 0.84, 0.24]]) {
    K.turn([x, 0, z], 'y', [[0.15, 0], [0.11, 0.025, C.waxLo], [0.07, 0.035, C.waxLo]], { sides: 7, stuff: SKIN.BONE });
    candle(K, G, [x, 0.015, z], { h, r: 0.07, wax: C.wax, flameH: 0.18 });
  }
  return pieces(K, G);
}

/* ------------------------------ posts and racks ------------------------------ */

/** A lantern post: a crooked pole with an iron bracket and a candle lantern, a gourd at its foot, a crow on some. */
export function buildLanternPost(seed) {
  const [K, G] = trio(seed * 53 + 31);
  const bow = ((seed % 3) - 1) * 0.16;
  const at = (t) => [Math.sin(t * Math.PI) * bow, t * 4.9, Math.sin(t * 5) * 0.04];
  limb(K, along(at, 7, -0.03, 1), (t) => 0.2 - t * 0.06, (t, a, n, k, j) => shade(OAK[(j + seed) % 3], 0.92 + ((k * 7 + j * 3) % 5) * 0.04), { sides: 7, stuff: SKIN.ROUGH, capB: 0xb08a58, smooth: 0.8 });
  rubble(K, [0, 0, 0], 0.3, 7, 0.19, FIELD, seed);
  K.line([[0.05, 4.55, 0], [0.55, 4.66, 0], [0.86, 4.6, 0], [0.92, 4.44, 0]], 0.036, IRON, { sides: 5, stuff: SKIN.IRON });
  K.line([[0.12, 3.95, 0], [0.4, 4.1, 0], [0.62, 4.6, 0]], 0.028, IRON, { sides: 5, stuff: SKIN.IRON });
  K.turn([0, 4.38, 0], 'y', [[0.15, 0], [0.185, 0.02], [0.185, 0.26], [0.14, 0.28]], { sides: 7, color: IRON, stuff: SKIN.IRON });
  lamp(K, G, [0.92, 4.48, 0], { w: 0.74, h: 1.0, drop: 0.2, yaw: seed * 0.7 });
  if (seed % 2) crow(K, G, [0, 4.89, 0], { size: 0.86, yaw: -0.7, seed });
  // A twist of wheat tied to the pole.
  K.in([at(0.52)[0], 2.2, 0.17], { yaw: 0.3, roll: 0.12 }, () => sheaf(K, { len: 1.05, r: 0.12, seed, ears: 6, sides: 6, butt: true, band: C.patchHi }));
  gourd(K, G, [-0.72, 0, 0.6], 0.38, seed % 2 ? G_ORANGE : G_PALE, { seed });
  strewn(K, 0, 0.1, 1, 1, 7, seed);
  return pieces(K, G);
}

/** A crow perch: a tall crooked pole with a crossbar, crows along it and a rag of sackcloth. */
export function buildCrowPerch(seed) {
  const [K, G] = trio(seed * 59 + 37);
  const bow = ((seed % 3) - 1) * 0.3;
  const at = (t) => [Math.sin(t * Math.PI) * bow, t * 8.96, 0];
  limb(K, along(at, 9, -0.02, 1), (t) => 0.21 - t * 0.08, (t, a, n, k, j) => shade(OAK[(j + seed) % 3], 0.92 + ((k * 7 + j * 3) % 5) * 0.04), { sides: 7, stuff: SKIN.ROUGH, capB: 0xb08a58, smooth: 0.8 });
  const bar = (x) => 7.72 + x * 0.03 + Math.sin(x * 2.2) * 0.03;
  limb(K, along((t) => [-1.68 + t * 3.36, bar(-1.68 + t * 3.36), 0.17], 5), (t) => 0.095 - Math.abs(t - 0.5) * 0.05, (t, a, n, k, j) => shade(OAK[(j + 1) % 3], 1.02), { sides: 6, stuff: SKIN.ROUGH, capA: 0xb08a58, capB: 0xb08a58 });
  // Lashed where they cross.
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) K.line([[-0.2, bar(0) - s * 0.2 + k * 0.05, 0.02], [-0.06, bar(0) - s * 0.06 + k * 0.05, 0.29], [0.06, bar(0) + s * 0.06 + k * 0.05, 0.29], [0.2, bar(0) + s * 0.2 + k * 0.05, 0.02]], 0.022, k % 2 ? C.twineHi : C.twine, { sides: 4, ends: false });
  crow(K, G, [-1.36, bar(-1.36) + 0.06, 0.17], { yaw: 0.2, size: 0.84, seed: seed + 1 });
  crow(K, G, [1.18, bar(1.18) + 0.06, 0.17], { yaw: 2.8, size: 0.84, seed: seed + 2 });
  crow(K, G, [at(1)[0], 8.94, 0], { yaw: -0.6, size: 0.84, seed: seed + 3, bow: 0.1 });
  K.cloth(3, 7, (i, j) => [0.66 + (i / 3) * 0.44 + Math.sin(j * 0.9) * 0.04, bar(0.8) - 0.03 - j * 0.2 - (j === 7 ? hash3(i, seed, 1, 1228) * 0.2 : 0), 0.27 + Math.sin(j * 0.8 + i) * 0.06], (i, j) => (hash3(i, j, seed, 1229) > 0.93 && j > 3 ? null : shade(0x9c8460, (j > 5 ? 0.8 : 1) * (0.94 + hash3(i, j, seed, 1230) * 0.12))), { out: [0, 0, 1] });
  rubble(K, [0, 0, 0], 0.3, 7, 0.17, FIELD, seed);
  return pieces(K, G);
}

/** A tool rack: a rail on two posts with the harvest tools leaned and hung on it. */
export function buildToolRack(seed) {
  const [K, G] = trio(seed * 61 + 41);
  for (const x of [-2.1, 2.15]) timber(K, G, [x, -0.1, 0.1], [x, 3.4, 0.1], 0.32, 0.32, { up: [0, 0, 1], seed: seed + (x > 0 ? 3 : 0), burn: patchy(seed + (x > 0 ? 3 : 1), 0, 0.7, 2), live: 0.1 });
  timber(K, null, [-2.55, 2.98, 0.38], [2.55, 2.98, 0.38], 0.14, 0.3, { seed, wood: 0x8a6238 });
  for (const x of [-2.1, 2.15]) for (const y of [2.9, 3.06]) K.turn([x, y, 0.45], 'z', [[0.03, 0], [0, 0.025]], { sides: 5, color: IRON, stuff: SKIN.IRON });
  lean(K, [-1.6, 0, 1.3], [-1.42, 4.35, 0.3], () => scythe(K, 4.35, { reach: 1.7, seed }));
  lean(K, [-0.3, 0, 1.25], [-0.36, 4.0, 0.34], () => K.in([0, 4.0, 0], { pitch: Math.PI, size: 2.3 }, () => rake(K, 1.74)));
  lean(K, [0.72, 0, 1.2], [0.7, 3.7, 0.36], () => K.in([0, 3.95, 0], { pitch: Math.PI, size: 2.1 }, () => pitchfork(K, 1.88)));
  K.rod([1.62, 3.0, 0.42], [1.62, 3.06, 0.68], 0.04, 0x8a6238, { sides: 6, stuff: SKIN.WOOD });
  K.in([1.62, 3.08, 0.6], 0, () => flail(K, 2));
  K.rod([-0.95, 2.95, 0.42], [-0.95, 3.02, 0.62], 0.035, 0x8a6238, { sides: 6, stuff: SKIN.WOOD });
  K.in([-0.95, 2.62, 0.56], { pitch: Math.PI / 2 }, () => ropeCoil(K, { r: 0.33, thick: 0.05, turns: 3, color: C.twineHi }));
  K.in([1.75, 0, 1.35], seed, () => bucket(K, { r: 0.4, h: 0.72, fill: C.grain, wood: OAK[0] }));
  K.in([1.75, 0.6, 1.35], 0, () => K.orb([0, 0, 0], [0.34, 0.16, 0.34], C.grain, { rows: 4, sides: 9, from: 0.5, stuff: SKIN.STRAW }));
  strewn(K, 0, 0.8, 2.3, 0.8, 9, seed);
  return pieces(K, G);
}

/* ------------------------------ the tithe carts ------------------------------ */

/**
 * A tithe cart's body in its own frame: the bed runs along x from its tail at 0 to 3.6, its boards' top at y 0.12. `burn`
 * (x, side) tells how the fire took it; a side is stove in where `gone(x, side)`.
 */
function cartBody(K, G, seed, { burn = () => 0, gone = () => false, paint = null } = {}) {
  const Z = 0.92;
  const oak = (k) => FRAME[(k + seed) % 3];
  for (const z of [-0.6, 0.6]) timber(K, G, [-0.05, -0.08, z], [3.68, -0.08, z], 0.16, 0.2, { seed: seed + z * 5, wood: OAK[1], burn: (t) => burn(t * 3.6, Math.sign(z)) });
  for (let k = 0; k < 8; k++) {
    const x = 0.225 + k * 0.45;
    timber(K, G, [x, 0.06, -Z], [x, 0.06, Z], 0.42, 0.1, { seed: seed * 3 + k, wood: oak(k), burn: (t) => burn(x, t < 0.5 ? -1 : 1), step: 0.7 });
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k <= 5; k++) {
      const x = 0.12 + k * 0.67;
      const cut = gone(x, s);
      const h = cut ? 0.34 : 0.98;
      const R = timber(K, G, [x, -0.1, s * Z], [x, h, s * (Z + 0.06)], 0.13, 0.1, { up: [0, 0, 1], seed: seed + k, wood: OAK[2], burn: (t) => Math.max(burn(x, s), cut ? t : 0) });
      if (cut) splinters(K, R.at(-1), UP, seed + k, { n: 3, len: 0.2 });
    }
    for (const [y, h, tone] of paint ? [[0.3, 0.26, paint[0]], [0.6, 0.26, paint[1]], [0.88, 0.1, paint[2]]] : [[0.34, 0.2, OAK[0]], [0.86, 0.14, OAK[2]]]) {
      // Each rail in the lengths that are left of it.
      let from = 0;
      for (let k = 0; k <= 24; k++) {
        const x = (k / 24) * 3.6;
        if (k < 24 && !gone(x, s)) continue;
        if (x - from > 0.3) timber(K, G, [from, y, s * (Z - 0.03)], [x, y, s * (Z - 0.03)], 0.05, h, { seed: seed + k + Math.round(y * 9), wood: tone, burn: (t) => burn(from + (x - from) * t, s) });
        from = x + 0.15;
      }
    }
  }
  for (const y of [0.28, 0.6]) timber(K, G, [paint ? 3.55 : 0.05, y, -Z + 0.08], [paint ? 3.55 : 0.05, y, Z - 0.08], 0.06, 0.26, { seed: seed + 4, wood: paint ? paint[1] : OAK[0] });
}
const cartWheel = (K, seed, spokes = 10) => wheel(K, { r: 1.08, wide: 0.15, spokes, wood: OAK[2], tyre: 0x5a5350, hub: 0.24 });

/** The tithe cart, its shafts down on the ground, loaded with the tenth of the harvest that was never carried off. */
export function buildTitheCart(seed) {
  const [K, G] = trio(seed * 67 + 43);
  const q = luck(seed, 1231);
  both(K, G, [-2.4, 1.52, 0], { roll: -0.1 }, () => {
    cartBody(K, G, seed);
    // Two sheaves wide and two deep, their heads over the tail; sacks up front.
    for (let k = 0; k < 6; k++) {
      const [z, y] = k < 4 ? [-0.63 + k * 0.42, 0.36] : [-0.3 + (k - 4) * 0.55, 0.72];
      K.in([2.35 - q(k, 1) * 0.2, y, z], { yaw: -Math.PI / 2 + (q(k, 2) - 0.5) * 0.16, pitch: Math.PI / 2 - 0.05 - q(k, 3) * 0.06 }, () => sheaf(K, { len: 2.7, r: 0.31, seed: seed * 5 + k, butt: true, ears: 7, sides: 8, tones: [...STRAW, PALE[0]] }));
    }
    sackAt(K, [2.98, 0.12, -0.42], 0.44, 1.12, { seed: seed + 1 });
    sackAt(K, [3.04, 0.12, 0.42], 0.42, 1.0, { seed: seed + 2 });
    gourd(K, G, [1.0, 0.86, 0.14], 0.44, seed % 2 ? G_ORANGE : G_PALE, { seed });
    if (seed % 2) gourd(K, G, [1.92, 0.94, -0.3], 0.35, G_GREEN, { seed: seed + 1 });
    // A rope thrown over the load.
    K.line([[1.5, 0.86, -0.98], [1.46, 1.02, -0.8], [1.5, 1.08, -0.3], [1.52, 1.12, 0.2], [1.48, 1.0, 0.8], [1.5, 0.86, 0.99]], 0.03, C.twine, { sides: 4, ends: false });
    // The lantern on its hooked post.
    timber(K, G, [3.56, -0.1, 0.94], [3.56, 2.1, 0.94], 0.13, 0.13, { up: [0, 0, 1], seed, wood: OAK[2] });
    K.line([[3.56, 2.02, 0.94], [3.56, 2.24, 1.1], [3.56, 2.22, 1.34], [3.56, 2.1, 1.4]], 0.035, IRON, { sides: 5, stuff: SKIN.IRON });
    lamp(K, G, [3.56, 2.14, 1.4], { w: 0.72, h: 0.98, drop: 0.12 });
  });
  K.rod([-0.75, 1.06, -1.3], [-0.75, 1.06, 1.3], 0.085, 0x4a321c, { sides: 7, stuff: SKIN.WOOD });
  for (const s of [-1, 1]) {
    K.in([-0.75, 1.07, s * 1.2], { roll: seed + s }, () => cartWheel(K, seed));
    K.rod([-0.75, 1.07, s * 1.34], [-0.75 + 0.02, 1.2, s * 1.35], 0.022, IRON, { sides: 5, stuff: SKIN.IRON });
    for (const x of [-1.05, -0.45]) K.bar([x, 1.34, s * 0.6], [-0.75, 1.08, s * 0.6], 0.14, 0.14, OAK[1], { stuff: SKIN.WOOD });
    // The shafts, their ends on the ground, an iron ring in each.
    limb(K, mid([0.9, 1.22, s * 0.62], [2.3, 0.82, s * 0.7], [3.46, 0.07, s * 0.58], 5), (t) => 0.085 - t * 0.02, (t, a, n, k) => FRAME[k % 2 ? 1 : 0], { sides: 6, stuff: SKIN.WOOD, capB: 0xb08a58 });
    K.turn([2.6, 0.72, s * 0.68], 'z', [[0.06, -0.015], [0.1, -0.015, IRON], [0.1, 0.015, IRON], [0.06, 0.015, IRON], [0.06, -0.015, IRON]], { sides: 7, stuff: SKIN.IRON });
  }
  K.rod([1.7, 1.0, -0.66], [1.7, 1.0, 0.66], 0.06, FRAME[1], { sides: 6, stuff: SKIN.WOOD });
  strewn(K, 0.4, 0, 2.9, 1.7, 22, seed + 9);
  return pieces(K, G);
}

/** A tithe cart tipped back on its tail, its shafts in the air, one wheel off and the load slid out behind it. */
export function buildBrokenCart() {
  const [K, G] = trio(71);
  const burn = (x, s) => (s > 0 ? clamp(1.15 - Math.abs(x - 1.6) * 0.6, 0, 1) : clamp(0.35 - Math.abs(x - 1.6) * 0.3, 0, 1));
  both(K, G, [-2.42, 0.2, 0], { roll: 0.5 }, () => {
    cartBody(K, G, 7, { burn, gone: (x, s) => s > 0 && x > 0.85 && x < 2.3, paint: [BARN[0], BARN[1], MUSTARD] });
    for (const s of [-1, 1]) limb(K, mid([3.4, -0.06, s * 0.6], [4.9, -0.12, s * 0.68], [6.35, 0.1, s * 0.56], 5), (t) => 0.09 - t * 0.02, (t, a, n, k) => FRAME[k % 2 ? 1 : 0], { sides: 6, stuff: SKIN.WOOD, capB: 0xb08a58 });
    K.rod([5.9, 0.02, -0.7], [5.9, 0.02, 0.7], 0.055, FRAME[1], { sides: 6, stuff: SKIN.WOOD });
    K.line([[5.9, 0, 0.5], [5.95, -0.5, 0.52], [5.7, -0.9, 0.5]], 0.03, 0x4a3626, { sides: 4, stuff: SKIN.LEATHER });
    K.rod([1.65, -0.34, -1.24], [1.65, -0.34, 1.16], 0.085, 0x4a321c, { sides: 7, stuff: SKIN.WOOD });
    for (const s of [-1, 1]) K.box(1.5, -0.36, s * 0.6 - 0.08, 1.8, -0.16, s * 0.6 + 0.08, OAK[1], { stuff: SKIN.WOOD });
    K.in([1.65, -0.34, -1.14], 0, () => cartWheel(K, 1));
  });
  // The other wheel, off and flat on the ground, half its spokes burned out.
  K.in([0.3, 0.1, 2.15], { yaw: 0.4, pitch: Math.PI / 2 + 0.05 }, () => {
    const n = 20;
    K.turn([0, 0, 0], 'z', [[0.86, -0.075], [1.06, -0.075, OAK[1], SKIN.WOOD], [1.08, -0.07, 0x5a5350, SKIN.IRON], [1.08, 0.07, 0x5a5350, SKIN.IRON], [1.06, 0.075, 0x5a5350, SKIN.IRON], [0.86, 0.075, (j) => (j > 3 && j < 13 ? 0x2a201a : OAK[2]), SKIN.WOOD], [0.86, -0.075, OAK[1], SKIN.WOOD]], { sides: n, smooth: false });
    K.turn([0, 0, 0], 'z', [[0, -0.14], [0.13, -0.14, IRON, SKIN.IRON], [0.24, -0.05, OAK[1], SKIN.WOOD], [0.24, 0.05, OAK[1], SKIN.WOOD], [0.13, 0.14, IRON, SKIN.IRON], [0, 0.14, IRON, SKIN.IRON]], { sides: 8 });
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU;
      const lost = k > 1 && k < 7;
      K.bar([Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0], [Math.cos(a) * (lost ? 0.36 + (k % 3) * 0.12 : 0.88), Math.sin(a) * (lost ? 0.36 + (k % 3) * 0.12 : 0.88), 0], 0.08, 0.11, lost ? 0x2a201a : OAK[2], { stuff: SKIN.WOOD, up: [0, 0, 1], to: lost ? [0.4, 0.5] : [0.8, 0.8], skip: 'n' });
    }
  });
  // The load slid out over the tail.
  for (let k = 0; k < 4; k++) K.in([-1.35 + k * 0.12, 0.24 + (k % 2) * 0.2, -0.7 + k * 0.44], { yaw: -Math.PI / 2 + (k - 1.5) * 0.18, pitch: Math.PI / 2 - 0.12 }, () => sheaf(K, { len: 1.9, r: 0.27, seed: 80 + k, butt: true, ears: 8, sides: 8 }));
  sackAt(K, [-2.45, 0, 1.25], 0.42, 1.1, { seed: 7, lying: true, yaw: 2.4 });
  gourd(K, G, [-2.1, 0, -1.5], 0.4, G_ORANGE, { seed: 5 });
  strewn(K, -1.6, 0, 1.6, 1.7, 18, 9);
  return pieces(K, G);
}

/* ------------------------------ the altar and the pit ------------------------------ */

/** An iron candle-tree: a stem on three feet, three arms, a fat candle on each. */
function candleTree(K, G, x, z) {
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.5;
    K.line([[x, 0.62, z], [x + Math.cos(a) * 0.2, 0.42, z + Math.sin(a) * 0.2], [x + Math.cos(a) * 0.44, 0.2, z + Math.sin(a) * 0.4]], 0.045, IRON, { sides: 5, stuff: SKIN.IRON });
  }
  K.rod([x, 0.5, z], [x, 4.0, z], 0.05, IRON, { sides: 6, stuff: SKIN.IRON });
  for (const y of [1.2, 2.2, 3.05]) K.turn([x, y, z], 'y', [[0.05, 0], [0.1, 0.05], [0.05, 0.1]], { sides: 7, color: 0x6a625c, stuff: SKIN.IRON });
  for (const s of [-1, 1]) K.line([[x, 2.85, z], [x + s * 0.3, 2.78, z], [x + s * 0.6, 2.98, z], [x + s * 0.64, 3.34, z]], 0.04, IRON, { sides: 5, stuff: SKIN.IRON });
  for (const [dx, y, h] of [[-0.64, 3.36, 0.62], [0, 4.0, 0.95], [0.64, 3.36, 0.55]]) {
    K.turn([x + dx, y - 0.03, z], 'y', [[0.05, 0], [0.2, 0.03, IRON], [0.22, 0.08, IRON], [0.12, 0.05, IRON]], { sides: 8, stuff: SKIN.IRON });
    candle(K, G, [x + dx, y + 0.02, z], { h, r: 0.1, wax: C.wax, flameH: 0.32 });
    K.line([[x + dx + 0.09, y + h * 0.95, z + 0.03], [x + dx + 0.1, y + h * 0.3, z + 0.05]], 0.025, C.waxLo, { sides: 4, stuff: SKIN.BONE });
  }
}

/**
 * The harvest altar: a sunburst of beaten copper lit from behind, a wheel of plaited wicker before it with sheaves round
 * its rim, a tithe banner either side; under it a board on stone plinths with the harvest heaped on it.
 */
export function buildAltar() {
  const [K, G] = trio(73);
  // The dais: a flagged step out into the hall, a higher one under the board.
  K.masonry(-7, -0.1, 0, 7, 0.17, 2.56, FIELD, { row: 0.3, long: 0.8, mortar: 0x2e2824, top: null, sides: 'xXZ', seed: 3 });
  for (let j = 0; j < 4; j++) {
    let x = -7;
    for (let k = 0; x < 6.99; k++) {
      const w = Math.min(7 - x, 0.8 + hash3(k, j, 3, 1232) * 0.75);
      const e = 7 - x - w < 0.4 ? 7 - x : w;
      K.box(x + 0.015, 0.1, j * 0.64 + 0.015, x + e - 0.015, 0.18 + hash3(k, j, 4, 1232) * 0.03, j * 0.64 + 0.625, pick(FIELD, k, j, 5), { stuff: SKIN.STONE, skip: 'd' });
      x += e;
    }
  }
  K.masonry(-6.1, 0.16, 0, 6.1, 0.5, 1.8, [0x857e73, 0x948d81, 0x787166], { row: 0.17, long: 1.1, mortar: 0x2e2824, top: 0x8a8378, sides: 'xXZ', seed: 5 });

  // The sunburst: rays of beaten copper, each folded along its middle so the light behind it breaks.
  const [Y, R] = [8, 4.45];
  const P = (a, r, z) => [Math.cos(a) * r, Y + Math.sin(a) * r, z];
  const band = [[0.9, 0xffd884], [1.9, 0xffb040], [3.1, 0xec7c1e], [4.45, 0xb84c12]];
  for (let k = 0; k < 24; k++) {
    const [a0, a1, a2] = [k, k + 0.5, k + 1].map((v) => ((v - 0.5) / 24) * TAU);
    for (let j = 0; j < 4; j++) {
      const [r0, r1, c] = [j ? band[j - 1][0] : 0, band[j][0], shade(band[j][1], k % 2 ? 0.82 : 1.04)];
      const z = (r, ridge) => 0.16 + (ridge ? (k % 2 ? 0.05 : 0.14) * Math.sin((r / R) * Math.PI * 0.86 + 0.2) : 0);
      for (const [a, b, s] of [[a0, a1, 0], [a1, a2, 1]]) {
        const q = [P(a, r0, z(r0, s)), P(a, r1, z(r1, s)), P(b, r1, z(r1, !s)), P(b, r0, z(r0, !s))];
        G.face(j ? q : [q[0], q[1], q[2]], [0, 0, 1], shade(c, s ? 0.86 : 1.06));
      }
    }
  }
  K.turn([0, Y, 0.02], 'z', [[4.42, 0], [4.62, 0, 0x4a2c14, SKIN.BRASS], [4.62, 0.2, 0x9a5a26, SKIN.BRASS], [4.4, 0.2, 0xb06a2c, SKIN.BRASS]], { sides: 36, smooth: false });
  // The wheel of wicker: a rim of two plaits, a hub, twelve spokes.
  for (const [r, w, tones] of [[4.33, 0.24, [WICKER[0], WICKER[2]]], [4.8, 0.28, [0x432810, WICKER[1]]]]) plait(K, along((t) => P(t * TAU, r, 0.42), 36), w, { sides: 5, tones, wild: 0.26 });
  for (let k = 0; k < 24; k++) {
    // Withies wound over the pair.
    const a = (k / 24) * TAU + 0.06;
    K.line([P(a, 4.12, 0.36), P(a, 4.3, 0.66), P(a + 0.02, 4.76, 0.7), P(a + 0.03, 5.04, 0.38)], 0.05, k % 2 ? WICKER[3] : C.twine, { sides: 4, stuff: SKIN.ROPE, ends: false });
  }
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    for (const s of [-1, 1]) K.line(along((t) => {
      const p = P(a, 0.7 + t * 3.5, 0.42 + Math.sin(t * 16 + (s > 0 ? 0 : Math.PI)) * 0.06);
      return go(p, [-Math.sin(a), Math.cos(a), 0], s * (0.08 + Math.cos(t * 16) * 0.05 * s));
    }, 7), 0.12, s > 0 ? WICKER[1] : WICKER[0], { sides: 4, stuff: SKIN.ROPE, ends: false });
  }
  for (const [r, w, c] of [[0.88, 0.16, WICKER[1]], [0.62, 0.14, WICKER[3]]]) plait(K, along((t) => P(t * TAU, r, 0.5), 16), w, { sides: 5, tones: [c, shade(c, 1.35)], wild: 0.25 });
  G.turn([0, Y, 0.42], 'z', [[0.5, 0], [0.42, 0.14, C.flameHi], [0, 0.22, C.flameCore]], { sides: 12 });
  // Sheaves round the rim, heads out, bound where they meet it.
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * TAU + 0.17;
    if (Math.sin(a) < -0.86) continue;
    K.in(P(a, 4.62, 0.74), { roll: a - Math.PI / 2 }, () => sheaf(K, { len: 2.05, r: 0.42, seed: 90 + k, ears: 9, sides: 7, tie: 0.32, tones: PALE, band: k % 2 ? C.patchHi : C.twine }));
  }
  titheBanner(K, [-6.72, 13.35, 0.24], 1.5, 8.2, 1);
  titheBanner(K, [6.72, 13.05, 0.24], 1.5, 7.9, 2);
  dolly(K, [-3.55, 4.9, 0.78], 1.7, 1);
  dolly(K, [3.55, 5.0, 0.78], 1.7, 2);

  // The board: an oak slab on two stone plinths.
  for (const x of [-4.3, 4.3]) {
    K.masonry(x - 0.72, 0.48, 0.52, x + 0.72, 1.76, 1.4, FIELD, { row: 0.32, long: 0.6, mortar: 0x2e2824, sides: 'xXZ', seed: 9 + x });
    K.box(x - 0.84, 1.74, 0.42, x + 0.84, 1.95, 1.52, FIELD[2], { stuff: SKIN.STONE });
  }
  K.boards([-5.9, 2.4, 1.62], [11.8, 0, 0], [0, 0, -1.34], 4, 0.4, (k) => [0x6a4a2c, 0x74532f, 0x614327, 0x7a5834][k], { gap: 0.02, ragged: 0.12 });
  for (const x of [-5.55, 5.55]) K.box(x - 0.1, 1.98, 0.24, x + 0.1, 2.43, 1.66, IRON, { stuff: SKIN.IRON });
  // The altar cloth, over the board and down its front, a sun-wheel worked on it.
  const drape = (u, v) => {
    const x = (u - 0.5) * 4.5;
    const t = v * 3.0;
    const f = Math.sin(u * 19) * 0.035;
    return t < 1.1 ? [x, 2.425, 0.56 + t] : [x * (1 + (t - 1.1) * 0.012), 2.4 - (t - 1.1) + (v > 0.99 ? (Math.floor(u * 9.99) % 2 ? 0.12 : 0) : 0), 1.68 + f * Math.min(1, (t - 1.1) * 1.4)];
  };
  K.cloth(10, 9, (i, j) => drape(i / 10, j / 9), (i, j) => (i === 0 || i === 9 || j === 8 ? MUSTARD : shade(RED[i % 2 ? 0 : 1], 0.96 + hash3(i, j, 1, 1233) * 0.08)), { out: [0, 0.5, 1], seams: true });
  const front = (x, y) => [x, y, 1.735];
  const W = 1.62;
  for (const [r, w] of [[0.6, 0.1], [0.22, 0.07]]) {
    const pts = along((t) => front(Math.cos(t * TAU) * r, W + Math.sin(t * TAU) * r), 18);
    ribbon(K, pts, pts.map(() => [0, 0, 1]), w, C.grainHi, { stuff: SKIN.CLOTH, lift: 0.012 });
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const pts = [0.2, 0.42, 0.62].map((r) => front(Math.cos(a) * r, W + Math.sin(a) * r));
    ribbon(K, pts, pts.map(() => [0, 0, 1]), 0.06, C.grainHi, { stuff: SKIN.CLOTH, lift: 0.01 });
  }
  // The harvest heaped on it; in the middle a great carved gourd with a fire in it, grinning at the hall.
  gourd(K, G, [0, 2.44, 0.98], 1.24, G_ORANGE, { carved: true, seed: 4, tall: 0.92, flat: 0.62, ribs: 12 });
  for (const [x, z, r, pal, tall] of [[-2.05, 0.92, 0.52, G_PALE, 0.8], [-2.95, 0.78, 0.42, G_GREEN, 0.95], [2.05, 0.96, 0.54, G_GREEN, 0.7], [3.05, 0.85, 0.44, G_ORANGE, 0.85], [3.9, 0.95, 0.35, G_PALE, 1.1]]) gourd(K, G, [x, 2.41, z], r, pal, { seed: Math.round(x * 3) + 9, tall });
  K.in([-4.25, 2.4, 0.95], 0, () => basket(K, { r: 0.5, h: 0.5, tones: [WICKER[3], WICKER[2]], band: RED[1], fill: [0xb8321f, 0xc8472a, 0xd2a436], sides: 11 }));
  for (const [x, z] of [[4.62, 0.8], [5.2, 1.1], [-5.3, 0.95]]) {
    K.orb([x, 2.5, z], [0.4, 0.2, 0.26], 0xa8702e, { rows: 5, sides: 9, from: 0.12, stuff: SKIN.ROUGH });
    for (let k = -1; k <= 1; k++) K.line([[x + k * 0.17 - 0.06, 2.66, z - 0.14], [x + k * 0.17, 2.705, z], [x + k * 0.17 + 0.06, 2.66, z + 0.14]], 0.022, 0xdcb272, { sides: 3, stuff: SKIN.ROUGH, ends: false });
  }
  for (let k = 0; k < 5; k++) cob(K, [-3.35 + k * 0.34, 2.48, 1.2 + (k % 2) * 0.05], [0.12 * (k - 2), 0.05, 1], 0.5, { wrap: k % 2 === 0, seed: k });
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) K.in([s * 5.35 + (k - 1) * 0.42, 2.42, 0.94 - (k % 2) * 0.12], { pitch: -0.2, roll: (1 - k) * 0.1 }, () => sheaf(K, { len: 3.0, r: 0.3, seed: 60 + k + s, ears: 8, sides: 8 }));
  // Candles the length of the board, wax run down the cloth's edge and the oak.
  for (let k = 0; k < 11; k++) {
    const x = -5.5 + k * 1.1 + (hash3(k, 1, 7, 1234) - 0.5) * 0.3;
    if (Math.abs(x) < 1.45) continue;
    const h = 0.5 + hash3(k, 2, 7, 1234) * 0.75;
    candle(K, G, [x, 2.4, 1.46], { h, r: 0.12, wax: C.wax, flameH: 0.34 });
    K.line([[x + 0.03, 2.42, 1.56], [x + 0.04, 2.38, 1.66], [x + 0.03, 2.0 - hash3(k, 3, 7, 1234) * 0.3, 1.655]], (t) => 0.04 + (t > 0.8 ? 0.02 : 0), C.waxLo, { sides: 4, stuff: SKIN.BONE });
    K.line([[x - 0.1, 2.4 + h * 0.96, 1.5], [x - 0.115, 2.4 + h * 0.35, 1.52]], 0.028, C.waxLo, { sides: 4, stuff: SKIN.BONE });
  }
  candleTree(K, G, -6.55, 2.05);
  candleTree(K, G, 6.55, 2.05);
  return pieces(K, G);
}

/** A withy of the burned effigy along `pts`, charred through and alight in places. */
function burnt(K, G, pts, r, seed, { sides = 5, live = 0.3 } = {}) {
  limb(K, pts, r, (t, a, n, k, j) => (hash3(k, j, seed, 1235) < live * 0.4 ? [C.ember] : mix(0x2a2019, 0x5a5048, hash3(k, j, seed, 1236) * 0.7)), { sides, stuff: SKIN.ROUGH, smooth: 0.6, G, capA: 0x3a2c22, capB: 0x3a2c22 });
}

/** What is left of the last wicker effigy in its pit: a ring of stones, ash and embers, the ribs still standing. */
export function buildEffigyPit(r) {
  const [K, G] = trio(79);
  const n = Math.round(r * 7);
  for (let k = 0; k < n; k++) {
    const q = (i) => hash3(k, i, 1, 1237);
    const a = (k / n) * TAU;
    const w = ((r + 0.05) * TAU) / n;
    const h = 0.42 + q(1) * 0.3;
    const soot = q(2) < 0.35 ? 0.62 : 1;
    K.in([Math.cos(a) * (r + 0.02), 0, Math.sin(a) * (r + 0.02)], { yaw: Math.PI / 2 - a + (q(3) - 0.5) * 0.2, roll: (q(4) - 0.5) * 0.14 }, () => K.chunk([0, h * 0.36, 0], [w * 0.56, h * 0.72, 0.36 + q(5) * 0.12], shade(pick(FIELD, k, 1, 3), soot), { seed: k + 5, n: 7, stuff: SKIN.STONE, under: 0.55 }));
  }
  // The ash: drifted up round the bones, black and still red where it is deep.
  const [nu, nv] = [22, 5];
  const at = (i, j) => {
    const a = ((i % nu) / nu) * TAU;
    const o = (1 - j / nv) * (r - 0.12);
    const [x, z] = [Math.cos(a) * o, Math.sin(a) * o];
    return [x, 0.05 + vnoise(x * 1.1 + 9, z * 1.1 + 9, 1238) * 0.34 * (0.5 + 0.5 * (1 - o / r)), z];
  };
  shell(K, nu, nv, at, null, { wrap: true, smooth: 0.8, stuff: SKIN.EARTH, paint: (i, j, p) => mix(0x2c2622, 0x968e86, clamp(vnoise(p[0] * 1.6 + 3, p[2] * 1.6 + 3, 1239) * 1.5 - 0.35, 0, 1)) });
  const level = (x, z) => 0.05 + vnoise(x * 1.1 + 9, z * 1.1 + 9, 1238) * 0.34 * (0.5 + 0.5 * (1 - Math.hypot(x, z) / r));
  for (let k = 0; k < 30; k++) {
    const q = (i) => hash3(k, i, 2, 1240);
    const p = polar(q(1) * TAU, Math.sqrt(q(2)) * (r - 0.55));
    const y = level(p[0], p[2]);
    const s = 0.08 + q(3) * 0.1;
    if (k % 3) G.orb([p[0], y, p[2]], [s, s * 0.55, s], k % 2 ? C.ember : C.flame, { rows: 3, sides: 5, from: 0.4 });
    else K.chunk([p[0], y + s * 0.3, p[2]], [s * 1.6, s * 1.2, s * 1.3], 0x2a221d, { seed: k, n: 6, stuff: SKIN.DARK });
  }
  // The fallen ribcage of the wicker man, arching out of the ash, and the backbone it hangs from.
  for (let k = 0; k < 6; k++) {
    const x = -1.4 + k * 0.52;
    const top = 2.1 - Math.abs(k - 2.4) * 0.22;
    burnt(K, G, along((t) => [x + Math.sin(t * Math.PI) * 0.16, 0.05 + Math.sin(t * Math.PI) ** 0.8 * top * 0.62, Math.cos(t * Math.PI) * -1.15], k === 4 ? 5 : 9, 0, k === 4 ? 0.52 : 1), (t) => 0.13 - Math.abs(t - 0.5) * 0.06, 20 + k);
  }
  burnt(K, G, [[-1.75, 0.86, 0], [-1.0, 1.25, 0.02], [0, 1.4, 0], [0.9, 1.2, -0.02], [1.5, 0.8, 0]], (t) => 0.2 - Math.abs(t - 0.5) * 0.12, 31, { sides: 6 });
  for (const z of [-0.62, 0.55]) burnt(K, G, [[-1.5, 0.62, z * 1.3], [-0.3, 0.98, z], [1.0, 0.82, z * 1.1]], 0.06, 33 + z, { sides: 4 });
  // A leg, and an arm that lies out along the stones.
  burnt(K, G, [[1.55, 0.2, 0.9], [2.0, 0.85, 0.35], [2.45, 0.25, -0.75]], (t) => 0.2 - t * 0.06, 41, { sides: 6 });
  burnt(K, G, [[-0.9, 0.3, 1.3], [-0.2, 0.42, 2.0], [0.8, 0.28, 2.2]], (t) => 0.14 - t * 0.05, 43);
  for (let k = 0; k < 4; k++) burnt(K, G, [[0.8, 0.28, 2.2], [1.05, 0.38, 2.16 + (k - 1.5) * 0.12], [1.3, 0.2, 2.12 + (k - 1.5) * 0.22]], 0.035, 45 + k, { sides: 4 });
  // The burst cage of its head: staves drawn together at the crown, two hoops, one side blown out.
  const h = [-2.1, 0.12, -0.85];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    burnt(K, G, along((t) => go(h, [Math.cos(a) * Math.sin(t * Math.PI) ** 0.8 * 0.72, 1.45 * t, Math.sin(a) * Math.sin(t * Math.PI) ** 0.8 * 0.72], 1), 6, 0.05, k === 2 || k === 3 ? 0.45 : 0.98), 0.05, 50 + k, { sides: 4 });
  }
  for (const [y, w] of [[0.5, 0.7], [0.95, 0.66]]) burnt(K, G, along((t) => go(h, [Math.cos(t * 4.6 + 2.6) * w, y, Math.sin(t * 4.6 + 2.6) * w], 1), 9), 0.045, 60 + y * 10, { sides: 4 });
  G.orb([h[0], 0.3, h[2]], [0.38, 0.16, 0.38], C.ember, { rows: 4, sides: 7, from: 0.45 });
  flame(G, [h[0], 0.34, h[2]], 0.62, 0.2, [C.ember, C.flame, C.flameHi], { seed: 3, tongues: 3 });
  flame(G, [0.3, 0.3, 0.2], 0.42, 0.15, [C.ember, C.flame, C.flameHi], { seed: 5, tongues: 3 });
  return pieces(K, G);
}

/* ------------------------------ Hollin Fields ------------------------------ */

/**
 * The burned tithe barn: a great timber-framed barn, its gable higher than the rune gate that stands in its doorway. The
 * thatch sags along the ridge and has holes in it down to the rafters; the far corner, where the fire took, is burned to
 * charred ribs and ragged wall stubs. +z is out through the doorway; origin at the doorway.
 */
export function buildBarnRuin() {
  const [K, G] = trio(83);
  const [X, F, B, DOOR, EAVE] = [7.38, -0.88, -12.62, 3.75, 5.75];
  const L = F - B;
  /** The roof's height over (x, z): pitched from the eaves to the ridge, the ridge sagging between the gables. */
  const roofY = (x, z) => 5.25 + (8.12 - Math.abs(x)) * 0.9 - Math.sin(clamp((z - B) / L, 0, 1) * Math.PI) * 1.05 * (1 - Math.abs(x) / 8.12);
  /** How burned (0 sound, 1 gone): the fire took at the back corner on the right and ran up the roof. */
  const burn = (x, y, z) => 1.3 - Math.hypot(x - X, (z + 11.1) * 0.9) / 7.5 + y * 0.016;
  const fire = (p) => clamp((burn(...p) - 0.42) * 2.2, 0, 1);
  /** Whether thatch still lies on the roof. */
  const thatched = (x, z) => {
    const n = vnoise(x * 0.44 + 20, z * 0.44 + 20, 941);
    if (burn(x, 7, z) + (n - 0.5) * 0.5 > 0.74) return false;
    if (Math.hypot(x + 3.75, (z + 6.9) * 0.8) < 1.3 + (vnoise(x * 1.6 + 30, z * 1.6 + 30, 942) - 0.5) * 0.8) return false;
    return Math.hypot(x - 3, (z + 2.9) * 0.9) > 0.8 + (vnoise(x * 1.6 + 30, z * 1.6 + 30, 943) - 0.5) * 0.5;
  };
  const beam = (a, b, w, h, seed, o = {}) => {
    const wood = FRAME[seed % 3];
    return timber(K, G, a, b, w, h, { seed, wood, burn: (t) => fire(lerp3(a, b, t)), step: 1.1, live: 0.22, ...o });
  };

  /* The walls: a stone footing, then boards standing on it, barn red weathered bare in places and charred toward the fire. */
  const Q = { row: 0.28, long: 0.7, mortar: 0x4a443c, top: FIELD[2] };
  K.masonry(-X - 0.15, -0.3, F - 0.15, -DOOR - 0.1, 0.72, F + 0.18, FIELD, { ...Q, seed: 1 });
  K.masonry(DOOR + 0.1, -0.3, F - 0.15, X + 0.15, 0.72, F + 0.18, FIELD, { ...Q, seed: 2 });
  K.masonry(-X - 0.15, -0.3, B - 0.15, X + 0.15, 0.72, B + 0.18, FIELD, { ...Q, seed: 3 });
  for (const s of [-1, 1]) K.masonry(s * X - 0.16, -0.3, B + 0.18, s * X + 0.16, 0.72, F - 0.15, FIELD, { ...Q, seed: 5 + s, sides: 'xX' });
  /**
   * A wall of boards from `a` along `u`, facing `n`, `len` long: `top(l)` is how high it stands at l, `holes` list what is
   * cut out of it as [l0, l1, y0, y1].
   */
  const boarding = (a, u, n, len, top, holes, seed) => {
    const m = Math.round(len / 0.48);
    for (let k = 0; k < m; k++) {
      const q = (i) => hash3(k, i, seed, 1241);
      const [l0, l1] = [(k / m) * len + 0.012, ((k + 1) / m) * len - 0.012];
      const lm = (l0 + l1) / 2;
      const where = (l, y, d = 0) => go([a[0] + u[0] * l, y, a[2] + u[2] * l], n, d);
      const scorch = burn(...where(lm, 2)) + (q(1) - 0.5) * 0.2;
      const bare = q(2) > 0.76;
      const tone = bare ? pick([0x8a745a, 0x7c6850, 0x94806a], k, 1, seed) : shade(pick(BARN, k, 2, seed), 0.94 + q(3) * 0.12);
      const [t0, t1] = [top(l0), top(l1)];
      const cuts = holes.filter(([p, r]) => lm > p && lm < r).sort((p, r) => p[2] - r[2]);
      const runs = [];
      let y = 0.7;
      for (const [, , c0, c1] of cuts) {
        if (c0 > y + 0.05) runs.push([y, c0, c0]);
        y = Math.max(y, c1);
      }
      if (Math.min(t0, t1) > y + 0.05) runs.push([y, t0, t1]);
      const d = (q(4) - 0.5) * 0.05;
      const hang = q(5) > 0.93 && !cuts.length ? 0.05 : 0;
      for (const [y0, ya, yb] of runs) {
        // Long boards are drawn in two lengths, so the soot can climb them.
        const ym = (y0 + Math.min(ya, yb)) / 2;
        const steps = Math.min(ya, yb) - y0 > 2.4 ? [[y0, y0, ym, ym], [ym, ym, ya, yb]] : [[y0, y0, ya, yb]];
        for (const [b0, b1, c0, c1] of steps) {
          const pts = [[l0, b0], [l1, b1], [l1 + hang, c1], [l0 + hang, c0]];
          const e = pts.map(([l, yy]) => clamp((burn(...where(l, yy)) + (q(1) - 0.5) * 0.2 - 0.42) * 2.2, 0, 1));
          const dirt = pts.map(([, yy]) => (yy < 0.9 ? 0.74 : 1));
          const c = mix(tone, 0x5a5048, clamp((scorch - 0.5) * 1.6, 0, 0.85));
          K.next();
          K.of(SKIN.WOOD, UP);
          for (const g of [1, -1]) K.face(pts.map(([l, yy]) => where(l, yy, g > 0 ? 0.06 + d : -0.04 + d)), go([0, 0, 0], n, g), g > 0 ? c : shade(c, 0.62), { rims: [0, 1, c0 === ya ? 1 : 0, 1], tones: e.map((v, i) => (1 - v * 0.84) * dirt[i]) });
          for (const [i, g] of [[0, -1], [1, 1]]) {
            const l = i ? l1 : l0;
            const [lo, hi] = i ? [b1, c1] : [b0, c0];
            K.face([where(l, lo, 0.06 + d), where(l + hang, hi, 0.06 + d), where(l + hang, hi, -0.04 + d), where(l, lo, -0.04 + d)], go([0, 0, 0], u, g), shade(c, 0.6 * (1 - e[i] * 0.7)), { rims: [0, 0, 0, 0] });
          }
          K.of(SKIN.END).face([where(l0 + hang, c0, 0.06 + d), where(l1 + hang, c1, 0.06 + d), where(l1 + hang, c1, -0.04 + d), where(l0 + hang, c0, -0.04 + d)], UP, shade(c, 1 - e[2] * 0.7), { rims: [1, 0, 0, 0] });
          // Its burned head still glows.
          if (e[2] > 0.7 && c0 === ya && q(6) < 0.62) {
            const edge = [0, 0.35, 0.7, 1].map((t) => go(lerp3(where(l0 + hang, c0, 0.061 + d), where(l1 + hang, c1, 0.061 + d), t), UP, -0.05 - hash3(k, t * 10, seed, 1242) * 0.09));
            ribbon(G, edge, edge.map(() => n), (t) => 0.05 * (0.5 + Math.sin(t * 9 + k) * 0.5) + 0.01, (t, i) => (i === 1 ? C.flame : C.ember), { lift: 0.008 });
          }
        }
      }
    }
    K.of();
  };
  const rag = (l, s, a = 1) => vnoise(l * 0.75 + 11, s + 0.5, 946) * a + hash3(Math.floor(l / 0.48), s, 3, 1243) * 0.5 * a;
  const gable = (x, z) => roofY(x, z) - 0.42;
  // The front: the doorway, the loft window over it, boards gone from the gable on the burned side.
  boarding([-X, 0, F], [1, 0, 0], [0, 0, 1], X * 2, (l) => gable(l - X, F), [
    [X - DOOR, X + DOOR, 0, 8.2], [X - 1.05, X + 1.05, 8.95, 10.85],
    [X + 2.3, X + 2.8, 8.4, 9.7], [X + 3.7, X + 4.2, 6.9, 8.5], [X - 4.4, X - 3.9, 7.3, 8.1],
  ], 1);
  boarding([X, 0, B], [-1, 0, 0], [0, 0, -1], X * 2, (l) => Math.min(gable(X - l, B), l > X ? 3 + rag(l, 2, 5.5) : 1.2 + rag(l, 4, 1.9)), [], 2);
  boarding([-X, 0, B], [0, 0, 1], [-1, 0, 0], L, (l) => EAVE - (vnoise(l * 0.8 + 5, 3, 947) > 0.74 ? 1 : 0), [[5.3, 5.8, 3.4, 5.9]], 3);
  boarding([X, 0, F], [0, 0, -1], [1, 0, 0], L, (l) => (l < 4.6 ? EAVE - (l > 3.6 ? rag(l, 5, 1.4) : 0) : 1 + rag(l, 6, 1.5) + Math.max(0, 6.4 - l) * 1.3), [], 4);

  /* The frame: posts at the corners, at the door and under every tie beam. */
  const bays = [-10.62, -8.62, -6.62, -4.62, -2.62];
  const post = (x, z, top, seed) => beam([x, -0.1, z], [x, top, z], 0.62, 0.62, seed, { up: [0, 0, 1] });
  post(-X, F + 0.06, EAVE + 0.3, 1);
  post(X, F + 0.06, EAVE + 0.3, 2);
  post(-X, B, 5.4, 3);
  splinters(K, post(X, B, 2.3, 4).at(-1), UP, 3, { len: 0.8, n: 5 });
  for (const [k, s] of [-1, 1].entries()) post(s * (DOOR + 0.2), F + 0.08, 8.3, 5 + k);
  for (const [k, z] of bays.entries()) {
    post(-X, z, EAVE + 0.25, 7 + k);
    const top = z > -5 ? EAVE + 0.25 : [1.9, 2.7, 3.6][k];
    const R = post(X, z, top, 12 + k);
    if (z < -5) splinters(K, R.at(-1), UP, k + 5, { len: 1, n: 5 });
  }
  // On the front: the lintel over the door, the tie beam at the eaves, a collar, a king post, braces and pegs.
  const O = F + 0.2;
  beam([-DOOR - 0.6, 8.0, O], [DOOR + 0.6, 8.0, O], 0.5, 0.6, 18);
  for (const s of [-1, 1]) {
    beam([s * (DOOR + 0.5), EAVE + 0.12, O], [s * (X + 0.3), EAVE + 0.12, O], 0.42, 0.5, 20 + s);
    beam([s * (DOOR + 0.5), 5.3, O], [s * (X - 0.3), 2.55, O], 0.3, 0.4, 23 + s);
    beam([s * (DOOR + 0.35), 8.35, O], [s * 2.55, 10.0, O], 0.3, 0.36, 26 + s);
    for (const [x, y] of [[DOOR + 0.2, 7.95], [DOOR + 0.2, 5.8], [X, 5.85]]) K.rod([s * x, y, O + 0.1], [s * x, y, O + 0.34], 0.06, 0xa88454, { sides: 6, stuff: SKIN.END });
    // The rafters of the gable, and the barge boards under the thatch's edge.
    beam([s * 8.0, roofY(8.0, F) - 0.36, O], [0, roofY(0, F) - 0.34, O], 0.34, 0.46, 30 + s);
    for (const z of [B, ...bays, -1.4]) {
      const at = (x) => [s * x, roofY(x, z) - 0.42, z];
      const hot = burn(s * 4, 7, z) > 0.86;
      const gone = z === B && s > 0;
      if (gone) continue;
      const R = beam(at(7.9), at(hot ? 5.6 - (z + 13) * 0.3 : z === B ? 2.6 : 0), 0.3, 0.36, 40 + Math.round(z) + s, { sag: 0.1 });
      if (hot || z === B) splinters(K, R.at(-1), unit(sub(at(2), at(5))), 7 + s, { len: 0.9, n: 5 });
    }
    // A purlin along each slope, burned off where the fire ran.
    const end = s < 0 ? B : -7.4;
    beam([s * 4.2, roofY(4.2, end) - 0.75, end], [s * 4.2, roofY(4.2, F) - 0.7, F], 0.26, 0.3, 60 + s, { sag: 0.25 });
  }
  beam([-2.75, 11.1, O], [2.75, 11.1, O], 0.34, 0.44, 33);
  beam([0, 11.2, O], [0, 12.2, O], 0.36, 0.34, 34, { up: [0, 0, 1] });
  for (const z of bays) {
    const hot = burn(3, EAVE, z) > 0.8;
    const x1 = hot ? 1.5 - (z + 10.6) * -0.9 : X;
    const R = beam([-X, EAVE + 0.1, z], [x1, EAVE + 0.1 - (hot ? 0.5 : 0), z], 0.42, 0.5, 65 + Math.round(-z), { sag: 0.1 });
    if (hot) splinters(K, R.at(-1), [1, -0.1, 0], 9 + Math.round(z), { len: 1.1, n: 6 });
    for (const s of hot ? [-1] : [-1, 1]) beam([s * (X - 0.2), 4.3, z], [s * (X - 1.7), EAVE - 0.05, z], 0.26, 0.3, 70 + Math.round(-z) + s);
  }
  beam([0, roofY(0, -8.2) - 0.42, -8.2], [0, roofY(0, F) - 0.42, F + 0.5], 0.4, 0.44, 80, { sag: 0.35 });

  /* The thatch: courses of reed, weathered grey-green toward the eaves, scorched round the holes, a roll on the ridge. */
  for (const s of [-1, 1]) {
    const [z0, z1, cols, rows] = [B - 0.55, F + 1.15, 30, 12];
    thatchSlope(K, (u, v) => {
      const [x, z] = [s * (8.35 - v * 8.3), z1 + (z0 - z1) * u];
      return [x, roofY(x, z) - 0.05 + Math.sin(u * 23 + v * 9) * 0.03, z];
    }, [s * 0.67, 0.74, 0], {
      rows, cols, seed: 85 + s, thick: 0.13, ragged: 0.34, under: 0x5a4a26,
      dress: (u, v, c) => {
        const [x, z] = [s * (8.35 - v * 8.3), z1 + (z0 - z1) * u];
        if (!thatched(x, z)) return null;
        const near = [[0.6, 0], [-0.6, 0], [0, 0.7], [0, -0.7]].some(([a, b]) => !thatched(x + a, z + b));
        const b = burn(x, 7, z);
        if (near && b > 0.3) {
          if (hash3(x * 7, z * 7, 2, 1244) > 0.55) G.orb([x, roofY(x, z) + 0.12, z], [0.16, 0.06, 0.12], hash3(x, z, 3, 1244) > 0.5 ? C.ember : C.flame, { rows: 3, sides: 5, from: 0.4 });
          return mix(0x2a2018, 0x5a4630, hash3(x * 4, z * 4, 1, 1244));
        }
        const old = clamp(1 - v * 2.6, 0, 1) * vnoise(x * 0.7 + 40, z * 0.5 + 40, 1245);
        return shade(mix(mix(c, 0x8c8a5c, 0.35), 0x5e6a38, clamp(old * 1.5 - 0.2, 0, 0.85)), near ? 0.7 : 1);
      },
    });
  }
  // The ridge roll, bound down with hazel.
  const crest = (z) => roofY(0, z) + 0.18;
  let run = [];
  for (let k = 0; k <= 26; k++) {
    const z = F + 1.1 - (k / 26) * (L + 1.5);
    const on = k < 26 && thatched(0.2, z);
    if (on) run.push([0, crest(z), z]);
    if (on || run.length < 2) {
      if (!on) run = [];
      continue;
    }
    limb(K, run, (t) => 0.42 + Math.sin(t * 40) * 0.02, (t, a, n, i, j) => shade(pick([0xb8a060, 0xa8904e, 0xc4ac6c], i, j, 3), 1), { sides: 8, stuff: SKIN.STRAW, capA: 0x9a8248, capB: 0x4a3a22, smooth: 0.8 });
    for (let i = 0; i < run.length; i += 2) {
      const [, y, zz] = run[i];
      K.line([[-0.9, y - 0.62, zz], [-0.42, y + 0.06, zz + 0.05], [0, y + 0.45, zz], [0.42, y + 0.06, zz - 0.05], [0.9, y - 0.62, zz]], 0.045, 0x6a4c2c, { sides: 4, stuff: SKIN.ROUGH, ends: false });
    }
    run = [];
  }
  for (const [x, z, yaw] of [[0, -2.2, 0.3], [0.1, -4.0, 2.7], [-0.05, -6.1, 0.8]]) crow(K, G, [x, crest(z) + 0.4, z], { yaw, size: 1.05, seed: Math.round(-z) });

  /* The loft: its window lit from within, one shutter hanging by a hinge, the hoist beam and its hook over it. */
  for (const [y, c] of [[8.95, C.flame], [9.6, C.flameHi], [10.25, C.flameCore]]) G.face([[-0.98, y, F - 0.1], [0.98, y, F - 0.1], [0.98, y + 0.66, F - 0.1], [-0.98, y + 0.66, F - 0.1]], [0, 0, 1], c);
  for (const s of [-1, 1]) beam([s * 1.12, 8.75, O - 0.02], [s * 1.12, 10.95, O - 0.02], 0.24, 0.24, 90 + s, { up: [0, 0, 1] });
  for (const y of [8.82, 10.88]) beam([-1.3, y, O], [1.3, y, O], 0.3, 0.26, 92 + Math.round(y));
  K.box(-0.07, 8.95, F - 0.04, 0.07, 10.8, F + 0.08, FRAME[2], { stuff: SKIN.WOOD });
  K.box(-1.02, 9.82, F - 0.04, 1.02, 9.94, F + 0.08, FRAME[2], { stuff: SKIN.WOOD });
  K.in([-1.32, 10.7, O + 0.16], { roll: 0.17 }, () => {
    K.boards([-1.05, -1.9, 0.05], [0, 1.9, 0], [1.0, 0, 0], 4, 0.07, (k) => BARN[k % 4], { ragged: 0.05 });
    for (const y of [-1.5, -0.4]) K.box(-1.02, y - 0.07, 0.05, -0.02, y + 0.07, 0.1, IRON, { stuff: SKIN.IRON });
  });
  beam([0, 11.62, F - 0.6], [0, 11.62, F + 2.3], 0.3, 0.36, 95);
  K.turn([0, 11.36, F + 2.0], 'x', [[0.05, -0.08], [0.2, -0.08, IRON], [0.15, 0, 0x6a4a2c, SKIN.WOOD], [0.2, 0.08, IRON], [0.05, 0.08, IRON]], { sides: 10, stuff: SKIN.IRON });
  K.line([[0, 11.2, F + 2.16], [0.02, 10.6, F + 2.17], [0, 10.0, F + 2.16]], 0.03, C.twine, { sides: 4, ends: false });
  K.line([[0, 10.02, F + 2.16], [0, 9.8, F + 2.16], [0.12, 9.66, F + 2.16], [0.02, 9.56, F + 2.16], [-0.12, 9.68, F + 2.16]], 0.04, 0x7a706a, { sides: 5, stuff: SKIN.IRON });
  crow(K, G, [0, 11.8, F + 1.75], { yaw: 0.2, size: 1.05, seed: 9 });
  // A lantern on an iron bracket either side of the door.
  for (const s of [-1, 1]) {
    const x = s * 5.55;
    K.box(x - 0.1, 4.7, O - 0.12, x + 0.1, 5.75, O - 0.02, IRON, { stuff: SKIN.IRON });
    K.line([[x, 5.55, O - 0.05], [x, 5.66, O + 0.5], [x, 5.55, O + 0.86]], 0.05, IRON, { sides: 5, stuff: SKIN.IRON });
    K.line([[x, 4.85, O - 0.05], [x, 5.05, O + 0.3], [x, 5.58, O + 0.55]], 0.036, IRON, { sides: 5, stuff: SKIN.IRON });
    lamp(K, G, [x, 5.55, O + 0.84], { w: 1.02, h: 1.44, drop: 0.2 });
  }
  // The great doors, off their hinges: one still leans on the wall inside.
  K.in([-5.2, 0.1, F - 0.55], { pitch: -0.1 }, () => {
    K.boards([-1.3, 0, 0.06], [0, 5.2, 0], [2.6, 0, 0], 6, 0.09, (k) => BARN[(k * 3) % 4], { ragged: 0.12 });
    for (const y of [0.9, 4.2]) K.box(-1.3, y - 0.16, 0.06, 1.3, y + 0.16, 0.15, FRAME[2], { stuff: SKIN.WOOD });
  });

  /* Inside: floorboards broken through at the door (the way down), ash and burned hay heaped where the roof came down. */
  const hole = (x) => {
    const e = 1 - ((x + 0.1) / 2.35) ** 2;
    return e > 0 ? Math.sqrt(e) * 1.62 : 0;
  };
  const cols = 22;
  for (let k = 0; k < cols; k++) {
    const w = (X * 2 - 0.4) / cols;
    const x = -X + 0.2 + (k + 0.5) * w;
    const h = hole(x) * (0.82 + hash3(k, 1, 1, 1246) * 0.36);
    for (const [a, b, n] of h > 0.2 ? [[B + 0.2, -2.62 - h, 1], [-2.62 + h, F - 0.1, 2]] : [[B + 0.2, F - 0.1, 3]]) {
      if (b - a < 0.15) continue;
      const R = timber(K, null, [x, 0.13, a], [x, 0.13 - (n === 1 ? h * 0.09 : 0), b], w - 0.03, 0.12, { seed: k + n, wood: FRAME[(k + n) % 3], burn: (t) => clamp((burn(x, 0, a + (b - a) * t) - 0.25) * 1.5, 0, 0.9), step: 2.6, ends: n < 3 ? 'ab' : '' });
      if (n === 1) splinters(K, R.at(-1), [0, -0.25, 1], k, { n: 2, len: 0.35, color: 0x7a5c3a });
    }
  }
  K.of(SKIN.DARK).face([[-2.7, 0.03, -4.6], [2.5, 0.03, -4.6], [2.5, 0.03, -0.9], [-2.7, 0.03, -0.9]], UP, 0x0a0705, { rims: [0, 0, 0, 0] });
  K.of();
  for (const [x, z, r, h, seed] of [[1.6, -10.2, 2.3, 1.0, 1], [5.3, -4.0, 1.5, 0.7, 2], [-3.6, -8.2, 1.7, 0.6, 3]]) {
    const n = 13;
    shell(K, n, 4, (i, j) => {
      const a = ((i % n) / n) * TAU;
      const o = (1 - j / 4) * r * (0.85 + hash3(i % n, seed, 1, 1247) * 0.3);
      return [x + Math.cos(a) * o, 0.14 + h * (j / 4) ** 0.7 * (0.85 + hash3(i % n, j, seed, 1248) * 0.3), z + Math.sin(a) * o];
    }, null, { wrap: true, smooth: 0.7, stuff: SKIN.STRAW, paint: (i, j) => mix(0x2a221c, [0x8a8078, 0x7a6234][seed % 2], hash3(i % n, j, seed, 1249) * 0.8) });
    for (let k = 0; k < 7; k++) {
      const p = polar(k * 2.4, r * 0.62 * Math.sqrt((k + 0.5) / 7));
      G.orb([x + p[0], 0.14 + h * (1 - Math.hypot(p[0], p[2]) / r) ** 0.7 * 0.98, z + p[2]], [0.13, 0.07, 0.11], k % 2 ? C.ember : C.flame, { rows: 3, sides: 5, from: 0.4 });
    }
  }
  // The loft floor over the front bay, with the year's sheaves on it, and the ridge beam of the burned bays, fallen.
  K.boards([-X + 0.3, 6.45, F - 0.3], [X * 2 - 0.6, 0, 0], [0, 0, -3.4], 6, 0.12, (k) => FRAME[k % 3], { ragged: 0.1 });
  for (let k = 0; k < 7; k++) K.in([-5.4 + k * 1.75, 6.45, -3.3 + (k % 2) * 0.3], { pitch: 0.3, roll: (k - 3) * 0.02 }, () => sheaf(K, { len: 2.3, r: 0.44, seed: 100 + k, ears: 6, sides: 7 }));
  timber(K, G, [-5.6, 0.5, -11], [1.6, 3.3, -5.2], 0.46, 0.5, { seed: 97, burn: patchy(3, 0.6, 1, 4), live: 0.5, step: 0.9 });
  return pieces(K, G);
}

/** A patch of the reaped field: rows of stubble, cut sheaves left lying on it, on some a small shock of three. */
export function buildStubble(seed) {
  const [K, G] = trio(seed * 89 + 47);
  const q = luck(seed, 1250);
  K.of(SKIN.STRAW, UP);
  for (let row = 0; row < 7; row++) for (let k = 0; k < 18; k++) {
    const j = row * 18 + k;
    if (vnoise(k * 0.35 + 3, row * 1.7 + seed * 5, 1251) > 0.66) continue;
    const [x, z] = [-1.74 + k * 0.205 + (q(j, 1) - 0.5) * 0.12, -1.6 + row * 0.53 + (q(j, 2) - 0.5) * 0.07];
    const h = 0.14 + q(j, 3) * 0.14;
    // A tuft: three cut straws leaning off one root.
    for (let i = 0; i < 2; i++) {
      const a = q(j, 4 + i) * TAU;
      const [c, s] = [Math.cos(a) * 0.085, Math.sin(a) * 0.085];
      const t = [x + Math.cos(a + 1.3) * 0.05, h * (1 - i * 0.22), z + Math.sin(a + 1.3) * 0.05];
      K.next();
      const tone = [0xa88c40, 0xc0a24e, 0xd2b45e][(j + i) % 3];
      for (const g of [1, -1]) K.face([[x - c, -0.03, z - s], [x + c, -0.03, z + s], [t[0] + c * 0.55, t[1], t[2] + s * 0.55], [t[0] - c * 0.7, t[1] * 0.78, t[2] - s * 0.7]], [-s * g, 0.02, c * g], tone, { rims: [0, 0, 1, 0], tones: [0.6, 0.6, 1.1, 1.1] });
    }
  }
  K.of();
  if (seed % 3 === 0) for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + seed;
    K.in(polar(a, 0.42), { yaw: Math.PI / 2 - a, pitch: -0.3 }, () => sheaf(K, { len: 1.18, r: 0.2, seed: seed * 5 + k, ears: 7, sides: 7 }));
  } else {
    const down = (x, z, yaw, r, i) => K.in([x, r * 0.8, z], { yaw, pitch: Math.PI / 2 }, () => K.in([0, -0.65, 0], 0, () => sheaf(K, { len: 1.4, r, seed: seed * 5 + i, ears: 8, sides: 7, butt: true })));
    down(0, 0, seed * 1.7, 0.21, 1);
    if (seed % 2) down(-0.85, 0.84, seed * 1.7 + 1.4, 0.18, 2);
  }
  strewn(K, 0, 0, 1.6, 1.6, 12, seed, { long: 0.5 });
  return pieces(K, G);
}

/**
 * A scarecrow on its pole, arms out, a crow on its hat: a red coat gone to rags, patched in mustard and sackcloth, a
 * scarf, a pale sack head with button eyes and a stitched grin, straw at cuff, collar and hem.
 */
export function buildScarecrow() {
  const [K, G] = trio(97);
  const q = luck(1, 1252);
  limb(K, along((t) => [Math.sin(t * 4) * 0.03, t * 5.4, 0], 6, -0.04, 1), (t) => 0.15 - t * 0.03, (t, a, n, k, j) => shade(FRAME[j % 3], 0.95 + (k % 3) * 0.05), { sides: 6, stuff: SKIN.ROUGH });
  limb(K, along((t) => [-2.08 + t * 4.16, 3.92 - Math.abs(t - 0.5) * 0.12, 0], 4), (t) => 0.11 - Math.abs(t - 0.5) * 0.05, () => FRAME[1], { sides: 6, stuff: SKIN.ROUGH, capA: 0xb08a58, capB: 0xb08a58 });
  // The coat: skirts in deep folds, open down the front, gone to rags at the hem.
  const nu = 20;
  const hem = (i) => 1.72 + (i % 3 === 1 ? 0.3 : 0) + q(i, 1) * 0.3;
  const rows = [[0, 0.98, 0.6], [0.32, 0.86, 0.54], [0.62, 0.72, 0.46], [1.0, 0.62, 0.42], [1.55, 0.7, 0.46], [2.05, 0.76, 0.44], [2.38, 0.6, 0.36], [2.5, 0.26, 0.2]];
  const skin = (i, j) => {
    // Round from one lapel to the other; the two never quite meet.
    const u = i / nu;
    const a = Math.PI / 2 + 0.1 + u * (TAU - 0.2);
    const [y, rx, rz] = rows[j];
    const fold = j < 4 ? Math.sin(u * TAU * 7 + 0.8) * 0.075 * (1 - j / 4.4) : 0;
    return [Math.cos(a) * (rx + fold), j ? 1.85 + y : hem(i), Math.sin(a) * (rz + fold) + (i === 0 || i === nu ? 0.05 : 0)];
  };
  K.cloth(nu, 7, (i, j) => skin(i, 7 - j), (i, j) => {
    const g = 7 - j;
    if (g === 1 && q(i, 4) > 0.86) return null;
    if (i === 0 || i === nu - 1) return g > 4 ? 0xa88f68 : 0x6c281c;
    return shade([0x9a3f2b, 0x8c3625, 0xa64a32][(i * 3 + 1) % 3], g < 3 ? 0.86 : g > 5 ? 1.08 : 1);
  }, { out: 'round', seams: true });
  // Patches sewn on, two horn buttons, a rope round the waist.
  const patch = (x, y, z, w, h, c, yaw) => K.in([x, y, z], { yaw, roll: 0.08 }, () => {
    K.box(-w / 2, -h / 2, -0.02, w / 2, h / 2, 0.018, c, { stuff: SKIN.CLOTH });
    for (let k = 0; k < 8; k++) {
      const e = k < 4 ? [(k / 3 - 0.5) * w * 0.8, (k % 2 ? 1 : -1) * h * 0.5] : [(k % 2 ? 1 : -1) * w * 0.5, ((k - 4) / 3 - 0.5) * h * 0.8];
      K.bar([e[0] - (k < 4 ? 0 : 0.05), e[1] - (k < 4 ? 0.05 : 0), 0.026], [e[0] + (k < 4 ? 0 : 0.05), e[1] + (k < 4 ? 0.05 : 0), 0.026], 0.014, 0.014, 0x2e2018, { stuff: SKIN.ROPE, skip: 'nf' });
    }
  });
  patch(0.42, 3.5, 0.41, 0.42, 0.5, MUSTARD, 0.42);
  patch(-0.44, 2.35, 0.42, 0.44, 0.42, 0xa88f68, -0.5);
  for (const y of [2.62, 3.15]) K.turn([0.09, y, 0.46], 'z', [[0.075, -0.01], [0.075, 0.03, 0x4a3a2a], [0, 0.04, 0x5a4834]], { sides: 8, stuff: SKIN.BONE });
  K.line(along((t) => [Math.cos(t * TAU + 1.6) * 0.68, 2.86 + Math.sin(t * TAU * 2) * 0.02, Math.sin(t * TAU + 1.6) * 0.48], 14), 0.055, C.twine, { sides: 5, ends: false });
  for (const x of [-0.1, 0.02]) K.line([[-0.04, 2.86, 0.5], [x - 0.02, 2.6, 0.56], [x - 0.04, 2.28, 0.58]], 0.04, C.twine, { sides: 4 });
  // Sleeves hung on the bar, straw bursting from the cuffs.
  for (const s of [-1, 1]) {
    const at = (t) => [s * (0.5 + t * 1.1), 3.96 - t * 0.12, 0];
    limb(K, along(at, 5), (t, a) => (0.3 - t * 0.03 + Math.sin(t * 16) * 0.02) * (Math.sin(a) < -0.3 ? 1.28 : 1), (t, a, n, k, j) => shade([0x9a3f2b, 0x8c3625, 0xa64a32][(k + j) % 3], n[1] < -0.3 ? 0.8 : 1), { sides: 8, stuff: SKIN.CLOTH, capB: 0x3a1a12, smooth: 0.8 });
    K.turn([s * 1.5, 3.85, 0], [s, -0.1, 0], [[0.29, 0], [0.33, 0.02, C.twine], [0.33, 0.08, C.twine], [0.28, 0.1, C.twine]], { sides: 8, stuff: SKIN.ROPE });
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * TAU;
      K.bar([s * 1.56, 3.84 + Math.sin(a) * 0.14, Math.cos(a) * 0.14], [s * (1.9 + q(k, 6) * 0.22), 3.7 + Math.sin(a) * 0.3 - q(k, 7) * 0.14, Math.cos(a) * 0.32], 0.06, 0.05, [...STRAW, ...PALE][k % 7], { stuff: SKIN.STRAW, to: [0.5, 0.5], skip: 'n' });
    }
    patch(s * 1.12, 3.93, 0.28, 0.26, 0.26, s < 0 ? MUSTARD : 0x5a6a48, 0);
  }
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * TAU;
    K.bar([Math.cos(a) * 0.5, 2.05, Math.sin(a) * 0.3], [Math.cos(a) * 0.66, 1.05 + q(k, 8) * 0.45, Math.sin(a) * 0.42], 0.075, 0.06, [...STRAW, ...PALE][(k * 3) % 7], { stuff: SKIN.STRAW, to: [0.5, 0.5], skip: 'n' });
  }
  // A mustard scarf, its ends down the front.
  K.line(along((t) => [Math.cos(t * TAU + 1.2) * 0.36, 4.36 + Math.sin(t * TAU) * 0.05, Math.sin(t * TAU + 1.2) * 0.3], 12), 0.13, (t, j) => (j % 3 ? MUSTARD : 0xa8822a), { sides: 6, stuff: SKIN.CLOTH, ends: false });
  K.cloth(2, 6, (i, j) => [-0.32 + i * 0.13 + j * 0.012, 4.34 - j * 0.17, 0.4 + Math.sin(j * 0.9) * 0.05 + (j > 4 ? 0.03 : 0.02)], (i, j) => (j === 4 ? RED[1] : j === 5 ? shade(MUSTARD, 1.12) : MUSTARD), { out: [0, 0, 1] });
  // A pale sack head tied at the neck: button eyes, a stitched grin, a seam up the crown.
  const [hx, hy] = [0, 5.02];
  const face = (a, v, d = 0) => {
    const o = Math.sin(v) ** 0.7;
    return [hx + Math.cos(a) * (0.62 * o + d), hy - Math.cos(v) * 0.68, Math.sin(a) * (0.55 * o + d)];
  };
  shell(K, 14, 7, (i, j) => {
    const p = face(((i % 14) / 14) * TAU, 0.12 * Math.PI + (j / 7) * 0.88 * Math.PI);
    return go(p, [Math.cos(i * 1.9), 0, Math.sin(i * 1.9)], (q((i % 14) * 9 + j, 9) - 0.5) * 0.05);
  }, null, { wrap: true, smooth: 0.8, stuff: SKIN.CLOTH, paint: (i, j) => shade(0xcab288, 0.86 + (j / 7) * 0.12 + q((i % 14) * 9 + j, 10) * 0.12) });
  const on = (x, v, d = 0.02) => face(Math.PI / 2 - x, v, d);
  for (const s of [-1, 1]) {
    const e = on(s * 0.42, 0.55 * Math.PI, 0.0);
    K.turn(e, [s * 0.4, 0.1, 1], [[0.13, -0.03], [0.14, 0.035, s < 0 ? 0x2a1e16 : 0x3a2a1c], [0.1, 0.05, s < 0 ? 0x2a1e16 : 0x3a2a1c], [0, 0.03, 0x1a1210]], { sides: 9, stuff: SKIN.BONE });
    for (const [a, b] of [[-0.05, 0.05], [0.05, -0.05]]) K.bar(go(e, [a + s * 0.02, a, 0.075], 1), go(e, [b + s * 0.02, -a, 0.075], 1), 0.018, 0.018, 0xe6d8b4, { stuff: SKIN.ROPE, skip: 'nf' });
    const brow = [0.2, 0.42, 0.62].map((x, k) => on(s * x, (0.66 + k * 0.02) * Math.PI));
    ribbon(K, brow, brow.map(() => [s * 0.3, 0.1, 1]), 0.05, 0x3a2a1c, { stuff: SKIN.ROPE, lift: 0.02 });
  }
  const grin = along((t) => on((t - 0.5) * 1.5, (0.37 + (t - 0.5) ** 2 * 0.24) * Math.PI, 0.012), 9);
  ribbon(K, grin, grin.map((p) => [p[0], 0, p[2]]), 0.045, 0x241810, { stuff: SKIN.ROPE, lift: 0.012 });
  for (const [k, p] of grin.entries()) K.bar(go(p, [0.01, 0.075, 0.03], 1), go(p, [-0.01, -0.075, 0.03], 1), 0.026, 0.02, 0x2e2018, { stuff: SKIN.ROPE, skip: 'nf', to: [1, 1 + (k % 2) * 0.1] });
  const nose = on(0, 0.47 * Math.PI, 0);
  K.face([go(nose, [-0.08, 0.06, 0.03], 1), go(nose, [0.08, 0.06, 0.03], 1), go(nose, [0, -0.09, 0.035], 1)], [0, 0, 1], 0x5a3a22, { stuff: SKIN.CLOTH, rims: [1, 1, 1] });
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    K.bar([Math.cos(a) * 0.5, 5.52, Math.sin(a) * 0.44], [Math.cos(a) * 0.72, 5.1 - q(k, 11) * 0.22, Math.sin(a) * 0.62], 0.05, 0.035, [...STRAW, ...PALE][(k * 2) % 7], { stuff: SKIN.STRAW, to: [0.5, 0.5], skip: 'n' });
  }
  // A crooked hat, its crown gone over, a mustard band and a sprig of wheat; a crow on the brim.
  const felt = 0x5a4430;
  K.in([0, 5.52, 0], { roll: -0.09, pitch: -0.06 }, () => {
    shell(K, 16, 7, (i, j) => {
      const a = ((i % 16) / 16) * TAU;
      const [o, y, lx] = [[1.02, 0, 0], [0.8, 0.05, 0], [0.54, 0.09, 0], [0.5, 0.36, 0.03], [0.4, 0.68, 0.12], [0.26, 0.92, 0.3], [0.14, 0.98, 0.5], [0, 0.9, 0.6]][j];
      return [Math.cos(a) * o + lx, y + (j < 2 ? Math.sin(a * 2 + 0.6) * 0.09 * (1 - j * 0.5) - 0.03 : 0), Math.sin(a) * o * 0.95];
    }, (i, j) => shade(felt, j > 2 ? 1.05 : 0.95 + (i % 4) * 0.04), { wrap: true, smooth: 0.8, stuff: SKIN.LEATHER });
    K.turn([0, 0, 0], 'y', [[0, 0.02], [0.99, -0.045, shade(felt, 0.55), SKIN.LEATHER]].reverse(), { sides: 16, smooth: false, squash: 0.95 });
    K.line(along((t) => [Math.cos(t * TAU) * 0.55, 0.17, Math.sin(t * TAU) * 0.525], 14), 0.075, (t, j) => (j % 4 ? MUSTARD : RED[1]), { sides: 4, stuff: SKIN.CLOTH, ends: false });
    for (let k = 0; k < 3; k++) {
      const p = [0.42, 0.16, 0.34];
      const d = unit([0.35 + k * 0.22, 1 - k * 0.12, 0.35]);
      K.rod(p, go(p, d, 0.42), 0.014, STRAW[2], { sides: 4, stuff: SKIN.STRAW });
      ear(K, go(p, d, 0.38), d, 0.3, 0.05, C.grainHi);
    }
  });
  crow(K, G, [-0.72, 5.6, 0.05], { yaw: 0.5, size: 1.05, seed: 3 });
  return pieces(K, G);
}
