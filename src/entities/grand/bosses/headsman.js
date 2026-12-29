import { Group, MeshBasicMaterial, Vector3 } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ease, lerp } from '../../forgeKit.js';
import { hangForm } from '../../formRig.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { LOOKS, boom, chime, edge, gather, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { DONE, MOVES, RACK, bodyOf, buildMordrake, letsGo } from '../mordrake.js';
import { CAGE, MORDRAKE_U as U, mordrakeForm } from '../mordrakeForm.js';

/**
 * Mordrake, the Headsman of Castle Sangrave (src/data/grandBosses.js): one prisoner a day for three hundred years, and
 * every one of them gets up and goes back down the stairs. He does everything slowly but the last part. He lets the axe
 * drop in a straight line; he turns right round with it; he hauls a chain and the cages come down off their hooks; he
 * takes the block off his back and drags it across on another; and he throws six more with a hook on each, and pulls in what they bring.
 */
const KIT = GRAND_KITS.headsman.kit;
const L = LOOKS.iron;
const S = LOOKS.stone;
const { sin, cos, max, min, PI } = Math;
/** Where a blow of his was laid out from. */
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };

/** The carved pieces that are the dungeon's and not his own, each once. */
let hung = null;
const piece = (id) => () => { const g = new Group(); (hung ||= hangForm(mordrakeForm(), U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, [0, 0, 0], id); return g; };
const cage = piece('cage');
const hook = piece('hook');
/** How big they are to him; and how high the ring of a cage is over its floor, in the hall. */
const BIG = 2.4;
const RING = (CAGE.high - 2) * U * BIG;

const V = new Vector3();
const moves = {
  // Straight up, and he holds it there, so that there is time to look at it. Then he lets go of the weight of it.
  thedrop: {
    live(m, i) {
      // Its edge gathers what light there is.
      if (i.at < -0.05) gather(m, L, i.point(0.1, 2.9), { rate: 22, r: 1.8, size: 0.09 });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      const at = (d) => [x + sin(yaw) * d, z + cos(yaw) * d];
      const [bx, bz] = at(3.9);
      boom(g, L, bx, y, bz, 2.6, { k: 1.3, light: 5 });
      lane(g, S, x, y, z, yaw, 2.4, s.l, s.w, { secs: 0.22, k: 0.8, streak: false });
      g.vfx.streak({ x: bx, y: y + 6.4, z: bz }, { x: bx, y: y + 0.2, z: bz }, { color: L.hi, width: 2.2, life: 0.2 });
      for (let k = 0; k < 4; k++) { const [cx, cz] = at(3 + k * 2.2); later(g, 0.04 + k * 0.05, () => g.vfx.crack(cx, cz, 2.4, { hot: 0, life: 5 })); }
      thud(g, 36, 96, 0.28);
      later(g, 0.04, () => sfx(1500, 0.7, 'triangle', 0.09, -1100));
      shake(0.75);
    },
  },
  // He winds himself round behind it, holds it out flat, and turns all the way.
  fullround: {
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      for (let k = 0; k < 6; k++) {
        const a = yaw + 0.2 - k * 1.05;
        later(g, k * 0.05, () => {
          edge(g, L, x, y + 2.1, z, a, s.r - 0.6, { sweep: 1.5, thick: 2.4, life: 0.24 });
          const [px, pz] = [x + sin(a) * (s.r - 1.2), z + cos(a) * (s.r - 1.2)];
          g.vfx.sparks(px, y + 0.4, pz, [L.hi, 0xffffff], 10, 6, 0.08, 0.5, 9, 3);
          g.fx.dust(px, y, pz, 3, 2, L.dust);
        });
      }
      g.vfx.ring(x, y + 0.14, z, { color: L.hue, r0: 1.4, r1: s.r, life: 0.5, thick: 0.2 });
      g.vfx.flash(x, y + 2, z, L.hi, 3, 0.3, 14);
      tone(g, 70, 0.6, 'sawtooth', 0.2, 60);
      later(g, 0.1, () => sfx(230, 0.4, 'sawtooth', 0.12, -160));
      later(g, 0.36, () => { thud(g, 48, 120, 0.16); shake(0.4); });
      shake(0.45);
    },
  },
  // One hand up, as far as it goes, and it closes on something. Then he sits down on it, and they fall.
  gibbets: {
    stage(put, s, { m, windS }) {
      const o = from(m);
      const B = bodyOf(m);
      const u = s / windS;
      B.cages = [];
      if (u < -0.86 || s > 1.2) return;
      KIT.spots('gibbets', o.x, o.z, o.yaw).forEach((q, k) => {
        // They come in out of the roof and hang, turning; then they drop, a hair apart, and rock; and they go up again.
        const late = s - k * 0.018;
        const down = min(1, max(0, (late + 0.17) / 0.17)) ** 2;
        const back = ease(0.5, 1.15, s);
        const hang = 7.4 + (1 - ease(-0.86, -0.46, u)) * 6 + sin(k * 2.1 + s * 2) * 0.1;
        const sway = (1 - down) * 0.12 + 0.1 * back;
        const rocks = down === 1 && s < 0.5 ? sin((s - k * 0.018) * 30) * 0.06 * max(0, 1 - s / 0.45) : 0;
        const y = m.game.world.heightAt(q.x, q.z) + 0.32 + hang * (1 - down) + back * 13;
        const [rx, rz] = [sin(s * 2.6 + k) * sway + rocks, cos(s * 2.2 + k * 2) * sway];
        put(`cage${k}`, cage, q.x, y, q.z, { ry: k * 1.7 + (1 - down) * s * 0.7, rx, rz, s: BIG });
        B.cages.push(new Vector3(q.x, y + RING, q.z));
      });
    },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((q, i) => later(g, i * 0.018, () => {
        boom(g, i ? S : L, q.x, q.y, q.z, q.r, { k: 0.8, light: i ? 0 : 4 });
        g.vfx.sparks(q.x, q.y + 0.3, q.z, [L.hi, 0xffffff], 12, 6, 0.08, 0.6, 9, 4);
        tone(g, 170 + i * 26, 0.6, 'square', 0.07, -60);
      }));
      thud(g, 42, 210, 0.24);
      for (let k = 0; k < 4; k++) later(g, 0.08 + k * 0.06, () => sfx(820 - k * 90, 0.12, 'square', 0.04, -200));
      shake(0.7);
    },
  },
  // The block comes round on the end of a chain, low, and goes across three times over.
  dragblock: {
    live(m, i) {
      const at = i.at < 0.9 && m.model.parts.block;
      if (at && i.at > -0.6) rise(m, S, m.model.root.localToWorld(V.copy(at.position)).setY(m.y + 0.1), { rate: 40, r: 0.9, up: 0.8, size: 0.13, key: 'scrape' });
    },
    strike(m, { g, s, x, y, z, yaw, lines, sfx, shake }) {
      lines.forEach((a, i) => later(g, i * 0.12, () => {
        lane(g, S, x, y, z, a, 2.2, s.l, s.w, { secs: 0.16, k: 0.6, streak: false });
        const [bx, bz] = [x + sin(a) * (s.l - 1.6), z + cos(a) * (s.l - 1.6)];
        boom(g, L, bx, y, bz, 1.9, { k: 0.8, light: 3 });
        g.vfx.slashArc(x, y + 0.5, z, a, { radius: s.l - 1.4, thick: 1.8, sweep: 0.62, color: L.hue, life: 0.22 });
        thud(g, 44 + i * 8, 130 + i * 20, 0.18);
        shake(0.4);
      }));
      sfx(120, 0.6, 'sawtooth', 0.1, 90);
    },
  },
  // Six hooks go out as his arms do. He crosses his arms on what they have caught, and leans back.
  rackchains: {
    stage(put, s, { m }) {
      const { out } = bodyOf(m);
      if (out < 0.02) return;
      const o = from(m);
      KIT.lines('rackchains', o.yaw).forEach((a, k) => {
        const r = lerp(1.5, RACK.far, out);
        // Along the floor, point outward; and turned over as they come home.
        put(`hook${k}`, hook, o.x + sin(a) * r, m.y + lerp(2.5, 0.24, out), o.z + cos(a) * r, { ry: a, rx: -PI / 2 + 0.5 * (1 - out), rz: k * 1.1 + max(0, s) * 4, s: 2.2 });
      });
    },
    live(m, i) {
      if (i.wind) gather(m, L, i.point(0.2, 1.1), { rate: 24, r: 3.4, key: 'reel' });
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a, i) => {
        lane(g, L, x, y, z, a, 1.4, s.l, s.w, { secs: 0.1, k: 0.32, tear: false });
        const [hx, hz] = [x + sin(a) * (s.l - 1), z + cos(a) * (s.l - 1)];
        g.vfx.sparks(hx, y + 0.3, hz, [L.hi, 0xffffff], 9, 5, 0.08, 0.5, 9, 3);
        // Then everything comes the other way.
        for (let k = 0; k < 4; k++) later(g, 0.16 + k * 0.12, () => {
          const d = (s.l - 1.6) * (1 - k / 4);
          g.fx.dust(x + sin(a) * d, y, z + cos(a) * d, 2, 1.4, L.dust);
          g.vfx.streak({ x: x + sin(a) * d, y: y + 0.3, z: z + cos(a) * d }, { x: x + sin(a) * max(1, d - 3.4), y: y + 0.6, z: z + cos(a) * max(1, d - 3.4) }, { color: i % 2 ? L.hue : L.hi, width: 0.5, life: 0.2 });
        });
      });
      thud(g, 60, 380, 0.2);
      for (let k = 0; k < 7; k++) later(g, k * 0.07, () => sfx(640 + (k % 3) * 130, 0.1, 'square', 0.045, -240));
      later(g, 0.2, () => { sfx(52, 0.6, 'sawtooth', 0.16, 30); shake(0.4); });
      shake(0.5);
    },
  },
};

export default makeGrand('headsman', {
  look: L,
  flare: [0.3, 0.14, 0.12],
  height: 2.5,
  rageText: 'ONE MORE FOR THE COUNT',
  build: buildMordrake,
  body: fighterBody({
    moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])),
    dies(m, dt, u, tools) {
      letsGo(m, dt, u, tools);
      // It comes down; and what he had on him comes off him.
      if (u > DONE.falls[1] && !m.felled) {
        m.felled = true;
        const g = m.game;
        const c = m.model.root.localToWorld(V.set(0, 10 * U, 21 * U));
        scatter(g, c.x, c.y, c.z, [0x916749, 0xb48a66, L.hi], 18, 4, 0.12, 0.7, 9, 4);
        thud(g, 40, 150, 0.24);
        later(g, 0.02, () => tone(g, 1200, 0.4, 'triangle', 0.08, -700));
        for (let k = 0; k < 6; k++) later(g, 0.3 + k * 0.11, () => tone(g, 900 + ((k * 3) % 5) * 120, 0.14, 'square', 0.035, -140));
        later(g, 1.1, () => chime(g, 196, 0.12, 2));
      }
    },
    gone: DONE.gone,
  }),
  tones: { thedrop: [70, 0.9, 'sawtooth'], fullround: [110, 0.8, 'sawtooth'], gibbets: [330, 0.9, 'square'], dragblock: [56, 0.9, 'square'], rackchains: [260, 0.8, 'square'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    if (i.enraged) rise(m, LOOKS.blood, i.point(0.1, 1.86), { rate: 12, r: 0.5, up: 1.4, key: 'slit' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
