import { Group, MeshBasicMaterial } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { hangForm } from '../../formRig.js';
import { geyser } from '../../impactFx.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { DONE, MOVES, buildBrineback, goes, goesDown } from '../brineback.js';
import { BRINE_U as U, brinebackForm } from '../brinebackForm.js';
import { carvedBody } from '../fighterBody.js';
import { boom, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { BRINE_LOOK, RIME_LOOK as L } from '../rimePaint.js';

/**
 * Brineback, the Ice-Breaker: he came up through the ice of the mere to see what the singing was, and stayed (src/data/lowBosses.js). He is as slow as he
 * looks until he is on his belly. The floor of his hall is ice, whatever it looks like, and he knows where it is thin.
 */
const KIT = GRAND_KITS.brineback.kit;
const { cos, max, min, PI, sin } = Math;
const clamp01 = (v) => max(0, min(1, v));

let hung = null;
const floe = (id) => () => { const g = new Group(); g.userData.rises = true; (hung ||= hangForm(brinebackForm(), U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, [0, 0, 0], id); return g; };
const FLOES = ['floeA', 'floeB'].map(floe);
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
/** Ice that is broken up from under: up on its edge `k` of the way, `s` big. */
const heaves = (put, key, m, i, x, z, yaw, k, s) => k > 0.01 && put(key, FLOES[i & 1], x, m.game.world.heightAt(x, z) - 0.45 * s + 0.62 * s * k, z, { ry: yaw + 0.5 * sin(i * 2.4), rx: -1.2 + 0.95 * k, rz: 0.3 * sin(i * 4.1), s });

const moves = {
  // As high as his neck will go; and what he has left of them comes down through whatever is there.
  tuskfall: {
    stage(put, s, { m }) {
      if (s < 0 || s > 1.05) return;
      const w = from(m), [q] = KIT.spots('tuskfall', w.x, w.z, w.yaw);
      for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, r = q.r * (0.42 + 0.3 * (i % 2)), k = clamp01((s - 0.02 * i) / 0.07) * clamp01((1.05 - s) / 0.3); heaves(put, `t${i}`, m, i, q.x + sin(a) * r, q.z + cos(a) * r, a, k, 1.5 + 0.4 * (i % 3)); }
    },
    live(m, i) { if (i.at < -0.2) gather(m, L, i.head(), { rate: 14, r: 2 }); },
    strike(m, { g, marks: [q], sfx, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1 });
      later(g, 0.05, () => geyser(g, q.x, q.y, q.z, q.r * 0.4, { color: BRINE_LOOK.hue, foam: BRINE_LOOK.hi, tall: 0.9 }));
      thud(g, 40, 190, 0.28);
      later(g, 0.03, () => sfx(980, 0.3, 'square', 0.05, -760));
      shake(0.7);
    },
  },
  // Flat, with his flippers along his sides, on ice; there is no stopping it.
  bellyslide: {
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, BRINE_LOOK, x, y, z, yaw, 0.6, s.l, s.w, { secs: 0.5, k: 0.42, tear: false });
      for (let k = 0; k < 6; k++) later(g, 0.04 + k * 0.09, () => {
        for (const e of [-1, 1]) { const at = { x: m.x + cos(yaw) * e * 1.5, z: m.z - sin(yaw) * e * 1.5 }; g.vfx.debris(at.x, y + 0.2, at.z, { color: L.chips, count: 4, speed: 4, up: 3, size: [0.08, 0.24], life: 1.2 }); }
        sfx(120 + 20 * k, 0.14, 'sawtooth', 0.07, 60);
        shake(0.18);
      });
      tone(g, 70, 0.7, 'sawtooth', 0.14, 40);
      thud(g, 44, 120, 0.22);
    },
  },
  // All the front of him; and the ice goes round him in a ring.
  icecrack: {
    stage(put, s, { m }) {
      if (s < 0 || s > 1.15) return;
      const w = from(m), { r0, r } = KIT.skills.icecrack;
      for (let i = 0; i < 20; i++) {
        const out = i % 2, d = r0 + (r - r0) * (out ? 0.76 : 0.3), a = (i / 20) * PI * 2, late = out ? 0.13 : 0.02;
        const k = clamp01((s - late) / 0.09) * clamp01((0.9 + late - s) / 0.3);
        heaves(put, `c${i}`, m, i, w.x + sin(a) * d, w.z + cos(a) * d, a, k, out ? 2.3 : 1.7);
      }
    },
    live(m, i) { if (i.at < -0.1) rise(m, L, i.point(0, 0.1), { rate: 26, r: 8, up: 1.2, size: 0.1 }); },
    strike(m, { g, s, x, y, z, point, sfx, shake }) {
      const at = point(0.6);
      boom(g, L, at.x, y, at.z, 2.6, { k: 0.6 });
      hoop(g, L, x, y, z, s.r0, s.r, { secs: 0.2, n: 12, k: 0.5 });
      thud(g, 32, 90, 0.3);
      for (let k = 0; k < 5; k++) later(g, 0.06 + 0.07 * k, () => sfx(1300 - 190 * k, 0.16, 'square', 0.045, -700));
      later(g, 0.1, () => shake(0.5));
      shake(0.8);
    },
  },
  // It has been in his neck since the floor: to the one side, before him, and to the other.
  brinespray: {
    live(m, i) {
      const h = i.head(0.2);
      if (i.at < -0.5) for (const { R } of monsterEvents(m, 'draws', 26)) { const a = R() * 6.3; m.game.fx.emit(h.x + sin(a) * 1.4, i.point().y + 0.15, h.z + cos(a) * 1.4, -sin(a) * 2, 0.6, -cos(a) * 2, BRINE_LOOK.hue, 0.1, 0.5, -1); }
      if (i.at > 0 && i.at < 0.6) for (const { R } of monsterEvents(m, 'blows', 60)) { const a = m.yaw - 0.45 + 0.9 * clamp01(i.at / 0.5) + (R() - 0.5) * 0.3; m.game.fx.emit(h.x + sin(a) * 0.8, h.y - 0.4, h.z + cos(a) * 0.8, sin(a) * 13, 1 + R(), cos(a) * 13, R() < 0.5 ? BRINE_LOOK.hi : BRINE_LOOK.hue, 0.16 + 0.12 * R(), 0.6, 6); }
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a, i) => later(g, i * 0.07, () => {
        lane(g, BRINE_LOOK, x, y, z, a, 2, s.l, s.w, { secs: 0.3, k: 0.4, tear: false });
        for (let k = 0; k < 3; k++) later(g, 0.08 + 0.08 * k, () => { const d = 4 + k * 3; geyser(g, x + sin(a) * d, y, z + cos(a) * d, 0.6, { color: BRINE_LOOK.hue, foam: BRINE_LOOK.hi, tall: 0.6 }); });
        sfx(420 - 60 * i, 0.4, 'sawtooth', 0.06, -260);
      }));
      thud(g, 80, 480, 0.18);
      shake(0.44);
    },
  },
  // There is as much of him behind as there is before.
  flukeslap: {
    strike(m, { g, marks: [q], sfx, shake }) {
      boom(g, BRINE_LOOK, q.x, q.y, q.z, q.r, { k: 0.7 });
      scatter(g, q.x, q.y + 0.3, q.z, L.chips, 24, 6, 0.13, 0.7, 9, 5);
      thud(g, 46, 220, 0.28);
      later(g, 0.02, () => sfx(260, 0.2, 'square', 0.1, -190));
      shake(0.6);
    },
  },
};

export default makeGrand('brineback', {
  look: L,
  height: 2.9,
  rageText: 'THE ICE IS THIN HERE',
  build: buildBrineback,
  body: carvedBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])), goes, dies: goesDown, gone: DONE.gone }),
  head: { fwd: 1.7, up: 1.9 },
  tones: { tuskfall: [84, 0.6, 'sawtooth'], bellyslide: [62, 0.8, 'sawtooth'], icecrack: [54, 1, 'sawtooth'], brinespray: [130, 0.8, 'triangle'], flukeslap: [96, 0.5, 'sawtooth'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // His breath, and what runs off him.
    if (!i.wind && !i.hit) for (const { R } of monsterEvents(m, 'snorts', i.enraged ? 5 : 1.8)) { const h = i.head(); m.game.fx.emit(h.x, h.y - 0.3, h.z, sin(m.yaw) * 1.6 + (R() - 0.5), -0.2, cos(m.yaw) * 1.6 + (R() - 0.5), 0xc8dce6, 0.18 + 0.1 * R(), 0.8, -0.6); }
    for (const { R } of monsterEvents(m, 'drips', 3)) { const p = i.point(-0.4 + 1.6 * R(), 1.1, (R() < 0.5 ? -1 : 1) * 0.9); m.game.fx.emit(p.x, p.y, p.z, 0, -0.4, 0, L.hue, 0.06, 0.8, 8); }
    if (i.enraged) rise(m, L, i.point(0, 0.2), { rate: 14, r: 1.8, up: 1.4 });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
