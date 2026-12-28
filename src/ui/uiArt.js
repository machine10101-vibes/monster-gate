/**
 * The painted icons that are not skills: talents, skill levels, menu and screen buttons, flasks and the Tome. Composed
 * in the same 48 by 48 space and with the same brush (iconPaint.js) as the skills.
 */
import {
  anvil, arc, arrow, axe, bolt, boot, box, bow, burst, bust, C, cross, dagger, disc, draw, drop, feather, fist, flame, flask, gem, GILT, glow, GOLD, greathelm, halo, hammer, heart, helm, INK, inked, LEATHER, lin, mountain, orb, oval, PLATE, rad, rays, ring, scroll, shield, slash, staff, star, stroke, sword, tomeGlyph, tone, turn, wing, withXf,
} from './iconPaint.js';

const TAU = Math.PI * 2;
const WOOD = ['#d9a066', '#8a5a32', '#432613'];
const line = (x, pts, w = 2, c = 'rgba(255,255,255,0.6)') => stroke(x, pts, c, w);

/** A crossbow, aimed up and to the right. */
const crossbow = (x, cx, cy, s = 1, rot = Math.PI / 4) => withXf(x, cx, cy, rot, s, () => {
  box(x, -2.4, -13, 4.8, 33, tone(x, WOOD, 18));
  for (const f of [-1, 1]) line(x, [[0, 1], [f * 16, -7]], 1.4, '#f4ead0');
  draw(x, 'M-17 -6Q-12 -16 0 -16Q12 -16 17 -6L15 -4.5Q9 -11.5 0 -11.5Q-9 -11.5 -15 -4.5Z', tone(x, PLATE, 14));
  arrow(x, 0, 4, 0, -20, '#ffffff', '#d8402e', 0.8);
  draw(x, 'M-1 9L4 9Q8 11 5 16L3 16Q4 12 -1 13Z', tone(x, GILT, 7), INK, 1.2);
});
/** A flanged mace, head up. */
const mace = (x, cx, cy, rot, s = 1) => withXf(x, cx, cy, rot, s, () => {
  box(x, -1.8, -4, 3.6, 24, tone(x, WOOD, 16), INK, 1.4);
  for (const r of [-2.2, -1.1, 0, 1.1, 2.2]) withXf(x, 0, -10, r, 1, () => draw(x, 'M-3.6 -5L0 -13.5L3.6 -5Z', tone(x, PLATE, 12), INK, 1.4));
  disc(x, 0, -10, 7, rad(x, -2.4, -12.4, 10, [[0, '#ffffff'], [0.45, '#b9c4d2'], [1, '#5a6675']]));
  box(x, -3.4, -3.4, 6.8, 3, tone(x, GILT, 5), INK, 1.2);
});
/** A backpack. */
const pack = (x, cx, cy, s = 1) => withXf(x, cx, cy, 0, s, () => {
  arc(x, 0, -14, 6, Math.PI, TAU, INK, 6);
  arc(x, 0, -14, 6, Math.PI, TAU, '#c98a45', 3);
  for (const f of [-1, 1]) draw(x, f < 0 ? 'M-13 1L-19 3L-19 15L-12 17Z' : 'M13 1L19 3L19 15L12 17Z', tone(x, WOOD, 14));
  draw(x, 'M-14 -7Q-13 -16 0 -16Q13 -16 14 -7L15 16Q14 19 0 19Q-14 19 -15 16Z', tone(x, ['#d99a5c', '#96602f', '#4a2a12'], 20));
  draw(x, 'M-14 -7Q-13 -16 0 -16Q13 -16 14 -7Q14 2 0 4Q-14 2 -14 -7Z', tone(x, ['#f0c088', '#b87a42', '#6a3e1c'], 14), INK, 1.8);
  for (const f of [-1, 1]) line(x, [[f * 8, -13], [f * 8, 1]], 2.4, 'rgba(70,36,12,0.65)');
  box(x, -9, 8, 18, 8, tone(x, WOOD, 12), INK, 1.5);
  box(x, -3, 0, 6, 7, tone(x, GILT, 7), INK, 1.5);
  disc(x, 0, 3, 1.4, '#e23b3b', INK, 0.9);
});
const pickaxe = (x, cx, cy, rot, s = 1) => withXf(x, cx, cy, rot, s, () => {
  draw(x, 'M-1.8 -12L1.8 -12L2.6 20L-2.6 20Z', tone(x, WOOD, 18), INK, 1.5);
  draw(x, 'M-20 -3Q-14 -17 0 -17Q14 -17 20 -3Q11 -11 0 -10.5Q-11 -11 -20 -3Z', tone(x, PLATE, 16));
  box(x, -4, -18, 8, 9, tone(x, GILT, 8), INK, 1.4);
});
/** A cog wheel of `n` teeth. */
const cog = (x, cx, cy, r, cols, n = 8) => {
  for (let i = 0; i < n; i++) withXf(x, cx, cy, (i / n) * TAU, r / 14, () => draw(x, 'M-4.2 -12L-3 -19L3 -19L4.2 -12Z', tone(x, cols, 18), INK, 1.8));
  disc(x, cx, cy, r, rad(x, cx - r * 0.35, cy - r * 0.4, r * 1.5, [[0, cols[0]], [0.5, cols[1]], [1, cols[2]]]), INK, 2);
};
/** Something in the hunter's quiver. */
const bowAndArrow = (x, s, long) => withXf(x, C, C, -Math.PI / 4, 1, () => {
  withXf(x, long ? -3 : -2, 0, 0, 1, () => { x.scale(s * 0.92, s * (long ? 1.3 : 0.95)); bow(x, 0, 0, 1); });
  arrow(x, long ? -14 : -10, 0, long ? 17 : 14, 0, '#ffffff', long ? '#3a9a3a' : '#d8402e', long ? 1.1 : 0.95);
});

/* --------------------------------- talents --------------------------------- */

/** Attributes and weapon masteries of the Talent Tree, by id. They sit on a tile, like the skills. */
export const TALENT_ART = {
  vitality: (x) => { glow(x, C, C, 19, '#ff6a6a', 0.5); heart(x, C, C, 1.36); withXf(x, C, C - 1, 0, 0.5, () => cross(x, 0, 3, 1, '#ffffff')); },
  might: (x) => { glow(x, C, C, 18, '#ffc060', 0.5); rays(x, C, C, 17, 22, 12, 'rgba(255,226,160,0.7)', 2); fist(x, C, C + 2, 1.06); },
  guard: (x) => { glow(x, C, C, 18, '#ffd0a0', 0.4); shield(x, C, C + 1, 1.14, ['#ff8a7a', '#7a1420'], GOLD, () => star(x, 0, 0, 10, '#ffe9a0')); },
  wrath: (x) => {
    glow(x, C, C, 21, '#ff5a1a', 0.7);
    flame(x, C, C + 2, 1.24);
    for (const f of [-1, 1]) draw(x, f < 0 ? 'M15 24L23 28L17 31Z' : 'M33 24L25 28L31 31Z', '#fff6c0', INK, 1.2);
    draw(x, 'M17 35L31 35L28 39L26 36.5L24 39L22 36.5L20 39Z', '#fff6c0', INK, 1);
  },
  endurance: (x) => { mountain(x, C + 2, 20, 0.92); withXf(x, C - 4, C + 6, 0.08, 1, () => boot(x, 0, 0)); },
  precision: (x) => {
    for (const [r, c] of [[18, '#f4ead0'], [13.5, '#d8402e'], [9, '#f4ead0'], [4.6, '#d8402e']]) disc(x, C - 2, C + 2, r, rad(x, C - 7, C - 5, r * 2, [[0, '#ffffff'], [0.35, c], [1, c]]), INK, 1.5);
    arrow(x, 43, 5, 24.5, 23.5, '#ffffff', '#4aa83a', 1.05);
  },
  agility: (x) => { for (const [y, l] of [[14, 9], [23, 7], [32, 9]]) line(x, [[4, y], [4 + l, y]], 2.2); wing(x, 17, 21, 0.92, -1); withXf(x, C + 5, C + 2, -0.1, 1, () => boot(x, 0, 0)); },
  toxin: (x) => { flask(x, C, C + 3, 1.02, ['#eaffb0', '#7fd63a', '#2a6a14']); withXf(x, C, 34, 0, 1, () => { disc(x, 0, 0, 4.6, '#f4ffe0', INK, 1.2); for (const e of [-1.7, 1.7]) disc(x, e, -0.4, 1.2, INK, null); }); },
  spiritwell: (x) => {
    glow(x, C, 18, 18, '#8fe0ff', 0.8);
    drop(x, C, 18, 0.86, '#f0fcff', '#2a7ad0');
    draw(x, 'M5 31Q24 38 43 31L39 41Q24 47 9 41Z', tone(x, ['#e4ecf6', '#8a9ab4', '#3a465e'], 16));
    oval(x, C, 31.5, 19, 4.4, lin(x, 5, 0, 43, 0, [[0, '#2f8fd8'], [0.5, '#c8f4ff'], [1, '#2f8fd8']]), INK, 1.8);
  },
  arcana: (x) => {
    ring(x, C, C, 18, '#d8c0ff', 2);
const p = Array.from({ length: 8 }, (_, k) => [C + Math.cos((k * 3 * TAU) / 7 - Math.PI / 2) * 17, C + Math.sin((k * 3 * TAU) / 7 - Math.PI / 2) * 17]);
    stroke(x, p, INK, 3.6);
    stroke(x, p, '#bfe8ff', 1.7);
    orb(x, C, C, 7, ['#ffffff', '#c8a0ff', '#4a1a9a']);
  },
  focus: (x) => {
    glow(x, C, C - 2, 20, '#8fe0ff', 0.7);
    rays(x, C, C - 2, 16, 22, 14, 'rgba(210,244,255,0.75)', 1.8);
    gem(x, C, C, 1.02, ['#ffffff', '#7fd8ff', '#1c4aa8']);
  },
  potency: (x) => { burst(x, C, C, 21, 10, ['#ffffff', '#9fe8ff', '#3a6ae0']); draw(x, 'M27 11L16 26L22.5 26L19 38L33 21L26 21Z', '#fff2a0', INK, 1.8); },
  faith: (x) => { glow(x, C, C, 20, '#fff0b0', 0.7); rays(x, C, C - 2, 13, 22, 12, 'rgba(255,244,196,0.8)', 2); cross(x, C, C + 1, 1.12); },
  grace: (x) => { glow(x, C, C, 19, '#fff8e0', 0.6); halo(x, C + 1, 9, 9); feather(x, C, C + 5, 0.98, 0.55); },
  valor: (x) => {
    glow(x, C, C, 19, '#ffe08a', 0.5);
    for (const f of [-1, 1]) for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + f * (0.45 + i * 0.47); withXf(x, C + Math.cos(a) * 16, C + 1 + Math.sin(a) * 16, a + (f < 0 ? Math.PI : 0) + f * 0.5, 1, () => draw(x, 'M0 -5.5Q4.4 0 0 5.5Q-4.4 0 0 -5.5Z', tone(x, GILT, 6), INK, 1.2)); }
    sword(x, C, C - 1, 0, 1.02);
  },
  resolve: (x) => { glow(x, C, C, 19, '#ffe6b0', 0.5); greathelm(x, C, C + 3, 1.2, { crest: ['#fff0c0', '#e0a83a', '#7a4a10'] }); },

  swordshield: (x) => { sword(x, C + 7, C, 0.72, 1.06); shield(x, C - 5, C + 3, 0.94, ['#8fc4f4', '#23508e']); },
  twohand: (x) => { glow(x, C, C, 18, '#ffe08a', 0.4); withXf(x, C, C, 0.78, 1.24, () => { x.scale(1.24, 1); sword(x, 0, 0, 0, 1); }); },
  dual: (x) => { sword(x, C, C, 0.76, 1.12); sword(x, C, C, -0.76, 1.12); star(x, C, 20, 5, '#ffffff'); },
  smitearm: (x) => { glow(x, 17, 17, 15, '#fff2c0', 0.8); rays(x, C, C, 17, 22, 12, 'rgba(255,244,196,0.75)', 2); hammer(x, C + 1, C + 2, -0.7, 1.14, GOLD); },
  daggers: (x) => { dagger(x, C - 3, C + 1, 0.62, 1.12); dagger(x, C + 3, C + 1, -0.62, 1.12); },
  blades: (x) => { slash(x, C - 4, C + 4, 21, Math.PI * 1.28, Math.PI * 1.98, 4, ['#ffffff', '#b8a0ff']); sword(x, C - 1, C + 2, 0.72, 1.18); },
  maces: (x) => { rays(x, 32, 15, 13, 18, 10, 'rgba(255,232,170,0.75)', 2); mace(x, C - 1, C + 1, 0.72, 1.02); },
  shortbow: (x) => bowAndArrow(x, 1.05, false),
  longbow: (x) => bowAndArrow(x, 1.18, true),
  crossbow: (x) => crossbow(x, C - 1, C + 1, 1.06),
  staff: (x) => staff(x, C, C + 2, 0.7, 1.16, ['#ffffff', '#8fe0ff', '#2a4ab0']),
  wand: (x) => {
    withXf(x, C, C, 0.78, 1, () => { draw(x, 'M-1.8 -12L1.8 -12L2.6 18L-2.6 18Z', tone(x, ['#c8a0ff', '#5a3a8a', '#241440'], 18), INK, 1.5); box(x, -3.4, 9, 6.8, 4, tone(x, GILT, 5), INK, 1.3); disc(x, 0, 18, 3, tone(x, GILT, 4), INK, 1.3); });
    glow(x, 34, 14, 15, '#c8a0ff', 0.9);
    star(x, 34, 14, 11, '#ffffff');
    for (const [a, b, r] of [[20, 9, 3.4], [41, 29, 3.4]]) star(x, a, b, r, '#e8d0ff');
  },
  tome: (x) => tomeGlyph(x, C, C, 1.02, ['#8fa8ff', '#3a3ab0', '#16124a'], () => { glow(x, 0, 0, 12, '#8fe0ff', 0.8); star(x, 0, 0, 9, '#ffffff'); }),
};

/* ----------------------- levels, buttons, flasks, Tome ----------------------- */

const fish = (x, cx, cy, s, rot) => withXf(x, cx, cy, rot, s, () => {
  draw(x, 'M-9 0L-19 -8Q-16 0 -19 8Z', tone(x, ['#c8f0ff', '#3a8fd0', '#174a80'], 10));
  draw(x, 'M-4 -7Q2 -15 9 -7Z', tone(x, ['#c8f0ff', '#3a8fd0', '#174a80'], 10), INK, 1.5);
  draw(x, 'M-12 0Q-2 -12 10 -8Q18 -5 19 1Q14 9 4 10Q-6 9 -12 0Z', lin(x, 0, -10, 0, 10, [[0, '#5ab8f0'], [0.5, '#9fdcff'], [0.75, '#f4fbff'], [1, '#c8dcea']]), INK, 2);
  arc(x, 5, 0, 7, -0.9, 0.9, 'rgba(20,60,110,0.55)', 1.6);
  for (const [a, b] of [[-4, -2], [0, 2], [-5, 3], [1, -4]]) arc(x, a, b, 2.4, -1, 1, 'rgba(20,60,110,0.4)', 1.1);
  disc(x, 13, -2, 2, '#ffffff', INK, 1);
  disc(x, 13.4, -2, 0.9, INK, null);
});
const logs = (x, y, s = 1) => { for (const f of [-0.42, 0.42]) withXf(x, C, y, f, s, () => { box(x, -17, -3.2, 34, 6.4, tone(x, ['#c08a54', '#7a4a26', '#3a200e'], 9), INK, 1.8); oval(x, 17, 0, 2.2, 3.4, '#f0cc94', INK, 1.3); }); };

const flaskArt = (cols, opts, s = 1) => (x) => flask(x, C, C + 2, s, cols, opts);
const RED = ['#ffc8c8', '#ff4a62', '#8f1230'];

/** Icons drawn on clear ground, by the name the game asks for them with (icons.js). */
export const CLEAR_ART = {
  strength: (x) => fist(x, C, C + 1, 1.3),
  agility: (x) => { wing(x, 18, 20, 1.02, -1); withXf(x, C + 5, C + 2, -0.08, 1.12, () => boot(x, 0, 0)); },
  stamina: (x) => {
    heart(x, C, C + 1, 1.5, '#ff9a8a', '#b0142a');
    const p = [[5, 24], [15, 24], [19, 14], [26, 34], [30, 24], [43, 24]];
    stroke(x, p, INK, 5.4);
    stroke(x, p, '#fff6c8', 2.8);
  },
  attack: (x) => { sword(x, C, C, 0.78, 1.36); star(x, 38, 10, 6, '#ffffff'); },
  defense: (x) => shield(x, C, C, 1.32, ['#8fe08a', '#1e6a34'], GOLD, () => draw(x, 'M-2.2 -11L2.2 -11L2.2 -4L9 -4L9 0.4L2.2 0.4L2.2 12L-2.2 12L-2.2 0.4L-9 0.4L-9 -4L-2.2 -4Z', tone(x, GILT, 12), INK, 1.4)),
  spirit: (x) => { glow(x, C, C, 23, '#6fd6ff', 0.75); withXf(x, C, C + 3, 0, 1.24, () => { for (const [k, c] of [[1, ['#c8f4ff', '#3a9ae0', '#1a3a9a']], [0.66, ['#ffffff', '#9fe8ff', '#4ab0ff']], [0.34, ['#ffffff', '#ffffff', '#dff8ff']]]) withXf(x, 0, 3 * (1 - k), 0, k, () => draw(x, 'M0 14C-13 12 -12 -2 -4 -8C-4 -2 -1 -2 -1 -2C-2 -10 2 -14 3 -18C6 -10 13 -4 11 5C10 11 5 14 0 14Z', tone(x, c, 16), k === 1 ? INK : null, 1.7)); }); },
  mining: (x) => {
    pickaxe(x, C + 1, C - 1, 0.62, 1.16);
    draw(x, 'M4 42L6 32L13 27L21 30L24 42Z', tone(x, ['#c8d0dc', '#7a8494', '#363e4c'], 12));
    for (const [a, b, r] of [[10, 35, 2.8], [17, 33, 2.2], [17, 39, 2]]) disc(x, a, b, r, tone(x, GILT, 3), INK, 1.1);
  },
  smithing: (x) => {
    anvil(x, C - 1, C + 10, 1.24);
    withXf(x, C + 5, 17, -1.05, 0.92, () => hammer(x, 0, 0, 0, 1));
    for (const [a, b, r] of [[9, 22, 4], [15, 13, 3.2], [5, 14, 2.4]]) star(x, a, b, r, '#ffd070');
  },
  fishing: (x) => {
    fish(x, C + 1, C + 9, 1.08, -0.5);
    inked(x, [[6, 42], [30, 4]], '#a8713f', 2.6);
    x.save(); x.strokeStyle = '#f4f8ff'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(30, 4); x.quadraticCurveTo(44, 10, 42, 22); x.stroke(); x.restore();
    ring(x, 12, 32, 2.6, '#d8a850', 1.8);
  },
  cooking: (x) => {
    for (const [px, d] of [[16, 1], [C, -1], [32, 1]]) for (const [c, w] of [[INK, 4.6], ['#f4f0ea', 2.4]]) { x.save(); x.strokeStyle = c; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(px, 17); x.bezierCurveTo(px + d * 4, 13, px - d * 4, 10, px, 5); x.stroke(); x.restore(); }
    for (const f of [-1, 1]) ring(x, C + f * 19, 28, 3, '#8a94a4', 2);
    draw(x, 'M6 24L42 24Q43 41 34 43L14 43Q5 41 6 24Z', tone(x, ['#aab4c4', '#535d6e', '#1f2632'], 20), INK, 2.2);
    oval(x, C, 23, 19, 5, tone(x, ['#ffd08a', '#e0782a', '#8a3410'], 8), INK, 2);
    for (const [a, b] of [[16, 22], [25, 24], [32, 22]]) disc(x, a, b, 2.2, '#ffe9a0', INK, 1);
  },
  woodcutting: (x) => {
    withXf(x, 13, 37, 0, 1, () => { box(x, -9, -8, 30, 13, tone(x, ['#c08a54', '#7a4a26', '#3a200e'], 12), INK, 2); oval(x, -9, -1.5, 4.4, 6.6, '#f0cc94', INK, 1.7); oval(x, -9, -1.5, 2.2, 3.4, '#d8a868', '#8a5a32', 1); });
    axe(x, C + 3, C - 4, 0.42, 1.16);
  },
  firemaking: (x) => { glow(x, C, C, 22, '#ff8a1e', 0.55); logs(x, 39); flame(x, C, 19, 1.2, true); },
  fletching: (x) => { for (const [a, c] of [[-0.45, '#3a9a3a'], [0.45, '#4a7ae0'], [0, '#d8402e']]) withXf(x, C, 44, a, 1, () => arrow(x, 0, -3, 0, -36, '#ffffff', c, 1.35)); draw(x, 'M16 35L32 35L31 41L17 41Z', tone(x, LEATHER, 9), INK, 1.8); },
  weaving: (x) => {
    withXf(x, 31, 15, 0.7, 1, () => { box(x, -1.4, -15, 2.8, 34, tone(x, PLATE, 16), INK, 1.4); disc(x, 0, -15, 2.4, tone(x, GILT, 3), INK, 1.2); });
    disc(x, 21, 26, 15.5, rad(x, 15, 19, 24, [[0, '#ffc8d8'], [0.45, '#f0587e'], [1, '#8a1a44']]), INK, 2.2);
    x.save(); x.beginPath(); x.arc(21, 26, 14.6, 0, TAU); x.clip();
    for (const [a, b, r] of [[4, 14, 19], [4, 14, 24], [4, 14, 29], [38, 42, 18], [38, 42, 23], [38, 42, 28]]) arc(x, a, b, r, 0, TAU, 'rgba(110,16,50,0.55)', 1.7);
    x.restore();
    x.save(); x.lineCap = 'round'; for (const [c, w] of [[INK, 4.6], ['#f0587e', 2.4]]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(27, 40); x.bezierCurveTo(33, 45, 36, 36, 43, 42); x.stroke(); } x.restore();
  },
  leatherworking: (x) => {
    draw(x, 'M13 4L18 9Q24 11 30 9L35 4L39 8L37 16L44 15L43 22L38 25L38 32L44 38L39 44L32 38Q28 40 26 45L22 45Q20 40 16 38L9 44L4 38L10 32L10 25L5 22L4 15L11 16L9 8Z', tone(x, ['#f4cc98', '#b0743e', '#5a341a'], 24), INK, 2.2);
    for (let i = 0; i < 6; i++) line(x, [[15 + i * 3.4, 32 - i * 3], [18 + i * 3.4, 34.5 - i * 3]], 2, '#fff2d8');
    withXf(x, 33, 15, 0.86, 1, () => { box(x, -1.5, -4, 3, 17, tone(x, PLATE, 9), INK, 1.4); draw(x, 'M-3.5 -4L-3 -14Q0 -17 3 -14L3.5 -4Z', tone(x, ['#ff9a7a', '#c22a2a', '#5e0d14'], 9), INK, 1.5); });
  },
  enchanting: (x) => {
    glow(x, 30, 16, 20, '#c27bff', 0.7);
    withXf(x, 21, 27, 0.78, 1.16, () => { draw(x, 'M-2 -13L2 -13L3 18L-3 18Z', tone(x, ['#d8b0ff', '#6a3fa0', '#2a1550'], 18), INK, 1.6); box(x, -3.8, 8, 7.6, 4.4, tone(x, GILT, 5), INK, 1.4); });
    star(x, 33, 14, 12.5, '#ffffff');
    for (const [a, b, r, c] of [[15, 9, 4.6, '#ffd6ff'], [42, 30, 4.6, '#c8a0ff'], [33, 38, 3, '#ffffff']]) star(x, a, b, r, c);
  },

  bag: (x) => pack(x, C, C - 1, 1.16),
  gear: (x) => helm(x, C, C + 1, 1.24, { eyes: '#ff5a4a' }),
  stats: (x) => {
    for (const [bx, h, c] of [[7, 13, ['#c8f0a0', '#5aa83a', '#22561a']], [18, 21, ['#ffe9a0', '#e8a83a', '#8a5614']], [29, 31, ['#ffb0a0', '#d8402e', '#6a1014']]]) box(x, bx, 40 - h, 9.5, h, tone(x, c, 26), INK, 2);
    draw(x, 'M4 40L44 40L44 44L4 44Z', tone(x, GILT, 16), INK, 1.8);
    star(x, 37, 7, 6, '#fff2b0');
  },
  quest: (x) => { scroll(x, C - 1, C, 1.12); withXf(x, 34, 33, 0, 1, () => { draw(x, 'M-6 4L-8 14L-3 11L0 15L3 11L8 14L6 4Z', tone(x, ['#ff9a8a', '#b8203a', '#5a0a1a'], 9), INK, 1.5); disc(x, 0, 0, 8.4, rad(x, -3, -3, 12, [[0, '#ffb0a8'], [0.45, '#e0304a'], [1, '#6a0a20']])); star(x, 0, 0, 5.4, '#ffe9a0'); }); },
  map: (x) => {
    for (const [d, c] of [['M4 11L17 6L17 38L4 43Z', ['#fff4d0', '#ecd29a', '#a8824c']], ['M17 6L31 11L31 43L17 38Z', ['#e8d09a', '#c8a468', '#7e5a30']], ['M31 11L44 6L44 38L31 43Z', ['#fff4d0', '#ecd29a', '#a8824c']]]) draw(x, d, tone(x, c, 26), INK, 1.9);
    x.save(); x.setLineDash([3.4, 2.8]); stroke(x, [[9, 34], [14, 26], [23, 30], [29, 20], [35, 19]], '#b8203a', 2.4); x.restore();
    for (const [c, w] of [[INK, 4.8], ['#ff4a4a', 2.6]]) { stroke(x, [[34, 13], [41, 20]], c, w); stroke(x, [[41, 13], [34, 20]], c, w); }
    draw(x, 'M8 17L11 11L14 17Z', '#5aa04a', INK, 1.2);
  },
  friends: (x) => { bust(x, 33, 22, 0.98, ['#8fc8ff', '#2f6ab8', '#142e60'], ['#ffd890', '#c8862a', '#6a3e0c']); bust(x, 17, 26, 1.12, ['#ff9a8a', '#c22a3a', '#5e0d1a'], ['#a8683a', '#5a3018', '#2a1408']); },
  rot: (x) => {
    turn(x, C, C, 17, Math.PI * 1.12, Math.PI * 1.78, '#ffd060', 4);
    turn(x, C, C, 17, Math.PI * 0.12, Math.PI * 0.78, '#ff6a5a', 4);
    draw(x, 'M13 19L18 19L20 16L28 16L30 19L35 19L35 31L13 31Z', tone(x, ['#e4ecf6', '#7c8898', '#363e4c'], 13), INK, 1.8);
    disc(x, C, 25, 5, rad(x, C - 1.5, 23, 7, [[0, '#ffffff'], [0.4, '#6fd6ff'], [1, '#174a80']]), INK, 1.5);
  },
  horseshoe: (x) => {
    draw(x, 'M9 43Q1 27 7 15Q13 3 24 3Q35 3 41 15Q47 27 39 43L30 41Q36 28 33 19Q30 12 24 12Q18 12 15 19Q12 28 18 41Z', tone(x, ['#ffffff', '#a8b4c4', '#4e5a6c'], 26), INK, 2.3);
    for (const [a, b] of [[9, 25], [10.5, 35], [12, 15], [20, 8], [39, 25], [37.5, 35], [36, 15], [28, 8]]) disc(x, a, b, 1.7, '#2a3040', null);
    for (const d of ['M7 40L19 38L18.5 44L9 46Z', 'M41 40L29 38L29.5 44L39 46Z']) draw(x, d, tone(x, GILT, 8), INK, 1.5);
  },
  cog: (x) => { cog(x, C, C, 14.5, GILT); disc(x, C, C, 7.4, '#2a160c', INK, 1.8); gem(x, C, C - 0.5, 0.42, ['#ffd0d0', '#e8304a', '#6a0a20']); },
  fs: (x) => {
    for (const [fx, fy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) withXf(x, C, C, 0, 1, () => { x.scale(fx, fy); draw(x, 'M-19 -19L-5 -19L-9.5 -14.5L-3.5 -8.5L-8.5 -3.5L-14.5 -9.5L-19 -5Z', tone(x, GILT, 20), INK, 2); });
  },
  snd: (x) => {
    draw(x, 'M5 17L13 17L24 7L24 41L13 31L5 31Z', tone(x, GILT, 20), INK, 2.2);
    draw(x, 'M5 17L13 17L13 31L5 31Z', tone(x, WOOD, 12), INK, 1.8);
    for (const [r, w] of [[8, 0.8], [14, 0.86], [20, 0.9]]) for (const [c, lw] of [[INK, 5.4], ['#ff8a6a', 3]]) arc(x, 24, C, r, -w, w, c, lw);
  },

  blade: (x) => { sword(x, C, C, 0.78, 1.4); star(x, 38, 10, 5, '#ffffff'); },
  dash: (x) => { for (const [y, l] of [[13, 13], [23, 10], [33, 13]]) { stroke(x, [[4, y], [4 + l, y]], INK, 5); line(x, [[4, y], [4 + l, y]], 2.6, '#bfeaff'); } withXf(x, C + 5, C + 1, 0.12, 1.2, () => boot(x, 0, 0)); },
  shield: (x) => shield(x, C, C, 1.34, ['#8fc4f4', '#23508e'], GOLD, () => star(x, 0, 0, 10, '#ffe9a0')),
  bolt: (x) => { glow(x, C, C, 22, '#6fd6ff', 0.6); draw(x, 'M29 3L10 27L21 27L16 45L38 19L27 19Z', lin(x, 10, 3, 38, 45, [[0, '#ffffff'], [0.45, '#8fe4ff'], [1, '#2a7ad8']]), INK, 2.3); },
  fury: (x) => { glow(x, C, C, 22, '#ff7a1e', 0.6); flame(x, C, C + 3, 1.42, true); },
  talk: (x) => { draw(x, 'M9 6L39 6Q45 6 45 12L45 27Q45 33 39 33L25 33L14 43L16 33L9 33Q3 33 3 27L3 12Q3 6 9 6Z', tone(x, ['#ffffff', '#f2ead8', '#c4b494'], 24), INK, 2.3); for (const dx of [14, C, 34]) disc(x, dx, 19.5, 3.4, tone(x, WOOD, 4), INK, 1.4); },

  potion: flaskArt(RED, { fill: 0.55 }, 1.02),
  manapotion: flaskArt(['#e0f8ff', '#4ab8ff', '#1a4aa8'], { fill: 0.6, neck: 4 }, 1.04),
  potion_medium: flaskArt(['#ffe0b0', '#ff8a2a', '#9a3a08'], { fill: 0.68, band: ['#ffb0a0', '#c8303a', '#5a0a18'] }, 1.08),
  potion_large: flaskArt(['#f0d0ff', '#a85ae8', '#4a1a8a'], { fill: 0.74, band: PLATE, neck: 6 }, 1.12),
  potion_great: (x) => { flask(x, C, C + 2, 1.12, ['#fff8d0', '#ffc83a', '#a86a0c'], { fill: 0.8, band: GILT, neck: 6, stars: true }); star(x, 41, 8, 5, '#fff2b0'); },
  warp: (x) => tomeGlyph(x, C, C, 1.16, ['#9ad8f4', '#2a6a9a', '#0e2c4a'], () => {
    glow(x, 0, 0, 13, '#7ef6ff', 0.9);
    ring(x, 0, 0, 8, '#aef8ff', 2.2);
    for (const a of [0, 2.1, 4.2]) arc(x, 0, 0, 4.4, a, a + 1.4, '#ffffff', 1.8);
  }),
};
