import { shade, smoothstep } from '../engine/voxel.js';
import { carve, cell, GLOW, se } from './piratePaint.js';

const INK = 0x151321;
const GOLD = 0xe6a539;
const LIGHT = 0xffdf89;
const SURF = 0x68ffe7 | GLOW;
const STEEL = 0x7792ae;
const SILVER = 0xd2e6ef;
const RED = 0xb51f30;
const OXIDE = 0x27746c;
const skull = ['..#####..', '.#######.', '#########', '#..###..#', '#..###..#', '.###.###.', '..#####..', '..#.#.#..'];

// A folded broadside bicorne for the captain, a seaman's cap for the gunner,
// a knotted headcloth for the boarders and a riveted sallet for Ironjaw.
export function headgear(job) {
  return carve([-20, 20, -8, 16, -13, 14], (x, y, z) => {
    const a = Math.abs(x);
    const r = Math.hypot(x, z);
    const fade = cell(x, y, z, 2.1, 332) < 0.3 ? 0.88 : 1;
    if (job === 'king') {
      const edge = 9.8 - 0.017 * x * x + 2.7 * smoothstep(11, 18, a);
      const fold = 9.1 - 0.023 * x * x + y * 0.16;
      const panel = z - fold;
      // Ivory death's head with garnet eyes, flanked by braid.
      if (panel > 0 && panel < 1.7 && a < 3.2 && y > 1.1 && y < 6.84) {
        const row = Math.floor((6.84 - y) * 1.39);
        const col = Math.floor((x + 3.2) * 1.4);
        if (skull[row]?.[col] === '#') return y < 2.7 ? 0xe6bb70 : 0xffefc5;
        if (row === 4 && (col === 2 || col === 6)) return 0xff3421 | GLOW;
      }
      if (a < 18 && y > -1.3 + a * 0.09 && y < edge && Math.abs(z) > fold - 2 && Math.abs(z) < fold + 0.6) {
        if (y > edge - 1.45 || (y < 0.08 + a * 0.09 && a > 3)) return y > edge - 0.68 ? LIGHT : GOLD;
        if (y > edge - 2.5) return 0xa82121;
        if (a > 4 && Math.abs(y - 4.6 + (a - 5) * 0.26) < 0.55) return GOLD;
        return shade(INK, fade);
      }
      if (se(x, z, 18, 9, 2) && y > -1.3 && y < 0.6) return r > 16.5 ? GOLD : INK;
      if (r < 8 && y > -1 && y < 7 - 0.04 * r * r) return INK;
    } else if (job === 'mate') {
      const rim = 9.1 - 0.052 * Math.max(y, 0) ** 2;
      if (a < 8 && z > 4.5 && z < 10 - a * 0.25 && y > -3.5 + a * 0.24 && y < -0.8) return y < -2 ? STEEL : 0x253045;
      if (y > 4 && y < 13 && Math.abs(z + 1) < 5 && a < 1.5 && y < 12 - 0.21 * (z + 1) ** 2) return z < -2 ? 0x316d96 : 0x5dacce;
      if (y > -1.5 && y < 9 && r < rim) {
        if (a < 1.3 || Math.abs(z) < 1 || (y > 0 && y < 1.3)) return y < 1 ? 0x536675 : STEEL;
        if (y < 0) return Math.floor(x * 0.45) % 2 ? SILVER : STEEL;
        return shade(0x22364d, fade);
      }
      if (y > -7 && y < 0 && a > 6 && a < 8.5 && z > -5 && z < 3 + y * 0.32) return y < -6 ? STEEL : 0x283946;
    } else if (job === 'gunner') {
      const lens = Math.hypot(a - 3.35, y - 0.6);
      if (z > 5.6 && z < 10.2 && lens < 3) {
        if (lens > 2) return y > 1 ? LIGHT : GOLD;
        if (lens > 1.5) return INK;
        return x + y - Math.sign(x) * 3 > 1 ? 0xb1f6ed : 0x20647a;
      }
      if (y > -3 && y < 6 && Math.hypot(x + y * 0.45, z) < 9.6 - 0.09 * (y + 1) ** 2) {
        if (y < -1.7) return 0x2a1614;
        return shade(y < 1.3 ? 0x68341a : 0xc47519, fade);
      }
    } else {
      if (y > -3 && y < 5 && Math.hypot(x - y * 0.36, z) < 8.7 - 0.15 * Math.max(0, y + 0.4) ** 2) {
        const wrap = y + x * 0.17 - 0.5 * Math.sin(z * 0.6);
        return shade(wrap > 2 ? 0x78121e : wrap > 0.5 ? RED : wrap > -0.5 ? 0xf14735 : 0x9e1223, fade);
      }
      if (z < -3 && z > -10 && a < 8.5 && y < 0 && y > -6 + cell(x, 0, z, 2, 9) * 4) return 0x231522;
    }
    return 0;
  });
}

// Costumes are separate cached pieces attached above the hip, clear of both elbow pivots.
export function livery(job) {
  return carve([-14, 14, -10, 30, -12, 13], (x, y, z) => {
    const a = Math.abs(x);
    const r = Math.hypot(x, z);
    const fold = cell(x, y, z, 2, 87) > 0.58 ? 0.86 : 1;
    if (job === 'king') {
      // High velvet collar and a star of sea glass hanging from a double chain.
      if (y > 21 && y < 28 - Math.max(z, 0) && r > 7.4 && r < 9.8 + 0.35 * (y - 21)) return y > 26.5 - Math.max(z, 0) ? GOLD : shade(0x751522, fold);
      if (z > 7 && z < 10 && Math.abs(x) + Math.abs(y - 13) < 4) return a + Math.abs(y - 13) < 2.4 ? (y > 13 ? 0x45e5ed : 0x008daa) : LIGHT;
      if (a < 10 && z > 7.4 - 0.025 * x * x && z < 9 - 0.025 * x * x && y > 7) {
        if (Math.abs(y - 15 - 0.087 * x * x) < 0.85 || Math.abs(y - 11 - 0.1 * x * x) < 0.65) return Math.floor(a) % 2 ? LIGHT : GOLD;
        if (a > 7 && a < 9 && y < 20) return Math.floor(y / 2) % 2 ? GOLD : 0x520e19;
      }
    } else if (job === 'mate') {
      const plate = y - a * 0.43;
      if (plate > 5 && y < 23 && a < 11 && z > 5.2 - a * 0.18 && z < 9.1 - 0.026 * x * x - 0.21 * (plate % 4)) {
        if (a < 1 || a > 9) return STEEL;
        if (plate % 4 < 1) return plate > 16 ? SILVER : STEEL;
        return shade(plate > 15 ? 0x405775 : 0x26384e, fold);
      }
    } else if (job === 'gunner') {
      // Brass-capped powder charges on a broad, waxed leather bandolier.
      if (y > 20 && y < 25 && r > 6 && r < 9.6 && z < 8) return shade(y < 22 ? 0xa05917 : GOLD, fold);
      const t = x - (y - 14) * 0.26;
      const d = y - 14 + x * 0.65;
      if (a < 10 && Math.abs(d) < 4.6 && z > 4 && z < 10 - 0.028 * x * x) {
        if (Math.abs(t) > 11 || Math.abs(t - 4 * Math.round(t / 4)) > 1.4) return z < 8 - 0.027 * x * x ? 0x361e15 : 0;
        return Math.abs(d) > 3 ? GOLD : d > 2 ? LIGHT : shade(0x933b19, fold);
      }
      if (y > 0 && y < 22 && Math.hypot(x, z + 7.7) < 4.2) return y % 9 < 2 ? GOLD : 0x5e321c;
    } else if (job === 'corsair') {
      const drop = y - a * 0.73;
      if (r < 9.1 && y > 20 && y < 27 && z < 7.9) return shade(y > 24 ? 0xe4392d : RED, fold);
      if (a < 9 && drop > 13 && y < 26 && z > 5 && z < 9.5 - 0.043 * x * x) return shade(drop < 14.4 ? GOLD : drop < 19 ? 0x901323 : RED, fold);
      if (a < 10.5 && y < 2 - x * 0.18 && y > -2 - x * 0.18 && z > 5 && z < 8 - 0.02 * x * x) return shade(RED, fold);
      if (x < -4 && x > -9 && z > 4.8 && z < 7 && y > -9 + a * 0.3 && y < 0) return shade(0xb71629, fold);
    } else {
      // A split diving collar hung with kelp, with a trapped light behind the ribs.
      if (a < 3 && z > 3 && z < 7.2 && Math.abs(y - 14) + a < 3.6) return Math.abs(y - 14) + a < 2.4 ? SURF : OXIDE;
      if (r < 11 && r > 7 && y > 20 && y < 24 && z < 7 && a > 3) return y < 21 ? OXIDE : 0x886747;
      if (a > 7 && a < 11 && z > 3 && z < 6.5 && y < 21 && y > 5 + cell(x, 0, z, 1.5, 9) * 14) return shade(0x36714a, fold);
    }
    return 0;
  });
}

// Branching red fan coral and luminous polyps on the drowned sailor's hat.
export function reef() {
  return carve([-18, 17, -3, 18, -10, 9], (x, y, z) => {
    const a = Math.abs(x);
    const h = y + (x > 0 ? 4 : 0);
    const d = a - 8 - h * 0.31;
    if (Math.abs(z + 2 - d * 0.55) < 1.3 && h > 0 && h < 16) {
      if (Math.abs(d) < 1.65 - h * 0.06 || (h > 6 && h < 13 && Math.abs(Math.abs(d) - Math.min(4, h - 6)) < 1)) return h > 14 ? SURF : h > 9 ? 0xff865a : 0xb73430;
    }
    if (y < 5 && y > 0 && a > 6 && a < 13 && z > -6 && z < 2 && Math.hypot(a - 9, z + 2) < 4.8 - y * 0.65) return cell(x, y, z, 2, 4) < 0.33 ? 0xcab896 : OXIDE;
    return 0;
  });
}

// Distinct blade profiles, all measured from the same fist and along the original strike axis.
export function boardingBlade(job) {
  const king = job === 'king', mate = job === 'mate', drowned = job === 'drowned';
  const metal = mate ? STEEL : drowned ? OXIDE : GOLD;
  const bright = mate ? SILVER : drowned ? 0x7cd1b6 : LIGHT;
  const len = job === 'gunner' ? 32 : 43;
  return carve([-4, 4, -9, 52, -21, 11], (x, y, z) => {
    const a = Math.abs(x);
    if (y < 6) {
      if (y < -4 && y > -8 && Math.hypot(x, z) < 2.2) return y < -7 ? bright : metal;
      if (a < 1.4 && Math.abs(z) < 1.4 && y > -5) return Math.floor(y) % 2 ? 0x52261a : INK;
      const bow = 8.7 - (y - 1)**2 * 0.1;
      if (y > -5 && Math.abs(z - bow) < 1 && a < 1.6) return y > 1 ? metal : bright;
      if (y > -6 && y < -4 && a < 1.4 && z > 0 && z < 6) return metal;
      return 0;
    }
    if (y < 8.5 && Math.abs(z) < 9 && a < 2.7) return y > 7.5 ? bright : metal;
    if (y < 12 && Math.abs(z) < 4 && a < 2.3) return Math.abs(y - 10) + Math.abs(z) < 1.8 ? (king ? 0x0fb6cf : INK) : metal;
    const t = (y - 8) / len;
    if (t >= 1 || a > 1.15) return 0;
    const mid = -(mate ? 3 : king ? 12 : 9) * t * t;
    const width = (mate ? 8.4 : king ? 7.6 : 4.8) * (0.76 + 0.42 * t) * (1 - smoothstep(mate ? 0.91 : 0.77, 1.02, t));
    const u = (z - mid) / width;
    if (Math.abs(u) > 0.5 || (u < -0.28 && (mate || drowned) && Math.floor(y) % 7 < 2)) return 0;
    if (u > 0.27) return drowned ? SURF : 0xe0f6ff;
    if (u < -0.32) return king ? GOLD : 0x314259;
    if (king && Math.abs(u + 0.14) < 0.08 && t < 0.82) return t < 0.4 ? LIGHT : GOLD;
    return shade(drowned ? OXIDE : mate ? 0x526d86 : king ? 0x365578 : STEEL, (y + z) % 12 < 3 ? 1.28 : 1);
  });
}
