import { Group, MeshBasicMaterial } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { carvedBody } from '../fighterBody.js';
import { boom, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { B_SCALE, DONE, LEAVES, MOVES, buildPuffgut, goes, goesDown } from '../puffgut.js';
import { TOAD, TOAD_U as U, puffgutForm } from '../puffgutForm.js';
import { LOAM_LOOK, MUD_LOOK as MUD, PUFF_LOOK as L } from '../sporePaint.js';

/**
 * Puffgut, the Bellows Toad: he was the smith's (src/data/lowCasBosses.js), and nobody told him that the forge was out. There is nothing quick about him but his
 * tongue, and he knows that, and so he does not move unless it is worth it; and then it is all of him.
 */
const KIT = GRAND_KITS.puffgut.kit;
const { cos, max, min, PI, sin } = Math;
const clamp01 = (v) => max(0, min(1, v));

let hung = null;
const piece = (id) => () => { const g = new Group(); g.userData.rises = true; (hung ||= hangForm(puffgutForm(), U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, [0, 0, 0], id); return g; };
const PUFFS = TOAD.puffs.map((_, i) => piece(`puff${i}`));
const CUP = piece('cup');
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
const SPORE = [0xfff6e4, 0xd8cca0, 0xc8b88a];

const moves = {
  // To the other end of the hall, and back before one has seen it.
  tonguelash: {
    strike(m, { g, s, x, y, z, yaw, point, sfx, shake }) {
      lane(g, MUD, x, y, z, yaw, 2, s.l, s.w, { secs: 0.1, k: 0.3, tear: false });
      const at = point(s.l - 0.8);
      later(g, 0.04, () => { boom(g, MUD, at.x, at.y, at.z, 1.1, { k: 0.5, crack: false, light: 2 }); });
      sfx(900, 0.1, 'square', 0.09, -780);
      later(g, 0.34, () => sfx(140, 0.14, 'triangle', 0.2, -60));
      thud(g, 90, 420, 0.16);
      shake(0.3);
    },
  },
  // All of him; and he does not bounce, but the hall does.
  bellyflop: {
    live(m, i) { if (i.at < -0.45) gather(m, L, i.head(), { rate: 10, r: 1.6 }); },
    strike(m, { g, marks: [q], sfx, shake }) {
      boom(g, MUD, q.x, q.y, q.z, q.r, { k: 1.1 });
      boom(g, L, q.x, q.y, q.z, q.r * 0.7, { k: 0.6, crack: false });
      scatter(g, q.x, q.y + 0.3, q.z, LOAM_LOOK.chips, 30, 7, 0.16, 0.9, 11, 5);
      later(g, 0.24, () => { thud(g, 60, 150, 0.16); shake(0.3); });
      thud(g, 30, 120, 0.34);
      sfx(120, 0.5, 'sawtooth', 0.12, -80);
      shake(1);
    },
  },
  // Off his back; up, where they cannot be seen for the dark; and down.
  puffballs: {
    stage(put, s, { m }) {
      const w = from(m), spots = KIT.spots('puffballs', w.x, w.z, w.yaw);
      spots.forEach((q, i) => {
        const n = i % TOAD.puffs.length, go = LEAVES(n) + (i >= TOAD.puffs.length ? 0.05 : 0);
        const size = B_SCALE * (i >= TOAD.puffs.length ? 0.8 : 1);
        if (s >= go && s < 0) {
          const [px, py, pz] = TOAD.puffs[n].map((v) => v * U * B_SCALE);
          const k = (s - go) / -go;
          const [ax, az] = [w.x + cos(w.yaw) * px + sin(w.yaw) * pz, w.z - sin(w.yaw) * px + cos(w.yaw) * pz];
          put(`p${i}`, PUFFS[n], ax + (q.x - ax) * k, m.y + py * (1 - k) + 4 * 3.6 * k * (1 - k) + 0.2 * k, az + (q.z - az) * k, { rx: k * 5 + i, rz: k * 3, s: size * (1 + 0.14 * k) });
        } else if (s >= 0 && s < 1.9) put(`c${i}`, CUP, q.x, m.game.world.heightAt(q.x, q.z) + 0.02, q.z, { ry: i * 1.9, rx: 0.2 * sin(i * 3), rz: 0.2 * cos(i * 2), s: B_SCALE * 1.05 * clamp01((1.9 - s) / 0.4) });
      });
    },
    live(m, i) {
      if (i.at < -0.2) for (const { R } of monsterEvents(m, 'sheds', 40)) { const p = i.point((R() - 0.6) * 4, 2.6, (R() - 0.5) * 3); m.game.fx.emit(p.x, p.y, p.z, (R() - 0.5) * 5, 2 * R(), (R() - 0.5) * 5, SPORE[(R() * 3) | 0], 0.07 + 0.06 * R(), 0.9, 2); }
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      KIT.spots('puffballs', x, z, yaw).forEach((q, i) => {
        boom(g, L, q.x, y, q.z, s.r, { k: 0.8, crack: false, light: 1.5 });
        g.vfx.plume(q.x, y + 0.3, q.z, { color: SPORE, count: 9, spread: s.r * 0.5, out: 2, up: 1.4, size: 1.3, life: 2, grow: 1.8, alpha: 0.5, lift: 0.5, drag: 1.6 });
        later(g, 0.012 * i, () => sfx(190 - 12 * i, 0.2, 'triangle', 0.1, -110));
      });
      shake(0.45);
    },
  },
  // It was good enough for iron.
  bellowsblast: {
    live(m, i) {
      const h = i.head(-0.2);
      if (i.at < -0.12) for (const { R } of monsterEvents(m, 'draws', 46)) { const a = m.yaw + (R() - 0.5) * 1.8, d = 3 + 2 * R(); m.game.fx.emit(h.x + sin(a) * d, h.y - 0.6 + R(), h.z + cos(a) * d, -sin(a) * d * 2, 0.2, -cos(a) * d * 2, SPORE[(R() * 3) | 0], 0.08, 0.5, 0); }
      if (i.at > 0 && i.at < 0.6) for (const { R } of monsterEvents(m, 'blows', 70)) { const a = m.yaw + (R() - 0.5) * 1.2, v = 11 + 5 * R(); m.game.fx.emit(h.x + sin(a) * 0.8, h.y - 0.5, h.z + cos(a) * 0.8, sin(a) * v, 0.8 * R(), cos(a) * v, SPORE[(R() * 3) | 0], 0.16 + 0.16 * R(), 0.6, 1); }
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a, i) => later(g, 0.02 * i, () => {
        lane(g, L, x, y, z, a, 1.8, s.l, s.w, { secs: 0.22, k: 0.5, tear: false });
        for (let k = 0; k < 3; k++) later(g, 0.05 + 0.07 * k, () => { const d = 3.4 + 3 * k; g.vfx.plume(x + sin(a) * d, y + 0.6, z + cos(a) * d, { color: SPORE, count: 5, spread: 0.8, out: 2, up: 1, size: 1, life: 0.9, grow: 2.2, alpha: 0.42, lift: 0.6, drag: 1.4 }); });
      }));
      tone(g, 180, 0.8, 'sawtooth', 0.12, -130);
      sfx(520, 0.7, 'triangle', 0.08, -420);
      shake(0.5);
    },
  },
  // Both hands. What he sits in goes out in a ring, and he sits in the middle of it, pleased.
  wallowthump: {
    live(m, i) { if (i.at < -0.1) rise(m, MUD, i.point(0, 0.1), { rate: 20, r: 7, up: 1.2, size: 0.1 }); },
    strike(m, { g, s, x, y, z, point, sfx, shake }) {
      const at = point(1.4);
      boom(g, MUD, at.x, at.y, at.z, 1.8, { k: 0.6 });
      hoop(g, MUD, x, y, z, s.r0, s.r, { secs: 0.2, n: 13, k: 0.6 });
      thud(g, 36, 110, 0.3);
      later(g, 0.08, () => { sfx(240, 0.3, 'sawtooth', 0.08, -160); shake(0.4); });
      shake(0.7);
    },
  },
};

export default makeGrand('puffgut', {
  look: L,
  height: 2.2,
  rageText: 'THE FORGE IS HOT AGAIN',
  build: buildPuffgut,
  body: carvedBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])), goes, dies: goesDown, gone: DONE.gone }),
  head: { fwd: 1.3, up: 1.1 },
  tones: { tonguelash: [150, 0.4, 'triangle'], bellyflop: [70, 0.7, 'sawtooth'], puffballs: [210, 0.9, 'triangle'], bellowsblast: [96, 1, 'sawtooth'], wallowthump: [84, 0.8, 'sawtooth'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // A little of the garden goes wherever he does; and his throat is always at work.
    for (const { R } of monsterEvents(m, 'motes', i.enraged ? 7 : 3)) { const p = i.point(-1.6 * R(), 2.9, (R() - 0.5) * 2); m.game.fx.emit(p.x, p.y, p.z, (R() - 0.5) * 0.6, 0.5 + 0.3 * R(), (R() - 0.5) * 0.6, SPORE[(R() * 3) | 0], 0.05 + 0.04 * R(), 1.6, -0.1); }
    if (m.habit === 'blows' && m.model.parts.jaw.rotation.x > 0.08) for (const { R } of monsterEvents(m, 'forge', 22)) { const h = i.head(-0.3), a = m.yaw + (R() - 0.5) * 0.5; m.game.fx.emit(h.x + sin(a) * 0.6, h.y - 0.4, h.z + cos(a) * 0.6, sin(a) * 4, 0.3, cos(a) * 4, SPORE[(R() * 3) | 0], 0.12, 0.8, -0.2); }
    if (i.enraged) rise(m, L, i.point(-0.4, 2.4), { rate: 16, r: 1.8, up: 1.6 });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
