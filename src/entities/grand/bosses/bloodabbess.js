import * as THREE from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { gearMaterial } from '../../gearMesh.js';
import { meshGear } from '../../humanoid.js';
import { ease, forge, lerp, lit, met, prof, tone as shade } from '../../forgeKit.js';
import { piece, stand } from '../../regalia.js';
import { monsterEvents } from '../../monsterDice.js';
import { geyser } from '../../impactFx.js';
import { makeGrand } from '../brain.js';
import { C, noise, step, wrapT } from '../castleKit.js';
import { LOOKS, beam, boom, chime, drip, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { buildSuited } from '../suitRig.js';
import { P, along } from '../track.js';
import { BALL, HOOK, crosier, smoke, thurible } from '../wear/marrow.js';

/**
 * Marrowen, the Blood Abbess, who has not touched the floor of her own chapel in ninety years (src/data/grandBosses.js).
 * She swings the censer round her at the end of its chain; she reads the litany, and it unrolls down the nave as she
 * reads it, and is lit; she pours for five and the cups come up to be filled; she takes hold of the rope and the
 * vesper bell answers over her head; and she opens her arms, and the nine nails go out from her.
 */
const L = LOOKS.blood;
const SILVER = LOOKS.silver;
const KIT = GRAND_KITS.bloodabbess.kit;
const { sin, cos, max, min, PI } = Math;
const TAU = PI * 2;
const SIZE = 1.85;
/** One unit of a sculpt, in metres. */
const U = 0.015;
const clamp01 = (v) => max(0, min(1, v));

/* ------------------------------ what she keeps in the chapel ------------------------------ */

const STUFF = gearMaterial();
/** Something sculpted standing (x across, front at -y, z up), put down with its front the way it is turned. */
const stood = (f, size = 1) => {
  const g = new THREE.Group();
  const q = meshGear(stand(f), STUFF);
  q.rotation.x = -PI / 2;
  q.scale.setScalar(size);
  g.add(q);
  return g;
};
const flown = (f, size = 1) => {
  const g = new THREE.Group();
  const q = meshGear(f.done(), STUFF);
  q.scale.setScalar(size);
  g.add(q);
  return g;
};

/** The censer on its three chains, hung from its own eye. */
const CENSER = 1.45;
function censer() {
  const f = piece(1.5, 11, 11, [-58, 4]);
  thurible(f, 0, 0, -(BALL + 11), BALL, BALL + 11);
  smoke(f, 0, 0, -(BALL + 11) - BALL * 1.1, 0.9);
  return stood(f, CENSER);
}
/** Six links of what it runs out on, one under another. */
const RUN = 24;
function links() {
  const f = piece(1.5, 4, 4, [-RUN - 1, 1]);
  for (let i = 0; i < 6; i++) {
    const z = -(i + 0.5) * (RUN / 6);
    const flat = i % 2;
    f.tube(Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * TAU, w = sin(a) * 1.35; return [flat ? w : 0, flat ? 0 : w, z + cos(a) * 2.5]; }), 0.62, met(flat ? C.silver : C.silverHi), { curve: false });
  }
  return stood(f);
}

/** One leaf of the litany, as long as a man, in nine lines; `hot` when it has been read. */
const PAGE = 2.12;
const leaf = (hot) => () => {
  const f = piece(0.62, 80, 74, [-1, 9]);
  f.fill(-78, -72, 0, 78, 72, 8, (x, y, z) => {
    const lift = max(0, Math.abs(x) - 60) ** 2 * 0.012 + (sin(y * 0.09 + x * 0.02) + 1) * 0.8;
    if (z < lift || z > lift + 2) return null;
    const e = 78 - Math.abs(x);
    // Torn a little along its edges.
    if (e < 1.5 + noise(x, y, 0, 7, 4) * 5) return null;
    if (e < 9) return C.linenLo;
    if (e > 11 && e < 13.4) return hot ? lit(0xff5040) : C.blood;
    const row = wrapT(y + 72, 16);
    const line = Math.floor((y + 72) / 16);
    if (row > 4 && row < 12 && e > 19) {
      // Words: tall strokes, close together, with gaps between them; the first letter of all is as large as a hand.
      const word = noise(Math.floor(x / 15), line, 0, 1, 9);
      const at = wrapT(x + line * 3, 15);
      const stroke = wrapT(x, 4.6) < 2.6 && at > 2.6;
      if (word > 0.16 && (stroke || (row > 7 && row < 8.8 && at > 4 && at < 12))) return hot ? lit(noise(x, y, 1, 9, 2) > 0.5 ? 0xffc0a0 : 0xff3a30) : line % 3 ? 0x5a1420 : C.blood;
    }
    return shade(hot ? 0xb87a66 : C.linen, step(1.02 - noise(x, y, 0, 16, 5) * 0.16));
  });
  return stood(f);
};
const LEAF = leaf(false);
const READ = leaf(true);
/** What is left on the roll, and the two silver knobs of it. */
function roll() {
  const f = piece(1, 94, 14, [-14, 14]);
  f.fill(-78, -11, -11, 78, 11, 11, (x, y, z) => {
    const r = Math.hypot(y, z);
    if (r > 10) return null;
    return Math.abs(x) > 76 && wrapT(r, 2.6) < 0.9 ? C.linenLo : wrapT(Math.atan2(z, y) * 1.6 + x * 0.004, 5) < 0.5 ? C.linenLo : C.linen;
  });
  for (const k of [-1, 1]) {
    f.tube([[k * 76, 0, 0], [k * 88, 0, 0]], [3, 2.6], met(C.silverMid), { curve: false });
    f.orb(k * 88, 0, 0, 3.4, 5, 5, met(C.silverHi));
  }
  return stood(f);
}

/** The cup: silver, wide in the lip, nine red stones round the bowl, and full or not. */
const cup = (full) => () => {
  const f = piece(1.15, 25, 25, [-1, 56]);
  f.lathe(0, 54, prof([0, 17], [3, 16.4], [6, 8], [13, 3.4], [18, 6], [22, 3.6], [27, 8], [34, 18], [44, 21.6], [54, 22.6]), (z, a, q) => {
    if (z > 31 && q < 0.86 - (z < 36 ? 0.3 : 0)) return full && z < 49 ? (z > 47 ? lit(noise(a * 4, z, 0, 2, 3) > 0.6 ? 0xff6a58 : 0xd01428) : C.blood) : null;
    if (z > 38 && z < 43 && wrapT(a * 1.4324, 1) < 0.34) return lit(0xc01024);
    return met(z > 51 || (z > 17 && z < 19.4) || z < 2 ? C.silverHi : z > 36 && z < 45 ? C.silverMid : wrapT(a * 1.4324, 1) < 0.12 ? C.silverLo : C.silver);
  });
  return stood(f);
};
const EMPTY = cup(false);
const FULL = cup(true);

/** The vesper bell. Its clapper is its second child and swings from the crown. */
const BELL = { tall: 108, wide: 58 };
function bell() {
  const f = piece(0.82, 62, 62, [-4, 134]);
  f.lathe(0, 108, prof([0, 58], [5, 55], [16, 46], [40, 36], [74, 31], [94, 25], [104, 14], [108, 4]), (z, a, q) => {
    if (q < 0.84 && z < 98) return null;
    const bands = z < 4 || (z > 21 && z < 24) || (z > 30 && z < 33) || (z > 78 && z < 81);
    if (bands) return met(C.silverHi);
    // Letters round the waist of it; and it has been weeping.
    if (z > 24 && z < 30) return wrapT(a * 7, 1) < 0.5 ? met(C.silverLo) : met(C.silver);
    const run = noise(a * 5, 0, 0, 1, 12);
    if (run > 0.68 && z > 34 && z < 78 && z > 78 - (run - 0.68) * 150) return run > 0.8 ? C.blood : C.bloodDeep;
    return met(z < 18 ? C.silverMid : noise(a * 6, z * 0.2, 0, 2, 5) > 0.62 ? C.silverMid : C.silver);
  });
  for (const k of [-1, 1]) f.tube([[k * 9, 0, 104], [k * 13, 0, 118], [0, 0, 130]], 3.6, met(C.silverHi));
  const g = new THREE.Group();
  g.add(stood(f));
  const c = piece(1, 13, 13, [-100, 6]);
  c.tube([[0, 0, 4], [0, 0, -84]], [2.4, 3.2], met(C.silverLo), { curve: false });
  c.orb(0, 0, -86, 10, 10, 11, (dx, dy, dz) => met(dz > 0.5 ? C.silverHi : C.silverMid));
  const tongue = stood(c);
  tongue.position.y = 90 * U;
  g.add(tongue);
  // It turns about its crown.
  g.children[0].position.y = -118 * U;
  tongue.position.y -= 118 * U;
  const top = new THREE.Group();
  top.add(g);
  return top;
}
/** A length of the rope: crimson and white, twisted. */
const ROPE = 1.5;
function rope() {
  const f = piece(1.2, 4, 4, [0, 101]);
  f.lathe(0, 100, 2.5, (z, a) => { const v = wrapT(a / TAU + z * 0.07, 1); return v < 0.3 ? C.linen : v < 0.38 ? C.linenLo : C.velvet; });
  return stood(f);
}

/** One of the nine, as long as she is tall: square, sharp, with a flat struck head. */
function nail() {
  const f = forge({ K: 1.1, x: 17, y: 17, z: [-14, 142] });
  f.fill(-9, -9, 0, 9, 9, 140, (x, y, z) => {
    const t = z / 140, w = lerp(8.4, 0.5, t ** 1.15), m = max(Math.abs(x), Math.abs(y));
    if (m > w) return null;
    const e = min(Math.abs(x), Math.abs(y));
    if (t > 0.72) return e > w * 0.6 ? 0xe04858 : C.blood;
    return met(e > w * 0.72 ? C.silverHi : e < w * 0.2 ? C.silverLo : Math.abs(x) > Math.abs(y) ? C.silver : C.silverMid);
  });
  f.block(0, 0, -5, 15, 15, 4.4, (x, y, z, e) => met(e < 1.4 ? C.silverHi : noise(x, y, 0, 5, 6) > 0.6 ? C.silverDim : C.silver), 1.2);
  f.block(0, 0, 1, 11, 11, 2, met(C.silverLo), 1);
  return flown(f);
}

/** The under-robe, down past where her feet would be, and torn into nine at the hem. */
function gown() {
  const f = piece(0.8, 36, [-31, 31], [-72, 6]);
  f.lathe(-70, 2, prof([-70, 30], [-48, 25], [-22, 19], [2, 13]), (z, a, q) => {
    if (q < 0.87) return null;
    const v = Math.abs(wrapT(a * (9 / TAU), 1) - 0.5) * 2;
    const hem = -46 - (1 - v) * 21 - noise(a * 6, 0, 0, 1, 4) * 4;
    if (z < hem) return null;
    const e = z - hem;
    if (e < 2.4) return THREADS;
    const f2 = sin(a * 9 + z * 0.05);
    return shade(f2 > 0.5 ? 0x8e1828 : f2 < -0.6 ? 0x4a0a16 : 0x6e1020, step(1.06 + z * 0.006));
  }, { cx: 1, cy: 0.84 });
  return stood(f);
}
const THREADS = met(C.silverMid);

/* ------------------------------ how she goes about it ------------------------------ */

/** Her weight is on nothing: toes down, the staff upright beside her, the other hand raised to bless. */
const LEGS = { ll: 0.1, lr: 0.2, kl: 0.14, kr: 0.26 };
const UP = { rb: -1.5, aim: 1 };
const STAND = P({ lean: 0.02, twist: 0.06, ...UP, rx: -0.62, rz: 0.42, re: -0.72, lx: -0.62, lz: 0.02, le: -1.72, up: 0.07, hx: 0.08, ...LEGS });

const from = (m) => m.windAt || m;
const HAND = new THREE.Vector3();

/** How the censer hangs while she swings it: [when, run out m, how far up from plumb, turns, how much it is hers]. */
const SWING = {
  long: [[-0.95, 0.3], [-0.7, 0.5], [-0.15, 1.7, 'out'], [0, 2.1], [0.4, 2.2], [0.66, 0.5], [0.95, 0.3]],
  lift: [[-0.95, 0], [-0.7, 0.5], [-0.2, 1.1], [0, 0.92], [0.42, 0.9], [0.68, 0.4], [0.95, 0]],
  turn: [[-0.95, -1.9], [-0.7, -1.75], [0, 0, 'in'], [0.44, 1.35, 'out'], [0.95, 1.8]],
  hers: [[-0.95, 0], [-0.7, 1], [0.5, 1], [0.9, 0]],
};

const moves = {
  // Up over her head with both hands, and round, and the silver goes out to the end of what holds it.
  censer: {
    rows: [
      [-0.95, null],
      [-0.62, P({ ...UP, ...LEGS, lean: -0.06, twist: -0.3, rx: -2.1, rz: 0.2, re: -0.7, lx: -2, le: -0.7, grip: 1, up: 0.12, hx: -0.16, hy: 0.3 })],
      [-0.14, P({ ...UP, rb: -1.3, ...LEGS, lean: -0.1, twist: -0.5, roll: 0.1, rx: -2.55, rz: 0.16, re: -0.34, lx: -2.4, le: -0.4, grip: 1, up: 0.24, hx: -0.26, hy: 0.4 })],
      [0, P({ ...UP, rb: -1.1, ay: -0.3, ...LEGS, lean: 0.12, twist: 0.5, roll: -0.12, rx: -2.3, rz: 0.1, re: -0.2, lx: -2.2, le: -0.3, grip: 1, up: 0.1, hx: 0.1, spin: 0.5 }), 'in'],
      [0.4, P({ ...UP, rb: -1.1, ay: 0.4, ...LEGS, lean: 0.1, twist: -0.4, roll: 0.12, rx: -2.3, rz: 0.12, re: -0.24, lx: -2.2, le: -0.34, grip: 1, up: 0.1, hx: 0.06, spin: TAU - 0.5 }), 'out'],
      [0.62, P({ ...UP, ...LEGS, lean: 0.04, twist: 0, rx: -1.6, rz: 0.24, re: -0.7, lx: -1.4, le: -0.8, grip: 0.6, up: 0.08, spin: TAU })],
      [1.0, null],
    ],
    live(m, i) {
      const c = m.censerAt;
      if (!c || i.at < -0.6 || i.at > 0.6) return;
      for (const { R } of monsterEvents(m, 'swung', 46)) m.game.fx.emit(c.x + (R() - 0.5) * 0.5, c.y + (R() - 0.5) * 0.5, c.z + (R() - 0.5) * 0.5, (R() - 0.5) * 0.8, 0.3 + R(), (R() - 0.5) * 0.8, [L.hue, L.hi, 0xff6a50][(R() * 3) | 0], 0.12 + R() * 0.12, 0.7, -0.4);
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      for (const k of [0, 1]) later(g, k * 0.12, () => edge(g, k ? SILVER : L, x, y + 0.9 + k * 0.3, z, yaw + k * PI, s.r - 0.6, { sweep: 4.6, thick: 1.6 - k * 0.5, life: 0.34 }));
      hoop(g, L, x, y, z, 2, s.r, { secs: 0.2, n: 12, k: 0.6 });
      boom(g, L, x, y, z, s.r, { k: 0.4, crack: false, light: 5 });
      thud(g, 66, 300, 0.18);
      chime(g, 660, 0.09, 3);
      for (let k = 0; k < 4; k++) later(g, k * 0.08, () => sfx(300 - k * 30, 0.1, 'triangle', 0.07, 160));
      shake(0.42);
    },
  },
  // The roll goes from her hand down the middle of the nave; she has it by heart, and it is lit from the first line.
  litany: {
    rows: [
      [-1.15, null],
      [-0.8, P({ ...UP, ...LEGS, lean: 0.1, twist: 0.5, rx: -0.5, rz: 0.66, re: -0.6, lx: -0.9, lz: 0.1, le: -2.1, up: 0.1, hx: 0.36, hy: -0.4 })],
      [-0.56, P({ ...UP, ...LEGS, lean: 0.26, twist: -0.5, rx: -0.2, rz: 0.8, re: -0.5, lx: -1.0, lz: -0.05, le: -0.2, up: 0.08, hx: 0.1, hy: 0.4 }), 'in'],
      [-0.12, P({ ...UP, ...LEGS, lean: -0.04, twist: -0.2, rx: -0.9, rz: 0.66, re: -0.9, lx: -1.35, lz: 0.05, le: -0.24, up: 0.16, hx: 0.3, hy: 0.1 })],
      [0, P({ ...UP, rb: -1.2, ...LEGS, lean: 0.2, twist: 0.24, rx: -1.5, rz: 0.3, re: -0.3, lx: -1.75, lz: 0.4, le: -0.1, up: 0.04, hx: -0.3 }), 'in'],
      [0.5, P({ ...UP, rb: -1.2, ...LEGS, lean: 0.12, twist: 0.2, rx: -1.4, rz: 0.34, re: -0.4, lx: -2.1, lz: 0.6, le: -0.16, up: 0.1, hx: -0.4 })],
      [1.05, null],
    ],
    stage(put, s, { m }) {
      const o = from(m);
      const len = KIT.skills.litany.l;
      const [sn, cs] = [sin(o.yaw), cos(o.yaw)];
      const at = (d) => [o.x + sn * d, o.z + cs * d];
      const n = 9;
      const long = (len - 1.4) / n;
      if (s < -0.56 || s > 1.1) return;
      const out = lerp(1.2, len - 0.2, s < 0 ? 1 - (1 - clamp01((s + 0.56) / 0.5)) ** 1.7 : 1);
      for (let i = 0; i < n; i++) {
        const a = 1.2 + i * long;
        const got = clamp01((out - a) / long);
        if (got < 0.03) continue;
        // Read, it burns away from her end to the other.
        const gone = ease(0.36 + i * 0.05, 0.66 + i * 0.05, s);
        const [x, z] = at(a + (got * long) / 2);
        const hot = s > -0.03 + i * 0.008;
        put(`leaf${i}`, hot ? READ : LEAF, x, m.y + 0.05 + (hot ? sin(s * 30 + i) * 0.02 + 0.03 : 0), z, { ry: o.yaw, sx: 1 - gone, sy: 1, sz: ((got * long) / PAGE) * (gone < 0.98 ? 1 : 0.001), s: gone < 0.98 ? 1 : 0 });
      }
      const [x, z] = at(out);
      const left = lerp(1.7, 0.7, (out - 1.2) / len);
      if (s < 0.4) put('roll', roll, x, m.y + 0.16 * left + 0.02, z, { ry: o.yaw, rx: out * 5, sx: 1, sy: left, sz: left, s: 1 - ease(0.25, 0.4, s) });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 1.4, s.l, s.w, { secs: 0.24, k: 0.6, tear: false });
      for (let k = 0; k < 8; k++) {
        const d = 2.2 + (k * (s.l - 3)) / 7;
        later(g, k * 0.03, () => geyser(g, x + sin(yaw) * d, y, z + cos(yaw) * d, s.w * 0.42, { color: L.hue, foam: 0xff9070, tall: 1 }));
      }
      thud(g, 58, 200, 0.18);
      // Nine lines, on one note and then another.
      for (let k = 0; k < 9; k++) later(g, k * 0.05, () => tone(g, [196, 196, 220, 196, 175, 196, 220, 262, 196][k], 0.3, 'triangle', 0.05, 0));
      sfx(98, 0.8, 'sawtooth', 0.06, -10);
      shake(0.44);
    },
  },
  // She has the cup over her head, and tips it; and there is always enough.
  communion: {
    rows: [
      [-1.2, null],
      [-0.78, P({ ...UP, ...LEGS, lean: -0.02, rx: -0.44, rz: 0.72, re: -0.6, lx: -1.3, lz: 0.1, le: -1.2, up: 0.2, hx: 0.24, hy: -0.1 })],
      [-0.36, P({ ...UP, ...LEGS, lean: -0.16, rx: -0.4, rz: 0.86, re: -0.5, lx: -2.7, lz: 0.06, le: -0.24, up: 0.34, hx: -0.42 })],
      [-0.1, P({ ...UP, ...LEGS, lean: -0.12, rx: -0.4, rz: 0.9, re: -0.5, lx: -2.62, lz: 0.12, le: -0.2, up: 0.36, hx: -0.4 })],
      [0, P({ ...UP, ...LEGS, lean: 0.14, rx: -0.9, rz: 0.5, re: -0.9, lx: -1.5, lz: 0.9, le: -0.2, up: 0.02, hx: 0.3, crouch: 0.03 }), 'in'],
      [0.42, P({ ...UP, ...LEGS, lean: 0.22, rx: -0.8, rz: 0.5, re: -0.9, lx: -1.15, lz: 1.0, le: -0.3, up: 0.04, hx: 0.42 })],
      [1.0, null],
    ],
    stage(put, s, { m }) {
      const o = from(m);
      // The one in her hand.
      if (s > -0.95 && s < 0.7) {
        m.model.parts.suit.offhand.getWorldPosition(HAND);
        const tip = ease(-0.4, -0.2, s) * 1.9 * (1 - ease(-0.08, 0.06, s));
        put('hers', s < -0.05 ? FULL : EMPTY, HAND.x, HAND.y - 0.12, HAND.z, { ry: o.yaw, rx: tip, s: 0.62 * ease(-0.95, -0.82, s) * (1 - ease(0.5, 0.7, s)) });
      }
      KIT.spots('communion', o.x, o.z, o.yaw).forEach((q, i) => {
        const up = ease(-0.98 + i * 0.05, -0.6 + i * 0.05, s) * (1 - ease(0.62, 0.95, s));
        if (up <= 0) return;
        const shake = s > -0.2 && s < 0.05 ? sin(s * 90 + i) * 0.05 : 0;
        put(`cup${i}`, s > -0.12 ? FULL : EMPTY, q.x, m.y + (up - 1) * 1.7, q.z, { ry: o.yaw + i * 1.3 + (1 - up) * 3, rz: shake, s: 1.9 });
      });
    },
    live(m, i) {
      if (i.at < -0.42 || i.at > -0.04) return;
      const o = from(m);
      const h = m.model.parts.suit.offhand.getWorldPosition(HAND);
      // Five streams, one to each cup, and each of them falls in it.
      for (const { R } of monsterEvents(m, 'poured', 110)) {
        const q = KIT.spots('communion', o.x, o.z, o.yaw)[min(4, (R() * 5) | 0)];
        const T = 0.42;
        const j = () => (R() - 0.5) * 0.3;
        m.game.fx.emit(h.x, h.y + 0.1, h.z, (q.x + j() - h.x) / T, (m.y + 1.3 - h.y) / T + 0.5 * 13 * T, (q.z + j() - h.z) / T, R() < 0.2 ? L.hi : R() < 0.5 ? L.hue : L.deep, 0.13 + R() * 0.08, T, 13);
      }
    },
    strike(m, { g, marks, shake }) {
      marks.forEach((q, i) => later(g, i * 0.025, () => {
        boom(g, L, q.x, q.y, q.z, q.r, { k: 0.8, light: i ? 0 : 5 });
        geyser(g, q.x, q.y + 0.6, q.z, q.r * 0.7, { color: L.hue, foam: L.hi, tall: 1.35 });
        chime(g, [523, 622, 392, 466, 587][i], 0.06, 2);
      }));
      thud(g, 48, 150, 0.2);
      shake(0.5);
    },
  },
  // Up the rope, hand over head; and down with it. It has not been rung in ninety years and is in tune.
  vesperbell: {
    rows: [
      [-1.25, null],
      [-0.8, P({ ...UP, ...LEGS, lean: -0.1, twist: 0.1, rx: -0.3, rz: 0.5, re: -0.9, lx: -2.95, lz: -0.05, le: -0.1, up: 0.42, hx: -0.5, hy: 0.1 })],
      [-0.5, P({ ...UP, ...LEGS, lean: 0.2, twist: 0.1, rx: -0.5, rz: 0.5, re: -0.9, lx: -1.5, lz: -0.05, le: -1.3, up: 0.02, hx: 0.3 }), 'in'],
      [-0.16, P({ ...UP, ...LEGS, lean: -0.14, twist: 0.12, rx: -0.3, rz: 0.52, re: -0.9, lx: -3.0, lz: -0.05, le: -0.06, up: 0.55, hx: -0.55, hy: 0.1 })],
      [0, P({ ...UP, ...LEGS, lean: 0.36, twist: -0.1, rx: -0.2, rz: 0.6, re: -1.0, lx: -0.7, lz: -0.04, le: -1.1, up: 0.0, crouch: 0.06, hx: 0.42 }), 'in'],
      [0.34, P({ ...UP, ...LEGS, lean: 0.3, twist: -0.08, rx: -0.24, rz: 0.6, re: -1.0, lx: -0.9, lz: -0.04, le: -1.3, up: 0.03, crouch: 0.04, hx: 0.5 })],
      [0.62, P({ ...UP, ...LEGS, lean: -0.06, rx: -0.36, rz: 0.5, re: -0.9, lx: -2.6, lz: -0.05, le: -0.3, up: 0.26, hx: -0.3 })],
      [1.15, null],
    ],
    stage(put, s, { m }) {
      if (s < -1.05 || s > 1.05) return;
      const o = from(m);
      const show = ease(-1.05, -0.72, s) * (1 - ease(0.78, 1.05, s));
      const top = m.y + 9.4 + (1 - show) * 5;
      // It is slow to start, and swings its widest as it speaks.
      const swing = sin((s + 0.02) * 7.4 + PI / 2) * lerp(0.1, 0.62, ease(-0.8, 0, s)) * (1 - ease(0.3, 1.05, s) * 0.7);
      const b = put('bell', bell, o.x, top, o.z, { ry: o.yaw, rx: swing, s: 1.75 });
      if (b) b.children[0].children[1].rotation.x = -swing * 0.5 - sin((s + 0.02) * 7.4 + PI / 2 - 0.7) * 0.34 * ease(-0.6, 0, s);
      m.model.parts.suit.offhand.getWorldPosition(HAND);
      // The rope: from the arm of the bell, behind it, to her hand, and a tail of it below.
      const [x, z] = [o.x + sin(o.yaw) * 0.5, o.z + cos(o.yaw) * 0.5];
      const head = top - 0.1;
      const [dx, dy, dz] = [HAND.x - x, HAND.y - 0.7 - head, HAND.z - z];
      const l = Math.hypot(dx, dy, dz);
      put('rope', rope, x, head, z, { ry: Math.atan2(dx, dz), rx: PI / 2 + Math.atan2(-dy, Math.hypot(dx, dz)), sx: 1.5, sz: 1.5, sy: l / ROPE });
    },
    live(m, i) {
      if (i.at > -0.5 && i.at < 0) gather(m, SILVER, i.point(0, 3), { rate: 14, r: 2.6 });
    },
    strike(m, { g, s, x, y, z, sfx, shake }) {
      hoop(g, L, x, y, z, s.r0, s.r, { secs: 0.26, n: 16, k: 0.6 });
      hoop(g, SILVER, x, y, z, s.r0, s.r * 0.98, { secs: 0.4, n: 10, k: 0.3 });
      for (let k = 0; k < 3; k++) later(g, k * 0.12, () => g.vfx.ring(x, y + 5.6 - k * 0.6, z, { color: k ? L.hi : 0xffffff, r0: 1.4, r1: 7 - k, life: 0.5, thick: 0.14 }));
      // One bell, and what a great one has in it: the strike, the hum under it, the third.
      sfx(147, 2.2, 'sine', 0.26, -3);
      sfx(294, 1.6, 'triangle', 0.13, -4);
      sfx(349, 1.2, 'sine', 0.08, -3);
      sfx(73, 2.4, 'sine', 0.2, -1);
      thud(g, 60, 900, 0.12);
      shake(0.6);
    },
  },
  // Her arms open, and her head goes back; there are nine of them about her; and she lets them go.
  ninewounds: {
    rows: [
      [-1.15, null],
      [-0.7, P({ ...LEGS, rb: -1.4, aim: 1, lean: 0.12, rx: -1.0, rz: -0.1, re: -1.5, lx: -1.0, lz: -0.1, le: -1.6, up: 0.16, hx: 0.5 })],
      [-0.3, P({ ...LEGS, rb: -1.5, aim: 1, lean: -0.2, rx: -0.3, rz: 1.45, re: -0.12, lx: -0.3, lz: 1.45, le: -0.1, up: 0.5, hx: -0.5, open: 1 })],
      [-0.08, P({ ...LEGS, rb: -1.5, aim: 1, lean: -0.28, rx: 0.1, rz: 1.5, re: -0.2, lx: 0.1, lz: 1.5, le: -0.2, up: 0.58, hx: -0.6, open: 1 })],
      [0, P({ ...LEGS, rb: -1.1, aim: 1, lean: 0.34, rx: -0.9, rz: 0.95, re: -0.1, lx: -0.9, lz: 1.0, le: -0.05, up: 0.06, crouch: 0.05, hx: 0.3, open: 1 }), 'in'],
      [0.36, P({ ...LEGS, rb: -1.1, aim: 1, lean: 0.4, rx: -0.6, rz: 1.0, re: -0.2, lx: -0.6, lz: 1.05, le: -0.2, up: 0.03, crouch: 0.05, hx: 0.5, open: 0.6 })],
      [0.95, null],
    ],
    stage(put, s, { m }) {
      if (s < -1.08 || s > 1.05) return;
      const o = from(m);
      const len = KIT.skills.ninewounds.l;
      for (let i = 0; i < 9; i++) {
        const a = o.yaw + (i / 9) * TAU;
        const t0 = -1.08 + i * 0.035;
        const come = ease(t0, t0 + 0.22, s);
        if (come <= 0) continue;
        // About her in a crown, turning into line; drawn back; and out.
        const turn = (1 - ease(-0.7, -0.24, s)) * 2.2;
        const d = s < -0.06 ? 1.7 - ease(-0.3, -0.08, s) * 0.8 : lerp(0.9, len - 2.4, clamp01((s + 0.06) / 0.14));
        const y = s < 0 ? lerp(4.5, 1.2, ease(-0.32, -0.02, s)) + sin(s * 5 + i * 0.7) * 0.06 * (s < -0.3 ? 1 : 0) : lerp(1.2, 0.7, clamp01(s / 0.1));
        const dip = s < -0.3 ? 0 : s < 0 ? 0.08 : 0.34 * ease(0.02, 0.12, s);
        put(`nail${i}`, nail, o.x + sin(a + turn) * d, m.y + y - ease(0.7, 1.05, s) * 1.6, o.z + cos(a + turn) * d, { ry: a + turn, rx: dip, rz: i, s: come * 1.12 });
      }
    },
    live(m, i) {
      if (i.at < -0.1) rise(m, SILVER, i.point(0, 1.9), { rate: 14, r: 2, up: 0.4, size: 0.08, life: 0.7, key: 'nails' });
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a, i) => {
        lane(g, L, x, y, z, a, 1.4, s.l, s.w, { secs: 0.18, k: 0.34, tear: false, streak: false });
        const [sn, cs] = [sin(a), cos(a)];
        beam(g, SILVER, { x: x + sn * 1.4, y: y + 1.2, z: z + cs * 1.4 }, { x: x + sn * (s.l - 1), y: y + 0.6, z: z + cs * (s.l - 1) }, 0.5, 0.22);
        later(g, 0.1 + i * 0.006, () => { scatter(g, x + sn * (s.l - 0.7), y + 0.3, z + cs * (s.l - 0.7), [SILVER.hi, SILVER.hue, L.hue], 7, 4, 0.1, 0.5, 9, 3); });
      });
      thud(g, 64, 620, 0.2);
      for (let k = 0; k < 9; k++) later(g, 0.08 + k * 0.014, () => sfx(1500 + (k % 4) * 170, 0.08, 'triangle', 0.045, -500));
      shake(0.52);
    },
  },
};

/* ------------------------------ the censer on its chain ------------------------------ */

const H = new THREE.Vector3();
const B = new THREE.Vector3();
const D = new THREE.Vector3();
const DOWN = new THREE.Vector3(0, -1, 0);
const Q = new THREE.Quaternion();
const N = new THREE.Quaternion();
/** From the eye down to the bottom of the ball, and the chain it always has out. */
const DROP = (BALL * 2.3 + 11) * CENSER * U;
const SHORT = 0.12;

/** It hangs from the crook and swings as she goes; or she has it, and it goes where she sends it. */
function hangCenser(p, i, m) {
  const c = p.censer;
  const k = m.obj.scale.x;
  if (!(k > 0.02)) return;
  p.crook.updateWorldMatrix(true, false);
  H.setFromMatrixPosition(p.crook.matrixWorld);
  const s = i.atk === 'censer' ? i.at : null;
  const read = (keys) => along(keys, s, i.windS, KIT.skills.censer.wind);
  const hers = s === null ? 0 : read(SWING.hers);
  const long = (s === null ? SHORT : read(SWING.long)) + DROP;
  const was = m.bob || (m.bob = { at: H.clone().addScaledVector(DOWN, long * k), v: new THREE.Vector3() });
  // A weight on a string: pulled to hang, held back by the air.
  const dt = min(0.05, i.dt);
  if (was.at.distanceTo(H) > 12 * k) { was.at.copy(H).addScaledVector(DOWN, long * k); was.v.set(0, 0, 0); }
  const n = 3;
  for (let j = 0; j < n; j++) {
    const h = dt / n;
    was.v.y -= (i.dead ? 60 : 16) * h;
    was.v.multiplyScalar(Math.exp((i.dead ? -5 : -1.6) * h));
    B.copy(was.at).addScaledVector(was.v, h);
    D.copy(B).sub(H);
    const l = D.length() || 1;
    D.multiplyScalar((long * k) / l);
    B.copy(H).add(D);
    if (h > 0) was.v.copy(B).sub(was.at).multiplyScalar(1 / h).clampLength(0, 9);
    was.at.copy(B);
  }
  if (hers > 0) {
    const a = m.yaw + read(SWING.turn) * TAU;
    const e = read(SWING.lift);
    D.set(sin(a) * sin(e), -cos(e), cos(a) * sin(e)).multiplyScalar(long * k).add(H);
    was.at.lerp(D, hers);
  }
  // Not through the floor: what chain there is lies along it instead, the way she fell.
  const floor = m.y + (i.dead ? BALL * CENSER * U * k : 0.06);
  if (was.at.y < floor) {
    was.at.y = floor;
    D.copy(was.at).sub(H).setY(0);
    if (D.lengthSq() < 0.01) D.set(-sin(m.yaw), 0, -cos(m.yaw));
    D.setLength(Math.sqrt(max(0.01, (long * k) ** 2 - (H.y - floor) ** 2)));
    was.at.set(H.x + D.x, floor, H.z + D.z);
  }
  D.copy(was.at).sub(H);
  const l = D.length() || 1;
  Q.setFromUnitVectors(DOWN, D.multiplyScalar(1 / l));
  p.root.updateWorldMatrix(true, false);
  p.root.getWorldQuaternion(N).invert();
  c.quaternion.copy(N).multiply(Q);
  c.position.copy(H);
  p.root.worldToLocal(c.position);
  const out = max(0, l / k - DROP);
  p.links.forEach((g, j) => { g.visible = out > (j + 0.3) * RUN * U; });
  p.ball.position.y = -out;
  (m.censerAt || (m.censerAt = new THREE.Vector3())).copy(H).addScaledVector(D, l - BALL * CENSER * U * k);
}

export default makeGrand('bloodabbess', {
  look: L,
  height: 2.5,
  rageText: 'THE CUPS ARE FULL',
  build: () => {
    const built = buildSuited({
      armor: { helm: 'marrowset', chest: 'marrowset', arms: 'marrowset', legs: 'marrowset', boots: 'marrowset' },
      look: { skin: 0xd8ccd0, hairStyle: 'bald', eye: 0xe01830, tunic: 0x1c1620, sleeve: 0x7e1524, pants: 0x5e0e1e, boots: 0x1c1620 },
      // Drawn out, like something on a tomb: long below, narrow above.
      form: { shoulders: 0.96, head: [0.94, 0.98, 0.94], chest: [0.96, 1.08, 0.96], arm: [0.92, 1.06, 0.92], fore: [0.94, 1.08, 0.94], hand: [0.8, 0.8, 0.8], thigh: [0.96, 1.3, 0.96], shin: [0.92, 1.24, 0.92], foot: [0.86, 0.9, 0.86] },
      right: { kind: 'marrowstaff', s: 1 },
      extras(parts, R) {
        R.shieldG.clear();
        // Hers has the censer loose on it, and more chain than anyone has seen the end of.
        const held = parts.suit.right;
        held.clear();
        const f = forge({ K: 1.7, x: [-14, 36], y: 16, z: [-33, 134] });
        crosier(f);
        held.add(meshGear(f.done({ whole: true }), STUFF));
        parts.crook = new THREE.Group();
        parts.crook.position.set(HOOK[0] * U, HOOK[1] * U, (HOOK[2] - 3) * U);
        held.add(parts.crook);
        parts.gown = gown();
        R.hip.add(parts.gown);
      },
    });
    const { parts, root } = built;
    parts.root = root;
    parts.censer = new THREE.Group();
    parts.ball = censer();
    parts.links = Array.from({ length: 7 }, (_, i) => { const g = links(); g.position.y = -i * RUN * U; return g; });
    parts.censer.add(parts.ball, ...parts.links);
    root.add(parts.censer);
    return built;
  },
  man: {
    stand: STAND,
    // She does not walk. Her knees move a little, out of habit.
    walk: { stride: 0.07, knee: 0.1, arm: 0.05, twist: 0.02, roll: 0.02, lean: 0.12, bob: 0 },
    moves,
    idle(T, t) {
      T.up += sin(t * 1.1) * 0.035;
      T.roll += sin(t * 0.6) * 0.02;
      // She tells her beads; and now and then she is listening to someone who is not there.
      T.le += sin(t * 1.9) * 0.06;
      const hark = max(0, sin(t * 0.33) - 0.6) * 2.5;
      T.hy += hark * 0.5;
      T.hx -= hark * 0.12;
    },
    // Whatever held her up lets go of her by degrees, and lays her out as she would have wished.
    fall: [
      [0, null],
      [0.42, P({ ...UP, ...LEGS, lean: -0.2, rx: -0.5, rz: 0.9, re: -0.4, lx: -0.5, lz: 0.9, le: -0.4, up: 0.5, hx: -0.6 }), 'out'],
      [0.95, P({ rb: -1.2, aim: 1, lean: 0.3, rx: -0.9, rz: 0.3, re: -0.8, lx: -0.8, lz: 0, le: -1.5, ll: -0.12, lr: -0.04, kl: 0.3, kr: 0.24, up: 0.0, crouch: 0.12, hx: 0.6 }), 'in'],
      [1.3, P({ rb: -1.2, aim: 1, lean: 0.1, rx: -0.9, rz: 0.2, re: -1.0, lx: -0.8, lz: -0.05, le: -1.7, ll: -0.1, lr: -0.04, kl: 0.24, kr: 0.2, up: 0.02, crouch: 0.1, hx: 0.2, tip: -0.2 })],
      [1.85, P({ rb: -1.3, aim: 1, lean: 0, rx: -0.12, rz: 0.1, re: -1.7, lx: -0.14, lz: 0.02, le: -2.1, up: 0.24, hx: 0.05, tip: -1.5, ll: 0, lr: 0, kl: 0.04, kr: 0.04 }), 'in'],
    ],
    extra(p, i, m) {
      const { t, gait = 0, dead, u, sp } = i;
      // The torn hem trails behind the way she goes.
      const back = 0.02 - (sp?.lean || 0) * 0.12 + gait * 0.08 + sin(t * 1.3) * 0.03;
      p.gown.rotation.x += (back - p.gown.rotation.x) * min(1, i.dt * 6);
      p.gown.rotation.z = sin(t * 0.9) * 0.03;
      p.gown.scale.y = dead ? 1 - 0.2 * ease(0.8, 1.2, u) : 1 + sin(t * 1.7) * 0.03;
      hangCenser(p, i, m);
    },
    last(m, at) {
      scatter(m.game, at.x, at.y + 0.4, at.z, [L.hue, L.deep, SILVER.hi], 30, 4, 0.12, 1.4, 6, 4);
      chime(m.game, 392, 0.12, 4);
    },
  },
  tones: { censer: [330, 0.5, 'triangle'], litany: [196, 0.9, 'triangle'], communion: [262, 0.8, 'sine'], vesperbell: [110, 0.9, 'sine'], ninewounds: [880, 0.6, 'triangle'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // It runs off the hem of her and does not reach the floor clean; and the censer is never out.
    drip(m, L, i.point(0, 0.3), { rate: i.enraged ? 12 : 5, r: 0.7 });
    if (m.censerAt) for (const { R } of monsterEvents(m, 'incense', i.enraged ? 26 : 12)) m.game.fx.emit(m.censerAt.x + (R() - 0.5) * 0.3, m.censerAt.y, m.censerAt.z + (R() - 0.5) * 0.3, (R() - 0.5) * 0.3, -0.3 - R() * 0.4, (R() - 0.5) * 0.3, R() < 0.4 ? 0x9e1a2d : 0x5a101c, 0.16 + R() * 0.14, 1.3, 0.1);
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
