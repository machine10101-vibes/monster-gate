// The world's small moving things (falling snow and ash, chimney and village smoke, forge sparks, the alchemist's
// bubbles, torch flicker) worked out from World 1's clock and fixed seeds instead of each screen's own dice, so two
// hunters standing together see the same flakes fall in the same places and the same puffs rise from a chimney.

import { worldSeconds } from './worldClock.js';

/** A fixed number 0..1 from up to three whole numbers. */
export function seedHash(a, b = 0, c = 0) {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(((b | 0) + 0x27d4eb2f) | 0, 0xc2b2ae35) ^ Math.imul(((c | 0) + 0x165667b1) | 0, 0x27d4eb2f);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** A run of fixed numbers 0..1 from a seed (mulberry32): the same run on every screen. */
export function seededRng(a, b = 0) {
  let s = Math.floor(seedHash(a, b, 7) * 4294967296) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The seed of a fixed place in the world. */
export function spotSeed(x, z, salt = 0) {
  return Math.round((Number(x) || 0) * 8) * 73856093 ^ Math.round((Number(z) || 0) * 8) * 19349663 ^ salt;
}

/** v moved by whole spans of 2*half so it lies within half of centre: a flake lattice fixed in the world. */
export function wrapNear(v, centre, half) {
  const span = half * 2;
  const lo = centre - half;
  return lo + ((((v - lo) % span) + span) % span);
}

/**
 * The puffs a steady emitter (rate a second) gives off on World 1's clock since it was last asked: puff k leaves at
 * world time k / rate, everywhere. Returns [{ k, age }] (age: seconds since it left). A screen that was away (or a
 * tab that slept) does not make up more than `max` at once.
 */
export function clockPuffs(state, rate, T = worldSeconds(), max = 6) {
  const now = Math.floor(T * rate);
  const last = state.last == null || now - state.last > max ? now - 1 : state.last;
  state.last = now;
  const out = [];
  for (let k = last + 1; k <= now; k++) out.push({ k, age: Math.max(0, T - k / rate) });
  return out;
}

/** fx.burst with its dice from `rng`, already `age` seconds on its way. */
export function seededBurst(fx, rng, x, y, z, color, count = 10, speed = 3, size = 0.1, life = 0.6, gravity = 9, up = 1.5, age = 0) {
  if (!fx?.emit) return;
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const sp = speed * (0.35 + rng() * 0.65);
    const c = Array.isArray(color) ? color[Math.floor(rng() * color.length)] : color;
    const vx = Math.cos(a) * sp;
    const vy = rng() * speed * 0.8 + up;
    const vz = Math.sin(a) * sp;
    const s = size * (0.6 + rng() * 0.8);
    const spin = [rng() * 6, (rng() - 0.5) * 12];
    if (age >= life) continue;
    fx.emit(x + vx * age, y + vy * age - 0.5 * gravity * age * age, z + vz * age, vx, vy - gravity * age, vz, c, s, life - age, gravity, spin);
  }
}

/**
 * A den's drifting bits (motes, drips, embers, pollen) on World 1's clock. Bit k lives a fixed time, then starts
 * again somewhere new; where it starts comes from dice fixed for that bit and that life, and how far through its life
 * it is comes from the clock. So every screen in the den has the same bit in the same place.
 *
 * A den keeps its own respawn(k) (with `bits.r` for its dice) and a move(s, h, live) that moves a bit on by h seconds
 * (age included; `live` is false while a bit is run on to where it already is, so it makes no splashes on the way).
 */
const CLOCK_STEP = 1 / 60;

export class ClockBits {
  constructor(count, seed) {
    this.seed = seed | 0;
    this.life = new Float64Array(count);
    this.off = new Float64Array(count);
    this.cyc = new Float64Array(count).fill(NaN);
    this.spawning = Math.random;
    /** The dice of the bit being started: a den's respawn calls it where it called Math.random. */
    this.r = () => this.spawning();
  }

  /** Fixed dice for what a bit keeps all its lives (its size, its phase). */
  fixed(k, salt = 0) {
    return seededRng(this.seed ^ salt, k);
  }

  tick(k, s, T, respawn, move) {
    if (!this.life[k]) {
      // Its first life only settles how long all its lives last (the den's own spread of lives).
      this.spawning = seededRng(this.seed, (k * 7919 + 1) | 0);
      respawn(k);
      this.life[k] = Math.max(0.2, Number(s.max) || 1);
      this.off[k] = seedHash(this.seed, k, 3) * this.life[k];
    }
    const L = this.life[k];
    const u = T + this.off[k];
    const c = Math.floor(u / L);
    const age = u - c * L;
    // A bit moves in fixed 1/60 s steps counted from the start of its life, whatever a screen's frame rate, so
    // every screen works out exactly the same path (and one that came in late runs it on to the same place).
    const n = Math.floor(age / CLOCK_STEP);
    let live = true;
    if (c !== this.cyc[k]) {
      this.cyc[k] = c;
      this.spawning = seededRng(this.seed ^ Math.imul(k + 1, 0x9e3779b1), c | 0);
      respawn(k);
      s.max = L;
      s.gone = false;
      s.steps = 0;
      live = false;
    }
    for (let i = s.steps || 0; i < n; i++) {
      s.age = i * CLOCK_STEP;
      move(s, CLOCK_STEP, live);
    }
    s.steps = n;
    s.age = age;
  }
}

/** fx.emit of one puff with its dice from `rng`, already `age` seconds on its way. */
export function seededEmit(fx, x, y, z, vx, vy, vz, c, size, life, g, age = 0, spin = null) {
  if (!fx?.emit || age >= life) return;
  fx.emit(x + vx * age, y + vy * age - 0.5 * g * age * age, z + vz * age, vx, vy - g * age, vz, c, size, life - age, g, spin);
}
