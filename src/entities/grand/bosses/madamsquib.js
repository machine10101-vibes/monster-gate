import { Group, MeshBasicMaterial } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { boom, edge, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { LANCE, MADAM_U as U, madamForm } from '../madamForm.js';
import { COUGH, DONE, FIZZ, MADAM_KIND, MOVES, SENDS, STARS, buildMadamsquib, sitsDown } from '../madamsquib.js';
import { BLAST_LOOK, BLUE_LOOK, COLOURS, GOLD_LOOK, PINK_LOOK } from '../squibPaint.js';

/**
 * Madam Squib, the Rocketeer, who tries everything first herself (src/data/lowCasBosses.js). From the hip; round and round; across, a star at a time; seven
 * up, and then she looks at the floor; and side-saddle, the length of the shop.
 */
const KIT = GRAND_KITS.madamsquib.kit;
const { cos, max, min, PI, sin } = Math;
const clamp01 = (v) => max(0, min(1, v));
const L = BLAST_LOOK;
const SMOKE = 0xb0a8a0;

let hung = null;
const piece = (id) => () => { const g = new Group(); (hung ||= hangForm(madamForm(), U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, [0, 0, 0], id); return g; };
const [rocket, star, flame] = ['rocket', 'star', 'jet'].map(piece);
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
/** A place along the lance, `y` units up it, in the hall. */
const onLance = (m, y) => { const o = m.model.parts.pole; return o.localToWorld(o.position.clone().set(0, y * U, 0)); };
/** What an engine leaves behind it. */
function trails(m, key, at, back, rate, size = 0.14) {
  for (const { R } of monsterEvents(m, key, rate)) m.game.fx.emit(at.x, at.y, at.z, back.x * (3 + 4 * R()) + (R() - 0.5), back.y * 4 + (R() - 0.5), back.z * (3 + 4 * R()) + (R() - 0.5), [L.hi, L.hue, GOLD_LOOK.hue][(R() * 3) | 0], size * (0.6 + R()), 0.4, 1);
}
const puffs = (g, at, n, size = 0.5, up = 0.6) => { for (let i = 0; i < n; i++) g.vfx.puff(at.x, at.y, at.z, 0.9 * sin(i * 2.4), up + 0.2 * (i % 3), 0.9 * cos(i * 2.4), SMOKE, size, 1.2, { grow: 2.4, alpha: 0.42 }); };
const colour = (i) => COLOURS[i % COLOURS.length];

const moves = {
  // Her eye to it, and her foot back; and there is a rocket the length of the shop away.
  rocketlance: {
    stage(put, s, { m }) {
      if (s < 0 || s > 0.3) return;
      const w = from(m), l = KIT.skills.rocketlance.l, d = 3.6 + (l - 4) * clamp01(s / 0.28) ** 0.8;
      const [x, y, z] = [w.x + sin(w.yaw) * d, m.y + 1.5 + 0.12 * sin(s * 40), w.z + cos(w.yaw) * d];
      put('rocket', rocket, x, y, z, { rx: PI / 2, ry: w.yaw, rz: s * 20, s: 2.4 });
      put('flame', flame, x - sin(w.yaw) * 0.4, y, z - cos(w.yaw) * 0.4, { rx: PI / 2, ry: w.yaw, s: 2.2, sy: 2.6 + 0.6 * sin(s * 90) });
    },
    live(m, i) { if (i.at < -0.05 && i.at > -0.6) trails(m, 'primes', onLance(m, LANCE.bell), { x: -sin(m.yaw), y: 0, z: -cos(m.yaw) }, 26); },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      const at = onLance(m, LANCE.mouth);
      g.vfx.ring(at.x, at.y, at.z, { axis: 'cam', color: BLUE_LOOK.hue, r0: 0.2, r1: 1.5, life: 0.26, thick: 0.2 });
      g.vfx.flash(at.x, at.y, at.z, L.hue, 5, 0.18, 10);
      puffs(g, onLance(m, LANCE.bell), 5, 0.6);
      lane(g, L, x, y, z, yaw, 2, s.l, s.w, { secs: 0.28, k: 0.34, tear: false });
      later(g, 0.28, () => { const e = { x: x + sin(yaw) * (s.l - 1), z: z + cos(yaw) * (s.l - 1) }; boom(g, BLUE_LOOK, e.x, y, e.z, 1.9, { k: 0.8 }); scatter(g, e.x, y + 1.2, e.z, [BLUE_LOOK.hi, BLUE_LOOK.hue, GOLD_LOOK.hue], 30, 7, 0.12, 0.8, 5, 4); thud(g, 60, 260, 0.2); });
      tone(g, 320, 0.4, 'sawtooth', 0.12, 900);
      later(g, 0.02, () => sfx(90, 0.3, 'square', 0.16, -50));
      shake(0.4);
    },
  },
  // By the middle, till you cannot see it for sparks.
  catherinewheel: {
    live(m, i) {
      if (i.at < -0.55 || i.at > 0.7) return;
      for (const [k, y] of [['a', LANCE.mouth], ['b', LANCE.bell]]) {
        const q = onLance(m, y);
        const c = onLance(m, 0);
        const [dx, dy, dz] = [q.x - c.x, q.y - c.y, q.z - c.z];
        for (const { R } of monsterEvents(m, `wheel${k}`, i.at > -0.1 ? 90 : 40)) { const C = i.at > -0.1 ? colour((R() * 4) | 0) : GOLD_LOOK; m.game.fx.emit(q.x, q.y, q.z, dx * (2 + 2 * R()), dy * (2 + R()) + 1, dz * 3 + (R() - 0.5) * 2, R() < 0.4 ? C.hi : C.hue, 0.09 + 0.08 * R(), 0.6, 5); }
      }
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      boom(g, GOLD_LOOK, x, y, z, s.r, { k: 0.5, crack: false });
      for (let k = 0; k < 10; k++) later(g, k * 0.055, () => {
        const a = yaw - k * 0.66;
        const C = colour(k);
        edge(g, C, x, y + 1.3, z, a, s.r, { sweep: 1.3, thick: 0.9, life: 0.2 });
        g.vfx.sparks(x + sin(a) * s.r * 0.66, y + 0.8, z + cos(a) * s.r * 0.66, [C.hi, C.hue], 9, 5, 0.1, 0.6, 7, 3, 0.5);
        sfx(520 + 90 * (k % 4), 0.1, 'sawtooth', 0.05, 200);
      });
      tone(g, 900, 0.7, 'sawtooth', 0.05, 500);
      thud(g, 80, 300, 0.16);
      shake(0.4);
    },
  },
  // From the one side of you to the other, and every one a different colour.
  romancandle: {
    stage(put, s, { m }) {
      const w = from(m), { l } = KIT.skills.romancandle;
      const way = KIT.lines('romancandle', w.yaw).map((a) => a - w.yaw).sort((a, b) => a - b);
      STARS.forEach((at, i) => {
        const u = (s - at) / 0.34;
        if (u < 0 || u > 1) return;
        const a = w.yaw + way[0] + (way[way.length - 1] - way[0]) * (i / (STARS.length - 1));
        const d = 3.2 + (l - 3.6) * u;
        put(`star${i}`, star, w.x + sin(a) * d, m.y + 1.7 - 0.9 * u + 1.1 * sin(u * PI), w.z + cos(a) * d, { ry: u * 14, rx: u * 9, s: 2.4 + 0.5 * sin(u * 40) });
      });
    },
    live(m, i) { if (i.at > -0.6 && i.at < 0) trails(m, 'fizz', onLance(m, LANCE.mouth), { x: 0, y: 0.5, z: 0 }, 18, 0.1); },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      const way = [...lines].sort((a, b) => a - b);
      STARS.forEach((at, i) => later(g, max(0, at), () => {
        const a = way[0] + (way[way.length - 1] - way[0]) * (i / (STARS.length - 1));
        const C = colour(i);
        const q = onLance(m, LANCE.mouth);
        g.vfx.ring(q.x, q.y, q.z, { axis: 'cam', color: C.hue, r0: 0.15, r1: 0.9, life: 0.2, thick: 0.2 });
        g.vfx.flash(q.x, q.y, q.z, C.hue, 3, 0.12, 7);
        sfx(260 + 70 * i, 0.16, 'triangle', 0.12, 320);
        for (let k = 1; k < 5; k++) later(g, k * 0.07, () => { const d = 2 + k * (s.l - 3) / 4.4; g.vfx.sparks(x + sin(a) * d, y + 1.1, z + cos(a) * d, [C.hi, C.hue], 7, 3, 0.1, 0.6, 7, 2, 0.4); });
        later(g, 0.34, () => { const d = s.l - 1; boom(g, C, x + sin(a) * d, y, z + cos(a) * d, 1.5, { k: 0.5, crack: false, light: i % 2 ? 0 : 3 }); });
      }));
      for (const a of way) lane(g, GOLD_LOOK, x, y, z, a, 2, s.l, s.w, { secs: 0.3, k: 0.16, tear: false, streak: false });
      shake(0.3);
    },
  },
  // One for everybody, and one over. And then they come down, and she is not looking up.
  skyrockets: {
    stage(put, s, { m }) {
      const q = onLance(m, LANCE.mouth);
      SENDS.forEach((at, i) => { const u = (s - at) / 0.34; if (u > 0 && u < 1) put(`up${i}`, rocket, q.x + 0.5 * u * sin(i * 2.2), q.y + 15 * u ** 1.4, q.z + 0.5 * u * cos(i * 2.2), { rz: 0.06 * sin(i * 2), ry: u * 8, s: 2 }); });
      if (s < -0.3 || s > 0.16) return;
      const w = from(m);
      KIT.spots('skyrockets', w.x, w.z, w.yaw).forEach((o, i) => {
        const u = clamp01((s + 0.3 - i * 0.02) / 0.3);
        if (u >= 1 || u <= 0) return;
        const y = m.game.world.heightAt(o.x, o.z);
        put(`down${i}`, rocket, o.x + 1.2 * (1 - u) * sin(i), y + 0.5 + 12 * (1 - u), o.z + 1.2 * (1 - u) * cos(i), { rx: PI - 0.1 * cos(i), rz: 0.1 * sin(i), ry: u * 9, s: 2.4 });
        put(`fall${i}`, flame, o.x + 1.2 * (1 - u) * sin(i), y + 1 + 12 * (1 - u), o.z + 1.2 * (1 - u) * cos(i), { rx: PI, s: 1.8, sy: 2.2 });
      });
    },
    live(m, i) {
      const q = onLance(m, LANCE.mouth);
      const n = SENDS.filter((at) => i.at > at).length;
      if (i.at < 0 && n > (m.sent ?? 0)) { const C = colour(n); m.game.vfx.ring(q.x, q.y, q.z, { axis: 'cam', color: C.hue, r0: 0.15, r1: 1.1, life: 0.2, thick: 0.2 }); m.game.vfx.puff(q.x, q.y, q.z, 0, 0.8, 0, SMOKE, 0.5, 1, { grow: 2.2, alpha: 0.42 }); }
      m.sent = i.at < 0 ? n : 0;
      if (i.at > -1 && i.at < -0.36) trails(m, 'sends', q, { x: 0, y: 1, z: 0 }, 44);
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      KIT.spots('skyrockets', x, z, yaw).forEach((q, i) => later(g, 0.02 * i, () => {
        const C = [L, ...COLOURS][i % 5];
        boom(g, C, q.x, y, q.z, s.r, { k: 0.6, light: i < 2 ? 4 : 0 });
        g.vfx.sparks(q.x, y + 0.8, q.z, [C.hi, C.hue], 16, 7, 0.11, 0.9, 7, 5, 0.7);
        sfx(80 + 22 * i, 0.4, 'square', 0.12, -40);
      }));
      tone(g, 1400, 0.5, 'triangle', 0.06, -1000);
      thud(g, 44, 180, 0.24);
      shake(0.7);
    },
  },
  // Mind your ankles.
  rocketride: {
    live(m, i) {
      if (i.at < -0.4 || i.at > 0.56) return;
      const q = onLance(m, LANCE.bell - 2);
      trails(m, 'rides', q, { x: -sin(m.yaw), y: 0.1, z: -cos(m.yaw) }, i.at > 0 ? 120 : 40, 0.2);
      if (i.at > 0) for (const { R } of monsterEvents(m, 'wake', 30)) m.game.vfx.puff(q.x, q.y, q.z, (R() - 0.5) * 1.4, 0.4 + R() * 0.5, (R() - 0.5) * 1.4, SMOKE, 0.5 + 0.4 * R(), 1.1, { grow: 2.4, alpha: 0.4 });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 1, s.l, s.w, { secs: 0.5, k: 0.4, tear: false });
      for (let k = 0; k < 6; k++) later(g, 0.05 + k * 0.08, () => { const [C, d] = [colour(k), 1.5 + k * 2.4]; for (const e of [-1, 1]) g.vfx.sparks(x + sin(yaw) * d + cos(yaw) * e, y + 0.5, z + cos(yaw) * d - sin(yaw) * e, [C.hi, C.hue], 8, 5, 0.11, 0.7, 7, 4, 0.5); shake(0.16); });
      tone(g, 180, 0.7, 'sawtooth', 0.14, 700);
      thud(g, 70, 200, 0.2);
      later(g, 0.6, () => { g.vfx.plume(m.x, m.y + 0.2, m.z, { color: [L.dust], count: 7, spread: 0.8, out: 2, up: 0.8, size: 0.7, life: 1, grow: 2.2, alpha: 0.4 }); sfx(120, 0.2, 'square', 0.1, -60); });
    },
  },
};

/** What goes up out of her hat, when she has done. */
function lastOf(m, u) {
  const g = m.game;
  const B = (m.parting ||= { n: 0, put: false });
  while (B.n < 3 && u >= DONE.goes[B.n]) {
    const i = B.n++;
    const o = m.model.parts[`hat${'ABC'[i]}`];
    const q = o.localToWorld(o.position.clone().set(0, 4 * U, 0));
    const C = [BLUE_LOOK, PINK_LOOK, GOLD_LOOK][i];
    const [x, z, h] = [q.x + 1.4 * sin(i * 2.3), q.z + 1.4 * cos(i * 2.3), q.y + 5.4 + i * 0.8];
    g.vfx.streak(q, { x, y: h, z }, { color: C.hue, width: 0.16, life: 0.4 });
    puffs(g, q, 2, 0.3);
    tone(g, 500 + 120 * i, 0.3, 'triangle', 0.09, 900);
    later(g, 0.3, () => { g.vfx.sparks(x, h, z, [C.hi, C.hue], 34, 7, 0.13, 1.3, 3, 1, 1); g.vfx.ring(x, h, z, { axis: 'cam', color: C.hue, r0: 0.3, r1: 3, life: 0.5, thick: 0.14 }); g.vfx.flash(x, h, z, C.hue, 5, 0.3, 16); tone(g, 90, 0.4, 'square', 0.12, -40); });
  }
}
/** What her habits give off: the one that fizzes, and the cough of the engine. */
function alone(m) {
  const [h, C] = [m.fighting, m.carriage];
  if (!h || !(h.habit > 0.5) || !C) return;
  const u = C.into;
  if (h.one === MADAM_KIND.habits[1] && u > FIZZ[0] && u < FIZZ[1]) { const o = m.model.parts.hatA; trails(m, 'hatfizz', o.localToWorld(o.position.clone().set(0, 6 * U, 0)), { x: 0, y: 0.3, z: 0 }, 22, 0.07); }
  if (h.one === MADAM_KIND.habits[2] && u > COUGH && u < COUGH + 0.3) {
    const q = onLance(m, LANCE.bell);
    if (u < COUGH + 0.05) for (const { R } of monsterEvents(m, 'cough', 60)) m.game.fx.emit(q.x, q.y + 0.2, q.z, (R() - 0.5) * 4, R() * 2, (R() - 0.5) * 4, R() < 0.5 ? L.hi : L.hue, 0.1, 0.4, 2);
    for (const { R } of monsterEvents(m, 'smoulders', 5)) { const b = m.model.parts.hip; const p = b.localToWorld(b.position.clone().set((R() - 0.5) * 8 * U, -11 * U, -7 * U)); m.game.vfx.puff(p.x, p.y, p.z, 0, 0.6, 0, SMOKE, 0.2, 0.9, { grow: 2, alpha: 0.4 }); }
  }
}

export default makeGrand('madamsquib', {
  look: L,
  height: 2.6,
  rageText: 'MADAM IS ENJOYING HERSELF',
  build: buildMadamsquib,
  body: fighterBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])), dies: (m, dt, u) => { sitsDown(m, dt, u); lastOf(m, u); }, gone: DONE.gone }),
  tones: { rocketlance: [420, 0.3, 'triangle'], catherinewheel: [360, 0.9, 'sawtooth'], romancandle: [620, 0.5, 'triangle'], skyrockets: [760, 0.7, 'triangle'], rocketride: [150, 0.9, 'sawtooth'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // There is always a little of it alight.
    for (const { R } of monsterEvents(m, 'idles', i.enraged ? 9 : 2.5)) { const q = onLance(m, LANCE.bell); m.game.fx.emit(q.x, q.y, q.z, (R() - 0.5) * 0.6, 0.3 * R(), (R() - 0.5) * 0.6, R() < 0.5 ? L.hi : L.hue, 0.06, 0.5, 2); }
    if (i.enraged) rise(m, PINK_LOOK, i.point(0, 0.3), { rate: 12, r: 1, up: 1.6 });
    if (!i.wind && !i.hit) alone(m);
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
