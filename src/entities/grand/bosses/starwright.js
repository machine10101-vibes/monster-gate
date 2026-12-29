import { Group, MeshBasicMaterial, Vector3 } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { clamp } from '../../../engine/voxel.js';
import { clock } from '../../elfRig.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { LOOKS, boom, chime, gather, hoop, lane, later, rise, scatter, thud } from '../looks.js';
import { buildOrsolen, DONE, goesDown, jawAt, MOVES, sunAt } from '../orsolen.js';
import { GREAT, LINK, ORSOLEN_U as U, orsolenThing, POST, readyThing, SPHERE } from '../orsolenForm.js';

/**
 * Orsolen, the Mad Starwright, Keeper of the ninth hall of the Starfall Orrery (src/data/grandBosses.js): a very old elf
 * who built the place and has not stopped. He has the Armillary in one hand and the Master Spanner in the other, and whatever he was in
 * the middle of going round him on nothing at all. He fights with his work: he sends
 * the small wheels round the room, he knocks a great one off its arbor and it rolls, he pulls on the wrong chain and a
 * sphere comes down with only half its plates on, he puts the spanner across the terminals, and he drops everything.
 *
 * How he stands and moves and goes down is src/entities/grand/orsolen.js; here is what he does to the hall.
 */
const TYPE = 'starwright';
const B = LOOKS.brass, STAR = LOOKS.star, BOLT = LOOKS.bolt, SUN = LOOKS.sun;
const KIT = GRAND_KITS[TYPE].kit, SK = KIT.skills;
const TAU = Math.PI * 2;
/** Where the attack is struck from: it follows him for the first of the windup and is then where it was. */
function from(m) { const at = m.windAt || m; return [at.x, at.z, at.yaw]; }
/** A place `ahead` of (x, z) and `out` to his weapon side. */
const beside = (x, z, yaw, ahead, out) => ({ x: x + Math.sin(yaw) * ahead + Math.cos(yaw) * out, z: z + Math.cos(yaw) * ahead - Math.sin(yaw) * out });

/* ------------------------------ what he is working on ------------------------------ */

const geos = new Proxy({}, { get: (_, id) => orsolenThing(id) });
let hung = null;
/** A joint to hang a piece of it on: the same brass and steel as he has on, but its own light. */
const piece = (id) => () => { const g = new Group(); (hung ||= hangForm({ geos }, U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, [0, 0, 0], id); return g; };
const [greatWheel, redWheel, steelWheel, sphere, chain, terminal, ...halves] = ['great', 'rose', 'steel', 'sphere', 'chain', 'post', 'half0', 'half1', 'half2', 'half3'].map(piece);
/** How large one is drawn that is to be so many metres across the half of it. */
const across = (r) => r / (GREAT * U);
const NIGHT = 0x2c50a8;

const GEARS = 11;
/** The wheels of gearorbit, `s` seconds from the blow: [how far out, how far round, how high]. */
function orbit(n, s, windS) {
  const inner = n < 4, a0 = inner ? (n / 4) * TAU + 0.4 : ((n - 4) / 7) * TAU, { r0, r } = SK.gearorbit;
  const out = clamp(1 + s / (windS * 0.55), 0, 1) ** 1.6, goal = inner ? r0 + 1.7 : r - 1.9;
  const turn = s < 0 ? -2.4 * (s / windS) ** 2 : 5.2 * (1 - (1 - clamp(s / 0.8, 0, 1)) ** 2);
  return [2 + (goal - 2) * out, a0 + (inner ? -1 : 1) * turn, s < -0.12 ? 1 : clamp(-s / 0.12, 0, 1)];
}
const _v = new Vector3();

/** What each of his attacks does to it: `stage` for as long as it runs, `live` what comes off him, and `strike` as it lands. */
const moves = {
  // The staff goes up and round, and the small wheels go out after it, and come down on their edges.
  gearorbit: {
    stage(put, s, { m, windS }) {
      const [x, z, yaw] = from(m), k = clamp(1 + s / windS, 0, 1) * 4 - 0.6, gone = clamp((s - 0.7) / 0.35, 0, 1);
      if (k <= 0 || gone >= 1) return;
      for (let n = 0; n < GEARS; n++) {
        const [d, a, up] = orbit(n, s, windS), R = n < 4 ? 1.05 : 1.55, size = clamp(k, 0, 1) * (1 - gone), dir = n < 4 ? -1 : 1;
        // On its edge and rolling round the ring; before that, spinning on its way out.
        put(`g${n}`, [greatWheel, redWheel, steelWheel][n % 3], x + Math.sin(yaw + a) * d, m.y + R * size + up * (1.5 + (n % 3) * 0.5), z + Math.cos(yaw + a) * d, { ry: yaw + a, rx: -((a * d) / R) * dir - s * 3 * up, rz: up * 0.5, s: across(R) * size + 1e-3 });
      }
    },
    live(m, i) {
      if (i.at < 0) gather(m, STAR, sunAt(m, _v), { rate: 22, r: 2.6 });
      rise(m, STAR, { x: m.x, y: m.y + 0.1, z: m.z }, { rate: 12, r: SK.gearorbit.r0 * 0.9, up: 1.2, key: 'safe' });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      hoop(g, B, x, y, z, s.r0, s.r, { n: 12, k: 0.6 });
      for (let n = 0; n < GEARS; n++) for (let j = 0; j < 4; j++) later(g, j * 0.11, () => {
        const [d, a] = orbit(n, j * 0.11, s.wind);
        g.vfx.sparks(x + Math.sin(yaw + a) * d, y + 0.15, z + Math.cos(yaw + a) * d, [B.hi, B.hue], 9, 4, 0.08, 0.45, 9, 3, 0.4);
      });
      for (const [r, L] of [[s.r0 + 1.7, STAR], [s.r - 1.9, B]]) g.vfx.ring(x, y + 0.14, z, { color: L.hue, r0: r - 0.2, r1: r + 0.2, life: 0.7, thick: 0.2 });
      thud(g, 58, 420, 0.22);
      for (let j = 0; j < 6; j++) later(g, j * 0.07, () => sfx(520 + (j % 2) * 160, 0.08, 'square', 0.05, -90));
      shake(0.5);
    },
  },

  // One turn of the spanner under the great wheel, and it is off, and it is not stopping.
  loosegear: {
    stage(put, s, { m, windS }) {
      const [x, z, yaw] = from(m), R = 1.95, { l } = SK.loosegear;
      const come = clamp((s + windS) / (windS * 0.45), 0, 1), far = 3.5 + (s < 0 ? 0 : (l - 4.1) * (1 - (1 - clamp(s / 0.42, 0, 1)) ** 1.7)), gone = clamp((s - 0.62) / 0.3, 0, 1);
      if (come <= 0 || gone >= 1) return;
      for (const [key, make, r, out, late] of [['great', greatWheel, R, 0, 0], ['red', redWheel, 0.85, 1.35, 1.7], ['steel', steelWheel, 0.7, -1.35, 2.6]]) {
        const d = Math.max(1.8, far - late * (s < 0 ? 0.3 : 1)), q = beside(x, z, yaw, d, out);
        // Down from above on nothing, a turn at a time; at the end it goes round once more and lies down.
        const hop = s > 0 && s < 0.42 ? Math.abs(Math.sin(s * 22 + late)) * 0.3 : 0;
        // (It lies across the way it rolls; what he leans on it with, it gives to, a little.)
        const strain = s < 0 ? 0.16 * clamp((s + 0.16) / 0.16, 0, 1) - 0.1 * clamp(1 + (s + 0.16) / 0.4, 0, 1) * clamp(-s / 0.16, 0, 1) : 0;
        const lies = gone * gone * (Math.PI / 2);
        put(key, make, q.x, m.y + r * (Math.cos(lies) + 0.16 * Math.sin(lies)) + (1 - come) ** 2 * 7 + hop, q.z, { ry: yaw + gone * 1.2, rx: (d - 3.5) / r + strain + (1 - come) * 5, rz: lies * (out < 0 ? -1 : 1), s: across(r) * clamp(come * 3, 0, 1) + 1e-3 });
      }
    },
    live(m, i) {
      if (i.at < -0.4) for (const { R } of monsterEvents(m, 'nut', 16)) { const p = jawAt(m, _v); i.g.fx.emit(p.x, p.y, p.z, (R() - 0.5) * 4, 2 + R() * 2, (R() - 0.5) * 4, R() > 0.5 ? B.hi : B.hue, 0.08, 0.4, 9); }
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      const c = beside(x, z, yaw, 2.4, 0);
      g.vfx.flash(c.x, y + 1.2, c.z, B.hue, 5, 0.2, 12);
      g.vfx.sparks(c.x, y + 1.2, c.z, [0xffffff, B.hi, B.hue], 26, 7, 0.1, 0.6, 8, 4, 0.6);
      lane(g, B, x, y, z, yaw, 1.6, s.l, s.w, { secs: 0.4, k: 0.6, streak: false });
      // The teeth leave a row of holes on either side of the rut.
      for (let n = 1; n < 9; n++) later(g, n * 0.045, () => {
        for (const k of [-1, 1]) { const q = beside(x, z, yaw, 1.6 + (s.l - 2) * (n / 9), k * s.w * 0.3); g.vfx.debris(q.x, y + 0.2, q.z, { color: B.chips, count: 3, speed: 3, up: 5, size: [0.08, 0.2], spread: 0.3, life: 1.6 }); }
        if (n % 2) { sfx(84 - n * 3, 0.14, 'square', 0.12, -20); shake(0.16); }
      });
      thud(g, 62, 760, 0.24);
      shake(0.5);
    },
  },

  // He hooks the chain with the spanner and leans on it. It is not that chain. He gets the staff over his head.
  fallingsphere: {
    stage(put, s, { m, windS }) {
      const [x, z, yaw] = from(m), q = KIT.blastAt('fallingsphere', x, z, yaw), R = SK.fallingsphere.r * 0.62, w = windS / SK.fallingsphere.wind;
      // The chain comes down to the jaw of it, and goes where that goes for as long as he is on it, and away up again when it is let go.
      const t = s / w, long = 4.2, k = long / (LINK * U), hold = clamp((t + 1.3) / 0.36, 0, 1), off = clamp((t + 0.58) / 0.3, 0, 1);
      if (t < -0.28) {
        const j = jawAt(m, _v);
        for (const n of [0, 1]) put(`chain${n}`, chain, j.x, j.y - 0.1 + (1 - hold) * 6 + off * off * 9 + n * long * 1.02, j.z, { ry: 0.3 + off, s: k });
      }
      const f = -t / 0.62, gone = clamp((s - 0.75) / 0.45, 0, 1);
      if (f > 1.6 || gone >= 1) return;
      const high = f > 1 ? 17 - Math.sin(f * 20) * 0.1 : 17 * (1 - (1 - Math.max(0, f)) ** 2), roll = s > 0 ? 0.35 * (1 - Math.exp(-s * 4)) + Math.sin(s * 9) * 0.1 * Math.exp(-s * 3) : f * 0.8;
      const flat = 1 - gone * 0.96, y = m.y + R * 1.01 * flat + (s < 0 ? high : Math.abs(Math.sin(clamp(s / 0.24, 0, 1) * Math.PI)) * 0.5);
      put('sphere', sphere, q.x, y, q.z, { ry: yaw + 0.4, rx: roll * flat, rz: roll * 0.6 * flat, s: R / (SPHERE * U), sy: (R / (SPHERE * U)) * flat });
      // What it hung by is still on it.
      if (s < 0.1) put('tail', chain, q.x, y + R, q.z, { ry: yaw, s: k * 0.9 });
      // Three of its wheels did not come down with it, and then do.
      if (s > 0) for (let n = 0; n < 3; n++) { const a = yaw + n * 2.1 + 0.6, u = clamp(s / 0.5, 0, 1), d = R + u * 1.6, over = (1 - u) * 7; put(`w${n}`, [redWheel, steelWheel, greatWheel][n], q.x + Math.sin(a) * d, m.y + 0.12 + Math.abs(Math.sin(over)) * 0.55 + Math.sin(u * Math.PI) * 2.2, q.z + Math.cos(a) * d, { ry: a, rz: Math.PI / 2 + over, s: across(0.55) * (1 - gone) + 1e-3 }); }
    },
    live(m, i) {
      const q = KIT.blastAt('fallingsphere', ...from(m));
      if (i.at < 0) rise(m, SUN, { x: q.x, y: m.y + 0.1, z: q.z }, { rate: 26, r: SK.fallingsphere.r * 0.8, up: 1.4 });
    },
    strike(m, { g, marks: [q], sfx, shake }) {
      boom(g, SUN, q.x, q.y, q.z, q.r, { k: 1, light: 7 });
      boom(g, B, q.x, q.y, q.z, q.r * 0.7, { k: 1.2, light: 0, crack: false });
      g.vfx.debris(q.x, q.y + 1.4, q.z, { color: [NIGHT, ...B.chips], count: 26, speed: 7, up: 8, size: [0.14, 0.42], spread: q.r * 0.4, life: 2.8, dust: B.dust });
      scatter(g, q.x, q.y + 1.6, q.z, [STAR.hi, STAR.hue], 20, 6, 0.1, 1, 3, 4);
      thud(g, 34, 150, 0.3);
      chime(g, 392, 0.1, 4);
      later(g, 0.2, () => sfx(240, 0.6, 'triangle', 0.1, -120));
      shake(0.9);
    },
  },

  // The staff is stood down as one terminal and he lays the spanner across to it. He has been told about this.
  sparkgap: {
    stage(put, s, { m, windS }) {
      const [x, z, yaw] = from(m), { l } = SK.sparkgap, gone = clamp((s - 0.6) / 0.35, 0, 1);
      KIT.lines('sparkgap', yaw).forEach((a, k) => [0.42, 0.95].forEach((d, n) => {
        const up = clamp((s + windS * (0.92 - n * 0.16 - k * 0.03)) / 0.2, 0, 1), j = s > 0 && s < 0.4 ? Math.sin(s * 150 + k) * 0.03 : 0;
        const size = (n ? 2 : 1.7) / (POST * U);
        // (They run up out of their own feet, like a spyglass, and in again.)
        if (up > 0 && gone < 1) put(`t${k}${n}`, terminal, x + Math.sin(a) * l * d, m.y, z + Math.cos(a) * l * d, { ry: a, rz: j, s: size, sy: size * (up * (2 - up) * (1 - gone * 0.96) + 1e-3) });
      }));
    },
    live(m, i) {
      if (!(i.at < 0.42)) return;
      const [x, z, yaw] = from(m), { l } = SK.sparkgap, A = KIT.lines('sparkgap', yaw), { x: tx, y: ty, z: tz } = sunAt(m, _v), top = { x: tx, y: ty, z: tz };
      // Small ones first, across whichever gap they like.
      for (const { R } of monsterEvents(m, 'gap', i.at < 0 ? 12 : 26)) {
        const a = A[(R() * A.length) | 0], far = R() > 0.5, end = { x: x + Math.sin(a) * l * 0.42, y: m.y + 1.7, z: z + Math.cos(a) * l * 0.42 };
        i.g.vfx.bolt(far ? { x: x + Math.sin(a) * l * 0.95, y: m.y + 2, z: z + Math.cos(a) * l * 0.95 } : top, end, { color: BOLT.hue, width: i.at < 0 ? 0.07 : 0.16, jag: 0.4, life: 0.14 });
        // And as it takes hold, from the staff to the spanner, and all over him.
        if (i.at > 0) { const j = jawAt(m, _v); i.g.vfx.bolt(top, { x: j.x, y: j.y, z: j.z }, { color: BOLT.hi, width: 0.2, jag: 0.5, life: 0.1 }); i.g.vfx.bolt(i.point((R() - 0.5) * 0.8, 0.4 + R() * 2, 0.4), i.point((R() - 0.5) * 0.8, 0.4 + R() * 2, 0.4), { color: BOLT.hi, width: 0.08, jag: 0.3, life: 0.12 }); }
      }
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      const { x: tx, y: ty, z: tz } = sunAt(m, _v), top = { x: tx, y: ty, z: tz };
      g.vfx.flash(top.x, top.y, top.z, BOLT.hue, 9, 0.34, 26);
      lines.forEach((a, k) => {
        lane(g, BOLT, x, y, z, a, 1, s.l, s.w, { secs: 0.14, k: 0.5, tear: false });
        const at = (d, up) => ({ x: x + Math.sin(a) * s.l * d, y: y + up, z: z + Math.cos(a) * s.l * d });
        for (let j = 0; j < 4; j++) later(g, j * 0.09 + (k % 3) * 0.02, () => {
          g.vfx.bolt(top, at(0.42, 1.7), { color: BOLT.hue, width: 0.3, jag: 0.8, life: 0.12 });
          g.vfx.bolt(at(0.42, 1.7), at(0.95, 2), { color: BOLT.hi, width: 0.26, jag: 0.9, life: 0.12 });
          g.vfx.bolt(at(0.5 + j * 0.14, 2), at(0.46 + j * 0.15, 0.1), { color: BOLT.hue, width: 0.2, jag: 0.5, life: 0.14 });
        });
      });
      // What is left of him smokes.
      later(g, 0.5, () => g.vfx.plume(x, y + 2, z, { color: [0x5a5a64, 0x3a3a42], count: 7, spread: 0.5, out: 0.5, up: 1.6, size: 0.6, life: 1.2, grow: 2, alpha: 0.4 }));
      thud(g, 60, 900, 0.22);
      for (let j = 0; j < 7; j++) later(g, j * 0.05, () => sfx(1200 - (j % 3) * 260, 0.06, 'sawtooth', 0.06, -500));
      shake(0.6);
    },
  },

  // An armful of it, more than he can hold, and then he is not holding it.
  unfinished: {
    stage(put, s, { m, windS }) {
      const [x, z, yaw] = from(m), gone = clamp((s - 0.75) / 0.35, 0, 1), t = s / windS;
      if (gone >= 1) return;
      // (It goes over with him, one way and the other, and more the higher it is.)
      const lean = m.fighting?.sp?.roll || 0;
      KIT.spots('unfinished', x, z, yaw).forEach((q, n) => {
        // In his arms, one on another; up; down on the mark.
        const row = Math.floor(n / 3), h0 = 1.75 + row * 0.78, held = beside(x, z, yaw, 1.2 + (n % 2) * 0.22, ((n % 3) - 1) * 0.62 - lean * (0.5 + h0) * 1.1), k = clamp((t + 0.24) / 0.24, 0, 1), pick = clamp((t + 0.72 - n * 0.04) / 0.1, 0, 1);
        if (pick <= 0) return;
        const wob = k ? 0 : Math.sin(t * 40 + n) * 0.09, size = (0.52 + k * 0.62) * pick * (1 - gone);
        const y = k < 1 ? h0 * (1 - k) + Math.sin(k * Math.PI) * 5.4 : Math.abs(Math.sin(clamp(s / 0.16, 0, 1) * Math.PI)) * 0.24;
        // (Down, each leans on whichever foot it came down on.)
        const [tx, tz] = k < 1 ? [0, 0] : [0.16 * Math.sin(n * 4), Math.sin(n * 2.7) * 0.3 * clamp(s / 0.12, 0, 1)];
        put(`h${n}`, halves[n % 4], held.x + (q.x - held.x) * k, m.y + y + 0.62 * size * Math.sin(Math.abs(tx) + Math.abs(tz)), held.z + (q.z - held.z) * k, { ry: yaw + n * 1.3 + k * 4, rx: k < 1 ? Math.sin(k * Math.PI) * 2.4 : tx, rz: wob - lean * (1 - k) + tz, s: (size * 1.55) / (21 * U) + 1e-3 });
      });
    },
    live(m, i) {
      if (i.at < 0) for (const [n, q] of KIT.spots('unfinished', ...from(m)).entries()) rise(m, B, { x: q.x, y: m.y + 0.1, z: q.z }, { rate: 6, r: q.r * 0.8, up: 1, key: `u${n}` });
    },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((q, n) => later(g, (n % 4) * 0.025, () => {
        boom(g, [B, LOOKS.steam, STAR, SUN][n % 4], q.x, q.y, q.z, q.r, { k: 0.6, light: n < 3 ? 3 : 0, crack: n % 2 === 0 });
        g.vfx.debris(q.x, q.y + 0.6, q.z, { color: [...B.chips, NIGHT], count: 8, speed: 4.6, up: 7, size: [0.08, 0.26], spread: 0.8, life: 2.2 });
        sfx([330, 180, 494, 262][n % 4], 0.24, n % 2 ? 'square' : 'triangle', 0.07, -80);
      }));
      thud(g, 48, 280, 0.22);
      shake(0.55);
    },
  },
};
const all = Object.fromEntries(Object.entries(moves).map(([k, { stage }]) => [k, { ...MOVES[k], stage }]));

export default makeGrand(TYPE, {
  look: B,
  height: 2.35,
  rageText: 'NOBODY TOUCH ANYTHING',
  pal: { tele: 0xffc45a, arc: { color: STAR.hue, hot: STAR.hi } },
  build: buildOrsolen,
  body: fighterBody({ moves: all, dies: goesDown, gone: DONE.gone }),
  tones: { gearorbit: [330, 0.8, 'triangle'], loosegear: [120, 0.7, 'square'], fallingsphere: [523, 1.0, 'triangle'], sparkgap: [880, 0.8, 'sawtooth'], unfinished: [262, 0.7, 'square'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // What he will be throwing about is got ready while he comes on, one thing to the half second.
    if (!m.stocked && Math.floor(clock(m) * 2) !== m.stockedAt) { m.stockedAt = Math.floor(clock(m) * 2); m.stocked = !readyThing(); }
    // The sun in the Armillary, and a spark from one of his things to another.
    rise(m, SUN, sunAt(m, _v), { rate: i.enraged ? 10 : 3, r: 0.2, up: 0.5, key: 'egg' });
    for (const { R } of monsterEvents(m, 'jump', i.enraged ? 3 : 0.7)) {
      const list = m.model.parts.work, a = (R() * list.length) | 0, b = (a + 1 + ((R() * (list.length - 2)) | 0)) % list.length;
      if (list[a].visible && list[b].visible) i.g.vfx.bolt(list[a].getWorldPosition(new Vector3()), list[b].getWorldPosition(new Vector3()), { color: BOLT.hue, width: 0.06, jag: 0.24, life: 0.16 });
    }
    if (i.enraged) rise(m, B, i.point(0, 0.2), { rate: 14, r: 0.9, up: 1.6, key: 'wrath' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
