import { Group, Vector3 } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ramp } from '../../beastMoves.js';
import { hangForm } from '../../formRig.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { DONE, MOVES, buildHarrat, goes, rolling } from '../harrat.js';
import { HARRAT_U as U, LUMP, MAUL, harratForm } from '../harratForm.js';
import { LOOKS, boom, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { onStage } from '../stage.js';

/**
 * Harrat, the Wellbreaker, of the Dry Cistern (src/data/lowBosses.js): the man who was sent for to sink a deeper well, and broke the old one. He brings
 * the well-stone down before him; he turns with it, once on the floor and once off it; he rams it into the roof, and the roof comes down; he runs at
 * you behind a bucket; and he drives it into the floor, and the floor goes five ways.
 */
const KIT = GRAND_KITS.wellbreaker.kit;
const L = LOOKS.brick;
const { sin, cos, max, min, PI } = Math;
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
let hung = null;
const piece = (id) => () => { const g = new Group(); (hung ||= hangForm(harratForm(), U)).joint(g, [0, 0, 0], id); return g; };
const masonry = piece('masonry');
const wellstone = piece('wellstone');
const V = new Vector3();
/** Where the stone is, in the hall. */
const stoneAt = (m) => m.model.parts.pole.localToWorld(V.set(0, MAUL.stone * U, 0));

const moves = {
  wellfall: {
    live(m, i) { if (i.at < -0.1) gather(m, L, stoneAt(m).clone(), { rate: 16, r: 1.8, size: 0.1 }); },
    strike(m, { g, s, marks: [q], sfx, shake }) {
      boom(g, L, q.x, q.y, q.z, s.r, { k: 1.4, light: 4 });
      g.vfx.ring(q.x, q.y + 0.12, q.z, { color: L.hi, r0: 0.8, r1: s.r, life: 0.5, thick: 0.2 });
      for (let k = 0; k < 5; k++) { const a = k * 1.26 + 0.4; later(g, 0.03 + k * 0.03, () => g.vfx.crack(q.x + sin(a) * s.r * 0.5, q.z + cos(a) * s.r * 0.5, 2, { hot: 0, life: 5 })); }
      g.fx.dust(q.x, q.y, q.z, 10, 3, L.dust);
      thud(g, 34, 110, 0.3);
      later(g, 0.05, () => sfx(300, 0.4, 'triangle', 0.1, -210));
      shake(0.8);
    },
  },
  wellswing: {
    live(m, i) {
      // The first time round it is on the floor.
      if (i.at > -0.85 && i.at < -0.2) rise(m, L, stoneAt(m).setY(m.y + 0.1).clone(), { rate: 46, r: 0.8, up: 1, size: 0.12, key: 'grinds' });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      for (let k = 0; k < 6; k++) {
        const a = yaw - k * 1.05;
        later(g, k * 0.045, () => {
          edge(g, L, x, y + 1.7, z, a, s.r - 0.6, { sweep: 1.4, thick: 2.2, life: 0.24 });
          const [px, pz] = [x + sin(a) * (s.r - 1.2), z + cos(a) * (s.r - 1.2)];
          g.fx.dust(px, y, pz, 4, 2.2, L.dust);
          g.vfx.sparks(px, y + 0.4, pz, [L.hi, L.hue], 7, 5, 0.09, 0.5, 9, 3);
        });
      }
      g.vfx.ring(x, y + 0.14, z, { color: L.hue, r0: 1.2, r1: s.r, life: 0.5, thick: 0.24 });
      tone(g, 58, 0.7, 'sawtooth', 0.2, 50);
      later(g, 0.12, () => sfx(160, 0.5, 'sawtooth', 0.12, -100));
      later(g, 0.46, () => { thud(g, 44, 120, 0.2); shake(0.4); });
      shake(0.5);
    },
  },
  cavein: {
    live(m, i) {
      // Each time it goes in, some of the roof comes down on him.
      if ((i.at > -0.98 && i.at < -0.78) || (i.at > -0.46 && i.at < -0.2)) rise(m, L, stoneAt(m).add(new Vector3(0, 1, 0)), { rate: 60, r: 1.4, up: -1.6, size: 0.14, g: 7, key: 'crumbs' });
    },
    stage(put, s, { m }) {
      if (s < -0.62 || s > 1.25) return;
      const o = from(m);
      KIT.spots('cavein', o.x, o.z, o.yaw).forEach((q, k) => {
        const late = s - (k % 3) * 0.016;
        const down = min(1, max(0, (late + 0.62) / 0.62)) ** 2.2;
        const y0 = m.game.world.heightAt(q.x, q.z);
        // Two pieces to each: one on its face and one on its edge, and they go down into their own dust.
        const sinks = ramp(0.8, 1.25, s) * 2.4;
        const hop = s > 0 && s < 0.22 ? sin((s / 0.22) * PI) * 0.16 : 0;
        put(`wall${k}`, masonry, q.x, y0 + 13 * (1 - down) + 0.8 - sinks + hop, q.z, { ry: k * 1.3 + (1 - down) * 2, rx: PI / 2 - 0.2 + (1 - down) * 3, rz: 0.16, s: 3 * (q.r / 2.2) });
        put(`bit${k}`, masonry, q.x + sin(k * 2.3) * 1.5, y0 + 14.4 * (1 - down) + LUMP * U * 1.4 - sinks, q.z + cos(k * 2.3) * 1.5, { ry: k * 2.1, rx: (1 - down) * -4, rz: 0.3 * sin(k) + (1 - down) * 2, s: 1.7 });
      });
    },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((q, i) => later(g, (i % 3) * 0.016, () => {
        boom(g, L, q.x, q.y, q.z, q.r, { k: 0.9, light: i ? 0 : 3 });
        g.fx.dust(q.x, q.y, q.z, 8, 2.6, L.dust);
        scatter(g, q.x, q.y + 0.4, q.z, L.chips, 8, 4, 0.16, 0.7, 9, 3.4);
      }));
      thud(g, 40, 140, 0.28);
      for (let k = 0; k < 5; k++) later(g, 0.06 + k * 0.05, () => sfx(210 - k * 22, 0.14, 'square', 0.05, -90));
      shake(0.8);
    },
  },
  brickrush: {
    live(m, i) {
      if (i.wind) rise(m, L, i.point(-0.9, 0.1), { rate: 24, r: 0.8, up: 0.9, size: 0.12, key: 'paws' });
      else if (i.at < 0.7) rise(m, L, stoneAt(m).setY(m.y + 0.15).clone(), { rate: 70, r: 0.7, up: 1.6, size: 0.14, key: 'ploughs' });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 1.4, s.l, s.w, { secs: 0.42, k: 0.7 });
      for (let k = 0; k < 5; k++) later(g, k * 0.11, () => { const d = 1.5 + k * 2.4; g.fx.dust(x + sin(yaw) * d, y, z + cos(yaw) * d, 5, 2.4, L.dust); thud(g, 62, 120, 0.1); shake(0.16); });
      later(g, 0.4, () => { const [bx, bz] = [x + sin(yaw) * (s.l - 1.8), z + cos(yaw) * (s.l - 1.8)]; boom(g, L, bx, y, bz, 1.8, { k: 0.8, light: 3 }); tone(g, 640, 0.5, 'triangle', 0.1, -120); shake(0.5); });
      sfx(90, 0.6, 'sawtooth', 0.14, 50);
    },
  },
  faultlines: {
    live(m, i) { if (i.at < -0.1) gather(m, L, i.point(0.9, 0.2), { rate: 26, r: 2.8, size: 0.1, key: 'dread' }); },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      boom(g, L, x, y, z, 2.6, { k: 1.2, light: 5 });
      lines.forEach((a, i) => {
        lane(g, L, x, y, z, a, 1.8, s.l, s.w, { secs: 0.26, k: 0.7, streak: false });
        for (let k = 0; k < 4; k++) later(g, 0.03 + k * 0.05, () => { const d = 2.4 + k * 2.4; g.vfx.crack(x + sin(a) * d, z + cos(a) * d, 2, { hot: 0, life: 5 }); if (k === i % 4) sfx(150 - k * 16, 0.2, 'square', 0.05, -60); });
      });
      hoop(g, L, x, y, z, 0.8, 3.4, { secs: 0.18, n: 8, k: 0.4 });
      thud(g, 30, 90, 0.34);
      shake(0.95);
    },
  },
};

export default makeGrand('wellbreaker', {
  look: L,
  flare: [0.4, 0.2, 0.1],
  height: 2.35,
  rageText: 'I BROKE THE WELL. I WILL BREAK YOU',
  build: buildHarrat,
  body: fighterBody({
    moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])),
    dies(m, dt, u, tools) {
      goes(m, dt, u, tools);
      const g = m.game;
      const size = m.baseScale || 1.9;
      // The stone goes its own way.
      if (u >= DONE.snaps) {
        const E = (m.ending ||= { at: null });
        if (!E.at) { const c = m.model.parts.pole.localToWorld(V.set(0, MAUL.stone * U, 0)); E.at = { x: c.x, y: c.y, z: c.z, yaw: m.yaw }; scatter(g, c.x, c.y, c.z, L.chips, 14, 3, 0.12, 0.6, 9, 2); tone(g, 240, 0.3, 'square', 0.12, -170); }
        const R = MAUL.r * U * size;
        const o = rolling(u, R);
        const fall = min(1, max(0, (u - DONE.snaps) / 0.26)) ** 2;
        const [sn, cs] = [sin(E.at.yaw), cos(E.at.yaw)];
        const [px, pz] = [E.at.x + o.z * sn + o.x * cs, E.at.z + o.z * cs - o.x * sn];
        const half = MAUL.half * U * size;
        const floor = g.world.heightAt(px, pz);
        const rest = floor + R * cos(o.over) + half * sin(o.over);
        onStage(m, (put) => put('stone', wellstone, px, E.at.y + (rest - E.at.y) * fall, pz, { ry: E.at.yaw + o.yaw + o.wobble, rx: o.over > 1 ? 0 : o.roll, rz: o.over, s: size }));
        if (fall === 1 && !E.hit) { E.hit = true; thud(g, 50, 120, 0.2); g.fx.dust(px, floor, pz, 6, 2, L.dust); }
        if (u > DONE.rings[1] && !E.still) { E.still = true; thud(g, 60, 90, 0.1); }
      }
      if (u > DONE.down && !m.landed) { m.landed = true; thud(g, 36, 120, 0.26); const p = m.model.parts.body.getWorldPosition(V); g.fx.dust(p.x, m.y, p.z, 12, 3, L.dust); }
    },
    gone: DONE.gone,
  }),
  tones: { wellfall: [64, 1, 'sawtooth'], wellswing: [90, 1, 'sawtooth'], cavein: [150, 0.5, 'square'], brickrush: [74, 0.9, 'sawtooth'], faultlines: [48, 1.1, 'square'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    if (i.enraged) rise(m, L, i.point(0, 1.9), { rate: 10, r: 0.8, up: 0.9, key: 'steams' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
