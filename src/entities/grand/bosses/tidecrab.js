import { GRAND_BOSSES, GRAND_KITS } from '../../../data/grandBosses.js';
import { geyser, shock, wave } from '../../impactFx.js';
import { monsterEvents } from '../../monsterDice.js';
import { DONE, MOVES, SPILLS, SPITS, buildBrachyon, goes, goesDown } from '../brachyon.js';
import { BRACHYON, BRACHYON_U as U, SPOUT } from '../brachyonForm.js';
import { makeGrand } from '../brain.js';
import { carvedBody } from '../fighterBody.js';
import { LOOKS, beam, boom, drip, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';

/**
 * Brachyon, the Tide Engine (src/data/grandBosses.js): the pump that brought the sea in under the Orrery and never was told to stop. It comes on
 * side-first, as crabs do. What is in reach goes between the gate and the hammer; what is not it runs over sideways; it beats the floor until the
 * sea comes up through it, drops its whole weight and sends the tide out in a ring, and opens its shutters and empties the bilge down the hall.
 */
const L = LOOKS.brine;
const B = GRAND_BOSSES.tidecrab;
const { kit } = GRAND_KITS.tidecrab;
const { sin, cos, min, max, PI } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Where the bilge comes out: [ahead, up]. */
const PIPE = [BRACHYON.mouth[2] * U, BRACHYON.mouth[1] * U];
/** A place on its shell, [ahead, up, to its left] in units, however far round it has put its side to where it is going. */
function on(m, i, [a, u, l]) {
  const spin = m.brachyon?.spun || 0;
  const [s, c] = [sin(spin), cos(spin)];
  return i.point((a * c - l * s) * U, u * U, -(l * c + a * s) * U);
}
/** Water thrown up out of its `k`th spout, as hard as `v`. */
function spout(m, i, k, R, v) {
  const p = on(m, i, SPOUT[k]);
  m.game.fx.emit(p.x, p.y, p.z, (R() - 0.5) * 1.6, v * (0.6 + R() * 0.5), (R() - 0.5) * 1.6, R() < 0.5 ? L.hi : L.hue, 0.1 + R() * 0.08, 0.8, 11);
}

/** What each of its attacks does to the hall. How it goes about them is in src/entities/grand/brachyon.js. */
const moves = {
  // Up and back with both claws thrown wide; then in from either side until gate meets hammer; and the hammer has two more at it.
  clamp: {
    strike(m, { g, y, marks: [q], point, sfx, shake }) {
      const at = point(2.5, 0.8);
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.9 });
      g.vfx.sparks(at.x, at.y, at.z, [LOOKS.brass.hi, LOOKS.brass.hue, 0xffffff], 30, 8, 0.1, 0.5, 8, 2);
      g.vfx.flash(at.x, at.y + 0.4, at.z, LOOKS.brass.hi, 5, 0.18, 12);
      for (const k of [-1, 1]) wave(g, at.x, y, at.z, Math.atan2(at.x - m.x, at.z - m.z) + k * PI * 0.5, 0.6, q.r, { w: 2.2, color: L.hue, foam: L.hi, secs: 0.16, tall: 0.5 });
      thud(g, 44, 300, 0.24);
      sfx(720, 0.7, 'square', 0.09, -260);
      for (const [when, how] of [[0.26, 0.8], [0.5, 0.6]]) later(g, when, () => {
        g.vfx.sparks(at.x, at.y, at.z, [LOOKS.brass.hi, LOOKS.brass.hue], 14 * how, 6, 0.09, 0.4, 8, 2);
        tone(g, 640, 0.5, 'square', 0.07 * how, -220);
        shake(0.24 * how);
      });
      shake(0.6);
    },
  },
  // Round side-on, its legs bunched under it, the hammer out ahead; and over them, all eight legs going.
  scuttle: {
    live(m, i) {
      if (i.hit) rise(m, L, i.point(0, 0.1), { rate: 60, r: B.scale * 1.7, up: 3.2, size: 0.13, life: 0.6, g: 7, key: 'spray' });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      wave(g, x, y, z, yaw, 1.5, s.l, { w: s.w * 0.8, color: L.hue, foam: L.hi, secs: 0.46, tall: 0.8 });
      lane(g, L, x, y, z, yaw, 1, s.l, s.w, { secs: 0.46, k: 0.4 });
      thud(g, 46, 120, 0.22);
      for (let k = 0; k < 7; k++) later(g, 0.02 + k * 0.07, () => { sfx(110 + (k % 2) * 40, 0.07, 'square', 0.1, -40); shake(0.16); });
    },
  },
  // It primes itself with its whole body, once, twice, three times; rears; and the floor answers both its claws.
  blowhole: {
    live(m, i) {
      if (!i.wind) return;
      const u = clamp(1 + i.at / B.skills.blowhole.wind, 0, 1);
      kit.spots('blowhole', m.x, m.z, m.yaw).forEach((q, k) => {
        rise(m, L, { x: q.x, y: m.y + 0.1, z: q.z }, { rate: 6 + u * 20, r: q.r * (0.4 + u * 0.5), up: 0.8 + u * 1.8, size: 0.1, key: `well${k}` });
      });
    },
    strike(m, { g, y, marks, point, sfx, shake }) {
      for (const side of [-1, 1]) {
        const at = point(2.2, 0, side * 1.2);
        shock(g, at.x, y + 0.05, at.z, L.hue, 2.4);
        scatter(g, at.x, y + 0.2, at.z, L.chips, 14, 5, 0.13, 0.8, 9, 4);
      }
      marks.forEach((q, i) => later(g, 0.02 + i * 0.045, () => {
        boom(g, L, q.x, q.y, q.z, q.r, { k: 0.5, light: i ? 0 : 4 });
        geyser(g, q.x, q.y, q.z, q.r, { color: L.hue, foam: L.hi, tall: 1.7 });
        tone(g, 90 + i * 14, 0.5, 'sawtooth', 0.07, 120);
      }));
      thud(g, 40, 170, 0.24);
      sfx(300, 0.9, 'sawtooth', 0.07, 260);
      shake(0.62);
    },
  },
  // Up on the points of its nails with everything folded in and the moon going round and round; then it lets go, and lies flat.
  lowtide: {
    live(m, i) {
      if (!i.wind) return;
      gather(m, L, i.point(0, 0.2), { rate: 30, r: B.scale * 2.6, size: 0.12, key: 'ebb' });
      // The basin runs over.
      if (i.at < -0.02 && i.at > -0.5) for (const { R } of monsterEvents(m, 'over', 70)) {
        const a = R() * PI * 2;
        const p = i.point((BRACHYON.house[2] * U) + cos(a) * 0.68, 1.95, sin(a) * 0.68);
        const [dx, dz] = [p.x - m.x, p.z - m.z];
        m.game.fx.emit(p.x, p.y, p.z, dx * 0.7, 1 + R(), dz * 0.7, R() < 0.5 ? L.hi : L.hue, 0.13, 0.8, 9);
      }
    },
    strike(m, { g, s, x, y, z, sfx, shake }) {
      hoop(g, L, x, y, z, s.r0, s.r, { secs: 0.2, n: 14, k: 0.55 });
      for (let k = 0; k < 8; k++) wave(g, x, y, z, (k / 8) * PI * 2, s.r0 * 0.8, s.r, { w: 5, color: L.hue, foam: L.hi, secs: 0.3, tall: 0.75 });
      for (const [a, u, l] of SPOUT) {
        const k = U * B.scale;
        g.vfx.sparks(x + (sin(m.yaw) * a + cos(m.yaw) * l) * k, y + u * k * 0.7, z + (cos(m.yaw) * a - sin(m.yaw) * l) * k, [L.hi, L.hue], 10, 2, 0.11, 0.9, 11, 7);
      }
      thud(g, 34, 84, 0.26);
      sfx(520, 0.8, 'triangle', 0.06, -320);
      shake(0.75);
    },
  },
  // Head down and hind end up, claws laid back out of the way; the shutters fly open and the bilge goes.
  bilgejet: {
    live(m, i) {
      const mouth = i.point(PIPE[0] + 0.1, PIPE[1]);
      if (i.wind) gather(m, L, mouth, { rate: 40, r: 2.6, key: 'suck' });
      if (!i.hit || i.at > 0.78) return;
      const l = B.skills.bilgejet.l;
      const [s, c] = [sin(m.yaw), cos(m.yaw)];
      for (const { R } of monsterEvents(m, 'jet', 24)) {
        const [a, b] = [(R() - 0.5) * 0.6, (R() - 0.5) * 0.4];
        beam(i.g, L, { x: mouth.x, y: mouth.y + b, z: mouth.z }, { x: m.x + s * l + c * a * 3, y: m.y + 0.4 + b * 2, z: m.z + c * l - s * a * 3 }, 1.5 + R() * 0.7, 0.16);
        const d = 3 + R() * (l - 4);
        i.g.vfx.sparks(m.x + s * d + c * a * 2, m.y + 0.4, m.z + c * d - s * a * 2, [L.hi, L.hue], 6, 3, 0.12, 0.6, 9, 3.5, 0.4);
      }
    },
    strike(m, { g, s, x, y, z, yaw, point, sfx, shake }) {
      const mouth = point(PIPE[0], PIPE[1]);
      lane(g, L, x, y, z, yaw, 2.4, s.l, s.w, { secs: 0.3, k: 0.7 });
      wave(g, x, y, z, yaw, 2.4, s.l, { w: s.w * 1.1, color: L.hue, foam: L.hi, secs: 0.34, tall: 0.9 });
      g.vfx.flash(mouth.x, mouth.y, mouth.z, L.hue, 6, 0.4, 16);
      thud(g, 48, 210, 0.22);
      sfx(240, 0.9, 'sawtooth', 0.12, -90);
      later(g, 0.4, () => shake(0.24));
      shake(0.5);
    },
  },
};

export default makeGrand('tidecrab', {
  look: L,
  height: 2.75,
  flare: [0.12, 0.32, 0.42],
  rageText: 'BRACHYON OPENS EVERY VALVE',
  head: { fwd: PIPE[0], up: PIPE[1] },
  build: buildBrachyon,
  body: carvedBody({ moves: MOVES, goes, dies: goesDown, gone: DONE.gone }),
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  tones: { clamp: [180, 0.6, 'square'], scuttle: [90, 0.8, 'sawtooth'], blowhole: [130, 1, 'sawtooth'], lowtide: [70, 1.1, 'triangle'], bilgejet: [54, 1.1, 'sawtooth'] },
  live(m, i) {
    // It weeps from its spouts, and steams under its lid when it is driven.
    SPOUT.forEach((at, k) => drip(m, L, on(m, i, at), { rate: i.enraged ? 7 : 3, r: 0.12, key: `spout${k}` }));
    if (i.enraged || i.wind) {
      for (const { R } of monsterEvents(m, 'boil', i.enraged ? 9 : 5)) {
        const at = i.point(-0.1, 2.2);
        i.g.vfx.puff(at.x + (R() - 0.5) * 1.4, at.y, at.z + (R() - 0.5) * 1.4, (R() - 0.5) * 0.6, 1.6 + R(), (R() - 0.5) * 0.6, 0xe6eef4, 0.5 + R() * 0.4, 1.1, { alpha: 0.45, grow: 2.2 });
      }
    }
    // Alone it reads its gauge until it has to let a spout off; and what it drinks runs down its chin.
    const T = m.brachyon?.T;
    if (m.habit === 'reads' && T > SPITS[0] && T < SPITS[1]) for (const { R } of monsterEvents(m, 'spit', 70)) spout(m, i, 2 + 3 * (R() < 0.5), R, 9 * (1 - max(0, T - SPITS[0]) / (SPITS[1] - SPITS[0])) + 2);
    if (m.habit === 'drinks' && T > SPILLS[0] && T < SPILLS[1]) for (const { R } of monsterEvents(m, 'spill', 40)) {
      const p = on(m, i, [21 + R() * 3, 13, 2 + R() * 5]);
      m.game.fx.emit(p.x, p.y, p.z, 0, 0, 0, R() < 0.5 ? L.hi : L.hue, 0.16, min(0.5, 0.3 + R() * 0.2), 9);
    }
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
