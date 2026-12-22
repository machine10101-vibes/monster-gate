/**
 * Monster trophies: the parts of the monster a piece of gear was made from, worn on the
 * gear itself. Every armour piece of a monster family carries that monster's own
 * silhouette (horns, fins, crystals, spikes, fur and claws), and each family has its own
 * shield and spell-book cover instead of one shared template in five colours.
 *
 *   Budgefang   swept cream horns, ear frills, dorsal spines, folded wings, knee claws
 *   Darksycle   pale blade horns, blue crystal back fins, scythe blades on the arms
 *   Volcanum    obsidian horns with ember cores, magma spikes, glowing shard pauldrons
 *   Grandiose   sea-green sail fins on helm, back, arms and calves, nacre spines, pearls
 *   Snow Yeti   tusks, an ice crown, shaggy fur mantle and cuffs, icicles and ice claws
 *   Varkarn     mammoth tusks and ruby eyes on the helm, a spiked gold-banded carapace dome on the back,
 *               domed chitin pauldrons, lapped bracers, tusk knee guards and fur at every edge
 *   Morrowgaunt a crown of antlers hung with a grave lantern on the helm, a ribcage of bone over green fire on the
 *               back, antler-tined pauldrons with shroud, bone bracers, bronze knee bosses and bronze hooves
 *   Bellwarden  crab eye stalks and a verdigris bell spire on the helm, a little drowned belfry on the back,
 *               crab-claw pauldrons, a cutting-claw spur on the arm, barnacles, starfish and kelp
 *   Skyrend     a crest of lit copper quills, white ear tufts and a gold beak-brow on the helm, half-spread wings
 *               and a storm eye on the back, pinion pauldrons, fletched forearms and gold eagle talons
 *   Quagmaw     toad eyes, a row of gator teeth and a glowing eel lure on the helm, a hump of moss-slick hide sprouting
 *               grave reeds over a drowned lantern on the back, gator-snout pauldrons, fang spurs, webbed claws
 *
 * Trophies are sculpted in the frame of the joint they hang from, in voxels of
 * TROPHY_SIZE (three to a body voxel): x to the hunter's right, y up, z forward.
 * Limb trophies are drawn for the right side and mirrored for the left.
 */
import { BUDGE } from '../data/budge.js';
import { DARK } from '../data/darksycle.js';
import { VOLC } from '../data/volcanum.js';
import { YETI } from '../data/yeti.js';
import { VARK } from '../data/varkarn.js';
import { ironhideBulwark } from './ironhide.js';
import { tidescaleShield } from './armorGrandiose.js';
import { chitin, rubyEye, V_TUSK, V_CRYSTAL, V_FUR } from './weaponsVark.js';
import { MORROW } from '../data/morrowgaunt.js';
import { M_ANTLER, M_FIRE } from './weaponsMorrow.js';
import { BELL } from '../data/bellwarden.js';
import { VEL } from '../data/velthra.js';
import { bark as velBark, bloom, V_THORN } from './weaponsVelthra.js';
import { SKY } from '../data/skyrend.js';
import { feather as skyFeather, lightning as skyLightning, stormEye as skyEye, copperCol as skyCopper } from './weaponsSkyrend.js';
import { QUAG } from '../data/quagmaw.js';
import { hideCol as quagHide, Q_TOOTH, Q_WISP } from './weaponsQuag.js';
import { GRIM } from '../data/grimthresh.js';
import { rustIron, gourdLantern, wickerCage, G_TINE } from './weaponsGrim.js';
import { SOBEK } from '../data/sobekar.js';
import { slateHide, bellyHide, spineBone, scute, fang, hookClaw, sailFin, quill } from './weaponsSobek.js';
import { J, shade, mix, hash3, curve, tube, horn, crystal, eyeGem, scaleCol, vnoise } from './monsterKit.js';

export const TROPHY_SIZE = 0.01;

/** Monster family of an armour, shield or book set id, or null for smithed and other gear. */
export function trophyFamily(setId) {
  const id = String(setId || '');
  if (id.startsWith('budge')) return 'budge';
  if (id.startsWith('dark')) return 'dark';
  if (id.startsWith('volc')) return 'volc';
  if (id.startsWith('grandiose')) return 'grand';
  if (id.startsWith('yeti')) return 'yeti';
  if (id.startsWith('vark')) return 'vark';
  if (id.startsWith('morrow')) return 'morrow';
  if (id.startsWith('bellwarden')) return 'bell';
  if (id.startsWith('velth')) return 'velth';
  if (id.startsWith('skyr')) return 'skyr';
  if (id.startsWith('quag')) return 'quag';
  if (id.startsWith('grimthresh')) return 'grim';
  if (id.startsWith('sobekar')) return 'sobek';
  return null;
}

/* ------------------------------ palettes ------------------------------ */

const SEA = { scaleLo: 0x0c3a4a, scale: 0x14607a, scaleHi: 0x2a92a8, silver: 0xc8d4e0, edge: 0xf4f8ff, glow: 0x6ae8ff, pearl: 0xdff4ff, fin: 0x3ec8a0, finHi: 0x9af0d0, coral: 0xff8aa8 };
const B_HORN = { root: BUDGE.hornDark, body: BUDGE.horn, tip: BUDGE.claw };
const B_FIN = { ray: BUDGE.scaleLo, body: BUDGE.membrane, hi: BUDGE.membraneHi, edge: BUDGE.scaleHi };
const D_BLADE = { root: DARK.bladeDark, body: DARK.blade, tip: DARK.edge };
const D_BLUE = { core: 0xe6f4ff, mid: 0x6ab8ff, skin: 0x3a78d8 };
const D_VIOLET = { core: DARK.glowHi, mid: DARK.glow, skin: 0x7a4cc8 };
const V_OBS = { root: VOLC.scale, body: 0x4a4650, tip: VOLC.trim };
const V_SHARD = { core: VOLC.glowHi, mid: VOLC.glow, skin: VOLC.scale };
const G_NACRE = { root: 0xb0b8cc, body: 0xe8e2f0, tip: SEA.edge };
const G_FIN = { ray: SEA.silver, body: SEA.fin, hi: SEA.finHi, edge: SEA.edge, vein: SEA.glow };
const Y_FANG = { root: YETI.fangLo, body: YETI.fang, tip: 0xffffff };
const Y_ICE = { core: YETI.glowHi, mid: YETI.glow, skin: YETI.ice };
const Y_CLAW = { root: YETI.clawDark, body: YETI.claw, tip: YETI.clawTip };
const Y_FUR = [YETI.furLo, YETI.fur, YETI.furHi, YETI.furWhite];

/* ------------------------------ shapes ------------------------------ */

const bez = (a, m, b) => curve((t) => [0, 1, 2].map((i) => (1 - t) * (1 - t) * a[i] + 2 * (1 - t) * t * m[i] + t * t * b[i]), Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 1.2);

/** A curved horn, claw or spike from a through m to b. */
function spike(c, a, m, b, r0, cols, o = {}) {
  horn(c, bez(a, m, b), r0, o.r1 ?? 0.55, cols, { ridges: o.ridges ?? 4, glow: o.glow || null, seed: o.seed ?? 150, tipFrom: o.tipFrom ?? 0.8 });
}

/** A flat blade (scythe edge) from a through m to b: wide in the plane, thin across it. */
function flatBlade(c, a, m, b, w, cols, seed = 310) {
  tube(c, bez(a, m, b), (t) => Math.max(0.7, w * (1 - t ** 1.6)), (t, d, x, y, z) => J(d > 0.72 ? cols.tip : t < 0.2 ? cols.root : cols.body, x, y, z, seed, 0.03), false, 0.42);
}

/** Two-voxel-thick membrane filling the triangle o, a, b. */
function web(c, o, a, b, cols, seed = 320) {
  const n = Math.ceil(Math.max(Math.hypot(a[0] - o[0], a[1] - o[1], a[2] - o[2]), Math.hypot(b[0] - o[0], b[1] - o[1], b[2] - o[2])) * 1.7);
  // Thicken across the axis the web is thinnest in.
  const nx = Math.abs((a[1] - o[1]) * (b[2] - o[2]) - (a[2] - o[2]) * (b[1] - o[1]));
  const ny = Math.abs((a[2] - o[2]) * (b[0] - o[0]) - (a[0] - o[0]) * (b[2] - o[2]));
  const nz = Math.abs((a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]));
  const ax = nx >= ny && nx >= nz ? 0 : ny >= nz ? 1 : 2;
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= n - i; j++) {
      const u = i / n;
      const v = j / n;
      // A scalloped trailing edge, like a real fin between its rays.
      if (u + v > 0.97 - 0.1 * Math.sin((u / Math.max(0.001, u + v)) * Math.PI)) continue;
      const p = [0, 1, 2].map((k) => o[k] + (a[k] - o[k]) * u + (b[k] - o[k]) * v);
      const band = Math.floor((u + v) * 5);
      const vein = cols.vein && Math.abs(u - v) < 0.035 && u + v > 0.2;
      const col = vein ? cols.vein : u + v > 0.84 ? cols.edge : J(band % 2 ? cols.hi : cols.body, Math.round(p[0]), Math.round(p[1]), Math.round(p[2]), seed, 0.05);
      c.set(p[0], p[1], p[2], col, !!vein);
      p[ax] += 1;
      c.set(p[0], p[1], p[2], vein ? cols.vein : shade(col, 0.9), !!vein);
    }
}

/** A fin: rays from o to each tip with membrane between neighbours. */
function fan(c, o, tips, cols, o2 = {}) {
  for (let i = 0; i < tips.length - 1; i++) web(c, o, tips[i], tips[i + 1], cols, 320 + i);
  for (const tip of tips) tube(c, bez(o, [(o[0] + tip[0]) / 2, (o[1] + tip[1]) / 2 + (o2.arch || 0), (o[2] + tip[2]) / 2], tip), (t) => (o2.r ?? 1.5) * (1 - t * 0.6), (t, d, x, y, z) => J(t > 0.85 ? cols.edge : cols.ray, x, y, z, 331, 0.04));
}

/** Shaggy fur hanging off an arc around the y axis (angles from +x toward +z). */
function furBand(c, cy, rx, rz, len, a0, a1, seed = 340, out = 0.55, cols = Y_FUR) {
  const n = Math.max(5, Math.round(((rx + rz) / 2) * Math.abs(a1 - a0) * 0.62));
  for (let s = 0; s <= n; s++) {
    const a = a0 + ((a1 - a0) * s) / n + (hash3(s, 1, 0, seed) - 0.5) * 0.08;
    const l = len * (0.55 + hash3(s, 2, 0, seed) * 0.75);
    let x = Math.cos(a) * rx;
    let z = Math.sin(a) * rz;
    let y = cy + (hash3(s, 3, 0, seed) - 0.5) * 2.5;
    for (let k = 0; k < l; k++) {
      const f = k / l;
      const col = cols[f > 0.8 ? 3 : f > 0.5 ? 2 : f > 0.2 ? 1 : 0];
      c.set(x, y, z, J(col, s, k, 0, seed + 1, 0.04));
      if (k < l * 0.75) c.set(x + Math.sin(a), y, z - Math.cos(a), J(col, s, k, 1, seed + 2, 0.04));
      x += Math.cos(a) * out * (1 - f * 0.6);
      z += Math.sin(a) * out * (1 - f * 0.6);
      y -= 0.45 + f * 0.9;
    }
  }
}

/* ------------------------------ families ------------------------------ */

const FAMILY = {
  budge: {
    head(c) {
      for (const s of [-1, 1]) {
        spike(c, [s * 14, 33, -2], [s * 22, 46, -6], [s * 23, 58, -20], 3.4, B_HORN, { ridges: 6 });
        spike(c, [s * 8, 37, -6], [s * 10, 45, -12], [s * 9, 49, -20], 2.1, B_HORN, { ridges: 3 });
        // Ear frill: three rays and their webbing behind each cheek.
        fan(c, [s * 20, 22, -4], [[s * 29, 34, -12], [s * 33, 24, -15], [s * 30, 13, -13]], B_FIN, { r: 1.2 });
      }
      spike(c, [0, 34, 16], [0, 40, 21], [0, 46, 20], 2.2, B_HORN, { ridges: 2 });
    },
    back(c) {
      for (const [y, l] of [[60, 9], [48, 11], [36, 10], [24, 8], [12, 6]]) spike(c, [0, y, -17], [0, y + l * 0.3, -20 - l * 0.7], [0, y + l * 0.9, -21 - l], 2.6, B_HORN, { ridges: 2, seed: 151 + y });
      for (const s of [-1, 1]) fan(c, [s * 9, 52, -19], [[s * 15, 70, -30], [s * 25, 62, -33], [s * 27, 48, -32], [s * 20, 36, -28]], B_FIN, { r: 1.4, arch: 2 });
    },
    shoulder(c) {
      spike(c, [6, 10, 2], [16, 18, 2], [24, 30, 0], 3, B_HORN, { ridges: 4 });
      spike(c, [5, 10, -6], [12, 16, -11], [17, 25, -16], 2.2, B_HORN, { ridges: 3 });
    },
    forearm(c) {
      fan(c, [10, -5, -6], [[18, 4, -15], [21, -8, -16], [17, -18, -12]], B_FIN, { r: 1.2 });
    },
    knee(c) {
      spike(c, [0, -2, 10], [0, 3, 19], [0, 12, 21], 2.8, B_HORN, { ridges: 2 });
    },
  },

  dark: {
    head(c) {
      for (const s of [-1, 1]) {
        flatBlade(c, [s * 15, 31, 2], [s * 23, 47, -8], [s * 19, 52, -36], 4.6, D_BLADE);
        flatBlade(c, [s * 17, 20, -4], [s * 25, 24, -14], [s * 22, 30, -30], 3, D_BLADE, 311);
      }
      for (const [z, l] of [[6, 5], [-2, 8], [-11, 11]]) crystal(c, [0, 40 + l * 0.5, z], [0, 1, -0.45], l, 2.4, D_BLUE);
    },
    back(c) {
      for (const [y, l, r] of [[62, 15, 3.6], [49, 19, 4.2], [35, 15, 3.6], [22, 10, 2.8]]) crystal(c, [0, y + l * 0.35, -22 - l * 0.55], [0, 0.55, -1], l, r, D_BLUE, { seed: 181 + y });
      for (const s of [-1, 1]) crystal(c, [s * 10, 56, -24], [s * 0.5, 0.6, -1], 9, 2.4, D_VIOLET);
    },
    shoulder(c) {
      flatBlade(c, [5, 10, 0], [26, 20, -2], [20, 42, -12], 5, D_BLADE, 312);
      crystal(c, [9, 20, 6], [0.4, 1, 0.2], 6, 2.2, D_VIOLET);
    },
    forearm(c) {
      // The Darksycle's arm scythe: a blade lying along the forearm that hooks back past the elbow.
      flatBlade(c, [12, -19, 0], [21, -6, -3], [14, 14, -18], 4.6, D_BLADE, 313);
    },
    knee(c) {
      flatBlade(c, [0, -6, 10], [0, 4, 22], [0, 16, 16], 3.4, D_BLADE, 314);
    },
  },

  volc: {
    head(c) {
      for (const s of [-1, 1]) {
        spike(c, [s * 15, 32, -3], [s * 31, 38, -8], [s * 27, 58, 6], 5, V_OBS, { ridges: 7, glow: VOLC.glow, r1: 1.2, tipFrom: 0.86 });
        spike(c, [s * 12, 36, -12], [s * 19, 46, -20], [s * 15, 55, -28], 3, V_OBS, { ridges: 3, glow: VOLC.glow, r1: 1 });
      }
      for (let i = 0; i < 5; i++) crystal(c, [(i - 2) * 6, 41 + (i % 2) * 2, -12 + Math.abs(i - 2) * 3], [(i - 2) * 0.15, 1, -0.3], 5 + (i % 2) * 2, 1.8, V_SHARD, { seed: 182 + i });
    },
    back(c) {
      for (const [x, y, l] of [[0, 60, 14], [-9, 52, 11], [9, 52, 11], [0, 44, 12], [-7, 34, 9], [7, 34, 9], [0, 24, 8]]) spike(c, [x, y, -17], [x * 1.2, y + l * 0.35, -20 - l * 0.6], [x * 1.5, y + l, -21 - l * 0.9], 3.3, V_OBS, { ridges: 3, glow: VOLC.glow, r1: 1, seed: 152 + y + x });
      // The furnace in its back: a magma core between the shoulder blades.
      for (let y = 40; y <= 50; y++) for (let x = -3; x <= 3; x++) if (Math.abs(x) + Math.abs(y - 45) * 0.6 < 4) c.set(x, y, -22, Math.abs(x) < 2 ? VOLC.glowHi : VOLC.glow, true);
    },
    shoulder(c) {
      crystal(c, [12, 20, 0], [0.55, 1, 0], 14, 4.2, V_SHARD);
      crystal(c, [8, 16, -8], [0.3, 1, -0.6], 10, 3.2, V_SHARD, { seed: 183 });
      crystal(c, [9, 15, 8], [0.4, 1, 0.5], 8, 2.8, V_SHARD, { seed: 184 });
    },
    forearm(c) {
      for (const [y, l] of [[-4, 9], [-11, 7], [-17, 5]]) spike(c, [9, y, -3], [16, y + 1, -5], [14 + l, y + l * 0.6, -8], 2.6, V_OBS, { ridges: 2, glow: VOLC.glow, r1: 1, seed: 153 + y });
    },
    knee(c) {
      crystal(c, [0, 3, 17], [0, 0.8, 1], 9, 3.2, V_SHARD, { seed: 185 });
    },
  },

  grand: {
    head(c) {
      // Dorsal sail running over the crown, and a fin behind each ear.
      fan(c, [0, 34, -2], [[0, 50, 12], [0, 58, 0], [0, 57, -14], [0, 48, -26], [0, 36, -30]], G_FIN, { r: 1.4 });
      for (const s of [-1, 1]) {
        fan(c, [s * 19, 24, -3], [[s * 30, 38, -10], [s * 35, 27, -15], [s * 32, 15, -14]], G_FIN, { r: 1.2 });
        spike(c, [s * 10, 36, 8], [s * 13, 43, 6], [s * 14, 49, -2], 1.8, G_NACRE, { ridges: 2 });
      }
    },
    back(c) {
      fan(c, [0, 38, -18], [[0, 72, -26], [0, 66, -38], [0, 52, -44], [0, 36, -42], [0, 20, -34], [0, 8, -24]], G_FIN, { r: 1.6 });
      for (const y of [58, 44, 30]) for (const s of [-1, 1]) spike(c, [s * 7, y, -18], [s * 11, y + 3, -24], [s * 13, y + 8, -27], 1.9, G_NACRE, { ridges: 2, seed: 154 + y });
    },
    shoulder(c) {
      fan(c, [7, 12, 0], [[16, 30, 8], [25, 30, 0], [28, 20, -9], [22, 9, -14]], G_FIN, { r: 1.4 });
      for (const z of [-5, 5]) c.set(8, 20, z, SEA.pearl, true);
    },
    forearm(c) {
      fan(c, [10, -6, -4], [[20, 6, -12], [24, -6, -15], [21, -17, -12], [14, -22, -7]], G_FIN, { r: 1.3 });
    },
    knee(c) {
      fan(c, [0, -8, -10], [[0, 2, -22], [0, -9, -26], [0, -20, -20]], G_FIN, { r: 1.2 });
      spike(c, [0, -2, 10], [0, 3, 18], [0, 10, 19], 2.2, G_NACRE, { ridges: 2 });
    },
    foot(c) {
      fan(c, [0, -4, -8], [[0, 4, -17], [0, -5, -20], [0, -11, -15]], G_FIN, { r: 1.1 });
    },
  },

  yeti: {
    head(c) {
      for (const s of [-1, 1]) spike(c, [s * 16, 7, 10], [s * 23, 6, 26], [s * 19, 24, 27], 3, Y_FANG, { ridges: 3 });
      for (let i = 0; i < 5; i++) {
        const a = -0.9 + i * 0.45;
        crystal(c, [Math.sin(a) * 15, 43 + (i === 2 ? 5 : i % 2 ? 2 : 0), -2 - Math.cos(a) * 3], [Math.sin(a) * 0.5, 1, -0.15], i === 2 ? 11 : 8, 2.6, Y_ICE, { seed: 186 + i });
      }
      furBand(c, 6, 21, 20, 13, -0.2, Math.PI + 0.2 - Math.PI * 2, 341, 0.7);
    },
    back(c) {
      furBand(c, 64, 25, 22, 22, Math.PI * 1.02, Math.PI * 1.98, 342, 0.5);
      for (const [x, y, l] of [[0, 62, 13], [-10, 56, 10], [10, 56, 10]]) crystal(c, [x, y + l * 0.4, -22 - l * 0.5], [x * 0.04, 0.6, -1], l, 3, Y_ICE, { seed: 187 + x });
    },
    shoulder(c) {
      furBand(c, 16, 20, 16, 15, -1.5, 1.5, 344, 0.6);
      // Layered guards flare out over the fur along the outside of the arm.
      for (let i = -22; i <= 22; i++) for (let y = 0; y < 10; y++) {
        const a = i / 14;
        const r = 20 - y * 0.55;
        const drop = Math.round(Math.cos(a * 6) * 1.8);
        const col = y === 0 || y === 9 ? YETI.trim : y < 3 ? YETI.iceDeep : Math.cos(a * 6) > 0 ? YETI.ice : 0x214573;
        for (let j = 0; j <= 2; j++) c.set(Math.cos(a) * (r - j), 15 + y - drop, Math.sin(a) * (r - j), col);
      }
      crystal(c, [10, 22, 0], [0.5, 1, 0], 12, 3.4, Y_ICE, { seed: 188 });
      crystal(c, [7, 20, -7], [0.2, 1, -0.6], 8, 2.6, Y_ICE, { seed: 189 });
    },
    forearm(c) {
      furBand(c, -2, 14, 14, 11, 0, Math.PI * 2, 345, 0.45);
      for (const z of [-5, 0, 5]) spike(c, [9, -17, z], [15, -20, z], [17, -27, z * 1.2], 1.7, Y_CLAW, { ridges: 0, tipFrom: 0.5 });
    },
    knee(c) {
      crystal(c, [0, 3, 16], [0, 0.8, 1], 8, 2.8, Y_ICE, { seed: 190 });
    },
    foot(c) {
      furBand(c, 2, 14, 14, 8, 0, Math.PI * 2, 347, 0.4);
    },
  },
};

/* ------------------------------ Varkarn ------------------------------ */

/** A gold band round the root of a tusk or spike. */
function goldCuff(c, p, r) {
  tube(c, [p], r, (t, d, x, y, z) => (d > 0.45 ? J(d > 0.8 ? VARK.goldHi : VARK.gold, x, y, z, 460, 0.04) : null));
}

/**
 * Half an ellipsoid of lapped chitin plate, gold at the rim and at every plate edge. `at` is its centre, `rad` its
 * radii, `inside(dx, dy, dz)` is how far a voxel is inside the cut that leaves the half (the rim is gold), and
 * `along` picks the axis the plates lap down (1 y, 2 z).
 */
function carapace(c, at, rad, inside, along = 1, size = 9, seed = 461) {
  const [rx, ry, rz] = rad;
  for (let z = Math.floor(at[2] - rz); z <= at[2] + rz; z++)
    for (let y = Math.floor(at[1] - ry); y <= at[1] + ry; y++)
      for (let x = Math.floor(at[0] - rx); x <= at[0] + rx; x++) {
        const d = [x + 0.5 - at[0], y + 0.5 - at[1], z + 0.5 - at[2]];
        const cut = inside(d[0], d[1], d[2]);
        if (cut <= 0) continue;
        const m = Math.hypot(d[0] / rx, d[1] / ry, d[2] / rz);
        if (m > 1) continue;
        const rim = cut < 2.2;
        const lap = along === 1 ? y : z;
        const across = along === 1 ? x - at[0] : x - at[0];
        const seam = Math.abs(d[0]) < 1 && along === 1;
        c.set(x, y, z, rim ? J(VARK.gold, x, y, z, seed, 0.04) : seam ? J(VARK.goldLo, x, y, z, seed + 1, 0.04) : chitin(x, z, -lap, size, across, seed + 2));
      }
}

FAMILY.vark = {
  head(c) {
    for (const s of [-1, 1]) {
      // Mammoth tusks: out of the jaw, down and forward, then curling up.
      spike(c, [s * 17, 7, 9], [s * 30, -5, 22], [s * 23, 14, 35], 3.3, V_TUSK, { ridges: 7, seed: 462 });
      goldCuff(c, [s * 18, 6, 10], 4);
      // Horn spikes sweeping back off the brow, and a ruby compound eye in gold on each temple.
      spike(c, [s * 14, 33, 2], [s * 24, 41, -4], [s * 22, 53, -12], 2.8, V_TUSK, { ridges: 4, seed: 463 });
      goldCuff(c, [s * 15, 34, 1], 3.4);
      rubyEye(c, [s * 19.5, 24, 6], 4.4, 0, s, 464);
    }
    // The ridge of its carapace over the crown.
    for (const [z, l] of [[10, 7], [1, 10], [-9, 8]]) spike(c, [0, 39, z], [0, 40 + l * 0.6, z - 1], [0, 40 + l, z - 4], 2.4, V_TUSK, { ridges: 2, seed: 465 + z });
  },
  back(c) {
    // A spiked carapace dome: lapped plates edged in gold, a ridge of horn spikes down the middle and a row either side.
    carapace(c, [0, 41, -16], [18, 28, 12], (dx, dy, dz) => -dz, 1, 10, 467);
    for (const [x, y, l] of [[0, 62, 12], [0, 50, 14], [0, 38, 13], [0, 26, 10], [-10, 55, 9], [10, 55, 9], [-11, 42, 10], [11, 42, 10], [-9, 29, 8], [9, 29, 8]]) {
      const z0 = -16 - 12 * Math.sqrt(Math.max(0.05, 1 - (x / 18) ** 2 - ((y - 41) / 28) ** 2)) + 1.5;
      spike(c, [x, y, z0], [x * 1.15, y + l * 0.35, z0 - l * 0.6], [x * 1.3, y + l * 0.95, z0 - l * 0.8], 2.7, V_TUSK, { ridges: 3, seed: 468 + y + x });
      goldCuff(c, [x, y, z0], 3.3);
    }
    // The vein shows through between the plates.
    for (const y of [56, 44, 32]) for (const s of [-1, 1]) c.set(s * 5, y, -27, VARK.crystal, true);
  },
  shoulder(c) {
    carapace(c, [7, 9, 0], [15, 13, 13], (dx, dy) => Math.min(dy, dx + 9), 2, 7, 470);
    spike(c, [10, 19, 1], [20, 25, 1], [25, 37, -2], 2.9, V_TUSK, { ridges: 5, seed: 471 });
    goldCuff(c, [11, 20, 1], 3.6);
    spike(c, [7, 19, -8], [12, 25, -13], [14, 32, -17], 2, V_TUSK, { ridges: 3, seed: 472 });
    furBand(c, 10, 17, 13, 8, -1.35, 1.35, 473, 0.5, V_FUR);
  },
  forearm(c) {
    // Three lapped bracer plates down the outside of the arm, and a tusk spur hooking back past the elbow.
    for (let y = -19; y <= 3; y++)
      for (let z = -7; z <= 7; z++) {
        const bulge = Math.sqrt(Math.max(0, 1 - (z / 8.5) ** 2));
        if (bulge < 0.3) continue;
        const v = ((y + 19) % 8);
        const x = 8 + bulge * 3.4 + (v > 5 ? 0.8 : 0);
        const edge = Math.abs(z) >= 6;
        const col = v === 7 || edge ? J(VARK.gold, 0, y, z, 474, 0.04) : v === 6 ? J(VARK.plateHi, 0, y, z, 475, 0.04) : v === 0 ? J(VARK.plateLo, 0, y, z, 476, 0.04) : J(VARK.plate, 0, y, z, 477, 0.04);
        c.set(x, y, z, col);
        c.set(x - 1, y, z, shade(col, 0.85));
      }
    spike(c, [10, 1, -4], [17, 7, -10], [13, 17, -17], 2.3, V_TUSK, { ridges: 4, seed: 478 });
  },
  knee(c) {
    // A gold-rimmed knee boss with a ruby eye, under a short tusk.
    rubyEye(c, [0, -2, 11.5], 5.4, 2, 1, 480);
    spike(c, [0, 2, 11], [0, 5, 18], [0, 11, 18], 2.5, V_TUSK, { ridges: 2, seed: 481 });
    goldCuff(c, [0, 3, 12], 3.3);
  },
  foot(c) {
    furBand(c, 3, 14, 14, 7, 0, Math.PI * 2, 482, 0.4, V_FUR);
  },
};

/* ---------------------------- Morrowgaunt ---------------------------- */

const MW = MORROW;
/** Barrow bronze, green with verdigris in patches. */
const mBronze = (x, y, z, seed = 520) => J(hash3(x >> 1, y >> 1, z >> 1, seed) > 0.78 ? MW.verdigris : (x + y + z) % 5 === 0 ? MW.bronzeHi : MW.bronze, x, y, z, seed + 1, 0.04);

/** A small grave lantern hanging down (-y) from p: a chain, a bronze cage and a green flame. */
function graveLantern(c, p, s = 1, chain = 4, seed = 521) {
  const [x, y, z] = p;
  for (let k = 0; k < chain; k++) c.set(x, y - k, z, k % 2 ? MW.iron : MW.ironHi);
  const top = y - chain;
  const h = Math.round(7 * s);
  const w = Math.max(2, Math.round(2.4 * s));
  for (let yy = top - h; yy <= top; yy++)
    for (let zz = z - w; zz <= z + w; zz++)
      for (let xx = x - w; xx <= x + w; xx++) {
        const rim = yy === top || yy === top - h;
        const bar = (xx === x - w || xx === x + w) && (zz === z - w || zz === z + w);
        if (rim || bar) c.set(xx, yy, zz, mBronze(xx, yy, zz, seed));
        else if (Math.abs(xx - x) < w - 0.5 && Math.abs(zz - z) < w - 0.5) c.set(xx, yy, zz, yy > top - h * 0.45 ? MW.fire : MW.fireHi, true);
      }
}

/** Strips of grey shroud hanging down (-y) along x from x0 to x1 at depth z. */
function shroudStrips(c, x0, x1, y, z, len, seed = 522) {
  for (let x = x0; x <= x1; x++) {
    const l = len - Math.round(hash3(x, seed, 0, 523) * len * 0.45);
    for (let k = 0; k < l; k++) c.set(x, y - k, z + Math.round(Math.sin(k * 0.3 + x) * 0.6), J(k > l - 3 ? MW.shroudLo : (x + k) % 5 === 0 ? MW.shroudHi : MW.shroud, x, k, z, seed + 1, 0.05));
  }
}

FAMILY.morrow = {
  head(c) {
    for (const s of [-1, 1]) {
      // An antler beam each side, branching up and back off the brow, tines along it.
      const beam = bez([s * 12, 34, 4], [s * 26, 48, 0], [s * 30, 66, -10]);
      horn(c, beam, 3.4, 0.8, M_ANTLER, { ridges: 7, seed: 524, tipFrom: 0.88 });
      for (const [k, dx, dy, dz] of [[0.3, 4, 10, 6], [0.55, -2, 12, 2], [0.8, 6, 8, -6]]) {
        const [bx, by, bz] = beam[Math.round(k * (beam.length - 1))];
        spike(c, [bx, by, bz], [bx + s * dx * 0.5, by + dy * 0.6, bz + dz * 0.5], [bx + s * dx, by + dy, bz + dz], 1.9, M_ANTLER, { ridges: 2, seed: 525 + k * 10 });
      }
      // Moss at the root, and a bronze burr.
      tube(c, [[s * 12, 34, 4]], 4.2, (t, d, x, y, z) => (d > 0.5 ? mBronze(x, y, z, 526) : null));
      for (let k = 0; k < 8; k++) c.set(s * (13 + (k % 3)), 37 + (k >> 2), 2 + (k % 4), hash3(k, s, 1, 527) > 0.5 ? MW.moss : MW.mossHi);
    }
    // A grave lantern swings from the right beam; green fire burns behind the visor.
    graveLantern(c, [24, 54, -2], 0.9, 5, 528);
    for (const s of [-1, 1]) for (let x = 4; x <= 7; x++) for (let y = 24; y <= 26; y++) c.set(s * x - (s < 0 ? 1 : 0), y, 15, y === 25 ? MW.fireHi : MW.fire, true);
  },
  back(c) {
    // A ribcage of old bone over the shoulders, green fire burning between the ribs, a shroud hung from it.
    for (let y = 18; y <= 58; y++)
      for (let x = -14; x <= 14; x++) {
        const z0 = -15 - 6 * Math.sqrt(Math.max(0, 1 - (x / 15) ** 2));
        const rib = (y - 18) % 7 < 3;
        const spine = Math.abs(x + 0.5) < 2;
        if (spine || rib) {
          c.set(x, y, z0, J(spine ? MW.boneLo : (y - 18) % 7 === 1 ? MW.boneHi : MW.bone, x, y, 0, 529, 0.04));
          c.set(x, y, z0 + 1, J(MW.boneLo, x, y, 1, 530, 0.04));
        } else if (Math.abs(x) < 12) c.set(x, y, z0 + 1.5, (x + y) % 4 === 0 ? MW.fireHi : MW.fire, true);
      }
    for (const s of [-1, 1]) spike(c, [s * 10, 58, -18], [s * 16, 66, -22], [s * 14, 76, -28], 2.6, M_ANTLER, { ridges: 3, seed: 531 });
    shroudStrips(c, -12, 12, 20, -21, 16, 532);
  },
  shoulder(c) {
    // A bronze pauldron, cracked and green at the edges, with a tine of antler rising off it and shroud below.
    for (let z = -11; z <= 11; z++)
      for (let x = -2; x <= 16; x++)
        for (let y = 4; y <= 20; y++) {
          const m = Math.hypot((x - 7) / 13, (y - 9) / 11, z / 12);
          if (m > 1 || y < 9 + Math.abs(z) * 0.1 - (x > 12 ? 4 : 0) || m < 0.82) continue;
          c.set(x, y, z, Math.abs(z) > 9.5 ? MW.bronzeHi : mBronze(x, y, z, 533));
        }
    spike(c, [10, 19, 1], [17, 27, 0], [20, 39, -4], 2.6, M_ANTLER, { ridges: 5, seed: 534 });
    spike(c, [15, 28, 0], [19, 30, 4], [23, 33, 7], 1.5, M_ANTLER, { ridges: 1, seed: 535 });
    for (let k = 0; k < 4; k++) c.set(16 + (k % 2), 12 - k, 5, MW.fire, true);
    for (let z = -9; z <= 9; z++) {
      const l = 6 + Math.round(hash3(z, 1, 0, 536) * 5);
      for (let k = 0; k < l; k++) c.set(15 + Math.round(k * 0.1), 7 - k, z, J(k > l - 2 ? MW.shroudLo : MW.shroud, z, k, 0, 537, 0.05));
    }
  },
  forearm(c) {
    // Bone splints bound with chain down the outside of the arm, a dew-claw of antler at the elbow.
    for (let y = -19; y <= 3; y++)
      for (let z = -6; z <= 6; z++) {
        const bulge = Math.sqrt(Math.max(0, 1 - (z / 7.5) ** 2));
        if (bulge < 0.3) continue;
        const x = 8 + bulge * 3;
        const band = (y + 19) % 8 === 0;
        const col = band ? J(MW.iron, 0, y, z, 538, 0.04) : Math.abs(z) % 3 === 0 ? J(MW.boneLo, 0, y, z, 539, 0.04) : J(MW.bone, 0, y, z, 540, 0.04);
        c.set(x, y, z, col);
        c.set(x - 1, y, z, shade(col, 0.85));
      }
    spike(c, [10, 1, -4], [16, 7, -10], [13, 16, -16], 2.1, M_ANTLER, { ridges: 3, seed: 541 });
  },
  knee(c) {
    // A bronze knee boss with an eye of grave-fire, a short tine above it.
    for (let z = 8; z <= 13; z++) for (let y = -8; y <= 4; y++) for (let x = -6; x <= 6; x++) {
      const m = Math.hypot(x / 6, (y + 2) / 6, (z - 10) / 3.5);
      if (m > 1) continue;
      c.set(x, y, z, m < 0.4 && z > 11 ? MW.fire : mBronze(x, y, z, 542), m < 0.4 && z > 11);
    }
    spike(c, [0, 3, 11], [0, 6, 16], [0, 12, 16], 2.2, M_ANTLER, { ridges: 2, seed: 543 });
  },
  foot(c) {
    // Cloven bronze hooves over the toes, cracked with grave-fire.
    for (const s of [-1, 1])
      for (let z = 2; z <= 16; z++)
        for (let x = 0; x <= 7; x++)
          for (let y = -1; y <= 5; y++) {
            const m = Math.hypot((x - 3.5) / 4.2, (y - 1.5) / 4, (z - 8) / 8.5);
            if (m > 1 || y > 5 - (z > 12 ? (z - 12) : 0)) continue;
            const xx = s > 0 ? x + 1 : -x - 2;
            const crack = z === 9 && y > 2;
            c.set(xx, y, z, crack ? MW.fire : mBronze(xx, y, z, 544), crack);
          }
  },
};

/* ----------------------------- Bellwarden ----------------------------- */

const B_CLAW = { root: BELL.coralLo, body: BELL.coral, tip: BELL.boneHi };
const B_STALK = { root: BELL.coralLo, body: BELL.coralMid, tip: BELL.eye };
const B_KELP = [BELL.kelpLo, BELL.kelp, BELL.kelpHi, BELL.moss];

/** Sea-worn ashlar for a voxel: grey-green blocks, dark joints. */
function bellStone(x, y, z, seed = 500) {
  const row = Math.floor(y / 3);
  if (((y % 3) + 3) % 3 === 0 || (((x + z + (row & 1) * 3) % 6) + 6) % 6 === 0) return J(BELL.mortar, x, y, z, seed, 0.04);
  const h = hash3(x >> 1, row, z >> 1, seed + 1);
  return J(h < 0.3 ? BELL.stoneMid : h > 0.85 ? BELL.stoneHi : BELL.stone, x, y, z, seed + 2, 0.05);
}

/**
 * A bronze bell gone green, its crown at `p` and its mouth `h` voxels along `dir` (a unit axis), `r` wide at the
 * lip, lit sea-green inside. `toW(a, u, v)` maps (along, across, across) to the sculpt frame.
 */
function drownedBell(c, p, r, h, dir = [0, -1, 0]) {
  const ax = dir.findIndex((v) => v !== 0);
  const sgn = dir[ax];
  const [ua, va] = [0, 1, 2].filter((i) => i !== ax);
  for (let a = 0; a <= h; a++) {
    const t = a / h;
    const rr = r * (0.42 + 0.38 * t ** 1.4 + (t > 0.85 ? (t - 0.85) * 1.6 : 0));
    const R = Math.ceil(rr) + 1;
    for (let u = -R; u <= R; u++)
      for (let v = -R; v <= R; v++) {
        const d = Math.hypot(u, v);
        if (d > rr) continue;
        const shell = d > rr - 1.6 || a === 0;
        const q = [0, 0, 0];
        q[ax] = p[ax] + sgn * a;
        q[ua] = p[ua] + u;
        q[va] = p[va] + v;
        if (!shell) { if (a > h - 2) c.set(q[0], q[1], q[2], BELL.glow, true); continue; }
        const lip = t > 0.86;
        const band = a === Math.round(h * 0.55);
        c.set(q[0], q[1], q[2], lip || band ? J(BELL.bronzeHi, q[0], q[1], q[2], 501, 0.04) : J(hash3(q[0], q[1], q[2], 502) > 0.75 ? BELL.verdiHi : BELL.verdi, q[0], q[1], q[2], 503, 0.04));
      }
  }
}

/** A five-armed orange starfish lying on the plane normal to axis `n` (0 x, 1 y, 2 z) at `p`. */
function starfish(c, p, n, r = 5, seed = 504) {
  const [ua, va] = [0, 1, 2].filter((i) => i !== n);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + hash3(k, 0, 0, seed) * 0.3;
    for (let s = 0; s <= r * 2; s++) {
      const f = s / (r * 2);
      const w = (1 - f) * 1.2;
      for (let o = -1; o <= 1; o++) {
        if (Math.abs(o) > w + 0.3) continue;
        const q = [...p];
        q[ua] = p[ua] + Math.cos(a) * f * r - Math.sin(a) * o * 0.6;
        q[va] = p[va] + Math.sin(a) * f * r + Math.cos(a) * o * 0.6;
        c.set(q[0], q[1], q[2], J(f < 0.2 ? 0xf4a060 : (s + o) % 3 === 0 ? 0xffc08a : BELL.starfish, k, s, o, seed + 1, 0.04));
      }
    }
  }
}

/** A cluster of barnacles round `p`: little white cones with dark mouths. */
function barnacles(c, p, spread, count, seed = 506) {
  for (let i = 0; i < count; i++) {
    const x = p[0] + (hash3(i, 1, 0, seed) - 0.5) * spread;
    const y = p[1] + (hash3(i, 2, 0, seed) - 0.5) * spread;
    const z = p[2] + (hash3(i, 3, 0, seed) - 0.5) * spread;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) c.set(x + dx, y, z + dz, J(BELL.barnacle, x + dx, y, z + dz, seed + 1, 0.05));
    c.set(x, y + 1, z, BELL.barnacleLo);
  }
}

FAMILY.bell = {
  head(c) {
    for (const s of [-1, 1]) {
      // The crab's eyes on long coral stalks, black with a lantern-yellow glint.
      spike(c, [s * 9, 34, 10], [s * 12, 44, 14], [s * 15, 52, 12], 2.3, B_STALK, { ridges: 5, seed: 507, r1: 1.2 });
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++)
        if (Math.hypot(dx, dy, dz) <= 2.4) c.set(s * 15 + dx, 53 + dy, 12 + dz, dx * s > 0 && dz > 0 && dy > 0 ? BELL.eyeHi : BELL.eye, dx * s > 0 && dz > 0 && dy > 0);
      // A cutting-claw cheek spur sweeping down past the jaw.
      spike(c, [s * 17, 14, 6], [s * 25, 6, 12], [s * 21, -4, 20], 2.6, B_CLAW, { ridges: 4, seed: 508 });
    }
    // A miniature belfry on the crown: stone posts round an open arch, a bell in it and a verdigris spire.
    for (let y = 38; y <= 47; y++) for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++) {
      const post = Math.abs(x) >= 4 && Math.abs(z) >= 4;
      if (y <= 39 || y >= 46 || post) c.set(x, y, z, bellStone(x, y, z, 509));
    }
    drownedBell(c, [0, 45, 0], 3.4, 5);
    for (let k = 0; k < 10; k++) {
      const r = 5.6 - k * 0.55;
      for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++) if (Math.abs(x) + Math.abs(z) * 0.4 <= r && Math.abs(z) + Math.abs(x) * 0.4 <= r) c.set(x, 48 + k, z, J(k % 3 === 2 ? BELL.verdiLo : BELL.verdi, x, k, z, 510, 0.04));
    }
    starfish(c, [18, 26, 0], 0, 4.5, 511);
  },
  back(c) {
    // The drowned belfry: a tower of ashlar with lit lancet windows, an open bell chamber and a green spire.
    for (let y = 8; y <= 54; y++) for (let x = -11; x <= 11; x++) for (let z = -31; z <= -17; z++) {
      const edge = Math.abs(x) >= 10 || z <= -30 || z >= -18;
      if (!edge) continue;
      const lx = ((x + 11) % 7) - 3;
      const window = z <= -30 && y >= 18 && y <= 34 && Math.abs(lx) <= 1 && !(y >= 33 && Math.abs(lx) === 1);
      const chamber = y >= 40 && y <= 50 && Math.abs(x) <= 6 && (z <= -30);
      const sideChamber = y >= 40 && y <= 50 && Math.abs(x) >= 10 && z >= -28 && z <= -20;
      if (chamber || sideChamber) continue;
      if (window) c.set(x, y, z, (y + x) % 4 === 0 ? BELL.glowHi : BELL.glow, true);
      else c.set(x, y, z, bellStone(x, y, z, 512));
    }
    drownedBell(c, [0, 50, -24], 5, 9);
    for (let k = 0; k < 16; k++) {
      const r = 12 - k * 0.75;
      for (let x = -12; x <= 12; x++) for (let z = -36; z <= -12; z++) if (Math.max(Math.abs(x), Math.abs(z + 24)) <= r) {
        const inner = Math.max(Math.abs(x), Math.abs(z + 24)) <= r - 1.5;
        if (inner && k < 15) continue;
        c.set(x, 55 + k, z, J(k % 4 === 3 ? BELL.verdiLo : hash3(x, k, z, 513) > 0.8 ? BELL.verdiHi : BELL.verdi, x, k, z, 514, 0.04));
      }
    }
    barnacles(c, [-6, 12, -31], 10, 7, 515);
    barnacles(c, [7, 46, -31], 6, 3, 516);
    starfish(c, [6, 26, -32], 2, 4, 517);
    // Kelp hanging off the eaves.
    for (const x of [-10, -3, 5, 10]) for (let k = 0; k < 18; k++) c.set(x + Math.round(Math.sin(k * 0.5 + x) * 1.2), 54 - k, -32, J(B_KELP[k % 4 === 3 ? 2 : k > 12 ? 0 : 1], x, k, 0, 518, 0.05));
  },
  shoulder(c) {
    // The crusher claw for a pauldron: a dome of coral plate with bone-white knobs and two blunt bone fingers.
    for (let y = 0; y <= 20; y++) for (let x = -6; x <= 20; x++) for (let z = -13; z <= 13; z++) {
      const d = Math.hypot((x - 7) / 14, (y - 6) / 13, z / 13);
      if (d > 1 || d < 0.8 || y < 2) continue;
      const knob = hash3(x >> 1, y >> 1, z >> 1, 519) > 0.9;
      c.set(x, y, z, y <= 3 ? J(BELL.bone, x, y, z, 520, 0.04) : knob ? BELL.boneHi : J(((x + z) & 3) === 0 ? BELL.coralHi : BELL.coral, x, y, z, 521, 0.04));
    }
    spike(c, [16, 14, 4], [26, 22, 8], [26, 32, 4], 3.6, B_CLAW, { ridges: 3, seed: 522 });
    spike(c, [15, 14, -4], [23, 18, -9], [27, 24, -6], 3, B_CLAW, { ridges: 3, seed: 523 });
    barnacles(c, [5, 18, 0], 9, 5, 524);
  },
  forearm(c) {
    // The cutting claw: a long bone-edged blade riding the outside of the arm.
    spike(c, [9, -18, 0], [18, -4, 2], [14, 14, 0], 3, B_CLAW, { ridges: 6, seed: 525, r1: 0.5 });
    for (let y = -16; y <= 2; y += 4) for (const z of [-3, 3]) c.set(10, y, z, J(BELL.bone, 0, y, z, 526, 0.04));
  },
  knee(c) {
    // A boss of barnacled coral with a starfish clinging to it.
    for (let y = -6; y <= 4; y++) for (let x = -6; x <= 6; x++) {
      const d = Math.hypot(x / 6, (y + 1) / 5.5);
      if (d > 1) continue;
      for (let z = 10; z <= 10 + Math.round((1 - d) * 3); z++) c.set(x, y, z, d > 0.82 ? J(BELL.bone, x, y, z, 527, 0.04) : J(BELL.coral, x, y, z, 528, 0.04));
    }
    starfish(c, [0, -1, 14], 2, 4, 529);
    spike(c, [0, 3, 11], [0, 7, 16], [0, 12, 16], 2.2, B_CLAW, { ridges: 2, seed: 530 });
  },
  foot(c) {
    furBand(c, 3, 14, 14, 7, 0, Math.PI * 2, 531, 0.35, B_KELP);
    barnacles(c, [0, 2, 13], 8, 3, 532);
  },
};

/* ------------------------------ Velthra ------------------------------ */

const L_WING = { ray: VEL.vein, body: VEL.wing, hi: VEL.wingHi, edge: VEL.wingLo, vein: VEL.veinHi };
const L_LEAF = { ray: VEL.leafLo, body: VEL.leaf, hi: VEL.leafHi, edge: VEL.mossHi, vein: null };

/** A short twist of briar from a through m to b, with red thorns standing off it. */
function briar(c, a, m, b, r = 1.2, seed = 600) {
  const pts = bez(a, m, b);
  tube(c, pts, r, (t, d, x, y, z) => J(d > 0.6 ? VEL.thornHi : VEL.thorn, x, y, z, seed, 0.04));
  for (let i = 2; i < pts.length - 1; i += 3) {
    const [x, y, z] = pts[i];
    const k = hash3(i, seed, 0, 601) * Math.PI * 2;
    c.set(x + Math.cos(k) * (r + 1), y + 0.6, z + Math.sin(k) * (r + 1), VEL.rose);
  }
}

FAMILY.velth = {
  head(c) {
    // A crown of blackthorn rising round the brow with crimson blooms between the points.
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.17;
      const x = Math.cos(a) * 15, z = Math.sin(a) * 13 + 2;
      const l = i % 2 ? 9 : 13;
      spike(c, [x, 31, z], [x * 1.08, 31 + l * 0.6, z * 1.08], [x * 1.25, 31 + l, z * 1.2 - 2], 2.4, V_THORN, { ridges: 3, seed: 602 + i });
      if (i % 2) bloom(c, [Math.cos(a + 0.35) * 14, 33, Math.sin(a + 0.35) * 12 + 2], 4.2, 1, 1, 603 + i);
    }
    // Two long mantis antennae sweeping back off the brow, and a mandible hooking in at each cheek.
    for (const s of [-1, 1]) {
      spike(c, [s * 6, 30, 12], [s * 12, 44, 6], [s * 20, 50, -10], 1.4, { root: VEL.barkMid, body: VEL.bark, tip: VEL.sapHi }, { ridges: 6, r1: 0.6, seed: 612 });
      spike(c, [s * 16, 8, 11], [s * 19, 2, 20], [s * 8, 3, 26], 2.4, V_THORN, { ridges: 3, seed: 613 });
    }
  },
  back(c) {
    // A pair of folded wing-leaves veined in gold, a ridge of thorns down the spine between them.
    for (const s of [-1, 1]) {
      fan(c, [s * 3, 58, -14], [[s * 10, 64, -22], [s * 20, 50, -22], [s * 22, 30, -20], [s * 16, 10, -18], [s * 7, 0, -16]], L_WING, { r: 1.1 });
      fan(c, [s * 4, 52, -16], [[s * 14, 44, -24], [s * 15, 24, -23], [s * 9, 12, -21]], L_LEAF, { r: 0.9 });
    }
    for (const [y, l] of [[60, 9], [50, 11], [40, 11], [30, 10], [20, 8]]) spike(c, [0, y, -19], [0, y + l * 0.4, -19 - l * 0.6], [0, y + l * 0.9, -19 - l * 0.8], 2.2, V_THORN, { ridges: 2, seed: 620 + y });
    bloom(c, [0, 45, -22], 5, 2, -1, 625);
  },
  shoulder(c) {
    // A knot of bark and briar on the pauldron, a rose blooming from it and two hooked thorns sweeping out.
    K_ball(c, [8, 12, 0], 8);
    bloom(c, [9, 21, 1], 6, 1, 1, 630);
    spike(c, [12, 18, 2], [22, 24, 2], [26, 34, -3], 2.7, V_THORN, { ridges: 4, seed: 631 });
    spike(c, [7, 18, -7], [12, 24, -12], [13, 31, -16], 1.9, V_THORN, { ridges: 3, seed: 632 });
    fan(c, [8, 12, 6], [[18, 10, 14], [22, 6, 8], [20, 2, 0]], L_LEAF, { r: 0.8 });
  },
  forearm(c) {
    // Her folded scythe, worn along the outside of the forearm: a hooked blackthorn blade, red along the edge.
    flatBlade(c, [10, 4, 0], [16, -6, -1], [11, -24, 3], 4.2, { root: VEL.thorn, body: VEL.thornHi, tip: VEL.roseHi }, 640);
    for (let y = -18; y <= 2; y += 5) c.set(12, y, -3, VEL.rose);
    briar(c, [9, 3, -6], [12, -8, 7], [9, -18, -6], 1, 641);
  },
  knee(c) {
    bloom(c, [0, 0, 12], 5.2, 2, 1, 650);
    spike(c, [0, 4, 11], [0, 8, 16], [0, 13, 15], 2.2, V_THORN, { ridges: 2, seed: 651 });
  },
  foot(c) {
    // Roots gripping round the boot, a leaf at the heel.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      briar(c, [Math.cos(a) * 11, 6, Math.sin(a) * 11], [Math.cos(a) * 15, 2, Math.sin(a) * 15], [Math.cos(a) * 17, -1, Math.sin(a) * 17], 1.3, 660 + i);
    }
    fan(c, [0, 8, -12], [[-6, 14, -20], [0, 16, -22], [6, 14, -20]], L_LEAF, { r: 0.8 });
  },
};

/** A lumpy knot of elm bark centred on p. */
function K_ball(c, p, r) {
  for (let z = -r; z <= r; z++)
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++) {
        const d = Math.hypot(x, y * 1.2, z) / r;
        if (d > 1 - hash3(x >> 1, y >> 1, z >> 1, 670) * 0.18 || y < -r * 0.4) continue;
        c.set(p[0] + x, p[1] + y, p[2] + z, velBark(x, y, z, 671));
      }
}

/* ------------------------------ Skyrend ------------------------------ */

const S_WING = { ray: SKY.whiteHi, body: SKY.slate, hi: SKY.slateMid, edge: SKY.slateLo, vein: null };
const S_WHITE = { ray: SKY.whiteLo, body: SKY.white, hi: SKY.whiteHi, edge: SKY.slateMid, vein: null };
const S_QUILL = { root: SKY.verdigris, body: SKY.copper, tip: SKY.boltHi };
const S_TALON = { root: SKY.goldLo, body: SKY.gold, tip: SKY.goldHi };

/** A spread of pinions from o: each a white-shafted feather barred slate and white, out to its tip. */
function pinions(c, o, tips, seed = 700) {
  for (let i = 0; i < tips.length; i++) {
    const t = tips[i];
    const dir = [t[0] - o[0], t[1] - o[1], t[2] - o[2]];
    const len = Math.hypot(...dir);
    const side = i < tips.length - 1 ? [tips[i + 1][0] - t[0], tips[i + 1][1] - t[1], tips[i + 1][2] - t[2]] : [t[0] - tips[i - 1][0], t[1] - tips[i - 1][1], t[2] - tips[i - 1][2]];
    skyFeather(c, o, dir, side, len, Math.max(2.4, len * 0.14), { seed: seed + i, lead: 0.4, curl: 1 });
  }
}

FAMILY.skyr = {
  head(c) {
    // A crest of copper lightning-rod quills swept back over the crown, lit at their points.
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 3.6;
      const l = 18 - Math.abs(i - 3) * 3;
      spike(c, [x, 30, 6], [x * 1.1, 31 + l * 0.7, -2], [x * 1.25, 30 + l, -6 - l * 0.7], 1.7, S_QUILL, { ridges: 5, seed: 702 + i, glow: SKY.bolt, tipFrom: 0.86 });
    }
    // White ear tufts sweeping up and back off the temples, and a gold beak-brow hooking over the forehead.
    for (const s of [-1, 1]) fan(c, [s * 14, 22, 4], [[s * 20, 34, 2], [s * 23, 36, -6], [s * 22, 30, -12]], S_WHITE, { r: 0.9 });
    spike(c, [0, 30, 12], [0, 33, 22], [0, 25, 25], 3, S_TALON, { ridges: 3, seed: 709 });
  },
  back(c) {
    // A pair of half-spread wings, slate pinions barred in white, lightning crawling down the leading edges.
    for (const s of [-1, 1]) {
      fan(c, [s * 4, 58, -15], [[s * 16, 70, -20], [s * 28, 64, -22], [s * 30, 46, -22], [s * 24, 26, -20], [s * 12, 10, -18]], S_WING, { r: 1.2, arch: 2 });
      pinions(c, [s * 18, 54, -21], [[s * 34, 44, -24], [s * 34, 32, -24], [s * 30, 18, -22], [s * 22, 6, -20]], 710 + s);
      skyLightning(c, [s * 5, 59, -17], [s * 27, 66, -23], 715 + s, 1.2);
    }
    // A storm eye between the shoulder blades.
    skyEye(c, [0, 46, -19], 5, 2, -1);
  },
  shoulder(c) {
    // A storm eye boss on the pauldron, pinions fanning up and out from it like a raised wing.
    skyEye(c, [8, 14, 0], 5, 1, 1);
    pinions(c, [8, 14, 0], [[20, 34, -4], [25, 28, -2], [27, 20, 2], [25, 12, 6]], 720);
    spike(c, [6, 16, -6], [8, 24, -12], [8, 31, -16], 1.5, S_QUILL, { ridges: 3, seed: 725, glow: SKY.bolt });
  },
  forearm(c) {
    // Fletching of primaries along the outside of the forearm, a hooked talon at the wrist.
    pinions(c, [10, 3, 0], [[16, -6, -2], [17, -14, -2], [16, -22, 0]], 730);
    spike(c, [10, -22, 3], [14, -27, 8], [10, -30, 12], 2.2, S_TALON, { ridges: 2, seed: 735 });
  },
  knee(c) {
    skyEye(c, [0, 0, 11], 4.6, 2, 1);
    spike(c, [0, 4, 11], [0, 9, 16], [0, 14, 14], 2.2, S_TALON, { ridges: 2, seed: 740 });
  },
  foot(c) {
    // Gold talons hooking off the toe like an eagle's foot, a spur behind.
    for (const x of [-6, 0, 6]) spike(c, [x, 2, 12], [x * 1.1, 3, 20], [x * 1.2, -2, 23], 2.2, S_TALON, { ridges: 3, seed: 745 + x });
    spike(c, [0, 3, -11], [0, 2, -17], [0, -2, -19], 1.9, S_TALON, { ridges: 2, seed: 752 });
  },
};

const Q_REED = { root: QUAG.reedLo, body: QUAG.reed, tip: QUAG.cattail };
const Q_STALK = { root: QUAG.hideLo, body: QUAG.hideMid, tip: QUAG.peatHi };
const Q_WEB = { ray: QUAG.hideMid, body: QUAG.belly, hi: QUAG.bellyHi, edge: QUAG.bellyLo, vein: null };

/** A ball of radius r at p: glowing core and mid shells, or a solid colour function. */
function qBall(c, p, r, col, glow = false, sy = 1) {
  const R = Math.ceil(r);
  for (let z = -R; z <= R; z++)
    for (let y = -R; y <= R; y++)
      for (let x = -R; x <= R; x++) {
        const d = Math.hypot(x, y / sy, z) / r;
        if (d > 1) continue;
        c.set(p[0] + x, p[1] + y, p[2] + z, typeof col === 'function' ? col(x, y, z, d) : col, glow);
      }
}
const wispCol = (x, y, z, d) => (d < 0.45 ? Q_WISP.core : d < 0.75 ? Q_WISP.mid : Q_WISP.skin);

/** A drowned lantern hung at p (its top): a rusted iron cage round a flame of wisp-light. */
function qLantern(c, p, s = 1) {
  const w = Math.round(3 * s), h = Math.round(8 * s);
  for (let y = 0; y <= h; y++)
    for (let x = -w; x <= w; x++)
      for (let z = -w; z <= w; z++) {
        const cap = y <= 1 || y >= h - 1;
        const bar = Math.abs(x) === w && Math.abs(z) === w;
        const q = [p[0] + x, p[1] - y, p[2] + z];
        if (cap) c.set(q[0], q[1], q[2], J(hash3(x, y, z, 720) > 0.6 ? QUAG.rust : QUAG.iron, x, y, z, 721, 0.05));
        else if (bar) c.set(q[0], q[1], q[2], J(QUAG.rustHi, x, y, z, 722, 0.05));
        else if (Math.abs(x) < w && Math.abs(z) < w) c.set(q[0], q[1], q[2], Math.abs(x) + Math.abs(z) < w ? QUAG.wispHi : QUAG.wisp, true);
      }
  for (let y = 1; y <= 2; y++) c.set(p[0], p[1] + y, p[2], QUAG.ironHi);
}

/** A row of gator teeth from a to b, each hanging off toward `dir`. */
function qTeeth(c, a, b, n, dir, len = 5, seed = 730) {
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0.5;
    const p = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t);
    const l = len * (0.7 + hash3(i, 0, 0, seed) * 0.5);
    spike(c, p, [p[0] + dir[0] * l * 0.5, p[1] + dir[1] * l * 0.5, p[2] + dir[2] * l * 0.5], [p[0] + dir[0] * l, p[1] + dir[1] * l, p[2] + dir[2] * l + 0.6], 1.3, Q_TOOTH, { ridges: 0, seed: seed + i });
  }
}

FAMILY.quag = {
  head(c) {
    // Two bulging toad eyes on the crown, gold with a dark bar of pupil.
    for (const s of [-1, 1]) {
      qBall(c, [s * 8, 34, 7], 4.2, (x, y, z, d) => (d > 0.8 ? J(QUAG.hideMid, x, y, z, 731, 0.05) : z > 1 && Math.abs(y) < 1 ? QUAG.pupil : QUAG.toadEye));
    }
    // A row of yellowed gator teeth hanging over the brow.
    qTeeth(c, [-11, 27, 15], [11, 27, 15], 7, [0, -1, 0.35], 6, 732);
    // The eel's lantern-lure: a stalk arching up off the crown and over the brow, its bulb burning wisp-green.
    spike(c, [0, 32, -4], [0, 52, 4], [0, 46, 20], 1.8, Q_STALK, { ridges: 0, r1: 0.9, seed: 740 });
    qBall(c, [0, 43, 21], 3.6, wispCol, true);
    // Grave reeds sprouting from the back of the skull, a cattail or two among them.
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * 3.4;
      const h = 14 + (i % 3) * 5;
      spike(c, [x, 30, -9], [x * 1.2, 30 + h * 0.6, -12], [x * 1.5, 30 + h, -16 - (i % 2) * 3], 1.1, Q_REED, { ridges: 0, r1: 0.6, seed: 741 + i });
    }
  },
  back(c) {
    // A hump of moss-slick hide grown over the back, gills glowing down its flanks.
    for (let z = -12; z <= 12; z++)
      for (let y = -14; y <= 14; y++)
        for (let x = -16; x <= 16; x++) {
          const d = Math.hypot(x / 16, y / 14, z / 9);
          if (d > 1 || z < -2 + Math.abs(y) * 0.05 - 4) continue;
          const gill = Math.abs(x) > 11 && (y + 20) % 7 === 0 && d > 0.8;
          c.set(x, 36 + y, -16 - z, gill ? QUAG.wisp : d > 0.82 ? quagHide(x, y, z, 750) : J(QUAG.hideLo, x, y, z, 751, 0.04), gill);
        }
    // Grave reeds and cattails sprouting out of the peat on top of it.
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 3.2;
      const h = 16 + ((i * 7) % 5) * 3;
      spike(c, [x, 46, -22], [x * 1.1, 46 + h * 0.6, -26], [x * 1.3, 46 + h, -30 - (i % 3) * 2], 1.2, Q_REED, { ridges: 0, r1: 0.6, seed: 752 + i });
    }
    // A drowned lantern swinging off a hook in the hide, and barnacles on the iron.
    spike(c, [10, 30, -26], [16, 30, -30], [16, 26, -31], 1.1, { root: QUAG.iron, body: QUAG.rust, tip: QUAG.ironHi }, { ridges: 0, seed: 762 });
    qLantern(c, [16, 24, -31], 1);
    for (const [x, y] of [[-8, 26], [-12, 40], [6, 44]]) qBall(c, [x, y, -26], 1.4, QUAG.barnacleHi);
  },
  shoulder(c) {
    // A gator's snout lying along the pauldron, its teeth hanging off both edges and a gold eye at the root.
    for (let z = -6; z <= 6; z++)
      for (let x = 0; x <= 26; x++) {
        const w = 6 - x * 0.12;
        if (Math.abs(z) > w) continue;
        for (let y = 0; y <= 4 - x * 0.08; y++) c.set(x + 2, 14 + y, z, y === 0 ? J(QUAG.bellyLo, x, y, z, 770, 0.04) : quagHide(x, y, z, 771));
      }
    for (const s of [-1, 1]) qTeeth(c, [5, 14, s * 6], [26, 14, s * 3.4], 6, [0, -1, s * 0.4], 4, 772 + s);
    qBall(c, [7, 20, 4], 2, (x, y, z, d) => (d < 0.5 ? QUAG.pupil : QUAG.gatorEye), true);
    qBall(c, [7, 20, -4], 2, (x, y, z, d) => (d < 0.5 ? QUAG.pupil : QUAG.gatorEye), true);
    for (const z of [-2, 2]) c.set(28, 19, z, QUAG.hideLo);
    qLantern(c, [10, 10, 8], 0.75);
  },
  forearm(c) {
    // A row of fang spurs along the outside of the forearm over a binding of reed.
    for (let y = -20; y <= 2; y += 5) spike(c, [10, y, 0], [14, y + 2, 0], [17, y + 5, -1], 1.6, Q_TOOTH, { ridges: 0, seed: 780 + y });
    for (let y = -22; y <= 4; y += 2) for (let a = 0; a < 10; a++) {
      const ang = (a / 10) * Math.PI - Math.PI / 2;
      c.set(9 + Math.cos(ang) * 1.6, y + (a % 2), Math.sin(ang) * 9, y % 4 ? QUAG.reed : QUAG.reedHi);
    }
  },
  knee(c) {
    // A bulging toad eye for a knee boss, crusted with barnacles.
    qBall(c, [0, 2, 12], 4.6, (x, y, z, d) => (d > 0.8 ? J(QUAG.hideMid, x, y, z, 790, 0.05) : z > 2 && Math.abs(y) < 1 ? QUAG.pupil : QUAG.toadEye), false);
    for (const [x, y] of [[-4, 6], [4, -3]]) qBall(c, [x, y, 15], 1.2, QUAG.barnacleHi);
  },
  foot(c) {
    // Webbed claws splayed out over the toe.
    fan(c, [0, 4, 10], [[-9, 1, 22], [-3, 0, 25], [3, 0, 25], [9, 1, 22]], Q_WEB, { r: 0.8 });
    for (const x of [-9, -3, 3, 9]) spike(c, [x, 1, 21 + (Math.abs(x) < 5 ? 3 : 0)], [x, 0, 24 + (Math.abs(x) < 5 ? 3 : 0)], [x, -2, 26 + (Math.abs(x) < 5 ? 3 : 0)], 1.2, Q_TOOTH, { ridges: 0, seed: 795 });
  },
};

/* ----------------------------- Grimthresh ----------------------------- */

const GR = GRIM;
const G_SICKLE = { root: GR.rust, body: GR.iron, tip: GR.edge };
const G_STALK = { root: GR.strawLo, body: GR.straw, tip: GR.strawPale };

/** A bound sheaf of straw from a to b, r thick at the butt, twine round its waist and ears of grain at its head. */
function sheaf(c, a, b, r, seed = 700) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 1.5);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t);
    const rr = r * (t < 0.45 ? 1 - t * 0.5 : 0.78 + (t - 0.45) * 0.7);
    const R0 = Math.ceil(rr) + 1;
    for (let dz = -R0; dz <= R0; dz++)
      for (let dx = -R0; dx <= R0; dx++) {
        if (Math.hypot(dx, dz) > rr) continue;
        if (t > 0.85 && hash3(dx, i, dz, seed) > 0.5) continue;
        const band = Math.abs(t - 0.45) < 0.04;
        const col = band ? GR.twine : t > 0.88 ? (hash3(dx, i, dz, seed + 1) > 0.5 ? GR.grainHi : GR.grain) : ((dx + dz * 3) & 3) === 0 ? GR.strawLo : (dx + dz) % 3 === 0 ? GR.strawHi : GR.straw;
        c.set(p[0] + dx, p[1], p[2] + dz, J(col, dx, i, dz, seed + 2, 0.04));
      }
  }
}

/** A crow at p facing along +x (dir 1) or -x (dir -1): body, head, beak, an ember eye and a folded wing. */
function crow(c, p, dir = 1, seed = 710) {
  const [x0, y0, z0] = p;
  for (let z = -3; z <= 3; z++)
    for (let y = -3; y <= 3; y++)
      for (let x = -5; x <= 5; x++) {
        if ((x / 5) ** 2 + (y / 3.2) ** 2 + (z / 3.2) ** 2 > 1) continue;
        c.set(x0 + x * dir, y0 + y, z0 + z, J(y > 1 ? GR.crowHi : (x + z) % 3 === 0 ? GR.crowSheen : GR.crow, x, y, z, seed, 0.04));
      }
  for (let z = -2; z <= 2; z++) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (Math.hypot(x, y, z) <= 2.3) c.set(x0 + (6 + x) * dir, y0 + 3 + y, z0 + z, J(GR.crow, x, y, z, seed + 1, 0.04));
  for (let k = 0; k < 3; k++) c.set(x0 + (9 + k) * dir, y0 + 3 - k * 0.3, z0, GR.beak);
  for (const s of [-1, 1]) c.set(x0 + 7 * dir, y0 + 4, z0 + s * 2, GR.crowEye, true);
  // The tail fanned behind and two legs gripping.
  for (let k = 0; k < 6; k++) for (let w = -k * 0.4; w <= k * 0.4; w++) c.set(x0 - (5 + k) * dir, y0 - k * 0.3, z0 + w, J(GR.crowLo, k, 0, w, seed + 2, 0.04));
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) c.set(x0, y0 - 3 - k, z0 + s, GR.beak);
}

FAMILY.grim = {
  head(c) {
    // A sickle crest arching over the crown from the nape, a crow perched on it, straw sprouting round the brow.
    flatBlade(c, [0, 26, -14], [0, 46, -2], [2, 38, 16], 4.4, G_SICKLE, 720);
    for (let k = 0; k < 4; k++) c.set(0, 30 + k * 3, -12 + k * 1.5, GR.twine);
    crow(c, [9, 36, -4], 1, 721);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.2;
      spike(c, [Math.cos(a) * 14, 26, Math.sin(a) * 12], [Math.cos(a) * 17, 29, Math.sin(a) * 15], [Math.cos(a) * 20, 27 - (i % 3), Math.sin(a) * 18], 1, G_STALK, { ridges: 0, r1: 0.4, seed: 722 + i });
    }
  },
  back(c) {
    // A woven wicker cage with a coal burning in it, his scythe slung over it, and a crow on the snath.
    wickerCage(c, [0, 36, -24], 12, 16, 730);
    tube(c, bez([-16, 6, -18], [0, 34, -32], [14, 66, -20]), 1.6, (t, d, x, y, z) => rustIron(x, y, z, 731));
    for (let k = 0; k < 3; k++) tube(c, bez([-14 + k * 10, 9 + k * 19, -22], [-12 + k * 10, 12 + k * 19, -26], [-10 + k * 10, 10 + k * 19, -21]), 0.8, () => GR.twine);
    flatBlade(c, [14, 66, -20], [-2, 80, -22], [-26, 66, -18], 5.5, G_SICKLE, 732);
    crow(c, [-4, 50, -36], -1, 733);
    sheaf(c, [10, 4, -16], [16, 30, -20], 4.4, 734);
  },
  shoulder(c) {
    // A bound sheaf of straw standing off the pauldron, a sickle hooked through its binding.
    sheaf(c, [8, 8, 0], [11, 32, -1], 5.6, 740);
    spike(c, [3, 18, 6], [14, 26, 9], [22, 18, 4], 2, G_SICKLE, { ridges: 0, seed: 741 });
    spike(c, [6, 10, -6], [12, 16, -12], [10, 24, -16], 1.6, G_TINE, { ridges: 3, seed: 742 });
  },
  forearm(c) {
    // A sickle bound along the outside of the forearm, honed pale along the hook, with twine wrapped round it.
    flatBlade(c, [10, 4, 0], [17, -8, -1], [10, -24, 4], 4.4, G_SICKLE, 750);
    for (const y of [2, -6]) for (let a = 0; a < 16; a++) c.set(10 + Math.cos((a / 16) * Math.PI * 2) * 3, y, Math.sin((a / 16) * Math.PI * 2) * 3, GR.twine);
  },
  knee(c) {
    // A little carved gourd burning at the knee.
    gourdLantern(c, [0, 0, 12], 5.4, 760, [0, 0, 1]);
  },
  foot(c) {
    // Straw sticking out over the top of the boot, an iron tine at the toe.
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      spike(c, [Math.cos(a) * 10, 8, Math.sin(a) * 10], [Math.cos(a) * 14, 11, Math.sin(a) * 14], [Math.cos(a) * 17, 8, Math.sin(a) * 17], 1.1, G_STALK, { ridges: 0, r1: 0.4, seed: 770 + i });
    }
    spike(c, [0, 2, 14], [0, 4, 20], [0, 2, 25], 1.8, G_TINE, { ridges: 2, seed: 780 });
  },
};

/* Sobekar, the River King: his sail, his thumb claws, his fangs and an amber eye. */
const SB = SOBEK;
const S_CLAW = { root: SB.boneLo, body: SB.claw, tip: SB.clawHi };
const S_TOOTH = { root: SB.toothLo, body: SB.tooth, tip: SB.toothHi };

/** An amber eye in a socket of black scute, looking along +z, ringed with small fangs pointing out. */
function riverEye(c, p, r, fangs = 8, seed = 900) {
  for (let z = Math.floor(p[2] - r); z <= p[2] + r * 0.6; z++)
    for (let y = Math.floor(p[1] - r - 2); y <= p[1] + r + 2; y++)
      for (let x = Math.floor(p[0] - r - 2); x <= p[0] + r + 2; x++) {
        const d = Math.hypot(x + 0.5 - p[0], y + 0.5 - p[1], (z + 0.5 - p[2]) * 1.5);
        if (d > r + 1.6) continue;
        // The socket is a ring round and behind the eye; nothing stands in front of it.
        if (d > r) { if (z + 0.5 <= p[2] + 0.6) c.set(x, y, z, scute(x, y, z, seed)); }
        else if (Math.abs(x + 0.5 - p[0]) < 0.8 && Math.abs(y + 0.5 - p[1]) < r * 0.75) c.set(x, y, z, SB.pupil);
        else c.set(x, y, z, d < r * 0.5 ? SB.eyeHi : SB.eye, true);
      }
  for (let i = 0; i < fangs; i++) {
    const a = (i / fangs) * Math.PI * 2 + 0.2;
    fang(c, [p[0] + Math.cos(a) * (r + 1), p[1] + Math.sin(a) * (r + 1), p[2] - 0.5], [Math.cos(a), Math.sin(a), 0.25], r * 0.9, 1.1, seed + 1 + i);
  }
}

FAMILY.sobek = {
  head(c) {
    // The sail over the crown from brow to nape, leaning back, and a fang at each temple.
    sailFin(c, { base: (s) => [0, 25 + Math.sin(Math.PI * s) * 3, 13 - s * 28], up: [0, 1, 0], shear: [0, 0, -0.22], h: (s) => 7 + 15 * Math.sin(Math.PI * (0.1 + s * 0.9)) ** 0.8, n: 7, len: 28, thick: [-1, 0, 0], r: 1.1, seed: 910 });
    for (const s of [-1, 1]) spike(c, [s * 13, 22, 6], [s * 17, 26, 4], [s * 16, 32, -2], 1.8, S_TOOTH, { ridges: 0, seed: 915 });
  },
  back(c) {
    // The River King's sail down the spine, a row of black scutes either side of its root.
    sailFin(c, { base: (s) => [0, 8 + s * 54, -17], up: [0, 0, -1], shear: [0, -0.1, 0], h: (s) => 7 + 17 * Math.sin(Math.PI * (0.06 + s * 0.9)) ** 0.75, n: 8, len: 54, thick: [-1, 0, 0], r: 1.3, over: 3.5, seed: 920 });
    for (let y = 10; y <= 60; y += 6) for (const s of [-1, 1]) {
      for (let k = 0; k < 4; k++) for (let q = -1; q <= 1; q++) c.set(s * 5 + q, y + k, -17 - (k === 1 || k === 2 ? 2 : 1), scute(q, y + k, s, 925));
    }
    for (const s of [-1, 1]) hookClaw(c, bez([s * 8, 58, -16], [s * 20, 62, -20], [s * 22, 48, -22]), 2.6, 926 + s);
  },
  shoulder(c) {
    // A thumb claw hooked up and over the pauldron, a small fin of sail behind it.
    hookClaw(c, bez([6, 8, 2], [20, 22, 3], [8, 34, 1]), 3.4, 930, 0.8);
    sailFin(c, { base: (s) => [6 + s * 3, 8, -3 - s * 10], up: [0.35, 1, 0], h: (s) => 4 + 8 * Math.sin(Math.PI * (0.2 + s * 0.8)) ** 0.8, n: 4, len: 11, thick: [-1, 0, 0], spots: false, seed: 932 });
  },
  forearm(c) {
    // A sickle claw bound along the outside of the forearm, a fan of barred quill-coloured spines at the elbow.
    hookClaw(c, bez([10, 5, 0], [18, -8, -1], [9, -25, 4]), 3, 940, 0.6);
    for (const y of [3, -5]) for (let a = 0; a < 16; a++) c.set(10 + Math.cos((a / 16) * Math.PI * 2) * 3, y, Math.sin((a / 16) * Math.PI * 2) * 3, a % 4 ? SB.band : SB.tooth);
  },
  knee(c) {
    // Set proud of the knee cop so the eye and its fangs stand clear of the plate.
    riverEye(c, [0, 11, 19.5], 4.4, 9, 950);
  },
  foot(c) {
    // Three black toe claws and a little fin at the heel.
    for (const [x, l] of [[-14, 8], [0, 11], [14, 8]]) spike(c, [x, -8, 21], [x * 1.05, -3, 25 + l * 0.6], [x * 1.1, -11, 27 + l], 2.6, { root: SB.boneLo, body: SB.claw, tip: SB.clawLo }, { ridges: 3, seed: 960 + x, tipFrom: 0.7 });
    sailFin(c, { base: (s) => [0, 3 + s * 9, -12], up: [0, 0, -1], h: (s) => 3 + 4 * Math.sin(Math.PI * s), n: 3, len: 9, thick: [-1, 0, 0], spots: false, over: 1.5, seed: 965 });
  },
};

/**
 * The Sickleclaw Leathers and the Sailweave Robes wear the raptors' feathers where the plate wears the River King's
 * sail: a set listed here takes these sculpts in place of its family's (a missing joint carries nothing).
 */
const SET_TROPHY = {
  sobekarleather: {
    head(c) {
      // The crest raised: a fan of teal feathers from brow to nape, barred quills swept back behind each ear.
      for (let i = 0; i < 9; i++) {
        const z = 13 - i * 3.2;
        quill(c, [0, 25 + Math.sin((i / 8) * Math.PI) * 3, z], [0, 1, -0.35 - i * 0.05], [0, 0.3, 1], 13 - Math.abs(i - 3) * 1.1, 2.2, 1000 + i, true);
      }
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) quill(c, [s * 13, 20 - k * 3, -2], [s * 0.35, 0.25 - k * 0.1, -1], [0, 1, 0], 14 - k * 2, 2, 1010 + k);
    },
    back(c) {
      // A fan of long barred quills from between the shoulder blades, a teal one at its heart.
      for (let i = 0; i < 7; i++) {
        const a = (i - 3) * 0.3;
        quill(c, [Math.sin(a) * 4, 50, -17], [Math.sin(a), -0.75 - Math.cos(a) * 0.4, -0.5], [Math.cos(a), Math.sin(a) * 0.5, 0], 30 - Math.abs(i - 3) * 3, 3, 1020 + i, i === 3);
      }
    },
    shoulder(c) {
      for (let i = 0; i < 4; i++) quill(c, [7 + i, 8, -4 + i * 3], [0.55, 1, -0.3 + i * 0.2], [0, 0.2, 1], 15 - i, 2.2, 1030 + i, i === 1);
    },
    forearm: (c) => FAMILY.sobek.forearm(c),
    foot(c) {
      // The raised sickle claw of the inner toe.
      hookClaw(c, bez([-4, 4, 12], [-4, 14, 18], [-4, 3, 24]), 2.4, 1040, 0.6);
    },
  },
  sobekarcloth: {
    head(c) {
      // A small fin of the sail over the crown of the hood.
      sailFin(c, { base: (s) => [0, 26 + Math.sin(Math.PI * s) * 3, 11 - s * 24], up: [0, 1, 0], shear: [0, 0, -0.2], h: (s) => 5 + 11 * Math.sin(Math.PI * (0.1 + s * 0.9)) ** 0.8, n: 6, len: 24, thick: [-1, 0, 0], seed: 1050 });
    },
    back(c) {
      // A short sail between the shoulders, over the robe.
      sailFin(c, { base: (s) => [0, 30 + s * 30, -17], up: [0, 0, -1], shear: [0, -0.1, 0], h: (s) => 4 + 9 * Math.sin(Math.PI * s) ** 0.8, n: 5, len: 30, thick: [-1, 0, 0], r: 1.1, seed: 1055 });
    },
    shoulder(c) {
      for (let i = 0; i < 2; i++) quill(c, [7 + i * 2, 8, -2 + i * 4], [0.5, 1, -0.2 + i * 0.3], [0, 0.2, 1], 13 - i * 2, 2, 1060 + i, i === 1);
    },
  },
};

/** Which trophies each worn slot carries: [sculpt, joint, mirrored]. */
const SLOT_TROPHIES = {
  helm: [['head', 'head', false]],
  chest: [['back', 'back', false]],
  arms: [['shoulder', 'shoulder', true], ['forearm', 'forearm', true]],
  legs: [['knee', 'knee', true]],
  boots: [['foot', 'foot', true]],
};

const cache = {};

/**
 * Trophies for one worn slot of a set: a list of { at, mirror, r } where r is a sculpt
 * ({ M, ox, oy, oz, size }) for the joint `at` (head, back, shoulder, forearm, knee, foot).
 */
export function trophiesFor(K, setId, slot) {
  const fam = trophyFamily(setId);
  const list = fam && SLOT_TROPHIES[slot];
  if (!list) return [];
  const own = SET_TROPHY[setId];
  const sculpts = own || FAMILY[fam];
  return list.filter(([name]) => sculpts[name]).map(([name, at, mirror]) => {
    const key = (own ? setId : fam) + name;
    if (!cache[key]) {
      const c = K.ctx();
      sculpts[name](c);
      cache[key] = { ...c.done(), size: TROPHY_SIZE };
    }
    return { at, mirror, r: cache[key] };
  });
}

/* ------------------------------ shields ------------------------------ */

/** Flat shield slab: shape(x, z) is 0 at the centre and 1 at the rim; top(x, z, m) paints the face. */
function slab(c, R, shape, top, back) {
  for (let z = -R; z <= R; z++)
    for (let x = -R; x <= R; x++) {
      const m = shape(x + 0.5, z + 0.5);
      if (m > 1) continue;
      const h = m > 0.86 ? 4 : m > 0.76 ? 3 : 2 + (m < 0.5 ? 1 : 0);
      for (let y = 0; y < h; y++) c.set(x, y, z, shade(J(back, x, y, z, 401, 0.05), 0.72));
      const v = top(x, z, m);
      if (v && typeof v === 'object') c.set(x, h, z, v.c, true);
      else c.set(x, h, z, v);
    }
}

const SHIELD = {
  // Dragonhide heater: overlapping scales, a belly-scute spine, a living eye for a boss, horns at the brow.
  budge(K, c) {
    slab(c, 26, (x, z) => Math.max(Math.abs(x) / (21 * (z > 0 ? 1 - (z / 27) ** 1.7 * 0.8 : 1)), z < 0 ? -z / 20 : z / 26), (x, z, m) => {
      if (m > 0.86) return J((x + z) % 4 === 0 ? BUDGE.belly : BUDGE.bellyDark, x, 4, z, 402, 0.04);
      if (Math.abs(x) < 3 && z > 6) return J(z % 4 === 0 ? BUDGE.bellyDark : BUDGE.belly, x, 3, z, 403, 0.04);
      return scaleCol(BUDGE.scaleLo, BUDGE.scale, BUDGE.scaleHi, x, 0, z, 4, 404);
    }, BUDGE.scaleLo);
    K.ball(c, 0, 4, -3, 7.6, (x, y, z) => J(BUDGE.bellyDark, x, y, z, 405, 0.04), false, 1, 0.5);
    eyeGem(c, [0, 6, -3], 5.6, BUDGE.eye, BUDGE.pupil, BUDGE.hornDark);
    for (const s of [-1, 1]) {
      spike(c, [s * 12, 4, -16], [s * 22, 6, -22], [s * 24, 7, -33], 3.2, B_HORN, { ridges: 5 });
      spike(c, [s * 20, 4, 4], [s * 15, 8, 6], [s * 10, 6, 9], 2.2, B_HORN, { ridges: 2 });
      spike(c, [s * 14, 4, 16], [s * 10, 8, 16], [s * 6, 6, 18], 2, B_HORN, { ridges: 2 });
    }
    spike(c, [0, 4, -18], [0, 8, -24], [0, 7, -31], 2.4, B_HORN, { ridges: 3 });
  },
  // A crescent of dark scale between two scythe blades, with the dragon's blue back crystals.
  dark(K, c) {
    slab(c, 24, (x, z) => (Math.abs(x) / 19) ** 2.2 + (Math.abs(z) / (z > 0 ? 23 : 20)) ** 1.8, (x, z, m) => {
      if (m > 0.86) return J((x + z) % 5 === 0 ? DARK.edge : DARK.trim, x, 4, z, 406, 0.04);
      if (vnoise(x * 0.33, 1, z * 0.33, 407) > 0.72 && m < 0.7) return { c: DARK.glow };
      return scaleCol(DARK.scaleLo, DARK.scale, DARK.scaleHi, x, 0, z, 4, 408);
    }, DARK.scaleLo);
    for (const s of [-1, 1]) {
      flatBlade(c, [s * 14, 4, -4], [s * 30, 5, -16], [s * 9, 5, -34], 5, D_BLADE, 315);
      flatBlade(c, [s * 15, 4, 8], [s * 27, 5, 18], [s * 6, 5, 30], 3.6, D_BLADE, 316);
    }
    crystal(c, [0, 6, 0], [0, 1, 0], 6, 6, D_VIOLET, { sides: 6 });
    for (const [x, l] of [[0, 10], [-6, 7], [6, 7]]) crystal(c, [x, 5, -17 - l * 0.4], [x * 0.05, 0.25, -1], l, 2.6, D_BLUE, { seed: 191 + x });
  },
  // A jagged slab of obsidian split by lava, a magma core in the middle and spikes round the rim.
  volc(K, c) {
    const jag = (x, z) => {
      const a = (Math.atan2(z, x) / (Math.PI * 2) + 1) * 9;
      const f = a - Math.floor(a);
      return 0.8 + 0.2 * (1 - Math.abs(f - 0.5) * 2) * (0.6 + 0.4 * hash3(Math.floor(a) % 9, 2, 3, 409));
    };
    slab(c, 26, (x, z) => Math.hypot(x / 22, z / 24) / jag(x, z), (x, z, m) => {
      const crack = Math.abs(vnoise(x * 0.2, 2, z * 0.2, 410) - 0.5) < 0.035 || Math.abs(vnoise(x * 0.42, 5, z * 0.42, 411) - 0.5) < 0.02;
      if (crack && m < 0.9) return { c: m < 0.45 ? VOLC.glowHi : VOLC.glow };
      if (m > 0.86) return J(VOLC.scaleHi, x, 4, z, 412, 0.05);
      const facet = hash3(Math.floor((x + z * 0.4 + 60) / 5), Math.floor((z - x * 0.4 + 60) / 6), 1, 413);
      return J(facet < 0.3 ? VOLC.scaleLo : facet < 0.8 ? VOLC.scale : VOLC.scaleHi, x, 3, z, 414, 0.04);
    }, VOLC.scaleLo);
    K.orb(c, 0, 5, 0, 6.2, VOLC.glowHi, VOLC.glow, VOLC.trim);
    for (let i = 0; i < 9; i++) {
      const a = ((i + 0.5) / 9) * Math.PI * 2;
      const r = 0.6 + 0.4 * hash3(i, 2, 3, 409);
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      spike(c, [dx * 15, 3, dz * 17], [dx * 21, 6, dz * 23], [dx * (25 + r * 6), 4, dz * (27 + r * 6)], 3, V_OBS, { ridges: 2, glow: VOLC.glow, seed: 155 + i });
      K.ball(c, dx * 12, 5, dz * 13, 1.3, VOLC.glowHi, true);
    }
  },
  // A tide-scale shell: ribs fanning up from the hinge, a pearl boss, a fin sail over the top.
  grand(K, c) {
    const ribs = (x, z) => Math.cos(Math.atan2(x, 30 - z) * 15);
    slab(c, 25, (x, z) => ((Math.abs(x) / 21) ** 2 + (Math.abs(z) / 23) ** 2) / (0.93 + 0.07 * ribs(x, z)) ** 2, (x, z, m) => {
      const r = ribs(x, z);
      if (m > 0.87) return J(SEA.silver, x, 4, z, 415, 0.03);
      if (r < -0.82 && m > 0.25) return { c: SEA.glow };
      return J(r > 0.45 ? SEA.scaleHi : r > -0.2 ? SEA.scale : SEA.scaleLo, x, 3, z, 416, 0.04);
    }, SEA.scaleLo);
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.33;
      tube(c, bez([Math.sin(a) * 5, 4, 20 - Math.cos(a) * 5], [Math.sin(a) * 14, 6, 20 - Math.cos(a) * 20], [Math.sin(a * 1.08) * 21, 4, 20 - Math.cos(a) * 41]), 1.2, (t, d, x, y, z) => J(SEA.silver, x, y, z, 417, 0.03));
    }
    K.ball(c, 0, 5, 2, 5.6, (x, y, z, d) => (d < 0.55 ? SEA.edge : SEA.pearl), true, 1, 0.7);
    for (let a = 0; a < 7; a++) K.ball(c, Math.cos(a * 0.9 + 0.3) * 9.5, 5, 2 + Math.sin(a * 0.9 + 0.3) * 9.5, 1.3, a % 2 ? SEA.coral : SEA.pearl, a % 2 === 0);
    fan(c, [0, 4, -12], [[-20, 4, -22], [-13, 4, -31], [0, 4, -35], [13, 4, -31], [20, 4, -22]], G_FIN, { r: 1.5 });
  },
  // A slab of glacier ice lashed in hide, shaggy with fur along the top, a pair of tusks crossed below.
  yeti(K, c) {
    slab(c, 24, (x, z) => Math.max(Math.abs(x) / 20, (Math.abs(x) * 0.5 + Math.abs(z) * 0.866) / 21), (x, z, m) => {
      if (m > 0.94) return J(YETI.iceHi, x, 4, z, 418, 0.02);
      if (m > 0.83) return m > 0.88 ? YETI.iceDeep : YETI.trim;
      const d = Math.hypot(x, z);
      if (d < 15 && Math.abs(Math.sin(Math.atan2(x, z) * 3)) * d < 1.15) return { c: YETI.glow };
      if (d < 12) return d > 10.8 ? YETI.trim : 0x142647;
      if (Math.abs(vnoise(x * 0.24, 3, z * 0.24, 419) - 0.5) < 0.028 && m < 0.82) return { c: YETI.glow };
      if (Math.abs(z - 9) < 1.4 || Math.abs(z + 9) < 1.4) return J(Math.abs(x) % 6 < 1 ? YETI.leatherHi : YETI.leather, x, 3, z, 420, 0.05);
      const facet = hash3(Math.floor((x + z * 0.35 + 60) / 6), Math.floor((z - x * 0.4 + 60) / 8), 1, 421);
      return J(facet < 0.2 ? mix(YETI.iceDeep, YETI.ice, 0.4) : facet < 0.8 ? YETI.ice : mix(YETI.ice, YETI.iceHi, 0.6), x, 3, z, 422, 0.03);
    }, YETI.iceDeep);
    crystal(c, [0, 6, 0], [0, 1, 0], 6, 6, Y_ICE, { sides: 6 });
    for (let s = 0; s < 46; s++) {
      const x = -21 + s * 0.93;
      const z0 = -(21 - Math.abs(x) * 0.5) / 0.866;
      const l = 5 + hash3(s, 4, 0, 423) * 6;
      for (let k = 0; k < l; k++) c.set(x + (hash3(s, 5, 0, 424) - 0.5) * k * 0.3, 3 + (k < 3 ? 1 : 0), z0 + 3 - k, J(Y_FUR[Math.min(3, Math.floor((k / l) * 4))], s, k, 0, 425, 0.04));
    }
    for (const s of [-1, 1]) spike(c, [s * 15, 4, 8], [s * 8, 8, 20], [s * -6, 5, 29], 3, Y_FANG, { ridges: 4, seed: 156 });
  },
};

// A beetle's wing case: two leaves of lapped chitin edged in gold, a ruby compound eye for a boss, a tusk down each
// flank and the horn ridge across the top.
SHIELD.vark = (K, c) => {
  slab(c, 26, (x, z) => (Math.abs(x) / 20) ** 2.3 + (Math.abs(z) / (z > 0 ? 26 : 21)) ** (z > 0 ? 1.7 : 2.2), (x, z, m) => {
    if (m > 0.86) return J((x + z) % 5 === 0 ? VARK.goldHi : VARK.gold, x, 4, z, 483, 0.04);
    if (Math.abs(x + 0.5) < 1.2) return J(VARK.goldLo, x, 3, z, 484, 0.04);
    if (Math.abs(vnoise(x * 0.21, 3, z * 0.21, 485) - 0.5) < 0.016 && m < 0.7) return { c: VARK.crystal };
    return chitin(x, 3, z, 9, x, 486);
  }, VARK.plateLo);
  K.ball(c, 0, 4, -3, 8.2, (x, y, z) => J(VARK.plateLo, x, y, z, 487, 0.04), false, 1, 0.45);
  rubyEye(c, [0, 6, -3], 7, 1, 1, 488);
  for (const s of [-1, 1]) {
    spike(c, [s * 15, 4, -13], [s * 30, 7, 3], [s * 13, 6, 25], 3.2, V_TUSK, { ridges: 8, seed: 489 });
    goldCuff(c, [s * 15.5, 4.5, -12], 4);
    for (const [x, l] of [[5, 7], [12, 5]]) spike(c, [s * x, 4, -19 + x * 0.25], [s * x * 1.1, 7, -23 + x * 0.3], [s * x * 1.25, 6, -22 - l + x * 0.3], 2.2, V_TUSK, { ridges: 2, seed: 490 + x });
    for (const z of [8, 16]) K.ball(c, s * (9 - z * 0.25), 5, z, 1.3, VARK.crystalHi, true);
  }
  spike(c, [0, 4, -19], [0, 8, -25], [0, 7, -32], 2.6, V_TUSK, { ridges: 3, seed: 491 });
};

// A slab of barrow bronze with a stag's skull for a boss: antlers sweeping out across the face, green fire in the
// sockets, a grave lantern hung from the antler tip, and burial chain round the rim.
SHIELD.morrow = (K, c) => {
  slab(c, 26, (x, z) => (Math.abs(x) / 21) ** 2 + (Math.abs(z) / (z > 0 ? 25 : 22)) ** 2, (x, z, m) => {
    if (m > 0.88) return J(((x + z) & 3) === 0 ? MW.ironHi : MW.iron, x, 4, z, 545, 0.04);
    if (Math.abs(vnoise(x * 0.2, 3, z * 0.2, 546) - 0.5) < 0.018 && m < 0.75) return { c: MW.fire };
    return mBronze(x, 3, z, 547);
  }, MW.bronzeLo);
  // The skull: a long face of bone down the middle, sockets burning.
  K.ball(c, 0, 5, -2, 6, (x, y, z) => J(z < -6 ? MW.boneLo : MW.bone, x, y, z, 548, 0.04), false, 1.7, 0.55);
  for (const s of [-1, 1]) {
    K.ball(c, s * 3, 8, 2, 1.8, MW.fire, true);
    const beam = bez([s * 5, 6, 6], [s * 18, 8, 12], [s * 19, 7, 26]);
    horn(c, beam, 2.6, 0.6, M_ANTLER, { ridges: 5, seed: 549, tipFrom: 0.88 });
    for (const k of [0.35, 0.7]) {
      const [bx, by, bz] = beam[Math.round(k * (beam.length - 1))];
      spike(c, [bx, by, bz], [bx + s * 3, by + 1, bz + 4], [bx + s * 6, by, bz + 6], 1.4, M_ANTLER, { ridges: 1, seed: 550 });
    }
  }
  for (const [x, z] of [[-10, -12], [10, -12], [0, -16]]) K.ball(c, x, 5, z, 1.2, MW.fireHi, true);
};

// A slab of the drowned tower's wall under a lancet arch: three windows lit sea-green, the stone barnacled and
// rimmed in coral plate, a bell hung under the point of the arch and a crab claw crossing either flank.
SHIELD.bell = (K, c) => {
  const shape = (x, z) => {
    const ax = Math.abs(x);
    if (z > -6) return Math.max(ax / 20, z / 26);
    const k = (-z - 6) / 24;
    return Math.max(ax / (20 * Math.max(0.05, 1 - k ** 1.6)), -z / 30);
  };
  slab(c, 30, shape, (x, z, m) => {
    if (m > 0.86) return J(m > 0.95 ? BELL.boneHi : (x + z) % 4 === 0 ? BELL.coralHi : BELL.coral, x, 4, z, 533, 0.04);
    for (const wx of [-10, 0, 10]) {
      const dx = Math.abs(x + 0.5 - wx);
      const top = -6 - (wx === 0 ? 6 : 0);
      const inArch = z >= top ? dx <= 2.6 : Math.hypot(dx + 2, z - top) <= 4.6 && dx <= 2.6;
      if (inArch && z <= 12) {
        const rim = dx > 1.6 || z >= 11 || (z < top && Math.hypot(dx + 2, z - top) > 3.6);
        return rim ? J(BELL.bone, x, 4, z, 534, 0.04) : { c: (x + z) % 5 === 0 ? BELL.glowHi : BELL.glow };
      }
    }
    if (hash3(x >> 1, 0, z >> 1, 535) > 0.93) return J(BELL.barnacle, x, 4, z, 536, 0.04);
    return bellStone(x, 4, z, 537);
  }, BELL.stoneLo);
  drownedBell(c, [0, 6, -24], 4, 7, [0, 0, 1]);
  for (const s of [-1, 1]) {
    spike(c, [s * 17, 5, 18], [s * 27, 8, 4], [s * 18, 7, -14], 3, B_CLAW, { ridges: 6, seed: 538 });
    barnacles(c, [s * 12, 5, 18], 6, 3, 539);
  }
  starfish(c, [-6, 6, 17], 1, 4, 540);
};

// A kite of lapped elm bark bound in briar, thorns round the rim, a crimson bloom over a bead of sap for a boss and a
// blackthorn scythe curving down each flank.
SHIELD.velth = (K, c) => {
  slab(c, 26, (x, z) => Math.max(Math.abs(x) / (20 * (z > 0 ? 1 - (z / 27) ** 1.6 * 0.85 : 1)), z < 0 ? -z / 21 : z / 26), (x, z, m) => {
    if (m > 0.88) return J((x * 3 + z) % 7 === 0 ? VEL.rose : VEL.thorn, x, 4, z, 680, 0.04);
    if (Math.abs(vnoise(x * 0.25, 4, z * 0.25, 681) - 0.5) < 0.03 && m < 0.75) return J(VEL.moss, x, 3, z, 682, 0.05);
    return velBark(x, 3, z, 683);
  }, VEL.barkLo);
  K.ball(c, 0, 4, -3, 7.5, (x, y, z) => velBark(x, y, z, 684), false, 1, 0.45);
  bloom(c, [0, 8, -3], 7.5, 1, 1, 685, true);
  for (const s of [-1, 1]) {
    flatBlade(c, [s * 13, 5, -16], [s * 25, 6, 0], [s * 10, 6, 24], 3, { root: VEL.thorn, body: VEL.thornHi, tip: VEL.roseHi }, 686);
    briar(c, [s * 6, 5, 6], [s * 10, 6, 14], [s * 4, 5, 20], 1, 687);
    bloom(c, [s * 8, 6, 12], 3, 1, 1, 688);
  }
  for (const x of [-10, 0, 10]) spike(c, [x, 4, -19 + Math.abs(x) * 0.2], [x * 1.1, 7, -24], [x * 1.25, 6, -30], 2.2, V_THORN, { ridges: 2, seed: 689 + x });
};

// A heater of slate pinion-scales rimmed in talon gold: a pair of wings spread across its face, a storm eye for a
// boss under a fan of copper quills, a gold talon hooked over each shoulder.
SHIELD.skyr = (K, c) => {
  slab(c, 26, (x, z) => Math.max(Math.abs(x) / (21 * (z > 0 ? 1 - (z / 27) ** 1.8 * 0.85 : 1)), z < 0 ? -z / 20 : z / 26), (x, z, m) => {
    if (m > 0.88) return J((x + z) % 5 === 0 ? SKY.goldHi : SKY.gold, x, 4, z, 760, 0.04);
    const row = Math.floor((z + 30) / 3);
    const v = (z + 30) % 3;
    if (v === 0) return J(SKY.slateLo, x, 3, z, 761, 0.04);
    return J(row & 1 ? (Math.abs(x) % 4 === 1 ? SKY.white : SKY.slateMid) : SKY.slate, x, 3, z, 762, 0.04);
  }, SKY.slateLo);
  for (const s of [-1, 1]) pinions(c, [s * 3, 5, -6], [[s * 13, 6, -18], [s * 19, 6, -10], [s * 21, 6, 0], [s * 18, 6, 9], [s * 12, 6, 16]], 763 + s);
  K.ball(c, 0, 4, -5, 7.4, (x, y, z) => skyCopper(x, y, z, 766), false, 1, 0.45);
  skyEye(c, [0, 7, -5], 6, 1, 1);
  for (const x of [-8, -4, 0, 4, 8]) spike(c, [x, 5, -12], [x * 1.2, 8, -19], [x * 1.5, 7, -27 + Math.abs(x) * 0.3], 1.6, S_QUILL, { ridges: 3, seed: 767 + x, glow: SKY.bolt });
  for (const s of [-1, 1]) spike(c, [s * 18, 5, -14], [s * 25, 7, -18], [s * 22, 6, -24], 2.2, S_TALON, { ridges: 2, seed: 775 });
};

// A broad shield of lapped mirehide on a rim of rusted bog iron crusted with barnacles, a drowned lantern burning at
// the boss, gills glowing either side of it and a gator's teeth along the foot.
SHIELD.quag = (K, c) => {
  slab(c, 26, (x, z) => Math.hypot(x / 22, z / (z > 0 ? 26 : 23)), (x, z, m) => {
    if (m > 0.88) return hash3(x, z, 0, 800) < 0.12 ? J(QUAG.barnacleHi, x, 4, z, 801, 0.04) : J(hash3(x >> 1, z >> 1, 0, 802) < 0.4 ? QUAG.rust : QUAG.iron, x, 4, z, 803, 0.05);
    if (m > 0.4 && m < 0.7 && Math.abs(Math.abs(x) - 11) < 4 && (z + 40) % 5 === 0) return { c: QUAG.wisp };
    return quagHide(x, 3, z, 804);
  }, QUAG.hideLo);
  K.ball(c, 0, 4, -3, 7.5, (x, y, z) => J(hash3(x, y, z, 805) < 0.3 ? QUAG.rust : QUAG.iron, x, y, z, 806, 0.05), false, 1, 0.45);
  qBall(c, [0, 8, -3], 4.6, wispCol, true, 0.8);
  for (const [x, z] of [[-4, -7], [4, -7], [-4, 1], [4, 1]]) for (let y = 5; y <= 11; y++) c.set(x, y, z, J(QUAG.rustHi, x, y, z, 807, 0.04));
  qTeeth(c, [-14, 4, 21], [14, 4, 21], 8, [0, 0.2, 1], 7, 808);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) spike(c, [s * (6 + i * 3), 4, -20], [s * (7 + i * 3.5), 8, -26], [s * (8 + i * 4), 8, -32 + i * 2], 1, Q_REED, { ridges: 0, r1: 0.5, seed: 809 + i });
};

// A tall pavise of woven wicker hooped in rusted iron, a carved gourd burning for a boss and a sickle hooked down each
// flank, straw sticking out of the weave at the foot.
SHIELD.grim = (K, c) => {
  slab(c, 27, (x, z) => ((Math.abs(x) / 19) ** 4 + (Math.abs(z) / 26) ** 4) ** 0.25, (x, z, m) => {
    if (m > 0.9) return rustIron(x, 4, z, 790);
    if (Math.abs(z) % 13 < 2 && m < 0.9) return rustIron(x, 4, z, 791);
    const over = (((x >> 1) + (z >> 1)) & 1) === 0;
    return J((x & 1) === 0 && (z & 1) === 0 ? GR.wickerLo : over ? GR.wickerHi : GR.wicker, x, 4, z, 792, 0.05);
  }, GR.wickerLo);
  gourdLantern(c, [0, 8, -1], 8, 793, [0, 1, 0]);
  for (const s of [-1, 1]) flatBlade(c, [s * 14, 5, -22], [s * 26, 6, -2], [s * 13, 6, 22], 3, G_SICKLE, 794);
  for (let i = 0; i < 14; i++) spike(c, [-14 + i * 2.2, 4, 25], [-14 + i * 2.2 + (i % 3 - 1), 5, 30], [-14 + i * 2.2 + (i % 3 - 1) * 2, 4, 34], 0.9, G_STALK, { ridges: 0, r1: 0.4, seed: 795 + i });
};

// A long shield of banded river hide on a frame of spine bone: a ring of fangs round an amber eye for a boss, a crest of
// sail spines webbed in barred membrane along the top and a hooked thumb claw down each flank.
SHIELD.sobek = (K, c) => {
  slab(c, 27, (x, z) => ((Math.abs(x) / 19) ** 3 + (Math.abs(z) / (z > 0 ? 26 : 22)) ** 3) ** (1 / 3), (x, z, m) => {
    if (m > 0.88) return spineBone(z, 4, x, 970);
    if (Math.abs(x) < 3.5 && m < 0.8) return bellyHide(x, 4, z, 971);
    return slateHide(x, 4, z, 972);
  }, SB.hideLo);
  K.ball(c, 0, 4, 1, 8.4, (x, y, z) => scute(x, y, z, 973), false, 1, 0.5);
  K.ball(c, 0, 7.4, 1, 4.2, (x, y, z, d) => (Math.abs(x + 0.5) < 0.9 && Math.abs(z - 0.5) < 3.2 ? SB.pupil : d < 0.5 ? SB.eyeHi : d < 0.86 ? SB.eye : SB.amberLo), true, 1, 0.7);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.26;
    fang(c, [Math.cos(a) * 7.6, 5.4, 1 + Math.sin(a) * 7.6], [Math.cos(a), 0.12, Math.sin(a)], 5.2, 1.4, 974 + i);
  }
  sailFin(c, { base: (s) => [-14 + s * 28, 4.5, -19 - Math.sin(Math.PI * s) * 3], up: [0, 0.12, -1], h: (s) => 3 + 9 * Math.sin(Math.PI * s) ** 0.8, n: 6, len: 28, thick: [0, -1, 0], r: 1.2, seed: 980 });
  for (const s of [-1, 1]) hookClaw(c, bez([s * 15, 5.5, -14], [s * 26, 6.5, 4], [s * 12, 6, 23]), 2.8, 985 + s, 0.7);
};

/** A family's own shield, or null to use the shared round shield. */
export function trophyShield(K, setId) {
  const fam = trophyFamily(setId);
  if (!fam || !SHIELD[fam]) return null;
  const c = K.ctx();
  if (setId === 'varkarnset') ironhideBulwark(c);
  else if (setId === 'grandioseset') tidescaleShield(c);
  else SHIELD[fam](K, c);
  const r = c.done();
  r.oy += 2;
  return r;
}

/* ------------------------------- books ------------------------------- */

/** Cover dressing for a family's spell book (cover top at y = 6, x -11..11, z 0..32). Returns false for the plain boss. */
export function trophyBookCover(K, c, setId) {
  const fam = trophyFamily(setId);
  if (!fam) return false;
  const face = (fn) => {
    for (let z = 2; z <= 29; z++) for (let x = -9; x <= 9; x++) {
      const v = fn(x, z);
      if (v && typeof v === 'object') c.set(x, 6, z, v.c, true);
      else if (v != null) c.set(x, 6, z, v);
    }
  };
  if (fam === 'budge') {
    face((x, z) => scaleCol(BUDGE.scaleLo, BUDGE.scale, BUDGE.scaleHi, x, 0, z, 3, 430));
    K.ball(c, 1, 6, 16, 6, (x, y, z) => J(BUDGE.bellyDark, x, y, z, 431, 0.04), false, 1, 0.5);
    eyeGem(c, [1, 8, 16], 4.4, BUDGE.eye, BUDGE.pupil, BUDGE.hornDark);
    for (const z of [8, 24]) spike(c, [12, 3, z], [11, 9, z], [3, 8, z + (z < 16 ? 2 : -2)], 1.8, B_HORN, { ridges: 2 });
    for (const [x, z] of [[-8, 3], [8, 3], [-8, 28], [8, 28]]) spike(c, [x, 6, z], [x, 9, z], [x * 0.7, 10, z + (z < 16 ? 3 : -3)], 1.5, B_HORN, { ridges: 0 });
  } else if (fam === 'dark') {
    face((x, z) => (vnoise(x * 0.4, 1, z * 0.4, 432) > 0.74 ? { c: DARK.glow } : scaleCol(DARK.scaleLo, DARK.scale, DARK.scaleHi, x, 0, z, 3, 433)));
    crystal(c, [1, 9, 16], [0, 1, 0], 6, 4, D_VIOLET, { sides: 6 });
    for (const [x, z, l] of [[-4, 12, 5], [6, 20, 5], [5, 11, 4], [-3, 21, 4]]) crystal(c, [x, 8, z], [x * 0.1, 1, (z - 16) * 0.1], l, 1.8, D_BLUE, { seed: 192 + x });
    for (const z of [7, 25]) flatBlade(c, [12, 2, z], [13, 9, z], [3, 8, z], 2.4, D_BLADE, 317);
  } else if (fam === 'volc') {
    face((x, z) => (Math.abs(vnoise(x * 0.3, 2, z * 0.3, 434) - 0.5) < 0.04 ? { c: VOLC.glow } : J(hash3(x >> 1, z >> 1, 0, 435) < 0.3 ? VOLC.scaleHi : VOLC.scale, x, 6, z, 436, 0.04)));
    K.orb(c, 1, 8, 16, 4.6, VOLC.glowHi, VOLC.glow, VOLC.trim);
    for (const [x, z] of [[-8, 3], [8, 3], [-8, 28], [8, 28], [1, 5], [1, 27]]) crystal(c, [x, 8, z], [x * 0.03, 1, (z - 16) * 0.02], 5, 1.9, V_SHARD, { seed: 193 + x + z });
    for (const z of [8, 24]) spike(c, [12, 2, z], [13, 9, z], [4, 8, z], 1.8, V_OBS, { ridges: 2, glow: VOLC.glow });
  } else if (fam === 'grand') {
    face((x, z) => {
      const r = Math.cos(Math.atan2(z - 16, x + 12) * 11);
      return r < -0.8 ? { c: SEA.glow } : J(r > 0.4 ? SEA.scaleHi : SEA.scale, x, 6, z, 437, 0.04);
    });
    K.ball(c, 1, 8, 16, 4.2, (x, y, z, d) => (d < 0.55 ? SEA.edge : SEA.pearl), true, 1, 0.8);
    fan(c, [-8, 7, 16], [[6, 7, 3], [9, 7, 9], [10, 7, 16], [9, 7, 23], [6, 7, 29]], { ...G_FIN, vein: null }, { r: 1 });
    K.ball(c, 1, 9, 16, 3.4, (x, y, z, d) => (d < 0.55 ? SEA.edge : SEA.pearl), true, 1, 0.8);
    for (const z of [8, 24]) spike(c, [12, 2, z], [13, 9, z], [5, 8, z], 1.6, { root: 0xd86a88, body: SEA.coral, tip: 0xffd0dc }, { ridges: 0 });
  } else if (fam === 'vark') {
    face((x, z) => chitin(x, 6, z, 7, x - 1, 492));
    K.ball(c, 1, 6, 16, 6.2, (x, y, z) => J(VARK.plateLo, x, y, z, 493, 0.04), false, 1, 0.4);
    rubyEye(c, [1, 7, 16], 5.2, 1, 1, 494);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.52;
      crystal(c, [1 + Math.cos(a) * 7.6, 8, 16 + Math.sin(a) * 9.4], [Math.cos(a) * 0.45, 1, Math.sin(a) * 0.45], 4, 1.6, V_CRYSTAL, { seed: 495 + i, skinGlow: true });
    }
    for (const z of [8, 24]) {
      spike(c, [12, 2, z], [13, 9, z], [4, 8, z + (z < 16 ? 2 : -2)], 1.9, V_TUSK, { ridges: 3, seed: 496 });
      goldCuff(c, [12, 5, z], 2.4);
    }
  } else if (fam === 'morrow') {
    face((x, z) => (Math.abs(vnoise(x * 0.3, 2, z * 0.3, 551) - 0.5) < 0.03 ? { c: MW.fire } : J(hash3(x >> 1, z >> 1, 0, 552) < 0.3 ? MW.hideMid : MW.hide, x, 6, z, 553, 0.05)));
    K.ball(c, 1, 7, 15, 5, (x, y, z) => J(MW.bone, x, y, z, 554, 0.04), false, 1.4, 0.5);
    for (const s of [-1, 1]) {
      K.ball(c, 1 + s * 2, 9, 17, 1.3, MW.fire, true);
      spike(c, [1 + s * 3, 8, 21], [1 + s * 8, 9, 25], [1 + s * 8, 8, 30], 1.5, M_ANTLER, { ridges: 2, seed: 555 });
    }
    crystal(c, [1, 9, 9], [0, 1, 0], 3, 1.6, M_FIRE, { seed: 556, skinGlow: true });
    for (const z of [8, 24]) {
      for (let y = 2; y <= 8; y++) c.set(12, y, z, y % 2 ? MW.iron : MW.ironHi);
      K.ball(c, 12, 5, z, 1.4, (x, y, zz) => mBronze(x, y, zz, 557));
    }
  } else if (fam === 'bell') {
    face((x, z) => {
      const dx = Math.abs(x + 0.5 - 1);
      if (z >= 9 && z <= 24 && dx <= 3.5 && (z >= 13 || Math.hypot(dx + 2, z - 13) <= 5.5)) return dx > 2.5 || z === 24 ? J(BELL.bone, x, 6, z, 541, 0.04) : { c: (x + z) % 4 === 0 ? BELL.glowHi : BELL.glow };
      return J(((x + z) & 3) === 0 ? BELL.coralHi : BELL.coral, x, 6, z, 542, 0.04);
    });
    drownedBell(c, [1, 7, 26], 3, 5, [0, 0, 1]);
    for (const [x, z] of [[-8, 3], [8, 3], [-8, 28], [8, 28]]) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) c.set(x + dx, 7, z + dz, J(BELL.bronzeHi, x, 7, z, 543, 0.04));
    barnacles(c, [-5, 7, 6], 5, 3, 544);
    for (const z of [8, 24]) spike(c, [12, 2, z], [13, 9, z], [4, 8, z + (z < 16 ? 2 : -2)], 1.9, B_CLAW, { ridges: 3, seed: 545 });
  } else if (fam === 'velth') {
    face((x, z) => (Math.abs(vnoise(x * 0.3, 5, z * 0.3, 690) - 0.5) < 0.03 ? { c: VEL.sap } : velBark(x, 6, z, 691)));
    briar(c, [-9, 7, 4], [0, 8, 16], [-9, 7, 28], 1, 692);
    briar(c, [9, 7, 4], [0, 8, 16], [9, 7, 28], 1, 693);
    bloom(c, [1, 8, 16], 6.5, 1, 1, 694);
    for (const [x, z] of [[-8, 3], [8, 3], [-8, 28], [8, 28]]) spike(c, [x, 6, z], [x, 9, z], [x * 0.7, 10, z + (z < 16 ? 3 : -3)], 1.4, V_THORN, { ridges: 0 });
    for (const z of [8, 24]) spike(c, [12, 2, z], [13, 9, z], [4, 8, z + (z < 16 ? 2 : -2)], 1.9, V_THORN, { ridges: 3, seed: 695 });
  } else if (fam === 'skyr') {
    // Slate pinion-scales barred in white, a storm eye clasped in talons, lightning stitched down the spine side.
    face((x, z) => (Math.abs(x + 7 + Math.round(Math.sin(z * 0.9) * 1.2)) < 0.6 ? { c: SKY.bolt } : J(Math.floor(z / 3) & 1 ? (Math.abs(x) % 4 === 1 ? SKY.white : SKY.slateMid) : SKY.slate, x, 6, z, 780, 0.04)));
    K.ball(c, 1, 6, 16, 5.6, (x, y, z) => skyCopper(x, y, z, 781), false, 1, 0.45);
    skyEye(c, [1, 7, 16], 4.6, 1, 1);
    for (const [x, z] of [[-6, 10], [8, 10], [-6, 22], [8, 22]]) spike(c, [x, 7, z], [x * 1.2, 10, z], [1 + (x - 1) * 0.5, 9, 16 + (z - 16) * 0.5], 1.4, S_TALON, { ridges: 0 });
    for (const z of [8, 24]) spike(c, [12, 2, z], [13, 9, z], [4, 8, z + (z < 16 ? 2 : -2)], 1.6, S_QUILL, { ridges: 3, seed: 782, glow: SKY.bolt });
  } else if (fam === 'quag') {
    face((x, z) => (Math.abs(vnoise(x * 0.3, 6, z * 0.3, 810) - 0.5) < 0.03 ? { c: QUAG.wisp } : quagHide(x, 6, z, 811)));
    K.ball(c, 1, 6, 16, 6.4, (x, y, z) => J(hash3(x, y, z, 812) < 0.3 ? QUAG.rust : QUAG.iron, x, y, z, 813, 0.05), false, 1.2, 0.4);
    qBall(c, [1, 8, 16], 3.8, wispCol, true, 0.8);
    for (const [x, z] of [[-3, 12], [5, 12], [-3, 20], [5, 20]]) for (let y = 7; y <= 11; y++) c.set(x, y, z, J(QUAG.rustHi, x, y, z, 814, 0.04));
    for (const [x, z] of [[-8, 4], [8, 27]]) qBall(c, [x, 7, z], 1.3, QUAG.barnacleHi);
    for (const z of [8, 24]) spike(c, [12, 2, z], [13, 9, z], [4, 8, z + (z < 16 ? 2 : -2)], 1.9, Q_TOOTH, { ridges: 0, seed: 815 });
  } else if (fam === 'grim') {
    face((x, z) => (((x >> 1) + (z >> 1)) & 1 ? J(GR.wicker, x, 6, z, 800, 0.05) : (x + z) % 9 === 0 ? J(GR.patch, x, 6, z, 801, 0.04) : J(GR.coat, x, 6, z, 802, 0.05)));
    gourdLantern(c, [1, 10, 16], 6.5, 803, [0, 1, 0]);
    for (const [x, z] of [[-8, 3], [8, 3], [-8, 28], [8, 28]]) spike(c, [x, 6, z], [x, 8, z], [x * 0.8, 10, z + (z < 16 ? 2 : -2)], 1.3, G_TINE, { ridges: 0 });
    for (const s of [-1, 1]) spike(c, [s * 6, 7, 26], [s * 9, 8, 18], [s * 7, 7, 8], 1.3, { root: GR.crowLo, body: GR.crow, tip: GR.crowSheen }, { ridges: 0, r1: 0.5 });
    for (const z of [8, 24]) spike(c, [12, 2, z], [13, 9, z], [4, 8, z + (z < 16 ? 2 : -2)], 1.9, G_SICKLE, { ridges: 0, seed: 804 });
  } else if (fam === 'sobek') {
    face((x, z) => (Math.abs(x) > 7 || z < 4 || z > 27 ? spineBone(z, 6, x, 990) : slateHide(x, 6, z, 991)));
    // The eye on the cover, ringed with fangs.
    K.ball(c, 1, 6.6, 16, 4.6, (x, y, z) => scute(x, y, z, 992), false, 1, 0.5);
    K.ball(c, 1, 8.2, 16, 3, (x, y, z, d) => (Math.abs(x - 0.5) < 0.9 && Math.abs(z - 15.5) < 2.2 ? SB.pupil : d < 0.5 ? SB.eyeHi : SB.eye), true, 1, 0.7);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      fang(c, [1 + Math.cos(a) * 4.4, 7.2, 16 + Math.sin(a) * 4.4], [Math.cos(a), 0.15, Math.sin(a)], 3.4, 1.1, 993 + i);
    }
    // A fin of his sail standing down the spine of the book, and a hooked claw for each clasp.
    sailFin(c, { base: (s) => [-10, 6, 4 + s * 24], up: [-0.25, 1, 0], h: (s) => 3 + 5 * Math.sin(Math.PI * s) ** 0.8, n: 5, len: 24, thick: [1, 0, 0], spots: false, over: 1.8, r: 0.8, seed: 996 });
    for (const z of [8, 24]) spike(c, [12, 2, z], [13, 9, z], [4, 8, z + (z < 16 ? 2 : -2)], 1.9, S_CLAW, { ridges: 0, seed: 998 });
  } else {
    face((x, z) => (Math.abs(vnoise(x * 0.3, 3, z * 0.3, 438) - 0.5) < 0.03 ? { c: YETI.glow } : J(hash3((x + z) >> 2, (z - x) >> 2, 0, 439) < 0.5 ? YETI.leather : YETI.hide, x, 6, z, 440, 0.05)));
    for (let x = -9; x <= 10; x++) for (let z = 2; z < 30; z++) {
      const d = Math.abs(x - 1) + 0.65 * Math.abs(z - 16);
      if (d < 9) c.set(x, 7, z, d > 7.7 ? YETI.trim : d > 6 ? YETI.iceDeep : YETI.ice);
      if (d < 7 && (x === 1 || Math.abs(x - 1) === Math.abs(z - 16))) c.set(x, 8, z, YETI.glow, true);
    }
    crystal(c, [1, 9, 16], [0, 1, 0], 6, 4, Y_ICE, { sides: 6 });
    for (let s = 0; s < 60; s++) {
      const along = hash3(s, 1, 0, 441);
      const side = s % 3;
      const x = side === 0 ? -9 + along * 19 : side === 1 ? -9 + along * 19 : 10;
      const z = side === 0 ? 1 : side === 1 ? 30 : 2 + along * 28;
      const l = 2 + hash3(s, 2, 0, 442) * 3;
      for (let k = 0; k < l; k++) c.set(x + (side === 2 ? k * 0.5 : 0), 7 + (k < 2 ? 1 : 0), z + (side === 0 ? -k * 0.6 : side === 1 ? k * 0.6 : 0), J(Y_FUR[Math.min(3, k)], s, k, 0, 443, 0.04));
    }
    for (const z of [8, 24]) spike(c, [12, 2, z], [13, 9, z], [4, 8, z], 1.9, Y_FANG, { ridges: 2 });
  }
  return true;
}
