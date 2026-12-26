import { vnoise } from '../data/denPlans.js';
import { PIRATE_COVE as V, coveRampY } from '../data/pirateCove.js';
import { SKIN, TAU, cross, deathHead, go, hash3, lerp3, mix, pieces, sawn, shade, shank, stroke, sub, trio, unit } from './castleKit.js';
import { crust, moss, shipLamp, weed } from './drownedKit.js';
import { FONT } from './houseKit.js';
import { flag, furled, helm, mast, rope, spar } from './quayKit.js';

/**
 * The Sovereign Tide as she lies in Blacktide Cove: the stern half of a black galleon with her castle and her lit gallery, the
 * mizzen that still stands, the planks and broken timber that lead up to her deck, her bow and the top of her mainmast where
 * they came down, and the Pirate King's gold. The ship is drawn in the cove's own cells, y as it is there.
 */

/** Where the ship's own corner stands: local cells, and the height of her keel. */
export const SHIP = { x0: 34, z0: 8, y0: 1.25 };
const CX = (V.deck.x0 + V.deck.x1) / 2;
export const DECK_Y = V.deck.y;
/** The sterncastle's deck, over the Pirate King's cabin. */
export const CASTLE_Y = DECK_Y + 3.25;
export const Z_STERN = V.castle.z0;
export const Z_CASTLE = V.castle.z1;
const Z_BREAK = V.deck.z1;
/** The three lanterns along each rail of the main deck. */
export const RAIL_LAMPS = [28, 36, 44];
const GUNPORTS = [25.5, 29.5, 33.5, 37.5, 41.5];
const CASTLE_PORTS = [12.5, 15.5, 18.5];
/** The top of the main deck's bulwark, and of the castle's. */
const WAIST = DECK_Y + 1.1;
const RAIL = CASTLE_Y + 0.85;

const HULL = [0x2f2529, 0x382a2c, 0x41312f, 0x2a2126];
const WALE = 0x1d181b;
const GOLD = 0xd8a830;
const GILT = [0xd8a830, 0xa87a20, 0xf0c858];
const RED = [0x9a1e28, 0x861a24, 0x741620];
const DECK = [0x8a6a44, 0x96744c, 0x7e603c, 0x8f7050];
const CABIN = [0x5a3a26, 0x64422c, 0x503222];
const TIMBER = [0x4a3626, 0x3a2a1e, 0x5a4430, 0x64503a];
const PITCH = 0x34261b;
const FRESH = [0xb89868, 0xc8aa7a, 0xa5865a];
const SLIME = [0x2e4a34, 0x3a5a3a, 0x26402e];
const IRON = 0x2f3238;
const ROPE = 0x7a6846;
const SAIL = { sail: 0x2b2b33, sailLo: 0x1b1b21 };
const BONE = 0xd8d2c0;
const LAMPLIGHT = [0xff9a30, 0xffb040, 0xffd890];
const UP = [0, 1, 0];
const { WOOD, ROUGH, END, BRASS, CLOTH, DARK } = SKIN;
const METAL = SKIN.IRON;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const soft = (t) => t * t * (3 - 2 * t);
const any = (list, ...k) => list[Math.floor(hash3(k[0] ?? 0, k[1] ?? 0, k[2] ?? 0, 611) * list.length)];
const worn = (color, k, s) => shade(color, 0.9 + hash3(k, s, 3, 612) * 0.22);

/** A split end of timber: two or three points of fresh wood standing on the end of a board, `a` to `b` its width and `back` its thickness. */
function shards(K, a, b, back, dir, len, k, color = any(FRESH, k, 7)) {
  const n = hash3(k, 1, 1, 613) > 0.5 ? 3 : 2;
  K.of(ROUGH, dir);
  for (let i = 0; i < n; i++) {
    const [p, q] = [lerp3(a, b, i / n), lerp3(a, b, (i + 1) / n)];
    const tip = go(go(lerp3(p, q, 0.2 + hash3(k, i, 2, 613) * 0.6), dir, len * (0.35 + hash3(k, i, 3, 613) * 0.75)), back, 0.5);
    const [r, s] = [go(p, back, 1), go(q, back, 1)];
    const m = lerp3(lerp3(p, s, 0.5), tip, 0.3);
    K.next();
    for (const [u, v] of [[p, q], [q, s], [s, r], [r, p]]) K.face([u, v, tip], sub(lerp3(u, v, 0.5), m), shade(color, 0.9 + hash3(k, i, 4, 613) * 0.2), { tones: [0.7, 0.7, 1.12] });
  }
  K.of();
}

/* --------------------------------- her sides --------------------------------- */

/** Half her beam at local z and height y: full at the wale, narrower at the keel and the transom, falling in a little above the deck. */
function hullHalf(z, y) {
  const t = clamp((Z_CASTLE - z) / (Z_CASTLE - Z_STERN), 0, 1);
  return (10 - 1.2 * t * t) * (y < 4 ? 1 - 0.14 * ((4 - y) / 2.75) ** 2 : y > WAIST ? 1 - 0.025 * (y - WAIST) : 1);
}
/** How her lines lift toward the stern, for what runs along her below the castle's ports. */
const sheer = (z, y) => (y > 2 && y < 6.6 ? 0.32 * clamp((Z_CASTLE - z) / 12, 0, 1) ** 2 * clamp((y - 2) * 1.2, 0, 1) : 0);
/** The top of her side: the castle's rail, sweeping down to the waist. */
const sideTop = (z) => RAIL - (RAIL - WAIST) * soft(clamp((z - Z_CASTLE) / 3, 0, 1));

/** Her strakes from the keel up: [y, how far it stands out, what it is]; each runs down to the one before. */
const STRAKES = [[1.25], [1.72, 0, 'low'], [2.2, 0, 'low'], [2.75, 0, 'low'], [3.0, 0.09, 'wale'], [3.25, 0], [3.625, 0, 'guns'], [4.0, 0, 'guns'], [4.25, 0.09, 'wale'], [4.62, 0], [5.0, 0], [5.2, 0.1, 'gold'], [5.65, 0, 'red'], [WAIST, 0, 'red'], [6.42, 0], [6.75, 0], [7.12, 0, 'panes'], [7.5, 0, 'panes'], [7.85, 0], [8.2, 0], [8.42, 0.08, 'gold'], [8.76, 0], [RAIL, 0]];

/** One side of her, `s` the way it faces along x: strakes laid with their ends broken, the ports left open, splinters where her back broke. */
function side(K, G, s) {
  const at = (z, y, out = 0) => [s * (hullHalf(z, y) + out), y + sheer(z, y), z];
  const key = s > 0 ? 40 : 0;
  STRAKES.slice(1).forEach(([y1, out = 0, kind], r) => {
    const y0 = STRAKES[r][0];
    const end = y0 >= WAIST - 0.01 ? Z_CASTLE + 3 : Z_BREAK + 0.2 + hash3(r, key, 1, 614) * 0.9;
    const holes = kind === 'guns' ? GUNPORTS.map((c) => [c - 0.42, c + 0.42]) : kind === 'panes' ? CASTLE_PORTS.map((c) => [c - 0.55, c + 0.55]) : [];
    // Where one plank ends and the next begins.
    const cuts = [Z_STERN];
    for (let k = 0; cuts.at(-1) < end; k++) cuts.push(Math.min(end, cuts.at(-1) + (kind === 'gold' ? 6 : 2.6 + hash3(r, k, key, 615) * 2.8)));
    if (end - cuts.at(-2) < 1) cuts.splice(-2, 1);
    for (let k = 1; k < cuts.length; k++) {
      let runs = [[cuts[k - 1], cuts[k]]];
      for (const [a, b] of holes) runs = runs.flatMap(([p, q]) => (b <= p || a >= q ? [[p, q]] : [[p, a], [b, q]].filter(([u, v]) => v - u > 0.05)));
      const color = kind === 'wale' ? shade(WALE, 0.95 + hash3(k, r, key, 616) * 0.2) : kind === 'gold' ? GILT[0] : kind === 'red' ? RED[(k + r + key) % 3] : kind === 'low' ? mix(any(HULL, r, k, key), any(SLIME, r, k, key), hash3(r, k, key + 1, 616) * (0.75 - r * 0.12)) : worn(any(HULL, r, k, key), k, r);
      K.next();
      K.of(kind === 'gold' ? BRASS : WOOD, [0, 0, 1]);
      for (const [a, b] of runs) {
        const n = a < Z_CASTLE + 3 ? Math.max(1, Math.ceil((b - a) / (y0 > WAIST - 0.1 && b > Z_CASTLE ? 0.5 : 2.6))) : 1;
        for (let i = 0; i < n; i++) {
          const [za, zb] = [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n];
          const top = (z) => Math.min(y1, sideTop(z));
          if (top(za) <= y0 + 0.01 && top(zb) <= y0 + 0.01) continue;
          const P = [at(za, y0, out), at(zb, y0, out), at(zb, Math.max(y0, top(zb)), out), at(za, Math.max(y0, top(za)), out)];
          K.face(top(zb) <= y0 + 0.01 ? [P[0], P[1], P[3]] : P, [s, -0.1, 0], color, top(zb) <= y0 + 0.01 ? {} : { rims: [kind === 'gold' ? 1 : -1, i === n - 1 && b < end ? -1 : 0, kind === 'gold' ? 1 : -1, i === 0 && a > Z_STERN ? -1 : 0] });
          // A wale or a moulding has a top and an underside.
          if (out) {
            K.face([P[3], P[2], at(zb, y1), at(za, y1)], UP, shade(color, 1.12));
            K.face([P[0], P[1], at(zb, y0), at(za, y0)], [0, -1, 0], shade(color, 0.7));
          }
        }
      }
    }
    // Broken off short, the inside of the plank showing.
    if (y0 < WAIST - 0.01) {
      const z = cuts.at(-1);
      shards(K, at(z, y0 + 0.02, out), at(z, y1 - 0.02, out), [-s * (0.09 + out), 0, 0], [0, 0, 1], 0.5 + hash3(r, key, 5, 614) * 0.5, r + key);
    }
  });
  // The bulwark's inner face, its stanchions, and the rail over it.
  const inner = (z, y) => [s * (hullHalf(z, y) - 0.26), y, z];
  K.of(WOOD, [0, 0, 1]);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) {
    const [za, zb] = [Z_CASTLE + k * 4 + (k && r % 2 ? 1.4 : 0), Math.min(Z_BREAK + 0.3 + hash3(r, key, 6, 614) * 0.5, Z_CASTLE + (k + 1) * 4 + (r % 2 ? 1.4 : 0))];
    if (zb - za < 0.3) continue;
    K.next();
    const [ya, yb] = [DECK_Y + (r * 1.1) / 3, DECK_Y + ((r + 1) * 1.1) / 3];
    K.face([inner(za, ya), inner(zb, ya), inner(zb, yb), inner(za, yb)], [-s, 0, 0], shade(RED[(k + r) % 3], 0.8), { rims: [-1, -1, -1, -1] });
  }
  for (let k = 0; k < 13; k++) {
    const z = Z_CASTLE + 0.9 + k * 1.92;
    const x = s * (hullHalf(z, DECK_Y) - 0.33);
    K.bar([x, DECK_Y, z], [x, Math.min(WAIST, sideTop(z)), z], 0.16, 0.17, worn(TIMBER[k % 2], k, key), { up: [0, 0, 1], stuff: WOOD, skip: 'nf' });
  }
  // The castle's side seen from its own deck, and the sweep's.
  K.of(WOOD, [0, 0, 1]);
  const span = [0.4, 3.3, 6.2, 9.1, 12, 12.75, 13.5, 14.25, 15].map((v) => Z_STERN + v);
  for (let k = 0; k < 8; k++) {
    const [za, zb] = [span[k], span[k + 1]];
    const low = k < 4 ? CASTLE_Y : WAIST;
    K.next();
    K.face([inner(za, low), inner(zb, low), inner(zb, Math.max(low, sideTop(zb))), inner(za, sideTop(za))], [-s, 0, 0], worn(CABIN[k % 3], k, key), { rims: [-1, -1, 0, -1] });
  }
  const cap = (za, zb, color, stuff) => {
    const p = (z) => [s * (hullHalf(z, sideTop(z)) - 0.12), sideTop(z) + 0.06, z];
    K.bar(p(za), p(zb), 0.44, 0.13, color, { up: UP, stuff });
  };
  for (let k = 0; k < 4; k++) cap(Z_STERN + k * 3, Z_STERN + (k + 1) * 3, GOLD, BRASS);
  for (let k = 0; k < 7; k++) cap(Z_CASTLE + (k * 3) / 7, Z_CASTLE + ((k + 1) * 3) / 7, GOLD, BRASS);
  const last = Z_BREAK + 0.3 + hash3(key, 1, 1, 617) * 0.5;
  for (let k = 0; k < 5; k++) cap(Z_CASTLE + 3 + (k * (last - Z_CASTLE - 3)) / 5, Z_CASTLE + 3 + ((k + 1) * (last - Z_CASTLE - 3)) / 5, worn(TIMBER[1], k, key), WOOD);
  {
    const x = s * (hullHalf(last, WAIST) - 0.12);
    shards(K, [x - 0.2, WAIST + 0.12, last], [x + 0.2, WAIST + 0.12, last], [0, -0.11, 0], [0, 0, 1], 0.7, 90 + key);
  }
  // A scroll where the sweep comes down to the waist.
  K.line(Array.from({ length: 12 }, (_, k) => { const [a, r] = [(k / 11) * 7.2 - 1.6, 0.26 * (1 - k / 15)]; return [s * (hullHalf(25, WAIST) - 0.12), WAIST + 0.32 + Math.sin(a) * r, Z_CASTLE + 3.05 + Math.cos(a) * r]; }), 0.065, GILT[2], { sides: 5, stuff: BRASS });
  gunports(K, s);
  castlePorts(K, G, s);
  chains(K, s);
  // Lanterns on iron posts along the rail.
  for (const z of RAIL_LAMPS) {
    const x = s * (hullHalf(z, WAIST) - 0.12);
    K.turn([x, WAIST + 0.12, z], 'y', [[0.15, 0], [0.13, 0.05, IRON], [0.05, 0.1, IRON], [0.045, 0.66, IRON], [0.12, 0.72, IRON]], { sides: 7, stuff: METAL });
    lantern(K, G, [x, WAIST + 0.84, z], 0.78);
  }
  // Weed and shells along the water.
  for (let k = 0; k < 11; k++) {
    const z = 12 + k * 3.1 + hash3(k, key, 2, 618) * 1.6;
    weed(K, at(z, 2.7, 0.1), { n: 5, len: 0.75, w: 0.11, wide: 0.9, side: [0, 0, 1], out: [s, 0, 0], seed: k + key, tones: SLIME });
  }
  crust(K, (a, b) => { const z = 10.5 + (Math.floor(a * 9) + (a * 9 % 1) ** 2 * 0.5) * 3.9; const y = 2.0 + b * b * 0.9; return [at(Math.min(45.6, z), y, 0.005), [s, 0.1, 0]]; }, 46, 0.075, 5 + key);
}

/** The gunports of the waist: a frame, the dark inside, an iron muzzle run out, and the lid triced up over it. */
function gunports(K, s) {
  for (const [k, z] of GUNPORTS.entries()) {
    const x = (y, out) => s * (hullHalf(z, y) + out);
    const [y0, y1, w] = [3.25, 4.0, 0.42];
    K.of(DARK).face([[x(y0, -0.3), y0, z - w], [x(y0, -0.3), y0, z + w], [x(y1, -0.3), y1, z + w], [x(y1, -0.3), y1, z - w]], [s, 0, 0], 0x0b0a0d);
    K.of(WOOD);
    K.next();
    for (const e of [-1, 1]) K.face([[x(y0, 0), y0, z + e * w], [x(y1, 0), y1, z + e * w], [x(y1, -0.3), y1, z + e * w], [x(y0, -0.3), y0, z + e * w]], [0, 0, -e], 0x5e1a1c, { rims: [1, 0, 0, 0] });
    K.face([[x(y0, 0), y0, z - w], [x(y0, 0), y0, z + w], [x(y0, -0.3), y0, z + w], [x(y0, -0.3), y0, z - w]], UP, 0x6a1e20, { rims: [1, 0, 0, 0] });
    K.of();
    const o = [x(3.55, -0.34), 3.56, z];
    if (k !== 3) K.turn(o, [s, 0.04, 0], [[0.17, 0], [0.15, 0.5, IRON, METAL], [0.19, 0.58, IRON, METAL], [0.2, 0.74, shade(IRON, 1.2), METAL], [0.15, 0.8, IRON, METAL], [0.09, 0.8, 0x4a4e56, METAL], [0.08, 0.5, 0x08080a, DARK], [0, 0.5, 0x08080a, DARK]], { sides: 9 });
    // The lid: black without, red within, one of them hanging by a hinge.
    const hang = k === 3 ? -0.9 : 0.42 + hash3(k, s, 1, 619) * 0.2;
    K.in([x(4.0, 0.1), 4.02, z], { yaw: 0, roll: s * hang }, () => {
      K.box(s * 0.02, -0.035, -0.43, s * 0.76, 0.035, 0.43, HULL[1], { stuff: WOOD, grain: [0, 0, 1], skip: 'n' });
      K.of(WOOD, [0, 0, 1]).face([[s * 0.02, -0.035, -0.43], [s * 0.76, -0.035, -0.43], [s * 0.76, -0.035, 0.43], [s * 0.02, -0.035, 0.43]], [0, -1, 0], RED[0], { rims: [1, 1, 1, 1] });
      K.of();
      for (const e of [-0.26, 0.26]) K.box(s * 0.0, 0.035, e - 0.04, s * 0.6, 0.055, e + 0.04, IRON, { stuff: METAL });
    });
    if (k !== 3) rope(K, [x(4, 0.68), 4.32, z], [x(5, 0.12), 5.1, z], 0, { r: 0.022, color: ROPE, sides: 4 });
  }
}

/** Little lit lights: a dark leaded pane with quarries of old glass set in it, `at(a, b, d)` its own place. */
function panes(K, G, at, nu, nv, out, seed, { lead = 0.17, dim = 1 } = {}) {
  K.of(DARK).face([at(0, 0, 0), at(1, 0, 0), at(1, 1, 0), at(0, 1, 0)], out, 0x150f0c);
  K.of();
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const h = hash3(i, j, seed, 620);
    if (h > 0.94) continue;
    const [e, f] = [lead / nu / 2, lead / nv / 2];
    // Lit from within: brightest low in the middle, where the lamps stand; a red pane here and there.
    const lit = (0.6 + 0.3 * Math.sin(((i + 0.5) / nu) * Math.PI) + 0.16 * hash3(j, i, seed, 621) - (j / nv) * 0.18) * dim;
    G.face([at(i / nu + e, j / nv + f, 0.012), at((i + 1) / nu - e, j / nv + f, 0.012), at((i + 1) / nu - e, (j + 1) / nv - f, 0.012), at(i / nu + e, (j + 1) / nv - f, 0.012)], out, shade(h > 0.84 ? 0xe2602a : h > 0.6 ? 0xffd27a : 0xffb850, lit));
  }
}
/** The castle's own ports, glazed and framed in gilt. */
function castlePorts(K, G, s) {
  CASTLE_PORTS.forEach((z, k) => {
    const [y0, y1, w] = [6.75, 7.5, 0.55];
    const x = hullHalf(z, 7.1);
    panes(K, G, (a, b, d) => [s * (x - 0.08 + d), y0 + 0.06 + (y1 - y0 - 0.12) * b, z + (a - 0.5) * (w * 2 - 0.12)], 5, 3, [s, 0, 0], k + (s > 0 ? 5 : 0));
    for (const e of [-1, 1]) {
      K.box(s * (x - 0.1), y0 - 0.06, z + e * (w + 0.06), s * (x + 0.07), y1 + 0.06, z + e * (w - 0.08), GILT[1], { stuff: BRASS });
      K.box(s * (x - 0.1), e > 0 ? y1 - 0.06 : y0 - 0.12, z - w - 0.1, s * (x + 0.1), e > 0 ? y1 + 0.1 : y0 + 0.04, z + w + 0.1, GILT[0], { stuff: BRASS });
    }
  });
}
/** Where the main shrouds came down: a channel board, its deadeyes and chains, and what is left of the ropes. */
function chains(K, s) {
  const x = (o) => s * (10 + o);
  K.box(x(0), 5.3, 37.2, x(0.42), 5.42, 42.6, TIMBER[1], { stuff: WOOD, grain: [0, 0, 1], keep: true });
  for (let k = 0; k < 5; k++) {
    const z = 37.8 + k * 1.05;
    K.turn([x(0.34), 5.66, z], [s, 0, 0], [[0, -0.05], [0.14, -0.05, 0x3a2a1e], [0.17, 0, 0x4a3626], [0.14, 0.05, 0x4a3626], [0, 0.05, 0x5a4430]], { sides: 9, stuff: WOOD });
    K.bar([x(0.36), 5.5, z], [x(0.1), 4.24, z - 0.12], 0.05, 0.03, IRON, { up: [s, 0, 0], stuff: METAL });
    if (k % 2) continue;
    const h = hash3(k, s, 4, 622);
    K.line([[x(0.34), 5.84, z], [x(0.24), 6.1, z + 0.05], [x(0.05), 6.33, z + 0.1], [x(-0.24), 6.2, z + 0.2], [x(-0.36), 5.7, z + 0.26], [x(-0.38), 5.2 + h * 0.3, z + 0.2]], 0.04, (t, j) => shade(ROPE, j % 2 ? 1.1 : 0.85), { sides: 5 });
  }
  // The pin rail inside, coils of the running gear hung on it.
  const xi = (o) => s * (hullHalf(40, 5.7) - 0.42 - o);
  K.box(xi(0), 5.72, 37.4, xi(0.2), 5.82, 42.4, TIMBER[2], { stuff: WOOD, grain: [0, 0, 1], keep: true });
  for (let k = 0; k < 6; k++) {
    const z = 37.9 + k * 0.82;
    K.turn([xi(0.1), 5.56, z], 'y', [[0.02, 0], [0.026, 0.28, 0x8a6a44], [0.045, 0.32, 0x8a6a44], [0.035, 0.46, 0x9a7a50], [0, 0.48, 0x9a7a50]], { sides: 5, stuff: WOOD });
    if (k % 2 === 0) for (const q of [0, 0.05]) K.line(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * TAU + 1.57; return [xi(0.16 + q), 5.5 + Math.sin(a) * (0.27 + q) - 0.02, z + Math.cos(a) * (0.13 + q * 0.6)]; }), 0.03, (t, j) => shade(0xa38c5c, j % 2 ? 1 : 0.8), { sides: 4, ends: false });
  }
}
/** A ship's lantern standing on its foot at p, `h` tall, in gilt. */
const lantern = (K, G, [x, y, z], h) => shipLamp(K, G, [x, y + h, z], h, LAMPLIGHT, { metal: GILT[1] });

/* --------------------------------- her decks --------------------------------- */

/** A deck of planks run fore and aft, payed with pitch, from `z0` to `z1(x)`; `half(z)` is where it meets the side. */
function planking(K, y, z0, z1, half, seed, { torn = null } = {}) {
  const wide = 0.42;
  const n = Math.floor(half(Math.max(z0, Z_CASTLE)) / wide);
  K.of(DARK).face([[-half(z0), y - 0.012, z0], [half(z0), y - 0.012, z0], [half(z1(0)), y - 0.012, z1(0)], [-half(z1(0)), y - 0.012, z1(0)]], UP, PITCH);
  K.of(WOOD, [0, 0, 1]);
  for (let i = -n - 1; i <= n; i++) {
    const [a, b] = [i * wide + 0.013, (i + 1) * wide - 0.013];
    const far = Math.max(Math.abs(a), Math.abs(b));
    // The outer planks run out against the side.
    let from = z0;
    while (from < z1(a) && half(from) < far) from += 0.4;
    const end = z1((a + b) / 2);
    let z = from;
    for (let k = 0; z < end - 0.3; k++) {
      let to = Math.min(end, z + (k ? 0 : -hash3(i, 1, seed, 623) * 3) + 4.2 + hash3(i, k, seed, 624) * 1.6);
      if (end - to < 1) to = end;
      K.next();
      const c = shade(any(DECK, i, k, seed), 0.84 + hash3(i, k, seed + 1, 624) * 0.2 - (vnoise(i * 0.3, z * 0.2, seed + 3) > 0.62 ? 0.12 : 0));
      K.face([[a, y, z], [b, y, z], [b, y, to - 0.02], [a, y, to - 0.02]], UP, c, { rims: [-1, -1, -1, -1] });
      z = to;
    }
    if (torn && torn(a, b)) shards(K, [a, y, end], [b, y, end], [0, -0.09, 0], unit([0, 0.05 + hash3(i, 2, seed, 625) * 0.3, 1]), 0.55, i + 200);
  }
  K.of();
}

/** The break of the castle: boards and gilt pilasters, the cabin's doors, its windows, and a balustrade over them. */
function front(K, G) {
  const z = Z_CASTLE - 0.25;
  const [y0, y1] = [DECK_Y, CASTLE_Y - 0.25];
  // Boards, up and down, between the openings.
  const lights = [[3, 5.5], [6.5, 8.5]];
  K.of(WOOD, UP);
  for (const s of [-1, 1]) for (let k = 0; k < 24; k++) {
    const [a, b] = [1.75 + k * 0.33, 1.75 + (k + 1) * 0.33];
    if (b > hullHalf(Z_CASTLE, 6) - 0.2) continue;
    const m = (a + b) / 2;
    for (const [p, q] of lights.some(([u, v]) => m > u && m < v) ? [[y0, 6], [7.25, y1]] : [[y0, y1]]) {
      K.next();
      K.face([[s * a, p, z], [s * b, p, z], [s * b, q, z], [s * a, q, z]], [0, 0, 1], worn(any(CABIN, k, p, s), k, s), { rims: [0, -1, 0, -1] });
    }
  }
  K.of();
  for (const s of [-1, 1]) {
    lights.forEach(([a, b], k) => {
      const w = b - a;
      const x = (t) => s * (a + w * t);
      panes(K, G, (u, v, d) => [x(0.07 + u * 0.86), 6.12 + v * 1.0, z - 0.1 + d], k ? 6 : 8, 4, [0, 0, 1], 30 + k + s, { dim: 0.95 });
      // A mullion, a gilt frame, a sill on two brackets.
      K.box(x(0.5) - 0.05, 6.1, z - 0.1, x(0.5) + 0.05, 7.16, z + 0.02, GILT[1], { stuff: BRASS });
      for (const t of [0, 1]) K.box(x(t) - 0.1, 6.0, z - 0.1, x(t) + 0.1, 7.26, z + 0.07, GILT[1], { stuff: BRASS });
      K.box(s * (a - 0.16), 7.12, z - 0.1, s * (b + 0.16), 7.32, z + 0.12, GILT[0], { stuff: BRASS });
      K.box(s * (a - 0.2), 5.9, z - 0.1, s * (b + 0.2), 6.1, z + 0.17, GILT[0], { stuff: BRASS, keep: true });
      for (const t of [0.12, 0.88]) K.hexa([[x(t) - 0.07, 5.55, z], [x(t) + 0.07, 5.55, z], [x(t) + 0.07, 5.55, z + 0.03], [x(t) - 0.07, 5.55, z + 0.03], [x(t) - 0.07, 5.9, z], [x(t) + 0.07, 5.9, z], [x(t) + 0.07, 5.9, z + 0.14], [x(t) - 0.07, 5.9, z + 0.14]], GILT[1], { stuff: BRASS, skip: 'f' });
    });
    // Pilasters with a turn of carving up each.
    for (const x of [2.6, 6.0, 8.95]) {
      K.box(s * x - 0.14, y0, z, s * x + 0.14, y1, z + 0.1, RED[1], { stuff: WOOD, skip: 'nfa' });
      K.box(s * x - 0.19, y0, z, s * x + 0.19, y0 + 0.24, z + 0.15, GILT[1], { stuff: BRASS });
      K.box(s * x - 0.19, y1 - 0.2, z, s * x + 0.19, y1, z + 0.16, GILT[0], { stuff: BRASS });
      K.line(Array.from({ length: 13 }, (_, k) => [s * x + Math.sin(k * 1.05) * 0.075, y0 + 0.3 + (k / 12) * (y1 - y0 - 0.56), z + 0.11 + Math.cos(k * 1.05) * 0.02]), 0.032, GILT[2], { sides: 4, stuff: BRASS, ends: false });
    }
    // The lamps either side of the doors.
    const lx = s * 2.35;
    K.line([[s * 2.52, 7.3, z + 0.1], [s * 2.5, 7.62, z + 0.2], [lx, 7.66, z + 0.38], [lx, 7.5, z + 0.42]], 0.035, IRON, { sides: 5, stuff: METAL });
    shipLamp(K, G, [lx, 7.5, z + 0.42], 0.95, LAMPLIGHT, { metal: GILT[1] });
  }
  K.box(-1.76, 7.7, z - 0.1, 1.76, y1, z, CABIN[2], { stuff: WOOD, grain: [1, 0, 0] });
  // The doors: two leaves of oak, strapped and studded, in a gilt case, the King's skull over them.
  for (const s of [-1, 1]) {
    K.boards([s > 0 ? 1.5 : -0.03, y0 + 0.03, z + 0.02], [0, 2.5, 0], [-1.47, 0, 0], 4, 0.05, (k) => worn(0x4e2e1c, k, s), { both: false, gap: 0.016, skip: 'nf' });
    for (const y of [5.5, 6.72]) {
      K.box(s * 0.1, y, z + 0.02, s * 1.48, y + 0.13, z + 0.055, GILT[1], { stuff: BRASS });
      for (const x of [0.24, 0.62, 1.0, 1.36]) K.orb([s * x, y + 0.065, z + 0.06], 0.036, GILT[2], { rows: 2, sides: 6, stuff: BRASS });
    }
    K.box(s * 1.48, y0, z, s * 1.76, 7.78, z + 0.13, GILT[0], { stuff: BRASS });
    K.line(Array.from({ length: 11 }, (_, k) => [s * 0.36 + Math.cos((k / 10) * TAU + 1.57) * 0.13, 6.12 + Math.sin((k / 10) * TAU + 1.57) * 0.13, z + 0.07]), 0.026, GILT[2], { sides: 5, stuff: BRASS, ends: false });
  }
  K.of(DARK).face([[-0.03, y0 + 0.03, z + 0.01], [0.03, y0 + 0.03, z + 0.01], [0.03, 7.53, z + 0.01], [-0.03, 7.53, z + 0.01]], [0, 0, 1], 0x120b08);
  K.of();
  K.box(-1.86, 7.5, z, 1.86, 7.78, z + 0.18, GILT[0], { stuff: BRASS });
  for (const s of [-1, 1]) stroke(K, Array.from({ length: 9 }, (_, k) => { const t = k / 8; return [s * (0.42 + t * 1.3), 7.92 + Math.sin(t * 5) * 0.07 - t * 0.06]; }), (t) => 0.12 * (1 - t * 0.7), (a, b) => [a, b, z + 0.03], [0, 0, 1], GILT[2], { stuff: BRASS });
  // The cornice under the upper deck, on its little brackets.
  const w = hullHalf(Z_CASTLE, y1) - 0.02;
  K.box(-w, y1, z - 0.2, w, CASTLE_Y - 0.1, z + 0.2, GILT[1], { stuff: BRASS, keep: true });
  K.box(-w, CASTLE_Y - 0.1, z - 0.2, w, CASTLE_Y + 0.06, z + 0.28, GILT[0], { stuff: BRASS });
  for (let k = 0; k < 24; k++) K.box(-w + 0.3 + k * ((w * 2 - 0.6) / 23) - 0.06, y1 - 0.13, z, -w + 0.3 + k * ((w * 2 - 0.6) / 23) + 0.06, y1, z + 0.14, GILT[k % 2], { stuff: BRASS, skip: 'af' });
  // The balustrade: turned balusters, a post at each end and either side of the middle, a crowned skull between them.
  const bz = z + 0.02;
  for (let k = 0; k < 32; k++) {
    const x = -8.9 + (k * 17.8) / 31;
    if (Math.abs(x) < 0.9) continue;
    K.turn([x, CASTLE_Y + 0.06, bz], 'y', [[0.07, 0], [0.045, 0.08, TIMBER[0]], [0.085, 0.24, 0x5a3a26], [0.035, 0.46, TIMBER[0]], [0.07, 0.6, 0x5a3a26]], { sides: 6, stuff: WOOD });
  }
  for (const s of [-1, 1]) {
    K.box(s * 0.92, CASTLE_Y + 0.64, bz - 0.11, s * 9.3, CASTLE_Y + 0.8, bz + 0.11, GILT[0], { stuff: BRASS, keep: true });
    for (const x of [0.92, 4.9, 9.25]) {
      K.box(s * x - 0.13, CASTLE_Y + 0.06, bz - 0.13, s * x + 0.13, CASTLE_Y + 0.84, bz + 0.13, RED[1], { stuff: WOOD });
      K.orb([s * x, CASTLE_Y + 0.98, bz], [0.14, 0.16, 0.14], GILT[2], { rows: 4, sides: 7, stuff: BRASS });
    }
  }
  K.box(-0.8, CASTLE_Y + 0.06, bz - 0.06, 0.8, CASTLE_Y + 0.62, bz + 0.06, RED[0], { stuff: WOOD });
  for (const s of [-1, 1]) shank(K, [s * 0.62, CASTLE_Y + 0.14, bz + 0.09], [-s * 0.62, CASTLE_Y + 0.62, bz + 0.09], 0.05, GOLD, 5);
  deathHead(K, [0, CASTLE_Y + 0.52, bz + 0.12], 0.34, 0, GILT[2]);
  K.turn([0, CASTLE_Y + 0.74, bz + 0.06], 'y', [[0.25, 0], [0.27, 0.1, GILT[0]], [0.2, 0.1, GILT[1]]], { sides: 10, stuff: BRASS, smooth: false });
  for (let k = 0; k < 5; k++) { const a = (k / 4) * Math.PI; K.rod([Math.cos(a) * 0.26, CASTLE_Y + 0.83, bz + 0.06 + Math.sin(a) * 0.26], [Math.cos(a) * 0.29, CASTLE_Y + 1.02, bz + 0.06 + Math.sin(a) * 0.29], [0.05, 0.012], GILT[2], { sides: 4, stuff: BRASS, ends: '' }); }
}

/** Her stern: the counter and rudder, her name in gilt, the great cabin's lights, and three lanterns on a carved taffrail. */
function stern(K, G) {
  const z = Z_STERN;
  const back = [0, 0, -1];
  const w = (y) => hullHalf(z, y);
  const lift = sheer(z, 4);
  // Boards across her, up to the lights and over them.
  K.of(WOOD, [1, 0, 0]);
  const rows = [1.25, 1.75, 2.25, 2.75, 3.1, 3.5, 3.9, 4.3, 5.22 + lift];
  for (let r = 1; r < rows.length; r++) for (let k = 0; k < 4; k++) {
    const [a, b] = [rows[r - 1], rows[r]];
    const t = (i, y) => (i === 0 ? -1 : i === 4 ? 1 : -1 + (i + (r % 2 ? 0.3 : -0.2)) / 2) * w(y);
    K.next();
    K.face([[t(k, a), a, z], [t(k + 1, a), a, z], [t(k + 1, b), b, z], [t(k, b), b, z]], back, r < 4 ? mix(any(HULL, r, k, 9), any(SLIME, r, k, 9), 0.5 - r * 0.1) : worn(any(HULL, r, k, 9), r, k), { rims: [-1, -1, -1, -1] });
  }
  for (const [a, b] of [[7.75, 8.2], [8.2, 8.65], [8.65, RAIL]]) for (let k = 0; k < 2; k++) K.next().face([[(k - 1) * w(a), a, z], [k * w(a), a, z], [k * w(b), b, z], [(k - 1) * w(b), b, z]], back, worn(HULL[k], a, k), { rims: [-1, -1, -1, -1] });
  K.of();
  // The name board.
  K.box(-5.1, 4.28 + lift * 0.3, z - 0.1, 5.1, 5.1 + lift * 0.3, z, RED[0], { stuff: WOOD, grain: [1, 0, 0] });
  for (const y of [4.24, 5.06]) K.box(-5.2, y + lift * 0.3, z - 0.16, 5.2, y + 0.1 + lift * 0.3, z, GILT[0], { stuff: BRASS });
  const glyphs = { ...FONT, S: ['.XXXX', 'X....', 'X....', '.XXX.', '....X', '....X', 'XXXX.'], O: ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'], V: ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.X.X.', '..X..'] };
  K.letters('SOVEREIGN TIDE', glyphs, [4.42, 4.46 + lift * 0.3, z - 0.1], [-1, 0, 0], UP, 0.075 * 1.42, GILT[2], { deep: 0.04, stuff: BRASS });
  // Mouldings under and over the lights, turned about her quarters.
  for (const [y, h, o] of [[5.2 + lift, 0.2, 0.14], [7.5, 0.22, 0.2], [RAIL - 0.16, 0.18, 0.12]]) K.box(-w(y) - o * 0.6, y, z - o, w(y) + o * 0.6, y + h, z + 0.1, GILT[0], { stuff: BRASS, keep: true });
  // Ten lights with gilt columns between.
  K.of(WOOD).face([[-w(6), 5.4 + lift, z + 0.05], [w(6), 5.4 + lift, z + 0.05], [w(7), 7.5, z + 0.05], [-w(7), 7.5, z + 0.05]], back, HULL[0]);
  K.of();
  for (let k = 0; k < 10; k++) {
    const x = -7.6 + (k + 0.5) * 1.52;
    panes(K, G, (a, b, d) => [x - (a - 0.5) * 1.18, 5.82 + b * 1.56, z + 0.03 - d], 4, 5, back, 50 + k, { dim: 0.96 });
  }
  for (let k = 0; k <= 10; k++) K.turn([-7.6 + k * 1.52, 5.72, z - 0.02], 'y', [[0.17, 0], [0.17, 0.12, GILT[0]], [0.1, 0.2, GILT[1]], [0.12, 0.8, GILT[1]], [0.09, 1.5, GILT[1]], [0.17, 1.6, GILT[0]], [0.17, 1.78, GILT[2]]], { sides: 6, stuff: BRASS });
  // Quarter posts, and the carving over the lights: a crowned skull, scrolls running out from it.
  for (const s of [-1, 1]) {
    K.turn([s * (w(7) - 0.05), 5.3 + lift, z - 0.02], 'y', [[0.26, 0], [0.26, 0.2, GILT[0]], [0.18, 0.34, GILT[1]], [0.22, 1.6, GILT[1]], [0.17, 2.6, GILT[1]], [0.28, 2.8, GILT[0]], [0.24, 3.35 - lift, GILT[2]]], { sides: 8, stuff: BRASS });
    for (const [x, r] of [[1.3, 1], [3.4, -1], [5.4, 1], [7.1, -1]]) stroke(K, Array.from({ length: 13 }, (_, k) => { const t = k / 12; const a = t * 5.4; const q = 0.52 * (1 - t * 0.72); return [s * (x + Math.cos(a) * q * 1.5), 8.24 + r * Math.sin(a) * q * 0.72]; }), (t) => 0.13 * (1 - t * 0.6), (a, b) => [a, b, z - 0.015], back, GILT[0], { stuff: BRASS });
    shank(K, [s * 0.75, 7.92, z - 0.1], [-s * 0.75, 8.5, z - 0.1], 0.07, GOLD, 5);
  }
  deathHead(K, [0, 8.34, z - 0.16], 0.46, Math.PI, GILT[2]);
  // The taffrail, an arch over all of it.
  const n = 18;
  const arch = (e) => Array.from({ length: n + 1 }, (_, k) => { const t = (k / n) * 2 - 1; const x = t * w(RAIL); return [x, RAIL + (0.9 - e) * Math.cos(t * Math.PI * 0.5)]; });
  sawn(K, [...arch(0), [w(RAIL), RAIL - 0.02], [-w(RAIL), RAIL - 0.02]], (a, b, d) => [a, b, z + d], 0, 0.26, RED[1], { stuff: WOOD, skip: (k) => k >= n });
  const A = arch(-0.06);
  for (let k = 0; k < n; k++) K.bar([...A[k], z + 0.13], [...A[k + 1], z + 0.13], 0.42, 0.13, GILT[0], { up: UP, stuff: BRASS });
  for (const f of [-1, 1]) for (const s of [-1, 1]) stroke(K, Array.from({ length: 11 }, (_, k) => { const t = k / 10; return [s * (0.7 + t * 6.2), RAIL + 0.3 + Math.sin(t * 9.4) * 0.16 * (1 - t) + 0.2 * (1 - t * 1.6)]; }), (t) => 0.13 * (1 - t * 0.7), (a, b) => [a, b, f < 0 ? z - 0.015 : z + 0.275], [0, 0, f], GILT[2], { stuff: BRASS });
  for (const x of [-6, 0, 6]) {
    const y = RAIL + (x ? 0.3 : 0.9);
    K.turn([x, y, z + 0.13], 'y', [[0.2, 0], [0.16, 0.08, IRON], [0.06, 0.14, IRON], [0.06, 0.26, IRON], [0.17, 0.32, IRON]], { sides: 7, stuff: METAL });
    lantern(K, G, [x, y + 0.32, z + 0.13], x ? 1.05 : 1.3);
  }
  for (let k = 0; k < 4; k++) K.next().of(WOOD, [1, 0, 0]).face([[-w(8.6) * (1 - k / 2), CASTLE_Y, z + 0.26], [-w(8.6) * (0.5 - k / 2), CASTLE_Y, z + 0.26], [-w(8.6) * (0.5 - k / 2), RAIL + 0.06, z + 0.26], [-w(8.6) * (1 - k / 2), RAIL + 0.06, z + 0.26]], [0, 0, 1], worn(CABIN[k % 3], k, 8), { rims: [-1, -1, 0, -1] });
  K.of();
  // The rudder on its irons, weed on it.
  K.of(ROUGH, UP);
  for (let k = 0; k < 3; k++) K.box(-0.16, 1.25, z - 0.3 * (k + 1) + 0.01, 0.16, 4.16 - k * 0.45, z - 0.3 * k, worn(TIMBER[k], k, 4), { stuff: ROUGH });
  for (const y of [2.2, 3.0]) K.box(-0.2, y, z - 0.72, 0.2, y + 0.14, z, IRON, { stuff: METAL });
  K.of();
  for (let k = 0; k < 6; k++) weed(K, [-7 + k * 2.8, 2.7, z - 0.02], { n: 4, len: 0.8, w: 0.11, wide: 0.8, side: [1, 0, 0], out: back, seed: 70 + k, tones: SLIME });
}

/** Where her back broke: the open end of the hold, its ribs, a splintered barricade on the deck either side of the way up. */
function broken(K) {
  const z = Z_BREAK + 0.28;
  for (const s of [-1, 1]) {
    // Boards up the dark of the hold, some sprung away.
    K.of(DARK).face([[s * 4.2, 1.25, z - 0.1], [s * 9.6, 1.25, z - 0.1], [s * 9.9, 4.86, z - 0.1], [s * 4.2, 4.86, z - 0.1]], [0, 0, 1], 0x100c0e);
    for (let k = 0; k < 15; k++) {
      const x = 4.3 + k * 0.37;
      if (hash3(k, s, 1, 626) > 0.8) continue;
      const top = 2.6 + hash3(k, s, 2, 626) * 2.1;
      K.bar([s * x, 1.25, z], [s * (x + (hash3(k, s, 3, 626) - 0.5) * 0.14), top, z + (hash3(k, s, 4, 626) > 0.7 ? 0.2 : 0)], 0.33, 0.06, worn(TIMBER[k % 2], k, s), { up: [0, 0, 1], stuff: ROUGH, skip: 'n' });
      if (top < 4.3) shards(K, [s * (x - 0.14), top, z + 0.03], [s * (x + 0.14), top, z + 0.03], [0, 0, -0.06], UP, 0.4, k + 300 + s);
    }
    // The beam under the deck, and three ribs standing out past the planking.
    K.bar([s * 4.2, 4.72, z + 0.08], [s * 9.7, 4.72, z + 0.08], 0.3, 0.26, TIMBER[0], { up: UP, stuff: ROUGH, end: FRESH[0] });
    for (const [k, [dz, top]] of [[0.1, 7.1], [0.62, 6.5]].entries()) {
      const P = [1.3, 2.4, 3.6, 4.8, 5.9, top].map((y) => [s * (hullHalf(45, y) - 0.24 - k * 0.02), y, Z_BREAK + dz + (y - 1.3) * 0.03]);
      for (let i = 1; i < P.length; i++) K.bar(P[i - 1], P[i], 0.24, 0.26, worn(TIMBER[(i + k) % 2], i, k), { up: [0, 0, 1], stuff: ROUGH, skip: 'nf' });
      const e = P.at(-1);
      shards(K, [e[0] - 0.12, e[1], e[2] + 0.12], [e[0] + 0.12, e[1], e[2] + 0.12], [0, 0, -0.24], UP, 0.6, k + 330 + s);
    }
    // The barricade: stumps of planking, black and red, split at their heads.
    for (let k = 0; k < 16; k++) {
      const x = 4.42 + k * 0.33;
      const h = hash3(k, s, 5, 626);
      if (h < 0.18) continue;
      const [y1, lean] = [DECK_Y + 0.28 + h * 0.85, (hash3(k, s, 6, 626) - 0.5) * 0.24];
      const [a, b] = [[s * x, DECK_Y - 0.1, Z_BREAK + 0.28 + (k % 2) * 0.12], [s * (x + lean), y1, Z_BREAK + 0.36 + (k % 3) * 0.12]];
      K.bar(a, b, 0.3, 0.07, h > 0.55 ? RED[k % 3] : worn(TIMBER[k % 3], k, s), { up: [0, 0, 1], stuff: ROUGH, skip: 'n' });
      shards(K, [b[0] - 0.14, b[1], b[2] + 0.035], [b[0] + 0.14, b[1], b[2] + 0.035], [0, 0, -0.07], unit(sub(b, a)), 0.45, k + 360 + s);
    }
  }
}

/** The stern half of the Sovereign Tide: hull, bulwarks, main deck, sterncastle, helm and lanterns. */
export function buildSovereignTide() {
  const [K, G] = trio(1717);
  K.foot = 1;
  const own = [CX - SHIP.x0, -SHIP.y0, -SHIP.z0];
  K.in(own, 0, () => G.in(own, 0, () => {
    for (const s of [-1, 1]) side(K, G, s);
    stern(K, G);
    front(K, G);
    broken(K);
    planking(K, DECK_Y, Z_CASTLE - 0.25, (x) => (Math.abs(x) < 4.25 ? Z_BREAK + 0.25 : Z_BREAK + 0.2 + hash3(Math.round(x * 9), 0, 0, 627) * 0.7), (z) => hullHalf(z, DECK_Y) - 0.26, 22, { torn: (a, b) => Math.min(Math.abs(a), Math.abs(b)) > 4.2 });
    planking(K, CASTLE_Y, Z_STERN + 0.26, () => Z_CASTLE - 0.3, (z) => hullHalf(z, CASTLE_Y) - 0.26, 24);
    // A waterway along each side of the main deck.
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) K.bar([s * 9.58, DECK_Y + 0.04, Z_CASTLE + k * 4.82], [s * 9.58, DECK_Y + 0.04, Z_CASTLE + (k + 1) * 4.82], 0.34, 0.14, worn(TIMBER[0], k, s), { up: UP, stuff: WOOD, skip: 'n' });
    // The helm on its post.
    K.in([0, CASTLE_Y + 0.95, 19.62], -Math.PI / 2, () => helm(K, 0, 0, 0, 1.0));
    K.turn([0, CASTLE_Y, 19.88], 'y', [[0.24, 0], [0.2, 0.1, TIMBER[0]], [0.13, 0.2, TIMBER[2]], [0.16, 0.8, TIMBER[2]], [0.2, 1.0, GILT[1], BRASS], [0.12, 1.12, GILT[0], BRASS], [0, 1.14, GILT[0], BRASS]], { sides: 8, stuff: WOOD });
  }));
  return pieces(K, G);
}

/* --------------------------------- her masts --------------------------------- */

/** What is left of a polygon of [u, v] where `f` is over nothing. */
function clip(P, f) {
  const out = [];
  P.forEach((a, k) => {
    const b = P[(k + 1) % P.length];
    const [p, q] = [f(...a), f(...b)];
    if (p >= 0) out.push(a);
    if (p >= 0 !== q >= 0) out.push([a[0] + ((b[0] - a[0]) * p) / (p - q), a[1] + ((b[1] - a[1]) * p) / (p - q)]);
  });
  return out;
}
/** Cloth cut to a shape and painted: `at(u, v)` hangs it, it is there where `keep` is over nothing and white where `paint` is. Cut finer along both edges. */
function painted(K, [u0, v0, u1, v1], cell, at, keep, paint, color, white) {
  K.next();
  K.of(CLOTH);
  const norm = (u, v) => unit(cross(sub(at(u + 0.05, v), at(u - 0.05, v)), sub(at(u, v + 0.05), at(u, v - 0.05))));
  const lay = (P, c) => {
    if (P.length < 3) return;
    const pts = P.map((q) => at(...q));
    const ns = P.map((q) => norm(...q));
    const uv = P.map(([a, b]) => [b, a]);
    K.face(pts, ns[0], c, { norms: ns, uv, end: false });
    K.face(pts, go([0, 0, 0], ns[0], -1), shade(c, 0.7), { norms: ns.map((n) => go([0, 0, 0], n, -1)), uv, end: false });
  };
  const go2 = (a, b, s) => {
    const P = [[a, b], [a + s, b], [a + s, b + s], [a, b + s]];
    const near = (f) => { const h = [...P, [a + s / 2, b + s / 2]].map((q) => f(...q)); return [Math.min(...h), Math.max(...h)]; };
    const [k0, k1] = near(keep);
    if (k1 < -s * 0.7) return;
    const [w0, w1] = near(paint);
    const [whole, plain] = [k0 > s * 0.4, w0 > s * 0.6 || w1 < -s * 0.6];
    if (s > cell / 4 + 1e-6 && (!plain || (!whole && s > cell / 2 + 1e-6))) {
      for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) go2(a + (i * s) / 2, b + (j * s) / 2, s / 2);
      return;
    }
    const left = k0 > 0 ? P : clip(P, keep);
    const c = color(a + s / 2, b + s / 2);
    if (w1 <= 0) lay(left, c);
    else if (w0 >= 0) lay(left, white(a + s / 2, b + s / 2));
    else {
      lay(clip(left, paint), white(a + s / 2, b + s / 2));
      lay(clip(left, (u, v) => -paint(u, v)), c);
    }
  };
  for (let u = u0; u < u1 - 1e-6; u += cell) for (let v = v0; v < v1 - 1e-6; v += cell) go2(u, v, cell);
  K.of();
}

/** Metres inside the skull and crossed bones the Pirate King flies, about (0, 5.4): less than 0 outside them. */
function jollyRoger(u, v) {
  const x = Math.abs(u);
  const box = (cx, cy, w, h, r) => { const [a, b] = [Math.abs(u - cx) - w + r, Math.abs(v - cy) - h + r]; return r - Math.hypot(Math.max(a, 0), Math.max(b, 0)) - Math.min(Math.max(a, b), 0); };
  let d = Math.max(1.02 - Math.hypot(u * 0.94, v - 5.78), box(0, 4.92, 0.56, 0.46, 0.16));
  d = Math.min(d, Math.hypot(x - 0.42, (v - 5.62) * 1.1 - x * 0.1) - 0.3, Math.hypot(u * 1.4, v - 5.16 + x * 0.6) - 0.13);
  // The bones, each with its two knuckles at either end.
  for (const s of [-1, 1]) {
    const [a, b] = [[-s * 2.05, 3.2], [s * 2.05, 4.35]];
    const [l, t] = [Math.hypot(b[0] - a[0], b[1] - a[1]), 0];
    const [fx, fy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const p = clamp((u - a[0]) * fx + (v - a[1]) * fy, 0, l) + t;
    const bone = 0.13 - Math.hypot(u - a[0] - fx * p, v - a[1] - fy * p);
    const ends = [a, b].flatMap((e, i) => [-1, 1].map((q) => 0.17 - Math.hypot(u - e[0] + fy * q * 0.13 - fx * (i ? 0.04 : -0.04), v - e[1] - fx * q * 0.13)));
    d = Math.max(d, Math.min(Math.max(bone, ...ends), 4.4 - v));
  }
  return d;
}

/** The mizzen: mast, crow's nest, a furled topsail, a tattered black course with a skull on it, and a red pennant. */
export function buildMizzen() {
  const [K] = trio(1723);
  mast(K, 0, 0, 0, 14.1, 0.42);
  spar(K, [-6, 8.62, 0.5], [6, 8.62, 0.5], 0.19, 0x5a4430);
  spar(K, [-3.5, 12.62, 0.42], [3.5, 12.62, 0.42], 0.14, 0x5a4430);
  furled(K, -3.2, 3.2, 12.4, 0.5, 0.26, SAIL);
  // Parrels, lifts from the masthead, a brace hanging loose.
  for (const [y, r] of [[8.62, 0.42], [12.62, 0.36]]) K.turn([0, y, 0.12], 'y', [[r, -0.06], [r + 0.06, 0, ROPE], [r, 0.06, ROPE]], { sides: 10, stuff: SKIN.ROPE });
  for (const s of [-1, 1]) {
    rope(K, [0, 11.9, 0.2], [s * 5.7, 8.78, 0.5], 0.12, { r: 0.028, color: ROPE, sides: 4 });
    rope(K, [0, 14, 0.1], [s * 3.3, 12.72, 0.42], 0.05, { r: 0.024, color: ROPE, sides: 4 });
  }
  K.line([[-5.8, 8.5, 0.6], [-5.85, 7.2, 0.7], [-5.6, 5.9, 0.6], [-5.75, 4.9, 0.62]], 0.026, ROPE, { sides: 4 });
  // The nest: a boarded top on knees, a basket of staves hooped with iron.
  K.turn([0, 10.1, 0], 'y', [[0.4, -0.3], [1.0, 0, TIMBER[1]], [1.04, 0.1, TIMBER[0]], [0.4, 0.12, TIMBER[2]]], { sides: 12, stuff: WOOD });
  for (let k = 0; k < 16; k++) {
    const [a, b] = [((k + 0.06) / 16) * TAU, ((k + 0.94) / 16) * TAU];
    const [p, q] = [(t) => [Math.cos(t) * 0.88, 10.2, Math.sin(t) * 0.88], (t) => [Math.cos(t) * 1.02, 11.35 + hash3(k, 1, 1, 628) * 0.07, Math.sin(t) * 1.02]];
    const inn = (v) => [v[0] * 0.95, v[1], v[2] * 0.95];
    K.hexa([p(a), p(b), inn(p(b)), inn(p(a)), q(a), q(b), inn(q(b)), inn(q(a))], worn(TIMBER[k % 3], k, 5), { stuff: WOOD, skip: 'n' });
  }
  for (const [y, r] of [[10.45, 0.92], [11.1, 1.0]]) K.turn([0, y, 0], 'y', [[r, -0.05], [r + 0.03, -0.05, IRON], [r + 0.03, 0.05, IRON], [r, 0.05, IRON]], { sides: 16, stuff: METAL });
  // The course: bellied toward the deck, holed, its foot gone to rags.
  const top = 8.44;
  const hang = (u, v) => {
    const t = clamp((top - v) / 6, 0, 1);
    return [u * (1 - 0.05 * t), v, 0.62 + Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.05)) * 0.95 * (1 - (u / 7.4) ** 2) + Math.sin(u * 2.3 + v * 0.35) * 0.06 * (0.4 + t) + Math.max(0, 3.6 - v) * Math.sin(u * 3.1) * 0.12];
  };
  const HOLES = [[-3.9, 6.6, 0.5, 0.75], [3.3, 7.2, 0.62, 0.34], [4.6, 4.9, 0.34, 0.8], [-2.8, 4.7, 0.26, 0.5], [2.1, 3.4, 0.4, 0.34], [-4.7, 4.1, 0.3, 0.55]];
  const foot = (u) => 2.7 + Math.sin(u * 0.9 + 1) * 0.45 - Math.abs((((u * 1.15 + Math.sin(u * 2.1) * 0.35) % 1) + 1) % 1 - 0.5) * 1.5 + Math.sin(u * 7.3) * 0.14 + (vnoise(u * 0.9 + 20, 3, 43) > 0.62 ? 0.7 : 0);
  const keep = (u, v) => {
    let d = Math.min(v - foot(u), top - v + 0.02, 5.55 - (top - v) * 0.05 + Math.sin(v * 2.6 + u) * 0.05 - Math.abs(u));
    for (const [x, y, a, b] of HOLES) { const q = Math.atan2(v - y, u - x); d = Math.min(d, (Math.hypot((u - x) / a, (v - y) / b) - 1 + Math.sin(q * 5 + x) * 0.16) * Math.min(a, b)); }
    // Two long tears up from the foot.
    for (const [x, h] of [[-1.55, 4.6], [3.75, 5.4]]) d = Math.min(d, Math.max(v - h, Math.abs(u - x - Math.sin(v * 3) * 0.07) - 0.12 * clamp((h - v) / 2, 0, 1)));
    return d;
  };
  painted(K, [-6.05, 0.75, 6.05, 8.45], 0.55, hang, keep, jollyRoger, (u) => shade(SAIL.sail, 0.9 + hash3(Math.floor(u / 1.1 + 9), 1, 1, 648) * 0.24), (u, v) => shade(BONE, 0.82 + vnoise(u, v, 45) * 0.26));
  // Teeth, a crack across the brow, and the lacing along the yard.
  for (let k = -2; k <= 2; k++) stroke(K, [[k * 0.2, 4.84], [k * 0.2, 4.5]], 0.04, (a, b) => go(hang(a, b), [0, 0, 1], 0.012), [0, 0, 1], 0x1c1b20, { stuff: CLOTH });
  stroke(K, [[0.3, 6.75], [0.18, 6.5], [0.34, 6.32], [0.24, 6.1]], (t) => 0.06 * (1 - t * 0.6), (a, b) => go(hang(a, b), [0, 0, 1], 0.012), [0, 0, 1], 0x1c1b20, { stuff: CLOTH });
  for (let k = 0; k < 14; k++) K.turn([-5.4 + k * 0.83, 8.62, 0.5], 'x', [[0.19, -0.025], [0.225, 0, ROPE], [0.19, 0.025, ROPE]], { sides: 7, stuff: SKIN.ROPE });
  // Shrouds down to the rails, rattled across.
  for (const s of [-1, 1]) {
    const L = [[[s * 0.35, 10.1, -0.1], [s * 6.5, 0.05, -1.0]], [[s * 0.35, 10.1, -0.25], [s * 5.6, 0.05, -1.5]]];
    for (const [a, b] of L) rope(K, a, b, 0, { r: 0.045, color: ROPE, sides: 5 });
    for (let k = 1; k < 19; k++) { const t = 0.2 + (k / 19) * 0.78; rope(K, lerp3(...L[0], t), lerp3(...L[1], t), 0.02 * t, { r: 0.022, color: shade(ROPE, 0.9), sides: 3, n: 1 }); }
    for (const [, b] of L) K.turn([b[0], 0.12, b[2]], [0, 0, 1], [[0, -0.06], [0.13, -0.06, TIMBER[1]], [0.16, 0, TIMBER[0]], [0.13, 0.06, TIMBER[0]], [0, 0.06, TIMBER[2]]], { sides: 8, stuff: WOOD });
  }
  K.in([0.1, 14.05, 0], Math.PI, () => flag(K, 0, 0, 0, 3.6, 0.95, RED[0], { fork: true, droop: 0.14 }));
  return pieces(K);
}

/** The mainmast's top where it came down: a length of mast, its crow's nest stove in, a heap of black sailcloth. */
export function buildFallenMast() {
  const [K] = trio(1729);
  K.foot = 0.9;
  const [y, z] = [0.42, -0.75];
  // The mast, snapped at one end, its bands still on it.
  K.turn([-3.9, y, z], 'x', [[0.44, 0], [0.45, 2.6, 0x5a4430], [0.42, 5.4, 0x64503a], [0.36, 7.9, 0x5a4430], [0.28, 8.0, 0x8f7048, END], [0, 8.05, 0x8f7048, END]], { sides: 11, stuff: ROUGH, grain: 'along' });
  for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; const p = [-3.9, y + Math.sin(a) * 0.33, z + Math.cos(a) * 0.33]; K.rod(go(p, [1, 0, 0], 0.1), [-3.98 - hash3(k, 1, 1, 629) * 0.5, p[1] + (hash3(k, 2, 1, 629) - 0.5) * 0.12, p[2]], [0.15, 0.015], FRESH[k % 3], { sides: 4, stuff: ROUGH, ends: '' }); }
  K.disc([-3.88, y, z], [-1, 0, 0], 0.42, FRESH[2], { sides: 11, stuff: END });
  for (const x of [-2.9, -0.6, 0.9, 3.4]) K.turn([x, y, z], 'x', [[0.36, -0.07], [0.475 - x * 0.012, -0.07, IRON], [0.475 - x * 0.012, 0.07, IRON], [0.36, 0.07, IRON]], { sides: 11, stuff: METAL });
  // The nest on its side, four of its staves gone.
  for (let k = 0; k < 15; k++) {
    if (k > 8 && k < 12) continue;
    const a = ((k + 0.5) / 15) * TAU;
    const [r0, r1] = [0.82, 0.96 + hash3(k, 3, 1, 629) * 0.05];
    const p = (r, x, o) => [x, y + Math.sin(a) * r + Math.cos(a) * o, z + Math.cos(a) * r - Math.sin(a) * o];
    if (p(r1, 0, 0)[1] < 0.02) continue;
    const e = 2.35 - (k % 4 === 1 ? 0.35 : 0);
    K.hexa([p(r0, 1.3, -0.16), p(r0, 1.3, 0.16), p(r0 - 0.06, 1.3, 0.16), p(r0 - 0.06, 1.3, -0.16), p(r1, e, -0.19), p(r1, e, 0.19), p(r1 - 0.06, e, 0.19), p(r1 - 0.06, e, -0.19)], worn(TIMBER[k % 3], k, 6), { stuff: WOOD, skip: 'n' });
  }
  K.turn([1.2, y, z], 'x', [[0.42, 0], [0.9, 0, TIMBER[0]], [0.9, 0.1, TIMBER[1]], [0.42, 0.1, TIMBER[2]]], { sides: 15, stuff: WOOD, from: 0, to: 1 });
  // The yard under its sail, one arm showing.
  spar(K, [-3.7, 0.3, 1.5], [1.7, 0.62, 0.75], 0.14, 0x5a4430);
  // The sail, thrown over it in folds.
  const h = (x, w) => {
    const r = Math.min(1, Math.hypot(x / 2.3, w / 1.32));
    const fold = Math.sin(x * 2.1 + w * 1.7 + Math.sin(w * 2) * 0.9) * 0.16 + Math.sin(x * 4.6 - w * 2.9 + 1) * 0.07;
    return Math.max(0.015, (1 - r * r) * (0.8 + fold * 1.6) + fold * 0.7 * r * (1 - r) + 0.03);
  };
  const [nu, nv] = [36, 9];
  K.cloth(nu, nv, (i, j) => { const [a, r] = [((i % nu) / nu) * TAU, (0.01 + (j / nv) * 0.99) ** 0.85]; const q = r * 1.12 * (1 + (j > 5 ? (j - 5) * 0.03 * (Math.sin(a * 7 + 1) + Math.sin(a * 4)) : 0)); const [x, w] = [Math.cos(a) * 2.32 * q, Math.sin(a) * 1.35 * q]; return [x - 1.05, h(x, w), w + 0.98]; }, (i) => shade(SAIL.sail, 0.88 + (Math.floor(i / 4) % 2) * 0.12), { out: UP, thin: 0 });
  K.line(Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * TAU; const q = 1.12 * (1 + 0.12 * (Math.sin(a * 7 + 1) + Math.sin(a * 4))); return [Math.cos(a) * 2.32 * q - 1.05, 0.045, Math.sin(a) * 1.35 * q + 0.98]; }), 0.035, ROPE, { sides: 3, ends: false });
  for (const [a, b, d] of [[[2.4, 0.86, -0.7], [4.1, 0.04, 1.6], 0.2], [[-2.9, 0.9, -0.8], [-4.1, 0.04, -2.1], 0.12]]) rope(K, a, b, d, { r: 0.04, color: ROPE });
  K.line(Array.from({ length: 22 }, (_, k) => [2.7 + Math.cos(k * 0.62) * (0.5 - k * 0.012), 0.05 + k * 0.004, 1.0 + Math.sin(k * 0.62) * (0.42 - k * 0.01)]), 0.04, (t, j) => shade(ROPE, j % 2 ? 1.1 : 0.85), { sides: 4 });
  for (const [k, x] of [-2.2, 0.2, 2.9].entries()) moss(K, [x, y + 0.4 - k * 0.015, z], [0.5 - k * 0.1, 0.24], k + 3);
  return pieces(K);
}

/* --------------------------------- the way up --------------------------------- */

/** The sprung planks of her waist: a deck's width of planking, laid flat here and tilted into a ramp when placed. */
export function buildRampSheet() {
  const [K] = trio(1733);
  K.foot = 1;
  const [w, n] = [8.5, 20];
  const wide = w / n;
  for (let i = 0; i < n; i++) {
    const a = -w / 2 + i * wide;
    const end = 10.5 + hash3(i, 0, 0, 631) * 0.9;
    let z = 0;
    for (let k = 0; z < end; k++) {
      let to = z + (k ? 4 : 2.2) + hash3(i, k, 1, 631) * 2.2;
      if (end - to < 1.2) to = end;
      const d = (q) => (hash3(i, k, q, 632) - 0.5) * 0.03;
      const p = (x, y, e) => [x, y - 0.02 + d(e), e ? to - 0.012 : z];
      K.next();
      K.of(WOOD, [0, 0, 1]);
      const [x0, x1] = [a + 0.012, a + wide - 0.012];
      K.hexa([p(x0, -0.07, 0), p(x1, -0.07, 0), p(x1, 0.012, 0), p(x0, 0.012, 0), p(x0, -0.07, 1), p(x1, -0.07, 1), p(x1, 0.012, 1), p(x0, 0.012, 1)], shade(any(DECK, i, k, 5), 0.8 + hash3(i, k, 6, 632) * 0.22), { skip: 'na', stuff: WOOD });
      z = to;
    }
    shards(K, [a + 0.03, -0.01, end - 0.01], [a + wide - 0.03, -0.01, end - 0.01], [0, -0.07, 0], [0, 0, 1], 0.35, i + 400);
  }
  // What it is nailed to, and battens across for a foothold.
  for (const x of [-w / 2 + 0.13, 0, w / 2 - 0.13]) K.bar([x, -0.2, 0.05], [x, -0.2, 9.4], 0.24, 0.24, TIMBER[1], { up: UP, stuff: ROUGH, skip: 'n', end: FRESH[2] });
  for (let k = 0; k < 8; k++) {
    const z = 1.0 + k * 1.24;
    const [a, b] = [-3.7 + hash3(k, 1, 1, 633) * 0.5, 3.7 - hash3(k, 2, 1, 633) * 0.5];
    K.bar([a, 0.022, z], [b, 0.022, z + (hash3(k, 3, 1, 633) - 0.5) * 0.14], 0.13, 0.05, worn(TIMBER[2], k, 7), { up: UP, stuff: ROUGH, skip: 'n' });
  }
  // A rope on posts down the high part of each side.
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.12);
    const P = [0.3, 1.8, 3.3, 4.8, 6.3];
    P.forEach((z, k) => {
      K.turn([x, -0.05, z], 'y', [[0.075, 0], [0.065, 0.92, TIMBER[0]], [0.09, 0.96, TIMBER[2]], [0.06, 1.08, TIMBER[2]], [0, 1.1, TIMBER[2]]], { sides: 7, stuff: WOOD });
      K.turn([x, 0.78, z], 'y', [[0.066, -0.05], [0.1, -0.02, ROPE], [0.1, 0.03, ROPE], [0.066, 0.06, ROPE]], { sides: 7, stuff: SKIN.ROPE });
      if (k) rope(K, [x, 0.79, P[k - 1]], [x, 0.79, z], 0.05, { r: 0.034, color: ROPE });
    });
    K.line([[x, 0.76, 6.3], [x + s * 0.03, 0.4, 6.42], [x, 0.06, 6.6], [x - s * 0.1, 0.03, 6.95]], 0.034, ROPE, { sides: 5 });
  }
  return pieces(K);
}

/** The heap of broken timber the ramp lies on, a hand under the planks all the way down. */
export function buildRampWedge() {
  const [K] = trio(1739);
  K.foot = 0.8;
  const [w, long] = [V.ramp.x1 - V.ramp.x0 + 2, V.ramp.z1 - V.ramp.z0];
  const top = (z) => coveRampY(V.ramp.z0 + z) - 0.3 - SHIP.y0;
  // Wide where the rail cells either side are shut, narrower once the ramp is low enough to step off.
  const edge = (z) => (coveRampY(V.ramp.z0 + z) > V.shallows + 1.1 ? 0.16 : 0.86);
  const tones = [HULL[2], DECK[2], TIMBER[0], TIMBER[2], HULL[1], TIMBER[3]];
  for (const s of [-1, 1]) {
    const x = (o) => (s < 0 ? o : w - o);
    // The dark between them.
    K.of(DARK).face([[x(0.62), 0, 0], [x(0.62), 0, 7], [x(0.62), top(7) - 0.3, 7], [x(0.62), top(0) - 0.3, 0]], [s, 0, 0], 0x120e10);
    K.of(DARK).face([[x(1.3), 0, 7], [x(1.3), 0, long], [x(1.3), 0.12, long], [x(1.3), top(7) - 0.3, 7]], [s, 0, 0], 0x120e10);
    K.of();
    // Timbers thrown down one on another, as far along as the ramp is over them.
    for (let r = 0; r * 0.29 < top(0) - 0.15; r++) {
      const y = 0.14 + r * 0.29;
      let z = -0.05 + hash3(r, s, 1, 634) * 0.2;
      for (let k = 0; k < 9; k++) {
        const len = 1.3 + hash3(r, k, s, 635) * 2.6;
        let to = z + len;
        while (to > z + 0.4 && top(to) < y + 0.1) to -= 0.2;
        if (to <= z + 0.45) break;
        const o = (q) => edge((z + to) / 2) + 0.14 + (hash3(r, k + q, s, 636) - 0.4) * 0.22;
        const c = hash3(r, k, s + 2, 637) > 0.9 ? RED[k % 3] : worn(tones[Math.floor(hash3(r, k, s, 637) * 6)], r, k);
        const t = 0.8 + hash3(r, k, s, 638) * 0.35;
        K.bar([x(o(0)), y, z], [x(o(1)), y + (hash3(r, k, s, 639) - 0.5) * 0.08, to], 0.36 * t, 0.29, c, { up: UP, stuff: ROUGH, skip: 'n', end: hash3(k, r, s, 640) > 0.6 ? FRESH[k % 3] : null });
        z = to + 0.03 + hash3(r, k, s, 641) * 0.16;
        if (z > long - 0.3) break;
      }
    }
    // Ends of ribs and planks sticking out through the heap.
    for (let k = 0; k < 8; k++) {
      const z = 0.5 + k * 1.12 + hash3(k, s, 1, 642) * 0.5;
      const y = top(z) * (0.3 + hash3(k, s, 2, 642) * 0.5);
      const e = edge(z);
      const a = [x(e + 0.5), y, z];
      const f = unit([-1 * (s < 0 ? 1 : -1), 0.25 + hash3(k, s, 3, 642) * 0.7, (hash3(k, s, 4, 642) - 0.5) * 1.4]);
      const b = go(a, f, Math.min(0.62, (e + 0.36) / Math.abs(f[0])));
      K.bar(a, b, 0.24, 0.11, worn(tones[k % 6], k, 9), { up: UP, stuff: ROUGH, skip: 'n' });
      const [u] = [unit(cross(f, UP))];
      shards(K, go(b, u, -0.11), go(b, u, 0.11), [0, -0.1, 0], f, 0.3, k + 430 + s);
    }
    // Two boards fallen against it, and stones washed to its foot.
    for (const [z, l] of [[2.1, 1.7], [4.9, 1.1]]) K.bar([x(0.04), 0, z], [x(0.3), Math.min(l, top(z) - 0.1), z + 0.5], 0.3, 0.06, worn(DECK[2], z, 3), { up: [s, 0, 0], stuff: ROUGH, skip: 'n', end: FRESH[1] });
    for (let k = 0; k < 7; k++) { const z = 0.8 + k * 1.55; K.chunk([x(edge(z) + 0.2), 0.02, z], [0.24 + hash3(k, s, 5, 642) * 0.16, 0.2, 0.26], shade(0x4a4e58, 0.85 + hash3(k, s, 6, 642) * 0.3), { n: 8, seed: k + (s > 0 ? 9 : 0), stuff: SKIN.STONE }); }
    for (let k = 0; k < 3; k++) weed(K, [x(0.12), 1.1 - k * 0.2, 1.4 + k * 2.2], { n: 4, len: 0.8, w: 0.1, wide: 0.7, side: [0, 0, 1], out: [s, 0, 0], seed: 90 + k, tones: SLIME });
  }
  // The foot of it: butts of timber side by side under the last of the planks.
  for (let k = 0; k < 13; k++) K.bar([1.15 + k * 0.64, 0.14, long - 1.6], [1.1 + k * 0.65, 0.13, long + 0.02 + hash3(k, 7, 1, 642) * 0.35], 0.5, 0.26, worn(tones[k % 6], k, 11), { up: UP, stuff: ROUGH, skip: 'na', end: k % 3 ? null : FRESH[k % 3] });
  return pieces(K);
}

/* --------------------------------- her bow --------------------------------- */

/** Her bow, torn off and thrown on its side in the shallows: the stem, a stump of bowsprit, a few strakes of side. */
export function buildBrokenBow() {
  const [K] = trio(1741);
  K.foot = 1;
  K.in([0, -0.5, -5], 0, () => bow(K));
  return pieces(K);
}
function bow(K) {
  const [L, rows] = [9.6, 11];
  const [low, high] = [(u) => 2.5 * u * u, (u) => 5.05 + 0.55 * u * u];
  const at = (u, v, s, out = 0) => {
    const [a, b] = [low(u), high(u)];
    const w = 4.2 * (1 - u ** 1.9) * (1 - Math.max(0, 1 - v) ** 2.6) ** 0.62;
    return [s * (Math.max(0.06, w) + out), a + (b - a) * v, u * L + 0.35 * u * v];
  };
  const face = (P, s, c, o) => K.face(P, [s, -0.2, 0.25], c, o);
  for (const s of [-1, 1]) for (let r = 0; r < rows; r++) {
    const [v0, v1] = [r / rows, (r + 1) / rows];
    const key = r + (s > 0 ? 20 : 0);
    const from = 0.01 + hash3(key, 0, 0, 643) * 0.17;
    const kind = r === 4 || r === 7 ? 'wale' : r === 8 ? 'gold' : r > 8 ? 'red' : '';
    const out = kind === 'wale' ? 0.08 : kind === 'gold' ? 0.09 : 0;
    const cuts = [from, 0.36 + hash3(key, 1, 0, 643) * 0.16, 0.72 + hash3(key, 2, 0, 643) * 0.1, 1];
    for (let k = 1; k < cuts.length; k++) {
      // A strake or two stove in, the ribs behind it bare.
      if ((r === 5 && k === 2 && s > 0) || (r === 3 && k === 1 && s < 0) || (r === 6 && k === 1 && s > 0)) continue;
      const c = kind === 'wale' ? WALE : kind === 'gold' ? GOLD : kind === 'red' ? RED[(k + r) % 3] : r < 3 ? mix(any(HULL, key, k, 2), SLIME[(k + r) % 3], 0.45) : worn(any(HULL, key, k, 2), k, r);
      K.next();
      K.of(kind === 'gold' ? BRASS : WOOD, [0, 0, 1]);
      const n = Math.max(1, Math.round((cuts[k] - cuts[k - 1]) / 0.12));
      for (let i = 0; i < n; i++) {
        const [a, b] = [cuts[k - 1] + ((cuts[k] - cuts[k - 1]) * i) / n, cuts[k - 1] + ((cuts[k] - cuts[k - 1]) * (i + 1)) / n];
        const rims = [-1, i === n - 1 ? -1 : 0, -1, i ? 0 : -1];
        face([at(a, v0, s, out), at(b, v0, s, out), at(b, v1, s, out), at(a, v1, s, out)], s, c, { rims });
        K.face([at(a, v0, s, -0.13), at(b, v0, s, -0.13), at(b, v1, s, -0.13), at(a, v1, s, -0.13)], [-s, 0.2, -0.25], shade(kind ? TIMBER[1] : c, 0.72), { rims, stuff: WOOD });
        if (out) K.face([at(a, v1, s, out), at(b, v1, s, out), at(b, v1, s), at(a, v1, s)], UP, shade(c, 1.15));
      }
      K.of();
    }
    const [p, q] = [at(from, v0 + 0.01, s, out), at(from, v1 - 0.01, s, out)];
    shards(K, p, q, [-s * 0.13, 0, 0], [0, 0, -1], 0.35 + hash3(key, 4, 0, 643) * 0.6, key + 500);
  }
  // The rail over the bulwark.
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) {
    const p = (u) => go(at(u, 1, s, -0.06), UP, 0.06);
    K.bar(p(0.08 + k * 0.152), p(0.08 + (k + 1) * 0.152), 0.32, 0.12, worn(TIMBER[1], k, s), { up: UP, stuff: WOOD });
  }
  // Ribs inside, standing out at the break; a deck beam or two, and the boards still on them.
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
    const u = 0.03 + i * 0.145;
    const top = i ? 1.02 : 1.1 + hash3(i, s, 1, 644) * 0.12;
    const n = 6;
    for (let k = 0; k < n; k++) K.bar(at(u, 0.04 + ((top - 0.04) * k) / n, s, -0.27), at(u, 0.04 + ((top - 0.04) * (k + 1)) / n, s, -0.27), 0.24, 0.24, worn(TIMBER[i % 2], i, k), { up: [0, 0, 1], stuff: ROUGH, skip: k === n - 1 ? 'n' : 'nf', end: FRESH[2] });
    if (i) continue;
    const e = at(u, top, s, -0.27);
    shards(K, go(e, [1, 0, 0], -0.12), go(e, [1, 0, 0], 0.12), [0, 0, -0.2], UP, 0.6, 560 + s);
  }
  const deck = (u) => at(u, 0.8, 1, -0.3)[0];
  const dy = (u) => at(u, 0.8, 1)[1];
  for (const u of [0.12, 0.3, 0.48, 0.66]) K.bar([-deck(u), dy(u) - 0.18, u * L], [deck(u), dy(u) - 0.18, u * L], 0.22, 0.22, TIMBER[0], { up: UP, stuff: ROUGH, skip: 'nf' });
  for (let i = -9; i < 9; i++) {
    const x = i * 0.42;
    let b = 0.86;
    while (b > 0.1 && deck(b) < Math.max(Math.abs(x), Math.abs(x + 0.42))) b -= 0.03;
    const a = 0.08 + hash3(i, 1, 0, 645) * 0.24;
    if (b - a < 0.12 || hash3(i, 2, 0, 645) > 0.86) continue;
    K.bar([x + 0.21, dy(a) - 0.03, a * L], [x + 0.21, dy(b) - 0.03, b * L], 0.4, 0.06, worn(any(DECK, i, 1, 4), i, 4), { up: UP, stuff: WOOD });
    shards(K, [x + 0.03, dy(a), a * L], [x + 0.39, dy(a), a * L], [0, -0.06, 0], [0, 0, -1], 0.4, i + 540);
  }
  // The stem, the knee of the head, and the bowsprit's stump.
  const stem = [0.1, 0.28, 0.46, 0.64, 0.8, 0.92].map((u) => [0, low(u) - 0.06, u * L]).concat(Array.from({ length: 6 }, (_, k) => [0, 2.5 + k * 0.76, L + 0.05 + 0.33 * (k / 5) + (k ? 0.12 : 0)]));
  for (let k = 1; k < stem.length; k++) K.bar(stem[k - 1], stem[k], 0.34, 0.4, worn(TIMBER[1], k, 13), { up: [1, 0, 0], stuff: ROUGH, skip: 'nf' });
  K.face([[-0.17, 6.3, 9.9], [0.17, 6.3, 9.9], [0.17, 6.3, 10.3], [-0.17, 6.3, 10.3]], UP, TIMBER[2], { stuff: END });
  const [b0, b1] = [[0, 5.55, 8.6], [0, 7.55, 13.1]];
  const f = unit(sub(b1, b0));
  K.turn(b0, f, [[0.3, 0], [0.3, 2, 0x5a4430], [0.26, 4.9, 0x64503a]], { sides: 9, stuff: ROUGH, grain: 'along' });
  K.disc(go(b0, f, 4.9), f, 0.26, FRESH[2], { sides: 9, stuff: END });
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; const o = go(go(go(b0, f, 4.7), [1, 0, 0], Math.cos(a) * 0.18), UP, Math.sin(a) * 0.18); K.rod(o, go(o, f, 0.4 + hash3(k, 1, 0, 646) * 0.5), [0.11, 0.012], FRESH[k % 3], { sides: 4, stuff: ROUGH, ends: '' }); }
  for (const t of [1.7, 3.2, 4.3]) K.turn(go(b0, f, t), f, [[0.26, -0.07], [0.325, -0.07, IRON], [0.325, 0.07, IRON], [0.26, 0.07, IRON]], { sides: 9, stuff: METAL });
  rope(K, go(b0, f, 3.3), [0.5, 5.2, 9.1], 0.5, { r: 0.05, color: ROPE });
  K.line([go(b0, f, 4.3), go(go(b0, f, 4.35), UP, -0.7), go(go(b0, f, 4.5), UP, -1.6), go(go(b0, f, 4.3), UP, -2.3)], 0.045, ROPE, { sides: 5 });
  // Her figurehead: a drowned queen in gilt, a skull held out before her.
  K.of(BRASS);
  const body = [[0, 3.55, 9.75], [0, 3.95, 10.02], [0, 4.35, 10.2], [0, 4.75, 10.3], [0, 5.02, 10.42], [0, 5.18, 10.46]];
  K.line(body, (t) => [0.1, 0.27, 0.3, 0.2, 0.27, 0.1][Math.round(t * 5)], (t) => (t < 0.55 ? GILT[1] : GILT[0]), { sides: 8, stuff: BRASS });
  for (let k = 0; k < 6; k++) K.line([[Math.sin(k - 2.5) * 0.18, 4.4, 10.3 + Math.cos(k - 2.5) * 0.12], [Math.sin(k - 2.5) * 0.3, 3.9, 10.05 + Math.cos(k - 2.5) * 0.18], [Math.sin(k - 2.5) * 0.12, 3.35 + (k % 2) * 0.12, 9.72]], 0.045, GILT[k % 2 ? 2 : 1], { sides: 4, stuff: BRASS });
  K.orb([0, 5.4, 10.52], [0.17, 0.21, 0.19], GILT[2], { rows: 5, sides: 8, stuff: BRASS });
  for (let k = 0; k < 7; k++) { const a = (k / 6 - 0.5) * 4; K.line([[Math.sin(a) * 0.13, 5.55, 10.42 - Math.cos(a) * 0.08], [Math.sin(a) * 0.3, 5.3, 10.28], [Math.sin(a) * 0.34, 4.95 - (k % 2) * 0.2, 10.12]], (t) => 0.06 * (1 - t * 0.7), GILT[k % 2], { sides: 4, stuff: BRASS }); }
  for (const s of [-1, 1]) K.line([[s * 0.24, 5.0, 10.42], [s * 0.36, 4.76, 10.62], [s * 0.1, 4.82, 10.88]], (t) => 0.075 - t * 0.02, GILT[0], { sides: 5, stuff: BRASS });
  K.of();
  deathHead(K, [0, 4.98, 11.0], 0.16, 0, BONE);
  // Weed and shells on what lay in the water.
  for (let k = 0; k < 7; k++) for (const s of [-1, 1]) weed(K, at(0.12 + k * 0.12, 0.34, s, 0.05), { n: 4, len: 0.7, w: 0.1, wide: 0.7, side: [0, 0, 1], out: [s, 0, 0], seed: 100 + k + s, tones: SLIME });
  crust(K, (a, b) => { const s = a > 0.5 ? 1 : -1; const [u, v] = [0.1 + ((a * 2) % 1) * 0.75, 0.12 + b * 0.24]; return [at(u, v, s, 0.005), [s, -0.4, 0.2]]; }, 40, 0.08, 9);
}

/* --------------------------------- his gold --------------------------------- */

/** A heap of the Pirate King's gold: coins, a few gems and a crown, some of it catching the light. */
export function buildGoldHeap(seed) {
  const [K, G] = trio(seed * 3 + 1);
  K.foot = 0.85;
  const r = (k, i) => hash3(k, i, seed, 647);
  const gold = [0xe8b830, 0xf2c844, 0xc8941e, 0xd8a62a];
  // The slope of it: two or three heaps run into one, coins slid down all round.
  const tops = [[0, 0, 0.8, 1.22], [0.42 * Math.cos(seed), 0.42 * Math.sin(seed), 0.62, 0.92], [-0.55 * Math.cos(seed + 0.8), -0.5 * Math.sin(seed + 0.8), 0.45, 0.8]];
  const h = (x, z) => Math.max(0, ...tops.map(([a, b, y, w]) => y * (1 - (Math.hypot(x - a, z - b) / w) ** 1.5))) + 0.014 * Math.sin(x * 21 + z * 13) * Math.sin(z * 19 - x * 7);
  const [nu, nv] = [24, 7];
  K.cloth(nu, nv, (i, j) => { const a = ((i % nu) / nu) * TAU; const q = (0.01 + (j / nv) * 0.99) * (1.16 + 0.1 * Math.sin(a * 3 + seed)); const [x, z] = [Math.cos(a) * q, Math.sin(a) * q]; return [x, j === nv ? 0 : Math.max(0.004, h(x, z) - 0.02), z]; }, 0xb58722, { out: UP, thin: 0, stuff: BRASS });
  const lean = (x, z) => unit([h(x - 0.05, z) - h(x + 0.05, z), 0.1, h(x, z - 0.05) - h(x, z + 0.05)]);
  // Coins lying every way on it, each with the edge that shows.
  const coin = (p, n, w, c, k) => {
    const u = unit(cross(n, [Math.sin(k), 0.1, Math.cos(k)]));
    const v = cross(n, u);
    const down = unit([p[0], 0, p[2]]);
    const P = Array.from({ length: 7 }, (_, i) => go(go(p, u, Math.cos((i / 7) * TAU) * w), v, Math.sin((i / 7) * TAU) * w));
    const T = P.map((q) => go(q, n, 0.016));
    K.next();
    K.of(BRASS).face(T, n, c);
    for (let i = 0; i < 7; i++) {
      const o = sub(lerp3(P[i], P[(i + 1) % 7], 0.5), p);
      if (o[0] * down[0] + o[1] * 0.5 + o[2] * down[2] > 0) K.face([P[i], P[(i + 1) % 7], T[(i + 1) % 7], T[i]], o, shade(c, 0.7));
    }
    K.of();
  };
  const N = 236;
  for (let k = 0; k < N; k++) {
    const a = k * 2.39996 + r(k, 1) * 0.6;
    const q = Math.sqrt((k + 0.5) / N) * 1.36;
    const [x, z] = [Math.cos(a) * q, Math.sin(a) * q];
    const n = unit(go(lean(x, z), [Math.cos(k * 2.1), 0, Math.sin(k * 2.1)], q > 1.2 ? 0.08 : 0.06 + r(k, 2) * 0.6));
    coin([x, Math.max(0.002, h(x, z)) + 0.004, z], n, 0.076 + r(k, 3) * 0.034, shade(gold[k % 4], 0.94 + r(k, 4) * 0.18), k);
  }
  // Bars, a goblet on its side, a string of pearls, cut stones.
  for (let k = 0; k < 3; k++) {
    const a = seed + k * 2.2;
    const [x, z] = [Math.cos(a) * 0.72, Math.sin(a) * 0.72];
    K.in([x, h(x, z) + 0.02, z], { yaw: a * 1.7, pitch: 0.3 - k * 0.2 }, () => K.hexa([[-0.17, 0, -0.08], [-0.17, 0, 0.08], [-0.14, 0.09, 0.05], [-0.14, 0.09, -0.05], [0.17, 0, -0.08], [0.17, 0, 0.08], [0.14, 0.09, 0.05], [0.14, 0.09, -0.05]], gold[k % 2], { stuff: BRASS, skip: 'd' }));
  }
  {
    const [x, z] = [Math.cos(seed + 1.1) * 0.86, Math.sin(seed + 1.1) * 0.86];
    K.in([x, h(x, z) + 0.12, z], { yaw: seed, roll: 1.15 }, () => K.turn([0, 0, 0], 'y', [[0.1, 0], [0.1, 0.02, gold[1]], [0.025, 0.06, gold[0]], [0.04, 0.12, gold[1]], [0.025, 0.17, gold[0]], [0.1, 0.24, gold[0]], [0.12, 0.38, gold[1]], [0.1, 0.38, gold[1]], [0.08, 0.27, 0x8a6418], [0, 0.25, 0x6a4a14]], { sides: 8, stuff: BRASS }));
  }
  for (let k = 0; k < 11; k++) { const t = k / 10; const a = seed + 3.4 + t * 1.3; const q = 0.6 + Math.sin(t * 6) * 0.12; const [x, z] = [Math.cos(a) * q, Math.sin(a) * q]; K.orb([x, h(x, z) + 0.035, z], 0.03, 0xf0e8da, { rows: 3, sides: 5, stuff: SKIN.BONE }); }
  const STONES = [0xe8303e, 0x38b8e8, 0x4ad87a, 0xb050e0];
  for (let k = 0; k < 7; k++) {
    const a = k * 0.9 + seed * 1.3;
    const q = 0.25 + r(k, 5) * 0.8;
    const [x, z] = [Math.cos(a) * q, Math.sin(a) * q];
    const w = 0.055 + r(k, 6) * 0.03;
    const c = STONES[(k + seed) % 4];
    K.turn([x, h(x, z) + w * 0.6, z], unit([Math.cos(k * 2) * 0.5, 1, Math.sin(k * 2) * 0.5]), [[0, -w], [w, w * 0.1, shade(c, 0.8)], [w * 0.62, w * 0.6, c], [0, w * 0.62, shade(c, 1.25)]], { sides: 6, stuff: SKIN.ICE, smooth: false });
  }
  // A crown, tipped on the top of it.
  K.in([tops[0][0] - 0.05, h(0, 0) - 0.02, 0.06], { yaw: seed, roll: 0.3, pitch: 0.16 }, () => {
    K.turn([0, 0, 0], 'y', [[0.19, 0], [0.2, 0.08, gold[1]], [0.18, 0.08, gold[1]], [0.17, 0, 0x8a6418]], { sides: 10, stuff: BRASS, smooth: false });
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU;
      const p = (t, w, y) => [Math.cos(t) * w, y, Math.sin(t) * w];
      const P = [p(a - 0.36, 0.196, 0.075), p(a + 0.36, 0.196, 0.075), p(a, 0.215, 0.2)];
      K.next();
      K.of(BRASS);
      K.face(P, p(a, 1, 0), gold[1]);
      K.face(P, p(a, -1, 0), 0xa87a20);
      K.orb(p(a, 0.215, 0.21), 0.024, STONES[k % 2], { rows: 2, sides: 5, stuff: SKIN.ICE });
      K.of();
    }
  });
  // Where the lamps catch it.
  for (let k = 0; k < 9; k++) {
    const [a, q] = [k * 2.4 + seed, 0.15 + r(k, 7) * 0.95];
    const [x, z] = [Math.cos(a) * q, Math.sin(a) * q];
    const s = 0.024 + r(k, 8) * 0.014;
    G.turn([x, h(x, z) + 0.05, z], 'y', [[0, -s * 1.5], [s * 0.6, 0, 0xffe27a], [0, s * 1.5, 0xfff2b8]], { sides: 4 });
  }
  return pieces(K, G);
}
