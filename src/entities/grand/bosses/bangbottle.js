import { Group, MeshBasicMaterial } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { BANG_KIND, DONE, LETS, MOVES, SEIZED, SONG, TAPS, THUMPS, buildBangbottle, sits } from '../bangbottle.js';
import { ANVIL, BANG_U as U, BIT, bangbottleForm } from '../bangbottleForm.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { beam, boom, edge, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { madamForm, MADAM_U } from '../madamForm.js';
import { BLAST_LOOK, BLUE_LOOK, COLOURS, GOLD_LOOK, LIME_LOOK, PINK_LOOK } from '../squibPaint.js';

/**
 * Grand Fusemaster Bangbottle, in the suit (src/data/lowCasBosses.js). The fist comes down; the drill comes forward, and the rest of it follows; it lets its steam go, over your
 * head, if you are near enough; the four on its back play a tune; and the big red handle is for everything.
 */
const KIT = GRAND_KITS.bangbottle.kit;
const { cos, max, min, PI, sin } = Math;
const TAU = PI * 2;
const clamp01 = (v) => max(0, min(1, v));
const L = BLAST_LOOK;
const STEAM = 0xe8e4de;
const SMOKE = 0x6a645e;

const hung = new Map();
const piece = (form, unit, id) => () => { const g = new Group(); if (!hung.has(form)) hung.set(form,  hangForm(form(), unit, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))); hung.get(form).joint(g, [0, 0, 0], id); return g; };
const shells = [0, 1, 2, 3].map((i) => piece(bangbottleForm, U, `shell${i}`));
const [rocket, flame] = ['rocket', 'jet'].map((id) => piece(madamForm, MADAM_U, id));
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
/** A place on one of its parts, in the hall. */
const on = (m, o, x, y, z) => o.localToWorld(o.position.clone().set(x * U, y * U, z * U));
/** Steam, out of `q`, the way (dx, dy, dz). */
const steam = (g, q, dx, dy, dz, size = 0.5, life = 1, color = STEAM, alpha = 0.5) => g.vfx.puff(q.x, q.y, q.z, dx, dy, dz, color, size, life, { grow: 2.4, alpha });
const SHELL = [PINK_LOOK, BLUE_LOOK, LIME_LOOK, GOLD_LOOK];

const moves = {
  // The arm of it is longer than it was.
  kettlefist: {
    live(m, i) {
      const { parts: p } = m.model;
      if (i.at < -0.1) for (const { R } of monsterEvents(m, 'rams', 22)) { const s = R() * 2 - 1; steam(m.game, on(m, p.elbowR, 4 * s, 1, -3), s, 1 + R(), -1, 0.3, 0.6); }
      if (i.at > -0.1 && i.at < 0.02) for (const { R } of monsterEvents(m, 'falls', 60)) { const q = on(m, p.handR, (R() - 0.5) * 6, -ANVIL, (R() - 0.5) * 8); m.game.fx.emit(q.x, q.y, q.z, 0, 3, 0, R() < 0.5 ? L.hi : L.hue, 0.16, 0.3, 2); }
    },
    strike(m, { g, s, x, y, z, sfx, shake }) {
      boom(g, L, x, y, z, s.r, { k: 1.1, light: 7 });
      const q = on(m, m.model.parts.handR, 0, -ANVIL, 0);
      g.vfx.crack(q.x, q.z, 3.4, { hot: 1, life: 4 });
      g.vfx.ring(x, y + 0.3, z, { axis: 'y', color: L.hi, r0: 0.6, r1: s.r, life: 0.34, thick: 0.3 });
      scatter(g, q.x, y + 0.3, q.z, [L.hi, L.hue, 0x7a7a86], 34, 7, 0.16, 0.9, 12, 6);
      // You could hear it in the next valley.
      tone(g, 620, 1.1, 'triangle', 0.16, -60);
      tone(g, 930, 0.8, 'triangle', 0.08, -40);
      thud(g, 40, 120, 0.34);
      later(g, 0.05, () => sfx(70, 0.4, 'square', 0.18, -40));
      shake(1);
    },
  },
  // It is not that it runs. It is that the drill does.
  drillrush: {
    live(m, i) {
      const { parts: p } = m.model;
      const g = m.game;
      if (i.at > -0.9 && i.at < 0.6) for (const { R } of monsterEvents(m, 'bores', i.at > 0 ? 100 : 34)) { const q = on(m, p.bit, 0, -BIT * (0.3 + 0.7 * R()), 0); const a = R() * TAU; g.fx.emit(q.x, q.y, q.z, 5 * cos(a), 5 * sin(a), 2 * (R() - 0.5), R() < 0.5 ? GOLD_LOOK.hi : L.hue, 0.1 + 0.08 * R(), 0.45, 7); }
      if (i.at > 0 && i.at < 0.66) for (const [k, o] of [['l', p.footL], ['r', p.footR]]) for (const { R } of monsterEvents(m, `heels${k}`, 44)) { const q = on(m, o, 0, -3, -4); g.fx.emit(q.x, m.y + 0.1, q.z, -sin(m.yaw) * 4 + (R() - 0.5) * 2, 1.5 + 3 * R(), -cos(m.yaw) * 4 + (R() - 0.5) * 2, R() < 0.5 ? L.hi : L.hue, 0.12, 0.5, 9); }
      if (i.at > 0 && i.at < 0.6) for (const { R } of monsterEvents(m, 'works', 24)) steam(g, on(m, p.body, (R() - 0.5) * 12, 30, -8), -sin(m.yaw) * 2, 2, -cos(m.yaw) * 2, 0.7, 1.1, SMOKE);
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 1, s.l, s.w, { secs: 0.5, k: 0.5 });
      for (let k = 0; k < 7; k++) later(g, k * 0.075, () => { const d = 2 + k * 2; const [px, pz] = [x + sin(yaw) * d, z + cos(yaw) * d]; g.vfx.debris(px, y + 0.2, pz, { color: [L.dust, 0x5a5048], count: 7, speed: 5, size: 0.22, life: 1, up: 4 }); scatter(g, px, y + 1.4, pz, [GOLD_LOOK.hi, L.hue], 8, 5, 0.12, 0.6, 7, 3); shake(0.2); });
      tone(g, 210, 0.8, 'sawtooth', 0.2, 260);
      tone(g, 318, 0.8, 'sawtooth', 0.1, 380);
      later(g, 0.5, () => sfx(90, 0.3, 'square', 0.14, -40));
      thud(g, 56, 160, 0.24);
    },
  },
  // Over your head, if your head is next to it.
  steamvent: {
    live(m, i) {
      const { parts: p } = m.model;
      const g = m.game;
      if (i.at < -0.9) return;
      const hot = i.at < 0 ? 20 + 50 * clamp01(i.at + 1) : i.at < 0.55 ? 90 : 0;
      for (const { R } of monsterEvents(m, 'valves', hot)) { const a = R() * TAU; const v = i.at < 0 ? 1 : 3.4; steam(g, on(m, p.body, 11 * sin(a), 4 + 12 * R(), 10 * cos(a)), v * sin(a + m.yaw), v * (0.3 + R()), v * cos(a + m.yaw), i.at < 0 ? 0.3 : 0.8, i.at < 0 ? 0.6 : 1.1); }
    },
    strike(m, { g, s, x, y, z, sfx, shake }) {
      const { r0, r } = s;
      const h = y + 3.1;
      // Out of every joint at the height of its chest; and it comes down where you would have run to.
      for (let k = 0; k < 28; k++) { const a = (k / 28) * TAU; const v = (r - 1.5) / 0.85; g.vfx.puff(x + sin(a) * 1.4, h, z + cos(a) * 1.4, sin(a) * v, -1.6 - 0.5 * (k % 3), cos(a) * v, STEAM, 1.5, 0.95, { grow: 2.6, alpha: 0.62 }); }
      for (let k = 0; k < 3; k++) later(g, 0.05 + k * 0.1, () => g.vfx.ring(x, h - k * 0.9, z, { axis: 'y', color: k % 2 ? L.hi : 0xffffff, r0: 1.4 + 2 * k, r1: r - 0.4, life: 0.4, thick: 0.24 }));
      later(g, 0.14, () => { for (let k = 0; k < 20; k++) { const a = (k / 20) * TAU; const d = r0 + 1 + (k % 4) * ((r - r0 - 1.6) / 4); g.vfx.puff(x + sin(a) * d, y + 0.4, z + cos(a) * d, sin(a) * 1.4, 0.9, cos(a) * 1.4, STEAM, 1.7, 1.3, { grow: 2, alpha: 0.56 }); } });
      g.vfx.ring(x, y + 0.1, z, { axis: 'y', color: L.hi, r0, r1: r - 0.2, life: 0.5, thick: 0.3 });
      g.vfx.flash(x, h, z, L.hue, 6, 0.3, 14);
      // And the whistle goes.
      tone(g, 1900, 0.9, 'triangle', 0.1, 400);
      tone(g, 1420, 0.9, 'triangle', 0.07, 300);
      later(g, 0.03, () => sfx(240, 0.7, 'sawtooth', 0.12, -160));
      thud(g, 90, 500, 0.3);
      shake(0.7);
    },
  },
  // One, two, three, and.
  mortarsong: {
    stage(put, s, { m }) {
      const w = from(m);
      const marks = KIT.spots('mortarsong', w.x, w.z, w.yaw);
      marks.forEach((o, i) => {
        const n = i % 4;
        const at = SONG[n] + (i > 3 ? 0.05 : 0);
        const u = (s - at) / (0.01 * i - at);
        if (u <= 0 || u >= 1) return;
        const q = on(m, m.model.parts.mortars[n], 0, 11, 0);
        const y = m.game.world.heightAt(o.x, o.z) + 0.5;
        put(`shell${i}`, shells[n], q.x + (o.x - q.x) * u, q.y + (y - q.y) * u + 30 * u * (1 - u), q.z + (o.z - q.z) * u, { rx: u * 9, rz: u * 5, s: 2.4 });
      });
    },
    live(m, i) {
      const n = i.at < 0 ? SONG.filter((at) => i.at > at).length : 0;
      if (n > (m.played ?? 0)) {
        const [g, k] = [m.game, n - 1];
        const q = on(m, m.model.parts.mortars[k], 0, 12, 0);
        g.vfx.flash(q.x, q.y, q.z, SHELL[k].hue, 5, 0.16, 10);
        g.vfx.ring(q.x, q.y, q.z, { axis: 'cam', color: SHELL[k].hue, r0: 0.2, r1: 1.6, life: 0.24, thick: 0.2 });
        for (let j = 0; j < 4; j++) steam(g, q, sin(j * 1.6), 2, cos(j * 1.6), 0.6, 1, SMOKE);
        // It is nearly the one that everybody knows.
        tone(g, [392, 440, 494, 587][k], 0.24, 'triangle', 0.14, -20);
        thud(g, 90, 300, 0.14);
      }
      m.played = n;
    },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((q, i) => later(g, 0.012 * i, () => {
        const C = SHELL[i % 4];
        boom(g, C, q.x, q.y, q.z, q.r, { k: 0.8, light: i < 3 ? 5 : 0 });
        g.vfx.sparks(q.x, q.y + 1, q.z, [C.hi, C.hue], 22, 9, 0.13, 1, 7, 6, 0.8);
        sfx(66 + 16 * i, 0.5, 'square', 0.14, -30);
      }));
      tone(g, 784, 0.6, 'triangle', 0.1, -30);
      thud(g, 40, 160, 0.3);
      shake(0.9);
    },
  },
  // Everything.
  grandfinale: {
    stage(put, s, { m }) {
      if (s < 0 || s > 0.62) return;
      const w = from(m);
      const { l } = KIT.skills.grandfinale;
      KIT.lines('grandfinale', w.yaw).forEach((a, i) => {
        const u = (s - 0.012 * i) / 0.34;
        if (u > 0 && u < 1) {
          const d = 2.4 + (l - 2.8) * u;
          const [x, y, z] = [w.x + sin(a) * d, m.y + 1.5 - 0.5 * u, w.z + cos(a) * d];
          put(`out${i}`, rocket, x, y, z, { rx: PI / 2, ry: a, rz: s * 18, s: 2.6 });
          put(`tail${i}`, flame, x - sin(a) * 0.5, y, z - cos(a) * 0.5, { rx: PI / 2, ry: a, s: 2.2, sy: 2.6 });
        }
        const v = (s - 0.04 * i) / 0.42;
        if (v > 0 && v < 1 && i < 8) put(`up${i}`, rocket, w.x + (1 + 3 * v) * sin(i * 2.4), m.y + 4.4 + 12 * v, w.z + (1 + 3 * v) * cos(i * 2.4), { rx: 0.2 * cos(i * 2.4), rz: -0.2 * sin(i * 2.4), ry: s * 12, s: 2.2 });
      });
    },
    live(m, i) {
      const { parts: p } = m.model;
      const g = m.game;
      if (i.at > -0.7 && i.at < 0.7) for (const { R } of monsterEvents(m, 'all', i.at > 0 ? 110 : 40)) { const C = COLOURS[(R() * 4) | 0]; const q = on(m, R() < 0.5 ? p.stacks : p.body, (R() - 0.5) * 14, R() < 0.5 ? 30 : 18, -6 + 8 * R()); g.fx.emit(q.x, q.y, q.z, (R() - 0.5) * 7, 4 + 5 * R(), (R() - 0.5) * 7, R() < 0.4 ? C.hi : C.hue, 0.14, 0.9, 6); }
      if (i.at > -0.6 && i.at < 0.7) for (const { R } of monsterEvents(m, 'boils', 24)) steam(g, on(m, p.body, (R() - 0.5) * 20, 14 * R(), 10 * (R() - 0.5)), (R() - 0.5) * 3, 2 + R(), (R() - 0.5) * 3, 0.6, 1);
    },
    strike(m, { g, s, x, y, z, yaw, lines, sfx, shake }) {
      boom(g, L, x, y, z, 3.6, { k: 1, light: 8 });
      lines.forEach((a, i) => {
        const C = COLOURS[i % 4];
        lane(g, C, x, y, z, a, 1.6, s.l, s.w, { secs: 0.34, k: 0.3, tear: i % 2 === 0, streak: true });
        later(g, 0.34 + 0.012 * i, () => { const d = s.l - 1; boom(g, C, x + sin(a) * d, y, z + cos(a) * d, 1.7, { k: 0.6, crack: false, light: i % 3 ? 0 : 4 }); });
      });
      for (let k = 0; k < 6; k++) later(g, 0.08 + k * 0.1, () => {
        const C = COLOURS[k % 4];
        edge(g, C, x, y + 2.6, z, yaw - k * 1.05, 5, { sweep: 1.4, thick: 0.8, life: 0.24 });
        const [px, pz, h] = [x + 5 * sin(k * 2.4), z + 5 * cos(k * 2.4), y + 11 + (k % 3)];
        g.vfx.sparks(px, h, pz, [C.hi, C.hue], 26, 9, 0.18, 1.2, 4, 0, 1);
        g.vfx.ring(px, h, pz, { axis: 'cam', color: C.hue, r0: 0.4, r1: 3.6, life: 0.5, thick: 0.14 });
        sfx(70 + 30 * (k % 3), 0.3, 'square', 0.14, -40);
        shake(0.3);
      });
      beam(g, GOLD_LOOK, { x, y: y + 2, z }, { x, y: y + 13, z }, 1.6, 0.5);
      tone(g, 523, 1.2, 'triangle', 0.1, 260);
      tone(g, 659, 1.2, 'triangle', 0.08, 330);
      thud(g, 34, 100, 0.4);
      shake(1);
    },
  },
};

/** What it gives off as it goes: a little out of each chimney in turn, and more when there is more to give. */
function smokes(m, hot) {
  const { parts: p } = m.model;
  p.caps.forEach((o, i) => { for (const { R } of monsterEvents(m, `stack${i}`, 2.2 + 9 * hot)) { const q = on(m, o, 0, 1.6, 3); steam(m.game, q, (R() - 0.5) * 0.5, 1.5 + R() + hot, (R() - 0.5) * 0.5, 0.36 + 0.3 * hot, 1.6, R() < 0.4 * hot ? L.deep : SMOKE, 0.4); } });
  for (const { R } of monsterEvents(m, 'joints', 1.6 + 5 * hot)) { const [o, x, y, z] = [[p.armL, -4, 1, 0], [p.armR, 4, 1, 0], [p.kneeL, -3, 0, 3], [p.kneeR, 3, 0, 3], [p.hip, 0, 2, -8]][(R() * 5) | 0]; const q = on(m, o, x, y, z); steam(m.game, q, (q.x - m.x) * 0.8, 0.5, (q.z - m.z) * 0.8, 0.26, 0.6); }
}
/** And what his hands are about, when he has nothing else to do. */
function alone(m) {
  const [h, C] = [m.fighting, m.carriage];
  if (!h || !(h.habit > 0.5) || !C) return;
  const [u, g, p] = [C.into, m.game, m.model.parts];
  const n = BANG_KIND.habits.indexOf(h.one);
  const hits = [TAPS, THUMPS][n]?.filter((a) => u > a).length || 0;
  if (hits > (m.knocks ?? 0) && u < 0.7) { tone(g, n ? 300 : 1300, 0.12, 'triangle', 0.05, -80); if (n) { const q = on(m, p.body, 7, 19, 2); g.vfx.sparks(q.x, q.y, q.z, [GOLD_LOOK.hi, L.hue], 6, 2, 0.06, 0.4, 7, 1.5, 0.4); } }
  m.knocks = u < 0.7 ? hits : 0;
  if (n === 1 && u > SEIZED[0] && u < SEIZED[1]) for (const { R } of monsterEvents(m, 'seized', 14)) steam(g, on(m, p.elbowR, 0, 1, -3), (R() - 0.5) * 2, 1, (R() - 0.5) * 2, 0.3, 0.6);
  if (n === 2 && u > LETS[0] && u < LETS[1]) for (const { R } of monsterEvents(m, 'lets', 16)) steam(g, on(m, p.head, (R() - 0.5) * 3, 9, 0), (R() - 0.5) * 0.4, 1.4 + R(), (R() - 0.5) * 0.4, 0.3, 1.1);
}
function lastOf(m, u) {
  const [g, p] = [m.game, m.model.parts];
  const B = (m.parting ||= { down: false, up: false });
  if (u < 1.2) for (const { R } of monsterEvents(m, 'gives', 40 * (1 - u / 1.3))) { const a = R() * TAU; steam(g, on(m, p.body, 11 * sin(a), 16 * R(), 10 * cos(a)), 2 * sin(a), 1 + R(), 2 * cos(a), 0.5, 1); }
  if (!B.down && u > DONE.sits[1]) { B.down = true; for (const s of [-1, 1]) g.vfx.plume(m.x + s, m.y + 0.1, m.z, { color: [L.dust], count: 8, spread: 1, out: 2.4, up: 0.8, size: 0.9, life: 1.3, grow: 2.2, alpha: 0.4 }); thud(g, 44, 120, 0.34); tone(g, 480, 0.8, 'triangle', 0.1, -120); g.shake?.(0.6); }
  // It was going to be for the end of the show.
  if (!B.up && u > DONE.white) {
    B.up = true;
    const q = on(m, p.caps[1], 0, 1, 2);
    const [x, y, z] = [q.x + 0.6, q.y + 8, q.z];
    g.vfx.streak(q, { x, y, z }, { color: 0xffffff, width: 0.2, life: 0.6 });
    tone(g, 600, 0.5, 'triangle', 0.1, 1200);
    later(g, 0.45, () => { g.vfx.sparks(x, y, z, [0xffffff, 0xfffbe8], 60, 10, 0.16, 1.9, 2.4, 1, 1); for (const r of [2.4, 4.6]) g.vfx.ring(x, y, z, { axis: 'cam', color: 0xfffbe8, r0: 0.3, r1: r, life: 0.7, thick: 0.1 }); g.vfx.flash(x, y, z, 0xffffff, 7, 0.5, 22); tone(g, 80, 0.5, 'square', 0.14, -30); });
  }
}

export default makeGrand('bangbottle', {
  look: L,
  height: 2.9,
  rageText: 'PAST THE RED',
  build: buildBangbottle,
  body: fighterBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])), dies: (m, dt, u) => { sits(m, dt, u); lastOf(m, u); }, gone: DONE.gone }),
  tones: { kettlefist: [120, 0.9, 'square'], drillrush: [170, 1, 'sawtooth'], steamvent: [900, 1.1, 'triangle'], mortarsong: [330, 0.6, 'triangle'], grandfinale: [260, 1.2, 'sawtooth'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    smokes(m, (i.wind || i.hit ? 0.6 : 0) + (i.enraged ? 0.4 : 0));
    if (i.enraged) rise(m, L, i.point(0, 0.6), { rate: 14, r: 1.8, up: 2.4 });
    if (!i.wind && !i.hit) alone(m);
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
