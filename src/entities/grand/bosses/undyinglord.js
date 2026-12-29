import * as THREE from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { gearMaterial } from '../../gearMesh.js';
import { meshGear } from '../../humanoid.js';
import { flame, forge, lit, met, prof, tone as shaded } from '../../forgeKit.js';
import { monsterEvents } from '../../monsterDice.js';
import { C, step, velvet, wrapT } from '../castleKit.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { LOOKS, beam, boom, drip, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { DONE, MIST, MOVES, buildSangrave, cupAt, letsGo } from '../sangrave.js';

/**
 * Lord Vorkhail Sangrave, the Undying, at the far end of his own table (src/data/grandBosses.js; src/entities/grand/sangrave.js is how he moves). He was a good lord, and
 * he has kept the manners. He salutes, and bows, and the bow reaches five metres; he draws the cloak across his face
 * and is mist, and is behind you; he strikes the Long Table and it goes six ways; he throws the cloak open and lets them
 * out; and he raises the cup to the hall, and everything in the hall that bleeds comes to it.
 */
const L = LOOKS.bats;
const B = LOOKS.blood;
const TAU = Math.PI * 2;
const { sin, cos, min, max, PI } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
const soft = (u) => u * u * (3 - 2 * u);
const stance = (m) => m.windAt || m;
const V = new THREE.Vector3();

/* ------------------------------ what he brings into the hall ------------------------------ */

const OAK = [0x21161a, 0x3e2a26, 0x5e4034];
const upright = (sculpt, size) => () => {
  const g = meshGear(sculpt(size), gearMaterial());
  g.rotation.x = -PI / 2;
  const o = new THREE.Group();
  o.add(g);
  return o;
};
const oak = (x, z) => shaded(OAK[1], step(0.9 + (Math.floor(z / 7) & 1) * 0.16 + (wrapT(x + z * 3, 23) < 11 ? 0.08 : 0), 0.08));
/** A branch of candles, standing at (x, y) on `z`. */
function candles(f, x, y, z) {
  f.lathe(z, z + 13, prof([z, 4], [z + 1.6, 3.4], [z + 3, 1.2], [z + 13, 1.2]), met(C.silverMid), { cx: x, cy: y });
  f.tube([[x - 7, y, z + 13], [x - 5, y, z + 9.6], [x, y, z + 8.6], [x + 5, y, z + 9.6], [x + 7, y, z + 13]], 1, met(C.silverHi));
  for (const [k, h] of [[-7, 13], [0, 13], [7, 13]]) {
    f.lathe(z + h, z + h + 7, 1.4, C.wax, { cx: x + k, cy: y });
    flame(f, x + k, y, z + h + 7, 4.6, 1.2, [0xf08a24, C.candle, C.candleHi], { seed: k + 9 });
  }
}
/** The Long Table, laid: it stands across him, two and a half metres of it to either side. */
export const table = upright(() => {
  const f = forge({ K: 1, x: 58, y: 15, z: [0, 52] });
  f.fill(-56, -13, 22, 56, 13, 27, (x, y, z) => (z > 25.6 && Math.abs(y) < 6.4 ? (Math.abs(y) > 5.4 ? met(C.silverMid) : velvet(x, 0.2)) : Math.abs(y) > 11.8 || Math.abs(x) > 54.8 ? OAK[2] : z < 23 ? OAK[0] : oak(x, y)));
  // The runner hangs over each end of it, and there is a carved leg under every place where two would sit.
  for (const k of [-1, 1]) f.fill(k > 0 ? 55.6 : -57.6, -6.4, 10, k > 0 ? 57.6 : -55.6, 6.4, 27, (x, y, z) => (z < 10 + Math.abs(y) * 0.8 ? null : z < 11.4 + Math.abs(y) * 0.8 ? met(C.silverMid) : velvet(y, 0.5)));
  for (const x of [-44, 0, 44]) {
    f.lathe(3, 22, prof([3, 4], [8, 3], [13, 5.4], [18, 3.4], [22, 6]), (z, a) => (Math.abs(z - 13) < 0.8 ? OAK[2] : shaded(OAK[1], wrapT(a * 1.9, 1) < 0.3 ? 0.8 : 1.1)), { cx: x });
    f.fill(x - 4, -12, 0, x + 4, 12, 4, (q, y, z) => (z > 4 - Math.abs(y) * 0.14 ? null : z > 3 - Math.abs(y) * 0.14 ? OAK[2] : OAK[0]));
  }
  for (const x of [-27, 27]) candles(f, x, 0, 27);
  for (const x of [-46, -36, -14, 14, 36, 46]) for (const k of [-1, 1]) {
    f.lathe(27, 28.4, 4.4, (z, a, q) => met(q > 0.78 ? C.silverHi : C.silver), { cx: x, cy: k * 9.4 });
    if (x % 4) f.lathe(27, 34, prof([27, 2], [28.4, 0.8], [30.4, 0.8], [32, 2], [34, 2.2]), (z, a, q) => (z > 33 && q < 0.7 ? lit(C.blood) : met(C.silverHi)), { cx: x + 5.6, cy: k * 8 });
  }
  return f.done({ size: 0.062 });
});
/** A sixth of it, broken off: splinters at one end, what was standing on it still standing on it. */
export const broken = upright(() => {
  const f = forge({ K: 1, x: 24, y: 15, z: [0, 52] });
  f.fill(-23, -13, 22, 20, 13, 27, (x, y, z) => {
    const jag = -19 + Math.abs(wrapT(y * 1.3 + z * 0.4, 7) - 3.5) * 3;
    if (x < jag) return null;
    return x < jag + 1.6 ? 0xb08a64 : z > 25.6 && Math.abs(y) < 6.4 ? (Math.abs(y) > 5.4 ? met(C.silverMid) : velvet(x, 0.2)) : Math.abs(y) > 11.8 || x > 18.8 ? OAK[2] : z < 23 ? OAK[0] : oak(x, y);
  });
  f.lathe(3, 22, prof([3, 4], [8, 3], [13, 5.4], [18, 3.4], [22, 6]), (z, a) => (Math.abs(z - 13) < 0.8 ? OAK[2] : shaded(OAK[1], wrapT(a * 1.9, 1) < 0.3 ? 0.8 : 1.1)), { cx: 8 });
  f.fill(4, -12, 0, 12, 12, 4, (q, y, z) => (z > 4 - Math.abs(y) * 0.14 ? null : z > 3 - Math.abs(y) * 0.14 ? OAK[2] : OAK[0]));
  candles(f, 6, 0, 27);
  for (const k of [-1, 1]) f.lathe(27, 28.4, 4.4, (z, a, q) => met(q > 0.78 ? C.silverHi : C.silver), { cx: -8, cy: k * 9.4 });
  return f.done({ size: 0.062 });
});

/* ------------------------------ what each of them does to it ------------------------------ */

const moves = {
  // The salute, blade upright before his face; the foot goes back; and he bows, with the sword still in his hand.
  courtesy: {
    strike(m, { g, x, y, z, yaw, marks: [q], point, sfx, shake }) {
      const at = point(0.3, 0.7);
      edge(g, B, at.x, at.y, at.z, yaw, 9.4, { sweep: 2.7, thick: 2.8, life: 0.32 });
      later(g, 0.05, () => edge(g, L, at.x, at.y - 0.5, at.z, yaw, 8.2, { sweep: 2.4, thick: 1.6, life: 0.3 }));
      boom(g, B, q.x, q.y, q.z, q.r, { k: 1 });
      for (let k = -2; k <= 2; k++) {
        const a = yaw + k * 0.3;
        later(g, 0.03 + (k + 2) * 0.02, () => g.vfx.sparks(x + sin(a) * 8.6, y + 0.5, z + cos(a) * 8.6, [B.hi, B.hue, 0xffffff], 9, 5, 0.12, 0.6, 9, 3));
      }
      thud(g, 46, 260, 0.22);
      later(g, 0.04, () => sfx(1300, 0.24, 'sawtooth', 0.06, -900));
      shake(0.6);
    },
  },
  // The cloak goes across his face, and comes down on nothing. The nothing goes down the hall, and he steps out of it.
  throughmist: {
    live(m, i) {
      const smoke = (key, rate, p, up = 1.4) => { for (const { R } of monsterEvents(m, key, rate)) m.game.vfx.plume(p.x + (R() - 0.5) * 2.4, p.y + R() * 1.4, p.z + (R() - 0.5) * 2.4, { color: [L.deep, L.dust, 0x3a0814], count: 1, spread: 0.7, out: 0.9, up, size: 1.5, life: 1, grow: 2, alpha: 0.6, lift: 0.8 }); };
      if (i.wind) smoke('mist', 10 + max(0, i.at + 0.6) * 40, i.point(0, 0.1));
      else if (i.at < MIST[1] + 0.06) smoke('mistrun', 70, i.point(0, 0.5), 0.4);
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 0.8, s.l, s.w, { secs: 0.4, k: 0.5, tear: false, streak: false });
      g.vfx.plume(x, y + 1.4, z, { color: [L.deep, L.dust, 0x3a0814], count: 14, spread: 1.4, out: 2.6, up: 1.8, size: 1.6, life: 0.9, grow: 2.2, alpha: 0.7 });
      tone(g, 180, 0.5, 'sawtooth', 0.12, 420);
      const [ex, ez] = [x + sin(yaw) * (s.l - 4), z + cos(yaw) * (s.l - 4)];
      later(g, 0.42, () => {
        // He is behind them, and the sword is already through.
        g.vfx.plume(ex, y + 1.6, ez, { color: [L.deep, L.dust, 0x3a0814], count: 12, spread: 1.4, out: 3.2, up: 1.6, size: 1.5, life: 0.9, grow: 2.2, alpha: 0.65 });
      });
      later(g, 0.5, () => {
        const a = { x: ex + sin(yaw) * 1, y: y + 3, z: ez + cos(yaw) * 1 };
        beam(g, B, a, { x: ex + sin(yaw) * 7, y: y + 2.6, z: ez + cos(yaw) * 7 }, 1.1, 0.3);
        boom(g, B, ex + sin(yaw) * 5, y, ez + cos(yaw) * 5, 2.4, { k: 0.8 });
        thud(g, 50, 300, 0.2);
        sfx(1400, 0.2, 'sawtooth', 0.06, -800);
        shake(0.5);
      });
    },
  },
  // The table comes up out of the floor before him, laid for the house. He brings the sword down on the middle of it.
  longtable: {
    stage(put, s, { m, windS }) {
      const at = stance(m), u = s / windS;
      const [fx, fz] = [sin(at.yaw), cos(at.yaw)];
      if (s < 0) {
        const k = soft(clamp((u + 0.92) / 0.34));
        if (k > 0) put('table', table, at.x + fx * 3.7, m.y - (1 - k) * 3.4, at.z + fz * 3.7, { ry: at.yaw });
        return;
      }
      if (s > 1.35) return;
      GRAND_KITS.undyinglord.kit.lines('longtable', at.yaw).forEach((a, k) => {
        // Each sixth goes off down its own line, end over end, and slides, and goes down into the floor again.
        const w = 1 - (1 - clamp(s / (0.44 + (k % 3) * 0.04))) ** 2, d = 2.4 + w * (12.6 - (k % 2) * 1.6);
        const hop = max(0, sin(clamp(s / 0.4) * PI)) * (1.5 + (k % 3) * 0.5), sink = soft(clamp((s - 0.85) / 0.45)) * 3.2;
        const [rx, rz] = [(k % 2 ? 1 : -1) * (hop * 0.5 + 0.1), (1 - w) * 0.8 * (k % 2 ? 1 : -1) + 0.12];
        // (It goes over on the edge of what leg it has left, and not through the floor.)
        const edges = 0.75 * (Math.abs(sin(rx)) + Math.abs(sin(rz)));
        put(`bit${k}`, broken, at.x + sin(a) * d, m.y + hop - sink + edges, at.z + cos(a) * d, { ry: a + PI / 2 + PI + w * (k % 2 ? 0.7 : -0.8), rz, rx });
      });
    },
    live(m, i) {
      if (i.at < -0.1) gather(m, B, i.point(0.1, 2.9), { rate: 24, r: 2.4 });
      if (i.at < -0.6) rise(m, L, i.point(1.4, 0.05), { rate: 40, r: 2.4, up: 1.4, size: 0.14, key: 'laid' });
    },
    strike(m, { g, s, x, y, z, yaw, lines, sfx, shake }) {
      const [bx, bz] = [x + sin(yaw) * 3.6, z + cos(yaw) * 3.6];
      boom(g, B, bx, y, bz, 3, { k: 1.4, light: 6 });
      g.vfx.streak({ x: bx, y: y + 7, z: bz }, { x: bx, y: y + 0.2, z: bz }, { color: B.hi, width: 2.4, life: 0.2 });
      g.vfx.debris(bx, y + 1.4, bz, { color: [OAK[1], OAK[2], 0xb08a64, C.silverHi], count: 34, speed: 9, up: 7, size: [0.08, 0.34], spread: 3, life: 2.6 });
      for (const a of lines) lane(g, B, x, y, z, a, 2, s.l, s.w, { secs: 0.3, k: 0.4 });
      thud(g, 34, 110, 0.28);
      later(g, 0.05, () => sfx(620, 0.4, 'square', 0.07, -420));
      for (let k = 0; k < 6; k++) later(g, 0.1 + k * 0.05, () => tone(g, 1500 + ((k * 5) % 7) * 170, 0.2, 'triangle', 0.05, -300));
      shake(0.8);
    },
  },
  // He shuts himself up in the cloak until it moves by itself. Then he opens it.
  letthemout: {
    live(m, i) {
      if (i.wind) gather(m, L, i.point(0.1, 0.9), { rate: 34, r: 4, size: 0.14 });
    },
    strike(m, { g, s, x, y, z, lines, point, sfx, shake }) {
      const at = point(0.4, 1.1);
      g.vfx.plume(at.x, at.y, at.z, { color: [L.deep, L.dust, 0x3a0814], count: 12, spread: 1.4, out: 3.4, up: 1, size: 1.4, life: 0.8, grow: 2.2, alpha: 0.6 });
      g.vfx.flash(at.x, at.y, at.z, B.hue, 6, 0.4, 18);
      lines.forEach((a, k) => {
        lane(g, L, x, y, z, a, 1.4, s.l, s.w, { secs: 0.6, k: 0.42, tear: false, streak: false });
        for (let q = 1; q < 5; q++) later(g, q * 0.12, () => { const d = (s.l * q) / 5; g.vfx.slashArc(x + sin(a) * d, y + 0.9, z + cos(a) * d, a, { radius: 1.7, thick: 0.7, sweep: 1.6, color: (q + k) % 2 ? 0xe01830 : L.hi, life: 0.2 }); });
      });
      thud(g, 64, 460, 0.18);
      for (let k = 0; k < 7; k++) later(g, k * 0.09, () => sfx(1800 + ((k * 3) % 5) * 240, 0.12, 'triangle', 0.05, -700));
      shake(0.45);
    },
  },
  // To the house. The cup goes up; and as he puts it to his mouth the floor all round runs in to him.
  drink: {
    live(m, i) {
      if (!i.wind) return;
      const cup = cupAt(m, V);
      m.game.vfx?.glowNow?.(cup.x, cup.y + 0.3, cup.z, B.hue, 1.6 + i.wk * 1.6, 0.5 + i.wk * 0.4);
      // The floor begins to run while it is still in the air.
      for (const { R } of monsterEvents(m, 'called', 40)) {
        const a = R() * TAU, d = 5 + R() * 9, at = i.point(0, 0);
        m.game.fx.emit(at.x + sin(a) * d, at.y + 0.15, at.z + cos(a) * d, -sin(a) * d * 0.5, 0.5, -cos(a) * d * 0.5, [B.hi, B.hue, B.deep][(R() * 3) | 0], 0.13, 0.7, 0);
      }
    },
    strike(m, { g, s, x, y, z, head, sfx, shake }) {
      const cup = head();
      // Rings that go inward.
      for (let k = 0; k < 3; k++) g.vfx.ring(x, y + 0.14 + k * 0.06, z, { color: k === 1 ? B.hi : B.hue, r0: s.r, r1: s.r0 * 0.8, life: 0.5, thick: 0.3 - k * 0.06, delay: k * 0.12 });
      hoop(g, B, x, y, z, s.r0, s.r, { secs: 0.1, n: 12, k: 0.45, heave: false });
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * TAU + 0.2, r = k % 2 ? s.r - 1 : (s.r + s.r0) / 2;
        later(g, (k % 4) * 0.06, () => {
          const [px, pz] = [x + sin(a) * r, z + cos(a) * r], [qx, qz] = [x + sin(a) * s.r0 * 0.7, z + cos(a) * s.r0 * 0.7];
          g.vfx.streak({ x: px, y: y + 0.3, z: pz }, { x: qx, y: y + 0.9, z: qz }, { color: k % 3 ? B.hue : B.hi, width: 0.55, life: 0.36 });
          later(g, 0.1, () => g.vfx.streak({ x: qx, y: y + 0.9, z: qz }, cup, { color: B.hi, width: 0.24, life: 0.34 }));
        });
      }
      g.vfx.flash(cup.x, cup.y, cup.z, B.hue, 7, 0.6, 20);
      thud(g, 40, 90, 0.24);
      sfx(520, 0.8, 'sawtooth', 0.1, -440);
      later(g, 0.3, () => { tone(g, 70, 0.5, 'sine', 0.2, -20); shake(0.4); });
      shake(0.5);
    },
  },
};

const body = fighterBody({
  moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])),
  dies(m, dt, u) {
    letsGo(m, dt, u);
    const g = m.game;
    if (u > DONE.plants[1] && !m.stood) {
      m.stood = true;
      g.vfx.crack(m.x + sin(m.yaw) * 1.4, m.z + cos(m.yaw) * 1.4, 1.6, { hot: B.hue, life: 4 });
      g.vfx.sparks(m.x + sin(m.yaw) * 1.4, m.y + 0.2, m.z + cos(m.yaw) * 1.4, [B.hi, 0xffffff], 9, 3, 0.1, 0.5, 8, 3);
      thud(g, 70, 900, 0.18);
    }
    // They go up into the roof; what is left is a cloak and a sword.
    if (u > DONE.up && !m.felled) {
      m.felled = true;
      g.vfx.plume(m.x, m.y + 1.4, m.z, { color: [L.deep, L.dust, 0x3a0814], count: 18, spread: 1.8, out: 2.4, up: 4.4, size: 1.6, life: 1.6, grow: 2.2, alpha: 0.6, lift: 1.8 });
      scatter(g, m.x, m.y + 2, m.z, [B.hi, B.hue, C.silverHi], 44, 6, 0.16, 1.8, 3, 6);
      for (let k = 0; k < 8; k++) later(g, k * 0.11, () => tone(g, 1500 + ((k * 3) % 7) * 160, 0.14, 'triangle', 0.05, 500));
      later(g, 0.6, () => tone(g, 82, 2.2, 'triangle', 0.18, -20));
    }
  },
  gone: DONE.gone,
});

export default makeGrand('undyinglord', {
  look: L,
  flare: [0.5, 0.04, 0.08],
  height: 2.9,
  rageText: 'THE HOUSE IS STILL HUNGRY',
  build: buildSangrave,
  head: { fwd: 0.4, up: 2 },
  body,
  tones: { courtesy: [220, 0.5, 'triangle'], throughmist: [120, 0.9, 'sawtooth'], longtable: [65, 1.0, 'sawtooth'], letthemout: [300, 1.0, 'sawtooth'], drink: [98, 1.2, 'triangle'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // The dark comes along the floor with him.
    if ((i.at !== null || i.enraged) && m.model.parts.hip.visible) for (const { R } of monsterEvents(m, 'hem', i.enraged ? 9 : 6)) {
      const p = i.point(-0.3, 0.02);
      m.game.vfx?.plume?.(p.x + (R() - 0.5) * 3.6, p.y + 0.15, p.z + (R() - 0.5) * 3.6, { color: [L.deep, L.dust], count: 1, spread: 0.6, out: 0.5, up: 0.4, size: 1.1, life: 1.5, grow: 1.9, alpha: 0.4 });
    }
    if (i.enraged) { rise(m, B, i.point(0, 1.2), { rate: 18, r: 1.6, up: 2 }); drip(m, B, i.point(0.2, 1.55), { rate: 6, r: 0.4 }); }
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
