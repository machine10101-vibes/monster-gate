import { Group } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { clamp, lerp, ramp } from '../../beastMoves.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { carvedBody } from '../fighterBody.js';
import { DONE, MOVES, buildInkblot, goes, goesDown } from '../inkblot.js';
import { INKBLOT as V, INKBLOT_U as U, inkblotForm } from '../inkblotForm.js';
import { INK_LOOK as L } from '../inkPaint.js';
import { boom, drip, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { stage as folds } from '../specials/inkblot.js';
import { withStage } from '../specialStage.js';

/**
 * The Blot, that was chapter four of the Unwritten Tale until the ink went over (src/data/midCasBosses.js). It did not mean to. It has everybody who was in it somewhere,
 * and it is trying to put them back.
 */
const KIT = GRAND_KITS.inkblot.kit;
const { abs, cos, max, min, PI, sin } = Math;
const TAU = PI * 2;

let hung = null;
const piece = (id) => () => { const g = new Group(); (hung ||= hangForm(inkblotForm(), U)).joint(g, [0, 0, 0], id); return g; };
const [pool, drop, length, hand] = ['pool', 'drop', 'length', 'hand'].map(piece);
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
const SIZE = 1.9;

/** An arm of it, or its tongue, over the floor along `yaw`: from `near` to `far` metres from where it stands, `thick`, with a hand at the end. */
function arm(put, key, m, w, yaw, near, far, { thick = SIZE, s = 0, high = 0 } = {}) {
  const g = m.game;
  const step = 0.56 * thick;
  const n = Math.ceil(max(0, far - near) / step);
  const at = (d) => { const [x, z] = [w.x + sin(yaw) * d, w.z + cos(yaw) * d]; return [x, g.world.heightAt(x, z), z]; };
  for (let i = 0; i < n; i++) {
    const d = far - i * step;
    const [x, y, z] = at(d);
    // It swells as it goes, as a throat does.
    const swell = 1 + 0.16 * sin(d * 1.6 - s * 26);
    const up = high * max(0, 1 - (d - near) / 2.4) ** 1.5;
    put(`${key}${i}`, length, x, y + up, z, { ry: yaw, rx: up > 0.05 ? min(0.9, high * 0.5) : 0, s: thick * swell * lerp(0.72, 1.06, 1 - d / 15), sz: thick * 0.86 });
  }
  const [x, y, z] = at(far);
  if (far > near + 0.3) put(`${key}hand`, hand, x, y, z, { ry: yaw, s: thick });
}
/** How far out its tongue is, `s` seconds from the blow. */
const tongue = (s) => lerp(1.5, 13, ramp(-0.03, 0.08, s) * (1 - ramp(0.24, 0.6, s)));
const tendril = (s) => 11.9 * ramp(-0.02, 0.12, s) * (1 - ramp(0.44, 0.86, s));
/** Where the drop for mark `k` is: it leaves it with one of its shakes. */
const SHAKEN = [-0.84, -0.84, -0.7, -0.56, -0.56, -0.44, -0.44];
function flung(m, q, k, s) {
  const u = clamp((s - SHAKEN[k]) / (-0.02 - SHAKEN[k]), 0, 1);
  const w = from(m);
  return { u, x: lerp(w.x, q.x, u), y: m.game.world.heightAt(q.x, q.z) + lerp(3.2, 0.3, u) + 5.4 * 4 * u * (1 - u), z: lerp(w.z, q.z, u), tip: -4 * (1 - 2 * u) };
}

const moves = {
  runoff: {
    stage(put, s, { m }) {
      if (s < -0.02 || s > 1.2) return;
      const w = from(m);
      const r = lerp(1.6, 6, ramp(-0.02, 0.12, s)) * (1 - ramp(0.5, 1.15, s));
      if (r > 0.4) put('pool', pool, w.x, m.y + 0.03, w.z, { ry: w.yaw, s: r / (V.pool * U), sy: 2.2 * min(1, r / 3) });
    },
    live(m, i) { if (i.at < -0.1) drip(m, L, i.point(0.2, 1.6), { rate: 34, r: 1.1, size: 0.16 }); },
    strike(m, { g, s, x, y, z, sfx, shake }) {
      boom(g, L, x, y, z, s.r, { k: 1.1, crack: false });
      for (let k = 0; k < 16; k++) later(g, 0.03 + (k % 2) * 0.05, () => { const a = (k + 0.5) * (TAU / 16); g.vfx.sparks(x + sin(a) * 4.4, y + 0.3, z + cos(a) * 4.4, [L.hue, L.deep, L.hi], 5, 4, 0.16, 0.7, 12, 5, 0.3); });
      g.vfx.ring(x, y + 0.2, z, { color: L.hi, r0: 1, r1: s.r, life: 0.4, thick: 0.24 });
      thud(g, 40, 90, 0.26);
      sfx(300, 0.5, 'sine', 0.14, -240);
      shake(0.7);
    },
  },
  slurp: {
    stage(put, s, { m }) { if (s > -0.03 && s < 0.6) arm(put, 'tongue', m, from(m), from(m).yaw, 2.4, tongue(s), { s, thick: 1.8, high: 0.5 }); },
    live(m, i) { if (i.at < 0) gather(m, L, i.head(), { rate: 40, r: 3, size: 0.13 }); else if (i.at < 0.5) for (const { R } of monsterEvents(m, 'drawn', 50)) { const d = 2 + R() * 11; const e = (R() - 0.5) * 2.4; const w = from(m); m.game.fx.emit(w.x + sin(w.yaw) * d + cos(w.yaw) * e, m.y + 0.2, w.z + cos(w.yaw) * d - sin(w.yaw) * e, -sin(w.yaw) * 9, 0.7, -cos(w.yaw) * 9, R() < 0.3 ? L.hi : L.hue, 0.13, 0.4, 1); } },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 2, s.l, s.w, { secs: 0.09, k: 0.6, tear: false });
      thud(g, 70, 200, 0.18);
      sfx(150, 0.2, 'sine', 0.2, 300);
      later(g, 0.26, () => sfx(620, 0.4, 'sine', 0.14, -480));
      shake(0.35);
    },
  },
  splashdown: {
    live(m, i) { if (i.at > -0.4 && i.at < 0) drip(m, L, i.point(0, 1.4), { rate: 60, r: 1.4, size: 0.18 }); },
    strike(m, { g, marks: [q], sfx, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1.5, light: 5 });
      hoop(g, L, q.x, q.y, q.z, 1.6, q.r, { secs: 0.1, n: 12, k: 0.6 });
      thud(g, 32, 90, 0.32);
      sfx(260, 0.5, 'sine', 0.16, -200);
      shake(0.95);
    },
  },
  spatter: {
    stage(put, s, { m }) {
      if (s > 0) return;
      const w = from(m);
      KIT.spots('spatter', w.x, w.z, w.yaw).forEach((q, k) => { if (s < SHAKEN[k]) return; const o = flung(m, q, k, s); put(`drop${k}`, drop, o.x, o.y, o.z, { ry: Math.atan2(q.x - w.x, q.z - w.z), rx: clamp(o.tip * 0.36, -1.3, 1.3) + (o.u > 0.5 ? 0 : 0), s: 2.4 }); });
    },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((q, i) => later(g, 0.015 * i, () => { boom(g, L, q.x, q.y, q.z, q.r, { k: 0.8, crack: false, light: i < 2 ? 4 : 0 }); sfx(190 - 14 * i, 0.3, 'sine', 0.14, -90); }));
      thud(g, 52, 130, 0.22);
      shake(0.6);
    },
  },
  tendrils: {
    stage(put, s, { m }) {
      if (s < -0.01 || s > 0.86) return;
      const w = from(m);
      KIT.lines('tendrils', w.yaw).forEach((yaw, k) => arm(put, `arm${k}x`, m, w, yaw, 1.6, max(1.6, tendril(s)), { s, thick: 1.5 }));
    },
    live(m, i) { if (i.at < 0) rise(m, L, i.point(0, 0.1), { rate: 40, r: 5, up: 1.1, size: 0.12 }); },
    strike(m, { g, s, x, y, z, yaw, lines, sfx, shake }) {
      boom(g, L, x, y, z, 2.6, { k: 0.8, light: 4 });
      for (const a of lines) lane(g, L, x, y, z, a, 2, s.l, s.w, { secs: 0.12, k: 0.4, tear: false, step: 2.6 });
      thud(g, 38, 120, 0.3);
      sfx(200, 0.5, 'sawtooth', 0.1, -150);
      shake(0.8);
      return yaw;
    },
  },
};

export default makeGrand('inkblot', {
  look: L,
  height: 2.7,
  rageText: 'THE INK RUNS',
  build: buildInkblot,
  body: withStage(carvedBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])), goes, dies: goesDown, gone: DONE.gone }), folds),
  head: { fwd: 1.5, up: 1.3 },
  tones: { runoff: [150, 0.9, 'sine'], slurp: [90, 0.9, 'sine'], splashdown: [70, 0.9, 'sine'], spatter: [210, 1, 'sine'], tendrils: [60, 1, 'sawtooth'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // It drips, all the time; and what it drips is on both sides of it.
    const g = m.game;
    for (const { R } of monsterEvents(m, 'drips', i.enraged ? 16 : 7)) {
      const [ahead, out] = [(R() - 0.5) * 2, 0.3 + R() * 0.5];
      for (const e of [-1, 1]) { const q = i.point(ahead, 0.7, e * out); g.fx.emit(q.x, q.y, q.z, 0, 0, 0, R() < 0.2 ? L.hi : L.deep, 0.09 + 0.05 * R(), 0.7, 9); }
    }
    if (i.enraged) for (const { R } of monsterEvents(m, 'boils', 5)) { const q = i.point((R() - 0.5) * 1.4, 1.9, 0); scatter(g, q.x, q.y, q.z, [L.hue, L.deep], 4, 2.4, 0.12, 0.7, 9, 2); }
    if (m.habit === 'remembers' && abs(sin(m.t)) > 0.4) for (const { R } of monsterEvents(m, 'murmur', 3)) { const q = i.point(0.1, 2.2); g.fx.emit(q.x + (R() - 0.5) * 0.8, q.y, q.z + (R() - 0.5) * 0.8, 0, 0.5, 0, 0xc8d0e0, 0.06, 0.9, -0.3); }
    if (!i.wind && !i.hit && i.enraged) for (const _ of monsterEvents(m, 'sobs', 0.5)) tone(g, 180, 0.6, 'sine', 0.06, -60);
    moves[i.wind || i.hit]?.live?.(m, i);
    return cos(0);
  },
});
