import * as THREE from 'three';
import { hash3 } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { instantiate } from './beastKit.js';
import { GLOW } from './piratePaint.js';
import { both, carveForm, ell, formKind, hoop, horn, lathe, links, path, slab, sleeves, toneAt, vnoise, web } from './giantForm.js';
import { BELL as C } from '../data/bellwarden.js';

/**
 * Bellwarden, the Drowned Belfry, carved with src/entities/giantForm.js. +z is forward, +y is up, x > 0 is the creature's
 * left. A design unit is S metres; the game scales the whole model up (BELLWARDEN_SCALE). The Shellscuttlers of its sea
 * cave are in src/entities/shellscuttlerForm.js.
 *
 * Bellwarden is a hermit crab that has taken a sunken stone bell tower for its shell. The tower leans back over it: a
 * barnacled plinth, buttressed ashlar with leaded windows glowing sea-green, the dial of its drowned clock, an open
 * stage where a verdigris bell swings, corner pinnacles and the stump of a broken spire. Kelp, a net, a chain and an
 * anchor hang off it, coral has taken root in it, and candles still burn on its ledges. Out of the doorway comes the
 * crab: coral-red armour edged in bone, one huge crusher claw (its left) and one long cutting claw (its right).
 */
const S = 0.05;
/** How much bigger than its model it is drawn. */
export const BELLWARDEN_SCALE = 1.8;

/* ------------------------------------------------------------ colours, dark to light ------------------------------------------------------------ */

const STONE = [0x20282a, C.stoneLo, 0x48544f, C.stone, C.stoneMid, C.stoneHi, 0xb0bcae];
const SLATE = [0x152a30, 0x1e3c44, 0x2a525a, 0x3a6c70, 0x568c8a];
const CRUST = [0x6e6654, C.barnacleLo, C.barnacle, C.barnacleHi];
const WEED = [0x1c3014, C.kelpLo, C.kelp, C.kelpHi];
const VERDI = [0x15443c, C.verdiLo, C.verdi, 0x5cbea2, C.verdiHi];
const BRONZE = [0x402812, C.bronzeLo, C.bronze, C.bronzeHi, 0xf4cf8a];
const CORAL = [0x3a0f0c, 0x5a1812, C.coralLo, 0x992e1e, C.coral, C.coralMid, C.coralHi, 0xf9a274];
const BONE = [0x74664c, C.boneLo, 0xc6b896, C.bone, C.boneHi];
const JOINT = [0x241e42, 0x3c3364, 0x5c4d8a, 0x8674b0];
const SOFT = [0x6e3a34, 0x96584a, 0xb97562, 0xd89a82];
const IRON = [0x1e1e1e, C.iron, 0x56524e, 0x77706a];
const TIMBER = [0x22160e, 0x3a2718, 0x553a24, 0x745334];
const ROPE = [0x3c301e, C.ropeLo, C.rope, 0xb09a6c];
const WAX = [0x9a8f6c, 0xcfc49a, 0xf0e8c8];
const REEF = [[0x7a2440, 0xb83e62, 0xe8718a, 0xffb4b8], [0x3c2a78, 0x5e48ac, 0x8e78d8, 0xc6b8f8], [0x8a3c10, 0xc8641c, 0xf09a3a, 0xffd07a]];
const SEA = [C.glowLo, C.glow, C.glowHi].map((c) => c | GLOW);
const GLINT = C.eyeHi | GLOW;

const frac = (v) => v - Math.floor(v);
const h1 = (i, s) => hash3(i, 3, 1, s);

/* ------------------------------------------------------------ what they are made of ------------------------------------------------------------ */

const verdigris = (q, more = 0) => toneAt(VERDI, 0.44 + q.ny * 0.24 + more + (vnoise(q.x * 0.6, q.y * 0.16, q.z * 0.6, 701) - 0.5) * 0.5);
const bronze = (q, more = 0) => (vnoise(q.x * 0.36, q.y * 0.36, q.z * 0.36, 702) > 0.64 ? verdigris(q) : toneAt(BRONZE, 0.5 + q.ny * 0.3 - q.crease * 0.16 + more));
const iron = (q) => (vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 703) > 0.58 ? C.rust : toneAt(IRON, 0.46 + q.ny * 0.4));
const weed = (q) => toneAt(WEED, 0.4 + q.ny * 0.2 + (vnoise(q.x * 0.6, q.y * 0.24, q.z * 0.6, 704) - 0.5) * 0.7);
/** Crab armour: one deep polish, darker in broad patches, brighter where it turns to the light. */
const armour = (q, more = 0) => toneAt(CORAL, 0.5 + q.ny * 0.24 + q.nz * 0.04 - q.crease * 0.24 + more + (vnoise(q.x * 0.22, q.y * 0.22, q.z * 0.22, 705) - 0.5) * 0.46);
const bone = (q, more = 0) => toneAt(BONE, 0.56 + q.ny * 0.24 - q.crease * 0.26 + more + (vnoise(q.x * 0.3, q.y * 0.3, q.z * 0.3, 706) - 0.5) * 0.3);

/** Paint for the crab's own body and for what has grown on it or been left on it. */
function crab(q) {
  const { x, y, z } = q;
  switch (q.tag) {
    case 'sleeve': {
      // Each length of armour ends in a rim of bone; the skin between them is violet.
      const down = q.shape.along(x, y, z);
      if (down > 0.9995) return JOINT[1];
      const f = frac(down * q.shape.n);
      return f > 0.86 ? bone(q, f > 0.94 ? 0.2 : 0) : f < 0.09 ? JOINT[1] : armour(q, (f - 0.5) * 0.16);
    }
    case 'bone': return bone(q);
    case 'joint': return toneAt(JOINT, 0.5 + q.ny * 0.4 - q.crease * 0.3);
    case 'soft': return frac(q.shape.along(x, y, z) * q.shape.n) < 0.16 ? SOFT[0] : toneAt(SOFT, 0.5 + q.ny * 0.4);
    case 'spine': {
      const t = q.shape.along(x, y, z);
      return t > 0.55 ? toneAt(BONE, 0.3 + t * 0.7) : t < 0.16 ? CORAL[2] : armour(q, 0.16);
    }
    case 'knob': return toneAt(CORAL, 0.76 + q.ny * 0.24);
    case 'talon': {
      const t = q.shape.along(x, y, z);
      return t < 0.24 ? armour(q) : t < 0.32 ? CORAL[2] : toneAt(BONE, 0.24 + t * 0.66 + q.ny * 0.14);
    }
    case 'tooth': return toneAt(BONE, 0.7 + q.ny * 0.3);
    case 'bristle': return q.shape.along(x, y, z) > 0.6 ? BONE[1] : CORAL[1];
    case 'feeler': return frac(q.shape.along(x, y, z) * 13) < 0.26 ? BONE[2] : CORAL[q.shape.along(x, y, z) > 0.5 ? 6 : 5];
    case 'crust': {
      // A barnacle: a ribbed cone with a dark mouth.
      const t = q.shape.along(x, y, z);
      return t > 0.97 && q.d < -0.1 ? CRUST[0] : toneAt(CRUST, 0.3 + t * 0.6 + (h1(Math.floor(Math.atan2(x - q.shape.at[0], z - q.shape.at[2]) * 2.4), 707) - 0.5) * 0.4);
    }
    case 'star': return q.shape.along(x, y, z) < 0.86 && vnoise(x * 1.6, y * 1.6, z * 1.6, 708) > 0.66 ? CORAL[7] : C.starfish;
    case 'chain': return iron(q);
    case 'bronze': return bronze(q);
    case 'weed': return weed(q);
    case 'kelp': {
      const { s, t } = q.shape.at(x, y, z);
      return Math.abs(s - 0.5) < 0.14 ? WEED[1] : toneAt(WEED, 0.36 + t * 0.5 + (vnoise(y * 0.4, x + z, 1, 709) - 0.5) * 0.3);
    }
    case 'reef': {
      const t = q.shape.along(x, y, z);
      return REEF[q.shape.hue][t > 0.86 ? 3 : t > 0.5 ? 2 : q.ny > 0.2 ? 2 : t > 0.2 ? 1 : 0];
    }
    case 'rope': return frac((x + y + z) * 0.4) < 0.3 ? ROPE[1] : ROPE[2];
    case 'cork': return toneAt(TIMBER, 0.8 + q.ny * 0.3);
    case 'wax': return toneAt(WAX, 0.4 + q.ny * 0.5);
    case 'flame': return SEA[q.shape.along(x, y, z) > 0.6 ? 1 : 2];
    case 'timber': return toneAt(TIMBER, 0.44 + q.ny * 0.24 + (vnoise(x * 0.8, y * 0.18, z * 0.8, 710) - 0.5) * 0.7);
    case 'feather': return q.shape.along(x, y, z) > 0.8 ? 0x5a5a5a : C.feather;
    default: return armour(q);
  }
}
const paint = (q) => (q.d > 0 ? 0 : crab(q));

/* ------------------------------------------------------------ what the sea has left on them ------------------------------------------------------------ */

function barnacle(p, n, r) {
  const s = path('crust', [p, [p[0] + n[0] * r * 1.2, p[1] + n[1] * r * 1.2, p[2] + n[2] * r * 1.2]], r, r * 0.42, { hard: true });
  s.at = p;
  return s;
}
/** A strand of kelp hanging from `p` against a face, `len` long, swaying to one side. */
function kelp([x, y, z], len, wide, [ax, az], sway) {
  const pt = (a, down, out = 0) => [x + ax * a + az * out, y - down, z + az * a + Math.abs(ax) * Math.sign(z || 1) * out];
  return [
    web('kelp', pt(-wide / 2, 0), pt(-wide / 2 + sway, len * 0.55, 0.5), pt(wide / 2, 0), pt(wide / 2 + sway, len * 0.5, 0.5), 0.5, { dip: 0 }),
    web('kelp', pt(-wide * 0.45 + sway, len * 0.5, 0.5), pt(-wide * 0.2 + sway * 0.5, len, 0.9), pt(wide * 0.45 + sway, len * 0.48, 0.5), pt(wide * 0.16 + sway * 0.5, len * 0.94, 0.9), 0.46, { dip: -0.2 }),
  ];
}
/** A bush of coral rooted at `p`, growing along `d`. */
function reef(p, d, size, hue, seed) {
  return Array.from({ length: 6 }, (_, i) => {
    const a = i * 1.05 + seed;
    const w = i ? 0.75 : 0.1;
    const way = [d[0] + Math.cos(a) * w * (1 - Math.abs(d[0])), d[1] + (d[1] ? 0 : 0.5) + Math.sin(a * 1.7) * 0.2, d[2] + Math.sin(a) * w * (1 - Math.abs(d[2]))];
    const s = horn('reef', p, way, size * (0.7 + h1(i + seed * 7, 711) * 0.5), size * 0.17 + 0.24, [0, size * 0.22, 0]);
    s.hue = hue;
    return s;
  });
}
/** A starfish lying on a face whose plane is given by two ways across it. */
const starfish = (p, u, v, r, turn) => Array.from({ length: 5 }, (_, i) => {
  const a = turn + (i / 5) * Math.PI * 2;
  return path('star', [p, p.map((c, k) => c + (u[k] * Math.cos(a) + v[k] * Math.sin(a)) * r)], r * 0.32, r * 0.13, { hard: true });
});
const candle = (p, len) => [path('wax', [p, [p[0], p[1] + len, p[2]]], 0.95, 0.85, { hard: true }), ell('wax', p, [1.5, 0.8, 1.5], { hard: true }), path('flame', [[p[0], p[1] + len + 0.7, p[2]], [p[0], p[1] + len + 2.9, p[2]]], 0.75, 0.25, { hard: true })];

/* ------------------------------------------------------------ the tower ------------------------------------------------------------ */

/** The tower stands at O leaning back by `tilt`. It is carved upright, its courses true, and the finished shell leans. */
const TOWER = { y: 20, z: -12, tilt: 0.3 };
const CT = Math.cos(TOWER.tilt);
const ST = Math.sin(TOWER.tilt);
/** A point of the upright tower (across, up, out of its front) in the crab's own space. */
const tw = (lx, v, w) => [lx, TOWER.y + v * CT + w * ST, TOWER.z - v * ST + w * CT];
const FOOT = -3;
const EAVES = 64.5;
const BELL_TOP = 58.6;
const BELL_LIP = 45.2;

const halfAt = (v) => (v < -0.6 ? 17.4 : v < 2.4 ? 16.7 : v < 5 ? 16 : v < 7 ? 15.4 : v < 40 ? 14.3 - (v - 7) * 0.014 : v < 41 ? 15 : v < 42.6 ? 15.9 : v < 60 ? 13.6 : v < 61.6 ? 14.4 : v < 62.6 ? 15.4 : 16.6);
/** How far outside a pointed arch a point of the wall is: centre `c`, half width `hw`, sill `v0`, point `v1`. */
function archD(lat, v, c, hw, v0, v1) {
  const d = Math.abs(lat - c);
  const spring = v1 - hw * 1.35;
  if (v < spring) return Math.max(d - hw, v0 - v);
  const r = hw * 1.7;
  const k = Math.sqrt(r * r - (r - hw) ** 2) / (v1 - spring);
  return Math.hypot(d + r - hw, (v - spring) * k) - r;
}
/** The lancets: per face (0 front, 1 left, 2 back, 3 right), [centre, half width, sill, point]. */
const LANCETS = [[], [[-5.4, 2.7, 12, 28], [5.4, 2.7, 12, 28], [0, 2.6, 29.4, 38]], [[-5.6, 2.8, 11, 32], [5.6, 2.8, 11, 32]], [[-5.4, 2.7, 12, 28], [5.4, 2.7, 12, 28], [0, 2.6, 29.4, 38]]];
const DIAL = { v: 32, r: 7 };
const DOOR = [[12.4, 1.5], [11.3, 3], [10.2, 9]];
const doorD = (lat, v, hw) => archD(lat, v, 0, hw, -9, 22 + (hw - 10.2) * 1.2);

function masonry() {
  const s = { face: 0, lat: 0, dep: 0, open: 9, kind: '' };
  const read = (x, v, w) => {
    const ax = Math.abs(x);
    const aw = Math.abs(w);
    const m = Math.max(ax, aw);
    const side = ax > aw;
    s.face = side ? (x > 0 ? 1 : 3) : w > 0 ? 0 : 2;
    s.lat = side ? w : x;
    s.dep = halfAt(v) - m;
    s.open = 9;
    s.kind = '';
    let d = Math.max(-s.dep, FOOT - v, v - EAVES);
    // Corbels under the eaves; buttresses at the corners, stepping in as they climb.
    if (v > 58.6 && v < 60.6 && frac(s.lat / 3.4 + 0.25) < 0.5) d = Math.min(d, Math.max(m - 15, 58.6 - v));
    const inner = Math.min(ax, aw);
    const b = v < 13 ? 17.2 : v < 26 ? 16.4 : 15.7;
    d = Math.min(d, Math.max(m - b, 11.6 - inner, FOOT - v, v - 38.6 + (m - 13.6) * 1.2));
    const cut = (o, depth, kind) => {
      if (o < s.open) {
        s.open = o;
        s.kind = kind;
      }
      d = Math.max(d, -Math.max(o, s.dep - depth));
    };
    if (v < 27 && s.face === 0) for (const [hw, depth] of DOOR) cut(doorD(s.lat, v, hw), depth, 'door');
    else if (v < 40) {
      if (s.face === 0) cut(Math.hypot(s.lat, v - DIAL.v) - DIAL.r, 0.9, 'dial');
      else for (const [c, hw, v0, v1] of LANCETS[s.face]) cut(archD(s.lat, v, c, hw, v0, v1), 2.1, 'glass');
    } else if (v > 42) {
      cut(archD(s.lat, v, 0, 7.7, 44.6, 58), 9, 'bell');
      d = Math.max(d, -Math.max(m - 10.7, 44.2 - v, v - 60));
    }
    s.d = d;
    return s;
  };
  return { tag: 'stone', hard: true, read, d: (x, v, w) => read(x, v, w).d };
}

/** The spire: eight slated sides, hollow, broken off on a slant with its timbers showing. */
const spireR = (v) => 13.6 * (1 - (v - EAVES) / 42);
function spire() {
  const brk = (x, w) => 82 + Math.sin(x * 0.62) * 2.6 + Math.cos(w * 0.8) * 2.2 + x * 0.5 - w * 0.34 + vnoise(x * 0.9, w * 0.9, 1, 721) * 3;
  const oct = (x, w) => Math.max(Math.abs(x), Math.abs(w), (Math.abs(x) + Math.abs(w)) * 0.7071);
  return {
    tag: 'slate',
    hard: true,
    d(x, v, w) {
      const o = oct(x, w);
      const R = spireR(v);
      return Math.max(o - R - 0.55 * (1 - frac((v - EAVES) / 2.6)), EAVES - v, v - brk(x, w), v > 67 ? R - 2.3 - o : -9);
    },
  };
}

function ashlar(q, s) {
  const { face, lat, dep } = s;
  const v = q.y;
  if (v > 40 && v < 42.6) return toneAt(STONE, v > 41 ? 0.78 : 0.56);
  if (v > 61.6) return toneAt(STONE, v > 62.6 ? 0.8 + (h1(Math.floor(lat / 5) + face * 9, 722) - 0.5) * 0.2 : 0.5);
  const course = Math.floor((v + 40) / 3.5);
  const off = lat + (course % 2 ? 3.3 : 0) + 40;
  const quoin = Math.abs(lat) > 11.6;
  // Barnacles crust the plinth, weed climbs it, and salt has run down from every ledge.
  const wet = vnoise(lat * 0.24 + face * 7, v * 0.2, 2, 723);
  if (v < 6 && wet > 0.46 + v * 0.03) return toneAt(CRUST, vnoise(lat * 1.1 + face * 9, v * 1.1, 1, 724) * 1.1);
  if (wet > 0.52 + v * 0.014) return toneAt(WEED, 0.2 + vnoise(lat * 0.7, v * 0.5, face, 725) * 0.5);
  if (dep < 1.2 && dep > -3 && (frac((v + 40) / 3.5) < 0.17 || (!quoin && frac(off / 6.6) < 0.09))) return STONE[1];
  const run = vnoise(lat * 0.9 + face * 5, 1, 3, 726) > 0.66 && v > 28 ? 0.12 : 0;
  return toneAt(STONE, (quoin ? 0.62 : 0.4) + hash3(Math.floor(off / 6.6), course, face, 727) * 0.26 + run + q.ny * 0.12);
}

/** Leaded lights: small panes of green sea-light in a lead lattice, a clearer roundel at the heart. */
function glass(lat, v) {
  const a = frac((lat + v) / 2.3);
  const b = frac((lat - v) / 2.3 + 20);
  if (a < 0.2 || b < 0.2) return 0x0e2a28;
  const k = hash3(Math.floor((lat + v) / 2.3), Math.floor((lat - v) / 2.3), 1, 728);
  return SEA[k > 0.8 ? 2 : k > 0.3 ? 1 : 0];
}
/** The drowned clock, stopped at ten to midnight. */
function dial(x, v) {
  const u = x;
  const w = v - DIAL.v;
  const r = Math.hypot(u, w);
  if (r > DIAL.r - 1.1) return BRONZE[2];
  const a = Math.atan2(u, w) / (Math.PI * 2);
  const hand = (turn, len, wide) => {
    const along = u * Math.sin(turn) + w * Math.cos(turn);
    return along > -0.8 && along < len && Math.abs(u * Math.cos(turn) - w * Math.sin(turn)) < wide;
  };
  if (r < 1 || hand(-1.05, 5, 0.5) || hand(-0.08, 3.6, 0.7)) return 0x101a18;
  return r > 4.4 && Math.abs(frac(a * 12 + 0.5) - 0.5) < 0.17 ? 0x123432 : SEA[r > 4.4 ? 1 : 2];
}

function towerPaint(q) {
  if (q.tag === 'slate') {
    if (q.d > 0) return 0;
    const row = Math.floor((q.y - EAVES) / 2.6);
    const along = Math.abs(q.x) > Math.abs(q.z) ? q.z : q.x;
    const c = along / 2.6 + (row % 2) * 0.5;
    if (Math.abs(Math.abs(q.x) - Math.abs(q.z) * 0.4142) < 0.7 || Math.abs(Math.abs(q.z) - Math.abs(q.x) * 0.4142) < 0.7) return STONE[4];
    return frac(c) < 0.16 ? SLATE[0] : toneAt(SLATE, 0.3 + hash3(Math.floor(c), row, 1, 729) * 0.5 + (vnoise(q.x * 0.2, q.y * 0.2, q.z * 0.2, 730) > 0.62 ? 0.2 : 0));
  }
  if (q.tag === 'trim') return toneAt(STONE, 0.62 + q.ny * 0.24 + q.nz * 0.06 - q.crease * 0.2 + (vnoise(q.x * 0.4, q.y * 0.4, q.z * 0.4, 731) - 0.5) * 0.3);
  if (q.tag === 'lit') return SEA[1];
  if (q.tag !== 'stone') return paint(q);
  const s = q.shape.read(q.x, q.y, q.z);
  if (q.d > 0) {
    // A net hangs down the right side and across the back, a rope's breadth off the stone.
    if ((s.face !== 3 && s.face !== 2) || q.y > 44 || s.dep > -0.1 || q.y < 9 + Math.sin(s.lat * 0.4) * 3 + (s.face === 2 ? 10 - s.lat * 0.5 : 0)) return 0;
    const [a, b] = [frac((s.lat + q.y) / 4.2), frac((s.lat - q.y) / 4.2 + 30)];
    return a < 0.2 || b < 0.2 ? ROPE[a < 0.2 && b < 0.2 ? 3 : 2] : 0;
  }
  if (s.open < 0 && s.kind === 'glass' && s.dep > 1.4) return Math.abs(s.lat - LANCETS[s.face].reduce((c, L) => (Math.abs(L[0] - s.lat) < Math.abs(c - s.lat) ? L[0] : c), 99)) < 0.36 ? STONE[4] : glass(s.lat, q.y);
  if (s.open < 0 && s.kind === 'dial') return dial(s.lat, q.y);
  if (s.open < 0 && s.kind === 'door') return s.dep > 7 ? 0x0b1012 : toneAt(STONE, frac(q.y / 3) < 0.2 ? 0.2 : 0.42 + q.ny * 0.1);
  if (s.kind === 'bell' && s.dep > 1.6) return q.y < 45.6 && q.ny > 0.4 ? SEA[0] : toneAt(STONE, 0.3);
  // Dressed stones round every opening.
  if (s.open > 0 && s.open < 1.7 && s.kind !== 'bell') return s.kind === 'dial' ? (s.open < 0.9 ? VERDI[2] : STONE[5]) : frac(q.y / 2.6) < 0.18 ? STONE[2] : STONE[5];
  if (s.kind === 'bell' && s.open > 0 && s.open < 1.5) return frac(q.y / 2.6) < 0.18 ? STONE[2] : STONE[5];
  return ashlar(q, s);
}

/** A point on a face of the tower, `out` proud of it, and the way out. */
function onFace(face, lat, v, out = 0) {
  const h = halfAt(v) + out;
  return { p: [[lat, v, h], [h, v, lat], [lat, v, -h], [-h, v, lat]][face], n: [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]][face], across: [[1, 0], [0, 1], [1, 0], [0, 1]][face] };
}

function shellForm() {
  const shapes = [masonry(), spire()];
  // Columns in the belfry's arches, corner pinnacles (one of them gone), lit dormers in the spire.
  for (let f = 0; f < 4; f++) {
    for (const s of [1, -1]) {
      const { p } = onFace(f, s * 8.7, 50, -0.4);
      shapes.push(path('trim', [[p[0], 44, p[2]], [p[0], 53.4, p[2]]], 1.05, 1.05, { hard: true }), ell('trim', [p[0], 53.8, p[2]], [1.6, 0.8, 1.6], { hard: true }), ell('trim', [p[0], 44.6, p[2]], [1.6, 0.8, 1.6], { hard: true }));
    }
    const { p, n } = onFace(f, 0, 70.6, -4.6);
    shapes.push(slab('trim', [p[0], 69.6, p[2]], [n[0] ? 2.8 : 2.4, 3.6, n[2] ? 2.8 : 2.4], 0.3), horn('trim', [p[0] + n[0] * 1.6, 72.6, p[2] + n[2] * 1.6], [0, 1, 0], 5, 2.5), ell('lit', [p[0] + n[0] * 2.4, 69.8, p[2] + n[2] * 2.4], [n[0] ? 0.9 : 1.3, 2.3, n[2] ? 0.9 : 1.3], { hard: true }));
  }
  [[1, 1, 13], [-1, 1, 11.4], [1, -1, 5], [-1, -1, 12.4]].forEach(([x, z, tall], i) => {
    const [px, pz] = [x * 14.4, z * 14.4];
    shapes.push(slab('trim', [px, 66, pz], [2.4, 2.4, 2.4], 0.3), i === 2 ? slab('trim', [px, 69, pz], [1.7, 2, 1.7], 0.4, { rot: [0.2, 0, 0.24] }) : path('trim', [[px, 67, pz], [px, 67.4 + tall, pz]], 2.1, 0.5, { hard: true }));
    // Leaves of stone curl off its edges, and a bud tops it.
    if (i !== 2) {
      shapes.push(ell('trim', [px, 68 + tall, pz], [1, 1.2, 1], { hard: true }));
      for (const k of [0.24, 0.5, 0.74]) for (const [u, w] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) shapes.push(horn('trim', [px + u * 1.9 * (1 - k * 0.8), 67.4 + tall * k, pz + w * 1.9 * (1 - k * 0.8)], [u, 0.9, w], 1.5, 0.55));
    }
    // Sea beasts look out from under the eaves.
    if (z > 0) shapes.push(path('trim', [[x * 14, 60.6, z * 14], [x * 18.4, 61.6, z * 18.4], [x * 20.8, 60.8, z * 20.8]], 2.1, 1.3, { hard: true }), path('trim', [[x * 19, 60, z * 19], [x * 21, 58.8, z * 21]], 0.9, 0.6, { hard: true }), horn('trim', [x * 18, 62.8, z * 18], [-x * 0.4, 1, -z * 0.4], 3, 0.8), ell('lit', [x * 20.6 - 0.9, 62, z * 20.6 + 0.4], 0.7, { hard: true }), ell('lit', [x * 20 + 0.6, 62, z * 20 - 0.9], 0.7, { hard: true }));
  });
  // The broken spire's timbers, and its weathercock (a fish) bent over.
  [[5, 5, 94], [-5, 5, 88], [5, -5, 86], [-5, -5, 92]].forEach(([x, z, top]) => shapes.push(path('timber', [[x * 1.5, 72, z * 1.5], [x * 0.62, top, z * 0.62]], 1.1, 0.9, { hard: true })));
  shapes.push(path('timber', [[5, 84, 5], [-5.4, 83, 5]], 0.9, 0.9, { hard: true }), path('timber', [[5, 81, 5], [5, 82, -5.4]], 0.9, 0.9, { hard: true }));
  shapes.push(path('chain', [[0, 74, 0], [0.6, 90, 0.6], [4, 97, 1.4]], 0.75, 0.6, { hard: true }), ell('bronze', [5, 98.4, 1.6], [4.2, 1.9, 0.9], { hard: true, rot: [0, 0, -0.5] }), web('bronze', [1.8, 99.8, 1.6], [-1.8, 103.6, 1.6], [1.8, 99.8, 1.6], [-3, 100, 1.6], 0.6, { dip: 0.3 }));
  // Kelp from the eaves and the string course.
  let n = 0;
  for (let f = 0; f < 4; f++) for (let i = 0; i < 6; i++) {
    n++;
    const lat = -12 + i * 4.8 + (h1(n, 741) - 0.5) * 3;
    const high = h1(n, 742) > 0.5;
    if (h1(n, 743) < 0.3 || (f === 0 && !high && Math.abs(lat) < 9)) continue;
    const { p, across } = onFace(f, lat, high ? 63 : 42, 0.6);
    shapes.push(...kelp(p, (high ? 9 : 12) + h1(n, 744) * 12, 2.4 + h1(n, 745) * 1.2, across, (h1(n, 746) - 0.5) * 3));
  }
  // A chain belted round it, parted across the front, and an anchor hanging from the eaves on its left.
  const c = [[16.6, 36, 16.6], [16.6, 33, -16.6], [-16.6, 36, -16.6], [-16.6, 34, 16.6]];
  for (let i = 0; i < 3; i++) shapes.push(...links('chain', c[i], c[i + 1], 5, 1.25));
  shapes.push(...links('chain', c[0], [15.2, 20, 17.4], 0, 1.25), ...links('chain', c[3], [-15, 24, 17.4], 0, 1.25));
  shapes.push(...links('chain', [17, 61.6, 6], [18.6, 30, 5], 0, 1.2));
  const [ax, ay, az] = [18.8, 29, 5];
  shapes.push(hoop('chain', [ax, ay, az], 1.6, 0.6, 'x'), path('chain', [[ax, ay - 1, az], [ax, ay - 17, az]], 1.35, 1.35, { hard: true }), path('chain', [[ax, ay - 3.4, az - 6], [ax, ay - 3.4, az + 6]], 1, 1, { hard: true }));
  for (const s of [1, -1]) shapes.push(path('chain', [[ax, ay - 17.4, az], [ax, ay - 17, az + s * 4.6], [ax, ay - 14, az + s * 8], [ax, ay - 10.4, az + s * 9.4]], 1.4, 0.8, { hard: true }), ell('chain', [ax, ay - 11.6, az + s * 8.6], [0.9, 2.6, 2], { hard: true, rot: [s * 0.5, 0, 0] }));
  shapes.push(...kelp([ax + 0.6, ay - 17, az + 1], 8, 2, [0, 1], 1));
  // Corks along the net, barnacles thick at the foot, starfish, coral rooted in the ledges, feathers in the eaves.
  for (let i = 0; i < 7; i++) shapes.push(ell('cork', onFace(3, -12 + i * 4, 43.6, 1).p, [1.4, 1.2, 1.4], { hard: true }));
  for (let i = 0; i < 54; i++) {
    const f = i % 4;
    const v = -2 + h1(i, 751) ** 1.7 * 34;
    const lat = (h1(i, 752) - 0.5) * 31;
    if ((f === 0 && doorD(lat, v, 13.6) < 0) || LANCETS[f].some(([k, hw, v0, v1]) => archD(lat, v, k, hw + 1, v0, v1) < 0)) continue;
    const { p, n: way } = onFace(f, lat, v, Math.abs(lat) > 11.6 ? 1.6 : 0);
    shapes.push(barnacle(p, way, 1.1 + h1(i, 753) * 1.1));
  }
  for (const [f, lat, v, r] of [[1, 0, 9.4, 4], [2, 1, 6, 4.4], [3, 11, 24, 3.6], [0, -13.6, 26, 3.2]]) {
    const { p, across } = onFace(f, lat, v, Math.abs(lat) > 11.6 ? 2 : 0.5);
    shapes.push(...starfish(p, [across[0], 0, across[1]], [0, 1, 0], r, f));
  }
  shapes.push(...reef([13, 42.6, 14.6], [0.2, 1, 0.3], 8, 0, 1), ...reef([-15.6, 7, 14.4], [-0.5, 0.8, 0.4], 8, 1, 2), ...reef([-13.8, 64.4, 9], [-0.2, 1, 0], 7, 2, 3), ...reef([15.6, 7, -9], [0.6, 0.8, 0], 9, 2, 4), ...reef([-6, 7, -16], [0, 0.7, -0.6], 9, 0, 5));
  for (const [x, z, v, l] of [[15.8, 15.8, 39, 3.4], [-15.8, 15.8, 39, 2.4], [13.2, 16.4, 39, 2], [15.8, -15.8, 39, 3], [-15.8, -15.8, 39, 2.6]]) shapes.push(...candle([x * 0.97, v - 0.4, z * 0.97], l));
  for (const [x, v, z, d] of [[10, 64.4, 15.6, [0.3, 1, 0.4]], [-15.4, 64.4, -6, [-0.6, 0.9, 0]], [15.8, 42.6, -8, [0.8, 0.8, -0.2]]]) shapes.push(path('feather', [[x, v, z], [x + d[0] * 5, v + d[1] * 6, z + d[2] * 5]], 1, 0.4, { hard: true }));
  // A ship's wheel, caught on the back.
  const [wy, wz] = [37, -16.4];
  shapes.push(hoop('timber', [-2, wy, wz], 5, 0.9, 'z'), ell('bronze', [-2, wy, wz - 0.4], [1.5, 1.5, 1.2], { hard: true }));
  for (let i = 0; i < 4; i++) {
    const a = 0.3 + (i * Math.PI) / 4;
    shapes.push(path('timber', [[-2 - Math.cos(a) * 7.6, wy - Math.sin(a) * 7.6, wz], [-2 + Math.cos(a) * 7.6, wy + Math.sin(a) * 7.6, wz]], 0.6, 0.6, { hard: true }));
  }
  return carveForm({ K: 1.36, pivot: [0, 4, 0], box: [-25, 25, FOOT, 105, -25, 25], shapes, shell: 0.9, core: STONE[1], paint: towerPaint });
}

/** The great bell, hung plumb however the tower leans: verdigris, the old metal bright at the lip, a beam to swing from. */
const BELL_LINE = [[0, 1.4], [0.6, 2.8], [1.6, 3.6], [3.2, 4], [7, 4.5], [9.6, 5.3], [11.4, 6.4], [12.8, 7.5], [13.4, 7.3]];
function bellForm() {
  const at = tw(0, BELL_TOP + 0.7, 0);
  const [x, y, z] = [0, at[1] - 1.8, at[2]];
  return carveForm({
    K: 1.9, pivot: at, box: [-13, 13, y - 17.5, y + 4.4, z - 8.6, z + 8.6], blend: 0.5, core: VERDI[0],
    shapes: [
      lathe('cast', [x, y, z], BELL_LINE, 'y', { wall: 1.2 }), hoop('band', [x, y - 12.3, z], 7, 0.75, 'y'), hoop('band', [x, y - 3.4, z], 4.1, 0.5, 'y'), hoop('band', [x, y - 9.2, z], 5.2, 0.45, 'y'),
      ...both((s) => hoop('band', [x + s * 1.2, y + 0.7, z], 1.4, 0.55, 'x')),
      slab('timber', [x, y + 2.6, z], [12, 1.3, 1.5], 0.3), ...both((s) => slab('band', [x + s * 3, y + 2.6, z], [0.8, 1.6, 1.8], 0.2)),
      path('chain', [[x, y - 6, z], [x, y - 13, z]], 0.55, 0.8, { hard: true }), ell('chain', [x, y - 14.4, z], [1.8, 2, 1.8], { hard: true }),
    ],
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'band') return toneAt(BRONZE, 0.6 + q.ny * 0.3 + (vnoise(q.x * 0.6, q.y * 0.6, q.z * 0.6, 761) - 0.5) * 0.4);
      if (q.tag !== 'cast') return crab(q);
      const down = y - q.y;
      // Letters cast round its waist, the water's streaks below them.
      if (down > 5 && down < 7 && frac(Math.atan2(q.x, q.z - z) * 3.2) < 0.55 && hash3(Math.floor(Math.atan2(q.x, q.z - z) * 6.4), 1, 1, 762) > 0.24) return BRONZE[3];
      return verdigris(q, down > 11 ? -0.16 : 0.04);
    },
  });
}

/* ------------------------------------------------------------ the crab ------------------------------------------------------------ */

/** Walking legs, front to back: hip, knee and foot per side. */
const LEGS = [
  { id: 'L1', s: 1, z: 22, kz: 30, fz: 38 },
  { id: 'R1', s: -1, z: 22, kz: 30, fz: 38 },
  { id: 'L2', s: 1, z: 13, kz: 15, fz: 17 },
  { id: 'R2', s: -1, z: 13, kz: 15, fz: 17 },
  { id: 'L3', s: 1, z: 4, kz: 0, fz: -6 },
  { id: 'R3', s: -1, z: 4, kz: 0, fz: -6 },
];
const HIP_Y = 19;
const KNEE = [28, 31];
const KNEES = LEGS.map((L, i) => [L.s * KNEE[0], KNEE[1] - (i >> 1) * 0.6, L.kz]);
const span = (a, b, m) => [Math.min(a, b) - m, Math.max(a, b) + m];

function thighForm(L, i) {
  const hip = [L.s * 12, HIP_Y, L.z];
  const knee = KNEES[i];
  const at = (t) => hip.map((v, k) => v + (knee[k] - v) * t);
  const shapes = [sleeves('sleeve', [hip, at(0.5), knee], 4.6, 3.5, 2, 1.1), ell('joint', hip, 4.4, { hard: true }), ell('bone', knee, [3.9, 3.8, 3.9], { hard: true })];
  // A saw of spines along its upper edge, one on the knee, a barnacle or two.
  for (const t of [0.2, 0.42, 0.64, 0.84]) shapes.push(horn('spine', [at(t)[0], at(t)[1] + 3.4 - t, at(t)[2]], [-L.s * 0.35, 1, 0], 3.8 - t, 1.1, [L.s * 1.2, 0, 0]));
  shapes.push(horn('spine', [knee[0], knee[1] + 2.6, knee[2]], [L.s * 0.3, 1, 0], 6, 1.5, [L.s * 1.6, 0, 0]));
  if (i % 2 === (i >> 1) % 2) shapes.push(barnacle([at(0.55)[0], at(0.55)[1] + 2.6, at(0.55)[2] + 2.4], [0, 0.8, 0.6], 1.3), barnacle([at(0.38)[0], at(0.38)[1] + 2.4, at(0.38)[2] + 3], [0, 0.6, 0.8], 1));
  return carveForm({ K: 1.45, pivot: hip, box: [...span(hip[0], knee[0], 6), 11, 43, ...span(hip[2], knee[2], 6.5)], shapes, blend: 0.8, core: CORAL[0], paint });
}
function shinForm(L, i) {
  const knee = KNEES[i];
  const mid = [L.s * (KNEE[0] + 7.5), 17, (L.kz + L.fz) / 2];
  const foot = [L.s * 40, 0.3, L.fz];
  const shapes = [sleeves('sleeve', [knee, mid], 3.4, 2.7, 2, 0.9), path('talon', [mid, [L.s * 38.6, 8, (mid[2] + foot[2]) / 2], foot], 2.9, 0.5, { hard: true })];
  for (let k = 0; k < 6; k++) {
    const t = k / 5;
    const p = k < 3 ? knee.map((v, j) => v + (mid[j] - v) * (0.3 + k * 0.28)) : mid.map((v, j) => v + (foot[j] - v) * (k - 2.6) * 0.2);
    shapes.push(horn('bristle', [p[0] - L.s * 2, p[1], p[2] - 0.8], [-L.s, -0.7, -0.3], 3.4 - t, 0.62), horn('spine', [p[0] + L.s * 1.6, p[1] + 0.6, p[2]], [L.s, 0.4, 0], 2.8 - t, 0.85));
  }
  return carveForm({ K: 1.45, pivot: knee, box: [...span(knee[0], foot[0], 5.5), 0, 37, ...span(knee[2], foot[2], 5.5)], shapes, blend: 0.8, core: CORAL[0], paint });
}

/** The crusher (left) and the cutter (right): shoulder, elbow, hand and the hinged finger. */
const CLAWS = {
  L: { s: 1, shoulder: [11, 19, 27], elbow: [21, 16, 37], hand: [20, 17, 49], hr: [9.8, 10.8, 12.8], thumb: [[18, 11, 58], [16, 9.5, 69]], tr: [4.8, 1.5], finger: [18, 22, 58], ftip: [[17.4, 21.6, 65], [15.5, 14.8, 71]], fr: [5, 1.5] },
  R: { s: -1, shoulder: [-11, 19, 27], elbow: [-19, 18, 36], hand: [-18, 18, 45], hr: [5.6, 6.8, 9.8], thumb: [[-17, 14.5, 52], [-13, 13, 73]], tr: [3, 0.55], finger: [-17, 21.5, 52], ftip: [[-16, 21.4, 63], [-13, 16.6, 74]], fr: [2.9, 0.5] },
};
function armForm(c) {
  const big = c.s > 0;
  return carveForm({
    K: 1.45, pivot: c.shoulder, box: [...span(c.shoulder[0], c.elbow[0], 8), 8, 29, ...span(c.shoulder[2], c.elbow[2], 8)], blend: 0.8, core: CORAL[0], paint,
    shapes: [
      sleeves('sleeve', [c.shoulder, c.elbow], big ? 5.6 : 4.4, big ? 5 : 3.9, 2, 1.1), ell('joint', c.shoulder, big ? 5.2 : 4.2, { hard: true }), ell('bone', c.elbow, big ? 5.6 : 4.5, { hard: true }),
      horn('spine', [c.elbow[0] + c.s * 2, c.elbow[1] + (big ? 4 : 3), c.elbow[2]], [c.s * 0.5, 1, -0.2], 6, 1.6), horn('spine', [(c.shoulder[0] + c.elbow[0]) / 2 + c.s * 2, c.shoulder[1] + (big ? 3.6 : 3.2), (c.shoulder[2] + c.elbow[2]) / 2], [c.s * 0.4, 1, 0], 4.6, 1.3),
      // A shackle, its chain long parted.
      ...(big ? [hoop('chain', [15.6, 17.8, 31.6], 6.4, 1, 'x', { h: 1.4 }), ...links('chain', [17, 11.4, 32], [17.4, 3, 31], 0, 1.15)] : []),
    ],
  });
}
function handForm(c) {
  const big = c.s > 0;
  const [hx, hy, hz] = c.hand;
  const [rx, ry, rz] = c.hr;
  const shapes = [
    ell('palm', c.hand, c.hr), ell('palm', [hx, hy - ry * 0.3, hz + rz * 0.5], [rx * 0.8, ry * 0.66, rz * 0.7]),
    path('talon', [[hx, hy - ry * 0.36, hz + rz * 0.3], c.thumb[0], c.thumb[1]], c.tr[0] * 1.2, c.tr[1], { hard: true }), ell('joint', c.finger, big ? 4.6 : 2.9, { hard: true }), ell('bone', [c.elbow[0] * 0.4 + hx * 0.6, c.elbow[1] * 0.4 + hy * 0.6, c.elbow[2] * 0.7 + hz * 0.3], big ? 6.4 : 4.6, { hard: true }),
  ];
  const up = (t) => [c.thumb[0][0] + (c.thumb[1][0] - c.thumb[0][0]) * t, c.thumb[0][1] + (c.thumb[1][1] - c.thumb[0][1]) * t, c.thumb[0][2] + (c.thumb[1][2] - c.thumb[0][2]) * t];
  if (big) {
    // Knobs in three rows over the crusher's back, millstone teeth along its jaw, barnacles, coral.
    for (let i = 0; i < 26; i++) {
      const a = -0.5 + (i % 5) * 0.5 + (Math.floor(i / 5) % 2) * 0.25;
      const u = -0.62 + Math.floor(i / 5) * 0.27;
      const k = Math.sqrt(Math.max(0, 1 - u * u));
      shapes.push(ell('knob', [hx + Math.sin(a) * rx * k * 1.02 * (c.s > 0 ? 1 : -1), hy + Math.cos(a) * ry * k * 1.02, hz + u * rz], 1.25 + h1(i, 771) * 0.6, { hard: true }));
    }
    for (const t of [0.02, 0.24, 0.46, 0.68]) shapes.push(ell('tooth', [up(t)[0], up(t)[1] + 3.8 * (1 - t * 0.5), up(t)[2]], [2, 2.1, 1.7], { hard: true }));
    shapes.push(barnacle([hx + 8, hy + 1, hz + 4], [1, 0.1, 0.1], 1.9), barnacle([hx + 8.6, hy - 2.4, hz], [1, -0.2, 0], 1.5), barnacle([hx + 7.4, hy + 4, hz - 3], [0.9, 0.4, 0], 1.3), ...reef([hx + 3, hy + ry - 1, hz - 5], [0.2, 1, -0.2], 6, 1, 6), ...starfish([hx - 4, hy + ry * 0.86, hz + 4.6], [0.9, 0.3, 0], [0, 0.4, 0.9], 3.2, 0.4));
  } else {
    shapes.push(path('ridge', [[hx, hy + 6, hz - 8], [hx, hy + 6.8, hz], [hx + 0.4, hy + 5.4, hz + 9]], 1.5, 1, { hard: true }));
    for (let i = 0; i < 6; i++) shapes.push(horn('spine', [hx - 1.6, hy + 6.2 - Math.abs(i - 2) * 0.4, hz - 7 + i * 2.7], [-0.4, 1, -0.4], 3.2, 0.95));
    for (let t = 0.04; t < 0.92; t += 0.11) shapes.push(horn('tooth', [up(t)[0], up(t)[1] + 1.9 * (1 - t * 0.7), up(t)[2]], [0, 1, 0.2], 2.6 * (1 - t * 0.4), 0.85));
  }
  return carveForm({
    K: 1.45, pivot: c.elbow, box: [hx - rx - 4, hx + rx + 4, Math.min(hy - ry - 1, 5), hy + ry + 10, hz - rz - 4, c.thumb[1][2] + 2], shapes, blend: 2, core: CORAL[0], paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'ridge') return CORAL[6];
      if (q.tag !== 'palm') return crab(q);
      // Bone under the palm, and a scalloped border where the red begins.
      const low = q.y - (hy - ry * 0.4 + Math.sin(q.z * 0.9) * 0.5);
      return low < 0 ? bone(q) : low < 1.1 ? CORAL[2] : armour(q, 0.04);
    },
  });
}
function fingerForm(c) {
  const big = c.s > 0;
  const line = [c.finger, ...c.ftip];
  const shapes = [path('talon', line, c.fr[0], c.fr[1], { hard: true })];
  const at = (t) => (t < 0.5 ? c.finger.map((v, k) => v + (c.ftip[0][k] - v) * t * 2) : c.ftip[0].map((v, k) => v + (c.ftip[1][k] - v) * (t * 2 - 1)));
  if (big) for (const t of [0.34, 0.55, 0.74]) shapes.push(ell('tooth', [at(t)[0], at(t)[1] - 3.6 * (1 - t * 0.46), at(t)[2] - 0.8], [1.9, 2, 1.7], { hard: true }));
  else for (let t = 0.2; t < 0.92; t += 0.1) shapes.push(horn('tooth', [at(t)[0], at(t)[1] - 1.8 * (1 - t * 0.66), at(t)[2]], [0, -1, -0.1], 2.4 * (1 - t * 0.4), 0.8));
  for (const t of [0.1, 0.32, 0.54]) shapes.push(horn('spine', [at(t)[0], at(t)[1] + c.fr[0] * (1 - t * 0.6), at(t)[2]], [0, 1, -0.4], big ? 3.4 : 2.6, big ? 1.4 : 0.9));
  return carveForm({ K: 1.45, pivot: c.finger, box: [...span(c.finger[0], c.ftip[1][0], 6.4), Math.min(c.ftip[1][1], c.finger[1]) - 7, c.finger[1] + 9, c.finger[2] - 6, c.ftip[1][2] + 2.4], shapes, blend: 0.8, core: CORAL[0], paint });
}

function bodyForm() {
  const shapes = [
    ell('back', [0, 20.6, 15], [13.6, 9.8, 14.6]), ell('shield', [0, 24.6, 22], [12.4, 7.8, 9.8], { hard: true }), ...both((s) => ell('back', [s * 7.6, 21.6, 22], [6.2, 7.4, 8])),
    sleeves('soft', [[0, 20, 6], [0, 20, -8]], 10.4, 9, 4, 1),
    // The rostrum and the thorned edge of the shield.
    horn('spine', [0, 28.6, 29], [0, 0.34, 1], 8, 2.6, [0, 1.6, 0]),
    ...both((s) => [[4.6, 29.4, 28.6, 4.6], [8.8, 27.4, 27.6, 5.2], [11.6, 25.4, 24, 5.4], [12.8, 24.4, 19, 4.4]].map(([x, y, z, l]) => horn('spine', [s * x, y, z], [s * (x / 13), 0.5, (z - 17) / 13], l, 1.7, [0, 1.2, 0]))),
    ...both((s) => [[3.4, 32, 21], [6.4, 31.2, 24], [6, 31.2, 17.4], [9.2, 29.2, 20.4], [2.4, 32, 26]].map(([x, y, z], i) => ell('knob', [s * x, y - 0.6, z], 1.1 + (i % 2) * 0.4, { hard: true }))),
    // Feeding limbs folded under the face, fringed with hair.
    ...both((s) => [0, 1, 2].flatMap((k) => [
      path('sleeve2', [[s * (1.8 + k * 2.4), 19 - k * 0.4, 28.6 - k], [s * (2.6 + k * 2.8), 14.6 - k * 0.6, 32.4 - k], [s * (1 + k * 2), 10.4, 31.4 - k]], 1.7, 0.7, { hard: true }),
      ...[0.3, 0.6, 0.9].map((t) => horn('bristle', [s * (2.4 + k * 2.6), 18 - t * 7, 32.4 - k], [s * 0.2, -0.6, 1], 2.4, 0.42)),
    ])),
    barnacle([-8.4, 29.6, 18.6], [-0.5, 0.8, 0], 1.6), barnacle([-10, 27.6, 15], [-0.7, 0.7, 0], 1.3), ...starfish([5, 32.2, 17], [1, -0.24, 0], [0, 0.1, 1], 3.4, 0.7), path('feather', [[8, 30, 13], [10.4, 36.4, 10.6]], 1, 0.4, { hard: true }),
  ];
  return carveForm({
    K: 1.5, pivot: [0, HIP_Y, 12], box: [-20, 20, 7, 40, -11, 42], shapes, blend: 2, core: CORAL[0], paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'sleeve2') return frac(q.shape.along(x, y, z) * 3) < 0.2 ? JOINT[1] : bone(q);
      if (tag === 'shield') {
        // The shield: a bone hem, a groove that parts it in three, paler blotches either side.
        const hem = y - 22.4 - Math.abs(Math.sin(x * 0.7)) * 0.5;
        if (hem < 0) return hem < -1.2 ? CORAL[2] : BONE[3];
        const groove = Math.abs(z - 19.4 - Math.abs(x) * 0.42 + (x / 12) ** 2 * 2);
        if (groove < 0.45 && Math.abs(x) > 1) return CORAL[1];
        return Math.abs(Math.hypot(Math.abs(x) - 6, (z - 25) * 1.1) - 2.8) < 0.5 ? CORAL[7] : armour(q, 0.1);
      }
      if (tag === 'back') return y < 16.4 ? (frac(z / 4) < 0.14 ? BONE[1] : bone(q)) : frac((z + 40) / 5.2) < 0.12 ? CORAL[1] : armour(q);
      return crab(q);
    },
  });
}

/** An eye on its stalk: black, with a slit of lantern-yellow that looks where the crab looks. */
const eyePaint = (q, [ex, ey, ez], r) => {
  const [u, v, w] = [(q.x - ex) / r, (q.y - ey) / r, (q.z - ez) / r];
  if (w > 0.5 && Math.abs(v) < 0.62) return Math.abs(u) < 0.15 ? C.eye : GLINT;
  return u * -0.3 + v * 0.8 + w * 0.2 > 0.72 ? 0x5c7476 : v > 0.1 ? 0x263236 : C.eye;
};
function headForm() {
  const eyes = [1, -1].map((s) => [s * 6.3, 41.4, 34]);
  const shapes = both((s) => [
    sleeves('sleeve', [[s * 3.6, 26.6, 30], [s * 4.8, 33, 32], [s * 6, 39, 33.6]], 2.1, 1.8, 3, 0.5), ell('eye', eyes[s > 0 ? 0 : 1], [3, 3.4, 3], { hard: true }), horn('spine', [s * 7, 44, 33], [s * 0.4, 1, -0.3], 4, 0.95),
    path('feeler', [[s * 2, 25.5, 31], [s * 5, 30, 40], [s * 10.4, 36.4, 48], [s * 17, 41, 53], [s * 24, 41.4, 54]], 1, 0.36, { hard: true }), path('feeler', [[s * 1.2, 24, 31], [s * 2.8, 27.6, 37], [s * 4.8, 32, 41]], 0.75, 0.34, { hard: true }),
  ]);
  return carveForm({ K: 1.6, pivot: [0, 26, 29], box: [-26, 26, 22, 50, 26, 57], shapes, blend: 0.6, core: CORAL[0], paint: (q) => (q.d > 0 ? 0 : q.tag === 'eye' ? eyePaint(q, eyes[q.x > 0 ? 0 : 1], 3.1) : crab(q)) });
}

const BELL_PIVOT = tw(0, BELL_TOP + 0.7, 0);
const SHELL_PIVOT = tw(0, 4, 0);
const SPEC = [
  { id: 'body', parent: null, pivot: [0, HIP_Y, 12], make: bodyForm },
  { id: 'shell', parent: 'body', pivot: SHELL_PIVOT },
  { id: 'tower', parent: 'shell', pivot: SHELL_PIVOT, make: shellForm },
  { id: 'bell', parent: 'shell', pivot: BELL_PIVOT, make: bellForm },
  { id: 'head', parent: 'body', pivot: [0, 26, 29], make: headForm },
  ...['L', 'R'].flatMap((s) => [
    { id: `claw${s}a`, parent: 'body', pivot: CLAWS[s].shoulder, make: () => armForm(CLAWS[s]) },
    { id: `claw${s}h`, parent: `claw${s}a`, pivot: CLAWS[s].elbow, make: () => handForm(CLAWS[s]) },
    { id: `claw${s}f`, parent: `claw${s}h`, pivot: CLAWS[s].finger, make: () => fingerForm(CLAWS[s]) },
  ]),
  ...LEGS.flatMap((L, i) => [
    { id: `${L.id}u`, parent: 'body', pivot: [L.s * 12, HIP_Y, L.z], make: () => thighForm(L, i) },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: KNEES[i], make: () => shinForm(L, i) },
  ]),
];

/** Model-space points (in the root's units) the brain uses for its effects: the bell's mouth and the windows. */
export const BELLWARDEN_POINTS = {
  bell: tw(0, BELL_LIP, 0).map((v) => v * S),
  belfry: tw(0, 52, 0).map((v) => v * S),
  spire: tw(0, 76, 0).map((v) => v * S),
  crusher: CLAWS.L.thumb[1].map((v) => v * S),
  cutter: CLAWS.R.thumb[1].map((v) => v * S),
  mouth: [0, 15 * S, 31 * S],
};

/** Sea-light is drawn in its own colour: the screen's tone curve would bleach the green out of it. */
const seaMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

let bellwardenKind = null;
export function buildBellwarden() {
  if (!bellwardenKind) bellwardenKind = formKind(SPEC, S);
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  // Its own glow material, so its windows can blaze when it is enraged without lighting every other monster's.
  const glow = seaMat.clone();
  const { root, groups: g } = instantiate(bellwardenKind, mat, glow);
  g.tower.rotation.x = -TOWER.tilt;
  const parts = {
    body: g.body,
    shell: g.shell,
    bell: g.bell,
    head: g.head,
    // side: +1 left (the crusher), -1 right (the cutter).
    claws: ['L', 'R'].map((s) => ({ a: g[`claw${s}a`], h: g[`claw${s}h`], f: g[`claw${s}f`], side: CLAWS[s].s })),
    legs: LEGS.map((L, i) => ({ u: g[`${L.id}u`], l: g[`${L.id}l`], side: L.s, row: i >> 1 })),
    bodyY: g.body.position.y,
    bodyZ: g.body.position.z,
  };
  return { root, mat, glow, parts, tris: bellwardenKind.tris };
}
