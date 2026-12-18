// Voxel quivers, worn on the back (src/entities/humanoid.js). The tube's axis runs along y with the mouth up and the
// origin halfway along it: x runs across the back, and the outer face looks down -z, away from the body.
import { hash3, jitter, shade, mix } from '../engine/voxel.js';
import { SOBEK } from '../data/sobekar.js';

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));

/** How each quiver looks: its leather and stitching, the iron bands, the birch foot and the arrows it holds. */
export const QUIVER_LOOK = {
  quiver: {
    leather: 0x7a4a2a, dark: 0x4f2e19, stitch: 0xe2d2a8, iron: 0x9aa3ab, ironDark: 0x5f676f,
    birch: 0xe4ddcc, bark: 0x34302c, inside: 0x23170e,
    shaft: 0xc89a5c, band: 0x3a2414, feather: 0xe8e1cf, cock: 0xb8402e, nock: 0x2a2a30, strap: 0x5a3820,
  },
  // Sobekar's rare drop, the Riptide Quiver: banded river hide capped in spine bone, brimming with river water.
  sobekarquiver: {
    leather: SOBEK.hide, dark: SOBEK.band, stitch: SOBEK.tooth, iron: SOBEK.boneHi, ironDark: SOBEK.boneLo,
    birch: SOBEK.bone, bark: SOBEK.boneLo, inside: SOBEK.waterLo,
    shaft: SOBEK.bone, band: SOBEK.sailBar, feather: SOBEK.quill, cock: SOBEK.crest, nock: SOBEK.claw, strap: SOBEK.hideLo,
  },
};

/** Sculpting a quiver carries beyond the plain tube, by id: called with the voxel canvas once the tube and arrows are in. */
const QUIVER_DRESS = {
  sobekarquiver(c) {
    const P = SOBEK;
    // Black bands across the hide all the way down, as on the River King's flanks.
    for (let y = QUIVER_BOTTOM + 3; y <= QUIVER_TOP - 2; y++) {
      if ((((y + 40) % 7) + 7) % 7 > 1) continue;
      for (let x = -7; x <= 6; x++) for (let z = -6; z <= 5; z++) {
        const col = c.get(x, y, z);
        if (col == null || y === QUIVER_TOP - 5 || y === QUIVER_BOTTOM + 6) continue;
        c.set(x, y, z, J((y + 40) % 7 === 0 ? P.band : P.bandHi, x, y, z, 80, 0.04));
      }
    }
    // River water standing in the mouth to the brim, lit from within, a few drops caught on the shafts.
    for (let x = -5; x <= 4; x++) for (let z = -4; z <= 3; z++) {
      if (!inside(x, z, QUIVER_RX, QUIVER_RZ, -0.6)) continue;
      const lit = hash3(x, 0, z, 81);
      c.set(x, QUIVER_TOP, z, lit > 0.75 ? P.foam : lit > 0.4 ? P.waterHi : P.water, true);
    }
    for (const [x, y, z] of [[-1, QUIVER_TOP + 4, -2], [2, QUIVER_TOP + 6, 0], [-3, QUIVER_TOP + 3, 1], [1, QUIVER_TOP + 8, -1]]) c.set(x, y, z, P.waterHi, true);
    // A ring of fangs round the mouth, leaning out.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.26;
      for (let k = 0; k < 5; k++) {
        const r = 1 + k * 0.13;
        c.set(Math.cos(a) * (QUIVER_RX + 0.4) * r, QUIVER_TOP + k, Math.sin(a) * (QUIVER_RZ + 0.4) * r, k > 2 ? P.toothHi : k ? P.tooth : P.toothLo);
        if (k < 2) c.set(Math.cos(a) * (QUIVER_RX + 0.4) * r + (Math.cos(a) > 0 ? -1 : 1), QUIVER_TOP + k, Math.sin(a) * (QUIVER_RZ + 0.4) * r, P.tooth);
      }
    }
    // The sail down the outer face: five bone spines, the membrane between them flushed orange to red and barred blue.
    const y0 = QUIVER_BOTTOM + 5, y1 = QUIVER_TOP - 4;
    for (let y = y0; y <= y1; y++) {
      const s = (y - y0) / (y1 - y0);
      const fr = (s * 4) % 1;
      const full = 2.5 + 4.5 * Math.sin(Math.PI * s) ** 0.8;
      const H = full * (1 - 0.2 * Math.sin(fr * Math.PI));
      for (let k = 0; k <= H; k++) {
        const u = k / full;
        let col;
        if (u < 0.1) col = P.sailRoot;
        else if (u > 0.9) col = P.sailRim;
        else if (Math.abs(u - 0.4) < 0.07 || Math.abs(u - 0.7) < 0.06) col = P.sailBar;
        else col = u < 0.4 ? mix(P.sailHi, P.sailMid, u / 0.4) : mix(P.sailMid, P.sail, (u - 0.4) / 0.5);
        for (const x of [-1, 0]) c.set(x, y, -4 - k, J(x ? shade(col, 0.92) : col, x, y, k, 82, 0.04), u > 0.12 && u < 0.9 && col !== P.sailBar);
      }
    }
    for (let j = 0; j < 5; j++) {
      const y = Math.round(y0 + ((y1 - y0) * j) / 4);
      const L = 2.5 + 4.5 * Math.sin(Math.PI * (j / 4)) ** 0.8 + 1.5;
      for (let k = 0; k <= L; k++) for (const x of [-1, 0]) c.set(x, y, -4 - k, k > L - 2 ? P.boneHi : k < 2 ? P.boneLo : P.bone);
    }
    // A hooked thumb claw for a hanger at the foot, and an amber eye set in the upper band.
    for (let k = 0; k < 9; k++) {
      const a = k * 0.3;
      for (const x of [-1, 0]) c.set(x, QUIVER_BOTTOM - 1 - Math.sin(a) * 4, -3 - (1 - Math.cos(a)) * 4, k > 6 ? P.clawHi : P.claw);
    }
    for (const [x, col] of [[-5, P.eye], [4, P.eye]]) for (const y of [QUIVER_TOP - 6, QUIVER_TOP - 5, QUIVER_TOP - 4]) c.set(x + (x < 0 ? -1 : 1), y, -1, y === QUIVER_TOP - 5 ? P.eyeHi : col, true);
  },
};

/** The look of a quiver id, or null: ids arrive from other hunters, so only the table's own entries count. */
export function quiverLook(id) {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(QUIVER_LOOK, id) ? QUIVER_LOOK[id] : null;
}

/** The mouth's rim and the foot of the birch base, in voxels from the middle of the tube. */
export const QUIVER_TOP = 18;
export const QUIVER_BOTTOM = -19;
/** Half the tube's width across the back and half its depth, at the mouth. It narrows a little to the foot. */
export const QUIVER_RX = 4.6;
export const QUIVER_RZ = 3.6;

/**
 * The arrows standing in the mouth: where each leaves it (x, z), how far its nock stands above the rim, and
 * how far it leans per row as the bundle fans out.
 */
const ARROWS = [
  [0, 0, 15, 0, 0],
  [-2, -1, 13, -0.1, -0.05],
  [2, -1, 14, 0.09, -0.04],
  [-2, 1, 12, -0.09, 0.04],
  [2, 1, 13, 0.1, 0.03],
  [-3, 0, 11, -0.14, 0],
  [0, -2, 12, 0.02, -0.09],
  [3, 0, 11, 0.14, 0.01],
];

/** Inside the tube's oval at this row, grown by `grow` voxels? Voxel centres keep it even about the axis. */
function inside(x, z, rx, rz, grow = 0) {
  const u = (x + 0.5) / (rx + grow);
  const v = (z + 0.5) / (rz + grow);
  return u * u + v * v <= 1;
}

/** The voxel sculpt of a worn quiver, or null for an unknown id. `ctx` is weaponModels.js's voxel context. */
export function quiverVoxels(ctx, id) {
  const L = quiverLook(id);
  if (!L) return null;
  const c = ctx();
  const span = QUIVER_TOP - QUIVER_BOTTOM;
  const bandHi = QUIVER_TOP - 5;
  const bandLo = QUIVER_BOTTOM + 6;
  for (let y = QUIVER_BOTTOM; y <= QUIVER_TOP; y++) {
    // Wider at the mouth than at the foot.
    const k = 0.84 + 0.16 * ((y - QUIVER_BOTTOM) / span);
    const rx = QUIVER_RX * k;
    const rz = QUIVER_RZ * k;
    const foot = y <= QUIVER_BOTTOM + 2;
    const rim = y >= QUIVER_TOP - 1;
    const band = y === bandHi || y === bandLo;
    const grow = rim ? 0.7 : band ? 0.55 : foot ? 0.45 : 0;
    const n = Math.ceil(QUIVER_RX + 1);
    for (let x = -n - 1; x <= n; x++) {
      for (let z = -n - 1; z <= n; z++) {
        if (!inside(x, z, rx, rz, grow)) continue;
        const edge = !inside(x, z, rx, rz, grow - 1.2);
        let col;
        if (foot) {
          // Birch: pale bark with dark lenticel dashes, and a darker sole.
          const mark = hash3(x >> 1, y, z >> 1, 61) < 0.18;
          col = y === QUIVER_BOTTOM ? J(shade(L.birch, 0.82), x, y, z, 62, 0.04) : J(mark ? L.bark : L.birch, x, y, z, 63, 0.04);
        } else if (rim) {
          // A rolled leather rim; the mouth is open, dark inside, for the arrows to stand in.
          if (!edge && y === QUIVER_TOP) continue;
          col = edge ? J(L.dark, x, y, z, 64, 0.05) : J(L.inside, x, y, z, 65, 0.04);
        } else if (band) {
          // Iron bands, catching the light along their upper edge, with a rivet at the front.
          col = x === -1 && z < 0 ? J(shade(L.iron, 1.25), x, y, z, 66, 0.03) : J(z < 0 ? L.iron : L.ironDark, x, y, z, 67, 0.04);
        } else {
          // Leather, with a darker panel sewn down the outer face and the stitches showing either side of it.
          const panel = z < 0 && x >= -2 && x <= 1;
          const seam = z < 0 && (x === -3 || x === 2) && (y & 1) === 0;
          const tone = 0.93 + 0.1 * Math.sin(y * 0.55 + x * 0.3);
          col = seam ? J(L.stitch, x, y, z, 68, 0.04) : J(shade(panel ? L.dark : L.leather, tone), x, y, z, 69, 0.06);
        }
        c.set(x, y, z, col);
      }
    }
  }
  // The arrows: wooden shafts out of the mouth, a dark cresting band, then three white feathers and a red
  // cock feather facing out, and the nock.
  for (const [ax, az, rise, lx, lz] of ARROWS) {
    const top = QUIVER_TOP + rise;
    for (let y = QUIVER_TOP - 1; y <= top; y++) {
      const h = y - QUIVER_TOP;
      const x = Math.round(ax + lx * h);
      const z = Math.round(az + lz * h);
      const f = y - (top - 6);
      if (y === top) c.set(x, y, z, J(L.nock, x, y, z, 70, 0.03));
      else if (f === 0) c.set(x, y, z, J(L.band, x, y, z, 71, 0.04));
      else if (f > 0) {
        c.set(x, y, z, J(L.feather, x, y, z, 72, 0.03));
        c.set(x - 1, y, z, J(L.feather, x, y, z, 73, 0.04));
        c.set(x + 1, y, z, J(shade(L.feather, 0.9), x, y, z, 74, 0.04));
        c.set(x, y, z + 1, J(shade(L.feather, 0.86), x, y, z, 75, 0.04));
        c.set(x, y, z - 1, J(L.cock, x, y, z, 76, 0.05));
      } else c.set(x, y, z, J(L.shaft, x, y, z, 77, 0.05));
    }
  }
  if (QUIVER_DRESS[id]) QUIVER_DRESS[id](c);
  return c.done();
}
