/**
 * The marks of the maps, painted once with the icons' brush and stamped wherever a map needs one: small medallions for
 * the landmarks, beads for people and monsters, and the arrowheads of hunters.
 */
import { onGraphicsRestored } from '../engine/graphicsLoss.js';
import { anvil, arc, C, disc, draw, GILT, glow, INK, PLATE, rad, ring, star, sword, tone, withXf } from './iconPaint.js';

const TAU = Math.PI * 2;
/** A medallion's ground: a dark edge, a metal ring and a coloured face. */
const medal = (x, cols, rim = GILT) => {
  disc(x, C, C, 22, '#0d0910', null);
  disc(x, C, C, 20, tone(x, rim, 40), null);
  withXf(x, C, C, 0, 1, () => disc(x, 0, 0, 15.5, rad(x, -5, -6, 24, [[0, cols[0]], [0.5, cols[1]], [1, cols[2]]]), INK, 2));
};
/** A pointed badge that stands on its place. */
const badge = (x, cols, rim = GILT) => {
  draw(x, 'M24 1L46 23L24 47L2 23Z', '#0d0910', null);
  withXf(x, C, C, 0, 1, () => { draw(x, 'M0 -20L19 -1L0 20L-19 -1Z', tone(x, rim, 30), null); draw(x, 'M0 -14.5L13.5 -1L0 14.5L-13.5 -1Z', tone(x, cols, 18), INK, 2); });
};
/** An arrowhead with a lit half and a shaded one, its tip up. */
const arrowhead = (cols, edge) => (x) => {
  draw(x, 'M24 0L45 46L24 36L3 46Z', edge, null);
  draw(x, 'M24 7L24 32L9 39.5Z', cols[0], null);
  draw(x, 'M24 7L39 39.5L24 32Z', cols[1], null);
};
const bead = (cols) => (x) => {
  disc(x, C, C, 22, '#0d0910', null);
  disc(x, C, C, 18, rad(x, 17, 16, 28, [[0, cols[0]], [0.4, cols[1]], [1, cols[2]]]), null);
};

const SIGNS = {
  you: arrowhead(['#ffffff', '#a8e8c0'], '#0a120c'),
  party: arrowhead(['#fff4b8', '#f0b83a'], '#4a2e06'),
  hunter: arrowhead(['#d8f2ff', '#5aaee8'], '#0c2834'),
  guild: (x) => { medal(x, ['#ffb0a0', '#c22a3a', '#5a0d1a']); for (const r of [0.78, -0.78]) sword(x, C, C, r, 0.86); },
  gate: (x) => {
    medal(x, ['#d8a8ff', '#6a2ab0', '#260a50'], ['#f0d8ff', '#a06ae0', '#3e1a7a']);
    draw(x, 'M13 35L13 22Q13 11 24 11Q35 11 35 22L35 35L29 35L29 23Q29 17 24 17Q19 17 19 23L19 35Z', tone(x, PLATE, 34), INK, 2);
    glow(x, C, 27, 8, '#ff9aff', 0.9);
  },
  waygate: (x) => { medal(x, ['#d8ffff', '#2ab8c8', '#0a4a5a'], ['#ffffff', '#7ef6ff', '#1a7a8a']); star(x, C, C, 14, '#ffffff'); },
  portal: (x) => {
    medal(x, ['#8fd0ff', '#1f5a9a', '#0a2446'], ['#e0f4ff', '#6ab4e8', '#1d4a7a']);
    for (const a of [0, TAU / 3, (TAU * 2) / 3]) { arc(x, C, C, 9, a, a + 1.5, '#e8faff', 3.6); }
    disc(x, C, C, 3.4, '#ffffff', null);
  },
  exchange: (x) => {
    medal(x, ['#fff4b8', '#f0b83a', '#9a6210']);
    ring(x, C, C, 10, '#fff0b0', 2);
    draw(x, 'M21.5 15L26.5 15L26.5 18Q31 19 31 22L26.5 22.5Q26 21.5 24 21.5Q21.5 21.5 21.5 23Q32 23.5 31.5 28.5Q31 31.5 26.5 32.5L26.5 35L21.5 35L21.5 32.5Q17 31.5 16.5 27.5L21 27Q21.5 29 24.5 29Q27 29 27 27.5Q16.5 27 17 22.5Q17.5 19 21.5 18Z', '#7a4608', null);
  },
  smithy: (x) => { medal(x, ['#ffc890', '#d8601a', '#6a2208']); anvil(x, C + 1, C + 2, 0.8); },
  mine: (x) => {
    medal(x, ['#f0d0a0', '#9a6a34', '#3e2410']);
    withXf(x, C, C, 0.7, 1, () => { draw(x, 'M-2 -8L2 -8L2.4 14L-2.4 14Z', '#e8b878', INK, 1.6); draw(x, 'M-14 0Q-10 -13 0 -13Q10 -13 14 0Q8 -7 0 -7Q-8 -7 -14 0Z', tone(x, PLATE, 12), INK, 1.8); });
  },
  lake: (x) => {
    medal(x, ['#c8f0ff', '#2a8ad8', '#0c3a78'], ['#ffffff', '#8fd8ff', '#2a6aa8']);
    for (const y of [17, 24, 31]) for (const [c, w] of [['rgba(10,40,90,0.7)', 5], ['#ffffff', 2.8]]) { x.save(); x.strokeStyle = c; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(13, y); x.quadraticCurveTo(16.5, y - 5, 20, y); x.quadraticCurveTo(24, y + 5, 28, y); x.quadraticCurveTo(31.5, y - 5, 35, y); x.stroke(); x.restore(); }
  },
  npc: (x) => { bead(['#ffffff', '#5ad0ff', '#0f5a9a'])(x); disc(x, C, 19, 5.4, '#0b3350', null); draw(x, 'M13 35Q14 26 24 26Q34 26 35 35Q30 40 24 40Q18 40 13 35Z', '#0b3350', null); },
  monster: (x) => {
    for (const f of [-1, 1]) withXf(x, C, C, 0, 1, () => { x.scale(f, 1); draw(x, 'M6 -12Q15 -14 15 -23Q23 -13 17 -3Z', '#ffd8c8', '#0d0910', 4); });
    disc(x, C, C + 3, 19, '#0d0910', null);
    disc(x, C, C + 3, 15.5, rad(x, 18, 20, 24, [[0, '#ff9a90'], [0.4, '#f03a3a'], [1, '#7a0a14']]), null);
    for (const f of [-1, 1]) withXf(x, C, C + 3, 0, 1, () => { x.scale(f, 1); draw(x, 'M2.5 -1L11 -6L9 3Z', '#fff2a0', null); });
  },
  den: (x) => {
    medal(x, ['#ff8a80', '#c8142a', '#4a0410'], ['#ffd0c8', '#e8404a', '#6a0a16']);
    draw(x, 'M12 21Q10 9 15 7Q16 13 21 14.5L27 14.5Q32 13 33 7Q38 9 36 21L33 28L29 37L24 34L19 37L15 28Z', '#1c0408', null);
    for (const f of [-1, 1]) withXf(x, C, C, 0, 1, () => { x.scale(f, 1); draw(x, 'M2.5 1L10 -4L8 4Z', '#ffe06a', null); });
  },
  goal: (x) => { badge(x, ['#fff8c8', '#ffc02a', '#b06a08']); draw(x, 'M21 11L27 11L26 26L22 26Z', '#5a2c04', null); disc(x, C, 31, 3, '#5a2c04', null); },
};

/** How large a sign is painted before it is stamped small. */
const SIZE = 64;
const made = new Map();
// The browser wipes these when it loses its graphics for a moment: paint them again when asked.
onGraphicsRestored(() => made.clear(), 0);

/** The painted sign itself, for anything that shows it large. */
export function mapSignCanvas(kind) {
  if (!SIGNS[kind] || typeof document === 'undefined') return null;
  let c = made.get(kind);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = SIZE;
    const ctx = c.getContext('2d');
    ctx.scale(SIZE / 48, SIZE / 48);
    SIGNS[kind](ctx);
    made.set(kind, c);
  }
  return c;
}

/** Stamp a sign on a map, `size` across, its middle at x, y; `turn` in radians. */
export function stampMapSign(ctx, kind, x, y, size, turn = 0) {
  const c = mapSignCanvas(kind);
  if (!c) return;
  ctx.save();
  // Smooth whatever the map under it uses: a sign is drawn many times smaller than it is painted.
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(x, y);
  if (turn) ctx.rotate(turn);
  ctx.drawImage(c, -size / 2, -size / 2, size, size);
  ctx.restore();
}

export const MAP_SIGNS = Object.keys(SIGNS);
