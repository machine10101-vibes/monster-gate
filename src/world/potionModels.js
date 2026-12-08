/**
 * Potion bottles, sculpted once and used everywhere a potion is drawn: in the hunter's hand (src/entities/humanoid.js),
 * as a carried or dropped good and its bag thumbnail (src/world/gatherModels.js), and on the market shelves.
 *
 * Each bottle is a glass vessel with a profile (radius by height), liquid filled to a level with a darker depth, a
 * lighter surface and rising bubbles, a neck with a lip, a cork, a cord or wax seal and, on the larger ones, a
 * label. Units are "bottle units"; `res` voxels make one unit, so the same bottle can be drawn fine or coarse.
 */
import * as THREE from 'three';
import { hash3, jitter, mix, shade } from '../engine/voxel.js';

const J = (c, x, y, z, s = 0, a = 0.07) => jitter(c, a, hash3(x, y, z, s));

/**
 * The bottles. `profile` is [height, outer radius] from the foot up to the lip; `square` bottles have four flat
 * sides; `fill` is the liquid level (height); `deep` the colour at the bottom of the liquid.
 */
export const POTION_STYLES = {
  // Small health: a round-bellied flask.
  potion: {
    brew: 0xff3a5c, deep: 0x8c0c2a, fill: 6.6,
    profile: [[0, 2.2], [0.6, 3], [2, 3.5], [4, 3.6], [5.8, 3.2], [7.2, 2.2], [8.2, 1.25], [10.6, 1.15], [11, 1.6], [11.6, 1.6]],
    cork: 0x9a6a3a, cord: 0xd8c08a,
  },
  // Mana: a tall teardrop with a long neck.
  manapotion: {
    brew: 0x3fb8ff, deep: 0x0d3f8c, fill: 7.4,
    profile: [[0, 2], [0.6, 2.9], [2.2, 3.3], [4, 3.1], [6.4, 2.3], [8.6, 1.3], [9.4, 1.05], [12, 1.05], [12.4, 1.5], [13, 1.5]],
    cork: 0x6a4a2c, cord: 0x8fd0ff, wax: 0x2a5ab0,
  },
  // Medium health: a wide flask with a short neck.
  potion_medium: {
    brew: 0xff8a1e, deep: 0x9c3408, fill: 7,
    profile: [[0, 2.6], [0.6, 3.5], [2.4, 4], [4.6, 4], [6.4, 3.4], [7.6, 2.2], [8.4, 1.3], [10.4, 1.25], [10.8, 1.7], [11.4, 1.7]],
    cork: 0x9a6a3a, cord: 0xb84a2a,
  },
  // Large health: a square-shouldered apothecary bottle with a paper label.
  potion_large: {
    brew: 0xc848ff, deep: 0x4c0e8c, fill: 8.6, square: true,
    profile: [[0, 3], [0.5, 3.4], [8.4, 3.4], [9.4, 2.6], [10.2, 1.4], [12.2, 1.3], [12.6, 1.8], [13.2, 1.8]],
    cork: 0x7a4e2c, cord: 0xe8d8b0, label: 0xeadcb4, ink: 0x5a2a7a,
  },
  // Great health: a gilded round flask with a gold collar, a set gem and a wax-sealed stopper.
  potion_great: {
    brew: 0xffc21a, deep: 0xa85a00, fill: 8, sparkle: true,
    profile: [[0, 2.6], [0.6, 3.6], [2.6, 4.3], [5, 4.3], [7, 3.6], [8.4, 2.4], [9.2, 1.35], [11.6, 1.3], [12, 1.8], [12.6, 1.8]],
    cork: 0x6a3a1a, wax: 0xb0182a, collar: 0xe0b040, gem: 0x2ad0ff,
  },
};

/** Bottles that only appear as goods (a brew bottle for a forage sap). */
const EXTRA = {
  bloodthorn_sap: { ...POTION_STYLES.potion_medium, brew: 0xb0142a, deep: 0x4a040e, cord: 0x6a8a3a, label: 0xd8cca0, ink: 0x3a2a1a },
};

export function potionStyle(kind) {
  return POTION_STYLES[kind] || EXTRA[kind] || POTION_STYLES.potion;
}

/** Outer radius of a style at height h (0 outside the glass). */
export function radiusAt(style, h) {
  const p = style.profile;
  if (h < p[0][0] || h > p[p.length - 1][0]) return 0;
  for (let i = 1; i < p.length; i++) {
    if (h <= p[i][0]) {
      const [h0, r0] = p[i - 1];
      const [h1, r1] = p[i];
      return r0 + (r1 - r0) * ((h - h0) / Math.max(1e-6, h1 - h0));
    }
  }
  return p[p.length - 1][1];
}

/** Total height of the bottle with its stopper. */
export function bottleHeight(style) {
  return style.profile[style.profile.length - 1][0] + 2.2;
}

/**
 * Paints a bottle through `put(a, b, h, color, glow)`: `a` and `b` are the two sideways voxel offsets from the
 * bottle's axis (b < 0 faces the viewer), `h` the voxel height from the foot. `res` voxels per bottle unit.
 * `glass`: 'shell' leaves the glass to a see-through mesh (potionGlass) and paints only what is inside it and on it;
 * 'voxel' also paints the glass as pale, brew-tinted voxels so a voxel-only model still reads as a bottle.
 */
export function paintPotion(put, kind, { res = 2, glass = 'shell', seed = 7 } = {}) {
  const st = potionStyle(kind);
  const lipTop = st.profile[st.profile.length - 1][0];
  const neckR = st.profile[st.profile.length - 3][1];
  const top = Math.ceil(bottleHeight(st) * res);
  const span = Math.ceil(5 * res);
  const wall = 0.55;
  const dist = (a, b) => (st.square ? Math.max(Math.abs(a), Math.abs(b)) : Math.hypot(a, b));
  const surface = st.fill;
  for (let hv = 0; hv < top; hv++) {
    const h = (hv + 0.5) / res;
    const R = radiusAt(st, h);
    for (let bv = -span; bv <= span; bv++) {
      for (let av = -span; av <= span; av++) {
        const a = (av + 0.5) / res;
        const b = (bv + 0.5) / res;
        const d = dist(a, b);
        if (h <= lipTop) {
          if (R <= 0 || d > R) continue;
          const inner = R - wall;
          const inGlass = d > inner;
          // Lip ring: thick glass at the mouth.
          if (h > lipTop - 0.7) {
            if (d > neckR - 0.35) put(av, bv, hv, J(mix(0xe8f6ff, st.brew, 0.08), av, bv, hv, seed, 0.04));
            continue;
          }
          // Wax over the cork's top edge or a cord tied round the neck.
          const neckBand = st.cord && h > lipTop - 2.2 && h < lipTop - 1.4 && d > R - 0.6;
          if (neckBand) {
            put(av, bv, hv, J(st.cord, av, bv, hv, seed + 3, 0.1));
            continue;
          }
          if (st.collar && h > lipTop - 3.6 && h < lipTop - 2.2 && d > R - 0.6) {
            const stud = (av + bv + hv) % 3 === 0;
            put(av, bv, hv, J(stud ? 0xfff0a0 : st.collar, av, bv, hv, seed + 4, 0.06), stud);
            continue;
          }
          if (h < surface && !inGlass) {
            // The brew: dark at the foot and at the edges, bright near the top, with rising bubbles.
            const depth = Math.min(1, h / surface);
            const edge = Math.min(1, d / Math.max(0.5, inner));
            let c = mix(st.deep, st.brew, 0.5 + depth * 0.5);
            c = shade(c, 1.05 - edge * 0.25);
            if (h > surface - 0.6) c = mix(c, 0xffffff, 0.35);
            const bub = hash3(av, bv, hv, seed + 11);
            if (bub > 0.965 && d < inner - 0.5) c = mix(st.brew, 0xffffff, 0.7);
            if (st.sparkle && bub < 0.02) c = 0xfff6c0;
            put(av, bv, hv, J(c, av, bv, hv, seed + 1, 0.05), true);
            continue;
          }
          if (inGlass) {
            // The glass itself, and its highlight: a bright streak down the front-left of the body.
            const streak = !st.square ? (a < -0.4 * R && b < -0.55 * R && a > -0.66 * R) : (b < -R + 0.6 && a < -R * 0.55 && a > -R * 0.78);
            const lit = streak && h > 1 && h < lipTop - 3;
            if (lit) {
              put(av, bv, hv, 0xffffff, true);
              continue;
            }
            // A label wrapped round the front of the large bottles.
            if (st.label && h > 2 && h < Math.min(6.4, surface - 0.4) && b < -0.4 * R && Math.abs(a) < R * 0.78) {
              const ink = st.ink && (Math.abs(a) < R * 0.5) && (Math.abs(h - 4.2) < 0.35 || (Math.abs(h - 3.2) < 0.25 && Math.abs(a) < R * 0.3));
              put(av, bv, hv, J(ink ? st.ink : st.label, av, bv, hv, seed + 5, 0.06));
              continue;
            }
            // A set gem on the front of the great flask.
            if (st.gem && b < -R + 0.8 && Math.abs(a) < 0.9 && Math.abs(h - 4) < 0.9) {
              put(av, bv, hv, Math.abs(a) < 0.45 && Math.abs(h - 4.2) < 0.45 ? 0xd8fbff : st.gem, true);
              continue;
            }
            if (st.gem && b < -R + 0.8 && Math.abs(a) < 1.4 && Math.abs(h - 4) < 1.4) {
              put(av, bv, hv, J(st.collar, av, bv, hv, seed + 6, 0.06));
              continue;
            }
            if (glass === 'voxel') {
              const liquid = h < surface;
              // Brew seen through the glass: lit, darker toward the foot, paler at the rim of the glass.
              const tint = liquid ? mix(mix(st.deep, st.brew, 0.45 + 0.55 * Math.min(1, h / surface)), 0xffffff, 0.12) : 0xd4ecf6;
              put(av, bv, hv, J(tint, av, bv, hv, seed + 2, 0.04));
            }
            // With a shell, a thin ring of pale glass at the foot keeps the base solid-looking.
            else if (h < 0.6) put(av, bv, hv, 0xbcd8e4);
          }
        } else {
          // The stopper: a cork sitting in the mouth, or a wax-sealed one.
          const rise = h - lipTop;
          const corkR = neckR - 0.1 + (rise > 0.5 ? 0.18 : 0);
          if (d > corkR || rise > 2.1) continue;
          let c = J(st.cork, av, bv, hv, seed + 8, 0.12);
          if (rise > 1.6) c = shade(c, 1.2);
          if (st.wax && (rise > 1.2 || (rise > 0.3 && d > corkR - 0.45 && hash3(av, bv, 1, seed) > 0.4))) c = J(st.wax, av, bv, hv, seed + 9, 0.08);
          put(av, bv, hv, c);
        }
      }
    }
  }
  return st;
}

/** Shared see-through glass for every bottle shell. */
let glassMat = null;
function glassMaterial() {
  glassMat ||= new THREE.MeshPhongMaterial({
    color: 0xdff2ff,
    specular: 0xffffff,
    shininess: 140,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  return glassMat;
}

/**
 * The glass of a bottle as a smooth see-through mesh, `unit` metres per bottle unit, standing on y = 0.
 * Square bottles get four flat sides. Marked `noShadow` so it does not darken the ground.
 */
export function potionGlass(kind, unit) {
  const st = potionStyle(kind);
  const pts = st.profile.map(([h, r]) => new THREE.Vector2((r + 0.05) * unit, h * unit));
  pts.unshift(new THREE.Vector2(0, 0));
  const geo = new THREE.LatheGeometry(pts, st.square ? 4 : 18);
  const mesh = new THREE.Mesh(geo, glassMaterial());
  if (st.square) {
    mesh.rotation.y = Math.PI / 4;
    // A lathe of four sides reaches the radius at its corners; widen it so the flat faces sit at the radius.
    mesh.scale.set(Math.SQRT2, 1, Math.SQRT2);
  }
  mesh.name = 'potionGlass';
  mesh.castShadow = false;
  mesh.renderOrder = 2;
  mesh.userData.noShadow = true;
  return mesh;
}

const SHELF_BREWS = ['potion', 'manapotion', 'potion_large', 'potion_medium', 'potion_great'];

/**
 * One cell of a market shelf of potions (shelf top at y = base - 1): rows of little corked bottles, two voxels
 * square, with a dark foot of brew, a bright middle, a pale glass shoulder, a neck and a cork. `x`, `z` the cell,
 * `x0`, `z0` where the shelf begins. Returns false for a cell that holds no bottle.
 */
export function shelfPotionCell(M, x, z, x0, z0, base = 12) {
  const col = (x - x0) % 4;
  const row = (z - z0) % 3;
  if (col === 0 || col === 3 || row === 2) return false;
  const slot = Math.floor((x - x0) / 4) + Math.floor((z - z0) / 3) * 3;
  const st = potionStyle(SHELF_BREWS[slot % SHELF_BREWS.length]);
  const tall = st.square || slot % SHELF_BREWS.length === 1 ? 1 : 0;
  M.set(x, base, z, J(st.deep, x, base, z, 41, 0.06), true);
  for (let y = base + 1; y <= base + 1 + tall; y++) M.set(x, y, z, col === 1 && row === 0 ? mix(st.brew, 0xffffff, 0.45) : J(st.brew, x, y, z, 42, 0.05), true);
  M.set(x, base + 2 + tall, z, J(mix(0xdff2ff, st.brew, 0.18), x, base, z, 43, 0.03));
  if (col === 1 && row === 0) {
    M.set(x, base + 3 + tall, z, 0xe4f2fa);
    M.set(x, base + 4 + tall, z, J(st.wax || st.cork, x, base, z, 44, 0.1));
  }
  return true;
}
