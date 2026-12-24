import { GRAND_MOBS } from '../../../data/grandBosses.js';
import { clamp } from '../../../engine/voxel.js';
import { makeCritter } from '../critter.js';
import { ALL, feet } from '../manyLegs.js';
import { buildCandleCrawler, miteBody } from '../miteForm.js';
import { LOOKS, drip, rise, scatter } from '../looks.js';

/** The Candle Crawler of Castle Sangrave (src/data/grandBestiary.js): it rears and stabs, or dips all three flames and jumps. */
const L = LOOKS.candle;
const { sin, max, min } = Math;
const FRONT = [0, 1];
const SECOND = [2, 3];
const BACK = [4, 5, 6, 7];
const WAX = { hue: 0xf2e6cc, deep: 0xffc85a };
const smooth = (v) => { const u = clamp(v, 0, 1); return u * u * (3 - 2 * u); };

const motion = miteBody({
  scale: GRAND_MOBS.candlecrawler.scale,
  // `sx`, `sz`: the stick nods forward above 0, and leans. `fang`: how far its fangs are out.
  joints: [['sx', 'stick', 'x', 1], ['sz', 'stick', 'z', 1], ['fang', 'fangL', 'x', -1], ['fang', 'fangR', 'x', -1]],
  stand: { up: 0.02 },
  walk: { stride: 0.46, lift: 0.2, wide: 1.05, bob: 0.03, roll: 0.05, twist: 0.03, fast: 30 },
  bite: [
    [-0.55, null],
    // Up on its back legs, its front four over whoever it is, the candles laid back.
    [-0.2, { up: 0.24, fwd: -0.24, pitch: -0.5, sx: 0.16, fang: 0.7, ...feet(FRONT, { up: 0.85, out: 0, fwd: 0.05 }), ...feet(SECOND, { up: 0.45, out: 0, fwd: 0.16 }) }],
    [-0.06, { up: 0.28, fwd: -0.3, pitch: -0.6, sx: 0.2, fang: 0.9, ...feet(FRONT, { up: 1.0, out: 0.06, fwd: 0 }), ...feet(SECOND, { up: 0.55, out: 0, fwd: 0.16 }) }],
    [0, { up: 0.02, fwd: 0.46, pitch: 0.32, sx: 0.1, fang: -0.2, ...feet(FRONT, { fwd: 0.6, out: -0.36 }), ...feet(SECOND, { fwd: 0.4, out: -0.1 }) }, 'in'],
    [0.14, { up: -0.04, fwd: 0.5, pitch: 0.36, sx: 0.22, fang: -0.24, ...feet(FRONT, { fwd: 0.6, out: -0.36 }), ...feet(SECOND, { fwd: 0.4, out: -0.1 }) }, 'out'],
    [0.36, { up: 0, fwd: 0.3, pitch: 0.18, sx: -0.12, fang: 0, ...feet(FRONT, { fwd: 0.4, out: -0.2 }), ...feet(SECOND, { fwd: 0.24 }) }],
    [0.72, null],
  ],
  pounce: [
    [-0.55, null],
    // Down, and the candles bowed right over, burning low.
    [-0.28, { up: -0.16, fwd: -0.14, pitch: 0.16, gather: 0.3, sx: 0.6, fang: 0.2 }],
    [-0.12, { up: -0.2, fwd: -0.22, pitch: 0.2, gather: 0.36, sx: 0.8, fang: 0.3 }],
    [-0.03, { sink: 0.8, up: 0.08, fwd: 0.06, pitch: -0.4, sx: -0.3, fang: 0.9, ...feet(FRONT, { up: 0.5, fwd: 0.36, out: 0.1 }), ...feet(SECOND, { up: 0.3, fwd: 0.3 }), ...feet(BACK, { up: -0.16, fwd: -0.3, out: -0.2 }) }, 'out'],
    [0.05, { sink: 0.02, up: -0.02, fwd: 0.34, pitch: 0.34, sx: 0.3, fang: -0.2, ...feet(FRONT, { fwd: 0.3, out: 0.1 }) }, 'in'],
    [0.2, { up: -0.14, fwd: 0.2, pitch: 0.12, gather: -0.14, sx: 0.2 }, 'out'],
    [0.42, { up: -0.02, fwd: 0.05, sx: -0.1 }],
    [0.75, null],
  ],
  idle(T, t, i, still) {
    // The stick sways, a little behind the rest of it; now and then one front foot feels for the wall.
    T.sx += sin(t * 1.7) * 0.04 - (1 - still) * 0.12;
    T.sz += sin(t * 1.3 + 0.8) * 0.05;
    const u = (t * 0.35) % 1;
    const j = Math.floor(t * 0.35) % 2;
    const up = max(0, sin(u * 9.4)) * (u < 1 / 3 ? 1 : 0) * still;
    T[`u${j}`] += up * 0.36;
    T[`f${j}`] += up * 0.1;
    T.fang += max(0, sin(t * 2.4)) * 0.14;
  },
  extra(p, i) {
    const { t, at } = i;
    const low = i.atk === 'pounce' ? (at < 0 ? smooth((at + i.wind) / 0.24) * (at < -0.1 ? 1 : 0.4) : 0) : 0;
    const high = i.atk && at >= 0 ? max(0, 1 - at / 0.4) : 0;
    p.flames.forEach((f, k) => {
      const out = i.state === 'dead' ? smooth((t - 0.2 - k * 0.12) / 0.12) : 0;
      const flick = 1 + sin(t * (9 + k * 1.3) + k * 2.1) * 0.13 + sin(t * 23 + k * 5) * 0.07;
      const w = max(0.001, (1 - low * 0.4) * (1 + high * 0.3) * (1 - out));
      f.scale.set(w, max(0.001, flick * (1 - low * 0.66) * (1 + high * 0.8) * (1 - out)), w);
      // They stand up whichever way the stick leans, and trail as it runs.
      f.rotation.x = -p.joint.stick.rotation.x * 0.8 - p.body.rotation.x * 0.8 - min(0.5, i.spd * 0.09);
      f.rotation.z = -p.joint.stick.rotation.z * 0.8 + sin(t * 2.6 + k * 1.7) * 0.07;
    });
  },
  down: [
    [0, null],
    [0.35, { up: 0.12, pitch: -0.3, sx: -0.3, fang: 0.8, ...feet(ALL, { up: 0.14 }) }],
    [1, { curl: 0.7, sx: 0.1, sz: -0.1, fang: 0.3 }],
  ],
  roll: [1.4, 0.5],
});

export default makeCritter('candlecrawler', {
  look: L,
  build: buildCandleCrawler,
  height: 2.1,
  flare: [0.45, 0.16, 0.06],
  pose: motion.pose,
  fall: motion.fall,
  live(m, i) {
    if (i.at !== null && i.at < 0) drip(m, WAX, i.point(0.45, 1.1), { rate: 16, r: 0.5, size: 0.07, key: 'tallow' });
  },
  land: {
    bite(m, { g, point }) {
      const q = point(1.3, 0.3);
      scatter(g, q.x, q.y, q.z, [L.hi, L.hue, WAX.hue], 9, 3.6, 0.07, 0.5, 8, 2);
    },
    pounce(m, { g, point }) {
      const q = point(0.9, 0.2);
      g.vfx.ring(q.x, m.y + 0.1, q.z, { color: L.hue, r0: 0.2, r1: 1.7, life: 0.3, thick: 0.3 });
      scatter(g, q.x, q.y + 0.4, q.z, [L.hi, L.hue, WAX.hue], 14, 4.4, 0.09, 0.7, 8, 3);
      rise(m, L, q, { rate: 60, r: 0.6, up: 1.8, size: 0.1, life: 0.5, key: 'flare' });
    },
  },
  tones: { wind: [700, 0.3, 'triangle', 0.05, -260], bite: [1500, 0.05, 'triangle', 0.08, -900], pounce: [240, 0.2, 'sawtooth', 0.05, 160], fall: [500, 0.6, 'triangle', 0.08, -380] },
});
