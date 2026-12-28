/**
 * Paintings for the skills that used to wear another skill's picture with a badge in the corner. Each is composed in
 * the 48 by 48 space of iconPaint.js and joins the rest of the set in skillIcons.js.
 */
import {
  arc, arrow, axe, banner, bolt, book, boot, bow, box, breastplate, burst, C, chalice, claws, cloud, cracks, cross, crown, disc, draw, drop, eagle, eye, faint, fang, feather, FEL, fist, flame, FROST, gem, GILT, glow, GOLD, golem, greathelm, halo, hammer, hand, heart, helm, hood, horn, hourglass, INK, inked, lantern, leaf, lily, lin, maw, moon, mountain, mushroom, orb, oval, paw, phoenix, PLATE, rad, rays, ring, rock, scales, shape, shard, shield, skull, slash, snowflake, spear, staff, star, stroke, sun, sword, tone, tornado, tower, turn, vial, whirl, wing, withXf, wolf,
} from './iconPaint.js';

const LIGHT = [[0, '#ffffff'], [0.5, '#fff2c0'], [1, '#e8b84a']];
const TAU = Math.PI * 2;
const BRASS = ['#ffe6b8', '#b8843a', '#4a2c0e'];
const around = (n, r, fn, off = -Math.PI / 2, cx = C, cy = C) => {
  for (let i = 0; i < n; i++) {
    const a = off + (i / n) * TAU;
    fn(cx + Math.cos(a) * r, cy + Math.sin(a) * r, a, i);
  }
};
const speed = (x, rows, color = 'rgba(255,255,255,0.6)', w = 2) => {
  for (const [x0, y, len] of rows) stroke(x, [[x0, y], [x0 + len, y]], color, w);
};
const ground = (x, y, color) => {
  stroke(x, [[6, y], [42, y]], INK, 5);
  stroke(x, [[6, y], [42, y]], color, 2.6);
};
const goldCross = (x, s = 0.42, dy = 0) => () => cross(x, 0, dy, s);

export const NEW_SKILL_ART = {
  /* warrior · trainer */
  charge: (x) => {
    speed(x, [[4, 13, 15], [3, 22, 11], [5, 31, 12], [4, 39, 18]], 'rgba(255,214,150,0.75)', 2.4);
    glow(x, 35, 25, 15, '#ff9a3a', 0.6);
    helm(x, 29, 25, 1.02, { rot: 0.32, eyes: '#ff5a2a' });
    slash(x, 18, 25, 26, -0.62, 0.62, 3.4, ['#ffffff', '#ffb347']);
  },
  shieldslam: (x) => {
    glow(x, C, 36, 18, '#8fd0ff', 0.8);
    rays(x, C, 38, 12, 20, 7, '#dff2ff', 2.2, Math.PI);
    cracks(x, C, 37, '#9fe0ff');
    withXf(x, C, 20, Math.PI + 0.16, 1, () => shield(x, 0, 0, 0.94, ['#9fc8f0', '#234a80']));
  },
  cleave: (x) => {
    glow(x, C, 30, 18, '#ff6a3a', 0.5);
    slash(x, C, 12, 25, 0.22, Math.PI - 0.22, 7.5, ['#ffffff', '#ff7a4a']);
    sword(x, 25, 17, Math.PI / 2 + 0.32, 0.98);
  },
  hurlaxe: (x) => {
    for (const [r, a] of [[19, 0.4], [19, 2.5], [19, 4.6]]) arc(x, C, C, r, a, a + 1.1, 'rgba(255,224,170,0.85)', 2.6);
    faint(x, 0.32, () => axe(x, C - 2, C + 1, -0.7, 0.95));
    axe(x, C, C, 0.72, 1.05);
    star(x, 38, 12, 4, '#ffffff');
  },
  rallyingcry: (x) => {
    glow(x, 27, 18, 18, '#ffd27a', 0.6);
    for (const r of [13, 18]) arc(x, 27, 18, r, -0.7, 0.75, '#ffe6a8', 2);
    banner(x, 22, 26, 1.05, ['#ff9a7a', '#d0342c', '#64101a'], () => heart(x, 3, -6, 0.42, '#fff2c0', '#ffc04a'));
  },

  /* warrior · tank */
  ironskin: (x) => {
    glow(x, C, C, 19, '#a8d4ff', 0.45);
    breastplate(x, C, C, 1.06, PLATE, ['#dfe9f6', '#7f93ad', '#36465c']);
    for (const [px, py] of [[-8, -7], [8, -7], [-8, 2], [8, 2]]) disc(x, C + px, C + py, 1.5, '#eef4fb', INK, 0.9);
  },
  stalwart: (x) => {
    arrow(x, 40, 6, 31, 17, '#d9dde4', '#d8402e', 0.8);
    arrow(x, 8, 5, 17, 16, '#d9dde4', '#d8402e', 0.8);
    shield(x, C, C + 3, 1.08, ['#a8d4ff', '#1f4a86'], GOLD, () => draw(x, 'M-6 -6L0 -9L6 -6L6 1Q5 6 0 9Q-5 6 -6 1Z', tone(x, GILT, 9), INK, 1.3));
    arrow(x, 42, 40, 34, 31, '#d9dde4', '#d8402e', 0.7);
  },
  unbreakable: (x) => {
    glow(x, C, C, 21, '#ffc860', 0.65);
    shield(x, C, C + 1, 1.12, ['#6f9ac8', '#1a3358'], GOLD, () => {
      const seam = [[[-9, -11], [-3, -4], [-6, 3], [0, 12]], [[-3, -4], [6, -6], [10, -12]], [[-6, 3], [-11, 5]], [[6, -6], [9, 3]]];
      for (const s of seam) stroke(x, s, '#5a3204', 3.6);
      for (const s of seam) stroke(x, s, '#ffe07a', 1.8);
    });
  },
  retaliation: (x) => {
    turn(x, C, C, 18.5, Math.PI * 1.08, Math.PI * 1.82, '#ff9a5a', 2.6);
    shield(x, C - 5, C + 4, 0.86, ['#9fc8f0', '#234a80']);
    sword(x, C + 7, C + 2, 0.78, 0.92);
    star(x, 38, 12, 4, '#ffffff');
  },
  bedrock: (x) => {
    mountain(x, C, 17, 0.86);
    for (const [y, a, b] of [[30, '#a8b2c2', '#5a6474'], [36, '#8a705a', '#46342a'], [42, '#5d5a72', '#262436']]) {
      draw(x, `M5 ${y - 3}L14 ${y - 4}L25 ${y - 2.6}L36 ${y - 4}L43 ${y - 3}L43 ${y + 3}L5 ${y + 3}Z`, tone(x, [a, b], 14), INK, 1.5);
    }
  },
  vengefulguard: (x) => {
    glow(x, C, C - 4, 19, '#ff7a2a', 0.65);
    for (const [fx, s] of [[11, 0.5], [37, 0.5], [C, 0.7]]) flame(x, fx, fx === C ? 14 : 19, s);
    shield(x, C, C + 5, 0.98, ['#7fb0e0', '#1d3a66'], GOLD, () => { for (const e of [-1, 1]) draw(x, e < 0 ? 'M-9 -6L-2 -2L-7 0Z' : 'M9 -6L2 -2L7 0Z', '#ffcf5a', INK, 1); draw(x, 'M-6 5L-3 3L0 5L3 3L6 5L0 8Z', '#ffcf5a', INK, 1); });
  },
  titansguard: (x) => {
    glow(x, C, C, 23, '#ffd98a', 0.75);
    rays(x, C, C, 15, 23, 14, 'rgba(255,232,170,0.75)', 2);
    tower(x, 11, 32, 0.72);
    tower(x, 37, 32, 0.72);
    greathelm(x, C, C + 1, 1.16, { crest: ['#ffb08a', '#d83a2a', '#6a1014'], eyes: '#ffe070' });
  },

  /* warrior · fury */
  keenedge: (x) => {
    glow(x, 31, 17, 15, '#ffd0b0', 0.6);
    withXf(x, C, C, 0.78, 1, () => {
      draw(x, 'M-8 26L-8 -12L0 -25L8 -12L8 26Z', tone(x, ['#ffffff', '#cfd8e2', '#626d7c'], 18));
      draw(x, 'M0 -25L8 -12L8 26L3 26L3 -12Z', 'rgba(255,255,255,0.65)', null);
      stroke(x, [[-3, -10], [-3, 24]], 'rgba(40,46,60,0.5)', 1.6);
    });
    star(x, 33, 12, 8, '#ffffff');
    star(x, 38, 25, 4, '#ffe0a0');
  },
  ferocity: (x) => {
    glow(x, C, C, 20, '#ff4a2a', 0.5);
    maw(x, C, C, 1.08);
  },
  berserker: (x) => {
    glow(x, C, C + 3, 20, '#ff2a1a', 0.7);
    helm(x, C, C, 1.12, { cols: ['#9a8a96', '#4a3c4a', '#1c141e'], trim: ['#ff9a8a', '#a8242a', '#480a12'], eyes: '#ff3a2a' });
    drop(x, 36, 38, 0.3, '#ff6a5a', '#7a0a12');
  },
  bloodthirst: (x) => {
    glow(x, C, 32, 14, '#ff2a3a', 0.6);
    for (const [fx, r] of [[13, 0.1], [35, -0.1]]) fang(x, fx, 18, 1, r);
    drop(x, 12, 40, 0.34, '#ff6a5a', '#7a0a12');
    drop(x, 36, 40, 0.34, '#ff6a5a', '#7a0a12');
    heart(x, C, 30, 0.82, '#ff8a7a', '#980f1e');
  },
  unrelenting: (x) => {
    sword(x, C, C, 0, 0.78);
    turn(x, C, C, 17, -0.35, Math.PI * 0.86, '#ffb347', 3);
    turn(x, C, C, 17, Math.PI - 0.35, Math.PI * 1.86, '#ffb347', 3);
  },
  ragingblood: (x) => {
    flame(x, C, C + 2, 1.24);
    drop(x, C, C + 8, 0.82, '#ff7a6a', '#7a0612');
    for (const [bx, by, r] of [[C - 4, C + 9, 1.6], [C + 3, C + 12, 1.2], [C + 1, C + 5, 1]]) disc(x, bx, by, r, 'rgba(255,220,210,0.7)', null);
  },
  avatarofrage: (x) => {
    glow(x, C, C, 23, '#ff3a1a', 0.8);
    for (const [fx, s] of [[8, 0.62], [40, 0.62], [15, 0.84], [33, 0.84], [C, 1]]) flame(x, fx, 17, s);
    withXf(x, C, C + 6, 0, 1.02, () => {
      for (const f of [-1, 1]) { x.save(); x.scale(f, 1); draw(x, 'M6 -8Q18 -8 17 -22Q9 -18 3 -11Z', tone(x, ['#f4e2c8', '#7a5a48', '#2a1812'], 14)); x.restore(); }
      draw(x, 'M-12 -7Q0 -15 12 -7L11 5L5 15L-5 15L-11 5Z', tone(x, ['#ff8a6a', '#a81c1c', '#3e060c']));
      for (const f of [-1, 1]) { glow(x, f * 5, -1, 7, '#ffd24a', 0.9); draw(x, f < 0 ? 'M-10 -4L-2 0L-6 3Z' : 'M10 -4L2 0L6 3Z', '#ffe98a', INK, 1); }
      draw(x, 'M-6 8L6 8L4 12L2 9.5L0 12L-2 9.5L-4 12Z', '#fff6dc', INK, 0.9);
    });
  },

  /* warrior · barbarian */
  brawn: (x) => {
    glow(x, C, C, 18, '#ffc060', 0.5);
    fist(x, C, C + 1, 1.22);
  },
  crushingblows: (x) => {
    glow(x, 17, 34, 15, '#ffb040', 0.8);
    rays(x, 16, 35, 9, 17, 9, '#ffe2a0', 2.4, 0.2);
    hammer(x, 27, 20, -2.36, 1.12);
    for (const [a, b, r] of [[8, 24, 3], [30, 42, 3.4], [6, 42, 2.6]]) rock(x, a, b, r);
  },
  warlord: (x) => {
    spear(x, C, C + 2, 0.72, 0.98);
    spear(x, C, C + 2, -0.72, 0.98);
    helm(x, C, C + 5, 0.86, { cols: ['#e8b88a', '#94603a', '#40240f'] });
    crown(x, C, 11, 0.62);
  },
  colossus: (x) => {
    glow(x, C, C, 19, '#ffb040', 0.4);
    golem(x, C, C + 1, 1.18);
  },
  primal: (x) => {
    for (const [r, k] of [[-0.62, 0.9], [0.62, 0.9], [-0.28, 1.05], [0.28, 1.05], [0, 1.1]]) withXf(x, C, 23, r, k, () => feather(x, 0, -11, 0.7, 0.05, r ? ['#ffd0a0', '#d8602a', '#5e1c0c'] : ['#ffffff', '#f0d8a8', '#9a6a30']));
    draw(x, 'M12 19Q24 12 36 19L34 32Q30 42 24 44Q18 42 14 32Z', tone(x, ['#e8b078', '#96562c', '#40200e'], 18));
    for (const f of [-1, 1]) { oval(x, C + f * 5.5, 27, 3.2, 2.2, '#ffe9a0', INK, 1.4, f * 0.2); stroke(x, [[C + f * 11, 33], [C + f * 6, 35]], '#ff5a3a', 2.2); }
    stroke(x, [[C, 18], [C, 32]], '#ff5a3a', 2.4);
    draw(x, 'M19 37L29 37L27 40L24 38L21 40Z', '#fff6dc', INK, 1);
  },
  wartorn: (x) => {
    shield(x, C, C + 1, 1.1, ['#b48a5e', '#44290f'], [[0, '#e8e0d0'], [1, '#6a6258']]);
    for (const [a, b] of [[[12, 18], [22, 27]], [[29, 12], [35, 25]], [[17, 33], [27, 37]]]) { stroke(x, [a, b], INK, 4.4); stroke(x, [a, b], '#e8c08a', 1.7); }
    withXf(x, 32, 31, -0.5, 1, () => { stroke(x, [[-8, 0], [8, 0]], '#ff6a4a', 2.2); for (const k of [-6, -2, 2, 6]) stroke(x, [[k, -3], [k, 3]], '#fff0d8', 1.6); });
    draw(x, 'M37 6L44 5L40 14L36 15Z', 'rgba(16,8,6,0.95)', null);
  },
  worldsplitter: (x) => {
    glow(x, C, 34, 20, '#ff6a1a', 0.85);
    draw(x, 'M4 32L18 28L22 33L20 44L4 44Z', tone(x, ['#b89a78', '#6a4a34', '#2e1c12'], 14));
    draw(x, 'M44 32L30 28L27 33L30 44L44 44Z', tone(x, ['#b89a78', '#6a4a34', '#2e1c12'], 14));
    draw(x, 'M22 29L27 29L25 35L28 40L25 45L22 40L24 35Z', lin(x, 0, 28, 0, 45, [[0, '#ffffff'], [0.4, '#ffe070'], [1, '#ff5a1a']]), INK, 1.2);
    axe(x, C, 19, Math.PI - 0.06, 1.06);
    for (const [a, b, r] of [[10, 22, 2.8], [39, 20, 3.2]]) rock(x, a, b, r);
  },

  /* ranger · trainer */
  disengage: (x) => {
    turn(x, 27, 30, 17, -0.15, -Math.PI * 0.86, '#cfe9a8', 3);
    withXf(x, 28, 29, -0.35, 0.96, () => boot(x, 0, 0));
    snowflake(x, 10, 39, 5.5);
  },
  callofthewild: (x) => {
    glow(x, 34, 14, 16, '#ffd27a', 0.7);
    for (const r of [9, 14]) arc(x, 33, 13, r, -1.5, 0.35, '#ffe9b0', 2.2);
    horn(x, C - 2, C + 3, 1.06);
    paw(x, 37, 38, 0.52);
  },
  venomburst: (x) => {
    burst(x, C, C, 20, 9, ['#f6ffd8', '#a8ec5a', '#3a8a22']);
    around(6, 17, (px, py, a) => withXf(x, px, py, a + Math.PI / 2, 1, () => drop(x, 0, 0, 0.26, '#e0ffb0', '#3a8a22')), 0.3);
    skull(x, C, C + 1, 0.62, '#dcf4c0');
  },
  rainofarrows: (x) => {
    cloud(x, C, 12, 1.05, '#dfe6d0', '#5a6a4a');
    for (const [ax, y0, y1] of [[11, 18, 34], [20, 23, 43], [29, 17, 36], [38, 21, 41]]) arrow(x, ax + 2.4, y0, ax, y1, '#ffffff', '#7dbe4a', 0.8);
  },
  multishot: (x) => {
    withXf(x, 11, C, 0, 1, () => bow(x, 0, 0, 1.05));
    for (const a of [-0.62, 0.62, -0.31, 0.31, 0]) arrow(x, 11, C, 11 + Math.cos(a) * 30, C + Math.sin(a) * 30, '#ffffff', '#7dbe4a', 0.72);
  },

  /* ranger · companion */
  beastlore: (x) => {
    glow(x, C, C - 2, 18, '#ffe0a0', 0.5);
    book(x, C, C + 5, 1.08, ['#8ab05a', '#3e6a2a', '#182e10']);
    paw(x, 15, C + 4, 0.52, '#8a5a32');
    for (const y of [20, 25, 30]) stroke(x, [[29, y + 1.5], [39, y - 1]], 'rgba(80,50,30,0.6)', 1.5);
    star(x, C, 9, 4, '#fff2b8');
  },
  thickfur: (x) => {
    draw(x, 'M9 12Q12 6 17 10L24 8L31 10Q36 6 39 12L42 20L38 23L41 31L36 32L36 42L31 38L28 44L24 39L20 44L17 38L12 42L12 32L7 31L10 23L6 20Z', tone(x, ['#e8ddc8', '#9a826a', '#463528'], 20));
    draw(x, 'M16 14L24 12L32 14L33 25L30 34L24 36L18 34L15 25Z', tone(x, ['#fffaf0', '#d8c6aa', '#8a745a'], 14), INK, 1.4);
    for (const [a, b] of [[19, 18], [26, 17], [22, 24], [29, 24], [20, 30], [27, 30]]) stroke(x, [[a, b], [a + 1, b + 4]], 'rgba(90,64,40,0.6)', 1.5);
  },
  packleader: (x) => {
    faint(x, 0.92, () => { wolf(x, 12, 32, 0.56); });
    withXf(x, 37, 32, 0, 1, () => { x.scale(-1, 1); wolf(x, 0, 0, 0.56); });
    glow(x, C, 20, 16, '#ffd27a', 0.6);
    wolf(x, C - 1, 23, 0.98);
    star(x, 38, 10, 4.5, '#fff2b8');
  },
  loyalcompanion: (x) => {
    ring(x, C, 17, 16, '#a8502e', 6.4, 9);
    for (let i = 0; i < 7; i++) { const a = 0.2 + (i / 6) * (Math.PI - 0.4); disc(x, C + Math.cos(a) * 16, 17 + Math.sin(a) * 9, 1.4, '#ffe08a', INK, 0.8); }
    ring(x, C, 28, 3, '#ffe08a', 1.6);
    heart(x, C, 36, 0.78, '#fff0b0', '#d8902a');
  },
  feralbond: (x) => {
    glow(x, C, C, 18, '#ff6a3a', 0.45);
    paw(x, C - 2, C + 3, 1.6, '#8a5a3a');
    claws(x, 30, 21, 0.86, 0.5);
  },
  kinship: (x) => {
    glow(x, C, 28, 17, '#ffd890', 0.6);
    hand(x, 17, 27, 0.98, 0.5);
    withXf(x, 34, 27, -0.4, 1, () => paw(x, 0, 0, 1.15, '#b08a62'));
    heart(x, C + 1, 10, 0.42, '#ffb08a', '#c8402a');
  },
  wildhunt: (x) => {
    glow(x, 30, 18, 20, '#ff5a3a', 0.7);
    disc(x, 30, 18, 14, rad(x, 26, 13, 20, [[0, '#fff0d8'], [0.5, '#ff9a5a'], [1, '#a82a1a']]));
    wolf(x, 21, 29, 1.02, true);
    glow(x, 25, 24, 4, '#ffea70', 0.9);
  },

  /* ranger · poison */
  envenom: (x) => {
    withXf(x, 21, 21, Math.PI * 0.75, 1, () => draw(x, 'M0 -21Q9 -7 9 6L3 2L3 14L-3 14L-3 2L-9 6Q-9 -7 0 -21Z', tone(x, ['#f6ffd8', '#9adf5a', '#2c6a1c'], 18)));
    drop(x, 38, 41, 0.36, '#e0ffb0', '#3a8a22');
    drop(x, 29, 43, 0.22, '#e0ffb0', '#3a8a22');
    star(x, 25, 17, 3.4, '#ffffff');
  },
  noxious: (x) => {
    for (const [px, d] of [[14, 1], [C + 1, -1], [35, 1]]) arc(x, px, 11, 4.5, d > 0 ? -1.4 : 1.7, d > 0 ? 1.7 : 4.8, 'rgba(200,255,150,0.85)', 2.6);
    mushroom(x, 33, 30, 0.82);
    mushroom(x, 17, 28, 1.02);
    mushroom(x, 27, 38, 0.52, ['#e6ffb8', '#7fcf3c', '#285a16']);
    ground(x, 44, '#6fae3a');
  },
  virulence: (x) => {
    glow(x, C, C, 20, '#a8ff5a', 0.5);
    around(9, 12, (px, py, a) => { const e = [C + Math.cos(a) * 18.5, C + Math.sin(a) * 18.5]; inked(x, [[px, py], e], '#8fd84a', 2.2); disc(x, e[0], e[1], 2.4, tone(x, FEL, 3), INK, 1.1); });
    disc(x, C, C, 12, rad(x, C - 4, C - 5, 18, [[0, '#f4ffd8'], [0.4, '#9fe35a'], [1, '#2c6a1c']]));
    for (const [a, b, r] of [[C - 4, C + 3, 2.6], [C + 5, C - 1, 2.2], [C, C - 6, 1.8], [C + 2, C + 7, 1.6]]) disc(x, a, b, r, '#2c5a1a', INK, 0.9);
  },
  paralytic: (x) => {
    glow(x, C, C, 18, '#8fe8d0', 0.4);
    for (const f of [-1, 1]) for (const [a, b, c, d] of [[7, -5, 18, -16], [8, -1, 21, -5], [8, 3, 20, 9], [6, 7, 14, 19]]) inked(x, [[C + f * 4, C + b * 0.5], [C + f * (a + 5), C + b - 5], [C + f * c, C + d]], '#9fd86a', 2.2);
    disc(x, C, C + 6, 8.5, tone(x, ['#e6ffb8', '#5fa83a', '#173c12'], 10));
    disc(x, C, C - 5, 5.5, tone(x, ['#e6ffb8', '#5fa83a', '#173c12'], 7));
    draw(x, `M${C - 3} ${C + 2}L${C + 3} ${C + 2}L${C - 3} ${C + 10}L${C + 3} ${C + 10}Z`, '#d8fff4', INK, 1);
    for (const e of [-2.2, 2.2]) disc(x, C + e, C - 6, 1.3, '#fff6a0', INK, 0.7);
  },
  pandemic: (x) => {
    cloud(x, C, 32, 1.3, '#c4f088', '#2f6a22');
    skull(x, 12, 26, 0.56, '#d8f0c0');
    skull(x, 36, 26, 0.56, '#d8f0c0');
    skull(x, C, 20, 0.84, '#e8ffd0');
  },
  antidote: (x) => {
    glow(x, C, C + 5, 17, '#a8f4ff', 0.6);
    vial(x, C - 1, C + 3, 1.16, ['#d8fbff', '#3aa8c8']);
    withXf(x, C - 1, 31, 0, 0.36, () => cross(x, 0, 0, 1, '#ffffff'));
    leaf(x, 37, 14, 0.66, 0.7);
    leaf(x, 40, 25, 0.44, 1.3);
  },
  blightstorm: (x) => {
    glow(x, C, C, 22, '#8fe35a', 0.6);
    tornado(x, C + 1, C, 1.14, ['#eaffc8', '#86cc48', '#1f4c16']);
    skull(x, C - 1, 17, 0.5, '#e8ffd0');
    for (const [a, b] of [[8, 34], [40, 33], [35, 42]]) drop(x, a, b, 0.24, '#e0ffb0', '#3a8a22');
  },

  /* ranger · sniper */
  steadyhand: (x) => {
    stroke(x, [[33, 4], [16, 24], [33, 44]], '#f4ead0', 1.6);
    arrow(x, 4, C, 44, C, '#ffffff', '#d8402e', 1);
    withXf(x, 17, C + 1, 1.35, 0.9, () => fist(x, 0, 0, 0.9));
  },
  sharpsight: (x) => {
    glow(x, C, C, 17, '#ffe27a', 0.6);
    rays(x, C, C, 17, 22, 12, 'rgba(255,236,170,0.8)', 1.8);
    eye(x, C, C, 1.18, '#ff9a2a');
    star(x, 31, 16, 7, '#ffffff');
  },
  eagleeye: (x) => {
    glow(x, C, C - 2, 19, '#ffe6b0', 0.4);
    eagle(x, C - 1, C, 1.18);
  },
  piercingshots: (x) => {
    for (const px of [16, 28]) { oval(x, px, C, 5.5, 15, tone(x, ['#c89a6a', '#7a4e2a', '#38200e'], 14), INK, 1.8); oval(x, px, C, 2.6, 6, '#1a0e08', '#ffcf7a', 1.4); }
    arrow(x, 4, C, 43, C, '#ffffff', '#d8402e', 1.05);
    star(x, 43, C, 4.4, '#ffffff');
  },
  lethality: (x) => {
    glow(x, C, C, 17, '#ff3a2a', 0.5);
    skull(x, C, C + 1, 1.18);
    arrow(x, 4, 8, 43, 34, '#ffd0c0', '#d8402e', 1.02);
  },
  fieldcraft: (x) => {
    moon(x, 38, 10, 4.5);
    draw(x, 'M6 36L22 9L38 36Z', tone(x, ['#d8c08a', '#8f7440', '#40320f'], 18));
    draw(x, 'M22 9L30 36L15 36Z', '#2a1c0c', INK, 1.4);
    draw(x, 'M22 9L15 36L8 36Z', tone(x, ['#f0dca8', '#a88a4e'], 14), INK, 1.4);
    ground(x, 38, '#7a9a4a');
    glow(x, 38, 33, 10, '#ff9a3a', 0.9);
    flame(x, 38, 33, 0.42);
    for (const f of [-0.45, 0.45]) withXf(x, 38, 41, f, 1, () => box(x, -6, -1.2, 12, 2.4, '#8a5a32', INK, 1));
  },
  heartseeker: (x) => {
    glow(x, C, C, 21, '#ff5a6a', 0.7);
    heart(x, C, C + 1, 1.36, '#ff9aa0', '#a8142a');
    arrow(x, 5, 41, 42, 7, '#fff2b8', '#ffd24a', 1.1);
    star(x, 42, 7, 5, '#ffffff');
  },

  /* mage · trainer */
  blink: (x) => {
    glow(x, 34, 21, 17, '#a8d8ff', 0.8);
    faint(x, 0.35, () => hood(x, 12, C + 4, 0.8, ['#c8d8ff', '#4a5a9a'], null));
    for (const [y, l] of [[14, 12], [22, 16], [31, 13]]) stroke(x, [[14, y], [14 + l, y]], '#d8efff', 2);
    hood(x, 33, C + 4, 0.92, ['#7fb0ff', '#22286a'], '#eaffff');
    star(x, 13, 10, 5, '#ffffff');
    star(x, 41, 9, 3.6, '#ffffff');
  },
  inferno: (x) => {
    glow(x, C, 30, 23, '#ff6a1a', 0.8);
    ring(x, C, 34, 18, '#ff8a2a', 3, 7.5);
    for (const [fx, fy, s] of [[9, 25, 0.62], [39, 25, 0.62], [17, 20, 0.86], [31, 20, 0.86]]) flame(x, fx, fy, s);
    flame(x, C, 27, 1.02, true);
    for (const [fx, s] of [[13, 0.4], [C, 0.46], [35, 0.4]]) flame(x, fx, fx === C ? 40 : 37, s);
  },
  blizzard: (x) => {
    cloud(x, C, 13, 1.16, '#eef8ff', '#5a86b8');
    for (const [sx, sy, r] of [[12, 30, 0.2], [24, 35, 0.2], [36, 29, 0.2]]) shard(x, sx, sy, 3, 7.5, Math.PI + r);
    for (const [a, b, r] of [[18, 25, 4], [31, 24, 4], [9, 42, 3.4], [36, 42, 4]]) snowflake(x, a, b, r);
  },
  stormcall: (x) => {
    glow(x, C, 14, 18, '#8fc8ff', 0.7);
    bolt(x, [[9, 5], [14, 13], [10, 17], [17, 27]]);
    bolt(x, [[40, 4], [34, 12], [39, 17], [31, 26]]);
    bolt(x, [[C, 2], [21, 8], [27, 11], [C, 17]]);
    hand(x, C + 1, 32, 1.02, 0, ['#dff0ff', '#86a8e0', '#33427e']);
  },
  arcanemissiles: (x) => {
    for (const [px, py, r] of [[33, 10, 5], [39, 25, 6], [29, 38, 5]]) {
      for (const [k, w] of [[-3, 1.6], [0, 3.4], [3, 1.6]]) stroke(x, [[px - 24, py + 5 + k], [px - 4, py + k * 0.5]], 'rgba(214,160,255,0.7)', w);
      orb(x, px, py, r, ['#ffffff', '#d08aff', '#5a1ab0']);
    }
  },

  /* mage · fire */
  searing: (x) => {
    for (const [px, d] of [[12, 1], [C, -1], [36, 1]]) for (const [col, w] of [[INK, 5], ['#ffb04a', 2.8]]) {
      x.save(); x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(px, 45); x.bezierCurveTo(px + d * 7, 40, px - d * 7, 36, px, 31); x.stroke(); x.restore();
    }
    sun(x, C, 19, 0.92, ['#ffffff', '#ffc04a', '#e84a1a']);
  },
  pyromania: (x) => {
    glow(x, C, 14, 18, '#ff8a2a', 0.8);
    for (const [fx, fy, s] of [[15, 13, 0.4], [21, 8, 0.5], [28, 8, 0.5], [35, 14, 0.4]]) flame(x, fx, fy, s);
    hand(x, C + 1, 32, 1.04, 0, ['#ffd8a8', '#d8703a', '#6a2410']);
  },
  combustion: (x) => {
    burst(x, C, C, 22, 11);
    around(6, 18, (px, py, a, i) => { if (i % 2) rock(x, px, py, 2.8); }, 0.4);
  },
  phoenixheart: (x) => phoenix(x, C, C + 1, 1.14),
  wildfire: (x) => {
    glow(x, C, 28, 22, '#ff7a1a', 0.8);
    for (const [px, s] of [[11, 0.9], [C, 1.12], [37, 0.9]]) withXf(x, px, 27, 0, s, () => {
      box(x, -1.6, 6, 3.2, 9, '#3a1a10', INK, 1.2);
      draw(x, 'M0 -19L7 -8L4 -8L10 1L6 1L12 9L-12 9L-6 1L-10 1L-4 -8L-7 -8Z', tone(x, ['#6a3a2a', '#2c1410'], 14), '#ff9a3a', 1.6);
    });
    for (const [fx, fy, s] of [[17, 32, 0.6], [31, 32, 0.6], [6, 34, 0.42], [42, 34, 0.42], [C, 36, 0.52]]) flame(x, fx, fy, s, true);
  },
  emberward: (x) => {
    glow(x, C, C, 21, '#ff8a2a', 0.6);
    shield(x, C, C + 1, 1.12, ['#ffb060', '#8a1e10'], [[0, '#ffe8a0'], [0.5, '#e87a2a'], [1, '#6a1a0a']], () => flame(x, 0, 0, 0.72, true));
  },
  cataclysm: (x) => {
    glow(x, C, 40, 20, '#ff5a1a', 0.8);
    for (const [mx, my, r, l] of [[13, 19, 5, 15], [35, 16, 5.5, 14], [C, 29, 8, 24]]) {
      for (const [k, w, col] of [[-2, 5.5, 'rgba(255,90,30,0.85)'], [0, 3, 'rgba(255,214,100,0.95)']]) stroke(x, [[mx + l * 0.62 + k * 0.4, my - l], [mx + 1, my - r * 0.5]], col, w * (r / 6));
      rock(x, mx, my, r);
    }
    cracks(x, C, 42, '#ffb040');
  },

  /* mage · ice */
  wintersbite: (x) => {
    glow(x, C, C, 18, '#9fe0ff', 0.5);
    draw(x, 'M5 6L43 6L42 15L6 15Z', tone(x, ['#d8f2ff', '#5a9ac8', '#1e4a78'], 14));
    draw(x, 'M6 42L42 42L41 33L7 33Z', tone(x, ['#d8f2ff', '#5a9ac8', '#1e4a78'], 14));
    for (const [tx, h] of [[11, 15], [20, 9], [28, 9], [37, 15]]) shard(x, tx, 13 + h / 2, 3.6, h / 2 + 2, Math.PI);
    for (const [tx, h] of [[15.5, 11], [24, 8], [32.5, 11]]) shard(x, tx, 35 - h / 2, 3.2, h / 2 + 2, 0);
  },
  frostfocus: (x) => {
    ring(x, C, C, 18, '#bfeaff', 2);
    around(6, 18, (px, py) => star(x, px, py, 3, '#ffffff'));
    glow(x, C, C, 16, '#7fd0ff', 0.7);
    gem(x, C, C + 1, 0.92, FROST);
  },
  shatter: (x) => {
    glow(x, C, C, 18, '#d8f6ff', 0.8);
    for (const [px, py, r, s] of [[12, 13, -0.7, 1], [35, 12, 0.7, 1], [11, 35, -2.3, 0.9], [37, 35, 2.4, 0.9]]) withXf(x, px, py, r, s, () => draw(x, 'M-6 6L-4 -5L2 -9L6 -2L4 7Z', tone(x, FROST, 9)));
    draw(x, 'M17 18L25 15L32 20L31 30L23 33L16 28Z', tone(x, FROST, 14));
    for (const l of [[[24, 24], [17, 18]], [[24, 24], [32, 20]], [[24, 24], [23, 33]], [[24, 24], [31, 29]], [[24, 24], [16, 27]]]) stroke(x, l, '#1c4a78', 1.5);
    star(x, C, C, 6.5, '#ffffff');
  },
  icebarrier: (x) => {
    glow(x, C, C + 4, 19, '#9fe0ff', 0.6);
    for (const [sx, h, r] of [[7, 13, -0.24], [41, 13, 0.24], [14, 17, -0.12], [34, 17, 0.12], [C, 20, 0]]) shard(x, sx, C + 2, 5.6, h, r);
    stroke(x, [[4, 43], [44, 43]], '#dff6ff', 2.4);
  },
  permafrost: (x) => {
    draw(x, 'M4 17Q12 13 20 16Q30 19 44 14L44 44L4 44Z', tone(x, ['#bfe8ff', '#4a90c8', '#133a66'], 22));
    draw(x, 'M4 17Q12 13 20 16Q30 19 44 14L44 20Q30 25 20 21Q12 19 4 22Z', '#ffffff', INK, 1.4);
    faint(x, 0.85, () => skull(x, C, 33, 0.68, '#a8cce4'));
    for (const l of [[[9, 25], [13, 32], [10, 38]], [[39, 24], [35, 31], [40, 37]]]) stroke(x, l, 'rgba(230,250,255,0.8)', 1.5);
    snowflake(x, 13, 8, 4);
    snowflake(x, 34, 7, 4.6);
  },
  glacialskin: (x) => {
    glow(x, C, C, 20, '#9fe0ff', 0.6);
    breastplate(x, C, C, 1.08, FROST, ['#ffffff', '#c8f0ff', '#5aa8d8'], () => snowflake(x, 0, 0, 6));
    for (const [sx, r] of [[8, -0.7], [40, 0.7]]) shard(x, sx, 13, 2.8, 7, r);
  },
  absolutezero: (x) => {
    glow(x, C, C, 23, '#e8fbff', 0.9);
    around(8, 17, (px, py, a, i) => shard(x, px, py, i % 2 ? 2.4 : 3.6, i % 2 ? 5 : 8, a + Math.PI / 2));
    disc(x, C, C, 11, rad(x, C - 3, C - 4, 16, [[0, '#ffffff'], [0.4, '#a8e4ff'], [1, '#1c4a8a']]));
    snowflake(x, C, C, 8.5, '#ffffff');
  },

  /* mage · lightning */
  quickcast: (x) => {
    hourglass(x, C - 4, C, 0.98, ['#eaffff', '#4ab8ff'], -0.12);
    bolt(x, [[42, 5], [32, 20], [38, 22], [28, 43]], '#fff2a0');
  },
  voltage: (x) => {
    for (const [px, f] of [[8, 1], [40, -1]]) {
      box(x, px - 4, 26, 8, 17, tone(x, ['#ffd8a0', '#b8703a', '#4a240e'], 12));
      for (const y of [30, 34, 38]) stroke(x, [[px - 4, y], [px + 4, y]], 'rgba(40,16,6,0.6)', 1.4);
      orb(x, px, 20, 6, ['#ffffff', '#8fd8ff', '#2a4ab8']);
      void f;
    }
    bolt(x, [[13, 19], [19, 13], [22, 22], [28, 15], [35, 21]]);
    bolt(x, [[13, 23], [20, 28], [25, 23], [35, 26]], '#c8b0ff');
  },
  conductor: (x) => {
    bolt(x, [[33, 2], [27, 7], [31, 9], [25, 13]]);
    staff(x, C, C + 5, 0, 1.02, ['#ffffff', '#ffe27a', '#c87a1a'], BRASS);
    for (const [y, r] of [[21, 6], [27, 6], [33, 6]]) ring(x, C, y, r, '#8fe8ff', 1.8, 2.4);
    bolt(x, [[18, 13], [11, 17], [13, 21], [5, 27]]);
    bolt(x, [[30, 13], [37, 18], [35, 22], [43, 29]]);
  },
  surge: (x) => {
    glow(x, C, C, 20, '#7a8aff', 0.6);
    whirl(x, C, C, 18, '#8fb0ff', '#ffffff');
    gem(x, C, C, 0.78, ['#ffffff', '#ffe05a', '#d8801a']);
    bolt(x, [[27, 13], [21, 23], [26, 24], [21, 34]], '#ffffff');
  },
  stormborn: (x) => {
    cloud(x, C, 12, 1.1, '#c4cee6', '#3a4468');
    for (const [a, b] of [[7, 20], [41, 20]]) bolt(x, [[a, b], [a + (a < C ? 4 : -4), b + 8], [a, b + 10], [a + (a < C ? 3 : -3), b + 20]]);
    hood(x, C, C + 8, 0.98, ['#7f9af0', '#1a2058'], '#c8ffff');
    glow(x, C, C + 7, 8, '#8fe8ff', 0.7);
  },
  grounding: (x) => {
    bolt(x, [[28, 3], [20, 13], [26, 15], [C, 26]]);
    draw(x, 'M6 28L42 28L40 34L8 34Z', tone(x, ['#c8a078', '#6e4e34', '#2e1e12'], 14));
    for (const r of [[[C, 34], [C, 45]], [[C - 6, 34], [14, 40], [12, 45]], [[C + 6, 34], [34, 40], [36, 45]]]) inked(x, r, '#8fe8ff', 2);
    glow(x, C, 29, 15, '#8fe8ff', 0.7);
    rays(x, C, 28, 5, 11, 7, '#eaffff', 1.8, Math.PI);
  },
  tempest: (x) => {
    glow(x, C, C, 22, '#6a9aff', 0.6);
    tornado(x, C, C + 1, 1.18);
    bolt(x, [[8, 16], [14, 24], [9, 27], [15, 38]]);
    bolt(x, [[41, 18], [35, 26], [40, 29], [33, 41]]);
  },

  /* paladin · trainer */
  hammerofjustice: (x) => {
    glow(x, C, C, 18, '#ffe8a0', 0.6);
    arc(x, C, C + 2, 18, Math.PI * 0.75, Math.PI * 1.35, 'rgba(255,240,190,0.8)', 3);
    hammer(x, C + 1, C + 3, 0.62, 1.12, GOLD);
    for (const [a, b, r] of [[10, 10, 4], [C, 6, 3.4], [39, 34, 4]]) star(x, a, b, r, '#fff6c0');
  },
  holynova: (x) => {
    burst(x, C, C, 22, 12, ['#ffffff', '#fff0a8', '#e8a83a'], 0.13);
    ring(x, C, C, 15, '#fff8d8', 1.8);
    cross(x, C, C + 1, 0.72);
  },
  hammerofwrath: (x) => {
    for (const [k, w, col] of [[-5, 3, 'rgba(255,120,60,0.8)'], [0, 6, 'rgba(255,190,80,0.85)'], [5, 3, 'rgba(255,120,60,0.8)']]) stroke(x, [[5, 41 + k * 0.6], [22 + k * 0.4, 25 + k]], col, w);
    glow(x, 31, 17, 15, '#ffb040', 0.8);
    hammer(x, 28, 21, Math.PI / 4, 1.06, GOLD);
    star(x, 39, 9, 5, '#ffffff');
  },
  retribution: (x) => {
    glow(x, C, C, 21, '#ffd870', 0.65);
    around(12, 16.5, (px, py, a) => withXf(x, px, py, a + Math.PI / 2, 1, () => draw(x, 'M-3 4L0 -6L3 4Z', tone(x, GILT, 6), INK, 1.2)));
    ring(x, C, C, 13, '#ffe9a0', 2.6);
    sword(x, C, C + 1, 0, 0.78, LIGHT);
  },
  blessingofmight: (x) => {
    glow(x, C, C, 20, '#ffe8a0', 0.7);
    rays(x, C, C + 2, 15, 22, 12, 'rgba(255,240,190,0.75)', 2);
    fist(x, C, C + 6, 1.04, 0, ['#fff2d8', '#e8b27a', '#935a30'], GILT);
    halo(x, C, 8, 10);
  },

  /* paladin · holy */
  purity: (x) => {
    glow(x, C, 18, 18, '#fff8e8', 0.7);
    lily(x, C, 24, 1.14);
  },
  mercy: (x) => {
    glow(x, C, 15, 17, '#ffd0a0', 0.8);
    heart(x, C, 14, 0.8, '#ffe0c8', '#e8604a');
    withXf(x, C, 34, 0, 1, () => {
      for (const f of [-1, 1]) { x.save(); x.scale(f, 1); draw(x, 'M1 10L0 -1Q5 -2 8 -5L16 -12Q19 -13 19 -9Q18 -2 12 4Q7 9 1 10Z', tone(x, ['#ffe6c8', '#dda270', '#935a36'], 14)); draw(x, 'M1 11L9 7L11 11L2 14Z', tone(x, GILT, 6), INK, 1.2); x.restore(); }
    });
  },
  radiance: (x) => sun(x, C, C, 1.14, ['#ffffff', '#ffe58a', '#eda02a'], true),
  wrathoflight: (x) => {
    glow(x, C, 36, 18, '#fff2b0', 0.9);
    draw(x, 'M19 2L31 2L27 17L34 17L21 44L23 26L15 26Z', lin(x, 0, 2, 0, 44, [[0, '#ffffff'], [0.5, '#fff0a0'], [1, '#e89a2a']]));
    rays(x, 22, 42, 6, 13, 7, '#fff6d0', 2.2, Math.PI);
    for (const [a, b, r] of [[8, 14, 3.4], [40, 28, 3]]) star(x, a, b, r, '#fff6c0');
  },
  sanctified: (x) => {
    glow(x, C, 13, 18, '#fff2b0', 0.8);
    rays(x, C, 12, 8, 15, 9, 'rgba(255,248,210,0.85)', 2, Math.PI);
    chalice(x, C, C + 5, 1.02);
    star(x, C, 9, 5, '#ffffff');
  },
  martyr: (x) => {
    glow(x, C, C, 19, '#ffb060', 0.6);
    flame(x, C, 10, 0.56, true);
    heart(x, C, C + 5, 1.2, '#ff9a80', '#a0182a');
    const vine = [[8, 24], [15, 30], [24, 27], [33, 33], [40, 27]];
    inked(x, vine, '#8a6a3a', 2.4);
    for (const [px, py] of [[12, 27.5], [20, 28], [29, 30.5], [37, 30]]) { stroke(x, [[px, py], [px - 2, py - 5]], '#d8b070', 1.8); stroke(x, [[px, py], [px + 2, py + 5]], '#d8b070', 1.8); }
  },
  divineascension: (x) => {
    glow(x, C, C - 2, 24, '#fff6cc', 0.9);
    for (const k of [-8, 0, 8]) stroke(x, [[C + k * 1.7, 46], [C + k * 0.5, 4]], 'rgba(255,246,204,0.4)', 5);
    wing(x, C - 3, C + 2, 1.04, -1);
    wing(x, C + 3, C + 2, 1.04, 1);
    draw(x, `M${C} 15Q${C + 7} 20 ${C + 5} 30Q${C + 6} 38 ${C + 9} 44L${C - 9} 44Q${C - 6} 38 ${C - 5} 30Q${C - 7} 20 ${C} 15Z`, tone(x, ['#ffffff', '#fff0c0', '#d8a23a'], 18));
    disc(x, C, 14, 4.8, tone(x, ['#ffffff', '#ffe6b0', '#d89a4a'], 6));
    halo(x, C, 6, 7);
  },

  /* paladin · juggernaut */
  heavyhand: (x) => {
    glow(x, C, C, 18, '#ffd070', 0.5);
    fist(x, C, C, 1.22, -0.12, ['#ffffff', '#c4ccd8', '#5d6878'], GILT);
    for (let i = 0; i < 4; i++) disc(x, 13.5 + i * 6.2, 14.5 - i * 0.8, 1.6, '#ffe08a', INK, 0.9);
  },
  crusade: (x) => {
    glow(x, 28, 18, 16, '#ffe8a0', 0.5);
    banner(x, 22, 26, 1.1, ['#ffffff', '#f0e6d0', '#a89470'], () => withXf(x, 3, -4.5, 0, 0.46, () => cross(x, 0, 0, 1, tone(x, ['#ff8a7a', '#c22a2a', '#6a0d14'], 14))));
  },
  righteousfury: (x) => {
    glow(x, C, C - 2, 21, '#ffb040', 0.75);
    flame(x, C, C + 3, 1.3);
    cross(x, C, C + 6, 0.72, tone(x, ['#ffffff', '#fff6d0', '#ffcf5a'], 14));
  },
  templar: (x) => {
    sword(x, C, C, 0.8, 0.98, LIGHT);
    sword(x, C, C, -0.8, 0.98, LIGHT);
    greathelm(x, C, C, 0.92, { eyes: '#fff2b8' });
  },
  vindication: (x) => {
    glow(x, C, C, 20, '#ffe8a0', 0.5);
    scales(x, C, C, 1.1);
  },
  steadfast: (x) => {
    glow(x, C, C, 18, '#ffe0a0', 0.4);
    const m = ['#fffaf0', '#dccbb0', '#7d6a50'];
    box(x, 16, 13, 16, 24, tone(x, m, 16));
    for (const px of [20, 24, 28]) stroke(x, [[px, 15], [px, 35]], 'rgba(80,60,40,0.45)', 1.5);
    draw(x, 'M10 6L38 6L38 10L33 14L15 14L10 10Z', tone(x, GILT, 16));
    draw(x, 'M12 36L36 36L40 43L8 43Z', tone(x, m, 14));
  },
  lightbringer: (x) => {
    draw(x, 'M12 0L36 0L43 48L5 48Z', lin(x, 0, 0, 0, 48, [[0, 'rgba(255,250,220,0.75)'], [1, 'rgba(255,220,120,0.05)']]), null);
    glow(x, C, 34, 20, '#fff2b0', 0.9);
    withXf(x, C, C - 2, Math.PI, 1.24, () => sword(x, 0, 0, 0, 1, LIGHT));
    cracks(x, C, 42, '#fff0a0');
    rays(x, C, 42, 6, 15, 7, '#ffffff', 2, Math.PI);
  },

  /* paladin · defender */
  plate: (x) => {
    glow(x, C, C, 19, '#bcd8ff', 0.45);
    breastplate(x, C, C, 1.08, PLATE, GILT, () => cross(x, 0, -1, 0.46));
  },
  ward: (x) => {
    glow(x, C, C, 20, '#8ac0ff', 0.6);
    ring(x, C, C, 18.5, '#d8ecff', 2);
    shape(x, (c) => { around(6, 14, (px, py, a, i) => c[i ? 'lineTo' : 'moveTo'](px, py)); }, tone(x, ['rgba(190,226,255,0.95)', 'rgba(60,110,200,0.95)'], 20));
    around(6, 18.5, (px, py) => disc(x, px, py, 2.3, '#fff2b0', INK, 1));
    cross(x, C, C + 1, 0.62);
  },
  bastion: (x) => {
    glow(x, C, C, 19, '#bcd8ff', 0.4);
    tower(x, 11, 30, 0.78);
    tower(x, 37, 30, 0.78);
    tower(x, C, 26, 1.02);
    withXf(x, C, 31, 0, 0.34, () => cross(x, 0, -8, 1));
    inked(x, [[C, 11], [C, 3]], '#d8b070', 1.4);
    draw(x, `M${C} 2L${C + 10} 5L${C} 8Z`, tone(x, GILT, 6), INK, 1.2);
  },
  lightsward: (x) => lantern(x, C, C + 1, 1.14),
  bulwarkoffaith: (x) => {
    glow(x, C, C, 20, '#cfe4ff', 0.45);
    shield(x, 12, C + 1, 0.76, ['#7fa8e0', '#1c3568'], GOLD, goldCross(x));
    shield(x, 36, C + 1, 0.76, ['#7fa8e0', '#1c3568'], GOLD, goldCross(x));
    shield(x, C, C + 3, 1.0, ['#a8ccff', '#23468a'], GOLD, goldCross(x, 0.46));
  },
  zealotsward: (x) => {
    flame(x, 36, 12, 0.5, true);
    sword(x, C + 5, C - 1, 0.7, 1.02, LIGHT);
    shield(x, C - 5, C + 5, 0.86, ['#8ab8ff', '#1e3a6e'], GOLD, () => star(x, 0, 0, 8, '#ffe9a0'));
  },
  guardianoflight: (x) => {
    glow(x, C, C, 24, '#fff6cc', 0.85);
    wing(x, C - 5, C + 2, 1.12, -1);
    wing(x, C + 5, C + 2, 1.12, 1);
    greathelm(x, C, C + 5, 0.98, { cols: ['#ffffff', '#e8e2f0', '#8a88a8'], eyes: '#8fe0ff' });
    halo(x, C, 7, 9);
  },
};
