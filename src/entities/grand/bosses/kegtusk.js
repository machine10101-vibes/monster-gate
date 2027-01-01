import { Group } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { carvedBody } from '../fighterBody.js';
import { DONE, MOVES, SPILLS, buildKegtusk, goes, goesDown, lostAt } from '../kegtusk.js';
import { KEGTUSK as V, KEGTUSK_U as U, kegtuskForm } from '../kegtuskForm.js';
import { beam, boom, edge, gather, hoop, lane, later, rise, thud, tone } from '../looks.js';
import { BLAST_LOOK as L, COLOURS, GOLD_LOOK } from '../squibPaint.js';

/**
 * Kegtusk, the Powder Boar, who carried for the squibworks until nobody would walk beside him (src/data/lowCasBosses.js). He is not a wicked beast. He has
 * six kegs on his back and a lit wick in his tail, and he would like it to be over.
 */
const KIT = GRAND_KITS.kegtusk.kit;
const { abs, atan2, cos, hypot, max, min, PI, sin } = Math;
const clamp01 = (v) => max(0, min(1, v));

let hung = null;
const keg = () => { const g = new Group(); (hung ||= hangForm(kegtuskForm(), U)).joint(g, [0, 0, 0], 'keg'); return g; };
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
/** Where the `k`th of them is, `s` seconds from going up: off his back, down, and over the floor to its mark. */
function rolls(m, k, s) {
  const w = from(m);
  const [mark, size] = [KIT.spots('kegspill', w.x, w.z, w.yaw)[k], m.baseScale || 1];
  const i = SPILLS.order[k];
  const [kx, ky, kz] = V.kegs[i >> 1];
  const [x, z] = [kx * (i & 1 ? -1 : 1) * U * size, kz * U * size];
  const at = [w.x + cos(w.yaw) * x + sin(w.yaw) * z, w.z - sin(w.yaw) * x + cos(w.yaw) * z];
  const u = clamp01((s - lostAt(k)) / (-0.03 - lostAt(k)));
  const out = 1 - (1 - u) ** 1.5;
  const fall = clamp01(u / 0.34);
  const r = V.keg[0] * U * size;
  const hop = u > 0.34 ? abs(sin(((u - 0.34) / 0.66) * PI * 2)) * 0.5 * (1 - u) : 0;
  const far = hypot(mark.x - at[0], mark.z - at[1]);
  return { u, x: at[0] + (mark.x - at[0]) * out, y: m.game.world.heightAt(mark.x, mark.z) + r + (ky * U * size - r) * (1 - fall * fall) + hop, z: at[1] + (mark.z - at[1]) * out, yaw: atan2(mark.x - at[0], mark.z - at[1]), turn: (far * out) / r, size };
}

const moves = {
  tuskhook: {
    strike(m, { g, yaw, marks: [q], point, shake }) {
      const at = point(2, 0.5);
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.7 });
      for (const s of [-1, 1]) { const [a, b] = [point(2.6, 0.4, 0.5 + s * 0.75), point(2.4, 2.6, -0.5 + s * 0.75)]; later(g, 0.02, () => beam(g, L, a, b, 0.6, 0.24)); }
      edge(g, L, at.x, at.y, at.z, yaw, 4.6, { sweep: 1.9, thick: 1.3, life: 0.24 });
      thud(g, 52, 240, 0.22);
      tone(g, 150, 0.4, 'sawtooth', 0.12, 120);
      shake(0.5);
    },
  },
  powderrush: {
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 1, s.l, s.w, { secs: 0.45, k: 0.4 });
      for (let k = 0; k < 7; k++) later(g, 0.03 + k * 0.066, () => {
        const [d, e] = [1 + k * 1.9, k % 2 ? 1 : -1];
        g.vfx.plume(x + sin(yaw) * d + cos(yaw) * e, y + 0.2, z + cos(yaw) * d - sin(yaw) * e, { color: [L.dust, 0x3a3634], count: 4, spread: 0.8, out: 1.8, up: 1.2, size: 1, life: 1, grow: 2, alpha: 0.42 });
        sfx(72 + (k % 2) * 16, 0.1, 'square', 0.14, -30);
        shake(0.2);
      });
      tone(g, 240, 0.7, 'sawtooth', 0.12, 160);
      thud(g, 46, 120, 0.22);
    },
  },
  // Five of them; and every one goes up where it was going.
  kegspill: {
    stage(put, s, { m }) {
      if (s > 0.02) return;
      for (let k = 0; k < SPILLS.order.length; k++) {
        if (s < lostAt(k)) continue;
        const o = rolls(m, k, s);
        put(`keg${k}`, keg, o.x, o.y, o.z, { ry: o.yaw + PI / 2, rz: -o.turn, s: o.size });
      }
    },
    live(m, i) {
      if (i.at == null || i.at > 0) return;
      for (const { R } of monsterEvents(m, 'fuses', 60)) {
        const k = (R() * 5) | 0;
        if (i.at < lostAt(k)) continue;
        const o = rolls(m, k, i.at);
        m.game.fx.emit(o.x + (R() - 0.5) * 0.5, o.y + 0.3, o.z + (R() - 0.5) * 0.5, (R() - 0.5) * 2, 1 + R() * 2, (R() - 0.5) * 2, R() < 0.5 ? L.hi : L.hue, 0.09, 0.4, 3);
      }
    },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((q, i) => later(g, 0.02 * i, () => {
        const C = [L, ...COLOURS][i % (COLOURS.length + 1)];
        boom(g, L, q.x, q.y, q.z, q.r, { k: 0.7, light: i < 2 ? 4 : 0 });
        g.vfx.sparks(q.x, q.y + 0.6, q.z, [C.hi, C.hue], 14, 7, 0.1, 0.8, 7, 5, 0.6);
        g.vfx.debris(q.x, q.y + 0.3, q.z, { color: [0x80583a, 0x42301f, 0x54545c], count: 7, speed: 5, up: 6, size: [0.1, 0.34], spread: 0.6, life: 1.8 });
        sfx(70 + 14 * i, 0.5, 'square', 0.14, -40);
      }));
      thud(g, 34, 130, 0.3);
      shake(0.9);
    },
  },
  fusespin: {
    live(m, i) {
      const end = m.model.parts.end;
      if (i.at < -0.5) return;
      const q = end.getWorldPosition(end.position.clone());
      for (const { R } of monsterEvents(m, 'wheels', 70)) m.game.fx.emit(q.x, q.y, q.z, (R() - 0.5) * 3, 1 + R() * 2.4, (R() - 0.5) * 3, [L.hi, L.hue, GOLD_LOOK.hue][(R() * 3) | 0], 0.1 + 0.08 * R(), 0.6, 5);
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      boom(g, L, x, y, z, s.r, { k: 0.6, crack: false });
      for (let k = 0; k < 9; k++) later(g, k * 0.05, () => {
        const a = yaw + 2.2 + k * 0.74;
        const [px, pz] = [x + sin(a) * s.r * 0.72, z + cos(a) * s.r * 0.72];
        g.vfx.sparks(px, y + 0.9, pz, [L.hi, L.hue], 7, 5, 0.09, 0.5, 8, 2, 0.5);
        g.vfx.puff(px, y + 0.6, pz, sin(a) * 1.4, 0.7, cos(a) * 1.4, 0x6a625a, 0.8, 0.9, { grow: 2, alpha: 0.4 });
        if (k % 3 === 0) { edge(g, L, x, y + 0.9, z, a, s.r, { sweep: 2, thick: 1, life: 0.2 }); sfx(220 + 30 * k, 0.2, 'sawtooth', 0.07, -60); }
      });
      thud(g, 58, 200, 0.2);
      shake(0.5);
    },
  },
  stampfire: {
    live(m, i) { if (i.at < -0.1) rise(m, L, i.point(0, 0.1), { rate: 34, r: 8, up: 1.5, size: 0.1 }); },
    strike(m, { g, s, x, y, z, point, shake }) {
      for (const e of [-0.45, 0.45]) { const p = point(0.7, 0, e); boom(g, L, p.x, y, p.z, 1.7, { k: 0.4, light: 0 }); }
      hoop(g, L, x, y, z, s.r0, s.r, { secs: 0.22, n: 16, k: 0.9 });
      later(g, 0.08, () => hoop(g, GOLD_LOOK, x, y, z, s.r0 + 2, s.r, { secs: 0.16, n: 9, k: 0.5, heave: false }));
      g.vfx.flash(x, y + 1, z, L.hue, 6, 0.3, 16);
      thud(g, 34, 100, 0.3);
      shake(0.9);
    },
  },
};

export default makeGrand('kegtusk', {
  look: L,
  height: 2.9,
  rageText: 'THE WICK IS SHORT',
  build: buildKegtusk,
  body: carvedBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])), goes, dies: goesDown, gone: DONE.gone }),
  head: { fwd: 1.9, up: 1.2 },
  tones: { tuskhook: [110, 0.5, 'sawtooth'], powderrush: [74, 0.8, 'sawtooth'], kegspill: [190, 0.9, 'square'], fusespin: [260, 0.8, 'sawtooth'], stampfire: [62, 0.9, 'sawtooth'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    const g = m.game;
    const { end } = m.model.parts;
    const q = end.getWorldPosition(end.position.clone());
    // The wick: it spits, always, and more when he is hurt.
    for (const { R } of monsterEvents(m, 'wick', i.enraged ? 26 : 11)) g.fx.emit(q.x, q.y, q.z, (R() - 0.5) * 1.6, 0.5 + R() * 1.6, (R() - 0.5) * 1.6, R() < 0.4 ? L.hi : L.hue, 0.06 + 0.05 * R(), 0.45, 4);
    for (const { R } of monsterEvents(m, 'reek', 2.4)) g.vfx.puff(q.x, q.y + 0.1, q.z, (R() - 0.5) * 0.2, 0.7, (R() - 0.5) * 0.2, 0xa8a098, 0.24, 1.2, { grow: 2.4, alpha: 0.32 });
    if (!i.wind && !i.hit) for (const { R } of monsterEvents(m, 'snorts', i.enraged ? 4 : 1.6)) { const h = i.head(); for (const e of [-1, 1]) g.fx.emit(h.x + cos(m.yaw) * e * 0.14 + sin(m.yaw) * 0.9, h.y - 0.3, h.z - sin(m.yaw) * e * 0.14 + cos(m.yaw) * 0.9, sin(m.yaw) * 1.8 + cos(m.yaw) * e * 0.6, -0.5, cos(m.yaw) * 1.8 - sin(m.yaw) * e * 0.6, 0xb8b0a8, 0.14 + R() * 0.08, 0.5, -1); }
    if (i.enraged) gather(m, L, i.point(-0.4, 1.9), { rate: 5, r: 1.2, size: 0.07, key: 'smoulder' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
