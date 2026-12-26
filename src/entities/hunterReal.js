import { VoxelModel, hash3, jitter, shade } from '../engine/voxel.js';
import { GEAR_BIT } from './gearDetail.js';

/**
 * The "real" Hunter body: human proportions (a smaller head, long legs, arms
 * that reach the thigh) dressed in layered leather, in place of the squat
 * block figure. It keeps the block figure's joints, sockets and grid
 * footprints, so every animation and every armour painter still applies:
 * armour is painted on the old limb layout and carried across row by row.
 */
export const REAL = {
  // A head a little under a seventh of the hunter's height, carried clear of the shoulders on its neck.
  headScale: 0.7,
  headY: 21.4,
  armX: 9.5,
  // Hip joints sit wide enough to leave a narrow gap between the legs.
  legX: 4.9,
  legInner: 3,
  chestSqueeze: 0.84,
  // With no cuirass over it the trunk is not drawn in to make room for one: it has to stand up to the arms and legs.
  bareSqueeze: 1,
  arm: { rows: 34, top: 26, elbow: 14, wrist: 7 },
  leg: { rows: 35, top: 29, knee: 15, ankle: 4 },
};

/** Old limb rows that feed each new row: [new start, old start, new span, old span] per segment. */
export const ARM_MAP = [[0, 0, 7, 7], [7, 7, 7, 5], [14, 12, 12, 10], [26, 22, 8, 8]];
export const LEG_MAP = [[0, 0, 4, 4], [4, 4, 11, 8], [15, 12, 14, 12], [29, 24, 6, 6]];

const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));
/** What each class wears over the shared body. */
const KIT = {
  gold: 0xd6a83a,
  paladin: { tabard: 0xd9d3c2, mail: 0x676b74, steel: 0x9a9da6, steelDk: 0x5c5f68 },
  ranger: { cowl: 0x2f4a30 },
  rogue: { cowl: 0x26222e },
  mage: { sash: 0x5a3f86, gem: 0x7fe8ff },
};
const LEATHER = 0x3b2a20;
const LEATHER_DK = 0x2a1f18;
const WRAP = 0x3d2c21;

function oldRow(map, y) {
  for (const [n0, o0, nSpan, oSpan] of map) if (y >= n0 && y < n0 + nSpan) return o0 + Math.min(oSpan - 1, Math.floor(((y - n0) * oSpan) / nSpan));
  return -1;
}

/** Copies what an armour painter changed on an old-layout limb onto the new limb, stretching it to the new joints. */
export function carryArmor(old, before, next, limb) {
  const map = limb === 'arm' ? ARM_MAP : LEG_MAP;
  for (let y = 0; y < next.sy; y++) {
    const r = oldRow(map, y);
    if (r < 0 || r >= old.sy) continue;
    for (let z = 0; z < old.sz; z++)
      for (let x = 0; x < old.sx; x++) {
        const i = old.idx(x, r, z);
        if (old.data[i] && old.data[i] !== before[i]) next.data[next.idx(x, y, z)] = old.data[i];
      }
  }
}

/** Where a quiver strap crosses each torso row: from the left shoulder (low x) at row 16 down to the right hip. */
const strapX = (y) => 13 - 5.5 + ((16 - y) / 12) * 10;

/**
 * A worn quiver's strap, painted over whatever the torso wears: from the quiver's mouth over the left shoulder (the
 * drawing arm's), then down across the chest to the right hip. Each voxel it covers is the outermost one of its
 * column, so the strap lies on cloth and plate alike and never floats off them. Behind, the quiver covers its path.
 */
export function quiverStrap(T, ty, color, seed, f = 1) {
  const paint = (x, y, z, edge) => T.set(x, y, z, shade(J(color, x, y, z, seed, 0.07), edge ? 0.78 : 1));
  // `f` voxels to a body voxel: the strap is three body voxels wide, darker along both edges.
  const wide = 3 * f;
  for (let row = 3 * f; row < 16 * f; row++) {
    const y = ty(row);
    const from = Math.round(strapX(row / f) * f - 0.5) - ((wide - 1) >> 1);
    for (let k = 0; k < wide; k++) {
      for (let z = T.sz - 1; z >= 0; z--) {
        if (!T.has(from + k, y, z)) continue;
        paint(from + k, y, z, k < f || k >= wide - f);
        break;
      }
    }
  }
  // Over the shoulder: every voxel of the strap's columns that shows, from the chest round to the back.
  const x0 = Math.round(strapX(16) * f - 0.5) - ((wide - 1) >> 1);
  for (let k = 0; k < wide; k++)
    for (let y = ty(16 * f); y < T.sy; y++)
      for (let z = 0; z < T.sz; z++) {
        const x = x0 + k;
        if (!T.has(x, y, z)) continue;
        if (T.has(x, y + 1, z) && T.has(x, y, z + 1) && T.has(x, y, z - 1)) continue;
        paint(x, y, z, k < f || k >= wide - f);
      }
}

/** Copies painted chest armour onto the narrower torso, drawn in toward the spine. */
export function carryChest(old, before, next) {
  const k = REAL.chestSqueeze;
  for (let x = 0; x < next.sx; x++) {
    const ox = Math.round(13 + (x + 0.5 - 13) / k - 0.5);
    if (ox < 0 || ox >= old.sx) continue;
    for (let z = 0; z < old.sz; z++)
      for (let y = 0; y < old.sy; y++) {
        const i = old.idx(ox, y, z);
        if (old.data[i] && old.data[i] !== before[i]) next.data[next.idx(x, y, z)] = old.data[i];
      }
  }
}

/** Torso: broad chest tapering to the waist, crossed straps, a buckled belt, a cowl and a short ragged hem. */
export function realTorso(T, ty, c, seed, armored, block = false) {
  const kit = c.kit || 'warrior';
  const mage = kit === 'mage';
  // Townsfolk: the same body in plain clothes, with whatever their look names (apron, vest, belt).
  const folk = kit === 'folk';
  // With nothing over them and no skirt to their coat, the trunk under the belt is the seat of the trousers.
  const seat = block && !armored && !mage && !folk;
  const hem = mage ? -8 : seat ? -5 : -3;
  const cloth = (x, y, z) => shade(J(c.tunic, x, y, z, seed, 0.07), (y + (x >> 1)) % 3 === 0 ? 0.91 : 1);
  const prof = (y) => {
    if (y < hem) return null;
    // The tailor's map (armorFit.js) shapes the body: it is painted as a plain block for it, as wide all the way up.
    if (block) return y < 19 ? [7, 4] : y < 20 ? [6, 3.5] : null;
    // Worn with nothing over it, a tunic's skirt hangs outside the thighs it covers, as wide as the belt above it.
    if (y < 0) return [(mage || armored ? 7.2 : 8) + (mage ? Math.min(1, -y * 0.2) : 0), 4 + (mage ? Math.min(0.6, -y * 0.12) : 0)];
    if (y < 4) return [7, 3.8];
    if (y < 9) return [5.8 + Math.abs(y - 6) * 0.12, 3.5];
    if (y < 14) return [6 + (y - 9) * 0.16, 3.9];
    if (y < 17) return [6.7, 4];
    // The slope from the shoulder up to the neck, so the arms hang from a yoke and not from a flat top.
    if (y < 18) return [6.6, 3.9];
    if (y < 19) return [5.4, 3.5];
    if (y < 20) return [4.2, 3.1];
    return null;
  };
  const inside = (x, z, hw, hd) => {
    const dx = Math.abs(x + 0.5 - 13);
    const dz = Math.abs(z + 0.5 - 9);
    return dx <= hw && dz <= hd && !(dx > hw - 1 && dz > hd - 1);
  };
  for (let y = hem; y < 20; y++) {
    const p = prof(y);
    if (!p) continue;
    for (let z = 2; z < 16; z++)
      for (let x = 3; x < 23; x++) {
        if (!inside(x, z, p[0], p[1])) continue;
        if (y < 1 && seat) T.set(x, ty(y), z, shade(J(c.pants, x, y, z, seed, 0.07), (y + z) % 3 === 0 ? 0.91 : 1));
        else if (y < 0) {
          // The hem: split at the front, ragged along its edge.
          const split = z > 9 && Math.abs(x + 0.5 - 13) < (mage ? 1 + -y * 0.25 : 1);
          // A robe is worn over another: where it parts, the one under it shows a step back.
          if (split && block && mage && z < 12) T.set(x, ty(y), z, shade(cloth(x, y, z), 0.6));
          if (split) continue;
          if (y === hem && !block && hash3(x, 1, z, seed + 31) > 0.55) continue;
          T.set(x, ty(y), z, shade(cloth(x, y, z), 0.86));
        } else T.set(x, ty(y), z, cloth(x, y, z));
      }
  }
  // Under the skirt, the seat of the trousers: the thighs turn against it and there is no hole between them.
  if (block && !seat) for (let y = -3; y < 0; y++) for (let z = 6; z < 12; z++) for (let x = 8; x < 18; x++) if (!T.has(x, ty(y), z)) T.set(x, ty(y), z, shade(J(c.pants, x, y, z, seed, 0.07), 0.9));
  // Belt with a square buckle. Folk without a belt tie a cloth cord instead.
  const cord = folk && !c.belt;
  for (let y = cord ? 2 : 1; y < (cord ? 3 : 4); y++) {
    const p = prof(y);
    const band = cord ? shade(c.tunic, 0.62) : mage ? c.sash ?? KIT.mage.sash : c.beltTone ?? 0x241a14;
    for (let z = 2; z < 16; z++)
      for (let x = 3; x < 23; x++) if (inside(x, z, p[0] + (cord ? 0.3 : 0.8), p[1] + (cord ? 0.4 : 1))) T.set(x, ty(y), z, shade(J(band, x, y, z, seed, 0.08), y === 3 ? 1.25 : (x + z) % 4 === 0 ? 1.15 : 1));
  }
  if (cord) {
    // nothing hangs from a cord
  } else if (mage) {
    // A sash knotted at the hip, its ends hanging, and a gold clasp.
    for (let y = -4; y < 1; y++) for (let x = 15; x < 17; x++) T.set(x, ty(y), 14, J(shade(c.sash ?? KIT.mage.sash, y < -2 ? 0.85 : 1.1), x, y, 3, seed, 0.06));
    for (let y = 1; y < 4; y++) for (let x = 12; x < 14; x++) T.set(x, ty(y), 14, J(KIT.gold, x, y, 3, seed, 0.05));
  } else {
    const buckle = kit === 'paladin' ? KIT.gold : c.metal;
    for (let y = 0; y < 5; y++)
      for (let x = 11; x < 15; x++) {
        const ring = x === 11 || x === 14 || y === 0 || y === 4;
        T.set(x, ty(y), 14, ring ? J(buckle, x, y, 3, seed, 0.05) : 0x17120e);
      }
    for (const x of [8, 17]) T.set(x, ty(2), 13, J(c.metalDark, x, 2, 1, seed, 0.05));
  }

  if (!armored && folk) {
    if (c.vest) {
      // An open vest: darker cloth over the shoulders and sides, the shirt showing down the middle.
      const vest = c.strap ?? shade(c.tunic, 0.6);
      for (let y = 4; y < 17; y++) {
        const p = prof(y);
        for (let z = 2; z < 16; z++)
          for (let x = 3; x < 23; x++) {
            if (!inside(x, z, p[0] + 0.6, p[1] + 0.6) || T.has(x, ty(y), z)) continue;
            if (z > 9 && Math.abs(x + 0.5 - 13) < 2 + (y - 4) * 0.12) continue;
            T.set(x, ty(y), z, shade(J(vest, x, y, z, seed, 0.08), (y + x) % 4 === 0 ? 0.9 : 1));
          }
      }
    }
    if (c.apron) {
      // A bibbed apron tied at the waist, hanging past the hem.
      for (let y = -6; y <= 14; y++) {
        const half = y > 9 ? 3 : 5;
        for (let x = 13 - half; x < 13 + half; x++) T.set(x, ty(y), y < 0 ? 13 : 14, shade(J(c.apron, x, y, 3, seed, 0.06), (x + y) % 5 === 0 ? 0.93 : 1));
      }
      for (let y = 15; y <= 17; y++) for (const x of [10, 15]) T.set(x, ty(y), 13, J(shade(c.apron, 0.85), x, y, 3, seed, 0.05));
      for (let x = 7; x < 19; x++) T.set(x, ty(2), 14, J(shade(c.apron, 0.8), x, 2, 3, seed, 0.05));
    }
  }
  if (!armored && kit === 'paladin') {
    // A pale tabard front and back, a gold cross on the chest, over a mail collar.
    for (const z of [13, 4])
      for (let y = -3; y <= 15; y++)
        for (let x = 9; x < 17; x++) {
          if (y >= 0 && !T.has(x, ty(y), z === 13 ? 12 : 5)) continue;
          if (y >= 1 && y < 4) continue;
          const edge = x === 9 || x === 16 || y === -3;
          T.set(x, ty(y), z, edge ? J(KIT.gold, x, y, z, seed, 0.05) : shade(J(KIT.paladin.tabard, x, y, z, seed, 0.04), (y + x) % 4 === 0 ? 0.94 : 1));
        }
    for (let y = 6; y <= 13; y++) for (let x = 12; x < 14; x++) T.set(x, ty(y), 13, J(KIT.gold, x, y, 9, seed, 0.05));
    for (let x = 11; x < 15; x++) for (let y = 10; y <= 11; y++) T.set(x, ty(y), 13, J(KIT.gold, x, y, 9, seed, 0.05));
  }
  if (!armored && kit === 'ranger') {
    // One quiver strap across the chest and back, over the left shoulder (low x), where a worn quiver's mouth sits,
    // and a pouch on the belt.
    for (let y = 4; y <= 16; y++) {
      const xc = strapX(y);
      for (const z of [13, 4])
        for (let k = -1; k <= 1; k++) {
          const x = Math.round(xc - 0.5) + k;
          if (T.has(x, ty(y), z === 13 ? 12 : 5)) T.set(x, ty(y), z, shade(J(c.strap, x, y, z, seed, 0.07), k === 0 ? 1 : 0.78));
        }
    }
    T.set(10, ty(12), 14, c.metal);
    T.set(11, ty(11), 14, c.metalDark);
    for (let y = -1; y < 3; y++) for (let x = 7; x < 10; x++) T.set(x, ty(y), 14, y === 2 ? J(WRAP, x, y, 1, seed, 0.06) : J(LEATHER, x, y, 2, seed, 0.08));
  }
  if (!armored && mage) {
    // Gold trim down the robe's opening and a glowing pendant.
    for (let y = hem; y <= 14; y++) for (const x of [11, 14]) if (y < 1 || y > 3) T.set(x, ty(y), y < 0 ? 12 : 13, J(KIT.gold, x, y, 5, seed, 0.05));
    for (let y = 11; y <= 12; y++) for (let x = 12; x < 14; x++) T.set(x, ty(y), 13, KIT.mage.gem, true);
  }
  if (!armored && kit === 'warrior') {
    // Crossed straps front and back, pinned by a diamond plate on the chest.
    for (let y = 4; y <= 16; y++) {
      const t = (16 - y) / 12;
      for (const xc of [13 - 5.5 + t * 10, 13 + 5.5 - t * 10]) {
        for (const z of [13, 4]) {
          for (let k = -1; k <= 1; k++) {
            const x = Math.round(xc - 0.5) + k;
            if (!T.has(x, ty(y), z === 13 ? 12 : 5)) continue;
            T.set(x, ty(y), z, shade(J(c.strap, x, y, z, seed, 0.07), k === 0 ? 1 : 0.78));
          }
        }
      }
    }
    if (!block) for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 1; dx++) {
        const d = Math.abs(dx + 0.5) + Math.abs(dy);
        if (d > 2.6) continue;
        T.set(13 + dx, ty(10 + dy), 14, d > 1.2 ? J(c.metal, dx, dy, 1, seed, 0.05) : 0x25252b);
      }
    // A pouch on the belt.
    for (let y = -1; y < 3; y++) for (let x = 16; x < 19; x++) T.set(x, ty(y), 14, y === 2 ? J(WRAP, x, y, 1, seed, 0.06) : J(LEATHER, x, y, 2, seed, 0.08));
    T.set(17, ty(1), 15, c.metal);
  }

  // Cowl round the neck, and the neck itself.
  const own = c.ownTunic ?? c.tunic;
  const cowl = c.cowlTone ?? (folk ? shade(own, 0.78) : kit === 'ranger' ? KIT.ranger.cowl : kit === 'rogue' ? KIT.rogue.cowl : kit === 'paladin' ? KIT.paladin.mail : mage ? shade(own, 0.62) : 0x2a211b);
  const wide = folk ? -0.9 : kit === 'ranger' || mage ? 0.8 : kit === 'rogue' ? 0.6 : 0;
  for (let y = folk ? 16 : 15; y < (folk ? 19 : 21); y++) {
    const k = (y - 15) / 5;
    // On the block a cowl lies one voxel proud of the yoke all round, and narrows to the neck over its last row.
    // A wide one covers the yoke to the shoulders.
    const hw = block ? (y > 19 ? 3.6 + wide : wide > 0.5 ? 7.2 : 5.6 + wide - k * 1.2) : 5.6 + wide - k * 1.4;
    const hd = block ? (y > 19 ? 3.6 : 4.6) : 4.8 + wide * 0.4 - k * 1.2;
    for (let z = 2; z < 16; z++)
      for (let x = 3; x < 23; x++) {
        if (!inside(x, z, hw, hd)) continue;
        if (y < 17 && (T.has(x, ty(y), z) || (block && Math.abs(z + 0.5 - 9) < 4))) continue;
        T.set(x, ty(y), z, shade(J(cowl, x, y, z, seed, 0.08), (y + ((x + z) >> 1)) % 3 === 0 ? 0.84 : 1));
      }
  }
  // The cowl's front drape.
  if (!folk) for (let y = 13; y < 16; y++) for (let x = 13 - (y - 12); x < 13 + (y - 12); x++) T.set(x, ty(y), 13, shade(J(cowl, x, y, 13, seed, 0.08), y === 13 ? 0.85 : 1));
  for (let y = 19; y < 25; y++)
    for (let z = 6; z < 12; z++) for (let x = 10; x < 16; x++) if (inside(x, z, 2.6, 2.6)) T.set(x, ty(y), z, shade(J(c.skin, x, y, z, seed + 1, 0.05), 0.88));
  return cowl;
}

/**
 * What is too fine for the block the trunk is painted as, drawn on the fitted trunk `R` (two voxels to one, body row 0
 * at `oy`): the cowl's top edge turned over in a level roll round the neck, and a warrior's diamond plate.
 */
export function trimTorso(R, oy, c, cowl, seed, armored) {
  const at = (x, y, z) => (R.inside(x, y, z) ? R.data[R.idx(x, y, z)] : 0);
  if (c.kit !== 'folk') {
    // The neck, measured above the cowl.
    const up = (oy + 22) * 2;
    let [rx, front, back] = [0, 0, 0];
    for (let x = 0; x < R.sx; x++) if (at(x, up, 18)) rx = Math.max(rx, Math.abs(x + 0.5 - 26));
    for (let z = 0; z < R.sz; z++) if (at(26, up, z)) { front = Math.max(front, z + 0.5 - 18); back = Math.max(back, 18 - z - 0.5); }
    if (rx && front && back) {
      const y0 = (oy + 19) * 2;
      const roll = [2.3, 2.6, 2.3, 1.5];
      for (let y = y0; y < up; y++)
        for (let z = 0; z < R.sz; z++)
          for (let x = 0; x < R.sx; x++) {
            const v = at(x, y, z);
            if (v & GEAR_BIT) continue;
            const dx = Math.abs(x + 0.5 - 26);
            const dz = z + 0.5 - 18;
            const wide = (k) => Math.hypot(dx / (rx + 0.5 + k), dz / ((dz > 0 ? front : back) + 0.5 + k)) <= 1;
            const k = roll[y - y0];
            if (wide(0)) { if (v && k === undefined) R.set(x, y, z, shade(J(c.skin, x >> 1, y >> 1, z >> 1, seed + 1, 0.05), 0.88)); }
            else if (k !== undefined && wide(k)) R.set(x, y, z, shade(J(cowl, x >> 1, y >> 1, z >> 1, seed, 0.08), y - y0 === 2 ? 1.18 : 1));
            else if (v && y > y0 + 1) R.data[R.idx(x, y, z)] = 0;
          }
    }
  }
  if (!armored && (c.kit || 'warrior') === 'warrior') {
    const cy = (oy + 10) * 2 + 1;
    let z0 = R.sz - 3;
    while (z0 > 0 && !at(26, cy, z0)) z0--;
    for (let dy = -5; dy <= 5; dy++)
      for (let dx = -5; dx < 5; dx++) {
        const d = Math.abs(dx + 0.5) + Math.abs(dy);
        if (d > 5.6) continue;
        for (let z = z0 - 2; z <= z0 + (d > 4.6 ? 1 : 2); z++) if (z > z0 || !at(26 + dx, cy + dy, z)) R.set(26 + dx, cy + dy, z, d > 2.6 ? J(c.metal, dx, dy, 1, seed, 0.05) : 0x25252b);
      }
  }
}

/** Arm: a plated shoulder, a short sleeve, bare skin at the elbow and a banded bracer down to the fist. */
export function realArm(side, c, seed, armored) {
  const A = new VoxelModel(14, REAL.arm.rows, 14);
  const mx = (x) => (side > 0 ? x : 13 - x);
  const set = (x, y, z, col) => A.set(mx(x), y, z, col);
  const box = (x0, y0, z0, x1, y1, z1, fn) => {
    for (let z = z0; z < z1; z++) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) set(x, y, z, typeof fn === 'function' ? fn(x, y, z) : fn);
  };
  const skin = (x, y, z) => J(c.skin, x, y, z, seed + 2, 0.05);
  const sleeve = c.sleeve ?? c.tunic;
  const cloth = (x, y, z) => shade(J(sleeve, x, y, z, seed, 0.07), (y + (x >> 1)) % 3 === 0 ? 0.91 : 1);
  box(4, 3, 4, 9, 7, 10, (x, y, z) => shade(skin(x, y, z), y === 3 ? 0.88 : 1));
  box(4, 7, 4, 9, 17, 10, (x, y, z) => (c.longSleeve ? cloth(x, y, z) : shade(skin(x, y, z), y === 14 ? 0.9 : 1)));
  box(4, 17, 4, 10, 26, 10, cloth);
  box(4, 16, 4, 10, 17, 10, (x, y, z) => J(shade(sleeve, 0.72), x, y, z, seed, 0.06));
  const kit = c.kit || 'warrior';
  // The round of the shoulder under whatever is worn on it.
  if (kit !== 'folk') {
    box(3, 21, 3, 11, 26, 11, cloth);
    box(4, 26, 4, 10, 27, 10, cloth);
  }
  if (!armored && kit === 'folk') {
    // A plain sleeve to the wrist with a turned cuff, or rolled above a leather bracer.
    if (c.bracer) {
      box(4, 13, 4, 10, 17, 10, cloth);
      box(3, 7, 4, 10, 13, 10, (x, y, z) => J(LEATHER, x, y, z, seed, 0.09));
      box(3, 12, 4, 10, 13, 10, (x, y, z) => J(LEATHER_DK, x, y, z, seed, 0.07));
      for (let z = 4; z < 10; z += 2) set(3, 9, z, J(c.metal, z, 9, 1, seed, 0.05));
    } else {
      box(4, 8, 4, 10, 17, 10, cloth);
      box(3, 8, 3, 10, 10, 11, (x, y, z) => J(shade(sleeve, 0.8), x, y, z, seed, 0.07));
    }
    // A soft shoulder seam instead of a pauldron.
    box(3, 23, 3, 10, 26, 11, (x, y, z) => J(shade(sleeve, 1.06), x, y, z, seed, 0.07));
  } else if (!armored && kit === 'mage') {
    // A full sleeve that bells out to a gold-edged cuff.
    box(4, 9, 4, 10, 17, 10, cloth);
    box(3, 8, 3, 10, 13, 11, cloth);
    box(3, 8, 3, 10, 9, 11, (x, y, z) => J(KIT.gold, x, y, z, seed, 0.05));
    // A cloth mantle over the shoulder.
    box(3, 23, 3, 11, 27, 11, (x, y, z) => J(shade(sleeve, y === 23 ? 0.6 : 0.72), x, y, z, seed, 0.07));
  } else if (!armored && kit === 'ranger') {
    // Laced leather bracer, a full sleeve, and a single leather pad on the bow arm's shoulder.
    box(4, 13, 4, 10, 17, 10, cloth);
    box(3, 7, 4, 10, 13, 10, (x, y, z) => J(z === 9 && y % 2 === 0 ? WRAP : LEATHER, x, y, z, seed, 0.09));
    box(3, 12, 4, 10, 13, 10, (x, y, z) => J(LEATHER_DK, x, y, z, seed, 0.07));
    if (side < 0) {
      box(3, 22, 3, 11, 25, 11, (x, y, z) => J(LEATHER_DK, x, y, z, seed, 0.09));
      box(3, 25, 3, 10, 27, 11, (x, y, z) => J(0x35271e, x, y, z, seed, 0.09));
      for (let z = 3; z < 11; z += 2) set(10, 22, z, J(c.metalDark, z, 22, 1, seed, 0.05));
    }
  } else if (!armored && kit === 'paladin') {
    // Steel vambrace and a round steel pauldron trimmed in gold, mail on the upper arm.
    const steel = (x, y, z) => J(y % 3 === 0 ? KIT.paladin.steelDk : KIT.paladin.steel, x, y, z, seed, 0.05);
    box(4, 13, 4, 10, 26, 10, (x, y, z) => J((x + y + z) % 2 ? KIT.paladin.mail : shade(KIT.paladin.mail, 0.8), x, y, z, seed, 0.04));
    box(3, 7, 4, 10, 13, 10, steel);
    box(3, 12, 3, 10, 13, 11, (x, y, z) => J(KIT.gold, x, y, z, seed, 0.05));
    box(3, 21, 3, 11, 25, 11, steel);
    box(3, 25, 3, 10, 27, 11, (x, y, z) => J(KIT.paladin.steel, x, y, z, seed, 0.05));
    box(4, 27, 4, 9, 28, 10, (x, y, z) => J(shade(KIT.paladin.steel, 1.1), x, y, z, seed, 0.04));
    box(3, 21, 3, 11, 22, 11, (x, y, z) => J(KIT.gold, x, y, z, seed, 0.05));
  } else if (!armored) {
    const leather = (x, y, z) => J(LEATHER, x, y, z, seed, 0.09);
    // Bracer: thick leather with two riveted bands.
    box(3, 7, 4, 10, 13, 10, leather);
    for (const y of [8, 11]) {
      for (let z = 3; z < 11; z++)
        for (let x = 3; x < 10; x++) {
          if (!(x === 3 || x === 9 || z === 3 || z === 10)) continue;
          if ((x === 3 || x === 9) && (z === 3 || z === 10)) continue;
          set(x, y, z, (x + z) % 3 === 0 ? J(c.metal, x, y, z, seed, 0.05) : J(c.metalDark, x, y, z, seed, 0.05));
        }
    }
    box(3, 12, 4, 10, 13, 10, (x, y, z) => J(LEATHER_DK, x, y, z, seed, 0.07));
    // Pauldron: two lapped plates and a cap, edged in metal on the outside.
    const plate = (x, y, z) => J(y >= 24 ? 0x35271e : LEATHER_DK, x, y, z, seed, 0.09);
    box(3, 21, 3, 11, 24, 11, plate);
    box(3, 24, 3, 10, 27, 11, plate);
    box(4, 27, 4, 9, 28, 10, plate);
    for (const [y, xo] of [[21, 10], [24, 9]]) {
      for (let z = 3; z < 11; z++) set(xo, y, z, z % 3 === 1 ? J(c.metalDark, y, z, 1, seed, 0.05) : J(c.metal, y, z, 2, seed, 0.05));
      for (let x = 6; x <= xo; x++) for (const z of [3, 10]) set(x, y, z, x % 3 === 1 ? J(c.metalDark, x, y, 3, seed, 0.05) : J(c.metal, x, y, 4, seed, 0.05));
    }
  }
  if (kit !== 'folk') {
    // The shoulder runs in to meet the chest: what is worn on it carries two voxels toward the body.
    for (let y = 22; y < 28; y++)
      for (let z = 4; z < 10; z++)
        for (const x of [3, 2]) {
          const from = A.get(mx(x + 1), y, z);
          if (from && !A.has(mx(x), y, z)) A.data[A.idx(mx(x), y, z)] = from;
        }
  }
  return A;
}

/** Leg: trousers with a strapped thigh and a patched knee over tall, wrapped boots. */
export function realLeg(side, c, seed, armor, block = false) {
  const L = new VoxelModel(14, REAL.leg.rows, 16);
  const mx = (x) => (side > 0 ? x : 13 - x);
  const set = (x, y, z, col) => L.set(mx(x), y, z, col);
  const box = (x0, y0, z0, x1, y1, z1, fn) => {
    for (let z = z0; z < z1; z++) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) set(x, y, z, typeof fn === 'function' ? fn(x, y, z) : fn);
  };
  const boot = (x, y, z) => J(c.boots, x, y, z, seed, 0.08);
  const wrap = (x, y, z) => J(WRAP, x, y, z, seed, 0.08);
  // On the block a strap is drawn in the surface it goes round, not standing off it as a ring.
  const flush = block ? 1 : 0;
  box(3, 0, 3, 10, 1, 13, (x, y, z) => J(0x16110d, x, y, z, seed, 0.05));
  box(3, 1, 3, 10, 3, 13, boot);
  box(3, 3, 3, 10, 4, 12, boot);
  box(4, 4, 10, 9, 5, 11, boot);
  box(3, 1, 11, 10, 3, 13, (x, y, z) => shade(boot(x, y, z), 1.18));
  box(3, 4, 3, 10, 12, 10, boot);
  // With the tailor's map to round it off (`block`), the thigh goes on past the hip joint and turns inside the trunk.
  box(3, 12, 3, 10, block ? 33 : 29, 10, (x, y, z) => shade(J(c.pants, x, y, z, seed, 0.07), (y + z) % 3 === 0 ? 0.91 : 1));
  const kit = c.kit || 'warrior';
  if (!armor.boots && kit === 'paladin') {
    // Steel greaves over the boot, with a gold rim.
    box(2, 4, 2, 11, 12, 11, (x, y, z) => J(y % 4 === 0 ? KIT.paladin.steelDk : KIT.paladin.steel, x, y, z, seed, 0.05));
    box(2, 12, 2, 11, 13, 11, (x, y, z) => J(KIT.gold, x, y, z, seed, 0.05));
    box(3, 1, 11, 10, 3, 13, (x, y, z) => J(KIT.paladin.steel, x, y, z, seed, 0.05));
  } else if (!armor.boots && (kit === 'mage' || kit === 'folk')) {
    box(2 + flush, 10, 2 + flush, 11 - flush, 11, 11 - flush, (x, y, z) => shade(boot(x, y, z), 0.85));
    box(2, 11, 2, 11, 12, 11, (x, y, z) => shade(boot(x, y, z), 1.2));
  } else if (!armor.boots) {
    for (const y of [5, 8]) {
      box(2 + flush, y, 2 + flush, 11 - flush, y + 1, 11 - flush, wrap);
      set(10 - flush, y, 6, c.metal);
      set(10 - flush, y, 7, c.metalDark);
    }
    box(2 + flush, 11, 2 + flush, 11 - flush, 12, 11 - flush, (x, y, z) => shade(wrap(x, y, z), 0.92));
    box(2, 12, 2, 11, 13, 11, (x, y, z) => shade(wrap(x, y, z), 1.12));
  }
  if (!armor.legs && kit === 'paladin') {
    box(3, 13, 10, 10, 18, 11, (x, y, z) => J(KIT.paladin.steel, x, y, z, seed, 0.05));
    box(5, 15, 11, 8, 17, 12, (x, y, z) => J(shade(KIT.paladin.steel, 1.12), x, y, z, seed, 0.04));
  } else if (!armor.legs && (kit === 'ranger' || kit === 'rogue')) {
    box(4, 14, 10, 9, 18, 11, (x, y, z) => J(LEATHER, x, y, z, seed, 0.08));
    box(2 + flush, 23, 2 + flush, 11 - flush, 25, 11 - flush, wrap);
    if (side > 0) box(10, 19, 5, 11, 26, 8, (x, y, z) => J(y > 23 ? 0x6a4a2c : LEATHER_DK, x, y, z, seed, 0.08)); // a knife on the thigh
  } else if (!armor.legs && kit !== 'mage' && kit !== 'folk') {
    // Knee patch, thigh strap and, on one side, a studded strap hanging from the belt.
    box(4, 14, 10, 9, 18, 11, (x, y, z) => J(LEATHER, x, y, z, seed, 0.08));
    set(6, 16, 11, c.metal);
    box(2 + flush, 23, 2 + flush, 11 - flush, 25, 11 - flush, wrap);
    set(5, 23, 11 - flush, c.metal);
    set(6, 23, 11 - flush, c.metal);
    if (side < 0) {
      box(10 - flush, 18, 4, 11 - flush, 29, 8, (x, y, z) => J(LEATHER_DK, x, y, z, seed, 0.08));
      for (let y = 19; y < 28; y += 2) set(10 - flush, y, 6, J(c.metal, y, 6, 2, seed, 0.05));
    }
  }
  return L;
}
