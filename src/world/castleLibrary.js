import { shell } from './formKit.js';
import {
  BONE, GILT, LINEN, OAK, SILVER, SKIN, SPINES, TAU, UP, Z,
  fine, framed, go, h1, hash3, lerp3, oblong, pick, pieces, row, shade, steps, string, taper, tome, trio,
} from './castleKit.js';

/** The library of Castle Sangrave: its stacks and its shelves up the walls, and what has spun its silk among them. */

const [WOOD, IRON, CLOTH] = [SKIN.WOOD, SKIN.IRON, SKIN.CLOTH];
const X = [1, 0, 0];
const SHELF = 0.52;

/* ------------------------------------------------------------ books ------------------------------------------------------------ */

/**
 * One face of a book case in the plane z 0, `len` along x from 0 and looking to +z: a dark back, shelves from y0 to `tall`,
 * uprights at `posts`, books on every shelf standing `deep` behind the front of it.
 */
function rack(K, len, y0, tall, posts, seed, { deep = 0.12, wide = 0.15, chained = false, bands = 0.4 } = {}) {
  K.next();
  K.of(WOOD).face([[0, y0, -deep - 0.14], [len, y0, -deep - 0.14], [len, tall, -deep - 0.14], [0, tall, -deep - 0.14]], Z, OAK[0]);
  K.of();
  const rows = Math.max(1, Math.round((tall - y0) / SHELF));
  const h = (tall - y0) / rows;
  for (let r = 0; r < rows; r++) {
    const y = y0 + r * h;
    K.box(0, y, -deep - 0.14, len, y + 0.07, -0.01, OAK[3 + (r & 1)], { stuff: WOOD, skip: r ? 'abd' : 'nabd' });
    for (let k = 0; k < posts.length - 1; k++) {
      const [a, b] = [posts[k] + 0.06, posts[k + 1] - 0.06];
      row(K, [a, y + 0.07, -deep], X, Z, b - a, h - 0.07, seed * 13 + r * 7 + k, { wide, deep: 0.13, bands, tones: SPINES });
    }
    if (!chained) continue;
    // A rod across the shelf, and the chains that run from it to the books.
    K.rod([0.02, y + 0.33, -0.03], [len - 0.02, y + 0.33, -0.03], 0.016, SILVER[2], { sides: 4, stuff: IRON, ends: '' });
    for (let k = 0; k < len * 0.33; k++) { const x = 0.2 + h1(k + r * 9, seed, 30) * (len - 0.4); fine(K, [x, y + 0.33, -0.01], [x + (h1(k + r * 9, seed, 31) - 0.5) * 0.12, y + 0.12, 0], 0.075, SILVER[3], { stuff: IRON }); }
  }
  posts.forEach((x, k) => {
    const [a, b] = k === 0 ? [0, 0.08] : k === posts.length - 1 ? [len - 0.08, len] : [x - 0.06, x + 0.06];
    K.box(a, y0, -deep - 0.12, b, tall, 0, OAK[4], { stuff: WOOD, grain: 'y', skip: 'nfa' });
  });
}
/** Books put down in heaps on (x, y, z) and never put back: `n` of them. Returns how high they come. */
function heap(K, x, y, z, n, seed) {
  for (let i = 0; i < n; i++) {
    const c = pick(SPINES, i, seed, 8);
    const [w, d] = h1(i, seed, 12) > 0.5 ? [0.34, 0.46] : [0.3, 0.4];
    y = tome(K, [x + (h1(i, seed, 13) - 0.5) * 0.07, y, z + (h1(i, seed, 14) - 0.5) * 0.07], h1(i, seed, 15) * 1.2 - 0.6 + (seed % 2) * 1.57, w, d, 0.1 + h1(i, seed, 16) * 0.05, c, { gilt: i === n - 1 });
  }
  return y;
}

/** Silk thrown over a case `w` by `l` and `tall`: a torn veil along the top of it and strands down its sides, each to its own length. */
function shroud(K, w, l, tall, seed) {
  const [hw, hl] = [w / 2 + 0.13, l / 2 + 0.13];
  const top = tall + 0.17;
  const veil = (x, z) => hash3(Math.round(x * 3), Math.round(z * 3), seed, 1961);
  // Over the books on its top, as they lie, with holes worn in it.
  const [nx, nz] = [6, 16];
  const lift = (i, j) => (i % nx && j % nz ? 0.06 + veil(i, j) * 0.34 : 0.012);
  shell(K, nx, nz, (i, j) => [-hw + (i / nx) * hw * 2, top + lift(i, j), -hl + (j / nz) * hl * 2], (i, j) => (hash3(i, j, seed, 1960) > 0.7 ? null : LINEN[3 + ((i + j) % 2)]), { stuff: CLOTH, smooth: 0.8 });
  // Round the cornice and down.
  const round = 2 * (l + w + 0.52);
  const at = (u) => { u = ((u % round) + round) % round; const [a, b] = [hl * 2, hw * 2]; return u < a ? [[hw, 0, -hl + u], X] : u < a + b ? [[hw - (u - a), 0, hl], Z] : u < a * 2 + b ? [[-hw, 0, hl - (u - a - b)], [-1, 0, 0]] : [[-hw + (u - a * 2 - b), 0, -hl], [0, 0, -1]]; };
  const n = Math.round(round / 0.15);
  K.of(CLOTH, UP);
  for (let k = 0; k < n; k++) {
    const u = ((k + h1(k, seed, 40) * 0.6) / n) * round;
    const [p, out] = at(u);
    const s = [-out[2], 0, out[0]];
    const swag = 0.5 + Math.sin(u * 1.7 + seed) * 0.5;
    const drop = 0.3 + swag * 1.5 + h1(k, seed, 41) * 0.9;
    const wide = 0.05 + h1(k, seed, 42) * 0.09;
    const sway = (h1(k, seed, 43) - 0.5) * 0.3;
    const c = LINEN[3 + Math.floor(h1(k, seed, 44) * 3)];
    const P = (t, e, d) => go(go([p[0], top - t * drop, p[2]], s, e + sway * t * t), out, d);
    K.next();
    K.face([P(-0.02, -wide * 1.5, 0), P(-0.02, wide * 1.5, 0), P(0.3, wide, 0.03), P(0.3, -wide, 0.03)], out, c);
    K.face([P(0.3, -wide, 0.03), P(0.3, wide, 0.03), P(0.72, wide * 0.42, 0.01), P(0.72, -wide * 0.42, 0.01)], out, shade(c, 0.95));
    K.face([P(0.72, -wide * 0.42, 0.01), P(0.72, wide * 0.42, 0.01), P(1, 0, 0.02)], out, shade(c, 0.88));
  }
  K.of();
  // Swags of it from corner to corner, thread by thread.
  for (let k = 0; k < 14; k++) {
    const u = h1(k, seed, 50) * round;
    const [[a], [b, out]] = [at(u), at(u + 0.9 + h1(k, seed, 51) * 0.9)];
    const deep = 0.5 + h1(k, seed, 52) * 1.1;
    K.line(steps(6, (t) => go(go(lerp3(a, b, t), UP, top - 0.03 - Math.sin(t * Math.PI) * deep), out, 0.05)), 0.014, LINEN[5], { sides: 3, stuff: SKIN.ROPE, ends: false });
  }
}

/**
 * A stack of books `w` by `l` metres, read from both long sides: black oak, a cornice, more books lying on the top of it
 * and `silk` over one shoulder of it. Runs along z. `chained` ones have a bar across every shelf.
 */
export function buildStack(seed = 1, w = 2, l = 5, tall = 3.2, { silk = false, chained = false } = {}) {
  const [K, G] = trio(seed + 1200);
  const [hw, hl] = [w / 2, l / 2];
  string(K, w - 0.02, l - 0.02, 0, 0.24, 0.02, OAK[2], { slope: 0.25, under: false, stuff: WOOD });
  const bays = Math.max(1, Math.round(l / 1.25));
  const posts = Array.from({ length: bays + 1 }, (_, k) => (k / bays) * (l - 0.24));
  for (const s of [-1, 1]) K.in([s * hw, 0, s * (hl - 0.12)], s * (Math.PI / 2), () => rack(K, l - 0.24, 0.24, tall, posts, seed + (s > 0 ? 0 : 50), { chained }));
  // Its ends are panelled, a card in a brass holder on each to say what is there.
  for (const s of [-1, 1]) K.in([0, 0, s * hl], s > 0 ? 0 : Math.PI, () => {
    K.box(-hw, 0.24, -0.12, hw, tall, -0.03, OAK[2], { stuff: WOOD, grain: 'y', skip: 'nfa' });
    const m = (0.24 + tall) / 2;
    for (const [y0, y1] of [[0.3, m - 0.03], [m + 0.03, tall - 0.05]]) framed(K, oblong(hw - 0.02, (y1 - y0) / 2, (y0 + y1) / 2), [[0, -0.03], [0, 0, OAK[4]], [0.13, 0, OAK[4]], [0.17, -0.028, OAK[1]]], { stuff: WOOD });
    K.box(-0.17, m + 0.36, -0.03, 0.17, m + 0.58, -0.012, GILT[3], { stuff: SKIN.BRASS, skip: 'a' });
    K.next();
    K.of(SKIN.STRAW).face([[-0.13, m + 0.39, -0.009], [0.13, m + 0.39, -0.009], [0.13, m + 0.55, -0.009], [-0.13, m + 0.55, -0.009]], Z, LINEN[3]);
    K.of();
  });
  string(K, w, l, tall, 0.16, 0.1, OAK[4], { slope: 0.35, stuff: WOOD });
  // What nobody ever put back.
  for (let k = 0; k < Math.round(l * 1.6); k++) {
    const [x, z] = [(h1(k, seed, 5) - 0.5) * (w - 0.6), (h1(k, seed, 6) - 0.5) * (l - 0.7)];
    const y = heap(K, x, tall + 0.16, z, 1 + Math.floor(h1(k, seed, 7) * (silk ? 3 : 2.4)), seed * 5 + k);
    if (k === 1) taper(K, G, [x, y, z], 0.26, 0.055, { sides: 6 });
  }
  if (silk) shroud(K, w, l, tall, seed);
  return pieces(K, G);
}

/** Three metres of shelves against a wall, a metre deep and higher than a ladder. Back to -z. */
export function buildWallBooks(seed = 1, chained = false) {
  const [K, G] = trio(seed + 1240);
  const tall = 5;
  // Cupboards below: two doors with sunk panels and a ring each.
  K.box(-1.5, 0, 0, 1.5, 0.8, 0.96, OAK[3], { stuff: WOOD, skip: 'nfa' });
  for (const s of [-1, 1]) K.in([s * 0.75, 0, 0.96], 0, () => {
    framed(K, oblong(0.66, 0.33, 0.4), [[0, 0], [0, 0.035, OAK[4]], [0.11, 0.035, OAK[4]], [0.15, 0.004, OAK[1]]], { stuff: WOOD });
    K.turn([-s * 0.5, 0.42, 0.04], Z, [[0.02, 0], [0.04, 0, SILVER[3]], [0.04, 0.015, SILVER[4]], [0.02, 0.015, SILVER[3]]], { sides: 7, stuff: SKIN.BRASS, smooth: false });
  });
  K.box(-1.5, 0.8, 0, 1.5, 0.92, 1.06, OAK[5], { stuff: WOOD, skip: 'na' });
  K.in([-1.5, 0, 0.8], 0, () => rack(K, 3, 0.92, tall, [0, 1.5, 3], seed + 40, { chained, wide: chained ? 0.2 : 0.185, bands: 0.22, deep: 0.16 }));
  for (const s of [-1, 1]) K.box(s * 1.5, 0.92, 0, s * 1.46, tall, 0.8, OAK[2], { stuff: WOOD, grain: 'y', skip: s > 0 ? 'nfacd' : 'nfabc' });
  // The cornice, more books on it.
  string(K, 3, 0.86, tall, 0.2, 0.09, OAK[4], { z: 0.43, slope: 0.35, stuff: WOOD });
  for (let k = 0; k < 4; k++) heap(K, -1.1 + k * 0.7 + h1(k, seed, 60) * 0.3, tall + 0.2, 0.5, h1(k, seed, 62) > 0.6 ? 2 : 1, seed * 9 + k);
  return pieces(K, G);
}

/* ------------------------------------------------------------ silk ------------------------------------------------------------ */

/** Something wound up in silk and hung head down from a cornice: a chair, a globe, a librarian. Hangs from y 0. */
export function buildCocoon(seed = 1) {
  const [K, G] = trio(seed + 1260);
  const way = seed % 2 ? 1 : -1;
  // It hangs by a rope of many threads, spread out where they take hold.
  K.line([[0, -2.1, 0], [0.02, -1.4, 0.01], [-0.02, -0.7, -0.01], [0, 0, 0]], (t) => 0.075 - Math.sin(t * Math.PI) * 0.03, LINEN[3], { sides: 6, stuff: SKIN.ROPE });
  for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; const o = 0.34 + h1(k, seed, 3) * 0.1; K.line([[0, -0.9 - h1(k, seed, 1) * 0.8, 0], [Math.cos(a) * 0.1, -2.05, Math.sin(a) * 0.1], [Math.cos(a + way * 0.5) * o, -2.75, Math.sin(a + way * 0.5) * o]], 0.014, LINEN[5], { sides: 3, stuff: SKIN.ROPE, ends: false }); }
  // Wound round and round: each turn laps the one below it. Shoulders, a waist and knees can be made out.
  const [N, M] = [13, 24];
  const lump = [0.07, 0.19, 0.31, 0.39, 0.42, 0.42, 0.43, 0.47, 0.51, 0.52, 0.48, 0.38, 0.32, 0.33, 0.3, 0.19, 0.05];
  const r = (t) => { const q = t * (lump.length - 1); const i = Math.min(lump.length - 2, Math.floor(q)); return lump[i] + (lump[i + 1] - lump[i]) * (q - i); };
  const skin = (a, t, out = 0) => { const o = (r(t) * (seed % 2 ? 1 : 0.94) + out); return [Math.cos(a) * o * 1.05, -1.95 - t * 2.42, Math.sin(a) * o * 0.92]; };
  // One turn climbs by two rows, so that the end of each meets the start of the next.
  shell(K, N, M + 2, (i, j) => {
    const t = Math.max(0, Math.min(1, (j - (way > 0 ? 2 : 0) + (way * 2 * i) / N) / M));
    return skin((i / N) * TAU, t, (j % 2 ? 0.02 : -0.012) + (h1(i % N, j - (i === N ? -2 * way : 0), seed) - 0.5) * 0.02);
  }, (i, j) => (j % 2 ? LINEN[4] : j % 4 ? LINEN[3] : LINEN[2]), { stuff: CLOTH, side: -1, smooth: 0.6 });
  // And a few turns across those.
  for (let k = 0; k < 3; k++) { const a = h1(k, seed, 8) * TAU; const t0 = 0.24 + k * 0.17; K.line(steps(12, (t) => skin(a - way * t * TAU, t0 + t * 0.2 - Math.sin(t * Math.PI) * 0.06, 0.022)), 0.018, LINEN[5], { sides: 3, stuff: SKIN.ROPE, ends: false }); }
  // What sticks out of it.
  if (seed % 2) {
    // A hand, with a ring on it that is still gold.
    const w = [0.2, -3.12, 0.44];
    K.line([[0.12, -2.95, 0.34], w, [0.23, -3.22, 0.5]], (t) => 0.042 - t * 0.008, BONE[3], { sides: 5, stuff: SKIN.BONE });
    for (let k = 0; k < 4; k++) K.line([[0.2 + k * 0.022, -3.2, 0.5 - k * 0.012], [0.19 + k * 0.034, -3.32, 0.55 - k * 0.012], [0.18 + k * 0.042, -3.42 + Math.abs(k - 1.4) * 0.025, 0.53 - k * 0.014]], (t) => 0.015 - t * 0.006, BONE[4], { sides: 3, stuff: SKIN.BONE });
    K.turn([0.217, -3.285, 0.533], [0, 1, -0.4], [[0.014, -0.012], [0.024, -0.012, GILT[4]], [0.024, 0.012, GILT[4]], [0.014, 0.012, GILT[4]]], { sides: 6, stuff: SKIN.BRASS, smooth: false });
  } else for (const [a, y, l] of [[1.1, -2.9, 0.34], [1.75, -3.05, 0.4]]) {
    // Two legs of a gilded chair.
    const f = [Math.cos(a), 0.25, Math.sin(a)];
    K.turn(go([0, y, 0], f, 0.36), f, [[0.045, 0], [0.03, 0.08, GILT[3]], [0.05, 0.14, GILT[4]], [0.028, l * 0.8, GILT[3]], [0.046, l, GILT[4]], [0, l + 0.03, GILT[3]]], { sides: 6, stuff: SKIN.BRASS });
  }
  // Ends of thread that were never made fast.
  for (let k = 0; k < 9; k++) {
    const a = h1(k, seed, 5) * TAU;
    const y = -2.5 - h1(k, seed, 6) * 1.6;
    const o = r((-1.95 - y) / 2.42) * 0.97;
    const l = 0.2 + h1(k, seed, 7) * 0.35;
    K.line([[Math.cos(a) * o, y, Math.sin(a) * o], [Math.cos(a) * (o + 0.05), y - l * 0.5, Math.sin(a) * (o + 0.05)], [Math.cos(a + 0.1) * (o + 0.03), Math.max(-4.4, y - l), Math.sin(a + 0.1) * (o + 0.03)]], (t) => 0.014 - t * 0.009, LINEN[5], { sides: 3, stuff: SKIN.ROPE, ends: false });
  }
  return pieces(K, G);
}

/** A web a grown man could not break, `r` metres to its ends, slung flat between the stacks. Lies about y 0. */
export function buildWeb(seed = 1, r = 4) {
  const [K, G] = trio(seed + 1280);
  const n = 13;
  const sag = (o) => -0.8 * (1 - (o / r) ** 2);
  const way = (k) => ((k + (h1(((k % n) + n) % n, seed, 1) - 0.5) * 0.5 + seed * 0.3) / n) * TAU;
  const on = (k, o, y = 0) => { const a = way(k); return [Math.cos(a) * o, sag(o) + y, Math.sin(a) * o]; };
  const silk = (k) => (h1(k, seed, 2) > 0.8 ? LINEN[5] : LINEN[4]);
  const thread = (P, w, c) => K.line(P, w, c, { sides: 3, stuff: SKIN.ROPE, ends: false });
  // The spokes, doubled near their ends, where each splits in two to take hold.
  for (let k = 0; k < n; k++) {
    thread(steps(7, (t) => on(k, 0.1 + t * (r * 0.86 - 0.1))), 0.042, silk(k));
    for (const s of [-1, 1]) thread([on(k, r * 0.84), on(k + s * 0.06, r * 0.93), on(k + s * 0.14, r)], 0.032, silk(k + 20));
  }
  // The rounds, hung from spoke to spoke; some have been broken through and trail.
  const rings = Math.round(r * 2.7);
  for (let q = 0; q < rings; q++) {
    const o = 0.36 + (q / (rings - 1)) * (r * 0.84 - 0.36);
    for (let k = 0; k < n; k++) {
      const [a, b] = [on(k, o + (h1(q, k, seed) - 0.5) * 0.09), on(k + 1, o + (h1(q, (k + 1) % n, seed) - 0.5) * 0.09)];
      const broke = h1(q * 20 + k, seed, 3) > 0.9 && q > 2;
      const w = 0.022 + (q % 3 ? 0 : 0.01);
      if (broke) { thread([a, go(lerp3(a, b, 0.14), UP, -0.12), go(lerp3(a, b, 0.17), UP, -0.3)], (t) => w * (1.2 - t), LINEN[3]); continue; }
      const mid = lerp3(a, b, 0.5);
      thread([a, [mid[0] * (1 - 0.13 * (o / r) - 0.03), mid[1] - 0.05 - (o / r) * 0.06, mid[2] * (1 - 0.13 * (o / r) - 0.03)], b], w, silk(q * 20 + k + 40));
    }
  }
  // Its middle is spun close; a book, a page or two and something small wrapped up have come to rest in it.
  shell(K, 11, 3, (i, j) => { const a = (i / 11) * TAU; const o = [0.34, 0.24, 0.12, 0.01][j] * (1 + (i % 2) * 0.1 * (3 - j) * 0.5); return [Math.cos(a) * o, sag(o) + 0.02 + (j === 3 ? 0.05 : 0), Math.sin(a) * o]; }, (i, j) => LINEN[4 + ((i + j) & 1)], { stuff: CLOTH, wrap: true, smooth: 0.4 });
  const drop = (k, o) => { const a = way(k + 0.5); return [Math.cos(a) * o, sag(o) + 0.01, Math.sin(a) * o]; };
  const b = drop(seed % n, r * 0.52);
  tome(K, b, seed * 1.3, 0.3, 0.42, 0.09, pick(SPINES, seed, 3));
  K.of(SKIN.STRAW);
  for (let k = 0; k < 4; k++) {
    const p = drop((seed * 5 + k * 3) % n, r * (0.3 + h1(k, seed, 6) * 0.45));
    const a = h1(k, seed, 7) * TAU;
    const [u, v] = [[Math.cos(a) * 0.13, 0.03, Math.sin(a) * 0.13], [-Math.sin(a) * 0.18, 0.04 * (k - 1.5), Math.cos(a) * 0.18]];
    K.next();
    K.face([go(go(p, u, -1), v, -1), go(go(p, u, 1), v, -1), go(p, u, 1), go(p, u, -1)], UP, LINEN[4]);
    K.face([go(p, u, -1), go(p, u, 1), go(go(go(p, u, 1), v, 1), UP, 0.05), go(go(go(p, u, -1), v, 1), UP, 0.05)], UP, LINEN[3]);
  }
  K.of();
  const c = drop((seed * 3 + 6) % n, r * 0.6);
  K.in(go(c, UP, -0.07), { yaw: seed, pitch: 1.45 }, () => { K.turn([0, -0.24, 0], 'y', [[0.02, 0], [0.09, 0.07, LINEN[3]], [0.13, 0.2, LINEN[4]], [0.115, 0.32, LINEN[2]], [0.06, 0.44, LINEN[4]], [0, 0.5, LINEN[3]]], { sides: 7, stuff: CLOTH }); });
  return pieces(K, G);
}
