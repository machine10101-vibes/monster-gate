import * as THREE from 'three';
import { TILE } from '../engine/materials.js';
import { CAS_DENS, tunnelLine } from '../data/casindoraDens.js';
import { ORRERY } from '../data/grandBosses.js';
import { lightShafts, lin, pourSheet } from './denCraft.js';
import * as M from './orreryProps.js';
import { buildWardedDen } from './wardedDen.js';

/**
 * The Starfall Orrery, under the Fallen Sphere in the high meadows (CAS_DENS.orrery, src/data/grandDens.js): a machine
 * the size of a town that holds the sky up. Its halls are cut by rule, so its walls are too: bays of worked stone and
 * brass set along every edge of the plan, a gear-headed column in every corner. Each of the nine Houses has its own stone,
 * light and furniture, and its sign laid into the floor. What turns, turns by World 1's clock.
 */
const V = CAS_DENS.orrery;
const { w: W, d: D, ox: OX, oz: OZ } = V;
const TAU = Math.PI * 2;
const { T, L } = M;
const LAMP = 0xffc060;
const STAR = 0x9fd0ff;

const once = (make) => {
  const made = new Map();
  return (...key) => {
    const id = key.join('|');
    if (!made.has(id)) made.set(id, make(...key));
    return made.get(id);
  };
};
const mod = (a, n) => ((a % n) + n) % n;
const dice = (a, b = 0, c = 0) => mod(Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453, 1);

/* ------------------------------------------------------------ whose hall it is ------------------------------------------------------------ */

const HOUSES = V.rooms.slice(2, 11).map((r) => r.id);
/** The looks: the nine Houses, then the machine's own halls, its works and the Sun Engine. */
const HALLS = 9;
const WORKS = 10;
const SUN = 11;
const LOOKS = [
  ...M.HOUSE_LOOK,
  { stone: T.night, trim: T.brass, enamel: T.blued, glow: L.lamp },
  { stone: T.slate, trim: T.copper, enamel: T.green, glow: L.lamp },
  { stone: T.night, trim: T.gold, enamel: T.violet, glow: L.sun },
];
/** For each look: its floor, the light laid on it, and the light of its lamps. */
const FLOOR = [0x46548a, 0x6a4e44, 0x5a708e, 0x8e8a7c, 0x3e7a78, 0x4a6eac, 0x5a4a86, 0x8c6238, 0x666a80, 0x4c5a84, 0x5e5852, 0x5a5478];
const SHINE = [0xffb850, 0xff7a34, 0xa8d8ff, 0xfff0c8, 0x4ce0cc, 0xb8d0ff, 0xb070ff, 0xffc040, 0xffd090, LAMP, 0xffb060, 0xffd070];
const moodOf = (fog, bg, sky, ground, sun, more) => ({ fog, bg, near: 26, far: 96, sky, ground, hemi: 1.28, sun, sunI: 0.9, ...more });
const MOOD = moodOf(0x18203e, 0x05070f, 0xd8e2ff, 0x6a5a48, 0xffe6c0);
const MOOD_SUN = moodOf(0x342638, 0x0a0810, 0xffeccc, 0x9a7038, 0xffe0a8, { near: 36, far: 124, hemi: 1.4, sunI: 1.12 });
const MOODS = {
  lantern: moodOf(0x241e34, 0x080610, 0xffe2b8, 0x5a4a50, 0xffd090),
  bull: moodOf(0x34160e, 0x0c0403, 0xffd0b0, 0x7a3a20, 0xffa870),
  archer: moodOf(0x1c3050, 0x050a14, 0xdcecff, 0x506a8a, 0xe0f0ff, { hemi: 1.36 }),
  twins: moodOf(0x34344a, 0x0a0a12, 0xfff4e0, 0x70708a, 0xfff0d0, { hemi: 1.34 }),
  tide: moodOf(0x0c3a40, 0x031012, 0xc8fff4, 0x2a6a68, 0xc0ffe8),
  scales: moodOf(0x1c2c58, 0x060a18, 0xe0e8ff, 0x7a6a48, 0xffe8b0),
  sting: moodOf(0x28154a, 0x0a0416, 0xe0c8ff, 0x4a2a70, 0xd0a0ff),
  lion: moodOf(0x3a2410, 0x0e0703, 0xffe8b8, 0x80501c, 0xffd070),
  wright: moodOf(0x242434, 0x08080e, 0xfff0d8, 0x6a5a50, 0xffe0b0),
};
const lookOf = (id) => {
  const k = HOUSES.indexOf(id);
  if (k >= 0) return k;
  if (id.startsWith('gallery')) return Number(id.slice(7)) - 1;
  return id === 'sun' || id === 'mainspring' ? SUN : ['oilery', 'springs', 'patterns', 'spheres'].includes(id) ? WORKS : HALLS;
};

/* ------------------------------------------------------------ the plan, as its walls want it ------------------------------------------------------------ */

const ROOMS = V.rooms.map((r) => ({ ...r, look: lookOf(r.id) }));
/** How far out of a hall's middle a point is, to where its flat sides are at 1. */
const reach = (r, dx, dz) => {
  const step = TAU / r.sides;
  const a = Math.atan2(dz, dx);
  return (Math.hypot(dx, dz) * Math.cos(a - Math.round(a / step) * step)) / r.r;
};
/** Every straight length of a way: from (ax, az) `len` along (dx, dz), `half` a way's width to its walls. */
const RUNS = V.tunnels.flatMap((t) => {
  const line = tunnelLine(V, t);
  const [A, B] = [t[0], t[1]].map((id) => ROOMS.find((r) => r.id === id));
  return line.slice(1).map((q, i) => {
    const p = line[i];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const over = t[3]?.over || 0;
    return { ax: p[0], az: p[1], dx: (q[0] - p[0]) / len, dz: (q[1] - p[1]) / len, len, hw: t[2], half: Math.max(t[2], over), over, A, B, look: over ? B.look : HOUSES.includes(A.id) ? A.look : HALLS };
  });
});
const offRun = (s, x, z) => {
  const along = Math.max(0, Math.min(s.len, (x - s.ax) * s.dx + (z - s.az) * s.dz));
  return Math.hypot(x - s.ax - s.dx * along, z - s.az - s.dz * along);
};
/** How far a point is outside the nearest hall or way (less than nothing: inside), and whose it is. */
function outside(x, z, rooms = ROOMS, runs = RUNS) {
  let d = 99;
  let look = HALLS;
  for (const r of rooms) {
    const [dx, dz] = [x - r.x, z - r.z];
    if (Math.abs(dx) > r.r * 1.1 + 9 || Math.abs(dz) > r.r * 1.1 + 9) continue;
    const out = (reach(r, dx, dz) - 1) * r.r;
    if (out < d) [d, look] = [out, r.look];
  }
  for (const s of runs) {
    const out = offRun(s, x, z) - s.half;
    if (out < d && (out > 0 || d > 0)) [d, look] = [out, s.look];
  }
  return { d, look };
}
let plan = null;
/** The same for every cell, once. */
function cells() {
  if (plan) return plan;
  plan = { d: new Float32Array(W * D).fill(99), look: new Uint8Array(W * D).fill(HALLS) };
  const near = (x0, x1, z0, z1, fn) => {
    for (let z = Math.max(0, Math.floor(z0)); z < Math.min(D, z1); z++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, x1); x++) {
      const [out, look] = fn(x + 0.5, z + 0.5);
      const i = z * W + x;
      if (out < plan.d[i]) [plan.d[i], plan.look[i]] = [out, look];
    }
  };
  for (const r of ROOMS) near(r.x - r.r - 10, r.x + r.r + 10, r.z - r.r - 10, r.z + r.r + 10, (x, z) => [(reach(r, x - r.x, z - r.z) - 1) * r.r, r.look]);
  for (const s of RUNS) {
    const [bx, bz, pad] = [s.ax + s.dx * s.len, s.az + s.dz * s.len, s.half + 9];
    near(Math.min(s.ax, bx) - pad, Math.max(s.ax, bx) + pad, Math.min(s.az, bz) - pad, Math.max(s.az, bz) + pad, (x, z) => [offRun(s, x, z) - s.half, s.look]);
  }
  return plan;
}

/** Bare stone keeps back from the walls that are built against it, and stands no higher than they do. */
function rise({ x, z, cavern }, foot) {
  const base = foot - 2.6;
  if (cells().d[z * W + x] < 1.55) return base;
  for (let d = 1; d <= 7; d++) if (cavern(x, z - d)) return base + 2.3;
  for (let d = 1; d <= 9; d++) if (cavern(x, z + d)) return base + M.WALL.tall - 0.45;
  return base + M.WALL.mid - 0.45;
}

/* ------------------------------------------------------------ what is laid into the floors ------------------------------------------------------------ */

/** Dots to the metre of the picture that the floors are laid after: one number for each, a colour of `inks`, 0 none. */
const DOTS = 5;
const PLAIN = 255;
const SEAM = 254;
/** Slabs a shade darker than the rest, two of them. */
const DUSK = 252;
const [BRASS, BRIGHT, ENAMEL, PALE, DEEP, GLEAM] = [0, 1, 2, 3, 4, 5];
const inkOf = (look, c) => 1 + look * 6 + c;
function inks() {
  const data = new Float32Array(256 * 4);
  LOOKS.forEach((P, k) => [P.trim.at(-2), P.trim.at(-1), P.enamel[1], P.stone.at(-1), FLOOR[k], SHINE[k]].forEach((hex, c) => data.set([...lin(hex).map((v) => (c === GLEAM ? v * 0.86 + 0.1 : c === DEEP ? v * 0.85 : v)), c === GLEAM ? 1 : 0], inkOf(k, c) * 4)));
  const tex = new THREE.DataTexture(data, 256, 1, THREE.RGBAFormat, THREE.FloatType);
  tex.needsUpdate = true;
  return tex;
}
/** Whether (u, v) is on a clock's numeral `n` standing at (0, 0), `s` high. */
const onRoman = (n, u, v, s) => M.romanStrokes(n).some(([x0, y0, x1, y1]) => {
  const [px, py, dx, dy] = [u / s - x0, v / s - y0, x1 - x0, y1 - y0];
  const k = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - dx * k, py - dy * k) < 0.075;
});
/** What lies in the middle ground of each House, between its sign (6 m) and the edge of its ring (13.4 m): r and a as on a clock face, u right, v up. */
const FIELD = [
  // Wings: rings that close in, as a moth does.
  (r, a) => (Math.abs(mod(r - Math.abs(Math.sin(a * 2)) * 2.4, 2.4) - 0.2) < 0.17 ? BRASS : -1),
  // Hoof and plough: furrows of copper out from the middle, still hot in places.
  (r, a) => { const k = mod((a * 24) / TAU, 1); return Math.abs(k - 0.5) * r * 0.26 < 0.12 ? (dice(Math.floor((a * 24) / TAU), Math.floor(r / 2)) > 0.6 ? GLEAM : BRASS) : -1; },
  // The figures she shoots at, star to star.
  (r, a, u, v) => {
    for (let k = 0; k < 9; k++) {
      const at = (i) => { const t = (i / 9) * TAU + dice(i % 9, 2) * 0.4; const q = 8 + dice(i % 9, 5) * 4.2; return [Math.cos(t) * q, Math.sin(t) * q]; };
      const [p, q] = [at(k), at(k + 1)];
      const d = Math.hypot(u - p[0], v - p[1]);
      if (Math.abs(u - p[0]) + Math.abs(v - p[1]) < 0.8 || (d < 1.7 && Math.min(Math.abs(u - p[0]), Math.abs(v - p[1])) < 0.12)) return GLEAM;
      const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
      const t = Math.max(0, Math.min(1, ((u - p[0]) * dx + (v - p[1]) * dy) / (dx * dx + dy * dy)));
      if (k % 4 !== 3 && Math.hypot(u - p[0] - dx * t, v - p[1] - dy * t) < 0.12) return PALE;
    }
    return -1;
  },
  // A seam down the middle, the sun's rays on one side of it and the moon's faces on the other.
  (r, a, u, v) => {
    if (Math.abs(u) < 0.2) return BRIGHT;
    if (u < 0) return Math.abs(mod((a * 16) / TAU, 1) - 0.5) * r * 0.39 < 0.16 + (r - 6) * 0.03 ? BRASS : -1;
    const k = Math.round((a * 16) / TAU);
    const t = (k * TAU) / 16;
    const [p, q] = [u - Math.cos(t) * 9.8, v - Math.sin(t) * 9.8];
    return Math.hypot(p, q) < 1.2 && Math.abs(k) < 4 ? (p > (k / 4) * 1.2 ? PALE : DEEP) : -1;
  },
  // Waves, and the rings they make going out.
  (r, a) => { const k = mod(r + Math.sin(a * 12) * 0.36, 1.8); return k < 0.24 ? PALE : k < 0.5 ? DEEP : -1; },
  // A board of light and dark, every square of it the same weight.
  (r, a) => { const n = Math.floor((r - 6) / 1.85); return mod(Math.floor((a * 24) / TAU) + n, 2) ? DEEP : -1; },
  // A tail that goes once about the room, a joint at a time, and the point of it.
  (r, a) => {
    const t = mod(a - 1, TAU) / TAU;
    const c = 12 - t * 4;
    if (t > 0.94) return Math.abs(r - c) < (1 - t) * 18 ? GLEAM : -1;
    return Math.abs(r - c) < 0.9 - t * 0.4 ? (mod(t * 26, 1) < 0.16 ? BRASS : DEEP) : -1;
  },
  // A mane.
  (r, a) => { const k = Math.abs(mod((a * 18) / TAU, 1) - 0.5) * 2; const tip = 13 - (Math.floor((a * 18) / TAU) % 2 ? 2.6 : 0); const w = ((tip - r) / (tip - 6)) * 0.9; return k < w - 0.2 ? BRASS : k < w ? BRIGHT : -1; },
  // Workings: circles struck from here and there, and sums.
  (r, a, u, v) => {
    for (let k = 0; k < 7; k++) {
      const t = k * 0.94 + 0.3;
      const [p, q] = [u - Math.cos(t) * 9.6, v - Math.sin(t) * 9.6];
      const R = 1.2 + dice(k, 3) * 2;
      const d = Math.hypot(p, q);
      if (Math.abs(d - R) < 0.1 || (d < R && (Math.abs(p) < 0.08 || (k % 2 && Math.abs(q) < 0.08)))) return PALE;
      if (d < 0.3) return GLEAM;
    }
    return mod(v, 0.8) < 0.24 && Math.abs(r - 10) < 2.4 && dice(Math.floor(u * 2.4), Math.floor(v / 0.8)) > 0.62 ? PALE : -1;
  },
];
/** The floor of hall `r` at (dx, dz) from its middle: a colour of its look, or -1 for the stone, -2 for a seam in it. */
function floorOf(r, dx, dz, edge) {
  const [u, v] = [dx, -dz];
  const q = Math.hypot(u, v);
  const a = Math.atan2(v, u);
  const rim = (1 - edge) * r.r;
  if (rim < 0.9) return rim < 0.5 ? DEEP : BRASS;
  const seam = (step, n) => {
    const ring = Math.floor(q / step);
    const m = q > 12 ? n : q > 5 ? Math.round(n * 0.66) : Math.round(n * 0.3);
    const k = (a * m) / TAU + (ring % 2) * 0.5;
    if (mod(q, step) < 0.2 || Math.abs(mod(k + 0.5, 1) - 0.5) * q * (TAU / m) < 0.1) return -2;
    const t = dice(ring, mod(Math.floor(k), m), r.x);
    return t > 0.78 ? -4 : t > 0.52 ? -3 : -1;
  };
  const house = HOUSES.indexOf(r.id);
  if (house >= 0) {
    if (q > 13.5) {
      if (q < 13.7 || (q > 14.3 && q < 14.5)) return BRIGHT;
      if (q < 14.3) return mod((a * 72) / TAU, 1) < 0.24 ? BRIGHT : DEEP;
      return seam(2.2, 40);
    }
    if (q < 5.8) {
      if (M.signOff(house, u / 4.2, v / 4.2) < 0.085) return GLEAM;
      return q > 5.3 ? BRIGHT : q > 5.1 ? DEEP : ENAMEL;
    }
    const c = FIELD[house](q, a, u, v);
    return c >= 0 ? c : seam(2.2, 28);
  }
  if (r.id === 'sun') {
    // The sun itself, with the nine about it, each where its own House is.
    if (Math.abs(q - 27) < 0.5) return Math.abs(q - 27) < 0.3 ? (mod((a * 144) / TAU, 1) < 0.3 ? DEEP : BRIGHT) : DEEP;
    if (q > 27) return seam(2.2, 60);
    for (let k = 0; k < 9; k++) {
      const h = ROOMS[k + 2];
      const t = Math.atan2(-(h.z - r.z), h.x - r.x);
      const [p, w] = [u - Math.cos(t) * 21.4, v - Math.sin(t) * 21.4];
      const d = Math.hypot(p, w);
      if (d < 3.1) return d > 2.8 ? BRIGHT : M.signOff(k, p / 2, w / 2) < 0.12 ? GLEAM : ENAMEL;
    }
    if (Math.abs(q - 21.4) < 0.14) return BRASS;
    if (q < 6.4) {
      if (q > 5.9) return DEEP;
      // Its face: calm, and asleep.
      const eye = Math.abs(Math.hypot(Math.abs(u) - 2, v - 1.6) - 0.9) < 0.18 && v < 1.6;
      const lip = Math.abs(Math.hypot(u, v + 0.6) - 2.2) < 0.2 && v < -1.7;
      return eye || lip || (Math.abs(u) < 0.16 && v < 1 && v > -0.8) || (Math.abs(v + 0.8) < 0.14 && Math.abs(u) < 0.5) ? DEEP : q > 5.4 ? BRASS : GLEAM;
    }
    const k = (a * 18) / TAU;
    const long = Math.floor(k) % 2 === 0;
    const tip = long ? 17.4 : 12.6;
    const bend = long ? 0 : Math.sin(q * 0.9) * 0.16;
    const w = ((tip - q) / (tip - 6.4)) * 0.5;
    const off = Math.abs(mod(k + bend, 1) - 0.5);
    if (off < w) return off < w - 0.12 ? (long ? BRASS : BRIGHT) : DEEP;
    return seam(2.2, 48);
  }
  if (r.id === 'vestibule') {
    if (q > 3.4 && q < 3.8) return BRASS;
    if (Math.abs(q - 11.4) < 0.16 || Math.abs(q - 7.6) < 0.16) return BRIGHT;
    if (q > 7.6 && q < 11.4) {
      const n = Math.round((Math.PI / 2 - a) / (TAU / 12));
      const t = Math.PI / 2 - (n * TAU) / 12;
      const [p, w] = [u - Math.cos(t) * 9.5, v - Math.sin(t) * 9.5];
      if (onRoman(mod(n - 1, 12) + 1, p, w, 2)) return GLEAM;
      return Math.hypot(p, w) < 1.6 ? DEEP : seam(2, 24);
    }
    if (q > 11.4 && q < 12.2) return mod((a * 60) / TAU + 0.5, 1) < 0.24 ? BRASS : -1;
    return seam(2, 24);
  }
  if (r.id === 'escapement') {
    // The sweep of the pendulum, marked off in beats, and a tooth for each round the wheel.
    const t = Math.abs(mod((a * 15) / TAU, 1) - 0.5) * 2;
    if (q > 4 && q < 6.2) return q < 4.3 ? BRIGHT : (q - 4.3) / 1.9 < 1 - t * 1.6 ? BRASS : -1;
    if (Math.abs(q - 9.2) < 0.7) return Math.abs(q - 9.2) > 0.54 || mod((a * 60) / TAU, 1) < (Math.floor((a * 60) / TAU) % 5 ? 0.2 : 0.5) ? BRIGHT : -1;
    return seam(2, 20);
  }
  if (r.id === 'mainspring') return mod(q - (a / TAU) * 1.6, 1.6) < 0.24 ? BRASS : -1;
  if (r.id === 'shaft') {
    // A star of eight points, where the light comes down.
    const k = Math.abs(mod((a * 8) / TAU + 0.5, 1) - 0.5) * 2;
    const tip = Math.round((a * 8) / TAU) % 2 ? 3.4 : 5.4;
    return k < (1 - q / tip) * 0.9 ? (mod((a * 8) / TAU + 0.5, 1) < 0.5 ? GLEAM : BRASS) : Math.abs(q - 5.8) < 0.14 ? BRIGHT : seam(2, 16);
  }
  if (r.id.startsWith('gallery')) return q > 3.7 && q < 4.1 ? BRIGHT : seam(2, 18);
  // The works: a wheel drawn out on the floor to cut others by.
  const t = mod((a * 20) / TAU, 1) < 0.5 ? 6.2 : 5.6;
  return Math.abs(q - t) < 0.14 || Math.abs(q - 4) < 0.1 || (q > 0.8 && q < 4 && Math.abs(mod((a * 5) / TAU, 1) - 0.5) * q < 0.1) ? BRASS : seam(2, 16);
}
/** A way's floor: a line of brass down either side of it and marks that point on, away from the way in. */
function wayFloor(s, x, z) {
  const along = (x - s.ax) * s.dx + (z - s.az) * s.dz;
  const off = (x - s.ax) * s.dz - (z - s.az) * s.dx;
  if (along < 0 || along > s.len) return -1;
  const edge = s.hw - Math.abs(off);
  if (edge < 0.8 && edge > 0.5) return BRASS;
  if (edge < 0.5) return DEEP;
  const k = mod(along + Math.abs(off) * 0.9, 5);
  if (k < 0.3 && Math.abs(off) < 1.3) return BRIGHT;
  if (mod(along, 2) < 0.2 || (Math.abs(off - (mod(along, 4) > 2 ? 0.9 : -0.9)) < 0.1)) return -2;
  const t = dice(Math.floor(along / 2), off > (mod(along, 4) > 2 ? 0.9 : -0.9) ? 1 : 0, s.ax);
  return t > 0.75 ? -4 : t > 0.5 ? -3 : -1;
}
function drawFloors(open, wet) {
  const edge = cells().d;
  const data = new Uint8Array(W * DOTS * D * DOTS);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    // As far as the walls, which stand a little out from the last of the floor.
    if (!open(x, z) && (wet(x, z) || edge[z * W + x] > 1.6)) continue;
    const [cx, cz] = [x + 0.5, z + 0.5];
    let room = null;
    for (const r of ROOMS) if (Math.abs(cx - r.x) < r.r * 1.1 && Math.abs(cz - r.z) < r.r * 1.1 && (reach(r, cx - r.x, cz - r.z) - 1) * r.r < (open(x, z) ? 0.1 : 1.6)) { room = r; break; }
    let run = null;
    if (!room) {
      let best = 99;
      for (const s of RUNS) { const d = offRun(s, cx, cz); if (d < best) [best, run] = [d, s]; }
      // Inside a House's way out of a gallery there is a bridge, with a floor of its own.
      if (run.over) continue;
    }
    for (let j = 0; j < DOTS; j++) for (let i = 0; i < DOTS; i++) {
      const [px, pz] = [x + (i + 0.5) / DOTS, z + (j + 0.5) / DOTS];
      const far = room ? reach(room, px - room.x, pz - room.z) : 9;
      // Where a way runs out of a hall its own floor begins, and not at a cell's edge.
      const out = room && far > 1 ? RUNS.find((s) => (s.A === room || s.B === room) && offRun(s, px, pz) < s.hw) : run;
      const c = out ? wayFloor(out, px, pz) : floorOf(room, px - room.x, pz - room.z, far);
      data[(z * DOTS + j) * W * DOTS + x * DOTS + i] = c === -1 ? PLAIN : c === -2 ? SEAM : c < -2 ? DUSK + c + 4 : inkOf(out ? out.look : room.look, c);
    }
  }
  const tex = new THREE.DataTexture(data, W * DOTS, D * DOTS, THREE.RedFormat, THREE.UnsignedByteType);
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return tex;
}
const uPlan = { value: null };
const uInks = { value: null };

/** Over the stone: what is laid into the floors, with the light that is on them; and on bare rock its courses. */
const SKIN = `
  float id = 0.0;
  if (kind < 0.5 || kind > 1.5) {
    vec2 at = floor((vW.xz - vec2(${OX.toFixed(1)}, ${OZ.toFixed(1)})) * ${DOTS.toFixed(1)});
    id = floor(texture2D(uPlan, (at + 0.5) / vec2(${(W * DOTS).toFixed(1)}, ${(D * DOTS).toFixed(1)})).r * 255.0 + 0.5);
    float n = h21(at);
    if (id > 0.5 && id < 251.5) {
      vec4 ink = texture2D(uInks, vec2((id + 0.5) / 256.0, 0.5));
      float slow = 0.9 + 0.1 * sin(uTime * 0.9 + at.x * 0.02 + at.y * 0.03);
      col = ink.rgb * mix(0.3 + heat * 0.62 + n * 0.05, (0.9 + n * 0.08) * slow, ink.a);
      dark = 0.94;
    } else if (id > 253.5) dark = 0.44 * step(id, 254.5);
    else if (id > 251.5) dark = id > 252.5 ? 0.13 : 0.24;
  }
  if (kind > 0.5 && kind < 1.5) {
    dark = 0.34 * step(fract(p.y / 1.1), 0.1) + 0.26 * step(fract(p.x / 1.8 + 0.5 * step(0.5, fract(p.y / 2.2))), 0.06);
  } else if (kind > 1.5 && id < 0.5) {
    vec2 e = fract(vW.xz / 3.0);
    dark = 0.3 * step(min(e.x, e.y), 0.05);
  }`;

const C = Object.fromEntries(Object.entries({ rock: 0x222842, brass: 0x7a5a2a, wet: 0x141c40, sunny: 0xa49c88, moony: 0x3c4c84 }).map(([k, v]) => [k, lin(v)]));
const TILES = FLOOR.map(lin);
const TOPS = FLOOR.map((hex) => lin(hex).map((c, i) => c * 0.16 + lin(0x1c2240)[i] * 0.7));
const TWINS = ROOMS.find((r) => r.id === 'twins');
function paint({ x, z, open, wet, block, deck, up, n, brink: edge }) {
  if (wet) return { tile: TILE.STONE, rgb: C.wet };
  const { d, look } = cells();
  const l = look[z * W + x];
  let rgb = TILES[l];
  if (l === 3 && Math.hypot(x - TWINS.x, z - TWINS.z) < 24) rgb = x + 0.5 < TWINS.x ? C.sunny : C.moony;
  if (deck) rgb = C.brass;
  if (!open && !block && (d[z * W + x] > 1.55 || up > 0.5)) rgb = TOPS[l];
  return { tile: open && !edge ? TILE.SAND : TILE.FLAGSTONE, rgb: rgb.map((c) => c * (0.9 + n * 0.14)) };
}

/* ------------------------------------------------------------ the models ------------------------------------------------------------ */

const bay = once((kind, tall, look, seed) => M.buildBay(kind, M.WALL[tall], LOOKS[look], seed));
const rib = once((tall, look) => M.buildRib(M.WALL[tall], LOOKS[look]));
const column = once((tall, look) => M.buildColumn(M.WALL[tall], LOOKS[look]));
const jamb = once((tall, look) => M.buildJamb(M.WALL[tall], LOOKS[look]));
const sconce = once((look) => M.buildSconce(LOOKS[look], LOOKS[look].glow));
const lampPost = once((look) => M.buildLamp(LOOKS[look], LOOKS[look].glow));
const brink = once((seed, look) => M.buildBrink(seed, LOOKS[look]));
const bridge = once((look) => M.buildBridge(LOOKS[look]));
const footbridge = once((look, w) => M.buildFootbridge(LOOKS[look], w));
const bollard = once((look) => M.buildBollard(LOOKS[look]));
const chain = once((look) => M.buildChain(LOOKS[look].trim));
const thing = once((k, n) => M.buildThing(k, n, LOOKS[k]));
const great = once((k) => M.GREAT[k](LOOKS[k]));
const plinth = once((look) => M.buildPlinth(LOOKS[look]));
const wheel = once((k) => M.WHEELS[k]());
const wardLeaf = once((k, look) => M.buildWardLeaf(k, LOOKS[look]));
const wardPost = once((k) => (k < 9 ? M.buildWardPost(k, LOOKS[k]) : M.buildWardPost(8, LOOKS[SUN])));
const wardHoop = once((look) => M.buildWardHoop(5.1, LOOKS[look]));
const part = once((name, ...args) => M[name](...args.map((a) => (typeof a === 'string' ? LOOKS[Number(a)] : a))));

/** What turns: { g, x, z, r (how near a hunter must be to see it), at(seconds) }. */
let movers = [];

/* ------------------------------------------------------------ the dressing ------------------------------------------------------------ */

function dress(h) {
  movers = [];
  uPlan.value = drawFloors(h.isOpen, h.wetAt);
  uInks.value ||= inks();
  const move = (parts, lx, y, lz, yaw, at, r = 52) => {
    const g = parts.isObject3D ? parts : h.model(parts);
    g.rotation.order = 'YXZ';
    g.position.set(OX + lx, y, OZ + lz);
    g.rotation.y = yaw;
    h.group.add(g);
    movers.push({ g, x: OX + lx, z: OZ + lz, r, at });
    return g;
  };
  const floorAt = h.sample;
  const room = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
  walls(h);
  drops(h);
  lights(h);
  for (const r of ROOMS) {
    const k = HOUSES.indexOf(r.id);
    if (k >= 0) house(h, r, k);
    else if (r.id.startsWith('gallery')) gallery(h, r, Number(r.id.slice(7)) - 1, move);
  }
  shaft(h, room.shaft);
  vestibule(h, room.vestibule, move);
  escapement(h, room.escapement, move);
  works(h, room, move);
  sunEngine(h, room.sun, move);

  // The mainspring of the heavens, and what is wrong with it.
  const m = room.mainspring;
  const [mx, mz] = [m.x, m.z - 3.4];
  const my = floorAt(mx, mz + 7);
  h.hold(mx, mz, 5.6, 5.5);
  h.put(part('buildMainspring'), mx, my, mz);
  h.put(part('buildCrack'), mx + 0.4, my, mz + M.SPRING.R - 0.1);
  move(M.buildRibbon(), mx, my, mz, 0, () => 0);
  h.shed(m.x, m.z, SHINE[SUN], 14, 0.9);
  h.halo(mx, my + 3.4, mz, 5, 0x9ab8ff, 0.16, 0.1);
  h.lamp(m.x + 0.4, 3.4, m.z + 4.6, LAMP, 7, 1);
  h.motes(mx, my + 1, mz + 2, { r: 5, rise: 5, n: 24, color: 0xbcd0ff, size: 0.07, speed: 0.1, sway: 0.5 });
}

/** Bays of worked wall along every straight edge of the plan, tall away from the camera and low on its side. */
function walls(h) {
  const open = (x, z) => h.isOpen(Math.floor(x), Math.floor(z)) || h.wetAt(Math.floor(x), Math.floor(z)) > 0;
  /** How tall a wall may be with its face at (x, z), turned to (nx, nz). */
  const tallOf = (x, z, nz) => {
    if (nz < -0.3) return 'low';
    for (let d = 2; d <= 8; d++) if (open(x, z - d)) return 'low';
    return nz > 0.3 ? 'tall' : 'mid';
  };
  let n = 0;
  /** A straight length of wall from (x, z) along (tx, tz), facing (nx, nz); `gone(x, z)` where it is broken by a way. */
  const face = (x, z, tx, tz, len, nx, nz, look, gone, corners) => {
    const count = Math.max(1, Math.floor((len + 0.5) / M.BAY));
    const gap = (len - count * M.BAY) / 2;
    const yaw = Math.atan2(nx, nz);
    let prev = false;
    for (let i = 0; i < count; i++) {
      const s = gap + (i + 0.5) * M.BAY;
      const [px, pz] = [x + tx * s, z + tz * s];
      if (gone(px, pz)) { prev = false; continue; }
      const y = floorOnly(h, px + nx * 1.6, pz + nz * 1.6);
      if (y === null) { prev = false; continue; }
      const tall = tallOf(px, pz, nz);
      n++;
      const kinds = tall === 'tall' ? ['window', 'plain', 'dial', 'window', 'cog', 'grille', 'window', 'pipes'] : tall === 'mid' ? ['plain', 'pipes', 'window', 'cog'] : ['plain'];
      const kind = kinds[n % kinds.length];
      h.put(bay(kind, tall, look, 1 + (kinds.indexOf(kind) % 4)), px, y - 0.04, pz, yaw);
      if (!prev || i % 2 === 0) h.put(rib(tall, look), px - tx * (M.BAY / 2), y - 0.04, pz - tz * (M.BAY / 2), yaw);
      if (tall !== 'low' && i % 4 === 2) {
        const [sx, sz] = [px - tx * (M.BAY / 2) + nx * 0.32, pz - tz * (M.BAY / 2) + nz * 0.32];
        h.put(sconce(look), sx, y + 3.7, sz, yaw);
        h.shed(px + nx * 1.4, pz + nz * 1.4, SHINE[look], 6, 0.75);
        h.halo(sx + nx * 0.5, y + 3.7, sz + nz * 0.5, 1.5, SHINE[look], 0.2, 0.12);
      }
      prev = true;
    }
    for (const [cx, cz] of corners) {
      if (gone(cx, cz)) continue;
      const y = floorOnly(h, cx + nx * 2, cz + nz * 2);
      if (y !== null) h.put(column(tallOf(cx, cz, nz), look), cx - nx * 0.1, y - 0.04, cz - nz * 0.1, yaw);
    }
  };
  const OUT = 0.55;
  for (const r of ROOMS) {
    const others = ROOMS.filter((o) => o !== r);
    const step = TAU / r.sides;
    const R = r.r + OUT;
    const gone = (x, z) => RUNS.some((s) => offRun(s, x, z) < s.half + 0.9) || outside(x, z, others, []).d < 0.4;
    for (let i = 0; i < r.sides; i++) {
      const [nx, nz] = [Math.cos(i * step), Math.sin(i * step)];
      const half = R * Math.tan(step / 2);
      face(r.x + nx * R + nz * half, r.z + nz * R - nx * half, -nz, nx, half * 2, -nx, -nz, r.look, gone, [[r.x + nx * R + nz * half, r.z + nz * R - nx * half]]);
    }
  }
  for (const s of RUNS) {
    const gone = (x, z) => outside(x, z, ROOMS, RUNS.filter((o) => o !== s)).d < 0.5;
    for (const side of [-1, 1]) {
      const [nx, nz] = [-s.dz * side, s.dx * side];
      const off = s.half + OUT;
      face(s.ax + nx * off, s.az + nz * off, s.dx, s.dz, s.len, -nx, -nz, s.look, gone, []);
      // A post where it leaves a hall and where it comes into the next.
      for (const [r, from, dir] of [[s.A, 0, 1], [s.B, s.len, -1]]) {
        const j = s.half + 0.95;
        for (let t = 0; t < s.len; t += 0.25) {
          const [x, z] = [s.ax + s.dx * (from + dir * t) + nx * j, s.az + s.dz * (from + dir * t) + nz * j];
          const out = (reach(r, x - r.x, z - r.z) - 1) * r.r;
          if (out < 0.55) continue;
          if (out < 1.2 && outside(x, z, ROOMS.filter((o) => o !== r), RUNS.filter((o) => o !== s)).d > 0.4) {
            const y = floorOnly(h, x - nx * (j - s.hw + 0.8), z - nz * (j - s.hw + 0.8)) ?? floorOnly(h, x - nx * j, z - nz * j);
            if (y !== null) h.put(jamb(tallOf(x, z, 0), r.look === HALLS ? s.look : r.look), x, y - 0.04, z, Math.atan2(r.x - x, r.z - z));
          }
          break;
        }
      }
    }
  }
}
/** The floor at a point, or null where there is none (over a hole it is the floor beside it). */
function floorOnly(h, x, z) {
  for (const [dx, dz] of [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) if (h.isOpen(Math.floor(x + dx), Math.floor(z + dz))) return h.sample(x + dx, z + dz);
  // Over the sky under a bridge: as high as the bridge is.
  let best = null;
  let near = 9;
  for (const s of RUNS) {
    const d = offRun(s, x, z);
    if (!s.over || d > near) continue;
    near = d;
    const along = Math.max(0, Math.min(s.len, (x - s.ax) * s.dx + (z - s.az) * s.dz));
    best = h.sample(s.ax + s.dx * along, s.az + s.dz * along);
  }
  if (best !== null) return best;
  for (const r of ROOMS) if (reach(r, x - r.x, z - r.z) <= 1.05) return r.h;
  return null;
}

/** The broken edges of the floors, the bridges over what is under them, and a chain where somebody thought of one. */
function drops(h) {
  const looks = cells().look;
  for (const b of h.brinks()) {
    if (b.deck) continue;
    h.put(brink(1 + Math.floor(b.n * 4), looks[Math.floor(b.z) * W + Math.floor(b.x)]), b.x + b.nx * 0.5, h.sample(b.x, b.z) - 0.02, b.z + b.nz * 0.5, b.yaw);
  }
  for (const s of RUNS) {
    if (!s.over) continue;
    const yaw = Math.atan2(s.dx, s.dz);
    // Under the walls to either side of it the floor breaks off as well.
    for (const side of [-1, 1]) for (let t = 0.5; t < s.len; t += 1) {
      const [x, z] = [s.ax + s.dx * t - s.dz * side * (s.half - 0.5), s.az + s.dz * t + s.dx * side * (s.half - 0.5)];
      if (h.wetAt(Math.floor(x), Math.floor(z)) === 2 && outside(x, z, ROOMS, []).d > 0.4) h.put(brink(1 + Math.floor(dice(t, side) * 4), s.look), x - s.dz * side * 0.35, h.sample(s.ax + s.dx * t, s.az + s.dz * t) - 0.02, z + s.dx * side * 0.35, Math.atan2(s.dz * side, -s.dx * side));
    }
    for (let t = 1; t < s.len; t += 2) {
      const [x, z] = [s.ax + s.dx * t, s.az + s.dz * t];
      if (outside(x, z, [s.A, s.B], []).d < -0.6) continue;
      const slope = Math.atan2(h.sample(x + s.dx, z + s.dz) - h.sample(x - s.dx, z - s.dz), 2);
      h.put(bridge(s.look), x, h.sample(x, z) + 0.03, z, yaw, 1, -slope);
    }
  }
  // Where two of the Tide's lie across each other only the wide one has rails.
  for (const d of V.decks.filter((e) => !V.decks.some((o) => o.hw > e.hw && Math.hypot(o.x - e.x, o.z - e.z) < 6))) for (const t of [-2.4, -0.4, 1.6].map((k) => k + 0.4)) h.put(footbridge(4, d.hw), d.x + Math.sin(d.yaw) * t, h.sample(d.x, d.z) + 0.03, d.z + Math.cos(d.yaw) * t, d.yaw);
  // Round the inner edge of each hole that is cut to an arc.
  for (const p of V.pits) {
    if (p.pool || p.r - p.r0 < 2) continue;
    const look = looks[Math.floor(p.z) * W + Math.floor(p.x)];
    for (const [R, side] of [[p.r0 + 0.5, 1], [p.r - 0.5, -1]]) {
      const n = Math.max(1, Math.round((2 * (p.w - 0.1) * R) / M.SPAN));
      const step = (2 * (p.w - 0.1)) / n;
      let last = null;
      for (let i = 0; i <= n; i++) {
        const a = p.a - p.w + 0.1 + i * step;
        const [x, z] = [p.x + Math.cos(a) * R, p.z + Math.sin(a) * R];
        const edge = h.wetAt(Math.floor(x), Math.floor(z)) === 2 && h.isOpen(Math.floor(p.x + Math.cos(a) * (R - side * 1.3)), Math.floor(p.z + Math.sin(a) * (R - side * 1.3)));
        const y = edge ? h.sample(p.x + Math.cos(a) * (R - side * 1.3), p.z + Math.sin(a) * (R - side * 1.3)) : 0;
        if (edge) h.put(bollard(look), x, y - 0.02, z);
        if (edge && last && dice(i, R, p.x) > 0.16) h.put(chain(look), (x + last[0]) / 2, y - 0.02, (z + last[1]) / 2, Math.atan2(-(z - last[1]), x - last[0]), Math.hypot(x - last[0], z - last[1]) / M.SPAN);
        last = edge ? [x, z] : null;
      }
    }
  }
}

/** The light that is laid into every floor, so that there is no corner of the machine too dark to fight in. */
function lights(h) {
  for (const r of ROOMS) {
    const c = SHINE[r.look];
    if (r.id === 'twins') {
      h.shed(r.x - 10, r.z, 0xfff0c0, 18, 0.95);
      h.shed(r.x + 10, r.z, 0x9cc4ff, 18, 0.95);
    } else h.shed(r.x, r.z, c, r.r * 1.35, r.id === 'sun' ? 1.1 : 0.85);
    for (let k = 0; k < (r.r > 15 ? 5 : 0); k++) h.shed(r.x + Math.cos(k * 1.257 + 0.5) * r.r * 0.7, r.z + Math.sin(k * 1.257 + 0.5) * r.r * 0.7, c, r.r * 0.6, 0.5);
  }
  for (const s of RUNS) for (let t = 4; t < s.len; t += 7) h.shed(s.ax + s.dx * t, s.az + s.dz * t, SHINE[s.look], 7.5, 0.7);
}

/** Stands a thing `size` across by the wall of hall `r`, `inset` from it, at `turn` or as near as there is room; never in a Keeper's ring. */
function place(h, r, turn, inset, size, fn, more) {
  const ring = HOUSES.includes(r.id) ? 14.7 : r.id === 'sun' ? 27.6 : 0;
  for (const nudge of [0, 0.08, -0.08, 0.16, -0.16, 0.25, -0.25, 0.36, -0.36, 0.48, -0.48]) {
    const [c, s] = [Math.cos(turn + nudge), Math.sin(turn + nudge)];
    const far = 1 / (reach(r, c, s)) - inset;
    if (far < ring + size) continue;
    const [x, z] = [r.x + c * far, r.z + s * far];
    if (!h.claim(x, z, size, more)) continue;
    fn(x, h.sample(x, z), z, Math.atan2(-c, -s));
    return true;
  }
  return false;
}

/** Lamps on posts and small things of a hall's own, round its walls. */
function furnish(h, r, k, { posts = 4, things = 6, turn = 0.3 } = {}) {
  for (let i = 0; i < posts; i++) place(h, r, turn + (i / posts) * TAU, 1.1, 0.5, (x, y, z, yaw) => {
    h.put(lampPost(r.look), x, y - 0.02, z, yaw);
    h.lamp(x, 3, z, SHINE[r.look], 9, 0.9);
    h.halo(x, y + 2.7, z, 1.9, SHINE[r.look], 0.26, 0.15);
  }, { gap: 2.1 });
  for (let i = 0; i < things; i++) place(h, r, turn + 0.4 + (i / things) * TAU, 1.3, 0.85, (x, y, z, yaw) => h.put(thing(k, i % 3), x, y - 0.02, z, yaw + dice(i, r.x) - 0.5, 0.95 + dice(i, r.z) * 0.3), { gap: 2.1 });
}

/** A gallery: one great wheel of the sky, turning over its own hole. */
function gallery(h, r, k, move) {
  const [b] = h.blocks('gear').filter((g) => Math.hypot(g.x - r.x, g.z - r.z) < 6);
  if (b) {
    const y = h.sample(r.x + 4.2, r.z) - 0.02;
    h.put(plinth(r.look), b.x, y, b.z);
    const w = wheel(k);
    h.put(w.still, b.x, y + M.PLINTH, b.z);
    for (const [parts, dx, dy, dz, at] of w.moving) move(parts, b.x + dx, y + M.PLINTH + dy, b.z + dz, 0, (t, g) => { g.rotation.y = at(t); });
    h.solid(b.x, b.z, b.r + 0.1);
    h.lamp(b.x, 4.6, b.z, SHINE[r.look], 10, 1);
    h.halo(b.x, y + 3.4, b.z, 3.6, SHINE[r.look], 0.14, 0.1);
  }
  furnish(h, r, k, { posts: 3, things: 3, turn: 0.4 + k });
}

function house(h, r, k) {
  // The great piece against the north wall, where everybody sees it.
  if (k !== 4) place(h, r, -Math.PI / 2 + [0, 0.52, 0, 0, 0.5, -0.5, 0.5, 0, 0][k], 2.2, 2.5, (x, y, z, yaw) => {
    const [bx, bz] = [x - Math.sin(yaw) * 0.9, z - Math.cos(yaw) * 0.9];
    h.put(great(k), bx, y - 0.02, bz, yaw);
    for (const t of [-1.7, 0, 1.7]) h.solid(bx + Math.cos(yaw) * t, bz - Math.sin(yaw) * t, 1.1);
    h.lamp(x, 3.4, z + 2.4, SHINE[k], 9, 1.1);
    h.halo(x, y + 3, z + 0.8, 3.4, SHINE[k], 0.2, 0.2);
  }, { gap: 1.6, solid: 0 });
  if (k === 4) {
    // The moat leaves the Tide's no more than a ledge, so it stands on that with its back in the wall.
    const [x, z, y] = [r.x + 3, r.z - r.r + 0.3, r.h];
    h.hold(x, z, 2.6);
    h.put(great(4), x, y - 0.02, z, 0);
    for (const t of [-2.2, -0.7, 0.7, 2.2]) h.solid(x + t, z, 1);
    h.lamp(x, 3.4, z + 2.4, SHINE[4], 9, 1.1);
    h.halo(x, y + 3, z + 0.8, 3.4, SHINE[4], 0.2, 0.2);
  }
  const here = (kind) => h.blocks(kind).filter((b) => Math.hypot(b.x - r.x, b.z - r.z) < r.r);
  const ground = (b) => { const a = Math.atan2(r.z - b.z, r.x - b.x); return h.sample(b.x + Math.cos(a) * 3.6, b.z + Math.sin(a) * 3.6) - 0.02; };
  if (k === 0 || k === 2 || k === 3 || k === 7) here('pylon').forEach((b, i) => {
    const y = r.h - 0.02;
    const model = k === 0 ? part('buildStandard', '0') : k === 2 ? part('buildStar', 1 + (i % 3), '2') : k === 3 ? part('buildTwin', b.x < r.x) : part('buildManePillar', 1 + (i % 3));
    h.put(model, b.x, y, b.z, k === 3 ? Math.atan2(r.x - b.x, r.z - b.z) * 0.6 : k === 7 ? 0 : i * 1.3);
    h.solid(b.x, b.z, b.r + 0.05);
    const c = k === 3 ? (b.x < r.x ? 0xffe6a0 : 0x9cc4ff) : SHINE[k];
    h.lamp(b.x, 4.4, b.z, c, 8, k === 0 ? 1.1 : 0.8);
    h.halo(b.x, y + [5, 0, 1.6, 4.6, 0, 0, 0, 5.3][k], b.z, k === 2 ? 2.6 : 2.2, c, k === 0 ? 0.34 : 0.24, 0.16);
    if (k === 2) h.motes(b.x, y + 1.4, b.z, { r: 0.8, rise: 2.6, n: 8, color: 0xc8ecff, size: 0.08, speed: 0.2, sway: 0.3 });
  });
  if (k === 1) for (const b of here('wall')) {
    const R = (b.r0 + b.r) / 2;
    const n = Math.round((2 * b.w * R) / 1.75);
    for (let i = 0; i < n; i++) {
      const a = b.a - b.w + ((i + 0.5) / n) * 2 * b.w;
      const [x, z] = [b.x + Math.cos(a) * R, b.z + Math.sin(a) * R];
      h.put(part('buildRail', '1'), x, r.h - 0.02, z, Math.PI / 2 - a);
      h.solid(x, z, 0.64);
      if (i % 3 === 1) h.shed(x, z, SHINE[1], 4.5, 0.9);
    }
  }
  if (k === 5) here('gear').forEach((b, i) => {
    h.put(part('buildPan', i), b.x, r.h - 0.02, b.z, i ? 0.5 : 0);
    h.solid(b.x, b.z, b.r + 0.05);
    h.halo(b.x, r.h + 1.4, b.z, 3.4, i ? 0xffe0a0 : 0x9cd0ff, 0.2, 0.1);
    h.lamp(b.x, 3.6, b.z, i ? LAMP : STAR, 9, 1);
  });
  if (k === 6) here('wall').forEach((b) => {
    h.put(part('buildLeg', '6'), b.x, ground(b), b.z, b.yaw + Math.PI);
    for (const t of [-2.2, -1.1, 0, 1.1, 2.2]) h.solid(b.x + Math.sin(b.yaw) * t, b.z + Math.cos(b.yaw) * t, 0.75);
    h.shed(b.x, b.z, SHINE[6], 5, 0.8);
  });
  if (k === 8) here('bench').forEach((b, i) => {
    h.put(part('buildWorkbench', i), b.x, r.h - 0.02, b.z, Math.cos(b.yaw) * (r.z - b.z) + Math.sin(b.yaw) * (r.x - b.x) > 0 ? b.yaw : b.yaw + Math.PI);
    for (const t of [-1.9, -0.65, 0.65, 1.9]) h.solid(b.x + Math.cos(b.yaw) * t, b.z - Math.sin(b.yaw) * t, 1);
    h.lamp(b.x, 2.6, b.z, LAMP, 7, 1);
  });
  furnish(h, r, k, { posts: k === 0 ? 0 : 5, things: 10, turn: 0.3 + k * 0.7 });
  // The air of it.
  const [color, rise, n] = [[0xffd890, 4, 26], [0xff8a40, 6, 40], [0xd8f0ff, 5, 34], [0xfff0c8, 4, 22], [0x90ffe8, 4, 34], [0xffe8b0, 3, 16], [0xc890ff, 4, 34], [0xffd060, 5, 26], [0xffe8c8, 3, 18]][k];
  h.motes(r.x, r.h + 0.6, r.z, { r: r.r * 0.8, rise, n, color, size: 0.08, speed: 0.12, sway: 0.7 });
}

function shaft(h, r) {
  furnish(h, r, 0, { posts: 3, things: 3, turn: 2.2 });
  const at = (x, y, z) => [OX + r.x + x, r.h + y, OZ + r.z + z];
  h.group.add(lightShafts(at(3, 15, -5), at(0, 0, 0), [[0.9, 2.6, 0], [0.5, 1.4, 1.6], [0.4, 1.1, -1.7]], STAR, 0.2, h.time, 'orrery-shaft-light'));
  h.lamp(r.x, 5, r.z, STAR, 9, 1);
  h.motes(r.x, r.h, r.z, { r: 3, rise: 8, n: 30, color: 0xd0e8ff, size: 0.07, speed: 0.08, sway: 0.4 });
}

function vestibule(h, r, move) {
  const [b] = h.blocks('gear').filter((g) => Math.hypot(g.x - r.x, g.z - r.z) < 6);
  const y = r.h - 0.02;
  h.put(part('buildWaterClock', String(HALLS)), b.x, y, b.z);
  h.solid(b.x, b.z, b.r + 0.1);
  const falls = M.WATER_CLOCK.lips.map(([a, R, y0, y1]) => ({ x: OX + b.x + Math.cos(a) * (R + 0.05), y: y + y1, z: OZ + b.z + Math.sin(a) * (R + 0.05), yaw: Math.PI / 2 - a, w: 0.34, h: y0 - y1, out: 0.16 }));
  h.group.add(pourSheet(falls, 'water', h.time, 'orrery-water-clock'));
  // The glass fills in two minutes, and tips itself out.
  const [g0, g1] = M.WATER_CLOCK.glass;
  move(M.buildFloat(), b.x, y, b.z, 0, (t, g) => {
    const k = mod(t, 128) / 128;
    g.position.y = y + g0 + 0.3 + (g1 - g0 - 0.5) * (k < 0.96 ? k / 0.96 : 1 - (k - 0.96) / 0.04);
  });
  const bucket = new THREE.Group();
  bucket.add(h.model(M.buildBucketWheel()));
  move(bucket, b.x + 2.1, y + 1.6, b.z + 0.9, 0, (t, g) => { g.rotation.z = -t * 0.9; });
  h.lamp(b.x, 5.4, b.z + 1, 0x7ce8e0, 10, 0.9);
  h.halo(b.x, y + 5.4, b.z, 2.6, 0x6ce8dc, 0.24, 0.1);
  // All the clocks there are, round the walls. They do not agree.
  for (let i = 0; i < 12; i++) place(h, r, 0.26 + (i / 12) * TAU, 0.9, 0.8, (x, fy, z) => h.put(part('buildClockCase', 1 + (i % 4), String(HALLS)), x, fy - 0.02, z, Math.atan2(r.x - x, r.z - z)), { gap: 2.4 });
  furnish(h, r, 8, { posts: 4, things: 2, turn: 0.9 });
}

function escapement(h, r, move) {
  const [b] = h.blocks('gear').filter((g) => Math.hypot(g.x - r.x, g.z - r.z) < 6);
  const y = r.h - 0.02;
  const P = M.PLINTH;
  h.put(plinth(HALLS), b.x, y, b.z, 0, 0.93);
  h.put(part('buildEscapeFrame', String(HALLS)), b.x, y + P, b.z);
  h.solid(b.x, b.z, b.r + 0.1);
  const beat = (t) => 0.09 * Math.sin(Math.PI * t);
  const spin = (parts) => { const g = new THREE.Group(); g.add(h.model(parts)); return g; };
  // One tooth in two beats: it stands, and lets go.
  move(spin(M.buildEscapeWheel()), b.x, y + P + M.ESCAPE.axle, b.z, 0, (t, g) => { g.rotation.z = -((Math.floor(t) + Math.min(1, mod(t, 1) * 7)) * TAU) / (M.ESCAPE.teeth * 2); });
  move(spin(M.buildAnchor()), b.x, y + P + M.ESCAPE.pin, b.z, 0, (t, g) => { g.rotation.z = beat(t); });
  move(spin(M.buildPendulum()), b.x, y + P + M.ESCAPE.pin, b.z + 0.6, 0, (t, g) => { g.rotation.z = beat(t) * 1.6; });
  h.lamp(b.x, 5, b.z + 3.4, LAMP, 11, 1.2);
  h.halo(b.x, y + 5, b.z, 4, LAMP, 0.16, 0.1);
  furnish(h, r, 8, { posts: 4, things: 4, turn: 0.2 });
}

function works(h, room, move) {
  const round = (r, list, inset, size, gap = 2.1) => list.forEach(([parts, turn], i) => place(h, r, turn, inset, size, (x, y, z, yaw) => {
    h.put(parts, x, y - 0.02, z, yaw);
    if (i % 2 === 0) h.lamp(x, 3.4, z, SHINE[WORKS], 8, 0.8);
  }, { gap }));
  const q = Math.PI / 2;
  const W0 = String(WORKS);
  round(room.oilery, [[part('buildTank', W0), -q], [part('buildTank', W0), -q - 0.8], [part('buildTank', W0), -q + 0.8], [part('buildTank', W0), Math.PI]], 1.9, 1.6);
  round(room.oilery, [0.2, 1, 1.8, 2.5, 3.6].map((a) => [part('buildCasks'), a]), 1.3, 1.1);
  round(room.springs, [[part('buildSpringRack', 1), -q], [part('buildSpringRack', 2), -q - 0.8], [part('buildSpringRack', 3), -q + 0.8], [part('buildSpringRack', 1), Math.PI], [part('buildSpringRack', 2), 0]], 0.8, 1.4);
  round(room.springs, [0.6, 1.3, 2, 2.6].map((a, i) => [part('buildCoil', i % 3), a]), 1.3, 0.9);
  round(room.patterns, [[part('buildPatternRack', 1), -q], [part('buildPatternRack', 2), -q - 0.8], [part('buildPatternRack', 1), -q + 0.8], [part('buildPatternRack', 2), 0], [part('buildPatternRack', 1), Math.PI]], 0.8, 1.4);
  round(room.patterns, [0.9, 2.1, 2.7, 0.3].map((a) => [part('buildDraft'), a]), 1.6, 1);
  round(room.spheres, [0, 1, 2, 3, 4, 5, 1, 0].map((k, i) => [part('buildGlobe', k), -q + (i / 8) * TAU]), 1.7, 1.2);
  for (const id of ['oilery', 'springs', 'patterns', 'spheres']) furnish(h, room[id], 8, { posts: 2, things: 3, turn: 1.4 });
  // The Sphere Store's own model of it all: a sun on a post and three worlds on arms.
  const r = room.spheres;
  const s = RUNS.find((t) => t.B === r);
  const on = Math.atan2(s.dz, s.dx);
  const spot = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6].map((a) => [r.x + Math.cos(on + a) * 3.6, r.z + Math.sin(on + a) * 3.6]).find(([x, z]) => h.claim(x, z, 1, { gap: 1.6 }));
  if (spot) {
    const [x, z] = spot;
    const y = h.sample(x, z) - 0.02;
    h.put(part('buildAxis'), x, y, z);
    h.halo(x, y + 4.8, z, 3, 0xffd070, 0.34, 0.1);
    h.lamp(x, 4.8, z, 0xffd070, 9, 1.1);
    [[2, 3.9, 0, 0.24, 0.3], [3.1, 3.4, 1, 0.13, 0.36], [4.3, 2.9, 3, 0.07, 0.4]].forEach(([R, up, k, speed, size], i) => {
      const g = new THREE.Group();
      g.add(h.model(M.buildArm(R)));
      const ball = h.model(M.buildGlobe(k, false));
      ball.position.set(R, 1.1, 0);
      ball.scale.setScalar(size);
      g.add(ball);
      move(g, x, y + up, z, 0, (t, o) => { o.rotation.y = t * speed * TAU * 0.4 + i * 2; });
    });
  }
}

/** The Sun Engine: nine pylons, the wheel that turns under the floor, and the sun in its cage over all of it. */
function sunEngine(h, r, move) {
  const y = r.h - 0.02;
  h.blocks('pylon').filter((b) => Math.hypot(b.x - r.x, b.z - r.z) < r.r).forEach((b) => {
    let k = 0;
    const a = Math.atan2(b.z - r.z, b.x - r.x);
    for (let i = 1; i < 9; i++) if (Math.abs(Math.sin((a - Math.atan2(ROOMS[i + 2].z - r.z, ROOMS[i + 2].x - r.x)) / 2)) < Math.abs(Math.sin((a - Math.atan2(ROOMS[k + 2].z - r.z, ROOMS[k + 2].x - r.x)) / 2))) k = i;
    h.put(part('buildSunPylon', k, String(k)), b.x, y, b.z);
    h.solid(b.x, b.z, b.r + 0.05);
    h.halo(b.x, y + 6.5, b.z, 3.2, SHINE[k], 0.34, 0.12);
    h.lamp(b.x, 5, b.z, SHINE[k], 11, 1.1);
  });
  move(M.buildGreatRing(), r.x, y - 1.5, r.z, 0, (t, g) => { g.rotation.y = t * 0.03; }, 78);
  // It hangs high enough to fight under, and steps out of the way of whoever is behind it.
  const up = y + 13.5;
  const sun = new THREE.Group();
  sun.add(h.model(M.buildSun()));
  const hang = (g, pts, at) => {
    move(g, r.x, up, r.z, 0, at, 78);
    h.sights.push({ g, line: pts });
  };
  const at = (x, dy, z) => [OX + r.x + x, up + dy, OZ + r.z + z];
  hang(sun, [at(0, 0, 0), at(0, 2, 0), at(0, -2, 0)], (t, g) => { g.rotation.y = t * 0.1; });
  [[5, 0.34, 0.1, 0.22], [7.6, -0.26, 1.2, 0.13], [10.4, 0.2, 2.6, 0.08]].forEach(([R, tilt, lean, speed], k) => {
    const g = new THREE.Group();
    const ring = h.model(M.buildOrbit(R, k));
    const holder = new THREE.Group();
    holder.rotation.set(tilt * Math.cos(lean), 0, tilt * Math.sin(lean));
    holder.add(ring);
    g.add(holder);
    const pts = Array.from({ length: 16 }, (_, i) => { const v = new THREE.Vector3(Math.cos((i / 16) * TAU) * R, 0, Math.sin((i / 16) * TAU) * R).applyEuler(holder.rotation); return at(v.x, v.y, v.z); });
    hang(g, pts, (t) => { ring.rotation.y = t * speed; });
  });
  h.halo(r.x, up, r.z, 7, 0xffd070, 0.4, 0.06);
  h.shed(r.x, r.z, 0xffd890, 20, 0.7);
  h.motes(r.x, y + 1, r.z, { r: 24, rise: 9, n: 60, color: 0xffd880, size: 0.09, speed: 0.1, sway: 0.8 });
  furnish(h, r, 7, { posts: 0, things: 0 });
}

/* ------------------------------------------------------------ the wards ------------------------------------------------------------ */

/** Three rings, one in another, each hung in halves on the walls of the way: they swing to across it, and back flat when their House is down. */
function ward(h, w, y) {
  const k = w.crew - 1;
  const look = k < 9 ? k : SUN;
  const yaw = Math.atan2(w.nx, w.nz);
  const frame = new THREE.Group();
  frame.name = `orrery-ward-${w.crew}`;
  frame.position.set(w.x, y, w.z);
  frame.rotation.y = yaw;
  const HINGE = 3.5;
  const wide = w.half - 2.6 > 3.5 ? 1.1 : 1;
  const leaves = [];
  for (let i = 0; i < 3; i++) for (const side of [-1, 1]) {
    const leaf = h.model(wardLeaf(i, look));
    leaf.position.set(side * HINGE * wide, 3.62, 0);
    leaf.scale.x = wide;
    frame.add(leaf);
    leaves.push({ leaf, side, i });
  }
  const arch = new THREE.Group();
  arch.name = 'orrery-ward-arch';
  arch.position.set(w.x - w.nx * 1.1, y, w.z - w.nz * 1.1);
  arch.rotation.y = yaw;
  for (const side of [-1, 1]) {
    const post = h.model(wardPost(Math.min(k, 9)));
    post.position.set(side * (HINGE * wide + 1), -0.04, 0);
    arch.add(post);
  }
  const hoop = h.model(wardHoop(look));
  hoop.position.y = 5.4;
  hoop.scale.setScalar(((HINGE * wide + 1) / 5.1));
  arch.add(hoop);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), new THREE.MeshBasicMaterial({ color: STAR, fog: false, toneMapped: false }));
  eye.position.set(0, 7.5, 0);
  arch.add(eye);
  h.group.add(frame, arch);
  const [cx, cz] = [w.x - OX, w.z - OZ];
  h.halo(cx, y + 3.4, cz, 3.4, SHINE[look], 0.16, 0.15);
  h.shed(cx, cz, SHINE[look], 7, 0.8);
  return {
    frame,
    eye,
    arch,
    top: 10,
    set(shut, secs) {
      const near = shut > 0.98;
      for (const { leaf, side, i } of leaves) {
        // The outermost opens first and shuts last.
        const open = Math.max(0, Math.min(1, (1 - shut) * 1.7 - i * 0.35));
        const e = open * open * (3 - 2 * open);
        const sway = near ? Math.sin(secs * 0.8 + i * 2) * 0.03 : 0;
        leaf.rotation.y = (side > 0 ? Math.PI : 0) + side * -(e * 1.5 + sway * (i + 1));
      }
      eye.position.y = 7.5 + Math.sin(secs * 1.2) * 0.08;
    },
  };
}

export function buildStarfallOrrery(world, buildCasDen) {
  const last = V.rooms.at(-1);
  return buildWardedDen(world, buildCasDen, {
    def: V, kit: ORRERY, mood: MOOD, moodBoss: MOOD_SUN, moods: MOODS, dress, walls() {}, paint, rise, ward,
    skin: { body: SKIN, uniforms: { uPlan, uInks } },
    seat: { x: last.x, z: last.z, hw: 8, hd: 8 },
    words: {
      opens: 'The wheel turns, and the way is open',
      again: (name) => `${name}: its Keeper stands again, and the wheel has turned back.`,
      held: (name, left) => `The wheel does not move. ${left} of ${name} still stand${left === 1 ? 's' : ''}.`,
    },
    color: STAR, dust: 0xc8b890, light: LAMP,
    /** Only what is near enough to be seen is turned. */
    tick(t, at) {
      for (const m of movers) {
        m.g.visible = !at || Math.hypot(at.x - m.x, at.z - m.z) < m.r;
        if (m.g.visible) m.at(t, m.g);
      }
    },
  });
}
