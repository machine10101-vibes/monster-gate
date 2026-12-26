import { hash2, clamp } from './dice.js';

/**
 * The bench the ground sheets are painted on (groundPaint.js): a square of ground, eight metres a side, that runs on
 * into itself at every edge. Everything is given in metres and drawn as clean shapes with smoothed edges: stones cut
 * with a flat crown and worn shoulders, blades, leaves, cracks. The light always comes from the upper left, as it does
 * on the game's other paint. Everything comes from fixed seeds, so every player walks on the same ground.
 */
export const SHEET_PX = 256;
/** World units one sheet covers. */
export const SHEET_SPAN = 8;

const N = SHEET_PX;
const U = N / SHEET_SPAN;
const M = N - 1;
const SPAN = SHEET_SPAN;
/** The way to the light. */
const LX = -0.6;
const LY = -0.8;

export const mix = (a, b, t) => a + (b - a) * t;
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const gain = (c, f) => [c[0] * f, c[1] * f, c[2] * f];
export const rgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
export const step = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const wrap = (v, n) => ((v % n) + n) % n;

/** A row of dice from one seed. */
export function dice(seed) {
  let a = Math.imul(seed, 0x9e3779b1) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Where each texel falls between the lattice lines of noise with `n` cells: the two lines, and how far across. */
const LINES = new Map();
function lines(n) {
  let l = LINES.get(n);
  if (!l) {
    l = { a: new Uint16Array(N), b: new Uint16Array(N), t: new Float32Array(N) };
    for (let i = 0; i < N; i++) {
      const f = ((i + 0.5) / N) * n;
      const c = Math.floor(f);
      const u = f - c;
      l.a[i] = c;
      l.b[i] = c + 1 === n ? 0 : c + 1;
      l.t[i] = u * u * (3 - 2 * u);
    }
    LINES.set(n, l);
  }
  return l;
}

/**
 * Smooth noise with `nx` by `ny` cells across the sheet, 0..1. The whole sheet of it is worked out at once: `noise(x, y)`
 * reads the texel that point (in metres) lies in, `noise.fine(x, y)` works out the point itself, for ground that is bent.
 */
export function noise(nx, seed, ny = nx) {
  const g = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g[j * nx + i] = hash2(i, j, seed);
  const lx = lines(nx);
  const ly = lines(ny);
  let table = null;
  const build = () => {
    table = new Float32Array(N * N);
    for (let j = 0, k = 0; j < N; j++) {
      const ra = ly.a[j] * nx;
      const rb = ly.b[j] * nx;
      const v = ly.t[j];
      for (let i = 0; i < N; i++, k++) {
        const a = lx.a[i];
        const b = lx.b[i];
        const u = lx.t[i];
        const p = g[ra + a];
        const q = g[rb + a];
        table[k] = (p + (g[ra + b] - p) * u) * (1 - v) + (q + (g[rb + b] - q) * u) * v;
      }
    }
    return table;
  };
  const read = (x, y) => (table || build())[((y * U) & M) * N + ((x * U) & M)];
  read.table = () => table || build();
  const kx = nx / SPAN;
  const ky = ny / SPAN;
  read.fine = (x, y) => {
    const fx = x * kx;
    const fy = y * ky;
    const xi = Math.floor(fx);
    const yi = Math.floor(fy);
    let u = fx - xi;
    let v = fy - yi;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const x0 = wrap(xi, nx);
    const x1 = x0 + 1 === nx ? 0 : x0 + 1;
    const y0 = wrap(yi, ny) * nx;
    const y1 = y0 + nx === nx * ny ? 0 : y0 + nx;
    const a = g[y0 + x0];
    const c = g[y1 + x0];
    return (a + (g[y0 + x1] - a) * u) * (1 - v) + (c + (g[y1 + x1] - c) * u) * v;
  };
  return read;
}
/** Three octaves of it, spread out to the ends of 0..1. */
export function cloud(seed, n = 4, k = 1.7) {
  const a = noise(n, seed).table();
  const b = noise(n * 2, seed + 1).table();
  const c = noise(n * 4, seed + 2).table();
  const table = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) table[i] = clamp((a[i] * 0.5 + b[i] * 0.28 + c[i] * 0.22 - 0.5) * k + 0.5, 0, 1);
  return (x, y) => table[((y * U) & M) * N + ((x * U) & M)];
}
/** A palette as a ramp that runs smoothly from one colour to the next. */
export function tones(list) {
  const cols = list.map(rgb);
  const last = cols.length - 1;
  return (t) => {
    const f = clamp(t, 0, 1) * last;
    const i = Math.min(last - 1, Math.floor(f));
    return mix3(cols[i], cols[i + 1], f - i);
  };
}

/**
 * Ground split into cells that fit each other edge to edge. `at(x, y)` tells the cell's number (0..1), how far the
 * point is from its nearest and its next edge, which way that nearest edge faces, and where the point lies from its
 * middle, all in metres. The answer is one object, used again at the next call.
 */
export function cells(nx, seed, { ny = nx, jit = 0.8, stagger = false } = {}) {
  const w = SPAN / nx;
  const h = SPAN / ny;
  const px = new Float32Array(nx * ny);
  const py = new Float32Array(nx * ny);
  const pid = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      px[k] = (i + 0.5 + (stagger && j % 2 ? 0.5 : 0) + (hash2(i, j, seed) - 0.5) * jit) * w;
      py[k] = (j + 0.5 + (hash2(i, j, seed + 1) - 0.5) * jit) * h;
      pid[k] = hash2(i, j, seed + 2);
    }
  }
  // Every cell's neighbours, nearest first: the way to each and how far off the edge between them lies.
  const near = new Float32Array(nx * ny * 24 * 3);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      const list = [];
      for (let q = -2; q <= 2; q++) {
        for (let r = -2; r <= 2; r++) {
          if (!q && !r) continue;
          const row = wrap(j + q, ny);
          const col = wrap(i + r, nx);
          const ex = px[row * nx + col] + (i + r - col) * w - px[k];
          const ey = py[row * nx + col] + (j + q - row) * h - py[k];
          const l = Math.hypot(ex, ey) || 1e-6;
          list.push([ex / l, ey / l, l / 2]);
        }
      }
      list.sort((a, b) => a[2] - b[2]);
      near.set(list.flat(), k * 72);
    }
  }
  const out = { id: 0, d: 0, d2: 0, nx: 0, ny: 0, ox: 0, oy: 0 };
  return (x, y) => {
    const cx = Math.floor(x / w);
    const cy = Math.floor(y / h);
    let best = 1e9;
    let own = 0;
    let ox = 0;
    let oy = 0;
    for (let j = -1; j <= 1; j++) {
      const row = wrap(cy + j, ny);
      const oj = y - (cy + j - row) * h;
      for (let i = -1; i <= 1; i++) {
        const col = wrap(cx + i, nx);
        const k = row * nx + col;
        const ax = x - (cx + i - col) * w - px[k];
        const ay = oj - py[k];
        const d = ax * ax + ay * ay;
        if (d < best) {
          best = d;
          own = k;
          ox = ax;
          oy = ay;
        }
      }
    }
    const far = Math.sqrt(best);
    let d1 = 1e9;
    let d2 = 1e9;
    for (let k = own * 72, e = k + 72; k < e; k += 3) {
      if (near[k + 2] - far > d2) break;
      const d = near[k + 2] - ox * near[k] - oy * near[k + 1];
      if (d < d1) {
        d2 = d1;
        d1 = d;
        out.nx = near[k];
        out.ny = near[k + 1];
      } else if (d < d2) d2 = d;
    }
    out.id = pid[own];
    out.d = d1;
    out.d2 = d2;
    out.ox = ox;
    out.oy = oy;
    return out;
  };
}
/** How much light an edge facing (nx, ny) takes: 1 full on, -1 turned away. */
export const facing = (nx, ny) => nx * LX + ny * LY;

/** The outline of a cut stone: `sides` corners round (x, y), `w` by `d` across, turned by `turn`. */
export function outline(rnd, x, y, w, d, turn, sides = 6, rough = 0.28) {
  const pts = [];
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  for (let i = 0; i < sides; i++) {
    const a = ((i + (rnd() - 0.5) * 0.5) / sides) * Math.PI * 2;
    const r = 1 - rnd() * rough;
    const u = Math.cos(a) * w * 0.5 * r;
    const v = Math.sin(a) * d * 0.5 * r;
    pts.push([x + u * c - v * s, y + u * s + v * c]);
  }
  return pts;
}

/** A texel's colour in linear light, in quarter steps. */
const LINEAR = Float64Array.from({ length: 1021 }, (_, v) => Math.pow(v / 1020, 2.2));

export class Slate {
  constructor() {
    this.c = new Float32Array(N * N * 3);
    this.h = new Float32Array(N * N);
  }

  /** Paint the whole sheet: `fn(x, y, ix, iy)` gives [colour, height]. */
  wash(fn) {
    for (let j = 0, k = 0; j < N; j++) {
      const y = (j + 0.5) / U;
      for (let i = 0; i < N; i++, k++) {
        const [c, h] = fn((i + 0.5) / U, y, i, j);
        this.c[k * 3] = c[0];
        this.c[k * 3 + 1] = c[1];
        this.c[k * 3 + 2] = c[2];
        this.h[k] = h;
      }
    }
    return this;
  }

  /** Go over the whole sheet again: `fn(x, y, height, ix, iy)` gives a factor for the colour there. */
  tone(fn) {
    for (let j = 0, k = 0; j < N; j++) {
      const y = (j + 0.5) / U;
      for (let i = 0; i < N; i++, k++) {
        const f = fn((i + 0.5) / U, y, this.h[k], i, j);
        this.c[k * 3] *= f;
        this.c[k * 3 + 1] *= f;
        this.c[k * 3 + 2] *= f;
      }
    }
    return this;
  }

  /** Lay a little of a colour over one texel. */
  lay(i, j, c, f, cover, h) {
    const k = (j & M) * N + (i & M);
    const p = k * 3;
    const a = this.c;
    a[p] += (c[0] * f - a[p]) * cover;
    a[p + 1] += (c[1] * f - a[p + 1]) * cover;
    a[p + 2] += (c[2] * f - a[p + 2]) * cover;
    if (h != null) this.h[k] += (h - this.h[k]) * cover;
  }

  /**
   * A piece with straight cut sides (corners in order round it). A `bevel` metres wide runs round its crown, each side
   * of it lit as it faces; the crown leans by `tilt`. `shade` is the shadow it throws, `edge` how strongly its
   * shoulders are lit.
   */
  cut(pts, col, { h = 0.7, bevel = 0.04, edge = 0.28, tilt = [0, 0], shade = 0.34, reach = 0.035, alpha = 1 } = {}) {
    const n = pts.length;
    let area = 0;
    for (let i = 0; i < n; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % n];
      area += ax * by - bx * ay;
    }
    const turn = area > 0 ? 1 : -1;
    const side = [];
    let x0 = 1e9;
    let y0 = 1e9;
    let x1 = -1e9;
    let y1 = -1e9;
    let mx = 0;
    let my = 0;
    for (let i = 0; i < n; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % n];
      const l = Math.hypot(bx - ax, by - ay) || 1e-6;
      const ex = ((by - ay) / l) * turn;
      const ey = (-(bx - ax) / l) * turn;
      side.push([ex, ey, ax * ex + ay * ey, 1 + facing(ex, ey) * edge]);
      x0 = Math.min(x0, ax);
      y0 = Math.min(y0, ay);
      x1 = Math.max(x1, ax);
      y1 = Math.max(y1, ay);
      mx += ax / n;
      my += ay / n;
    }
    const far = (px, py) => {
      let d = -1e9;
      let at = 0;
      for (let i = 0; i < n; i++) {
        const s = side[i];
        const e = px * s[0] + py * s[1] - s[2];
        if (e > d) {
          d = e;
          at = i;
        }
      }
      far.at = at;
      return d;
    };
    const pad = 1 / U;
    if (shade > 0) {
      const r = reach;
      for (let j = Math.floor((y0 - pad) * U); j <= (y1 + r + pad * 2) * U; j++) {
        for (let i = Math.floor((x0 - pad) * U); i <= (x1 + r + pad * 2) * U; i++) {
          const d = far((i + 0.5) / U - r * 0.75, (j + 0.5) / U - r);
          const cover = clamp(0.5 - d * U * 0.7, 0, 1);
          if (cover <= 0) continue;
          const k = (j & M) * N + (i & M);
          const f = 1 - shade * cover * alpha;
          this.c[k * 3] *= f;
          this.c[k * 3 + 1] *= f;
          this.c[k * 3 + 2] *= f;
        }
      }
    }
    for (let j = Math.floor((y0 - pad) * U); j <= (y1 + pad) * U; j++) {
      const py = (j + 0.5) / U;
      for (let i = Math.floor((x0 - pad) * U); i <= (x1 + pad) * U; i++) {
        const px = (i + 0.5) / U;
        const d = far(px, py);
        const cover = clamp(0.5 - d * U, 0, 1) * alpha;
        if (cover <= 0) continue;
        const crown = 1 + (px - mx) * tilt[0] + (py - my) * tilt[1];
        const rim = clamp((d + bevel) * U + 0.5, 0, 1);
        this.lay(i, j, col, mix(crown, side[far.at][3], rim), cover, h - rim * 0.14);
      }
    }
    return this;
  }

  /** A cut stone of a colour, half sunk, its crown leaning a little. */
  stone(rnd, x, y, size, col, o = {}) {
    const flat = 0.66 + rnd() * 0.3;
    const pts = outline(rnd, x, y, size, size * flat, rnd() * 6.28, o.sides || 5 + Math.floor(rnd() * 3), o.rough ?? 0.26);
    const lean = rnd() * 6.28;
    const k = ((o.lean ?? 0.16) / size) * 0.9;
    return this.cut(pts, gain(col, 0.92 + rnd() * 0.16), { bevel: size * 0.2, tilt: [Math.cos(lean) * k, Math.sin(lean) * k], reach: Math.min(0.05, size * 0.22), ...o });
  }

  /** A stroke that tapers from `w` at its root to nothing, going over by `bend`; its two halves lit apart. */
  blade(x, y, angle, len, w, root, tip, { bend = 0, h = 0.6, crease = 0.14, alpha = 1, blunt = 0 } = {}) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const r = Math.abs(bend) + w + 1.5 / U;
    const ex = x + c * len;
    const ey = y + s * len;
    const left = facing(s, -c) > 0 ? 1 : -1;
    for (let j = Math.floor((Math.min(y, ey) - r) * U); j <= (Math.max(y, ey) + r) * U; j++) {
      const dy = (j + 0.5) / U - y;
      for (let i = Math.floor((Math.min(x, ex) - r) * U); i <= (Math.max(x, ex) + r) * U; i++) {
        const dx = (i + 0.5) / U - x;
        const t = (dx * c + dy * s) / len;
        if (t < 0 || t > 1) continue;
        const a = dx * s - dy * c - bend * t * t;
        const cover = clamp(0.5 - (Math.abs(a) - w * (blunt ? 1 - t * (1 - blunt) : 1 - t * t) * 0.5) * U, 0, 1) * alpha;
        if (cover <= 0) continue;
        const k = root === tip ? 0 : t;
        this.lay(i, j, k ? mix3(root, tip, k) : root, 1 + (a * left > 0 ? crease : -crease), cover, h + t * 0.12);
      }
    }
    return this;
  }

  /** A leaf lying on the ground: broad in the middle, a rib down it, one half lit and a shadow under it. */
  leaf(x, y, angle, len, w, col, { h = 0.62, rib = 0.76, shade = 0.3, alpha = 1, round = 0.75 } = {}) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const r = len * 0.5 + 2.5 / U;
    const left = facing(s, -c) > 0 ? 1 : -1;
    const mx = x + c * len * 0.5;
    const my = y + s * len * 0.5;
    for (const under of shade ? [true, false] : [false]) {
      const o = under ? 0.8 / U : 0;
      for (let j = Math.floor((my - r) * U); j <= (my + r) * U; j++) {
        const dy = (j + 0.5) / U - y - o;
        for (let i = Math.floor((mx - r) * U); i <= (mx + r) * U; i++) {
          const dx = (i + 0.5) / U - x - o;
          const t = (dx * c + dy * s) / len;
          if (t <= 0 || t >= 1) continue;
          const a = dx * s - dy * c;
          const half = w * 0.5 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), round);
          const cover = clamp(0.5 - (Math.abs(a) - half) * U, 0, 1) * alpha;
          if (cover <= 0) continue;
          if (under) {
            const k = ((j & M) * N + (i & M)) * 3;
            const f = 1 - shade * cover;
            this.c[k] *= f;
            this.c[k + 1] *= f;
            this.c[k + 2] *= f;
          } else {
            const onRib = clamp(1 - Math.abs(a) * U * 1.1, 0, 1);
            this.lay(i, j, col, (1 + (a * left > 0 ? 0.13 : -0.12)) * mix(1, rib, onRib), cover, h);
          }
        }
      }
    }
    return this;
  }

  /** A straight stroke, `w0` wide at one end and `w1` at the other. */
  line(x0, y0, x1, y1, w0, w1, col, { alpha = 1, h = null } = {}) {
    const len = Math.hypot(x1 - x0, y1 - y0) || 1e-6;
    const c = (x1 - x0) / len;
    const s = (y1 - y0) / len;
    const r = Math.max(w0, w1) + 1.5 / U;
    for (let j = Math.floor((Math.min(y0, y1) - r) * U); j <= (Math.max(y0, y1) + r) * U; j++) {
      const dy = (j + 0.5) / U - y0;
      for (let i = Math.floor((Math.min(x0, x1) - r) * U); i <= (Math.max(x0, x1) + r) * U; i++) {
        const dx = (i + 0.5) / U - x0;
        const t = clamp((dx * c + dy * s) / len, 0, 1);
        const d = Math.hypot(dx - c * t * len, dy - s * t * len);
        const w = mix(w0, w1, t);
        const cover = clamp(0.5 - (d - w * 0.5) * U, 0, 1) * Math.min(1, w * U) * alpha;
        if (cover > 0) this.lay(i, j, col, 1, cover, h);
      }
    }
    return this;
  }

  /** A crack that wanders off from (x, y), forks and runs out, with a lit lip along its lower side. */
  crack(rnd, x, y, angle, len, w, col, { lip = null, h = 0.14, wander = 0.7, forks = 1, joint = 0.22 } = {}) {
    const walk = [];
    let a = angle;
    let px = x;
    let py = y;
    let gone = 0;
    while (gone < len) {
      const l = joint * (0.6 + rnd() * 0.8);
      a += (rnd() - 0.5) * wander;
      const qx = px + Math.cos(a) * l;
      const qy = py + Math.sin(a) * l;
      walk.push([px, py, qx, qy, w * (1 - gone / len), w * Math.max(0.15, 1 - (gone + l) / len)]);
      if (forks && rnd() < 0.16 * forks) this.crack(rnd, qx, qy, a + (rnd() < 0.5 ? -0.9 : 0.9), (len - gone) * 0.45, w * 0.6, col, { lip, h, wander, forks: 0, joint });
      px = qx;
      py = qy;
      gone += l;
    }
    if (lip) for (const q of walk) this.line(q[0] + 0.02, q[1] + 0.026, q[2] + 0.02, q[3] + 0.026, q[4] * 0.8, q[5] * 0.8, lip, { alpha: 0.6 });
    for (const q of walk) this.line(q[0], q[1], q[2], q[3], q[4], q[5], col, { h });
    return this;
  }

  /**
   * The sheet as bytes, alpha its height. Its loose relief is lit by `relief`, its average colour (in linear light) is
   * brought to `mean` and its average height to `level`: a land's own tint goes over it, so a repaint must not change
   * the tone of the country. `even` keeps the balance of its colours and moves only how light it is, for a sheet of two
   * things (snow on grass) that would otherwise stain each other.
   */
  bytes({ relief = 0, wall = false, mean = null, level = null, even = false }) {
    const { c, h } = this;
    const out = new Uint8Array(N * N * 4);
    const sum = [0, 0, 0];
    let up = 0;
    for (let j = 0; j < N; j++) {
      const n = ((j - 1) & M) * N;
      const s = ((j + 1) & M) * N;
      const row = j * N;
      for (let i = 0; i < N; i++) {
        const k = row + i;
        if (relief) {
          const w = (i - 1) & M;
          const e = (i + 1) & M;
          const slope = wall ? h[s + i] - h[n + i] : (h[s + e] - h[n + w] + h[s + i] - h[n + i]) * 0.6;
          const lit = 1 + clamp(slope, -0.4, 0.4) * relief;
          c[k * 3] *= lit;
          c[k * 3 + 1] *= lit;
          c[k * 3 + 2] *= lit;
        }
        up += h[k];
        for (let q = 0; q < 3; q++) sum[q] += LINEAR[clamp(c[k * 3 + q] * 4, 0, 1020) | 0];
      }
    }
    const f = mean ? sum.map((v, q) => Math.pow((mean[q] * N * N) / Math.max(1e-6, v), 1 / 2.2)) : [1, 1, 1];
    if (even) f.fill((f[0] + f[1] + f[2]) / 3);
    const lift = level == null ? 0 : level - up / (N * N);
    for (let k = 0; k < N * N; k++) {
      for (let q = 0; q < 3; q++) out[k * 4 + q] = clamp(Math.round(c[k * 3 + q] * f[q]), 0, 255);
      out[k * 4 + 3] = clamp(Math.round((h[k] + lift) * 255), 0, 255);
    }
    return out;
  }
}
