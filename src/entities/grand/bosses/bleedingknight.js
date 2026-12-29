import { Group, MeshBasicMaterial } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { lerp } from '../../forgeKit.js';
import { hangForm } from '../../formRig.js';
import { geyser } from '../../impactFx.js';
import { DONE, MOVES, buildAldric, letsGo } from '../aldric.js';
import { ALDRIC_U as U, aldricForm } from '../aldricForm.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { LOOKS, boom, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';

/**
 * Ser Aldric Vane, the Bleeding Knight: the first of Castle Sangrave's household, on his feet in the gatehouse where he
 * was left (src/data/grandBosses.js). He fights as he prayed, slowly and from the knees up, with the Weeping Oath in both
 * hands: he cuts wide, he runs a man down as he would at the lists, he puts the point in the floor and the floor bleeds,
 * he breaks his oath over his knee and the ring of it knocks a hall down, and he throws what runs off the blade.
 */
const L = LOOKS.blood;
const KIT = GRAND_KITS.bleedingknight.kit;
const { cos, max, min, sin } = Math;
const clamp01 = (v) => max(0, min(1, v));

/** The carved pieces that are the hall's and not his, each once. */
let hung = null;
const piece = (id) => () => { const g = new Group(); (hung ||= hangForm(aldricForm(), U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, [0, 0, 0], id); return g; };
const [briars, crescent, pool] = ['briars', 'crescent', 'pool'].map(piece);
/** Where the attack was aimed when he began it. */
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
/** Up, and a little further than it means to. */
const springs = (k) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
/** When each of the three has left his sword, before they all go; and how it hangs there: [when, how far to his right, how high, how it is rolled]. */
const CUTS = [[-0.5, -1.5, 2.4, 0.42], [-0.27, 1.5, 2.9, -0.5], [-0.02, 0, 2, 0]];

const moves = {
  // The great sword goes back over his right shoulder and comes through at the height of a man's belt.
  redcleave: {
    strike(m, { g, yaw, marks: [q], point, sfx, shake }) {
      const at = point(0.3, 0.72);
      edge(g, L, at.x, at.y, at.z, yaw, 7.4, { sweep: 2.7, thick: 2.2, life: 0.3 });
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.9 });
      thud(g, 52, 240, 0.2);
      later(g, 0.05, () => sfx(1100, 0.16, 'sawtooth', 0.05, -800));
      shake(0.5);
    },
  },
  // The point goes level under his arm and he runs, as he would with a lance.
  tilt: {
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 0.8, s.l, s.w, { secs: 0.4, k: 0.55 });
      thud(g, 46, 130, 0.22);
      for (let k = 0; k < 4; k++) later(g, 0.06 + k * 0.11, () => { sfx(74, 0.12, 'square', 0.12, -30); shake(0.18); });
    },
  },
  // On one knee, the sword stood on its point; both hands lean on it, and it goes into the floor to the cross.
  bleedground: {
    // It wells up at each place, and there are briars in it, each with a rose; and they go back down.
    stage(put, at, { m }) {
      const w = from(m);
      KIT.spots('bleedground', w.x, w.z, w.yaw).forEach((q, j) => {
        const goes = clamp01((1.12 - at) / 0.26);
        const wells = clamp01((at + 0.62 - j * 0.03) / 0.5);
        const y = m.game.world.heightAt(q.x, q.z);
        put(`pool${j}`, pool, q.x, y + 0.03, q.z, { ry: j * 1.7, s: (q.r / (11.4 * U)) * wells * goes, sy: 1.6 });
        const k = clamp01((at - 0.02 - j * 0.035) / 0.13);
        if (k > 0 && goes > 0) put(`briars${j}`, briars, q.x, y - 3.8 * (1 - goes), q.z, { ry: j * 2.3 + 0.9 * (1 - k), s: 2.5, sx: 2.5 * (0.4 + 0.6 * k), sz: 2.5 * (0.4 + 0.6 * k), sy: 2.5 * max(0.02, springs(k)) });
      });
    },
    live(m, i) {
      if (i.at < -0.05) gather(m, L, i.point(0.4, 1.3), { rate: 20, r: 3 });
    },
    strike(m, { g, y, marks, point, sfx, shake }) {
      const at = point(0.56);
      boom(g, L, at.x, y, at.z, 2, { k: 0.5, light: 3 });
      marks.forEach((q, i) => later(g, 0.03 + i * 0.04, () => {
        boom(g, L, q.x, q.y, q.z, q.r, { k: 0.6, light: i ? 0 : 4 });
        geyser(g, q.x, q.y, q.z, q.r * 0.6, { color: L.hue, foam: L.hue, tall: 0.9 });
      }));
      thud(g, 40, 90, 0.24);
      later(g, 0.12, () => sfx(210, 0.7, 'triangle', 0.09, -120));
      shake(0.62);
    },
  },
  // He holds the sword out flat before him, as a man does to swear on it, and brings it down across his knee.
  brokenoath: {
    strike(m, { g, s, x, y, z, point, sfx, shake }) {
      const at = point(0.5, 0.7);
      scatter(g, at.x, at.y, at.z, [0xffffff, L.hi, L.hue], 26, 7, 0.12, 0.8, 7, 3);
      hoop(g, L, x, y, z, s.r0, s.r, { secs: 0.16, n: 12, k: 0.6 });
      thud(g, 58, 420, 0.22);
      later(g, 0.03, () => sfx(1480, 0.9, 'triangle', 0.1, -900));
      shake(0.55);
    },
  },
  // Three cuts in one breath; and what each leaves in the air hangs there till the last of them, and then they go.
  crescent: {
    stage(put, at, { m, t, windS }) {
      const w = from(m), s = KIT.skills.crescent, [sn, cs] = [sin(w.yaw), cos(w.yaw)];
      const wrote = at < 0 ? (at * MOVES.crescent.wind) / windS : at;
      KIT.lines('crescent', w.yaw).forEach((yaw, j) => {
        const [when, side, high, roll] = CUTS[j];
        const k = clamp01((wrote - when) / 0.09);
        if (k <= 0 || at > 0.46) return;
        const goes = clamp01(at / 0.36), d = lerp(1.9, s.l - 0.6, 1 - (1 - goes) ** 1.5);
        const off = side * (1 - goes) ** 2;
        put(`cut${j}`, crescent, w.x + sin(yaw) * d - cs * off, m.y + lerp(high + 0.07 * sin(t * 9 + j), 1, min(1, goes * 3)), w.z + cos(yaw) * d + sn * off,
          { ry: yaw, rz: roll * (1 - goes) + 0.12 * sin(at * 30 + j) * goes, s: 2.1 * k * clamp01((0.46 - at) / 0.1), sy: 2.1 });
      });
    },
    strike(m, { g, s, x, y, z, yaw, lines, point, shake }) {
      const at = point(0.26, 0.74);
      edge(g, L, at.x, at.y, at.z, yaw, 6.6, { sweep: 2.6, thick: 1.8, life: 0.28 });
      // Each down its own line, and it is all over the floor at the end of that.
      for (const a of lines) {
        lane(g, L, x, y, z, a, 1.6, s.l, s.w, { secs: 0.34, k: 0.36, tear: false, streak: false });
        later(g, 0.36, () => scatter(g, x + sin(a) * (s.l - 0.6), y + 0.9, z + cos(a) * (s.l - 0.6), [L.hi, L.hue], 14, 5, 0.12, 0.7, 7, 2));
      }
      thud(g, 70, 520, 0.16);
      tone(g, 900, 0.3, 'sawtooth', 0.05, -700);
      shake(0.4);
    },
  },
};

export default makeGrand('bleedingknight', {
  look: L,
  height: 2.35,
  rageText: 'THE OATH BREAKS AGAIN',
  build: buildAldric,
  body: fighterBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])), dies: letsGo, gone: DONE.gone }),
  tones: { redcleave: [150, 0.4, 'sawtooth'], bleedground: [96, 0.7, 'triangle'], brokenoath: [220, 0.6, 'triangle'], crescent: [190, 0.4, 'sawtooth'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    if (i.enraged) rise(m, L, i.point(0, 0.2), { rate: 16, r: 1.2 });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
