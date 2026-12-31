import { Group, Vector3 } from 'three';
import { GRAND_BOSSES, GRAND_KITS } from '../../../data/grandBosses.js';
import { hangForm } from '../../formRig.js';
import { geyser, wave } from '../../impactFx.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { carvedBody } from '../fighterBody.js';
import { LOOKS, beam, boom, drip, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { DONE, MOVES, POPS, SIPS, buildUrnback, goes, goesDown } from '../urnback.js';
import { URNBACK as V, URNBACK_U as U, urnbackForm } from '../urnbackForm.js';

/**
 * Old Urnback, the Cistern Tortoise (src/data/lowBosses.js). He was in the well before there was one: they built it round him, and then on him. He bites, from
 * further off than he should be able to; draws in and spins; looses the main at you down the length of the hall; sends his urns up, and they come down; and gets up
 * on his hind legs and drops.
 */
const L = LOOKS.cistern;
const CLAY = { ...LOOKS.brick, stuff: 'water', hue: L.hue, hi: L.hi };
const B = GRAND_BOSSES.urnback;
const { kit } = GRAND_KITS.urnback;
const { sin, cos, PI } = Math;
const TAU = PI * 2;
let hung = null;
const urn = () => { const g = new Group(); (hung ||= hangForm(urnbackForm(), U)).joint(g, [0, 0, 0], 'urn'); return g; };
const P = new Vector3();
/** Where the point (x, y, z) of one of his pieces is, in the hall. */
const on = (node, [x, y, z]) => { const v = node.localToWorld(P.set(x * U, y * U, z * U)); return { x: v.x, y: v.y, z: v.z }; };
const mouth = (m) => on(m.model.parts.spout, V.mouth);

const moves = {
  snapjaw: {
    live(m, i) { if (i.at < -0.1) gather(m, L, on(m.model.parts.head, [0, 0, 10]), { rate: 20, r: 1.5, size: 0.09 }); },
    strike(m, { g, x, y, z, yaw, marks: [q], sfx, shake }) {
      boom(g, LOOKS.brick, q.x, q.y, q.z, q.r, { k: 0.8 });
      const at = [x + sin(yaw) * 5, z + cos(yaw) * 5];
      g.vfx.sparks(at[0], y + 0.9, at[1], [0xfff0c0, LOOKS.brick.hue], 26, 7, 0.1, 0.45, 9, 3);
      for (const k of [-1, 1]) edge(g, LOOKS.brick, at[0], y + 0.9 + 0.5 * k, at[1], yaw + PI + k * 0.4, 1.7, { sweep: 1.7, thick: 0.6, life: 0.2 });
      tone(g, 420, 0.12, 'square', 0.2, -260);
      thud(g, 60, 300, 0.22);
      later(g, 0.05, () => sfx(110, 0.3, 'sawtooth', 0.12, -40));
      shake(0.5);
    },
  },
  shellspin: {
    live(m, i) {
      if (i.at < -0.36 || i.at > 0.95) return;
      // It is thrown out of the urns as he goes round.
      for (const { R } of monsterEvents(m, 'thrown', i.hit ? 110 : 40)) {
        const p = on(m.model.parts.urns[(R() * 7) | 0], [0, 8, 0]);
        const a = R() * TAU;
        const k = i.hit ? 6 : 3;
        m.game.fx.emit(p.x, p.y, p.z, sin(a) * k, 1.5 + R() * 1.6, cos(a) * k, R() < 0.5 ? L.hi : L.hue, 0.1 + R() * 0.08, 0.6, 9);
      }
      const c = m.model.parts.body.getWorldPosition(P);
      rise(m, LOOKS.brick, { x: c.x, y: m.y + 0.1, z: c.z }, { rate: 40, r: 2.3, up: 1, size: 0.13, key: 'grit' });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      g.vfx.ring(x, y + 0.14, z, { color: L.hi, r0: 1.6, r1: s.r, life: 0.5, thick: 0.24 });
      for (let k = 0; k < 9; k++) later(g, k * 0.055, () => {
        const a = yaw + k * 1.9;
        edge(g, L, x, y + 0.9 + 0.3 * (k % 2), z, a, s.r - 0.5, { sweep: 1.5, thick: 1.8, life: 0.24 });
        wave(g, x, y, z, a, 2, s.r, { w: 2.6, color: L.hue, foam: L.hi, secs: 0.2, tall: 0.5 });
        g.vfx.sparks(x + sin(a) * 3.4, y + 0.3, z + cos(a) * 3.4, [0xffe0a0, L.hue], 6, 5, 0.09, 0.4, 9, 2);
        if (k % 3 === 0) { tone(g, 130 + k * 12, 0.3, 'sawtooth', 0.12, 60); shake(0.26); }
      });
      thud(g, 48, 140, 0.24);
      sfx(300, 0.7, 'sawtooth', 0.07, -160);
      shake(0.5);
    },
  },
  sluicejet: {
    live(m, i) {
      const p = mouth(m);
      if (i.wind) {
        gather(m, L, p, { rate: 30, r: 1.8, size: 0.1, key: 'sucks' });
        // It coughs, before it comes.
        if (i.at > -0.66 && i.at < -0.44) rise(m, L, p, { rate: 80, r: 0.3, up: 2.6, size: 0.14, g: 9, key: 'coughs' });
        return;
      }
      const s = B.skills.sluicejet;
      if (i.at > 0.8) { if (i.at < 1.4) drip(m, L, p, { rate: 30, r: 0.2, key: 'spent' }); return; }
      const [sn, cs] = [sin(m.yaw), cos(m.yaw)];
      for (const { R } of monsterEvents(m, 'jet', 30)) {
        const a = (R() - 0.5) * 1.8;
        const d = s.l * (0.72 + 0.27 * R());
        beam(i.g, L, p, { x: m.x + sn * d + cs * a, y: m.y + 0.3, z: m.z + cs * d - sn * a }, 0.7 + R() * 0.6, 0.12);
        const e = 3.4 + R() * (s.l - 4.4);
        i.g.vfx.sparks(m.x + sn * e + cs * a, m.y + 0.3, m.z + cs * e - sn * a, [L.hi, L.hue], 5, 2.6, 0.12, 0.5, 9, 3.4, 0.4);
      }
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      const p = mouth(m);
      lane(g, L, x, y, z, yaw, 3, s.l, s.w, { secs: 0.24, k: 0.7 });
      wave(g, x, y, z, yaw, 3, s.l, { w: s.w, color: L.hue, foam: L.hi, secs: 0.32, tall: 0.9 });
      g.vfx.flash(p.x, p.y, p.z, L.hue, 6, 0.4, 14);
      const [ex, ez] = [x + sin(yaw) * (s.l - 1.6), z + cos(yaw) * (s.l - 1.6)];
      for (const k of [0.2, 0.46, 0.7]) later(g, k, () => { geyser(g, ex, y, ez, 1.4, { color: L.hue, foam: L.hi, tall: 1 }); shake(0.2); });
      thud(g, 52, 230, 0.22);
      sfx(260, 0.9, 'sawtooth', 0.12, -90);
      shake(0.5);
    },
  },
  urnburst: {
    live(m, i) {
      const w = on(m.model.parts.pool, [0, 1, 0]);
      if (i.at > -1.2 && i.at < -0.5) rise(m, L, w, { rate: 110, r: 0.7, up: 5, size: 0.15, g: 9, life: 0.9, key: 'boils' });
    },
    // Up out of their sockets one after another, and each goes to its own mark.
    stage(put, s, { m }) {
      if (s < POPS[0] - 0.2 || s > 0.02) return;
      const o = m.windAt || m;
      const k = m.baseScale || B.scale;
      const [sn, cs] = [sin(o.yaw), cos(o.yaw)];
      kit.spots('urnburst', o.x, o.z, o.yaw).forEach((q, i) => {
        const u = (s - POPS[i]) / -POPS[i];
        if (u < 0 || u >= 1) return;
        const [x, y, z] = V.urns[i].map((c) => c * U * k);
        const [ax, az] = [o.x + x * cs + z * sn, o.z - x * sn + z * cs];
        const floor = m.game.world.heightAt(q.x, q.z);
        put(`urn${i}`, urn, ax + (q.x - ax) * u, (m.y + y) * (1 - u) + floor * u + 4 * 4.6 * u * (1 - u), az + (q.z - az) * u, { ry: i, rx: u * 7, rz: u * 3, s: k });
      });
    },
    strike(m, { g, x, y, z, yaw, s, sfx, shake }) {
      kit.spots('urnburst', x, z, yaw).forEach((q, i) => later(g, (i % 3) * 0.03, () => {
        boom(g, CLAY, q.x, y, q.z, s.r, { k: 0.6, light: i ? 0 : 4 });
        g.vfx.debris(q.x, y + 0.3, q.z, { color: [0x964c2e, 0xb86c44, 0x2a7a80], count: 9, speed: 4, up: 5, size: [0.1, 0.28], spread: 0.6, life: 2.2, dust: 0xc8a878 });
        geyser(g, q.x, y, q.z, s.r * 0.8, { color: L.hue, foam: L.hi, tall: 1.2 });
        tone(g, 520 - i * 40, 0.16, 'triangle', 0.09, -240);
      }));
      thud(g, 44, 190, 0.24);
      sfx(700, 0.3, 'square', 0.05, -420);
      shake(0.6);
    },
  },
  aftershock: {
    live(m, i) { if (i.at < -0.06) gather(m, L, i.point(0.9, 0.2), { rate: 26, r: 3, size: 0.11, key: 'dread' }); },
    strike(m, { g, s, x, y, z, sfx, shake }) {
      hoop(g, LOOKS.brick, x, y, z, s.r0, s.r, { secs: 0.22, n: 14, k: 0.5 });
      for (let k = 0; k < 8; k++) wave(g, x, y, z, (k / 8) * TAU, s.r0 * 0.7, s.r, { w: 4.4, color: L.hue, foam: L.hi, secs: 0.34, tall: 0.6 });
      const w = on(m.model.parts.pool, [0, 1, 0]);
      scatter(g, w.x, w.y, w.z, [L.hi, L.hue], 40, 3, 0.16, 1, 10, 7);
      g.fx.dust(x, y, z, 16, 4, LOOKS.brick.dust);
      thud(g, 30, 80, 0.32);
      later(g, 0.12, () => thud(g, 40, 90, 0.14));
      sfx(180, 0.8, 'triangle', 0.08, -120);
      shake(0.9);
    },
  },
};

export default makeGrand('urnback', {
  look: L,
  height: 2.75,
  flare: [0.14, 0.32, 0.32],
  rageText: 'OLD URNBACK HAS HAD ENOUGH OF YOU',
  head: { fwd: 1.9, up: 0.9 },
  build: buildUrnback,
  body: carvedBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])), goes, dies: goesDown, gone: DONE.gone }),
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  tones: { snapjaw: [150, 0.5, 'square'], shellspin: [80, 1.1, 'sawtooth'], sluicejet: [60, 1.2, 'sawtooth'], urnburst: [120, 1, 'triangle'], aftershock: [46, 1.1, 'sawtooth'] },
  live(m, i) {
    const { parts: p } = m.model;
    drip(m, L, mouth(m), { rate: i.enraged ? 16 : 5, r: 0.06, size: 0.09, key: 'spout' });
    drip(m, L, on(p.body, [[23, -3, 8], [-23, -3, -6], [16, -3, -20], [-14, -3, 20]][Math.floor(m.t * 1.7) % 4]), { rate: 4, r: 0.1, key: 'rim' });
    if (i.enraged) rise(m, L, on(p.pool, [0, 1, 0]), { rate: 16, r: 0.6, up: 1.6, size: 0.1, g: 5, key: 'brims' });
    const T = m.urnback?.T;
    if (m.habit === 'drinks' && T > SIPS[0] && T < SIPS[1]) for (const { R } of monsterEvents(m, 'pours', 50)) { const q = mouth(m); m.game.fx.emit(q.x, q.y, q.z, (R() - 0.5) * 0.2, -0.6, (R() - 0.5) * 0.2, R() < 0.5 ? L.hi : L.hue, 0.13, 0.32, 9); }
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
