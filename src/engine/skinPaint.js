import { clamp } from './dice.js';
import { SHEET_PX, SHEET_SPAN, cells, cloud, dice, facing, mix, noise, step } from './slate.js';

/**
 * What built things are made of, close to: the fibres of a plank, the tool marks on a dressed stone, the hammering on
 * iron, the weave of cloth. A model says what colour a piece is; these sheets say how that colour lies on it
 * (skins.js). One sheet is four metres a side and runs on into itself.
 *
 * Four numbers to a texel: how light it is beside the piece's own colour (a half is just that colour), how far it has
 * aged (weathered wood, rust, lichen, tarnish), how high it stands, and how it shines. The grain runs along x.
 */

const N = SHEET_PX;
const M = N - 1;
const U = N / SHEET_SPAN;

class Bench {
  constructor() {
    this.t = new Float32Array(N * N).fill(1);
    this.a = new Float32Array(N * N);
    this.h = new Float32Array(N * N).fill(0.5);
    this.g = new Float32Array(N * N);
  }

  /** `fn(x, y, k, i, j)` gives [tone, age, height, shine]; what it leaves out stays. */
  all(fn) {
    for (let j = 0, k = 0; j < N; j++) {
      const y = (j + 0.5) / U;
      for (let i = 0; i < N; i++, k++) {
        const [t, a, h, g] = fn((i + 0.5) / U, y, k, i, j);
        this.t[k] = t;
        if (a !== undefined) this.a[k] = a;
        if (h !== undefined) this.h[k] = h;
        if (g !== undefined) this.g[k] = g;
      }
    }
    return this;
  }

  /** A stroke from (x, y), `len` long, heading `turn`, bending by `bend`: tone and height are laid on by `cover`. */
  stroke(x, y, len, turn, tone, { bend = 0, cover = 0.8, high = null, age = null, shine = null, taper = 0.4, wide = 1 } = {}) {
    const n = Math.max(2, Math.ceil(len * U));
    let a = turn;
    for (let s = 0; s < n; s++) {
      const q = s / (n - 1);
      const soft = Math.min(1, Math.min(q, 1 - q) / taper + 0.25) * cover;
      for (let w = 0; w < wide; w++) {
        const i = Math.floor(x * U - Math.sin(a) * w) & M;
        const j = Math.floor(y * U + Math.cos(a) * w) & M;
        const k = j * N + i;
        this.t[k] += (tone - this.t[k]) * soft;
        if (high !== null) this.h[k] += (high - this.h[k]) * soft;
        if (age !== null) this.a[k] += (age - this.a[k]) * soft;
        if (shine !== null) this.g[k] += (shine - this.g[k]) * soft;
      }
      x += Math.cos(a) / U;
      y += Math.sin(a) / U;
      a += bend / n;
    }
    return this;
  }

  /** Colonies of small ragged spots, as lichen, rust and tarnish grow: `n` of them, `many` spots each. */
  spots(rnd, n, many, spread, r, age, { tone = 1, shine = null, high = 0 } = {}) {
    for (let c = 0; c < n; c++) {
      const cx = rnd() * N;
      const cy = rnd() * N;
      const wide = spread * (0.5 + rnd()) * U;
      for (let s = 0; s < many; s++) {
        const a = rnd() * 6.2832;
        const q = rnd();
        const x = cx + Math.cos(a) * q * wide;
        const y = cy + Math.sin(a) * q * wide * 0.8;
        const w = r * U * (1.1 - q * 0.8) * (0.5 + rnd() * 0.8);
        const R = Math.ceil(w) + 1;
        for (let j = -R; j <= R; j++) {
          for (let i = -R; i <= R; i++) {
            const d = Math.hypot(i, j) / w + (rnd() - 0.5) * 0.7;
            if (d > 1) continue;
            const k = ((Math.floor(y) + j) & M) * N + ((Math.floor(x) + i) & M);
            this.a[k] = Math.max(this.a[k], age * (0.6 + rnd() * 0.4));
            this.t[k] *= 1 + (tone - 1) * (0.5 + rnd() * 0.5);
            this.h[k] = clamp(this.h[k] + high, 0, 1);
            if (shine !== null) this.g[k] *= shine;
          }
        }
      }
    }
    return this;
  }

  bytes() {
    const out = new Uint8Array(N * N * 4);
    let sum = 0;
    for (let k = 0; k < N * N; k++) sum += this.t[k];
    const even = (N * N) / sum;
    for (let k = 0; k < N * N; k++) {
      out[k * 4] = clamp(Math.round(this.t[k] * even * 127.5), 0, 255);
      out[k * 4 + 1] = clamp(Math.round(this.a[k] * 255), 0, 255);
      out[k * 4 + 2] = clamp(Math.round(this.h[k] * 255), 0, 255);
      out[k * 4 + 3] = clamp(Math.round(this.g[k] * 255), 0, 255);
    }
    return out;
  }
}

/** Fibres along x that bow round their knots. `rough` opens the grain, as on split and weathered wood. */
function timber(seed, { rough = 0, knots = 9, age = 0.5 } = {}) {
  const rnd = dice(seed);
  const at = Array.from({ length: knots }, () => [rnd() * 8, rnd() * 8, 0.16 + rnd() * 0.16]);
  const fibre = noise(6, seed + 1, 96);
  const fine = noise(12, seed + 2, 256);
  const broad = noise(3, seed + 3, 20);
  const patch = cloud(seed + 4, 4);
  const wob = noise(6, seed + 5, 6);
  const b = new Bench().all((x, y) => {
    let v = y + (wob(x, y) - 0.5) * 0.34;
    let knot = 0;
    let ring = 0;
    for (const [kx, ky, r] of at) {
      let dx = Math.abs(x - kx);
      let dy = y - ky;
      if (dx > 4) dx = 8 - dx;
      if (dy > 4) dy -= 8;
      if (dy < -4) dy += 8;
      const d = Math.hypot(dx * 0.62, dy) / r;
      if (d > 5) continue;
      v += Math.sign(dy) * r * 0.9 * Math.exp(-d * d * 0.32);
      if (d < 1.15) {
        knot = Math.max(knot, step(1.15, 0.55, d) || 0);
        ring = Math.sin(d * 11) * 0.09;
      }
    }
    v = ((v % 8) + 8) % 8;
    const f = fibre.fine(x, v);
    const g = fine.fine(x, v);
    const w = broad.fine(x, v);
    const line = step(0.24 + rough * 0.1, 0.08, f) || 0;
    const t = 1 + (f - 0.5) * (0.26 + rough * 0.2) + (g - 0.5) * (0.2 + rough * 0.14) + (w - 0.5) * 0.26 - line * (0.2 + rough * 0.24) - knot * 0.34 + ring;
    return [t, clamp((patch(x, y) - 0.52) * 2.2, 0, 1) * age * (0.6 + g * 0.6), clamp(0.5 + (f - 0.5) * 0.5 + (g - 0.5) * 0.3 - line * 0.35 - knot * 0.1, 0, 1), 0.06];
  });
  // Splits that open along the grain, dark within and lit on their lower lip.
  for (let k = 0; k < 16 + rough * 22; k++) {
    const x = rnd() * 8;
    const y = rnd() * 8;
    const len = 0.4 + rnd() * 1.1;
    b.stroke(x, y, len, (rnd() - 0.5) * 0.05, 0.52, { cover: 0.85, high: 0.1 });
    b.stroke(x, y + 1 / U, len, 0, 1.16, { cover: 0.4 });
  }
  return b;
}

/** The sawn end of a timber: rings about the heart, and the cracks that run out from it. */
function endgrain(seed) {
  const wob = noise(16, seed);
  const mott = cloud(seed + 1, 6);
  return new Bench().all((x, y) => {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    const h = (n) => ((Math.sin(cx * 127.1 + cy * 311.7 + n * 74.7 + seed) * 43758.5453) % 1 + 1) % 1;
    const dx = x - cx - 0.5 - (h(1) - 0.5) * 0.4;
    const dy = y - cy - 0.5 - (h(2) - 0.5) * 0.4;
    const r = Math.hypot(dx, dy) + (wob(x, y) - 0.5) * 0.06;
    const ring = Math.sin(r * 62);
    const a = Math.atan2(dy, dx) + h(3) * 6.28;
    const spoke = Math.abs((((a / 6.2832) + 9 + (wob(y, x) - 0.5) * 0.12) % 1) - 0.5) * 6.2832 * r;
    const crack = spoke < 0.02 + (0.5 - r) * 0.03 && r < 0.4 ? 1 : 0;
    return [1 + ring * 0.2 - crack * 0.4 - (r < 0.05 ? 0.2 : 0) + (mott(x, y) - 0.5) * 0.12, 0, 0.5 + ring * 0.14 - crack * 0.4, 0.03];
  });
}

/** Straw, reeds and thatch: stalk laid over stalk. */
function straw(seed) {
  const rnd = dice(seed);
  const b = new Bench().all(() => [0.72, 0.2, 0.2, 0]);
  for (let k = 0; k < 2600; k++) {
    const q = k / 2600;
    const tone = 0.78 + rnd() * 0.42 + q * 0.12;
    const x = rnd() * 8;
    const y = rnd() * 8;
    const len = 0.5 + rnd() * 1.1;
    const turn = (rnd() - 0.5) * 0.3;
    b.stroke(x, y + 1 / U, len, turn, 0.6, { cover: 0.55, high: 0.1, bend: 0 });
    b.stroke(x, y, len, turn, tone, { cover: 0.92, high: 0.4 + q * 0.5, age: rnd() < 0.2 ? 0.7 : 0.1 });
  }
  return b;
}

/** Dressed stone: the mason's chisel marks, pits, a few hair cracks and grey-green lichen. */
function stone(seed, { tool = 1, pits = 700, lichen = 0.8 } = {}) {
  const rnd = dice(seed);
  const a = cloud(seed + 1, 5);
  const g = noise(128, seed + 2);
  const c = cells(3, seed + 3, { jit: 0.95 });
  const bend = noise(10, seed + 4);
  const bend2 = noise(10, seed + 5);
  const b = new Bench().all((x, y) => {
    const e = c(x + (bend(x, y) - 0.5) * 0.7, y + (bend2(x, y) - 0.5) * 0.7);
    const crack = e.d < 0.022 && bend(y, x) > 0.54 ? 1 : 0;
    return [1 + (a(x, y) - 0.5) * 0.24 + (g(x, y) - 0.5) * 0.16 - crack * 0.34, 0, 0.55 + (a(x, y) - 0.5) * 0.4 + (g(x, y) - 0.5) * 0.16 - crack * 0.4, 0.04];
  });
  for (let k = 0; k < 520 * tool; k++) {
    // The chisel goes over the face in patches, one way at a time.
    const x = rnd() * 8;
    const y = rnd() * 8;
    const way = 0.9 + Math.floor(a(x, y) * 4) * 0.55 + (rnd() - 0.5) * 0.2;
    const len = 0.12 + rnd() * 0.16;
    b.stroke(x, y, len, way, 0.8, { cover: 0.6, high: 0.3 });
    b.stroke(x + 1 / U, y + 1 / U, len, way, 1.16, { cover: 0.42 });
  }
  for (let k = 0; k < pits; k++) {
    const x = rnd() * 8;
    const y = rnd() * 8;
    b.stroke(x, y, 0.06, 0, 0.7, { cover: 0.75, high: 0.2 });
    b.stroke(x, y + 1 / U, 0.06, 0, 1.14, { cover: 0.4 });
  }
  return b.spots(rnd, 26, 26, 0.55, 0.075, lichen, { high: 0.05 });
}

/** Smooth pale stone: marble, plaster-white limestone, ivory walls. */
function marble(seed) {
  const a = cloud(seed, 3);
  const fold = cloud(seed + 3, 4, 1.4);
  const f2 = cloud(seed + 7, 9, 1.4);
  const g = noise(128, seed + 9);
  return new Bench().all((x, y) => {
    const vein = Math.max(1 - Math.abs(fold(x, y) - 0.5) / 0.022, 0) * 0.7 + Math.max(1 - Math.abs(f2(x, y) - 0.48) / 0.03, 0) * 0.3;
    return [1 + (a(x, y) - 0.5) * 0.1 + (g(x, y) - 0.5) * 0.05 - vein * 0.12, vein * 0.5, 0.6 - vein * 0.12, 0.3];
  });
}

/** Fired clay: roof tiles, bricks, pots. Kiln-mottled, pocked, darker where the fire sat. */
function clay(seed) {
  const rnd = dice(seed);
  const a = cloud(seed + 1, 6);
  const big = cloud(seed + 2, 5);
  const g = noise(128, seed + 3);
  const turn = noise(4, seed + 4, 90);
  const b = new Bench().all((x, y) => [
    1 + (a(x, y) - 0.5) * 0.22 + (g(x, y) - 0.5) * 0.14 + (turn(x, y) - 0.5) * 0.1,
    clamp((big(x, y) - 0.6) * 1.6, 0, 1) * (0.3 + g(x, y) * 0.5),
    0.55 + (a(x, y) - 0.5) * 0.3 + (g(x, y) - 0.5) * 0.14,
    0.07,
  ]);
  for (let k = 0; k < 900; k++) b.stroke(rnd() * 8, rnd() * 8, 0.04 + rnd() * 0.05, rnd() * 6.28, rnd() < 0.7 ? 0.7 : 1.22, { cover: 0.6, high: 0.25 });
  return b;
}

/** Daub and limewash: the sweep of the trowel, a stain below, a crack here and there. */
function plaster(seed) {
  const rnd = dice(seed);
  const a = cloud(seed + 1, 4);
  const g = noise(100, seed + 2);
  const c = cells(3, seed + 3, { jit: 0.95 });
  const b1 = noise(12, seed + 4);
  const b2 = noise(12, seed + 5);
  const b = new Bench().all((x, y) => {
    const e = c(x + (b1(x, y) - 0.5) * 0.8, y + (b2(x, y) - 0.5) * 0.8);
    const crack = e.d < 0.02 && b1(y, x) > 0.56 ? 1 : 0;
    return [1 + (a(x, y) - 0.5) * 0.16 + (g(x, y) - 0.5) * 0.06 - crack * 0.26, clamp((a(y, x) - 0.55) * 1.4, 0, 1) * (0.25 + g(x, y) * 0.5), 0.55 + (a(x, y) - 0.5) * 0.3 - crack * 0.3, 0.02];
  });
  for (let k = 0; k < 150; k++) {
    const x = rnd() * 8;
    const y = rnd() * 8;
    const turn = rnd() * 6.28;
    const bend = 0.8 + rnd();
    b.stroke(x, y, 0.5 + rnd() * 0.6, turn, 1.08, { bend, cover: 0.5, high: 0.62 });
    b.stroke(x + 1 / U, y + 1 / U, 0.5, turn, 0.92, { bend, cover: 0.4, high: 0.45 });
  }
  return b;
}

/** Forged iron: the dents of the hammer, scratches down to bright metal, rust gathering in patches. */
function iron(seed) {
  const rnd = dice(seed);
  const dent = cells(26, seed + 1, { jit: 0.9 });
  const g = noise(128, seed + 3);
  const b = new Bench().all((x, y) => {
    const e = dent(x, y);
    const lean = clamp((e.ox * -0.6 + e.oy * -0.8) / 0.15, -1, 1);
    return [1 + lean * 0.12 + (e.id - 0.5) * 0.14 + (g(x, y) - 0.5) * 0.1, 0, 0.4 + Math.min(e.d / 0.15, 1) * 0.3, 0.75];
  });
  for (let k = 0; k < 120; k++) b.stroke(rnd() * 8, rnd() * 8, 0.12 + rnd() * 0.4, rnd() * 6.28, 1.4, { cover: 0.55, shine: 1 });
  return b.spots(rnd, 30, 34, 0.42, 0.055, 0.95, { tone: 0.92, shine: 0.1, high: 0.08 });
}

/** Gold, brass, bronze and copper: polished on the crowns, dark in the hollows. */
function brass(seed) {
  const rnd = dice(seed);
  const dent = cells(30, seed + 1, { jit: 0.9 });
  const g = noise(128, seed + 3);
  const b = new Bench().all((x, y) => {
    const e = dent(x, y);
    const lean = clamp((e.ox * -0.6 + e.oy * -0.8) / 0.13, -1, 1);
    return [1 + lean * 0.1 + (e.id - 0.5) * 0.08 + (g(x, y) - 0.5) * 0.06, 0, 0.5 + Math.min(e.d / 0.2, 1) * 0.2, 1];
  });
  for (let k = 0; k < 70; k++) b.stroke(rnd() * 8, rnd() * 8, 0.1 + rnd() * 0.3, rnd() * 6.28, 1.24, { cover: 0.5 });
  return b.spots(rnd, 16, 20, 0.35, 0.045, 0.6, { tone: 0.94, shine: 0.4 });
}

/** Woven cloth: the threads over and under, soft folds, a slub and a worn patch here and there. */
function cloth(seed) {
  const rnd = dice(seed);
  const fold = noise(5, seed + 1, 18);
  const worn = cloud(seed + 2, 5);
  const slub = noise(10, seed + 3, 256);
  const slub2 = noise(256, seed + 4, 10);
  const b = new Bench().all((x, y, k, i, j) => {
    const over = (i + j) & 1;
    const f = fold(x, y);
    const t = 1 + (over ? 0.055 : -0.055) + (f - 0.5) * 0.3 + (slub(x, y) - 0.5) * 0.12 + (slub2(x, y) - 0.5) * 0.12;
    return [t, clamp((worn(x, y) - 0.62) * 2.4, 0, 1) * 0.55, clamp(0.5 + (f - 0.5) * 0.7 + (over ? 0.05 : -0.05), 0, 1), 0.02];
  });
  for (let k = 0; k < 90; k++) b.stroke(rnd() * 8, rnd() * 8, 0.1 + rnd() * 0.2, rnd() < 0.5 ? 0 : 1.571, 0.74, { cover: 0.5 });
  return b;
}

/** Leather, hide and skin: creases that fit like dried mud, scuffs, a shine where hands have been. */
function leather(seed) {
  const rnd = dice(seed);
  const c = cells(34, seed + 1, { jit: 0.95 });
  const a = cloud(seed + 2, 4);
  const bend = noise(16, seed + 3);
  const b = new Bench().all((x, y) => {
    const e = c(x + (bend(x, y) - 0.5) * 0.3, y + (bend(y, x) - 0.5) * 0.3);
    const crease = step(0.03, 0.0, e.d) || 0;
    return [1 + (a(x, y) - 0.5) * 0.3 + (e.id - 0.5) * 0.12 - crease * 0.24, clamp((a(y, x) - 0.62) * 2.4, 0, 1) * 0.6, 0.6 + (a(x, y) - 0.5) * 0.3 - crease * 0.4, 0.22];
  });
  for (let k = 0; k < 110; k++) b.stroke(rnd() * 8, rnd() * 8, 0.1 + rnd() * 0.3, rnd() * 6.28, 1.2, { cover: 0.4, bend: 0.4 });
  return b;
}

/** Bone, tusk and horn: long hair cracks, pores, brown in the hollows. */
function bone(seed) {
  const rnd = dice(seed);
  const a = cloud(seed + 1, 5);
  const f = noise(5, seed + 2, 70);
  const b = new Bench().all((x, y) => [1 + (a(x, y) - 0.5) * 0.18 + (f(x, y) - 0.5) * 0.16, clamp((a(y, x) - 0.5) * 1.5, 0, 1) * (0.2 + f(x, y) * 0.8), 0.6 + (a(x, y) - 0.5) * 0.3, 0.16]);
  for (let k = 0; k < 90; k++) b.stroke(rnd() * 8, rnd() * 8, 0.3 + rnd() * 0.9, (rnd() - 0.5) * 0.3, 0.66, { cover: 0.7, high: 0.2, age: 0.9, bend: (rnd() - 0.5) * 0.4 });
  for (let k = 0; k < 500; k++) b.stroke(rnd() * 8, rnd() * 8, 0.04, 0, 0.72, { cover: 0.6, high: 0.3 });
  return b;
}

/** Ice, crystal and glass: straight breaks across it, bright on one side, and frost. */
function ice(seed) {
  const rnd = dice(seed);
  const c = cells(9, seed + 1, { jit: 0.95 });
  const a = cloud(seed + 2, 4);
  const g = noise(128, seed + 3);
  const b = new Bench().all((x, y) => {
    const e = c(x, y);
    const l = facing(e.nx, e.ny);
    const rim = step(0.05, 0.0, e.d) || 0;
    return [1 + (e.id - 0.5) * 0.14 + (a(x, y) - 0.5) * 0.12 + rim * l * 0.24 + (g(x, y) > 0.93 ? 0.16 : 0), clamp((a(y, x) - 0.6) * 2.4, 0, 1) * 0.6, 0.5 + (e.id - 0.5) * 0.2 - rim * 0.12, 0.9];
  });
  for (let k = 0; k < 40; k++) {
    const x = rnd() * 8;
    const y = rnd() * 8;
    const turn = rnd() * 6.28;
    b.stroke(x, y, 0.4 + rnd() * 1, turn, 1.3, { cover: 0.6 });
    b.stroke(x, y + 1 / U, 0.4, turn, 0.84, { cover: 0.4 });
  }
  return b;
}

/** Basalt, obsidian, slate and dark castle stone: shell-shaped chips with a dull shine. */
function dark(seed) {
  const rnd = dice(seed);
  const c = cells(15, seed + 1, { jit: 0.95 });
  const a = cloud(seed + 2, 4);
  const g = noise(128, seed + 3);
  const b = new Bench().all((x, y) => {
    const e = c(x, y);
    const lean = clamp((e.ox * -0.6 + e.oy * -0.8) / 0.26, -1, 1) * (e.id > 0.4 ? 1 : -0.6);
    const rim = step(0.04, 0.0, e.d) || 0;
    return [1 + lean * 0.2 + (e.id - 0.5) * 0.18 + (a(x, y) - 0.5) * 0.24 + (g(x, y) - 0.5) * 0.12 - rim * 0.16, clamp((a(y, x) - 0.64) * 3, 0, 1) * 0.6, 0.5 + lean * 0.24 - rim * 0.2, 0.34];
  });
  for (let k = 0; k < 160; k++) b.stroke(rnd() * 8, rnd() * 8, 0.1 + rnd() * 0.25, rnd() * 6.28, 1.34, { cover: 0.4, bend: 1 });
  return b;
}

/** Earth, sand and ash heaped or packed. */
function earth(seed) {
  const c = cells(40, seed + 1, { jit: 1 });
  const a = cloud(seed + 2, 5);
  const g = noise(128, seed + 3);
  return new Bench().all((x, y) => {
    const e = c(x, y);
    const lean = clamp((e.ox * -0.6 + e.oy * -0.8) / 0.09, -1, 1) * (e.id > 0.55 ? 1 : 0.25);
    return [1 + lean * 0.16 + (e.id - 0.5) * 0.2 + (a(x, y) - 0.5) * 0.24 + (g(x, y) - 0.5) * 0.16, clamp((a(y, x) - 0.6) * 2, 0, 1) * 0.5, 0.5 + lean * 0.2 + (e.id - 0.5) * 0.3, 0];
  });
}

/** Hedges, turf, moss and leaves packed close: each leaf lit on its own. */
function leaf(seed) {
  const rnd = dice(seed);
  const a = cloud(seed + 1, 5);
  const b = new Bench().all(() => [0.62, 0, 0.15, 0]);
  for (let k = 0; k < 3400; k++) {
    const q = k / 3400;
    const x = rnd() * 8;
    const y = rnd() * 8;
    const turn = rnd() * 6.28;
    const tone = 0.74 + q * 0.4 + rnd() * 0.22 + (a(x, y) - 0.5) * 0.24;
    b.stroke(x, y + 1 / U, 0.14, turn, 0.6, { cover: 0.5, wide: 2 });
    b.stroke(x, y, 0.1 + rnd() * 0.08, turn, tone, { cover: 0.94, wide: 2, high: 0.3 + q * 0.6, age: rnd() < 0.12 ? 0.6 : 0 });
  }
  return b;
}

/** Rope: strands laid round each other, slantwise to its run. */
function rope(seed) {
  const g = noise(256, seed, 24);
  const a = cloud(seed + 1, 5);
  return new Bench().all((x, y) => {
    const s = (((x * 9 + y * 9) % 1) + 1) % 1;
    const round = 1 - Math.abs(s - 0.5) * 2;
    return [mix(0.62, 1.18, Math.sqrt(round)) + (g(x, y) - 0.5) * 0.2 + (a(x, y) - 0.5) * 0.14, clamp((a(y, x) - 0.6) * 2, 0, 1) * 0.5, 0.2 + round * 0.7, 0.02];
  });
}

/** In the order of the ids in skins.js. The first is bare: a piece that has no skin. */
export const PAINTERS = [
  () => new Bench(),
  () => timber(0x101),
  () => endgrain(0x202),
  () => timber(0x303, { rough: 1, knots: 14, age: 0.8 }),
  () => straw(0x404),
  () => stone(0x505),
  () => marble(0x606),
  () => clay(0x707),
  () => plaster(0x808),
  () => iron(0x909),
  () => brass(0xa0a),
  () => cloth(0xb0b),
  () => leather(0xc0c),
  () => bone(0xd0d),
  () => ice(0xe0e),
  () => dark(0xf0f),
  () => earth(0x111),
  () => leaf(0x222),
  () => rope(0x333),
];

export const paintSkin = (id) => PAINTERS[id]().bytes();
