import { Group, MeshBasicMaterial } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { clamp } from '../../../engine/voxel.js';
import { hangForm } from '../../formRig.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { LOOKS, beam, boom, chime, edge, gather, hoop, lane, later, rise, scatter, thud } from '../looks.js';
import { buildOramund, DONE, goesDown, MOVES } from '../oramund.js';
import { BLOCK, GREAT, LETTER, LETTERS, ORAMUND_U as U, oramundThings, RULE, SEAL } from '../oramundForm.js';
import { along } from '../track.js';

/**
 * Justicar Oramund, the Weigher, Keeper of the sixth hall of the Starfall Orrery (src/data/grandBosses.js): a dwarf as
 * broad as he is tall, who bound his own eyes so that nobody could say he had looked. He goes by weight. He has a gavel
 * that was a barrel in the one hand and a balance in the other, with a heart in one pan of it and a feather in the
 * other; and whatever he does, that tips first. What he calls for comes down on chains out of the roof.
 *
 * How he stands and moves and goes down is src/entities/grand/oramund.js; here is what he does to the hall.
 */
const TYPE = 'weigher';
const B = LOOKS.brass, LAMP = LOOKS.lamp, IRON = LOOKS.iron;
const KIT = GRAND_KITS[TYPE].kit, SK = KIT.skills;
const TAU = Math.PI * 2;
/** A place `out` to his weapon side of (x, z) and `ahead` of it. */
const beside = (x, z, yaw, ahead, out) => ({ x: x + Math.sin(yaw) * ahead + Math.cos(yaw) * out, z: z + Math.cos(yaw) * ahead - Math.sin(yaw) * out });

/* ------------------------------ what he calls for ------------------------------ */

let hung = null;
/** A joint to hang a piece of it on: the same brass and steel as he has on, but its own light. */
const piece = (id, y = 0) => () => { const g = new Group(); (hung ||= hangForm(oramundThings(), U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, [0, y, 0], id); return g; };
/** One pan of the great scales, heaped, on its chain (it stands on its own floor); weights with his marks on them; the long rule; his seal; and the letters of a sentence. */
const greatPan = piece('great', GREAT.high);
const [steelWeight, brassWeight, leastWeight, longRule, seal] = ['iron', 'gold', 'least', 'rule', 'seal'].map((id) => piece(id));
const letters = LETTERS.map((n, i) => piece(`letter${i}`));

/** What each of his attacks does to it: `stage` for as long as it runs, `live` what comes off him, and `strike` as it lands. */
const moves = {
  // He holds the balance out, and it goes the one way, and then the other. The gavel comes down on that.
  verdict: {
    stage(put, s, { m, wrote }) {
      if (s < 0 || s > 1.1) return;
      const q = KIT.blastAt('verdict', ...from(m)), k = clamp(s / 0.07, 0, 1), gone = clamp((s - 0.75) / 0.35, 0, 1);
      put('seal', seal, q.x, m.y + 0.07, q.z, { ry: from(m)[2], sy: 5 * (1 - gone) + 0.05, s: (SK.verdict.r / (SEAL * U)) * (1.25 - 0.25 * k) });
      void wrote;
    },
    live(m, i) {
      if (i.at < -0.05) gather(m, B, i.point(-0.35, 2.3, -0.4), { rate: 22, r: 1.8 });
    },
    strike(m, { g, yaw, marks: [q], sfx, shake }) {
      boom(g, B, q.x, q.y, q.z, q.r, { k: 1.1, light: 6 });
      // The rim of the seal, struck: a ray for every hour of it.
      for (let n = 0; n < 12; n++) {
        const a = yaw + (n / 12) * TAU, r0 = q.r * 0.55, r1 = q.r * 1.02;
        beam(g, LAMP, { x: q.x + Math.sin(a) * r0, y: q.y + 0.2, z: q.z + Math.cos(a) * r0 }, { x: q.x + Math.sin(a) * r1, y: q.y + (n % 3 ? 0.4 : 1.3), z: q.z + Math.cos(a) * r1 }, 0.16, 0.3);
      }
      g.vfx.ring(q.x, q.y + 0.3, q.z, { color: LAMP.hue, r0: q.r * 0.3, r1: q.r * 1.1, life: 0.6, thick: 0.12, delay: 0.06 });
      thud(g, 40, 190, 0.26);
      chime(g, 392, 0.08, 3);
      later(g, 0.12, () => sfx(56, 0.4, 'square', 0.12, -20));
      shake(0.7);
    },
  },

  // His arms are the beam: down on the one side, down on the other, and then both.
  scalestip: {
    stage(put, s, { m, windS, wrote }) {
      const [x, z, yaw] = from(m), [left, right, ahead] = KIT.spots('scalestip', x, z, yaw);
      // Down on their chains, one over the other by turns as he tips; then both, all at once. The chains take them back.
      const up = s < 0 ? null : s < 0.42 ? Math.abs(Math.sin((s / 0.14) * Math.PI)) * 0.3 * Math.exp(-s * 9) : 15 * clamp((s - 0.42) / 0.75, 0, 1) ** 2;
      if (s < 1.17) for (const [key, q, rows] of [['left', left, [[-1.1, 15], [-0.78, 4], [-0.52, 2.3], [-0.26, 5.6], [-0.1, 5], [0, 0, 'in']]], ['right', right, [[-1.1, 15], [-0.78, 4], [-0.52, 5.6], [-0.26, 2.3], [-0.1, 5], [0, 0, 'in']]]]) {
        put(key, greatPan, q.x, m.y + (up ?? along(rows, s, windS, wrote)), q.z, { ry: yaw + s * 0.2, s: (q.r * 0.97) / (GREAT.r * U) });
      }
      const f = -s / 0.5;
      if (f < 1 && s < 0.9) put('one', steelWeight, ahead.x, m.y + (f > 0 ? 15 * (1 - (1 - f) ** 2) : 0), ahead.z, { ry: yaw, s: (1.68 / (BLOCK.r * U)) * clamp((0.9 - s) / 0.2, 0, 1) });
    },
    live(m, i) {
      if (i.at < 0) for (const q of KIT.spots('scalestip', ...from(m))) rise(m, B, { x: q.x, y: m.y + 0.1, z: q.z }, { rate: 9, r: q.r, up: 0.8, key: `pan${Math.round(q.r * 10)}` });
    },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((q, n) => {
        boom(g, n === 2 ? IRON : B, q.x, q.y, q.z, q.r, { k: n === 2 ? 1 : 0.7, light: 3 });
        g.vfx.debris(q.x, q.y + 0.6, q.z, { color: n === 2 ? IRON.chips : B.chips, count: 9, speed: 5, up: 7, size: [0.12, 0.34], spread: q.r * 0.5, life: 2.4, dust: B.dust });
        g.vfx.plume(q.x, q.y + 0.1, q.z, { color: [B.dust], count: 8, spread: q.r * 0.6, out: 3, up: 0.8, size: 1, life: 1, grow: 2.2, ring: true, alpha: 0.4 });
      });
      thud(g, 38, 240, 0.26);
      chime(g, 294, 0.1, 4);
      later(g, 0.1, () => sfx(180, 0.5, 'triangle', 0.1, -60));
      shake(0.7);
    },
  },

  // The rule is laid across from wall to wall, and the flat of the gavel drives it.
  measure: {
    stage(put, s, { m, windS, wrote }) {
      const [x, z, yaw] = from(m), { w, l } = SK.measure;
      // It grows out to its length either way as he draws back, and goes out ahead of him down the strip.
      const out = clamp((s / (windS / wrote) + 0.62) / 0.4, 0, 1), far = s < 0 ? 0.9 : 0.9 + (l - 1.1) * (1 - (1 - clamp(s / 0.3, 0, 1)) ** 2.2), gone = clamp((s - 0.46) / 0.3, 0, 1);
      if (!(out > 0) || gone >= 1) return;
      const q = beside(x, z, yaw, far, 0), k = w / (2 * RULE.long * U);
      put('rule', longRule, q.x, m.y + 0.02, q.z, { ry: yaw, sx: k * (1 - (1 - out) ** 2), sy: (1 - gone) / (RULE.high * U), sz: 5 });
    },
    live(m, i) {
      if (i.at < 0) for (const k of [-1, 1]) rise(m, LAMP, { ...beside(...from(m), 1, k * SK.measure.w * 0.46), y: m.y + 0.2 }, { rate: 16, r: 0.4, up: 2, key: `end${k}` });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      const at = beside(x, z, yaw, 0.6, 0);
      edge(g, B, at.x, y + 1.1, at.z, yaw, s.l * 0.72, { sweep: 2.9, thick: 1.9 });
      // Its lines are left on the floor, a long one to every third.
      for (let n = 1; n <= 7; n++) later(g, n * 0.036, () => {
        const w = s.w * (n % 3 ? 0.4 : 0.5), a = beside(x, z, yaw, (s.l * n) / 7, -w), b = beside(x, z, yaw, (s.l * n) / 7, w);
        beam(g, n % 3 ? LAMP : B, { x: a.x, y: y + 0.14, z: a.z }, { x: b.x, y: y + 0.14, z: b.z }, n % 3 ? 0.2 : 0.42, 0.44);
      });
      for (const k of [-1, 0, 1]) {
        const c = beside(x, z, yaw, 0, k * s.w * 0.34);
        lane(g, B, c.x, y, c.z, yaw, 1, s.l, s.w * 0.3, { secs: 0.28, k: 0.4, streak: false, tear: k === 0 });
      }
      thud(g, 50, 330, 0.2);
      sfx(300, 0.34, 'sawtooth', 0.08, -200);
      shake(0.5);
    },
  },

  // The balance goes up as high as he can reach. Everything else comes down.
  balance: {
    stage(put, s, { m }) {
      if (s > 1.1) return;
      const [x, z, yaw] = from(m), { r0, r } = SK.balance;
      for (let n = 0; n < 15; n++) {
        // Six inside, nine out; the smaller ones a moment behind the others in the air, and all of them down as it lands.
        const near = n < 6, a = yaw + (near ? (n + 0.5) / 6 : (n - 6) / 9) * TAU, d = near ? r0 + 1.75 : r - 1.5, high = 13 + (n % 3) * 3;
        const f = -s / (0.46 + (n % 3) * 0.04);
        if (f >= 1) continue;
        const y = f > 0 ? high * (1 - (1 - f) ** 2) : Math.abs(Math.sin(clamp(s / 0.13, 0, 1) * Math.PI)) * 0.4;
        put(`w${n}`, [steelWeight, brassWeight, leastWeight][n % 3], x + Math.sin(a) * d, m.y + y, z + Math.cos(a) * d, { ry: a, rz: f > 0 ? 0 : Math.sin(clamp(s / 0.3, 0, 1) * Math.PI) * 0.12, s: ((near ? 1.1 : 1.38) / (BLOCK.r * U)) * clamp((1.1 - s) / 0.3, 0, 1) });
      }
    },
    live(m, i) {
      if (i.at < 0) gather(m, LAMP, i.point(0.1, 2.5, 0.55), { rate: 24, r: 2 });
      rise(m, LAMP, { x: m.x, y: m.y + 0.1, z: m.z }, { rate: 18, r: SK.balance.r0 * 0.9, up: 1.4, key: 'safe' });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      hoop(g, B, x, y, z, s.r0, s.r, { n: 9, k: 0.6 });
      // Level ground: nothing falls on this side of the line.
      g.vfx.ring(x, y + 0.1, z, { color: LAMP.hue, r0: s.r0 * 0.96, r1: s.r0, life: 0.9, thick: 0.1 });
      for (let n = 0; n < 15; n++) {
        const near = n < 6, a = yaw + (near ? (n + 0.5) / 6 : (n - 6) / 9) * TAU, d = near ? s.r0 + 1.75 : s.r - 1.5;
        later(g, (n % 5) * 0.022, () => {
          scatter(g, x + Math.sin(a) * d, y + 0.3, z + Math.cos(a) * d, B.chips, 7, 4.4, 0.12, 0.8, 9, 5);
          if (n % 2) g.vfx.crack(x + Math.sin(a) * d, z + Math.cos(a) * d, 1.6, { life: 3 });
          if (!(n % 4)) sfx(90 - n * 2, 0.3, 'square', 0.09, -30);
        });
      }
      thud(g, 42, 210, 0.24);
      chime(g, 523, 0.09, 4);
      shake(0.65);
    },
  },

  // He leaves the ground, which nobody expects of him, and passes it on all four walls at once.
  sentence: {
    stage(put, s, { m }) {
      if (s < 0 || s > 1.25) return;
      const [x, z, yaw] = from(m), { l } = SK.sentence;
      KIT.lines('sentence', yaw).forEach((a, k) => {
        for (let n = 0; n < 6; n++) {
          const t = s - n * 0.045, d = 2.7 + ((l - 3.4) * n) / 5;
          if (t < 0) continue;
          const pop = clamp(t / 0.08, 0, 1), gone = clamp((s - 0.85) / 0.35, 0, 1);
          put(`l${k}.${n}`, letters[(n * 5 + k * 2) % 6], x + Math.sin(a) * d, m.y + 0.06 + Math.sin(pop * Math.PI) * 0.7, z + Math.cos(a) * d, { ry: a, s: (2.3 / (LETTER * U)) * (1.3 - pop * 0.3), sy: 6 * (1 - gone) + 0.01 });
        }
      });
    },
    live(m, i) {
      if (i.at < 0) gather(m, LAMP, i.point(-0.2, 2.6), { rate: 26, r: 2.6 });
    },
    strike(m, { g, s, x, y, z, yaw, lines, sfx, shake }) {
      // (The gavel is a good way out before him.)
      const c = beside(x, z, yaw, 4.7, 0);
      boom(g, B, c.x, y, c.z, 2.8, { k: 1, light: 6 });
      lines.forEach((a) => {
        lane(g, LAMP, x, y, z, a, 1.2, s.l, s.w, { secs: 0.3, k: 0.36 });
        // Ruled either side, as a line of writing is.
        for (const k of [-1, 1]) {
          const p = beside(x, z, a, 1.6, k * s.w * 0.48), q = beside(x, z, a, s.l, k * s.w * 0.48);
          beam(g, B, { x: p.x, y: y + 0.12, z: p.z }, { x: q.x, y: y + 0.12, z: q.z }, 0.2, 0.55);
        }
      });
      thud(g, 36, 170, 0.28);
      for (let n = 0; n < 5; n++) later(g, n * 0.05, () => sfx(700 - n * 60, 0.12, 'square', 0.05, -120));
      chime(g, 330, 0.1, 4);
      shake(0.8);
    },
  },
};
/** Where the attack is struck from: it follows him for the first of the windup and is then where it was. */
function from(m) { const at = m.windAt || m; return [at.x, at.z, at.yaw]; }
const all = Object.fromEntries(Object.entries(moves).map(([k, { stage }]) => [k, { ...MOVES[k], stage: stage && ((put, s, i) => stage(put, s, { ...i, wrote: SK[k].wind })) }]));

export default makeGrand(TYPE, {
  look: B,
  height: 2.4,
  rageText: 'THE HEART WEIGHS MORE',
  pal: { tele: 0xf0c050, arc: { color: B.hue, hot: B.hi } },
  build: buildOramund,
  body: fighterBody({ moves: all, dies: goesDown, gone: DONE.gone }),
  tones: { verdict: [150, 0.7, 'square'], scalestip: [196, 0.8, 'triangle'], measure: [130, 0.6, 'sawtooth'], balance: [262, 0.9, 'triangle'], sentence: [98, 0.9, 'square'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    if (i.enraged) rise(m, B, i.point(0, 0.2), { rate: 14, r: 0.7, up: 1.6, key: 'wrath' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
