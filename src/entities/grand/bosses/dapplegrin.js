import { Group, MeshBasicMaterial } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { DONE, MOVES, buildDapplegrin, goes, runsDown } from '../dapplegrin.js';
import { HORSE, HORSE_U as U, dapplegrinForm } from '../dapplegrinForm.js';
import { carvedBody } from '../fighterBody.js';
import { LIME_LOOK as L, MAGENTA_LOOK, MOON_LOOK, TEAL_LOOK, WOOD_LOOK as W } from '../gildPaint.js';
import { boom, edge, gather, hoop, lane, later, rise, thud, tone } from '../looks.js';
import { withStage } from '../specialStage.js';
import { stage as horses } from '../specials/dapplegrin.js';

/**
 * Dapplegrin, the Runaway (src/data/midCasBosses.js). Both hind feet; the length of the hall; up the pole and over; splinters, for he is only wood; and a chord, which
 * you can see coming.
 */
const KIT = GRAND_KITS.dapplegrin.kit;
const { cos, floor, max, min, PI, sin } = Math;
const TAU = PI * 2;
const clamp01 = (v) => max(0, min(1, v));

let hung = null;
const splinter = () => { const g = new Group(); (hung ||= hangForm(dapplegrinForm(), U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, [0, 0, 0], 'splinter'); return g; };
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
/** A place on `o`, in his form's units, in the hall. */
const on = (o, x, y, z) => o.localToWorld(o.position.clone().set(x * U, y * U, z * U));
/** A pipe of the organ: the mouth of it. */
const pipe = (m, i) => { const [x, y, z] = HORSE.pipes[i % 4]; return on(m.model.parts.body, (i > 3 ? -1 : 1) * x, y - HORSE.body[1], z - HORSE.body[2]); };
const steam = (g, q, k = 1) => g.vfx.puff(q.x, q.y, q.z, 0, 1.6 * k, 0, 0xe8e0d0, 0.5 * k, 0.9, { grow: 2.4, alpha: 0.4 });
const wood = (g, x, y, z, n, v) => g.vfx.debris(x, y, z, { color: W.chips, count: n, speed: v, up: 4, size: [0.06, 0.2], spread: 0.6, life: 2 });
/** How many of them there are, and how they fly: [across the fan, when, how high]. */
const FLY = Array.from({ length: 22 }, (_, i) => [((i * 7) % 22) / 10.5 - 1, 0.014 * ((i * 5) % 9), 0.5 + 0.3 * ((i * 3) % 5)]);

const moves = {
  // He had only turned round.
  hindkick: {
    strike(m, { g, s, x, y, z, yaw, marks: [q], sfx, shake }) {
      boom(g, W, q.x, q.y, q.z, q.r, { k: 1, light: 5 });
      for (const e of [-0.9, 0.9]) { const [px, pz] = [x + sin(yaw) * 3.4 + cos(yaw) * e, z + cos(yaw) * 3.4 - sin(yaw) * e]; g.vfx.ring(px, y + 2.2, pz, { axis: 'cam', color: L.hi, r0: 0.3, r1: 1.7, life: 0.24, thick: 0.34 }); g.vfx.sparks(px, y + 2.2, pz, [L.hi, L.hue], 16, 8, 0.1, 0.5, 6, 3, 0.8); wood(g, px, y + 2, pz, 8, 6); }
      edge(g, L, x, y + 2, z, yaw, s.off + s.r - 1, { sweep: 0.9, thick: 1.2, life: 0.2 });
      thud(g, 56, 190, 0.28);
      sfx(150, 0.14, 'square', 0.2, -60);
      shake(0.7);
    },
  },
  // Bells on, and the roof going round over him.
  fullgallop: {
    live(m, i) {
      if (i.at > 0 && i.at < 0.6) {
        for (const { R } of monsterEvents(m, 'streams', 70)) { const q = i.point(-0.6 - R(), 0.2 + R() * 2, (R() - 0.5) * 1.1); m.game.fx.emit(q.x, q.y, q.z, -sin(m.yaw) * 3, R(), -cos(m.yaw) * 3, [L.hi, L.hue, MAGENTA_LOOK.hue][floor(R() * 3)], 0.1, 0.6, 1); }
        for (const { R } of monsterEvents(m, 'hoofs', 14)) { const q = i.point(0.8 * (R() - 0.3), 0, (R() - 0.5) * 0.8); m.game.fx.dust(q.x, m.y, q.z, 5, 2, 0xa09a90); m.game.audio?.tone?.(90 + 40 * R(), 0.07, 'square', 0.09, -30); }
      }
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, W, x, y, z, yaw, 1, s.l, s.w, { secs: 0.44, k: 0.5, tear: true, streak: false });
      for (const e of [-1, 1]) lane(g, L, x + cos(yaw) * e * 1.1, y, z - sin(yaw) * e * 1.1, yaw, 1, s.l - 1, 1.2, { secs: 0.46, k: 0.2, tear: false });
      later(g, 0.46, () => { const d = s.l - 3; g.vfx.plume(x + sin(yaw) * d, y + 0.2, z + cos(yaw) * d, { color: [W.dust, L.deep], count: 12, spread: 1.4, out: 3, up: 1.4, size: 1.3, life: 1, grow: 2, alpha: 0.5 }); thud(g, 50, 140, 0.24); shake(0.6); });
      [523, 659, 784].forEach((hz, n) => later(g, n * 0.1, () => sfx(hz, 0.2, 'triangle', 0.1, 30)));
      thud(g, 60, 200, 0.2);
    },
  },
  // Up it, over with it, and down.
  polevault: {
    live(m, i) { if (i.at < 0 && i.at > -0.9) for (const { R } of monsterEvents(m, 'slides', 40)) { const q = on(m.model.parts.pole, 0, 10 + 24 * R(), 0); m.game.fx.emit(q.x, q.y, q.z, R() - 0.5, -2, R() - 0.5, R() < 0.5 ? L.hi : L.hue, 0.07, 0.4, 3); } },
    strike(m, { g, marks: [q], sfx, shake }) {
      boom(g, W, q.x, q.y, q.z, q.r, { k: 1.2, light: 0 });
      boom(g, L, q.x, q.y, q.z, q.r * 0.8, { k: 0.7, crack: false, light: 8 });
      for (let n = 0; n < 4; n++) { const a = (n / 4) * TAU + 0.78; wood(g, q.x + sin(a) * 2, q.y + 0.3, q.z + cos(a) * 2, 7, 5); }
      // The pole rings.
      tone(g, 740, 1.1, 'triangle', 0.14, -14);
      tone(g, 1108, 0.9, 'sine', 0.08, -10);
      thud(g, 32, 110, 0.34);
      sfx(200, 0.2, 'square', 0.12, -120);
      shake(1);
    },
  },
  // He is only wood. It is enough.
  splinterspray: {
    stage(put, s, { m }) {
      if (s < 0 || s > 0.95) return;
      const w = from(m), { l } = KIT.skills.splinterspray;
      const way = KIT.lines('splinterspray', w.yaw).map((a) => a - w.yaw);
      const half = max(...way.map(Math.abs));
      FLY.forEach(([e, late, h], i) => {
        const u = clamp01((s - late) / 0.24);
        if (!u) return;
        const a = w.yaw + e * half;
        const d = 2.4 + (l - 3 - (i % 4) * 1.6) * u;
        const y = m.y + 2.2 * (1 - u) + h * sin(u * PI) + 0.42;
        // (And there it sticks.)
        put(`chip${i}`, splinter, w.x + sin(a) * d, y, w.z + cos(a) * d, { ry: a, rx: 0.2 + 0.7 * u, rz: i, s: 2 * (1 - clamp01((s - 0.7) / 0.25)) });
      });
    },
    live(m, i) { if (i.at < -0.05) for (const { R } of monsterEvents(m, 'cracks', i.at > -0.5 ? 26 : 9)) { const q = i.point(0.9 * (R() - 0.6), 1.3 + 0.7 * R(), (R() - 0.5) * 0.8); m.game.fx.emit(q.x, q.y, q.z, (R() - 0.5) * 3, 2 * R(), (R() - 0.5) * 3, W.chips[floor(R() * 4)], 0.1, 0.6, 9); } },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a, n) => later(g, n * 0.02, () => lane(g, W, x, y, z, a, 2, s.l, s.w, { secs: 0.22, k: 0.44, tear: false })));
      wood(g, x, y + 2.2, z, 16, 6);
      for (let n = 0; n < 7; n++) later(g, n * 0.03, () => sfx(900 - 90 * n, 0.05, 'square', 0.09, -500));
      later(g, 0.24, () => thud(g, 130, 700, 0.14));
      shake(0.5);
    },
  },
  // The organ that is in him, all of it at once.
  calliope: {
    live(m, i) {
      if (i.at < -0.1) { gather(m, TEAL_LOOK, i.point(0, 1.6), { rate: 26, r: 3.4, size: 0.11, key: 'breath' }); return; }
      if (i.at < 0.55) for (const { R } of monsterEvents(m, 'pipes', 44)) { const q = pipe(m, floor(R() * 8)); steam(m.game, q, 1.2); const C = [L, MAGENTA_LOOK, TEAL_LOOK][floor(R() * 3)]; m.game.fx.emit(q.x, q.y, q.z, (R() - 0.5) * 3, 3 + 2 * R(), (R() - 0.5) * 3, C.hue, 0.13, 0.9, 1); }
    },
    strike(m, { g, s, x, y, z, sfx, shake }) {
      [[TEAL_LOOK, 196], [L, 247], [MAGENTA_LOOK, 294], [MOON_LOOK, 392]].forEach(([C, hz], n) => later(g, n * 0.09, () => {
        hoop(g, C, x, y, z, s.r0 + n * 0.5, s.r, { secs: 0.3, n: 9, k: 0.34, heave: n === 0 });
        g.vfx.ring(x, y + 1 + n * 0.6, z, { color: C.hue, r0: s.r0, r1: s.r - 0.4, life: 0.6, thick: 0.16 });
        sfx(hz, 0.9, 'sawtooth', 0.09, 0);
        sfx(hz * 2, 0.8, 'triangle', 0.08, 0);
      }));
      for (let n = 0; n < 8; n++) steam(g, pipe(m, n), 1.8);
      g.vfx.flash(x, y + 3, z, TEAL_LOOK.hue, 7, 0.4, 20);
      shake(0.7);
    },
  },
};

export default makeGrand('dapplegrin', {
  look: L,
  height: 3.3,
  rageText: 'THE MUSIC IS TOO FAST',
  build: buildDapplegrin,
  body: withStage(carvedBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])), goes, dies: runsDown, gone: DONE.gone }), horses),
  head: { fwd: 1.3, up: 2.3 },
  tones: { hindkick: [170, 0.4, 'square'], fullgallop: [330, 0.8, 'triangle'], polevault: [440, 0.9, 'triangle'], splinterspray: [120, 0.8, 'sawtooth'], calliope: [98, 1.1, 'sawtooth'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // There is always a little steam in the pipes, and more when he is riding.
    for (const { R } of monsterEvents(m, 'hum', m.habit === 'rides' ? 5 : i.enraged ? 4 : 1.2)) { const q = pipe(m, floor(R() * 8)); steam(m.game, q, 0.7); if (m.habit === 'rides') m.game.fx.emit(q.x, q.y, q.z, R() - 0.5, 1.4, R() - 0.5, [L.hue, TEAL_LOOK.hue, MAGENTA_LOOK.hue][floor(R() * 3)], 0.1, 1.2, -0.4); }
    if (i.enraged) rise(m, MAGENTA_LOOK, i.point(0, 0.3), { rate: 9, r: 1.4, up: 1.6 });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
