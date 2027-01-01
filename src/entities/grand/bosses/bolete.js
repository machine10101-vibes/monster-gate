import { Group } from 'three';
import { GRAND_BOSSES, GRAND_KITS } from '../../../data/grandBosses.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { DONE, MOVES, buildBolete, goesDown } from '../bolete.js';
import { BOLETE_U as U, boleteForm } from '../boleteForm.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { boom, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { BELL_LOOK, LOAM_LOOK as L, PUFF_LOOK } from '../sporePaint.js';

/**
 * Grandfather Bolete, the Reeve of Mossbury (src/data/lowCasBosses.js). He was here before the village, and he looks after it; and he has the rest of it to help him:
 * what grows under the floor, and what is kept in the roof.
 */
const KIT = GRAND_KITS.bolete.kit;
const S = GRAND_BOSSES.bolete.scale;
const { cos, max, min, PI, sin } = Math;
const clamp01 = (v) => max(0, min(1, v));

let hung = null;
const piece = (id) => () => { const g = new Group(); g.userData.rises = true; (hung ||= hangForm(boleteForm(), U)).joint(g, [0, 0, 0], id); return g; };
const ROOTS = [piece('root0'), piece('root1')];
const SACK = piece('sack');
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
const floorAt = (m, x, z) => m.game.world.heightAt(x, z);
const LEAVES = [0x658036, 0x475f26, 0x88a24e, 0x7e5c2c];
/** It is an old bell, and has more than one note in it. */
const bell = (g, k = 1) => [[523, 2.2, 0.16], [1046, 1.5, 0.09], [1318, 1.1, 0.05], [1760, 0.7, 0.03]].forEach(([f, t, v]) => tone(g, f, t, 'sine', v * k, -f * 0.012));

const moves = {
  // The gate went with it once. Now it is only the post.
  gatepost: {
    live(m, i) { if (i.at < -0.1) gather(m, L, i.point(-0.2, 1.9, 1), { rate: 18, r: 1.6 }); },
    strike(m, { g, marks: [q], sfx, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1.2 });
      scatter(g, q.x, q.y + 0.3, q.z, [0x4e3b28, 0x35271a, 0x52595c], 26, 8, 0.18, 1, 13, 6);
      later(g, 0.16, () => { sfx(1400, 0.24, 'square', 0.05, -500); sfx(1240, 0.3, 'triangle', 0.05, -420); });
      thud(g, 34, 150, 0.32);
      shake(1);
    },
  },
  // One way, and then the other, and what is left lies down.
  hedgelayer: {
    strike(m, { g, s, x, y, z, yaw, lines, point, sfx, shake }) {
      const at = point(0.9, 0.8);
      edge(g, L, at.x, at.y, at.z, yaw, 3.6, { sweep: 2.8, thick: 1.4 });
      lines.forEach((a, i) => later(g, 0.025 * i, () => {
        lane(g, L, x, y, z, a, 1.8, s.l, s.w, { secs: 0.18, k: 0.5 });
        for (let k = 0; k < 3; k++) later(g, 0.03 + 0.05 * k, () => { const d = 3 + 2.8 * k; scatter(g, x + sin(a) * d, y + 0.6, z + cos(a) * d, LEAVES, 9, 4, 0.12, 1, 4, 3); });
      }));
      sfx(210, 0.34, 'sawtooth', 0.13, -130);
      later(g, 0.34, () => { edge(g, L, at.x, at.y + 0.2, at.z, yaw, 3.3, { sweep: 2.6, thick: 1 }); sfx(260, 0.3, 'sawtooth', 0.09, -150); });
      thud(g, 46, 170, 0.22);
      shake(0.7);
    },
  },
  // He asks, and it comes.
  roothold: {
    stage(put, s, { m }) {
      const w = from(m);
      const { l } = GRAND_BOSSES.bolete.skills.roothold;
      KIT.lines('roothold', w.yaw).forEach((a, i) => {
        for (let k = 0; k < 5; k++) {
          const d = 2.7 + ((l - 3.7) * k) / 4, late = 0.11 * (k / 4), side = 0.34 * sin(i * 3 + k * 2.1);
          const bud = 0.14 * clamp01((s + 0.5 - 0.05 * k) / 0.2);
          const up = (s < late ? bud : bud + (1 - bud) * clamp01((s - late) / 0.07) + 0.16 * sin(PI * clamp01((s - late) / 0.2))) * (1 - clamp01((s - 1.05 - 0.05 * (4 - k)) / 0.3));
          const [x, z] = [w.x + sin(a) * d + cos(a) * side, w.z + cos(a) * d - sin(a) * side];
          put(`r${i}${k}`, ROOTS[(i + k) % 2], x, floorAt(m, x, z) - 0.4 * (1 - min(1, up)), z, { ry: a + PI / 2 + 0.5 * sin(i + k * 2), s: S * (1.16 + 0.05 * k) * max(0, up) });
        }
      });
    },
    live(m, i) { if (i.at < 0) rise(m, L, i.point(0, 0.1), { rate: 26, r: 8, up: 1, size: 0.1 }); },
    strike(m, { g, s, x, y, z, lines, point, sfx, shake }) {
      const at = point(0.9, 0, -0.3);
      boom(g, L, at.x, at.y, at.z, 1.6, { k: 0.6 });
      lines.forEach((a) => lane(g, L, x, y, z, a, 1.6, s.l, s.w, { secs: 0.14, k: 0.55 }));
      thud(g, 40, 120, 0.3);
      for (let k = 0; k < 4; k++) later(g, 0.04 * k, () => sfx(130 + 40 * k, 0.24, 'sawtooth', 0.07, -50));
      shake(0.9);
    },
  },
  // It is kept in the roof, in sacks. He has knocked.
  sporetithe: {
    stage(put, s, { m, windS }) {
      const w = from(m), k0 = (windS || 1.5) / 1.5;
      KIT.spots('sporetithe', w.x, w.z, w.yaw).forEach((q, i) => {
        const fy = floorAt(m, q.x, q.z), t0 = (-0.56 - 0.04 * (i % 3)) * k0;
        if (s >= t0 && s < 0) { const k = (s - t0) / -t0; put(`s${i}`, SACK, q.x, fy + 0.36 * S / 2 + 12 * (1 - k * k), q.z, { ry: i * 1.7 + k, rx: 0.3 * sin(i * 2 + k * 3), s: S * 1.1 * min(1, k * 6) }); }
        else if (s >= 0 && s < 1.5) { const f = clamp01(s / 0.07), e = clamp01((1.5 - s) / 0.3); put(`s${i}`, SACK, q.x, fy + 0.05 + 0.2 * (1 - f), q.z, { ry: i * 1.7 + 1, s: S * e, sx: S * (1.1 + 0.5 * f) * e, sz: S * (1.1 + 0.4 * f) * e, sy: S * (1.1 - 0.86 * f) * e }); }
      });
    },
    live(m, i) {
      for (const [n, at] of [[0, -1.04], [1, -0.6]]) for (const { R } of monsterEvents(m, `knock${n}`, 90, i.at > at && i.at < at + 0.16)) { const p = i.point(0.3, 0.1, 0.9), a = R() * PI * 2; m.game.fx.emit(p.x, p.y, p.z, sin(a) * 4, 1 + R(), cos(a) * 4, L.chips[(R() * 3) | 0], 0.1, 0.6, 6); }
      if (i.at > -0.9 && i.at < 0) for (const { R } of monsterEvents(m, 'sifts', 40)) { const spots = KIT.spots('sporetithe', i.at ? from(m).x : m.x, from(m).z, from(m).yaw), q = spots[(R() * spots.length) | 0]; m.game.fx.emit(q.x + (R() - 0.5) * 2, m.y + 6 + 3 * R(), q.z + (R() - 0.5) * 2, 0, -2, 0, PUFF_LOOK.chips[(R() * 3) | 0], 0.07, 1.2, 4); }
    },
    strike(m, { g, s, x, y, z, yaw, point, sfx, shake }) {
      KIT.spots('sporetithe', x, z, yaw).forEach((q, i) => {
        boom(g, PUFF_LOOK, q.x, y, q.z, s.r, { k: 0.9, crack: false, light: 1.5 });
        g.vfx.plume(q.x, y + 0.3, q.z, { color: [0xd8cca0, 0xbcac58, 0xfff6e4], count: 8, spread: s.r * 0.5, out: 2, up: 1.8, size: 1.2, life: 1.8, grow: 1.8, alpha: 0.5, lift: 0.5, drag: 1.5 });
        later(g, 0.012 * i, () => sfx(150 - 8 * i, 0.22, 'triangle', 0.1, -70));
      });
      const at = point(0.3, 0, 0.9);
      boom(g, L, at.x, at.y, at.z, 1.2, { k: 0.4 });
      thud(g, 52, 160, 0.24);
      shake(0.6);
    },
  },
  // And everybody has to go. It is quiet under his elbow.
  lastorders: {
    live(m, i) { if (i.at < 0) gather(m, BELL_LOOK, i.point(0.2, 1.8, -0.9), { rate: 24, r: 1.5 }); },
    strike(m, { g, s, x, y, z, point, shake }) {
      bell(g);
      later(g, 0.3, () => bell(g, 0.5));
      const at = point(0.7, 1, -0.6);
      for (let k = 0; k < 3; k++) later(g, 0.09 * k, () => { g.vfx.ring(at.x, at.y, at.z, { axis: 'cam', color: k % 2 ? 0xffd98a : 0xfff0c8, r0: 0.3, r1: 2 + 0.4 * k, life: 0.4, thick: 0.1 }); g.vfx.ring(x, y + 0.3 + 0.5 * k, z, { color: 0xffd98a, r0: 1, r1: s.r - 0.3, life: 0.5, thick: 0.1 }); });
      hoop(g, BELL_LOOK, x, y, z, s.r0, s.r, { secs: 0.22, n: 16, k: 0.55 });
      thud(g, 60, 220, 0.14);
      shake(0.8);
    },
  },
};

export default makeGrand('bolete', {
  look: L,
  height: 2.5,
  rageText: 'LAST ORDERS',
  build: buildBolete,
  body: fighterBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...O, stage: moves[k].stage }])), dies: goesDown, gone: DONE.gone }),
  head: { fwd: 0.45, up: 1.25 },
  tones: { gatepost: [82, 0.7, 'sawtooth'], hedgelayer: [110, 0.8, 'sawtooth'], roothold: [60, 1.1, 'triangle'], sporetithe: [98, 0.9, 'square'], lastorders: [392, 1, 'sine'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    if (i.enraged) rise(m, BELL_LOOK, i.point(0, 0.4), { rate: 16, r: 1.9, up: 1.6 });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
