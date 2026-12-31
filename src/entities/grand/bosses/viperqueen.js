import { Group, Vector3 } from 'three';
import { GRAND_BOSSES, GRAND_KITS } from '../../../data/grandBosses.js';
import { ramp } from '../../beastMoves.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { carvedBody } from '../fighterBody.js';
import { LOOKS, boom, drip, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { DONE, MOVES, SPITS, buildNazreth, goes, goesDown } from '../nazreth.js';
import { NAZRETH_U as U, nazrethForm } from '../nazrethForm.js';

/**
 * Nazreth, the Viper Queen, whose the Dry Cistern is (src/data/lowBosses.js): it was drained for her to lie in. She cuts three times with the one breath; throws her
 * coils open and shuts them on whoever is inside; spits at the roof, and it rains; goes round, with all her length out along the floor; and strikes, as vipers
 * do, from further off than looks possible.
 */
const L = LOOKS.adder;
const B = GRAND_BOSSES.viperqueen;
const { kit } = GRAND_KITS.viperqueen;
const { sin, cos, min, PI } = Math;
const TAU = PI * 2;
let hung = null;
const piece = (id) => () => { const g = new Group(); (hung ||= hangForm(nazrethForm(), U)).joint(g, [0, 0, 0], id); return g; };
const [glob, puddle] = ['glob', 'puddle'].map(piece);
const P = new Vector3();
const on = (node, [x, y, z]) => { const v = node.localToWorld(P.set(x * U, y * U, z * U)); return { x: v.x, y: v.y, z: v.z }; };
const mouth = (m) => on(m.model.parts.head, [0, 1.6, 5]);
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };

const moves = {
  crescents: {
    live(m, i) { if (i.at < -0.1) for (const [k, g] of m.model.parts.moons.entries()) gather(m, L, on(g, [0, -6, 0]), { rate: 16, r: 1.4, size: 0.08, key: `edge${k}` }); },
    strike(m, { g, s, x, y, z, yaw, lines, sfx, shake }) {
      lines.forEach((a, i) => later(g, [0.1, 0, 0.24][i % 3], () => {
        const roll = [0.5, -0.5, 0][i % 3];
        lane(g, L, x, y, z, a, 1.6, s.l, s.w, { secs: 0.2, k: 0.4 });
        // Each cut goes on without her, out to the end of its line.
        for (let k = 0; k < 4; k++) later(g, k * 0.045, () => { const d = 2.2 + k * 2.6; edge(g, L, x + sin(a) * d * 0.6, y + 1.3 + roll * 0.4, z + cos(a) * d * 0.6, a, 2 + d * 0.4, { sweep: 0.8, thick: 1, life: 0.2 }); });
        sfx(620 - i * 70, 0.2, 'sawtooth', 0.09, -380);
        shake(0.24);
      }));
      edge(g, L, x, y + 2, z, yaw, 3.4, { sweep: 3, thick: 1.6, life: 0.26 });
      thud(g, 70, 420, 0.16);
      shake(0.4);
    },
  },
  viperhug: {
    live(m, i) {
      if (i.wind) { gather(m, L, i.point(0, 1), { rate: 40, r: 4, size: 0.1, key: 'draws' }); return; }
      if (i.at < 0.5) rise(m, L, i.point(0, 0.3), { rate: 60, r: 1.6, up: 1.4, size: 0.12, key: 'wrung' });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      // It all goes inward.
      for (let k = 0; k < 14; k++) {
        const a = yaw + (k / 14) * TAU;
        const [r1, a1] = [s.r - 0.2, a + 0.9];
        g.vfx.streak({ x: x + sin(a) * r1, y: y + 0.5 + (k % 3) * 0.5, z: z + cos(a) * r1 }, { x: x + sin(a1) * 1.4, y: y + 0.9, z: z + cos(a1) * 1.4 }, { color: k % 2 ? L.hue : L.hi, width: 0.5, life: 0.3 });
        g.fx.dust(x + sin(a) * r1 * 0.8, y, z + cos(a) * r1 * 0.8, 2, 1.6, L.dust);
      }
      for (const [r0, d] of [[s.r, 0], [s.r * 0.7, 0.07]]) g.vfx.ring(x, y + 0.16, z, { color: L.hue, r0, r1: 1, life: 0.34, thick: 0.3, delay: d });
      later(g, 0.13, () => { boom(g, L, x, y, z, 2.4, { k: 0.9, light: 4 }); thud(g, 46, 120, 0.26); shake(0.6); });
      sfx(180, 0.5, 'sawtooth', 0.12, 160);
      tone(g, 90, 0.7, 'triangle', 0.16, -40);
      shake(0.3);
    },
  },
  venomrain: {
    live(m, i) {
      const at = mouth(m);
      if (i.at > -1.1 && i.at < SPITS[0]) gather(m, L, at, { rate: 50, r: 1, size: 0.09, key: 'wells' });
      if (i.at > SPITS[0] - 0.02 && i.at < SPITS[2] + 0.06) for (const { R } of monsterEvents(m, 'spits', 90)) m.game.fx.emit(at.x, at.y, at.z, (R() - 0.5) * 2, 7 + R() * 4, (R() - 0.5) * 2, [L.hi, L.hue][(R() * 2) | 0], 0.14, 0.7, 9);
      if (i.at > 0) kit.spots('venomrain', from(m).x, from(m).z, from(m).yaw).forEach((q, k) => rise(m, L, { x: q.x, y: m.game.world.heightAt(q.x, q.z) + 0.1, z: q.z }, { rate: 7, r: q.r * 0.7, up: 0.9, size: 0.1, key: `pool${k}` }));
    },
    stage(put, s, { m }) {
      if (s < SPITS[0] || s > 1.6) return;
      const o = from(m);
      const at = m.nazreth.spat ||= {};
      kit.spots('venomrain', o.x, o.z, o.yaw).forEach((q, i) => {
        const t0 = SPITS[i % 3];
        const y1 = m.game.world.heightAt(q.x, q.z);
        if (s < t0) { delete at[i]; return; }
        if (s < 0) {
          const a = (at[i] ||= mouth(m));
          const u = (s - t0) / -t0;
          const [vx, vz, vy] = [q.x - a.x, q.z - a.z, y1 - a.y + 4 * 5 * (1 - 2 * u)];
          put(`glob${i}`, glob, a.x + vx * u, a.y * (1 - u) + y1 * u + 4 * 5 * u * (1 - u), a.z + vz * u, { ry: Math.atan2(vx, vz), rx: -Math.atan2(vy, Math.hypot(vx, vz)), s: B.scale * min(1.5, 0.4 + u * 4) });
          return;
        }
        const k = ramp(0, 0.12, s) * (1 - ramp(0.9, 1.55, s));
        put(`pool${i}`, puddle, q.x, y1 + 0.05, q.z, { ry: i * 1.3, s: q.r * 1.9 * k, sy: B.scale * (0.5 + 0.5 * k) });
      });
    },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((q, i) => later(g, (i % 3) * 0.02, () => {
        boom(g, L, q.x, q.y, q.z, q.r, { k: 0.8, crack: false, light: i ? 0 : 5 });
        tone(g, 900 - i * 60, 0.4, 'sawtooth', 0.03, -700);
        scatter(g, q.x, q.y + 0.2, q.z, [L.hi, L.hue], 8, 3, 0.13, 0.7, 9, 3.6);
      }));
      thud(g, 70, 160, 0.18);
      sfx(1400, 0.8, 'sawtooth', 0.03, -900);
      shake(0.5);
    },
  },
  tailscythe: {
    live(m, i) {
      const at = on(m.model.parts.sting, [0, 0, -8]);
      if (i.wind) rise(m, L, { ...at, y: m.y + 0.1 }, { rate: 18, r: 0.5, up: 0.8, size: 0.1, key: 'scrapes' });
      else if (i.at < 0.44) for (const { R } of monsterEvents(m, 'flung', 90)) m.game.fx.emit(at.x, at.y, at.z, (R() - 0.5) * 3, 1 + R() * 2, (R() - 0.5) * 3, [L.hi, L.hue, 0xe8c878][(R() * 3) | 0], 0.13, 0.5, 7);
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      hoop(g, L, x, y, z, s.r0, s.r, { secs: 0.3, n: 10, k: 0.3, heave: false });
      // Round after her tail, from behind her.
      for (let k = 0; k < 12; k++) later(g, k * 0.03, () => {
        const a = yaw + PI + 0.4 + (k / 12) * TAU;
        edge(g, L, x, y + 0.7, z, a, s.r - 0.6, { sweep: 0.9, thick: 3.2, life: 0.24 });
        for (const d of [s.r0 + 1.4, s.r - 1.6]) g.fx.dust(x + sin(a) * d, y, z + cos(a) * d, 3, 2.6, 0xc8a878);
        g.vfx.sparks(x + sin(a) * (s.r - 1.2), y + 0.3, z + cos(a) * (s.r - 1.2), [0xffe8a8, L.hue], 5, 5, 0.09, 0.4, 9, 2.4);
      });
      tone(g, 140, 0.6, 'sawtooth', 0.16, 180);
      later(g, 0.2, () => { sfx(320, 0.4, 'sawtooth', 0.1, -240); shake(0.4); });
      thud(g, 54, 130, 0.2);
      shake(0.4);
    },
  },
  serpentdart: {
    live(m, i) {
      if (i.wind) { if (i.at > -0.5) gather(m, L, mouth(m), { rate: 30, r: 1.6, size: 0.08, key: 'aims' }); return; }
      if (i.at < 0.5) rise(m, L, i.point(0, 0.4), { rate: 70, r: 0.8, up: 0.8, size: 0.12, key: 'trails' });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 1.4, s.l, s.w, { secs: 0.24, k: 0.5 });
      for (const k of [-1, 1]) g.vfx.streak({ x: x + cos(yaw) * k * 0.6, y: y + 1.6, z: z - sin(yaw) * k * 0.6 }, { x: x + sin(yaw) * (s.l - 0.6) + cos(yaw) * k * 0.3, y: y + 1, z: z + cos(yaw) * (s.l - 0.6) - sin(yaw) * k * 0.3 }, { color: L.hi, width: 0.4, life: 0.3 });
      later(g, 0.2, () => { const [ex, ez] = [x + sin(yaw) * (s.l - 1.6), z + cos(yaw) * (s.l - 1.6)]; boom(g, L, ex, y, ez, 1.6, { k: 0.8, light: 4 }); for (const k of [-1, 1]) edge(g, L, ex, y + 1.1, ez, yaw + PI + k * 0.5, 1.5, { sweep: 1.8, thick: 0.6, life: 0.22 }); shake(0.4); });
      sfx(1600, 0.35, 'sawtooth', 0.05, -1200);
      thud(g, 66, 300, 0.2);
      shake(0.36);
    },
  },
};

export default makeGrand('viperqueen', {
  look: L,
  height: 2.9,
  flare: [0.2, 0.42, 0.1],
  rageText: 'NAZRETH OPENS HER HOOD. KNEEL, OR BE SWALLOWED',
  head: { fwd: 0.5, up: 2.3 },
  build: buildNazreth,
  body: carvedBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])), goes, dies: goesDown, gone: DONE.gone }),
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  tones: { crescents: [330, 0.7, 'sawtooth'], viperhug: [110, 1.1, 'triangle'], venomrain: [240, 1, 'sawtooth'], tailscythe: [80, 1.1, 'sawtooth'], serpentdart: [440, 0.8, 'triangle'] },
  live(m, i) {
    const { parts: p } = m.model;
    // It runs off the edges of her blades; and out of her mouth, when she is past caring.
    p.moons.forEach((g, k) => drip(m, L, on(g, [0, -10.6, 0]), { rate: i.enraged ? 9 : 3, r: 0.1, size: 0.07, key: `moon${k}` }));
    if (i.enraged) { drip(m, L, mouth(m), { rate: 8, r: 0.06, size: 0.08, key: 'fangs' }); rise(m, L, on(p.hood, [0, 8, 0]), { rate: 14, r: 0.7, up: 0.9, size: 0.08, key: 'hood' }); }
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
