import * as THREE from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { carvedBody } from '../fighterBody.js';
import { LOOKS, beam, boom, chime, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { BOING, DONE, MOVES, TOY, buildRegulon, coilIn, goes, goesDown, mouthIn } from '../regulon.js';
import { REGULON_U as U, regulonThings } from '../regulonForm.js';

/**
 * Regulon, the Clockwork Lion, who was to roar on the hour and has been stuck at the ninth since his spring broke
 * (src/data/grandBosses.js). He mauls with both paws, pounces on whoever stands off, sits back and breathes in for the
 * ninth roar, shakes the quills out of his mane in eight directions, and opens his mouth on the sun. His body is in
 * src/entities/grand/regulonForm.js, and how he goes in src/entities/grand/regulon.js.
 */
const L = LOOKS.brass;
const SUN = LOOKS.sun;
const { kit } = GRAND_KITS.clockworklion;
const { sin, cos, max, min, PI } = Math;
const TAU = PI * 2;
const clamp01 = (v) => min(1, max(0, v));
const smooth = (v) => { const u = clamp01(v); return u * u * (3 - 2 * u); };
const mouth = new THREE.Vector3();
const spring = new THREE.Vector3();
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };

/** One of his things, as it is put into the hall. */
const thing = (id, turn = 0) => () => {
  const { mat, joint } = hangForm(regulonThings(), U, undefined, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  const root = new THREE.Group();
  joint(root, [0, 0, 0], id).rotation.y = turn;
  return Object.assign(root, { mat });
};
// (A quill is carved with its point behind it.)
const quill = thing('dart', PI);
const sun = thing('sun');

/** What each of his attacks does to the hall. */
const moves = {
  // Up on his hind legs with both paws wide; then both come together on whatever is there, and rake back.
  maul: {
    strike(m, { g, yaw, marks: [q], point, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.75 });
      // Four claws to a paw, and both paws closing.
      for (const s of [-1, 1]) {
        const at = point(1, 0.7 + s * 0.12, s * 0.35);
        edge(g, L, at.x, at.y, at.z, yaw + s * 0.5, 4.4, { sweep: s * 1.6, thick: 0.9, life: 0.24 });
      }
      for (let k = -1.5; k < 2; k++) later(g, 0.08, () => beam(g, L, point(2.9, 0.12, k * 0.3), point(1.1, 0.06, k * 0.36), 0.4, 0.34));
      thud(g, 58, 380, 0.2);
      shake(0.45);
    },
  },
  // Down on his belly with his hindquarters working; then the whole hall is behind him.
  pounce: {
    strike(m, { g, marks: [q], yaw, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1.1 });
      const [fx, fz] = [sin(yaw), cos(yaw)];
      for (const s of [-1, 1]) for (let k = -1; k < 2; k++) {
        const w = s * 1.3 + k * 0.4;
        beam(g, L, { x: q.x + fz * w - fx * 1.6, y: q.y + 0.2, z: q.z - fx * w - fz * 1.6 }, { x: q.x + fz * w * 1.3 + fx * 1.8, y: q.y + 0.1, z: q.z - fx * w * 1.3 + fz * 1.8 }, 0.45, 0.4);
      }
      thud(g, 42, 200, 0.24);
      shake(0.7);
    },
  },
  // He sits back and breathes in, and everything within nine yards of him wishes that it were not.
  ninthroar: {
    live(m, i) {
      // The air goes in, along the floor and up.
      if (i.at < -0.06) for (const { R } of monsterEvents(m, 'breath', 46)) {
        const h = mouthIn(m, 0, mouth);
        const a = R() * TAU;
        const r = 5 + R() * 4;
        const [x, z] = [m.x + sin(a) * r, m.z + cos(a) * r];
        m.game.fx.emit(x, m.y + 0.2 + R() * 0.5, z, (h.x - x) * 1.7, (h.y - m.y) * 1.5, (h.z - z) * 1.7, R() < 0.6 ? L.dust : L.hi, 0.08 + R() * 0.06, 0.55, 0);
      }
    },
    strike(m, { g, s, x, y, z, sfx, shake }) {
      // Nine rings, one for every hour he has got to.
      for (let k = 0; k < 9; k++) {
        later(g, k * 0.075, () => {
          const h = mouthIn(m, 3, mouth);
          g.vfx.ring(h.x, h.y, h.z, { color: k % 3 ? L.hue : L.hi, r0: 0.6, r1: 4.2 + k * 0.5, life: 0.4, thick: 0.16 });
          g.vfx.ring(x, y + 0.08, z, { color: k % 2 ? L.hi : L.hue, r0: 1.4, r1: s.r, life: 0.42, thick: 0.34 });
          sfx(104 - k * 5, 0.2, 'sawtooth', 0.13, -16);
          shake(0.24);
        });
      }
      hoop(g, L, x, y, z, 1.4, s.r - 0.6, { secs: 0.3, n: 10, k: 0.5 });
      tone(g, 74, 1.1, 'sawtooth', 0.2, -30);
      tone(g, 148, 0.9, 'sawtooth', 0.1, -50);
      chime(g, 440, 0.07, 3);
    },
  },
  // He folds up like a hedgehog; and then he shakes himself.
  manequills: {
    stage(put, at, { m }) {
      if (at < 0 || at > 1) return;
      const o = from(m);
      kit.lines('manequills', o.yaw).forEach((a, i) => {
        // Three to a line, side by side, one after another; they stand in the floor where they come down.
        for (let k = 0; k < 3; k++) {
          const d = 13 - ((k * 5 + i * 3) % 7) * 1.35;
          const t = clamp01((at - k * 0.02) / (0.05 + d * 0.016));
          const w = (k - 1) * 0.55;
          const r = 1.5 + (d - 1.5) * t;
          const [x, z] = [o.x + sin(a) * r + cos(a) * w, o.z + cos(a) * r - sin(a) * w];
          const landed = at - k * 0.02 - (0.05 + d * 0.016);
          const lean = t < 1 ? 0.12 + t * 0.7 : 1 + sin(at * 60 + i) * 0.14 * max(0, 1 - landed * 4);
          const s = 2.3 * (1 - clamp01((at - 0.7) / 0.25));
          // Its point goes into the floor; the rest of it stands out behind.
          const long = 12 * U * s;
          put(`q${i}${k}`, quill, x - sin(a) * cos(lean) * long * t, m.y + 3.7 * (1 - t ** 1.7) + sin(lean) * long * t * 0.94, z - cos(a) * cos(lean) * long * t, { ry: a, rx: lean, rz: t < 1 ? at * 26 : 0, s });
        }
      });
    },
    strike(m, { g, s, x, y, z, lines, point, sfx, shake }) {
      for (const a of lines) lane(g, L, x, y, z, a, 1.6, s.l, s.w, { secs: 0.24, k: 0.32, tear: false });
      const h = point(1.2, 2.2);
      scatter(g, h.x, h.y, h.z, L.chips, 24, 7, 0.12, 0.6, 6, 2);
      for (let k = 0; k < 8; k++) later(g, 0.02 + k * 0.03, () => sfx(1500 - k * 110, 0.07, 'triangle', 0.09, -400));
      thud(g, 90, 900, 0.14);
      shake(0.4);
    },
  },
  // Every claw in the floor and his jaw off its catch, and there is the sun behind it.
  sunmouth: {
    stage(put, at, { m, t }) {
      // It swells between his teeth before it comes out.
      const k = at < 0 ? smooth((at + 0.85) / 0.75) : max(0, 1 - at / 0.8);
      if (k <= 0.01) return;
      const h = mouthIn(m, 5.5 * k, mouth);
      put('sun', sun, h.x, h.y, h.z, { ry: t * 2.4, rz: t * 1.7, s: (0.2 + 0.8 * k) * (1 + sin(t * 31) * 0.05) * 3.4 });
    },
    live(m, i) {
      const h = mouthIn(m, 4, mouth);
      if (i.at < 0) gather(m, SUN, { x: h.x, y: h.y, z: h.z }, { rate: 40, r: 3.2 });
      else if (i.at < 0.75) for (const { R } of monsterEvents(m, 'sunburst', 56)) {
        const a = m.yaw + [-1, 0, 1][(R() * 3) | 0] * 0.4 + (R() - 0.5) * 0.14;
        const v = 14 + R() * 8;
        m.game.fx.emit(h.x, h.y, h.z, sin(a) * v, -2.4 - R() * 1.5, cos(a) * v, R() < 0.35 ? SUN.hi : R() < 0.7 ? SUN.hue : SUN.deep, 0.14 + R() * 0.16, 0.65, -0.6);
      }
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      const { x: hx, y: hy, z: hz } = mouthIn(m, 4, mouth);
      for (const a of lines) {
        lane(g, SUN, x, y, z, a, 2.2, s.l, s.w, { secs: 0.26, k: 0.8 });
        beam(g, SUN, { x: hx, y: hy, z: hz }, { x: x + sin(a) * s.l, y: y + 0.4, z: z + cos(a) * s.l }, 1.35, 0.5);
      }
      g.vfx.flash(hx, hy, hz, SUN.hue, 6, 0.4, 16);
      sfx(330, 0.9, 'triangle', 0.14, 220);
      sfx(82, 0.9, 'sawtooth', 0.14, -30);
      chime(g, 880, 0.08, 4);
      shake(0.55);
    },
  },
};

/** The noises he makes when he has only himself for company: each as often as its time comes round. */
const NOISES = {
  tenth: [[BOING, (g, m) => {
    tone(g, 240, 0.7, 'triangle', 0.1, 420);
    const q = coilIn(m, spring);
    scatter(g, q.x, q.y, q.z, [L.hi, L.hue], 5, 3, 0.07, 0.6, 6, 1);
  }], [BOING + 0.3, (g) => tone(g, 320, 0.4, 'triangle', 0.05, 260)]],
  toy: [[TOY.down, (g) => chime(g, 1300, 0.05, 2)], [1.9, (g) => tone(g, 900, 0.08, 'triangle', 0.05, -200)], [2.9, (g) => tone(g, 820, 0.08, 'triangle', 0.05, -200)], [3.9, (g) => tone(g, 860, 0.08, 'triangle', 0.05, -200)]],
};

export default makeGrand('clockworklion', {
  look: L,
  height: 3.4,
  rageText: 'THE SPRING LETS GO',
  flare: [0.4, 0.2, 0.03],
  build: buildRegulon,
  body: carvedBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, v]) => [k, { ...v, stage: moves[k].stage }])), goes, dies: goesDown, gone: DONE.gone }),
  head: { fwd: 2, up: 2.1 },
  tones: { maul: [128, 0.45, 'sawtooth'], pounce: [176, 0.35, 'sawtooth'], ninthroar: [62, 1.2, 'triangle'], manequills: [620, 0.6, 'triangle'], sunmouth: [220, 1.0, 'triangle'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    if (i.enraged) {
      const q = coilIn(m, spring);
      rise(m, SUN, { x: q.x, y: q.y, z: q.z }, { rate: 14, r: 0.7, up: 2, key: 'spark' });
    }
    const B = m.regulon;
    if (B) {
      const T = m.habit && B.T;
      if (T != null && B.heard != null && T > B.heard) for (const [at, f] of NOISES[m.habit] || []) if (B.heard < at && T >= at) f(m.game, m);
      B.heard = T || null;
    }
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
