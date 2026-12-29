import { Group, MeshBasicMaterial } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { monsterEvents } from '../../monsterDice.js';
import { ease, lerp } from '../../forgeKit.js';
import { hangForm } from '../../formRig.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { LOOKS, beam, boom, drip, gather, lane, later, scatter, thud, tone } from '../looks.js';
import { CAST, DONE, HAUL, MOVES, buildGristle, comesApart, railAt } from '../gristle.js';
import { GRISTLE_U as U, gristleForm } from '../gristleForm.js';

/**
 * Gristle, the Stitched Larder (src/data/grandBosses.js). It chops, which it is good at; it swings a hook round on its
 * chain and lets it go down the floor, and whoever it finds comes back with it; it has eaten something, and holds its
 * belly, and is sick in three directions; it gets off the ground, which nobody expects, and comes down flat; and it
 * throws the hook over the rail in the roof and hangs on it, and the rest of the larder comes down.
 */
const KIT = GRAND_KITS.larderthing.kit;
const L = LOOKS.meat;
const IRON = LOOKS.iron;
/** What it had for dinner: gravy. */
const GRAVY = { ...LOOKS.meat, hi: 0xf6e2ac, hue: 0xb8843a, deep: 0x5e3c18, chips: [0xb8843a, 0x7a5224, 0xe0c080], dust: 0x8a7450, mark: 0x2c1a08 };
/** And what the pantry is made of. */
const STORE = { ...LOOKS.stone, hi: 0xffe2b0, hue: 0xc89858, deep: 0x6a4626, chips: [0x86643e, 0x5a3c22, 0xe0c080, 0xb8683a], dust: 0x9a8868, mark: 0x1a1008 };
const { sin, cos, max, min, PI } = Math;
/** Where a blow of its was laid out from. */
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };

/** The carved pieces that are the hall's and not its own, each once. */
let hung = null;
const piece = (id) => () => { const g = new Group(); (hung ||= hangForm(gristleForm(), U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, [0, 0, 0], id); return g; };
const rail = piece('rail');
/**
 * What comes down with the rail, and where it does: [the piece, how high its middle is over its foot, how high it lies, how it lies, how big]. (One unit
 * of a piece is U metres, before it is made so big.)
 */
const STORES = [['ham', -8, 0.68, [1.4, 0, 0.2]], ['barrel', 5.6, 0.05, [0, 0, 0]], ['cheese', 1.9, 0.05, [0, 0, 0]], ['pot', 4.4, 0.04, [0, 0, 0]], ['sack', 5, 0.04, [0, 0, 0]], ['ham', -8, 0.57, [1.5, 0, -0.3]], ['cheese', 1.9, 0.05, [0.04, 0, 0]]].map(([id, mid, lies, turn]) => ({ make: piece(id), mid, lies, turn }));
const SIZE = 2.7;

const moves = {
  // The big arm goes up and over, hangs there, and comes down as it has ten thousand times.
  slabchop: {
    strike(m, { g, y, yaw, marks: [q], shake }) {
      boom(g, IRON, q.x, q.y, q.z, q.r, { k: 1.1 });
      boom(g, L, q.x, q.y, q.z, q.r * 0.6, { k: 0.4, light: 0, crack: false });
      const [s, c] = [sin(yaw), cos(yaw)];
      // The cut itself, in the flags.
      beam(g, IRON, { x: q.x - s * q.r, y: y + 0.2, z: q.z - c * q.r }, { x: q.x + s * q.r, y: y + 0.15, z: q.z + c * q.r }, 0.9, 0.4);
      thud(g, 40, 300, 0.26);
      later(g, 0.04, () => tone(g, 1250, 0.35, 'triangle', 0.08, -700));
      shake(0.62);
    },
  },
  // Round, and round, and away it goes.
  meathook: {
    live(m, i) {
      // It is dragged home along the flags.
      if (i.at > CAST.takes && i.at < CAST.home) for (const { R } of monsterEvents(m, 'drags', 46)) { const w = from(m); const d = lerp(CAST.far, 2.6, ease(CAST.takes, CAST.home, i.at)); m.game.fx.emit(w.x + sin(w.yaw) * d, m.y + 0.12, w.z + cos(w.yaw) * d, (R() - 0.5) * 3, 1 + R() * 1.6, (R() - 0.5) * 3, R() < 0.5 ? IRON.hi : 0xffc060, 0.05 + R() * 0.05, 0.36, 7); }
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, IRON, x, y, z, yaw, 1.6, s.l, s.w, { secs: 0.2, k: 0.4 });
      thud(g, 60, 480, 0.18);
      for (let k = 0; k < 7; k++) later(g, 0.02 + k * 0.03, () => sfx(900 + (k % 3) * 160, 0.05, 'square', 0.05, -300));
      // And back: it is dragged along the floor, and so is whoever is on it.
      later(g, 0.32, () => {
        for (let k = 0; k < 7; k++) later(g, k * 0.055, () => { const d = 17 - k * 2.2; scatter(g, x + sin(yaw) * d, y + 0.2, z + cos(yaw) * d, [IRON.hi, IRON.hue, L.hue], 7, 3, 0.09, 0.4, 7, 2); sfx(420 - k * 30, 0.07, 'sawtooth', 0.07, -120); });
        shake(0.34);
      });
      shake(0.32);
    },
  },
  // It puts a hand on its belly and looks up, as people do; and then it cannot help it.
  retch: {
    live(m, i) {
      const h = i.point(0.62, 1.62);
      if (i.at < -0.1) return drip(m, GRAVY, h, { rate: 8, r: 0.3 });
      if (i.at < 0 || i.at > 0.6) return undefined;
      for (const { R } of monsterEvents(m, 'sick', 90)) {
        const a = m.yaw + (R() - 0.5) * 1.1;
        const v = 9 + R() * 7;
        // Out of its mouth; and the door has come open.
        const q = R() < 0.4 ? i.point(0.62, 1.1, (R() - 0.5) * 0.4) : h;
        m.game.fx.emit(q.x, q.y, q.z, sin(a) * v, 1 + R() * 2.4, cos(a) * v, [GRAVY.hue, GRAVY.deep, GRAVY.hi, GRAVY.hue][(R() * 4) | 0], 0.14 + R() * 0.12, 0.8, 13);
      }
      return undefined;
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a) => {
        lane(g, GRAVY, x, y, z, a, 2.4, s.l, s.w, { secs: 0.36, k: 0.6, tear: false, streak: false });
        g.vfx.streak({ x: x + sin(a) * 2, y: y + 3, z: z + cos(a) * 2 }, { x: x + sin(a) * s.l * 0.8, y: y + 0.4, z: z + cos(a) * s.l * 0.8 }, { color: GRAVY.hue, width: 1.5, life: 0.34 });
      });
      for (let k = 0; k < 5; k++) later(g, k * 0.09, () => sfx(96 + (k % 2) * 40, 0.12, 'sawtooth', 0.13, -30));
      thud(g, 54, 130, 0.14);
      shake(0.36);
    },
  },
  // Down it goes on its hams; and up; and it opens its arms to you.
  bellyflop: {
    live(m, i) {
      if (i.at < -0.44) gather(m, L, i.point(0, 0.3), { rate: 12, r: 2.4 });
    },
    strike(m, { g, marks: [q], sfx, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.8 });
      boom(g, STORE, q.x, q.y, q.z, q.r * 0.92, { k: 1.2, light: 0 });
      later(g, 0.08, () => { g.vfx.ring(q.x, q.y + 0.3, q.z, { color: STORE.hi, r0: 2, r1: q.r * 1.15, life: 0.46, thick: 0.18 }); sfx(120, 0.24, 'triangle', 0.16, -60); });
      later(g, 0.24, () => { for (let k = 0; k < 5; k++) { const a = k * 1.26 + q.x; g.fx.dust(q.x + sin(a) * 3, q.y, q.z + cos(a) * 3, 3, 2, STORE.dust); } thud(g, 48, 90, 0.12); });
      thud(g, 32, 86, 0.3);
      shake(0.9);
    },
  },
  // Up goes the hook, into the dark, and finds the rail; and it hangs its whole weight on that.
  pantry: {
    stage(put, s, { m }) {
      const o = from(m);
      const [sn, cs] = [sin(o.yaw), cos(o.yaw)];
      if (s > -0.8 && s < 0.7) {
        const [x, h] = railAt(s);
        put('rail', rail, o.x + sn * x, m.y + h, o.z + cs * x, { ry: o.yaw, rx: s > 0 ? 0.3 * min(1, s * 8) : 0, rz: s < 0 ? (s > HAUL.hangs - 0.05 ? sin(s * 26) * 0.03 : 0) : 0.05 * max(0, 1 - s * 5), s: 2.45 * (1 - ease(0.5, 0.7, s)) });
      }
      KIT.spots('pantry', o.x, o.z, o.yaw).forEach((q, i) => {
        const { make, mid, lies, turn } = STORES[i];
        const a = o.yaw + i * 1.9;
        const t0 = -0.34 - (i % 3) * 0.03;
        if (s < t0 || s > 1.25) return;
        const side = i % 2 ? 1 : -1;
        // It comes down turning about its middle, bounces the once, and stands.
        const hop = s > 0 ? max(0, sin(min(1, s / 0.3) * PI)) * 0.9 : 0;
        const y = s < 0 ? lies + 13 * (s / t0) ** 1.4 : lies + hop;
        const size = SIZE * (s > 0.9 ? 1 - ease(0.9, 1.25, s) : 1);
        const over = s < 0 ? s * 9 * side : 0.3 * side * sin(min(1, s / 0.3) * PI);
        const rise = mid * U * size;
        const rx = turn[0] + over;
        put(`store${i}`, make, q.x - sin(a) * rise * (sin(rx) - sin(turn[0])), m.game.world.heightAt(q.x, q.z) + y + rise * (cos(turn[0]) - cos(rx)), q.z - cos(a) * rise * (sin(rx) - sin(turn[0])), { ry: a, rx, rz: turn[2], s: size });
      });
    },
    strike(m, { g, marks, point, sfx, shake }) {
      marks.forEach((q, i) => later(g, i * 0.018, () => boom(g, i % 3 === 0 ? L : STORE, q.x, q.y, q.z, q.r, { k: 0.6, light: i ? 0 : 4 })));
      const at = point(0.9, 0.2);
      scatter(g, at.x, at.y, at.z, [IRON.hi, IRON.hue], 16, 5, 0.1, 0.5, 8, 3);
      thud(g, 44, 170, 0.24);
      // Pans, mostly.
      for (let k = 0; k < 6; k++) later(g, 0.02 + k * 0.05, () => sfx([880, 620, 1180, 740, 990, 560][k], 0.16, 'triangle', 0.08, -160));
      shake(0.6);
    },
  },
};

export default makeGrand('larderthing', {
  look: L,
  height: 2.6,
  rageText: 'IT IS STILL HUNGRY',
  flare: [0.2, 0.09, 0.05],
  build: buildGristle,
  body: fighterBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])), dies: comesApart, gone: DONE.gone }),
  tones: { slabchop: [92, 0.6, 'sawtooth'], meathook: [240, 0.7, 'triangle'], retch: [70, 0.8, 'sawtooth'], bellyflop: [110, 0.7, 'triangle'], pantry: [180, 0.8, 'square'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // It drips.
    drip(m, GRAVY, i.point(0.36, 0.86), { rate: 3, r: 0.5 });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
