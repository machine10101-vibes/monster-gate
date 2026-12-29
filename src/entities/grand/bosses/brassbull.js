import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { carvedBody } from '../fighterBody.js';
import { DONE, MOVES, NOTES, buildKorvaus, goes, goesDown, note } from '../korvaus.js';
import { KORVAUS, KORVAUS_U } from '../korvausForm.js';
import { LOOKS, beam, boom, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';

/**
 * Korvaus, the Brass Bull, who was cast to turn the largest wheel in the Starfall Orrery and has not been told that it
 * has stopped (src/data/grandBosses.js). He gores what is in front of him and kicks what is behind; he comes down the hall
 * at whoever stands off; he rears and brings the floor up in a ring; and when the whistles on his back begin to scream
 * the boiler is about to blow, and it blows out of his mouth.
 */
const L = LOOKS.brass;
const STEAM = LOOKS.steam;
const { sin, cos, max, min } = Math;

/** Where the steam comes out of his `k`th whistle, and out of his mouth when his neck is out along the floor: [ahead, up]. */
const PIPES = KORVAUS.pipes.map(([y, z, size]) => [z * KORVAUS_U, (y + (KORVAUS.pipe + 1.5) * size) * KORVAUS_U]);
const MOUTH = [2.75, 0.8];
/** A jet from one of them, as hard as `v`. */
function jet(m, i, k, R, v, back = 0) {
  const p = i.point(PIPES[k][0] - back, PIPES[k][1]);
  m.game.fx.emit(p.x, p.y, p.z, (R() - 0.5) * 0.8, v * (0.6 + R() * 0.5), (R() - 0.5) * 0.8, R() < 0.5 ? STEAM.hi : STEAM.hue, 0.16 + R() * 0.12, 0.5, -1);
}

/** What each of his attacks does to the hall. How he goes about them is in src/entities/grand/korvaus.js. */
const moves = {
  // His head goes down and aside to his right; the horns come through low from there and up.
  gore: {
    strike(m, { g, yaw, marks: [q], point, shake }) {
      const at = point(2, 0.5);
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.8 });
      // Two horns, two bright hooks going up.
      for (const s of [-1, 1]) {
        const p = point(2.7, 0.7, s * 1.1);
        const r = point(2.4, 3, s * 1.15);
        later(g, 0.02, () => beam(g, L, p, r, 0.7, 0.26));
      }
      edge(g, L, at.x, at.y, at.z, yaw, 5.2, { sweep: 1.7, thick: 1.4, life: 0.24 });
      thud(g, 48, 260, 0.2);
      shake(0.5);
    },
  },
  // He paws the floor, once, twice; and then he is at the other end of the hall.
  bullrush: {
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 1, s.l, s.w, { secs: 0.4, k: 0.55 });
      for (let k = 0; k < 6; k++) {
        const d = 1.5 + k * 2.4;
        const side = k % 2 ? 1 : -1;
        later(g, 0.03 + k * 0.066, () => {
          g.vfx.plume(x + sin(yaw) * d + cos(yaw) * side, y + 0.2, z + cos(yaw) * d - sin(yaw) * side, { color: [L.dust, STEAM.deep], count: 5, spread: 0.8, out: 2, up: 1.2, size: 1, life: 1, grow: 2, alpha: 0.45 });
          sfx(66 + (k % 2) * 14, 0.12, 'square', 0.14, -30);
          shake(0.2);
        });
      }
      tone(g, 520, 0.6, 'triangle', 0.09, 260);
      thud(g, 44, 120, 0.22);
    },
  },
  // Up on his haunches with the fire of him over your head; then all of it down on two hooves.
  stamp: {
    live(m, i) {
      if (i.at < -0.1) rise(m, L, i.point(0, 0.1), { rate: 34, r: 8, up: 1.6, size: 0.1 });
    },
    strike(m, { g, s, x, y, z, point, shake }) {
      for (const side of [-0.6, 0.6]) {
        const p = point(0.95, 0, side);
        boom(g, L, p.x, y, p.z, 1.9, { k: 0.6, light: 0 });
      }
      hoop(g, L, x, y, z, s.r0, s.r, { secs: 0.18, n: 12, k: 0.6 });
      thud(g, 36, 96, 0.26);
      later(g, 0.09, () => { tone(g, 180, 0.7, 'triangle', 0.1, -60); shake(0.4); });
      shake(0.7);
    },
  },
  // Every leg braced and his neck stretched out along the floor; the whistles scream; and it blows.
  boiler: {
    live(m, i) {
      const u = i.at < 0 ? max(0, 1 + i.at / 1.15) : 0;
      if (u) {
        // The whistles go off one after another along his back, and those that have, go on.
        for (const { R } of monsterEvents(m, 'whistle', 10 + 30 * u)) jet(m, i, (R() * max(1, min(5, (u - 0.1) / 0.16))) | 0, R, 9, 0.2);
        gather(m, STEAM, i.head(), { rate: 22, r: 2.6 });
      } else if (i.at < 0.75) {
        // And while it lasts, it goes on coming out of him.
        for (const { R } of monsterEvents(m, 'blow', 60)) {
          const h = i.point(...MOUTH);
          const a = m.yaw + [-1, 0, 1][(R() * 3) | 0] * 0.48 + (R() - 0.5) * 0.16;
          const v = 13 + R() * 8;
          m.game.vfx.puff(h.x, h.y, h.z, sin(a) * v, (R() - 0.8) * 2, cos(a) * v, R() < 0.6 ? STEAM.hi : STEAM.hue, 0.6 + R() * 0.5, 0.8, { grow: 2.6, alpha: 0.5, drag: 1.4 });
        }
      }
    },
    strike(m, { g, s, x, y, z, lines, point, sfx, shake }) {
      const h = point(...MOUTH);
      for (const a of lines) {
        lane(g, STEAM, x, y, z, a, 2.4, s.l, s.w, { secs: 0.3, k: 0.9, tear: false });
        beam(g, STEAM, h, { x: x + sin(a) * s.l, y: y + 0.5, z: z + cos(a) * s.l }, 1.4, 0.4);
      }
      scatter(g, h.x, h.y, h.z, [0xffd060, 0xff9a2c], 18, 7, 0.1, 0.6, 5, 1);
      g.vfx.flash(h.x, h.y, h.z, 0xffb060, 5, 0.3, 14);
      sfx(1900, 0.9, 'sawtooth', 0.06, -1500);
      sfx(90, 1.0, 'sawtooth', 0.18, -40);
      shake(0.6);
    },
  },
  // He looks round at what is behind him, puts his weight on his forefeet, and lets it have both barrels.
  backkick: {
    strike(m, { g, x, y, z, yaw, marks: [q], point, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.9 });
      for (const side of [-0.55, 0.55]) {
        const a = point(-1.5, 1.8, side);
        const b = point(-3.5, 1.7, side * 1.15);
        beam(g, L, a, b, 1.1, 0.24);
        scatter(g, b.x, b.y, b.z, [L.hi, L.hue], 10, 6, 0.09, 0.5, 6, 1);
      }
      g.vfx.ring(q.x, y + 1.6, q.z, { color: L.hi, r0: 0.4, r1: 2.6, life: 0.24, thick: 0.2 });
      later(g, 0.32, () => { const p = point(-1); g.fx.dust(p.x, y, p.z, 6, 1.6, L.dust); });
      void x; void z; void yaw;
      thud(g, 54, 300, 0.24);
      shake(0.6);
    },
  },
};

export default makeGrand('brassbull', {
  look: L,
  height: 3.75,
  rageText: 'THE RELIEF VALVE SHEARS OFF',
  flare: [0.36, 0.13, 0.02],
  build: buildKorvaus,
  body: carvedBody({ moves: MOVES, goes, dies: goesDown, gone: DONE.gone }),
  head: { fwd: 2.6, up: 1.4 },
  tones: { gore: [92, 0.5, 'sawtooth'], bullrush: [58, 0.9, 'sawtooth'], stamp: [70, 0.9, 'sawtooth'], boiler: [880, 1.0, 'triangle'], backkick: [120, 0.4, 'sawtooth'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // Smoke from both chimneys, harder as he is driven; and a breath at the nostrils.
    const hot = i.wind || i.hit || i.enraged;
    for (const { R } of monsterEvents(m, 'smoke', hot ? 9 : 3.5)) {
      const s = R() < 0.5 ? 1 : -1;
      const p = i.point(-0.5, 3.35, s * 0.61);
      m.game.vfx.puff(p.x, p.y, p.z, (R() - 0.5) * 0.4 - sin(m.yaw) * 0.8, 2 + R(), (R() - 0.5) * 0.4 - cos(m.yaw) * 0.8, R() < 0.5 ? 0x4a4650 : 0x6a6670, 0.7 + R() * 0.4, 1.4, { grow: 2.2, alpha: 0.42 });
    }
    if (!i.wind && !i.hit) {
      for (const { R } of monsterEvents(m, 'snort', 2.2)) {
        const h = i.head();
        for (const s of [-1, 1]) m.game.fx.emit(h.x + cos(m.yaw) * s * 0.3, h.y, h.z - sin(m.yaw) * s * 0.3, sin(m.yaw) * 2 + cos(m.yaw) * s, -0.4, cos(m.yaw) * 2 - sin(m.yaw) * s, STEAM.hi, 0.16 + R() * 0.08, 0.5, -1.2);
      }
    }
    if (i.enraged) {
      rise(m, LOOKS.sun, i.point(-0.25, 1.4), { rate: 16, r: 1.4, up: 2, key: 'spark' });
      // Where the tallest of his whistles was there is nothing to shut.
      for (const { R } of monsterEvents(m, 'relief', 22)) jet(m, i, 0, R, 6);
    }
    // Alone he lets the pressure down, a note at a time.
    const T = m.korvaus?.notes;
    if (T != null) for (const { R } of monsterEvents(m, 'note', 18)) {
      const k = NOTES.order.find((q) => note(T, q) > 0.5);
      if (k != null) jet(m, i, k, R, 5);
    }
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
