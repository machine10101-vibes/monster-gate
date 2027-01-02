import { monsterEvents } from '../../monsterDice.js';
import { beam, boom, chime, edge, gather, hoop, lane, later, scatter, thud } from '../../grand/looks.js';
import { geyser, wave } from '../../impactFx.js';
import { GIDRA_LOOKS } from '../looks.js';

/**
 * Karthoum's signature attack, The Five Tides (src/data/bossSpecials.js): what it looks like, as SHOWS in src/entities/bossSpecialFx.js takes it. It drinks the hall
 * dry. Then each head in its turn gives back what it drowned in, its own way round: light, and ink, and a hymn, and the sea, and the reef that grew on the rest. Each
 * tide is left standing where it went out. Then they all come in again at once, and the thing in the middle is what they meet over.
 *
 * How the body goes through it is `special` in src/entities/gidra/bosses/karthoum.js.
 */
const TAU = Math.PI * 2;
const { cos, max, sin } = Math;
const { coldlight: L, ink: INK, hymn: HYMN, tide: SEA, coral: CORAL, bone: BONEY } = GIDRA_LOOKS;
const IN = 1.7;
/** Whose turn it is: its neck, what it breathes, and its note. */
const TIDES = [['C', L, 196], ['IL', INK, 147], ['OR', HYMN, 294], ['OL', SEA, 220], ['IR', CORAL, 165]];
/** The looks are all cold; what stands of each is not. */
const HUES = [[L.hue, L.hi], [0x8a70d8, 0xd0c0ff], [0xe8b040, 0xfff0b8], [SEA.hue, SEA.hi], [0xe06858, 0xffc0b0]];

const mouth = (m, n, out = 0.55) => { const e = m.model.parts[`${n}H`].matrixWorld.elements; return { x: e[12] + e[8] * out, y: e[13] + e[9] * out, z: e[14] + e[10] * out }; };
const along = (c, yaw, d, up = 0) => ({ x: c.b.x + sin(yaw) * d, y: c.y + up, z: c.b.z + cos(yaw) * d });
const shaft = (g, [color, core], p, w, h, hold, { alpha = 0.6, rise = 0.1, taper = 0.4, light = true } = {}) => g.vfx.prism(p.x, p.y, p.z, { color, core, w, h, rise, hold, fall: 0.3, taper, alpha, ...(light && { kind: 'light' }) });
/** Places in its share of the hall, from the near end out: [which way, how far, how far across from the middle, -1 to 1]. */
const PLACES = [[6.6, 0], [9, -0.5], [9.6, 0.5], [12.6, 0], [13.4, -0.8], [14, 0.8], [16.8, -0.36], [17.4, 0.36], [19.4, -0.86], [19.8, 0.04], [19.4, 0.86]];
const spread = (k) => PLACES.map(([d, o]) => [k.yaw + o * k.a * 0.84, d, o]);

/** What each of them leaves of itself. */
const TIDE = [
  // Light, in shafts, as it comes down through deep water.
  (c, k, hold) => spread(k).forEach(([a, d], n) => later(c.g, 0.008 * n, () => shaft(c.g, HUES[0], along(c, a, d), 0.5 + 0.4 * (n % 3), 7 + (n * 5) % 9, hold, { taper: 0.9, alpha: 0.5 }))),
  // Ink. It hangs.
  (c, k, hold) => spread(k).forEach(([a, d], n) => later(c.g, 0.012 * n, () => { const p = along(c, a, d, 0.3); c.g.vfx.plume(p.x, p.y, p.z, { color: [0x0c0a18, 0x1c1634], count: 7, spread: 1.6, out: 1.4, up: 1.6, size: 1.5, life: hold * 1.5 + 0.3, grow: 1.9, alpha: 0.7, lift: 0.3, drag: 2 }); if (n % 3 === 0) shaft(c.g, HUES[1], p, 0.5, 4.4, hold * 0.7); })),
  // The hymn: one ring after another, and the pipes to play it on.
  (c, k, hold) => { for (let n = 0; n < 6; n++) later(c.g, 0.03 * n, () => { edge(c.g, HYMN, c.b.x, c.y + 0.5 + n * 0.2, c.b.z, k.yaw - k.a, 6 + n * 2.9, { sweep: k.a * 2, thick: 0.6, life: 0.34 }); const p = along(c, k.yaw, 6 + n * 2.9, 0.2); c.g.vfx.ring(p.x, p.y, p.z, { color: HUES[2][0], r0: 0.4, r1: 1.4 + n * 1.2, life: 0.7, thick: 0.24 }); }); spread(k).forEach(([a, d, o], n) => later(c.g, 0.01 * n, () => shaft(c.g, HUES[2], along(c, a, d), 0.8, 4 + 5 * Math.abs(o) + n * 0.24, hold, { taper: 1, alpha: 0.7 }))); },
  // The sea, and there is a good deal of it.
  (c, k, hold) => { for (const t of [0, 0.16]) for (const o of [-0.62, 0, 0.62]) later(c.g, t + 0.02 * Math.abs(o), () => wave(c.g, c.b.x, c.y, c.b.z, k.yaw + o * k.a, 5, 21, { w: 6, color: SEA.hue, foam: SEA.hi, secs: 0.28, tall: 1.9 - t * 3 })); spread(k).forEach(([a, d], n) => later(c.g, 0.03 + 0.016 * n, () => { const p = along(c, a, d); geyser(c.g, p.x, p.y, p.z, 1.3, { color: SEA.hue, foam: SEA.hi, tall: 1.3 + (n % 3) * 0.5 }); shaft(c.g, HUES[3], p, 1.6, 3.4 + (n % 3) * 1.4, hold, { taper: 0.3, alpha: 0.45 }); })); },
  // The reef, all its years of it at once.
  (c, k, hold) => spread(k).forEach(([a, d], n) => later(c.g, 0.014 * n, () => { const p = along(c, a, d); for (let j = 0; j < 4; j++) { const r = j ? 0.9 : 0; const t = n + j * 2.1; c.g.vfx.prism(p.x + sin(t) * r, p.y, p.z + cos(t) * r, { color: j % 2 ? 0xb84438 : HUES[4][0], core: HUES[4][1], w: 0.7 - j * 0.08, h: j ? 2.6 + ((n + j) % 3) : 5 + n * 0.16, rise: 0.08, hold, fall: 0.25, taper: 0.24 }); } scatter(c.g, p.x, p.y + 0.5, p.z, CORAL.chips, 6, 5, 0.2, 0.9, 10, 4); })),
];

export const show = {
  color: L.hue, flare: [0.2, 0.5, 0.56], plate: 16,
  tick(c) {
    const { g, m, s, b, y } = c;
    if (c.phase === 'wind') {
      // In it goes, round and round, from as far as the walls.
      for (const { R } of monsterEvents(m, 'drinks', 130)) {
        const a = R() * TAU;
        const d = 6 + R() * 15;
        const v = 5 + d * 0.7;
        g.fx.emit(b.x + sin(a) * d, y + 0.15 + R() * 0.5, b.z + cos(a) * d, -sin(a) * v + cos(a) * v * 0.7, 0.5, -cos(a) * v - sin(a) * v * 0.7, SEA.chips[(R() * SEA.chips.length) | 0], 0.14 + R() * 0.14, 0.7, 0);
      }
      TIDES.forEach(([n, K], i) => gather(m, K, mouth(m, n), { rate: 22, r: 4, size: 0.16, key: `tide${i}` }));
      const turn = Math.floor((s + 1.35) / 0.27);
      if (c.drunk !== turn) { c.drunk = turn; hoop(g, SEA, b.x, y, b.z, 20 - turn * 2.4, 6, { secs: 0.26, n: 12, k: 0.24, heave: false }); g.audio.tone(70 + turn * 16, 0.4, 'sine', 0.14, 60); }
      return;
    }
    // Each of them while it lasts, pouring; and whatever is about to go next, filling.
    TIDES.forEach(([n, K], i) => {
      const u = s - 0.1 - i * 0.28;
      if (u < 0 && u > -0.28) gather(m, K, mouth(m, n), { rate: 50, r: 2.6, size: 0.15, key: `next${i}` });
      if (u < 0 || u > 0.24) return;
      const yaw = b.yaw + ([0, 2, 4, 1, 3][i] / 5) * TAU;
      for (const { R } of monsterEvents(m, `pours${i}`, 150)) {
        const from = mouth(m, n);
        const a = yaw + (R() - 0.5) * 0.8;
        const v = 16 + R() * 14;
        g.fx.emit(from.x, from.y, from.z, sin(a) * v, -3 - R() * 3, cos(a) * v, K.chips[(R() * K.chips.length) | 0], 0.18 + R() * 0.16, 0.7, 2);
      }
    });
    if (s > 1.4 && s < IN) for (const { R } of monsterEvents(m, 'comesin', 240)) {
      const a = R() * TAU;
      const d = 7 + R() * 13;
      const v = d / max(0.06, IN - s);
      g.fx.emit(b.x + sin(a) * d, y + 0.3 + R() * 3, b.z + cos(a) * d, -sin(a) * v, 0, -cos(a) * v, HUES[(R() * 5) | 0][(R() * 2) | 0], 0.2, max(0.06, IN - s), 0);
    }
  },
  land(c, k, i) {
    const { g, m, b, y } = c;
    if (i < 5) {
      const [n, K, hz] = TIDES[i];
      const from = mouth(m, n);
      for (const o of [-0.7, 0, 0.7]) beam(g, K, from, along(c, k.yaw + o * k.a, 20, 0.4), o ? 1.2 : 2.6, 0.3);
      for (const o of [-0.5, 0.5]) lane(g, K, b.x, y, b.z, k.yaw + o * k.a, 5, 21, 5, { secs: 0.14, k: 0.5, tear: o > 0 });
      g.vfx.flash(from.x, from.y, from.z, K.hue, 4, 0.2, 18);
      TIDE[i](c, k, IN - 0.08 - c.s);
      g.audio.tone(hz, 1.9 - c.s * 0.8, 'triangle', 0.17, 0);
      g.audio.tone(hz * 2, 0.7, 'sawtooth', 0.05, -20);
      thud(g, 46, 170, 0.24);
      g.shake(0.34);
      return;
    }
    // And in.
    boom(g, L, b.x, y, b.z, k.r, { k: 1.6, light: 10 });
    hoop(g, SEA, b.x, y, b.z, 1.5, k.r, { secs: 0.12, n: 14, k: 0.8 });
    TIDES.forEach(([n, K], j) => {
      const yaw = b.yaw + ([0, 2, 4, 1, 3][j] / 5) * TAU;
      beam(g, K, mouth(m, n), along(c, yaw, 4, 0.2), 2.4, 0.4);
      // What was standing comes down.
      for (let t = 0; t < 4; t++) { const p = along(c, yaw + (t % 2 ? 0.2 : -0.2), 8 + t * 3.6, 1.4); scatter(g, p.x, p.y, p.z, K.chips, 9, 7, 0.24, 1.3, 9, 6); }
      later(g, 0.045 * j, () => g.vfx.ring(b.x, y + 0.2 + j * 0.34, b.z, { color: HUES[j][0], r0: 2, r1: 9.4 - j * 0.9, life: 0.85, thick: 0.2 }));
      // Five pillars of it, and the one they make.
      later(g, 0.03 * j, () => shaft(g, HUES[j], along(c, yaw, 5), 1.9, 15, 0.3, { alpha: 0.75, rise: 0.06, taper: 0.5 }));
    });
    shaft(g, HUES[0], { x: b.x, y, z: b.z }, 5, 32, 0.3, { alpha: 0.5, rise: 0.08 });
    for (let j = 0; j < 12; j++) later(g, 0.02 + 0.012 * (j % 4), () => { const p = along(c, b.yaw + (j / 12) * TAU, j % 2 ? 5.9 : 3.8); geyser(g, p.x, y, p.z, 1.3, { color: SEA.hue, foam: SEA.hi, tall: j % 2 ? 1.6 : 2.6 }); });
    for (let j = 0; j < 10; j++) later(g, 0.05, () => { const p = along(c, b.yaw + ((j + 0.5) / 10) * TAU, 5.7); g.vfx.prism(p.x, y, p.z, { color: BONEY.hue, core: BONEY.hi, w: 0.9, h: 4.6, rise: 0.06, hold: 0.4, fall: 0.4, taper: 0.1 }); });
    for (const [, , hz] of TIDES) g.audio.tone(hz, 2, 'triangle', 0.1, 0);
    g.audio.tone(49, 2.2, 'sine', 0.28, -8);
    thud(g, 28, 150, 0.4);
    chime(g, 392, 0.1, 6);
    g.shake(1);
  },
};
