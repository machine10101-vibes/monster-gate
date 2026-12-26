import { VOXEL_GLOW } from '../engine/voxel.js';

/**
 * Cuts a sculpt again `k` times as fine. Every new voxel goes to whatever has the most say at its place among the old
 * voxels round it, each a soft ball of its own material: air, or one colour and those like it. A stair of old voxels
 * comes out as the slope or the curve it stood for, an emblem gets a drawn outline, and what is flat stays flat. The
 * shades of one colour run into each other instead of lying side by side as squares.
 */

/** How far an old voxel's say reaches, in old voxels. Wider rounds more; at this width a line one voxel thick still holds. */
const REACH = 0.5;
/** How much more say a thin thing has than the ground it lies on, so that a line running askew does not fall to pieces. */
const THIN = 0.55;
const total = (v) => ((v >> 16) & 255) + ((v >> 8) & 255) + (v & 255);
const apart = (a, b) => Math.abs(((a >> 16) & 255) - ((b >> 16) & 255)) + Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)) + Math.abs((a & 255) - (b & 255));
/** Whether two colours are shades of one: painters vary every voxel a little. */
const alike = (a, b) => a === b || ((a & VOXEL_GLOW) === (b & VOXEL_GLOW) && apart(a, b) < 18 + 0.11 * Math.min(total(a), total(b)));

/** A sculpt without the empty room round it: { M, x, y, z }, the last three being how far in it began. */
export function cropped(M) {
  const { sx, sy, sz, data } = M;
  let x0 = sx, y0 = sy, z0 = sz, x1 = -1, y1 = -1, z1 = -1;
  for (let z = 0, i = 0; z < sz; z++) for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++, i++) if (data[i]) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  if (x1 < 0 || (x1 - x0 + 1 === sx && y1 - y0 + 1 === sy && z1 - z0 + 1 === sz)) return { M, x: 0, y: 0, z: 0 };
  const X = x1 - x0 + 1, Y = y1 - y0 + 1, Z = z1 - z0 + 1;
  const out = new Int32Array(X * Y * Z);
  for (let z = 0; z < Z; z++) for (let y = 0; y < Y; y++) { const o = x0 + sx * (y + y0 + sy * (z + z0)); out.set(data.subarray(o, o + X), X * (y + Y * z)); }
  return { M: { sx: X, sy: Y, sz: Z, data: out }, x: x0, y: y0, z: z0 };
}

export function recut(M, k) {
  const { sx, sy, sz, data } = M;
  const X = sx * k, Y = sy * k, Z = sz * k;
  const out = new Int32Array(X * Y * Z);
  // The say of the old voxel one below, at, and one above, for each new voxel across an old one.
  const say = new Float64Array(k * 3);
  for (let a = 0; a < k; a++) {
    const at = (a + 0.5) / k - 0.5;
    const w = [-1, 0, 1].map((n) => Math.exp(-((at - n) ** 2) / (2 * REACH * REACH)));
    for (let n = 0; n < 3; n++) say[a * 3 + n] = w[n] / (w[0] + w[1] + w[2]);
  }
  const k3 = k * k * k;
  const near = new Int32Array(27), kind = new Int32Array(27), from = new Int32Array(28), many = new Int32Array(28);
  const one = new Float64Array(27), two = new Float64Array(9 * k), three = new Float64Array(3 * k * k);
  const share = Array.from({ length: 28 }, () => new Float64Array(k3)), tint = [0, 1, 2].map(() => new Float64Array(k3));
  /** Spreads a value held by each of the 27 over the new voxels, one axis after another. */
  const spread = (to) => {
    for (let r = 0; r < 9; r++) for (let a = 0; a < k; a++) two[a + k * r] = one[r * 3] * say[a * 3] + one[r * 3 + 1] * say[a * 3 + 1] + one[r * 3 + 2] * say[a * 3 + 2];
    for (let c = 0; c < 3; c++) for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) three[a + k * (b + k * c)] = two[a + k * c * 3] * say[b * 3] + two[a + k * (c * 3 + 1)] * say[b * 3 + 1] + two[a + k * (c * 3 + 2)] * say[b * 3 + 2];
    const s = k * k;
    for (let c = 0, o = 0; c < k; c++) for (let q = 0; q < s; q++, o++) to[o] = three[q] * say[c * 3] + three[q + s] * say[c * 3 + 1] + three[q + 2 * s] * say[c * 3 + 2];
  };
  const best = new Int32Array(k3), won = new Float64Array(k3);
  for (let z = 0, i = 0; z < sz; z++) for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++, i++) {
    const mine = data[i];
    if (!mine && !(x && data[i - 1]) && !(x < sx - 1 && data[i + 1]) && !(y && data[i - sx]) && !(y < sy - 1 && data[i + sx]) && !(z && data[i - sx * sy]) && !(z < sz - 1 && data[i + sx * sy])) continue;
    let some = 0;
    for (let n = 0, c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++, n++) {
      const inside = x + a >= 0 && x + a < sx && y + b >= 0 && y + b < sy && z + c >= 0 && z + c < sz;
      if ((near[n] = inside ? data[i + a + sx * (b + sy * c)] : 0)) some++;
    }
    const o0 = x * k + X * (y * k + Y * z * k);
    // Nobody sees what lies deep inside.
    if (some === 27) {
      for (let c = 0; c < k; c++) for (let b = 0; b < k; b++) out.fill(mine, o0 + X * (b + Y * c), o0 + X * (b + Y * c) + k);
      continue;
    }
    // What lies round this old voxel, sorted into kinds; kind 0 is air. The middle voxel names its kind first, so that a
    // shade between two others goes with it.
    let kinds = 1;
    many.fill(0);
    if (mine) from[kinds++] = mine;
    for (let n = 0; n < 27; n++) {
      if (!near[n]) { kind[n] = 0; continue; }
      let g = 1;
      while (g < kinds && !alike(from[g], near[n])) g++;
      if (g === kinds) from[kinds++] = near[n];
      kind[n] = g;
      many[g]++;
    }
    for (let n = 0; n < 27; n++) one[n] = near[n] ? 1 + THIN * Math.max(0, 1 - some / 9) : 0;
    spread(share[0]);
    if (kinds > 2) {
      best.fill(0); won.fill(-1);
      for (let g = 1; g < kinds; g++) {
        const w = 1 + THIN * Math.max(0, 1 - (many[g] * 2.2) / some);
        for (let n = 0; n < 27; n++) one[n] = kind[n] === g ? w : 0;
        const s = share[g];
        spread(s);
        for (let o = 0; o < k3; o++) {
          if (s[o] > won[o]) { won[o] = s[o]; best[o] = g; }
        }
      }
    }
    for (let g = 1; g < kinds; g++) {
      let any = kinds === 2;
      for (let o = 0; o < k3 && !any; o++) any = best[o] === g && share[0][o] > 0.5;
      if (!any) continue;
      for (let h = 0; h < 3; h++) {
        for (let n = 0; n < 27; n++) one[n] = kind[n] === g ? (near[n] >> (16 - h * 8)) & 255 : 0;
        spread(tint[h]);
      }
      if (kinds > 2) { for (let n = 0; n < 27; n++) one[n] = kind[n] === g ? 1 : 0; spread(share[g]); }
      const flags = from[g] & ~0xffffff, all = kinds > 2 ? share[g] : share[0];
      const thick = kinds > 2 ? 1 : 1 + THIN * Math.max(0, 1 - some / 9);
      for (let c = 0, o = 0; c < k; c++) for (let b = 0; b < k; b++) for (let a = 0; a < k; a++, o++) {
        if (share[0][o] <= 0.5 || (kinds > 2 && best[o] !== g)) continue;
        const m = thick / all[o];
        out[o0 + a + X * (b + Y * c)] = flags | (Math.min(255, tint[0][o] * m) << 16) | (Math.min(255, tint[1][o] * m) << 8) | Math.min(255, tint[2][o] * m);
      }
    }
  }
  return { sx: X, sy: Y, sz: Z, data: out };
}
