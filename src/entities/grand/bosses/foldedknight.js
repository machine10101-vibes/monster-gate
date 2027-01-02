import { Group } from 'three';
import { clamp, ramp } from '../../beastMoves.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { GRAND_BOSSES, GRAND_KITS } from '../../../data/grandBosses.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { FOLD_U as U, TURN, foldedBits } from '../foldedForm.js';
import { CORNER, DONE, MOVES, buildFoldedknight, comesUndone } from '../foldedknight.js';
import { INK_LOOK, PAPER_LOOK as L } from '../inkPaint.js';
import { boom, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { stage } from '../specials/foldedknight.js';
import { withStage } from '../specialStage.js';

/**
 * Sir Crease, a knight folded out of one sheet (src/data/midCasBosses.js). He was to have been the hero, and he has been practising. Nobody has told him what it is that he is for.
 */
const KIT = GRAND_KITS.foldedknight.kit;
const S = GRAND_BOSSES.foldedknight.scale;
const { cos, PI, sin } = Math;
const TAU = PI * 2;
const SCRAPS = [0xfff0cc, 0xd8c494, 0x1a1c2c, 0xa0282c];

let hung = null;
const piece = (id) => () => { const g = new Group(); (hung ||= hangForm(foldedBits(), U)).joint(g, [0, 0, 0], id); return g; };
const [dog, slip] = ['dog', 'slip'].map(piece);
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
const floorAt = (m, x, z) => m.game.world.heightAt(x, z);
/** How far over the corner of the floor is at `s`. */
const over = (s, wind) => { const R = MOVES.dogear.more; const k = MOVES.dogear.wind / wind; const at = s < 0 ? s * k : s; for (let i = 2; i < R.length; i++) if (at < R[i][0]) { const [[a, p], [b, q]] = [R[i - 1], R[i]]; const u = clamp((at - a) / (b - a), 0, 1); return (p.over || 0) + ((q.over || 0) - (p.over || 0)) * u; } return 1; };
/** Paper in the air, off somebody who is made of it. */
const sheds = (m, key, rate, r, up = 1.6) => { for (const { R } of monsterEvents(m, key, rate)) { const a = R() * TAU; m.game.fx.emit(m.x + sin(a) * r, m.y + 0.4 + up * 2 * R(), m.z + cos(a) * r, cos(a) * 4, 0.8, -sin(a) * 4, SCRAPS[(R() * 4) | 0], 0.08 + 0.05 * R(), 0.9, 1); } };

const moves = {
  // Up, and you may look at it; and down.
  paperblade: {
    live(m, i) { if (i.at < -0.1) gather(m, L, i.point(0, 2.7), { rate: 22, r: 1.8 }); },
    strike(m, { g, s, marks: [q], x, y, z, yaw, point, sfx, shake }) {
      const at = point(1, 1.5);
      edge(g, L, at.x, at.y, at.z, yaw, 3, { sweep: 1, thick: 1 });
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.9, light: 3 });
      // The floor is creased where it came down.
      lane(g, L, x, y, z, yaw, 1.6, 8, 0.9, { secs: 0.06, k: 0.4 });
      scatter(g, q.x, q.y + 0.5, q.z, SCRAPS, 20, 6, 0.14, 1, 4, 5);
      sfx(1500, 0.16, 'sawtooth', 0.1, -1200);
      thud(g, 58, 180, 0.24);
      shake(0.6);
    },
  },
  // The edge of a page; three of them; and three again from the other side.
  papercuts: {
    stage(put, s, { m }) {
      const w = from(m);
      if (s < 0 || s > 0.6) return;
      KIT.lines('papercuts', w.yaw).forEach((yaw, i) => {
        for (const back of [0, 1]) {
          const u = (s - back * 0.18 - (back ? 2 - i : i) * 0.03) / 0.3;
          if (u < 0 || u > 1) continue;
          const d = 1.8 + (KIT.skills.papercuts.l - 3) * u;
          const [x, z] = [w.x + sin(yaw) * d, w.z + cos(yaw) * d];
          put(`slip${i}${back}`, slip, x, floorAt(m, x, z) + 1.3 - 0.5 * u, z, { ry: yaw, rz: (back ? -1 : 1) * (0.5 + 5 * u), s: S * 1.7 });
        }
      });
    },
    live(m, i) { if (i.at < -0.1) gather(m, L, i.point(0.6, 1.3, -0.9), { rate: 26, r: 1.8 }); },
    strike(m, { g, s, x, y, z, yaw, lines, point, sfx, shake }) {
      const at = point(0.9, 1.3);
      edge(g, L, at.x, at.y, at.z, yaw, 2.8, { sweep: 2.4, thick: 0.9 });
      later(g, 0.28, () => { edge(g, L, at.x, at.y + 0.2, at.z, yaw, 2.8, { sweep: 2.4, thick: 0.7 }); sfx(1900, 0.12, 'sawtooth', 0.09, -1300); });
      lines.forEach((a, i) => later(g, 0.03 * i, () => { lane(g, L, x, y, z, a, 1.6, s.l, s.w, { secs: 0.2, k: 0.42, tear: i % 2 > 0 }); sfx(1300 + 200 * i, 0.12, 'sawtooth', 0.06, -800); }));
      thud(g, 90, 240, 0.12);
      shake(0.4);
    },
  },
  // In half, and in half again; and there is no stopping him now, nor can he.
  paperdart: {
    live(m, i) {
      if (i.at < -0.3) gather(m, L, i.point(0, 1.1), { rate: 40, r: 2.6 });
      else if (i.at > 0 && i.at < 0.56) { sheds(m, 'wake', 90, 1, 0.7); for (const { R } of monsterEvents(m, 'rush', 60)) { const q = i.point(-0.6 - R(), 0.9 + 0.5 * R(), (R() - 0.5) * 1.8); m.game.vfx.spark(q.x, q.y, q.z, -sin(m.yaw) * 7, 0.4, -cos(m.yaw) * 7, R() < 0.3 ? L.hi : L.hue, 0.12, 0.3, 0); } }
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 1, s.l, s.w, { secs: 0.4, k: 0.55, streak: true });
      sfx(400, 0.5, 'sawtooth', 0.12, 900);
      sfx(1700, 0.4, 'triangle', 0.06, -900);
      later(g, 0.5, () => { const [px, pz] = [x + sin(yaw) * 11.5, z + cos(yaw) * 11.5]; scatter(g, px, y + 1.2, pz, SCRAPS, 22, 6, 0.14, 1, 4, 5); g.vfx.ring(px, y + 0.15, pz, { color: L.hi, r0: 0.5, r1: 2.6, life: 0.34, thick: 0.18 }); thud(g, 70, 200, 0.16); });
      shake(0.5);
    },
  },
  // Four sails, and round.
  windmill: {
    live(m, i) {
      if (i.at < -0.2) rise(m, L, i.point(0, 0.2), { rate: 30, r: 4.4, up: 1.4 });
      else if (i.at < 0.7) { sheds(m, 'sails', 110, 2.2 + 2.4 * ((i.at * 7.3) % 1)); }
    },
    strike(m, { g, marks: [q], sfx, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.7, crack: false, light: 2.6 });
      for (let k = 0; k < 4; k++) later(g, 0.15 * k, () => { g.vfx.ring(q.x, q.y + 1.2, q.z, { color: k % 2 ? L.hi : L.hue, r0: 1.6, r1: q.r - 0.2, life: 0.3, thick: 0.12 }); for (const a of [0, PI]) edge(g, L, q.x, q.y + 1.5, q.z, k * 1.4 + a, q.r - 1, { sweep: 1.8, thick: 0.6 }); sfx(260 + 50 * k, 0.2, 'sawtooth', 0.1, 160); });
      thud(g, 80, 220, 0.14);
      shake(0.5);
    },
  },
  // He turns down one corner. It is so that he can find his place.
  dogear: {
    stage(put, s, { m, windS }) {
      const w = from(m);
      const wind = windS || MOVES.dogear.wind;
      const d = CORNER.at * S;
      const [x, z] = [w.x + sin(w.yaw) * d, w.z + cos(w.yaw) * d];
      const up = ramp(-wind * 0.96, -wind * 0.76, s) * (1 - ramp(0.9, 1.15, s));
      if (up > 0) put('dog', dog, x, floorAt(m, x, z) + 0.07 - 0.2 * (1 - up), z, { ry: w.yaw, rx: -PI * (1 - over(s, wind)), s: (CORNER.tip * S) / (TURN * U), sy: 1.6 });
    },
    live(m, i) { if (i.at < -0.2) rise(m, L, i.point(CORNER.at, 0.1), { rate: 26, r: 1.6, up: 1.2 }); },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      hoop(g, L, x, y, z, s.r0, s.r, { secs: 0.24, n: 16, k: 0.7 });
      const [px, pz] = [x + sin(yaw) * CORNER.at * S, z + cos(yaw) * CORNER.at * S];
      g.vfx.ring(px, y + 0.2, pz, { color: L.hi, r0: 0.4, r1: s.r0, life: 0.24, thick: 0.2 });
      scatter(g, px, y + 0.4, pz, SCRAPS, 16, 5, 0.13, 0.9, 7, 4);
      // The floor is a sheet, and it buckles: creases in it, all the way round.
      for (let i = 0; i < 9; i++) { const a = yaw + (i / 9) * TAU; later(g, 0.02 * i, () => { g.vfx.crack(x + sin(a) * 7.6, z + cos(a) * 7.6, 2.4, { life: 2.4 }); sfx(500 - 30 * i, 0.08, 'square', 0.04, -200); }); }
      thud(g, 46, 150, 0.26);
      shake(0.7);
    },
  },
};

const body = fighterBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...O, stage: moves[k].stage }])), dies: comesUndone, gone: DONE.gone });

export default makeGrand('foldedknight', {
  look: L,
  height: 3,
  rageText: 'HE IS CREASED',
  build: buildFoldedknight,
  body: withStage(body, stage),
  head: { fwd: 0.3, up: 2 },
  tones: { paperblade: [300, 0.9, 'triangle'], papercuts: [900, 0.8, 'sawtooth'], paperdart: [240, 1, 'sawtooth'], windmill: [200, 1, 'triangle'], dogear: [160, 1.2, 'triangle'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    if (i.enraged) { sheds(m, 'frays', 10, 0.9); rise(m, INK_LOOK, i.point(0, 0.3), { rate: 7, r: 1.2, up: 1.2 }); }
    // His thumb has come to the point of it, and it is sharp.
    if (m.fighting?.one && m.fighting.one === m.model.kind?.habits?.[2]) for (const { R } of monsterEvents(m, 'honing', 5)) { const q = i.point(0.4, 1.2 + R() * 0.3, (R() - 0.5) * 0.5); tone(m.game, 1400 + 500 * R(), 0.12, 'triangle', 0.02, 300); m.game.vfx.spark(q.x, q.y, q.z, 0, 0.6, 0, L.hi, 0.06, 0.3, 0); }
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
