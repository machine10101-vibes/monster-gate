/**
 * Painted skill icons. Every skill has its own composition, drawn with the brush of iconPaint.js on a stone tile in
 * the colour of its path, so the hot buttons, the skill tree and the spellbook all show the same art.
 */

import { NEW_SKILL_ART } from './skillArt.js';
import { TALENT_ART } from './uiArt.js';
import {
  arc, arrow, axe, BLOODED, bolt, boot, bow, C, cloud, cracks, cross, crosshair, crown, ctx2, dagger, draw, drop, DUSK, eye, faint, flame, footprint, glow, GOLD, gust, halo, hammer, hand, heart, hood, INK, inked, lidded, lin, maw, moon, paw, rad, rays, rock, shape, shard, shield, skull, slash, snowflake, sparks, star, stroke, sword, tower, VENOM, vial, waves, whirl, wing, withXf, wolf,
} from './iconPaint.js';

/** Icons are composed in a 48 by 48 space and painted this large, so they stay sharp on every screen. */
export const ICON_SIZE = 128;
const UNIT = 48;

/* ------------------------------- backdrops -------------------------------- */

const BG = {
  tank: ['#3e6a9a', '#0d1724'],
  fury: ['#a32424', '#1c0708'],
  barbarian: ['#9a6a2a', '#1e1208'],
  companion: ['#7a6a3a', '#141208'],
  poison: ['#4a8a2e', '#0a1606'],
  sniper: ['#8a7a4a', '#14110a'],
  fire: ['#c8501a', '#200a04'],
  ice: ['#3a8ac0', '#06121e'],
  lightning: ['#4a5ac8', '#080a1e'],
  holy: ['#c8a040', '#1c1406'],
  juggernaut: ['#b07a2a', '#1e0e06'],
  defender: ['#3a6aa8', '#0a1222'],
  assassin: ['#9a1c34', '#19040a'],
  swiftblade: ['#cfa82a', '#1f1705'],
  shadow: ['#5a489c', '#0b0718'],
};

/** What lies faint on the stone behind each path's icons, so a path is told apart by more than its colour. */
const plates = (ctx) => { for (const y of [15, 27, 39]) stroke(ctx, [[5, y], [43, y]], '#fff', 1); for (const [x, y] of [[16, 5], [32, 5], [10, 16], [24, 16], [38, 16], [16, 28], [32, 28]]) stroke(ctx, [[x, y], [x, y + 10]], '#fff', 1); };
const beams = (n, off = 0) => (ctx) => rays(ctx, C, C, 5, 34, n, '#fff', 3.4, off);
const rakes = (ctx) => { for (const d of [-22, -8, 6, 20]) stroke(ctx, [[C + d - 6, 46], [C + d + 12, 2]], '#fff', 2.6, 'butt'); };
const rings = (ctx) => { for (const r of [10, 16, 22, 28]) arc(ctx, C, C, r, 0, Math.PI * 2, '#fff', 1.2); };
const licks = (ctx) => { for (const x of [8, 18, 30, 40]) { arc(ctx, x, 40, 9, -2.4, -0.7, '#fff', 1.6); arc(ctx, x + 3, 24, 8, 0.9, 2.5, '#fff', 1.4); } };
const facets = (ctx) => { for (const p of [[[4, 14], [18, 4]], [[4, 30], [30, 4]], [[12, 44], [44, 12]], [[28, 44], [44, 28]], [[18, 4], [12, 44]], [[44, 12], [28, 44]]]) stroke(ctx, p, '#fff', 1.1); };
const forks = (ctx) => { for (const p of [[[10, 4], [16, 14], [11, 20], [17, 34], [13, 44]], [[38, 4], [32, 16], [38, 24], [31, 44]]]) stroke(ctx, p, '#fff', 1.6); };
const MOTIF = { tank: plates, fury: rakes, barbarian: rakes, companion: rings, poison: licks, sniper: rings, fire: licks, ice: facets, lightning: forks, holy: beams(12), juggernaut: beams(8, 0.39), defender: plates, assassin: rakes, swiftblade: beams(9, 0.2), shadow: rings };

/** A stone tile lit from its middle, in a bevelled metal frame of the path's own colour. */
function backdrop(ctx, [mid, edge], motif) {
  const stone = rad(ctx, C, C - 5, 31, [[0, mid], [1, edge]]);
  const plate = (inset, r) => {
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(inset, inset, UNIT - inset * 2, UNIT - inset * 2, r) : ctx.rect(inset, inset, UNIT - inset * 2, UNIT - inset * 2);
  };
  ctx.fillStyle = '#0b070c';
  plate(0.4, 7);
  ctx.fill();
  ctx.fillStyle = mid;
  plate(1.2, 6.2);
  ctx.fill();
  ctx.fillStyle = lin(ctx, 4, 0, 44, 48, [[0, 'rgba(255,248,224,0.85)'], [0.3, 'rgba(255,240,200,0.25)'], [0.6, 'rgba(0,0,0,0.25)'], [1, 'rgba(0,0,0,0.7)']]);
  ctx.fill();
  ctx.fillStyle = '#0b070c';
  plate(3, 4.6);
  ctx.fill();
  ctx.save();
  ctx.fillStyle = stone;
  plate(3.7, 4);
  ctx.fill();
  ctx.clip();
  if (motif) {
    ctx.globalAlpha = 0.085;
    motif(ctx);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = lin(ctx, 0, 3, 0, 22, [[0, 'rgba(255,255,255,0.2)'], [1, 'rgba(255,255,255,0)']]);
  ctx.fillRect(0, 0, UNIT, 22);
  ctx.restore();
}

/* ------------------------------ compositions ------------------------------ */

const HOLY = '#fff0b0';
const crossEmblem = (ctx) => () => cross(ctx, 0, -1, 0.42);

const ICONS = {
  /* warrior · tank */
  fortify: (x) => {
    shield(x, C, C + 1, 1.05);
    for (const yy of [16, 22]) stroke(x, [[C - 6, yy + 4], [C, yy], [C + 6, yy + 4]], '#ffffff', 2.4);
  },
  shieldbash: (x) => {
    for (const a of [-0.62, -0.3, 0, 0.3, 0.62]) stroke(x, [[34 + Math.cos(a) * 4, C + Math.sin(a) * 12], [34 + Math.cos(a) * 11, C + Math.sin(a) * 26]], '#dff2ff', 2.4);
    glow(x, C + 11, C, 15, '#9fd8ff', 0.85);
    withXf(x, C - 4, C, 0.16, 1, () => shield(x, 0, 0, 1.08, ['#8fc4f4', '#23508e'], GOLD, () => shape(x, (c) => c.arc(0, -1, 5, 0, Math.PI * 2), rad(x, -1.5, -3, 7, GOLD), INK, 1.5)));
  },
  bulwark: (x) => {
    arc(x, C, C + 8, 19, Math.PI * 1.05, Math.PI * 1.95, 'rgba(159,216,255,0.85)', 3);
    glow(x, C, C, 18, '#7fc8ff', 0.5);
    shield(x, C, C + 3, 1.0, ['#9fd0ff', '#2a5a9a']);
  },
  brace: (x) => {
    shield(x, C - 5, C + 1, 0.85, ['#6f9ac8', '#22406a']);
    shield(x, C + 6, C + 3, 0.85);
    stroke(x, [[8, 41], [40, 41]], '#c8a870', 2.5);
  },
  ironcitadel: (x) => {
    glow(x, C, C - 4, 22, '#ffd98a', 0.75);
    tower(x, C, C + 3, 1.05);
    sparks(x, [[11, 12, 3], [37, 14, 2.5]], '#fff0c0');
  },

  /* warrior · fury */
  bloodlust: (x) => {
    drop(x, C, C + 2, 1.05, '#ff6a5a', '#7a0a12');
    for (const dx of [-8, -2, 4]) stroke(x, [[C + dx + 10, 9], [C + dx, 22]], '#ffd0c0', 1.6);
  },
  whirlwind: (x) => {
    whirl(x, C, C, 17, '#ffb347', '#fff0b0');
    sword(x, C, C, 0.6, 0.62);
  },
  execute: (x) => {
    glow(x, C, C + 12, 14, '#ff3a2a', 0.8);
    cracks(x, C, C + 15, '#ff5a3a');
    sword(x, C, C - 1, Math.PI, 0.95);
  },
  rampage: (x) => {
    glow(x, C, C, 18, '#ff5a3a', 0.5);
    sword(x, C, C - 2, 0.75, 1.12);
    sword(x, C, C - 2, -0.75, 1.12);
    drop(x, 10, 38, 0.36, '#ff6a5a', '#7a0a12');
    drop(x, 38, 39, 0.36, '#ff6a5a', '#7a0a12');
  },
  bloodstorm: (x) => {
    glow(x, C, C, 20, '#ff2a2a', 0.6);
    whirl(x, C, C, 17, '#ff3a3a', '#ffd0a0');
    drop(x, C, C + 1, 0.52, '#ff6a5a', '#7a0a12');
  },

  /* warrior · barbarian */
  savage: (x) => {
    glow(x, C, C, 18, '#ff7a3a', 0.45);
    for (const dx of [0, 6, 12]) slash(x, 60 + dx - 6, -2, 40, Math.PI * 0.72, Math.PI * 0.94, 3, ['#ffe0c8', '#ff5a3a']);
    axe(x, C - 4, C + 1, 0.35, 1.12);
  },
  leap: (x) => {
    ctx2(x, () => {
      x.setLineDash([3, 3.4]);
      arc(x, 21, 33, 15, Math.PI, Math.PI * 1.62, '#ffe0a0', 2.4);
      x.setLineDash([]);
    });
    glow(x, 32, 40, 15, '#ffb040', 0.8);
    cracks(x, 31, 39, '#ffb040');
    axe(x, 33, 19, 2.5, 0.9);
    for (const [a, b, r] of [[16, 35, 2.6], [43, 30, 2.4]]) rock(x, a, b, r);
  },
  warcry: (x) => {
    glow(x, C, C, 20, '#ffb050', 0.5);
    waves(x, C - 6, C, 17, 2, '#ffd27a', 0.7, 0);
    waves(x, C + 6, C, 17, 2, '#ffd27a', 0.7, Math.PI);
    maw(x, C, C - 1, 0.86);
  },
  thickhide: (x) => {
    draw(x, 'M14 6L19 11Q24 13 29 11L34 6L37 9L36 17L43 15L43 21L37 25L37 32L43 38L39 43L32 37Q28 39 26 44L22 44Q20 39 16 37L9 43L5 38L11 32L11 25L5 21L5 15L12 17L11 9Z', lin(x, 8, 4, 40, 44, [[0, '#f0c898'], [0.5, '#a8713f'], [1, '#54311a']]), INK, 2);
    draw(x, 'M18 17Q24 20 30 17L31 30Q24 35 17 30Z', 'rgba(70,38,18,0.35)', null);
    for (const [a, b] of [[17, 14], [24, 16], [31, 14], [20, 22], [28, 22], [24, 28], [17, 30], [31, 30]]) stroke(x, [[a, b], [a, b + 3.5]], 'rgba(60,32,16,0.75)', 1.6);
  },
  earthquake: (x) => {
    glow(x, C, 33, 20, '#ffb040', 0.8);
    draw(x, 'M4 30L13 27L20 31L17 44L4 44Z', lin(x, 4, 27, 16, 44, [[0, '#c0a080'], [1, '#4a3426']]), INK, 1.8);
    draw(x, 'M44 30L35 27L28 31L31 44L44 44Z', lin(x, 32, 27, 44, 44, [[0, '#c0a080'], [1, '#4a3426']]), INK, 1.8);
    draw(x, 'M20 33L24 27L28 33L26 38L30 45L18 45L22 38Z', lin(x, 0, 27, 0, 45, [[0, '#ffffff'], [0.4, '#ffe070'], [1, '#ff6a1a']]), INK, 1.4);
    rock(x, 12, 16, 6);
    rock(x, 37, 14, 5);
    rock(x, C, 11, 6.5);
  },

  /* ranger · companion */
  bond: (x) => {
    glow(x, C, C, 18, '#ffb08a', 0.5);
    heart(x, C, C, 1.42, '#ffb08a', '#b0402a');
    paw(x, C, C - 1, 0.92);
  },
  callwolf: (x) => {
    glow(x, C, C, 16, '#ffd27a', 0.5);
    wolf(x, C - 2, C + 1, 1.05);
  },
  packtactics: (x) => {
    paw(x, 14, 17, 0.62);
    paw(x, 34, 17, 0.62);
    paw(x, C, 33, 0.72);
  },
  alpha: (x) => {
    glow(x, C, C, 18, '#ffd27a', 0.45);
    wolf(x, C - 2, C + 6, 1.1);
    crown(x, C - 3, 9, 0.62);
  },
  howl: (x) => {
    shape(x, (c) => c.arc(35, 13, 8, 0, Math.PI * 2), rad(x, 32, 10, 12, [[0, '#ffffff'], [1, '#e8d49a']]), INK, 1.6);
    waves(x, C + 4, C - 1, 11, 2, '#ffe0a0', 0.42, -0.72);
    wolf(x, C - 6, C + 7, 1.04, true);
  },

  /* ranger · poison */
  venom: (x) => {
    drop(x, C, C + 1, 1.05, '#c8ff8a', '#2a6a1a');
    skull(x, C, C + 5, 0.42, '#d8f0c0');
  },
  poisonvolley: (x) => {
    glow(x, C, 11, 16, '#8fe35a', 0.6);
    for (const a of [-0.42, 0.42, 0]) arrow(x, C + Math.sin(a) * 8, 42 - Math.abs(a) * 6, C + Math.sin(a) * 36, 44 - Math.cos(a) * 34, '#b8ff7a', '#3a8a2a', 1.05);
    for (const [a, b] of [[12, 34], [36, 34]]) drop(x, a, b, 0.24, '#e0ffb0', '#3a8a22');
  },
  toxiccloud: (x) => {
    cloud(x, C, C + 2, 1.05);
    skull(x, C, C + 3, 0.38, '#e8ffd0');
    sparks(x, [[12, 38, 2], [36, 38, 2.4], [C, 41, 1.8]], '#c8ff8a');
  },
  concentrated: (x) => {
    glow(x, C, C + 4, 14, '#8fe35a', 0.5);
    vial(x, C, C + 3, 1.05);
  },
  plaguearrow: (x) => {
    glow(x, 30, 17, 16, '#b07ae0', 0.6);
    cloud(x, 28, 18, 0.92, '#d8b8ff', '#5a2a8a');
    arrow(x, 8, 40, 38, 11, '#e0b0ff', '#6a32a0', 1.25);
    for (const [a, b] of [[16, 15], [34, 33]]) skull(x, a, b, 0.34, '#d8c0f0');
  },

  /* ranger · sniper */
  deadeye: (x) => {
    glow(x, C, C, 18, '#ff5a3a', 0.4);
    eye(x, C, C, 1.34);
    crosshair(x, C, C, 8.5, '#ff4a3a');
  },
  aimedshot: (x) => {
    for (const yy of [16, 32]) stroke(x, [[6, yy], [20, yy]], 'rgba(255,240,200,0.5)', 1.4);
    arrow(x, 6, C, 42, C, '#ffffff', '#d8402e', 1.1);
  },
  markedprey: (x) => {
    glow(x, C, C, 16, '#ff3a2a', 0.5);
    crosshair(x, C, C, 11, '#ff4a3a');
  },
  killshot: (x) => {
    skull(x, C, C + 2, 0.95);
    crosshair(x, C, C + 1, 13, '#ff4a3a');
  },
  snipe: (x) => {
    bow(x, 14, C, 1.0);
    arrow(x, 12, C, 43, C, '#ffffff', '#d8402e', 1.0);
    glow(x, 43, C, 8, '#fff2c0', 0.9);
    star(x, 43, C, 5, '#ffffff');
  },

  /* mage · fire */
  kindle: (x) => {
    glow(x, C, C + 2, 18, '#ff8a1e', 0.7);
    for (const f of [-0.5, 0.5]) withXf(x, C, 38, f, 1, () => { shape(x, (c) => c.rect(-13, -2.2, 26, 4.4), lin(x, 0, -2, 0, 2, [[0, '#a8713f'], [1, '#4a2e18']]), INK, 1.5); });
    flame(x, C, C - 1, 1);
    sparks(x, [[11, 14, 2.6], [37, 11, 3], [38, 27, 2]], '#ffd27a');
  },
  fireball: (x) => {
    glow(x, 28, 20, 20, '#ff8a1e', 0.9);
    draw(x, 'M4 44Q9 32 17 24Q14 33 19 31Q17 37 24 33Q16 41 4 44Z', lin(x, 6, 42, 26, 22, [[0, '#c8261a'], [0.5, '#ff7a1a'], [1, '#ffd060']]), INK, 1.8);
    draw(x, 'M17 24Q15 10 28 8Q41 9 41 20Q40 33 27 34Q19 33 17 24Z', rad(x, 26, 16, 17, [[0, '#ffffff'], [0.35, '#ffe070'], [0.75, '#ff6a1a'], [1, '#a81a10']]), INK, 2);
    arc(x, 28, 21, 7, 0.2, 2, 'rgba(255,240,170,0.75)', 1.8);
  },
  flamewave: (x) => {
    for (const [fx, s] of [[10, 0.5], [19, 0.66], [29, 0.66], [38, 0.5]]) flame(x, fx, 31, s);
    stroke(x, [[4, 40], [44, 40]], '#ff8a1e', 2);
  },
  immolate: (x) => {
    arc(x, C, C + 2, 14, 0, Math.PI * 2, 'rgba(255,120,40,0.7)', 3);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      flame(x, C + Math.cos(a) * 14, C + 2 + Math.sin(a) * 14, 0.32);
    }
    flame(x, C, C + 3, 0.6, true);
  },
  meteor: (x) => {
    glow(x, 19, 29, 20, '#ff6a1a', 0.9);
    draw(x, 'M44 3Q38 18 28 32L20 39L9 28L14 20Q29 11 44 3Z', lin(x, 14, 34, 42, 5, [[0, '#ffe070'], [0.4, '#ff7a1a'], [1, 'rgba(200,38,26,0.55)']]), INK, 1.8);
    draw(x, 'M39 8Q33 19 26 27L18 24Q28 14 39 8Z', 'rgba(255,240,170,0.75)', null);
    rock(x, 17, 31, 11.5);
  },

  /* mage · ice */
  hoarfrost: (x) => {
    glow(x, C, C, 16, '#9fe0ff', 0.5);
    snowflake(x, C, C, 15);
  },
  frostbolt: (x) => {
    glow(x, 29, 19, 18, '#9fe0ff', 0.8);
    for (const [k, l] of [[-5, 9], [0, 14], [5, 9]]) stroke(x, [[19 - l * 0.72 + k * 0.7, 29 + l * 0.72 + k * 0.7], [19 + k * 0.7, 29 + k * 0.7]], 'rgba(214,244,255,0.85)', 2.6);
    shard(x, 28, 20, 8, 18, Math.PI * 0.25);
    snowflake(x, 39, 36, 5);
  },
  icenova: (x) => {
    glow(x, C, C, 20, '#bfeaff', 0.6);
    arc(x, C, C, 19, 0, Math.PI * 2, 'rgba(191,234,255,0.8)', 2);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      shard(x, C + Math.cos(a) * 13, C + Math.sin(a) * 13, 3, 6, a + Math.PI / 2);
    }
    snowflake(x, C, C, 8);
  },
  deepfreeze: (x) => {
    glow(x, C, C, 20, '#9fe0ff', 0.5);
    draw(x, 'M7 14L24 6L41 14L41 34L24 43L7 34Z', lin(x, 8, 8, 40, 42, [[0, '#ffffff'], [0.45, '#a8e4ff'], [1, '#2f6aa8']]), INK, 2);
    draw(x, 'M7 14L24 6L41 14L24 22Z', 'rgba(255,255,255,0.65)', 'rgba(255,255,255,0.8)', 1.1);
    stroke(x, [[C, 22], [C, 42]], 'rgba(255,255,255,0.7)', 1.2);
    draw(x, 'M41 14L41 34L24 43L24 22Z', 'rgba(16,60,120,0.28)', null);
    snowflake(x, C, 27, 8.5, '#ffffff');
  },
  glacier: (x) => {
    stroke(x, [[4, 40], [44, 40]], '#9fe0ff', 2);
    for (const [sx, h, w] of [[11, 9, 4], [20, 13, 5], [30, 16, 6], [39, 11, 4]]) shard(x, sx, 40 - h, w, h, 0);
  },

  /* mage · elementals: the calling, then the three skills of each */
  summonelemental: (x) => {
    glow(x, C, C, 22, '#b48cff', 0.6);
    arc(x, C, C, 19, 0, Math.PI * 2, 'rgba(226,206,255,0.85)', 1.8);
    for (const a of [0, 1, 2, 3, 4, 5]) star(x, C + Math.cos(a * 1.047) * 19, C + Math.sin(a * 1.047) * 19, 2.8, '#ffffff');
    flame(x, C, 14, 0.72, true);
    shard(x, 14, 30, 6, 10.5, -0.35);
    shape(x, (c) => c.arc(33, 30, 7.4, 0, Math.PI * 2), rad(x, 31, 27, 10, [[0, '#ffffff'], [0.45, '#b0c0ff'], [1, '#3a2ab0']]), INK, 1.8);
    bolt(x, [[34, 24.5], [31, 30], [35, 30.5], [32, 36]], '#fff2a0');
  },
  volcanicslam: (x) => {
    glow(x, C, 36, 19, '#ff6a1a', 0.7);
    for (const s of [-1, 1]) flame(x, C + s * 16, 30, 0.62);
    cracks(x, C, 38, '#ffb040');
    rock(x, C, 19, 13);
  },
  magmabomb: (x) => {
    glow(x, 30, 19, 19, '#ff6a1a', 0.85);
    draw(x, 'M4 42Q8 20 25 9L35 28Q18 28 4 42Z', lin(x, 6, 40, 32, 16, [[0, 'rgba(200,38,26,0.6)'], [0.5, '#ff7a1a'], [1, '#ffe070']]), INK, 1.8);
    rock(x, 31, 18, 11);
    shape(x, (c) => c.ellipse(30, 41, 14, 4, 0, 0, Math.PI * 2), lin(x, 16, 0, 44, 0, [[0, '#ff4a1a'], [0.5, '#ffe070'], [1, '#ff4a1a']]), INK, 1.6);
  },
  livingfurnace: (x) => {
    arc(x, C, C, 18, 0, Math.PI * 2, 'rgba(255,110,40,0.75)', 3);
    heart(x, C, 26, 1, '#ffe070', '#e0401a');
    flame(x, C, 27, 0.62, true);
    for (const s of [-1, 1]) flame(x, C + s * 15, 33, 0.36);
  },
  glacialspikes: (x) => {
    stroke(x, [[4, 42], [44, 42]], '#bfeaff', 2);
    for (const [sx, h, w, r] of [[9, 7, 3.4, -0.18], [17, 11, 4.4, -0.08], [27, 16, 5.6, 0.06], [38, 20, 6, 0.16]]) shard(x, sx, 42 - h, w, h, r);
    sparks(x, [[12, 14], [22, 9], [8, 24]], '#ffffff');
  },
  crystalprison: (x) => {
    glow(x, C, C, 21, '#7fd0ff', 0.6);
    skull(x, C, C + 2, 1.02, '#b8d8ee');
    for (const [sx, r, w, h] of [[8, -0.16, 5, 19], [40, 0.16, 5, 19]]) shard(x, sx, 26, w, h, r);
    faint(x, 0.62, () => { shard(x, 17, 27, 4.4, 18, -0.05); shard(x, 31, 27, 4.4, 18, 0.05); });
    draw(x, 'M6 40L42 40L44 45L4 45Z', lin(x, 0, 40, 0, 45, [[0, '#ffffff'], [1, '#4a90c8']]), INK, 1.5);
  },
  whiteout: (x) => {
    whirl(x, C, C, 17, '#bfeaff');
    snowflake(x, C, C, 11, '#ffffff');
    for (const [sx, sy] of [[8, 12], [39, 15], [10, 37], [38, 36]]) snowflake(x, sx, sy, 4, '#dff4ff');
  },
  thunderdash: (x) => {
    for (let k = 0; k < 3; k++) stroke(x, [[4, 15 + k * 9], [18 + k * 3, 15 + k * 9]], 'rgba(143,232,255,0.6)', 3 - k * 0.6);
    glow(x, 34, C, 14, '#4ad0ff', 0.8);
    bolt(x, [[8, 33], [19, 22], [22, 28], [40, 15]]);
    shape(x, (c) => { c.moveTo(44, 12); c.lineTo(32, 13); c.lineTo(38, 23); }, '#eaffff', INK, 1.6);
  },
  balllightning: (x) => {
    glow(x, C, C, 21, '#4ab8ff', 0.7);
    shape(x, (c) => c.arc(C, C, 10, 0, Math.PI * 2), rad(x, C - 3, C - 3, 13, [[0, '#ffffff'], [0.45, '#a9f0ff'], [1, '#2f5cff']]), INK, 2);
    arc(x, C, C, 15, 0.4, 2.2, '#c8f6ff', 2);
    arc(x, C, C, 15, 3.5, 5.3, '#c8f6ff', 2);
    bolt(x, [[33, 17], [38, 12], [37, 9], [43, 5]]);
    bolt(x, [[15, 31], [10, 35], [11, 39], [5, 43]]);
  },
  eyeofthestorm: (x) => {
    cloud(x, C, 13, 1, '#a9bcdc', '#3a4a70');
    for (const [bx, h] of [[12, 40], [C, 44], [36, 40]]) bolt(x, [[bx + 2, 20], [bx - 2, 28], [bx + 2, 30], [bx - 1, h]]);
    eye(x, C, 14, 0.62, '#8fe8ff');
  },

  /* mage · lightning */
  static: (x) => {
    shape(x, (c) => c.arc(C, C, 8, 0, Math.PI * 2), rad(x, C - 2, C - 2, 10, [[0, '#ffffff'], [0.5, '#8fe8ff'], [1, '#2a4ab0']]), INK, 2);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      bolt(x, [[C + Math.cos(a) * 10, C + Math.sin(a) * 10], [C + Math.cos(a + 0.3) * 15, C + Math.sin(a + 0.3) * 15], [C + Math.cos(a) * 19, C + Math.sin(a) * 19]]);
    }
  },
  spark: (x) => {
    glow(x, C, C, 16, '#4ad0ff', 0.6);
    bolt(x, [[30, 6], [20, 22], [28, 24], [16, 42]]);
  },
  chainlightning: (x) => {
    const nodes = [[9, 36], [18, 12], [31, 33], [40, 12]];
    bolt(x, [nodes[0], [16, 27], [11, 22], nodes[1], [26, 18], [22, 26], nodes[2], [38, 25], [33, 20], nodes[3]]);
    for (const [nx, ny] of nodes) {
      glow(x, nx, ny, 10, '#8fe8ff', 0.9);
      shape(x, (c) => c.arc(nx, ny, 4.4, 0, Math.PI * 2), rad(x, nx - 1, ny - 1, 6, [[0, '#ffffff'], [0.5, '#c8f4ff'], [1, '#3a7ae0']]), INK, 1.4);
    }
  },
  overcharge: (x) => {
    glow(x, C, C, 23, '#6a7aff', 0.8);
    for (const a of [0.5, 2.1, 3.6, 5.2]) bolt(x, [[C + Math.cos(a) * 12, C + Math.sin(a) * 12], [C + Math.cos(a + 0.24) * 16, C + Math.sin(a + 0.24) * 16], [C + Math.cos(a - 0.02) * 21, C + Math.sin(a - 0.02) * 21]]);
    shape(x, (c) => c.arc(C, C, 13, 0, Math.PI * 2), rad(x, C - 4, C - 4, 17, [[0, '#ffffff'], [0.45, '#b0c0ff'], [1, '#3a2ab0']]), INK, 2);
    draw(x, 'M27 13L17 26L23 26L20 35L31 22L25 22Z', '#fff2a0', INK, 1.6);
  },
  thunderclap: (x) => {
    glow(x, C, 38, 18, '#8fe8ff', 0.7);
    for (const r of [8, 14]) { x.save(); x.strokeStyle = '#bff2ff'; x.lineWidth = 2.2; x.beginPath(); x.ellipse(C, 40, r * 1.35, r * 0.42, 0, 0, Math.PI * 2); x.stroke(); x.restore(); }
    draw(x, 'M27 16L15 31L22 31L18 42L33 26L25 26L31 16Z', lin(x, 0, 16, 0, 42, [[0, '#ffffff'], [0.5, '#c8f6ff'], [1, '#4ab0ff']]), INK, 1.8);
    cloud(x, C, 14, 1.12, '#d8e0f4', '#4a5070');
  },

  /* paladin · holy */
  devotion: (x) => {
    glow(x, C, C, 20, '#ffe08a', 0.6);
    rays(x, C, C, 12, 20, 8, 'rgba(255,240,176,0.8)', 2, Math.PI / 8);
    cross(x, C, C, 0.95);
  },
  layhands: (x) => {
    glow(x, C, 17, 18, '#ffe08a', 0.8);
    rays(x, C, 17, 11, 17, 11, 'rgba(255,244,196,0.8)', 1.8);
    heart(x, C, 17, 0.98, '#fff4c0', '#dc9a2a');
    withXf(x, C, 16, 0, 0.36, () => cross(x, 0, 0, 1, '#ffffff'));
    for (const f of [-1, 1]) withXf(x, C + f * 10, 37, f * -0.5, 0.62, () => { x.scale(f, 1); hand(x, 0, 0); });
  },
  smite: (x) => {
    glow(x, 17, 36, 17, '#fff2c0', 0.9);
    draw(x, 'M33 0L44 0L22 38L14 36Z', 'rgba(255,246,204,0.4)', null);
    rays(x, 16, 36, 9, 17, 9, HOLY, 2.4, Math.PI * 0.9);
    hammer(x, 26, 20, -2.5, 1.06, GOLD);
  },
  beacon: (x) => {
    glow(x, C, C, 22, '#fff0b0', 0.9);
    rays(x, C, C, 7, 20, 12, HOLY, 2.2);
    shape(x, (c) => c.arc(C, C, 6.5, 0, Math.PI * 2), rad(x, C, C, 7, [[0, '#ffffff'], [1, '#ffd060']]), INK, 1.6);
  },
  consecration: (x) => {
    shape(x, (c) => c.ellipse(C, C + 11, 20, 9, 0, 0, Math.PI * 2), rad(x, C, C + 11, 20, [[0, '#ffffff'], [0.4, '#ffeaa0'], [1, '#b87a1a']]), INK, 2);
    for (const [px, h] of [[9, 12], [16, 19], [32, 19], [39, 12]]) stroke(x, [[px, C + 11], [px, C + 11 - h]], 'rgba(255,248,214,0.7)', 3);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      star(x, C + Math.cos(a) * 14, C + 11 + Math.sin(a) * 6, 3, '#ffffff');
    }
    sword(x, C, C - 1, Math.PI, 1.02, GOLD);
  },

  /* paladin · juggernaut */
  zeal: (x) => {
    glow(x, C, 18, 19, '#ffb040', 0.7);
    flame(x, C, 20, 1.08, true);
    sword(x, C, C + 2, 0, 1.12, GOLD);
  },
  crusader: (x) => {
    glow(x, C, C, 18, '#ffe08a', 0.5);
    slash(x, 20, 29, 22, Math.PI * 1.16, Math.PI * 1.94, 6.5, ['#ffffff', '#ffc84a']);
    hammer(x, C + 1, C + 3, 0.9, 1.1, GOLD);
    star(x, 39, 32, 4.5, '#ffffff');
  },
  judgment: (x) => {
    glow(x, C, C - 2, 18, '#fff2c0', 0.8);
    rays(x, C, 8, 2, 9, 5, HOLY, 1.6, Math.PI * 0.1);
    sword(x, C, C + 3, Math.PI, 1.05, [[0, '#ffffff'], [0.5, '#fff2c0'], [1, '#e8b84a']]);
  },
  reckoning: (x) => {
    glow(x, C, 36, 19, '#ffd27a', 0.8);
    cracks(x, C, C + 14, '#ffe6a0');
    hammer(x, C + 1, C - 2, Math.PI + 0.12, 1.06, GOLD);
    sparks(x, [[9, 27, 3.4], [40, 26, 3.4]], '#fff2c0');
  },
  divinestorm: (x) => {
    glow(x, C, C, 20, '#ffe08a', 0.6);
    whirl(x, C, C, 17, '#ffd27a', '#ffffff');
    hammer(x, C, C + 2, 0.3, 0.6, GOLD);
  },

  /* paladin · defender */
  aegis: (x) => shield(x, C, C + 1, 1.05, ['#8ab8ff', '#1e3a6e'], GOLD, crossEmblem(x)),
  faithshield: (x) => {
    glow(x, C, C, 22, '#fff0b0', 0.75);
    rays(x, C, C + 2, 16, 22, 12, 'rgba(255,244,196,0.8)', 2);
    shield(x, C, C + 5, 1.0, ['#9fd8ff', '#2a5a9a'], GOLD, crossEmblem(x));
    halo(x, C, 6.5, 9);
  },
  avengershield: (x) => {
    glow(x, C, C, 19, '#8ab8ff', 0.5);
    for (const a of [0.35, 2.45, 4.55]) slash(x, C, C, 21, a, a + 1.35, 4, ['#ffffff', '#ffd46a']);
    withXf(x, C, C, -0.35, 1, () => shield(x, 0, 0, 0.96, ['#8ab8ff', '#1e3a6e'], GOLD, crossEmblem(x)));
  },
  sanctuary: (x) => {
    glow(x, C, C + 4, 21, '#fff0b0', 0.65);
    draw(x, 'M5 40Q5 9 24 7Q43 9 43 40Z', 'rgba(255,244,196,0.22)', null);
    for (const [col, w] of [[INK, 5], ['#ffeaa8', 2.8]]) { x.save(); x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(5, 40); x.bezierCurveTo(5, -2, 43, -2, 43, 40); x.stroke(); x.restore(); }
    cross(x, C, C + 1, 0.92);
    shape(x, (c) => c.rect(4, 39, 40, 4), lin(x, 0, 39, 0, 43, GOLD), INK, 1.5);
  },
  divineprotection: (x) => {
    glow(x, C, C, 20, '#fff6c4', 0.7);
    wing(x, C - 3, C - 1, 0.95, -1);
    wing(x, C + 3, C - 1, 0.95, 1);
    shield(x, C, C + 3, 0.72, ['#9fd8ff', '#2a5a9a'], GOLD, crossEmblem(x));
  },

  /* rogue · trainer */
  stealth: (x) => {
    glow(x, C, C - 2, 20, '#8a6aff', 0.55);
    hood(x, C, C + 3, 1.2);
    glow(x, C, C + 1, 7, '#ffe9a0', 0.55);
  },
  sinisterstrike: (x) => {
    for (const [dx, dy] of [[-9, 3], [-3, 9]]) stroke(x, [[C + dx - 11, C + dy + 11], [C + dx - 2, C + dy + 2]], 'rgba(255,255,255,0.6)', 1.8);
    glow(x, 39, 9, 9, '#ff5a6a', 0.8);
    dagger(x, C + 1, C - 1, Math.PI / 4, 1.15);
    star(x, 39, 9, 4.5, '#ffffff');
  },
  gouge: (x) => {
    eye(x, C - 2, C + 3, 1.1, '#ff5a4a');
    inked(x, [[8, 38], [31, 15]], '#ff4a4a', 3.4);
    stroke(x, [[8, 38], [31, 15]], '#ffe0d8', 1.2);
    dagger(x, 36, 11, Math.PI / 4, 0.62);
    drop(x, 11, 42, 0.22, '#ff6a5a', '#7a0a12');
  },
  ambush: (x) => {
    for (const dx of [-9, 9]) stroke(x, [[C + dx, 27], [C + dx, 37]], 'rgba(255,255,255,0.5)', 1.6);
    glow(x, C, 43, 8, '#ff5a6a', 0.7);
    dagger(x, C, C + 5, Math.PI, 0.88);
    cloud(x, C, 16, 1.0, '#5a4a8a', '#140e24');
    for (const ex of [-5, 5]) shape(x, (c) => c.ellipse(C + ex, 15, 2.4, 1.2, ex * 0.06, 0, Math.PI * 2), '#ffd24a', null);
  },
  evasion: (x) => {
    ctx2(x, () => {
      x.globalAlpha = 0.5;
      x.setLineDash([3, 2.5]);
      hood(x, 15, C + 3, 0.85, ['#d0c8ec', '#6a6488'], null);
    });
    slash(x, 36, 6, 30, Math.PI * 0.62, Math.PI * 0.95, 4);
    hood(x, 32, C + 3, 0.85);
  },
  kidneyshot: (x) => {
    glow(x, 34, 31, 11, '#ffd24a', 0.8);
    rays(x, 34, 31, 5, 11, 8, '#ffe9a0', 2, 0.2);
    dagger(x, 17, 31, Math.PI / 2, 1.0);
    arc(x, C, 23, 15, Math.PI * 1.15, Math.PI * 1.85, 'rgba(255,242,160,0.6)', 1.4);
    sparks(x, [[11, 14, 3.2], [C, 8, 3.8], [37, 14, 3.2]], '#fff2a0');
  },
  shadowstep: (x) => {
    ctx2(x, () => {
      x.globalAlpha = 0.55;
      footprint(x, 12, 37, 0.5, 0.8, '#b8a8e0');
    });
    ctx2(x, () => {
      x.setLineDash([3, 3]);
      arc(x, C + 2, C + 12, 16, Math.PI * 1.05, Math.PI * 1.6, '#d8c8ff', 2);
      x.setLineDash([]);
    });
    glow(x, 34, 19, 12, '#8a6aff', 0.8);
    footprint(x, 34, 19, 0.5, 1.0);
  },
  fanofknives: (x) => {
    glow(x, C, 40, 14, '#b89aff', 0.5);
    for (const a of [-0.8, 0.8, -0.4, 0.4, 0]) dagger(x, C + Math.sin(a) * 17, 41 - Math.cos(a) * 17, a, 0.78);
  },
  cripplingpoison: (x) => {
    glow(x, 15, 34, 12, '#8fe35a', 0.6);
    dagger(x, C + 4, C - 5, -Math.PI * 0.75, 1.05, VENOM);
    drop(x, 12, 40, 0.36, '#d8ffa0', '#2f7a22');
    sparks(x, [[30, 34, 2], [36, 26, 1.6]], '#c8ff8a');
  },
  sprint: (x) => {
    for (const [x0, yy] of [[4, 14], [2, 24], [6, 34]]) stroke(x, [[x0, yy], [x0 + 12, yy]], 'rgba(255,255,255,0.65)', 2);
    withXf(x, C + 5, C + 1, -0.22, 1.05, () => boot(x, 0, 0));
  },
  eviscerate: (x) => {
    glow(x, C, C, 18, '#ff3a3a', 0.5);
    slash(x, 6, 42, 32, -Math.PI * 0.47, -Math.PI * 0.03, 6, ['#ffffff', '#ff4a4a']);
    dagger(x, 15, 14, -1.0, 0.75);
    drop(x, 33, 21, 0.26, '#ff6a5a', '#7a0a12');
    drop(x, 23, 36, 0.2, '#ff6a5a', '#7a0a12');
  },
  smokebomb: (x) => {
    cloud(x, C + 2, 15, 1.15, '#e0dcec', '#5a546c');
    inked(x, [[C - 2, 26], [C + 3, 21]], '#c8a870', 1.6);
    shape(x, (c) => c.arc(C - 3, 34, 9, 0, Math.PI * 2), rad(x, C - 6, 31, 12, [[0, '#8a8498'], [0.5, '#3a3644'], [1, '#121018']]), INK, 2);
    shape(x, (c) => c.rect(C - 5.5, 23.5, 5, 3.4), '#5a5666', INK, 1.3);
    glow(x, C + 4, 20, 6, '#ffb040', 0.9);
    star(x, C + 4, 20, 3.6, '#ffe9a0');
  },
  bladeflurry: (x) => {
    rays(x, C, C - 1, 15, 21, 10, 'rgba(255,255,255,0.6)', 1.6, 0.3);
    dagger(x, C, C + 1, 0.7, 1.05);
    dagger(x, C, C + 1, -0.7, 1.05);
    star(x, C, C - 3, 3.4, '#ffffff');
  },
  vanish: (x) => {
    glow(x, C, C - 2, 16, '#8a6aff', 0.45);
    lidded(x, C, C - 6, 1.15, 1, null, '#e8dcff');
    cloud(x, 13, 37, 0.62, '#d8d0ec', '#4a4264');
    cloud(x, 35, 38, 0.7, '#d8d0ec', '#4a4264');
    sparks(x, [[9, 10, 2.2], [40, 9, 2.6], [C, 33, 1.8]], '#e8dcff');
  },

  /* rogue · assassin */
  coldblood: (x) => {
    drop(x, C, C + 2, 1.1, '#ff7a6a', '#6a0814');
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI + Math.PI / 6;
      inked(x, [[C - Math.cos(a) * 7.5, C + 7 - Math.sin(a) * 7.5], [C + Math.cos(a) * 7.5, C + 7 + Math.sin(a) * 7.5]], '#e8f8ff', 1.6);
    }
  },
  honededge: (x) => {
    withXf(x, C, C + 9, -0.5, 1, () => shape(x, (c) => c.rect(-16, -4, 32, 8), lin(x, 0, -4, 0, 4, [[0, '#b0a8a8'], [1, '#4a4448']]), INK, 1.8));
    dagger(x, C, C + 0.5, 0, 1.12);
    glow(x, C + 5, 13, 7, '#ffffff', 0.7);
    star(x, C + 5, 13, 5, '#ffffff');
    star(x, C - 7, 27, 2.6, '#ffe0d8');
  },
  opportunist: (x) => {
    shield(x, C - 1, C + 1, 1.0, ['#b8bcc8', '#4a4e5a'], [[0, '#e8e0d0'], [1, '#6a6258']], () => withXf(x, 0, 1, 0, 0.6, () => cracks(x, 0, 0, '#ff5a4a')));
    dagger(x, C + 9, C - 8, -Math.PI * 0.75, 0.8);
  },
  cutthroat: (x) => {
    dagger(x, C + 1, 14, -Math.PI / 2, 1.0);
    inked(x, [[8, 24], [40, 24]], '#ff4a4a', 2.6);
    for (const [dx, s] of [[13, 0.3], [C, 0.44], [34, 0.26]]) drop(x, dx, 26 + 14 * s, s, '#ff8a7a', '#7a0a12');
  },
  murderousintent: (x) => {
    dagger(x, C, C + 7, 0.95, 1.0);
    dagger(x, C, C + 7, -0.95, 1.0);
    skull(x, C, C - 3, 0.85);
    for (const ex of [-3.4, 3.4]) glow(x, C + ex, C - 3, 3.6, '#ff2a2a', 0.95);
  },
  sealfate: (x) => {
    withXf(x, C, C - 1, -0.12, 1, () => shape(x, (c) => c.rect(-17, -13, 34, 24), lin(x, 0, -13, 0, 11, [[0, '#f4e8c8'], [1, '#a89468']]), INK, 1.8));
    for (const yy of [13, 17]) stroke(x, [[11, yy + 1], [30, yy - 1]], 'rgba(60,40,20,0.5)', 1.2);
    for (const [dx, rot] of [[-4, 0.3], [4, -0.3]]) withXf(x, C + 3 + dx, C + 9, rot, 1, () => shape(x, (c) => {
      c.moveTo(-3.5, 0);
      c.lineTo(3.5, 0);
      c.lineTo(3.5, 12);
      c.lineTo(0, 8.5);
      c.lineTo(-3.5, 12);
    }, lin(x, 0, 0, 0, 12, [[0, '#d83a4a'], [1, '#6a0814']]), INK, 1.4));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      shape(x, (c) => c.arc(C + 3 + Math.cos(a) * 8.5, C + 5 + Math.sin(a) * 8.5, 3, 0, Math.PI * 2), '#a01428', INK, 1.6);
    }
    shape(x, (c) => c.arc(C + 3, C + 5, 9, 0, Math.PI * 2), rad(x, C, C + 1, 12, [[0, '#ff6a5a'], [1, '#8a0e20']]), null);
    dagger(x, C + 3, C + 5, 0, 0.42, [[0, '#ffe0d0'], [1, '#e86a5a']]);
  },
  viletoxins: (x) => {
    glow(x, C - 5, C + 5, 14, '#8fe35a', 0.45);
    dagger(x, C + 10, C, 0.25, 0.95, VENOM);
    vial(x, C - 6, C + 6, 0.9);
    for (const [bx, by, r] of [[C - 9, 9, 1.8], [C - 3, 5.5, 1.3]]) shape(x, (c) => c.arc(bx, by, r, 0, Math.PI * 2), '#c8ff8a', INK, 1);
  },
  ruthless: (x) => {
    heart(x, C, C + 2, 1.15, '#ff8a8a', '#8a0e20');
    dagger(x, C + 2, C - 1, -Math.PI * 0.72, 1.1);
    drop(x, 10, 42, 0.22, '#ff8a7a', '#7a0a12');
  },
  deathmark: (x) => {
    glow(x, C, C + 4, 20, '#ff2a3a', 0.7);
    arc(x, C, C + 5, 13, 0, Math.PI * 2, INK, 4.4);
    arc(x, C, C + 5, 13, 0, Math.PI * 2, '#ff4a4a', 2.4);
    for (const d of [-1, 1]) inked(x, [[C - 8, C + 5 - d * 8], [C + 8, C + 5 + d * 8]], '#ff4a4a', 2.6);
    dagger(x, C, C - 3, Math.PI, 1.05, BLOODED);
    drop(x, C, 44, 0.2, '#ff8a7a', '#7a0a12');
  },

  /* rogue · swiftblade */
  quickness: (x) => {
    for (const [x0, yy] of [[4, 12], [7, 36]]) stroke(x, [[x0, yy], [x0 + 24, yy]], 'rgba(255,255,255,0.7)', 1.8);
    for (const [k, a] of [[2, 0.2], [1, 0.42]]) ctx2(x, () => {
      x.globalAlpha = a;
      dagger(x, C + 3 - k * 7, C, Math.PI / 2, 1.0);
    });
    dagger(x, C + 3, C, Math.PI / 2, 1.0);
  },
  fleetfooted: (x) => {
    wing(x, C - 3, C - 2, 0.95, -1);
    boot(x, C + 5, C + 3, 1.0);
  },
  adrenaline: (x) => {
    glow(x, C, C, 18, '#fff0a0', 0.5);
    heart(x, C, C + 1, 1.2, '#ff9a7a', '#b0281e');
    const beat = [[5, C + 2], [15, C + 2], [19, C - 7], [C, C + 10], [28, C - 3], [31, C + 2], [43, C + 2]];
    inked(x, beat, '#ffffff', 2);
  },
  nimble: (x) => {
    arc(x, C, C, 18, Math.PI * 0.95, Math.PI * 1.55, 'rgba(255,255,255,0.75)', 1.8);
    arc(x, C, C, 18, -Math.PI * 0.05, Math.PI * 0.55, 'rgba(255,255,255,0.75)', 1.8);
    for (const [rot, a] of [[-0.9, 0.2], [-0.15, 0.4]]) ctx2(x, () => {
      x.globalAlpha = a;
      dagger(x, C, C, rot, 0.95);
    });
    dagger(x, C, C, 0.6, 0.95);
    star(x, 36, 9, 3.6, '#ffffff');
  },
  relentless: (x) => {
    for (const [dx, hot] of [[-8, 0], [3, 0], [14, 1]]) {
      if (hot) glow(x, C + dx - 2, C + 2, 12, '#fff2a0', 0.7);
      slash(x, C + dx + 22, C + 4, 26, Math.PI * 0.82, Math.PI * 1.22, 4.5, hot ? ['#ffffff', '#ffe070'] : ['#f4efe2', '#8a6a1e']);
    }
    star(x, 40, 11, 4, '#ffffff');
  },
  acrobat: (x) => {
    const end = Math.PI * 1.15;
    arc(x, C, C, 16, -Math.PI * 0.35, end, INK, 5);
    arc(x, C, C, 16, -Math.PI * 0.35, end, '#fff6c8', 2.6);
    withXf(x, C + Math.cos(end) * 16, C + Math.sin(end) * 16, end + Math.PI / 2, 1, () => shape(x, (c) => {
      c.moveTo(7, 0);
      c.lineTo(-3, -5.5);
      c.lineTo(-3, 5.5);
    }, '#fff6c8', INK, 1.4));
    withXf(x, C, C + 1, -0.6, 0.62, () => boot(x, -2, 0));
  },
  lightningreflexes: (x) => {
    eye(x, C - 2, C + 5, 1.0, '#4ad0ff');
    bolt(x, [[39, 4], [30, 14], [35, 16], [C - 1, C + 3]], '#fff6c0');
  },
  secondwind: (x) => {
    gust(x, 5, 13, 25, 4.5);
    gust(x, 9, 36, 25, -4.5);
    stroke(x, [[31, C + 1], [43, C + 1]], 'rgba(255,255,255,0.7)', 2);
    heart(x, C - 3, C + 1, 0.6, '#ff9a7a', '#b0281e');
  },
  thousandcuts: (x) => {
    glow(x, C, C, 21, '#fff0a0', 0.6);
    // Seven cuts through the middle, no two along the same line.
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI + 0.12;
      const r = 17 + (i % 3) * 2.4;
      withXf(x, C, C, a, 1, () => draw(x, `M${-r} 0Q0 ${-3.4 - (i % 2)} ${r} 0Q0 ${2.4 + (i % 2)} ${-r} 0Z`, i % 2 ? '#ffe070' : '#ffffff', INK, 1.3));
    }
    dagger(x, C, C + 1, 0.6, 1.02);
  },

  /* rogue · shadow */
  shadowcloak: (x) => {
    shape(x, (c) => {
      c.moveTo(C, 11);
      c.quadraticCurveTo(C + 21, 19, C + 19, 43);
      c.lineTo(C - 19, 43);
      c.quadraticCurveTo(C - 21, 19, C, 11);
    }, lin(x, 0, 11, 0, 43, [[0, '#4a3a8a'], [1, '#120c24']]), INK, 2);
    hood(x, C, C - 2, 0.85, ['#9a8ae0', '#2a1e54'], null);
    moon(x, C - 1, C + 6, 3.4);
    sparks(x, [[11, 38, 1.8], [36, 37, 2.2], [C, 40, 1.6]], '#d8ccff');
  },
  softstep: (x) => {
    ctx2(x, () => {
      x.setLineDash([2, 3]);
      for (const r of [16, 21]) arc(x, C, C, r, Math.PI * 0.2, Math.PI * 0.8, 'rgba(216,200,255,0.55)', 1.4);
      x.setLineDash([]);
    });
    glow(x, C, C, 14, '#b89aff', 0.5);
    footprint(x, C, C - 1, 0.25, 1.5);
  },
  premeditation: (x) => {
    crosshair(x, 13, 35, 6, '#ff6a7a');
    ctx2(x, () => {
      x.setLineDash([2.5, 2.5]);
      stroke(x, [[22, 26], [16, 32]], '#e8dcff', 1.6, 'butt');
      x.setLineDash([]);
    });
    dagger(x, 33, 14, -Math.PI * 0.75, 0.9, DUSK);
  },
  elusive: (x) => {
    // A figure coming apart: four slices of it, each further adrift and fainter.
    for (let i = 0; i < 4; i++) ctx2(x, () => {
      x.beginPath();
      x.rect(6 + i * 9, 0, 9, UNIT);
      x.clip();
      x.globalAlpha = 1 - i * 0.24;
      hood(x, C - 4 + i * i * 1.3, C + 3 - i * 1.6, 1.05, ['#9a8ae0', '#241a48']);
    });
  },
  nightstalker: (x) => {
    moon(x, 33, 13, 8);
    sparks(x, [[10, 9, 1.8], [19, 15, 1.3]], '#e8dcff');
    glow(x, C - 2, C + 9, 15, '#6a4aff', 0.5);
    for (const side of [-1, 1]) withXf(x, C - 2 + side * 8, C + 9, -side * 0.3, 1, () => {
      shape(x, (c) => {
        c.moveTo(-6.5, 0);
        c.quadraticCurveTo(0, -6, 6.5, 0);
        c.quadraticCurveTo(0, 6, -6.5, 0);
      }, rad(x, 0, 0, 7, [[0, '#ffffff'], [1, '#ffd24a']]), INK, 1.6);
      shape(x, (c) => c.ellipse(0, 0, 1, 2.6, 0, 0, Math.PI * 2), INK, null);
    });
  },
  cheatdeath: (x) => {
    glow(x, C, C, 18, '#d8a8ff', 0.45);
    heart(x, C, C + 2, 1.25, '#e8b0ff', '#5a2a9a');
    skull(x, C, C + 1, 0.55, '#e8e0f4');
  },
  dirtytricks: (x) => {
    cloud(x, 30, 15, 0.8, '#d8cce8', '#5a4a78');
    sparks(x, [[13, 9, 2], [41, 27, 1.8], [22, 19, 1.5]], '#f4e8c0');
    shape(x, (c) => {
      c.moveTo(11, 27);
      c.quadraticCurveTo(2, 40, 12, 43);
      c.lineTo(22, 43);
      c.quadraticCurveTo(31, 40, 22, 27);
    }, lin(x, 8, 27, 24, 43, [[0, '#c8a070'], [1, '#5a3a1e']]), INK, 2);
    shape(x, (c) => {
      c.moveTo(11.5, 25);
      c.lineTo(9, 19);
      c.lineTo(16.5, 22);
      c.lineTo(24, 19);
      c.lineTo(21.5, 25);
    }, '#b08a5a', INK, 1.6);
    shape(x, (c) => c.rect(10.5, 24.5, 12, 3.4), '#8a2a3a', INK, 1.4);
  },
  shadowveil: (x) => {
    glow(x, C, C, 20, '#7a5aff', 0.45);
    shield(x, C, C + 1, 1.05, ['#6a5ab8', '#161030'], [[0, '#d8ccff'], [0.5, '#8a7ad0'], [1, '#2a1e54']], () => moon(x, -1, -1, 6.5));
    ctx2(x, () => {
      x.globalAlpha = 0.75;
      cloud(x, 12, 38, 0.55, '#c8bcf0', '#4a3a80');
    });
  },
  shadowdance: (x) => {
    glow(x, C, C, 20, '#8a6aff', 0.6);
    slash(x, C, C, 20, Math.PI * 1.05, Math.PI * 1.8, 5, ['#ffffff', '#8a6aff']);
    slash(x, C, C, 20, Math.PI * 0.05, Math.PI * 0.8, 5, ['#ffffff', '#8a6aff']);
    dagger(x, C - 6, C, 0.45, 0.8, DUSK);
    dagger(x, C + 6, C, 0.45 + Math.PI, 0.8, DUSK);
  },

  ...NEW_SKILL_ART,
};

/** Which skill each canvas shows, or the function that paints its talent, to paint it again (repaintSkillArt). */
const shown = new WeakMap();

/** A colour (`#rrggbb`) taken towards black by `k`. */
const mix = (hex, k) => `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k))).join(',')})`;

/** One icon: the backdrop, the art over it, and a soft shade round the edge so every icon sits in the same frame. */
export function paintOn(canvas, art, tones, motif) {
  canvas.width = ICON_SIZE;
  canvas.height = ICON_SIZE;
  canvas.style.imageRendering = 'auto';
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, ICON_SIZE, ICON_SIZE);
  ctx.imageSmoothingEnabled = true;
  ctx.save();
  ctx.scale(ICON_SIZE / UNIT, ICON_SIZE / UNIT);
  backdrop(ctx, tones || ['#6a6a7c', '#0c0c12'], motif);
  ctx.save();
  // The art stays inside the frame.
  ctx.beginPath();
  ctx.rect(2.4, 2.4, UNIT - 4.8, UNIT - 4.8);
  ctx.clip();
  ctx.translate(C, C);
  ctx.scale(0.93, 0.93);
  ctx.translate(-C, -C);
  art(ctx);
  ctx.restore();
  ctx.fillStyle = rad(ctx, C, C, 33, [[0.68, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.5)']]);
  ctx.fillRect(3.7, 3.7, UNIT - 7.4, UNIT - 7.4);
  ctx.restore();
}

/** Paint a talent (an attribute or a weapon mastery) on a tile in the tint of its class. */
export function paintTalentArt(canvas, id, tint = '#8a8a9a') {
  shown.set(canvas, () => paintTalentArt(canvas, id, tint));
  paintOn(canvas, TALENT_ART[id] || ((x) => star(x, C, C, 14, '#fff6dc')), [mix(tint, 0.42), mix(tint, 0.9)]);
}

/** Paint a skill's icon. Returns false when the skill has no painted art. */
export function paintSkillArt(canvas, skill) {
  const draw = skill && (ICONS[skill.id]);
  if (!draw) {
    shown.delete(canvas);
    return false;
  }
  shown.set(canvas, skill);
  paintOn(canvas, draw, BG[skill.pathId], MOTIF[skill.pathId]);
  return true;
}

/**
 * Paint every skill picture on the page again, as it was: the browser wipes them when it loses its graphics for a
 * moment (engine/graphicsLoss.js). Gives how many.
 */
export function repaintSkillArt(root = typeof document !== 'undefined' ? document : null) {
  let n = 0;
  for (const canvas of root?.querySelectorAll?.('canvas') || []) {
    const how = shown.get(canvas);
    if (typeof how === 'function') {
      how();
      n++;
    } else if (how && paintSkillArt(canvas, how)) n++;
  }
  return n;
}

export const ICON_IDS = Object.keys(ICONS);
